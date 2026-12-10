import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import bcrypt from 'bcryptjs';

const updateUserSchema = z.object({
  userId: z.string(),
  status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']).optional(),
  role: z.enum(['SUPER_ADMIN', 'STAFF']).optional(),
  displayName: z.string().optional(),
  canChangePassword: z.boolean().optional(),
  grants: z.array(z.object({
    modelId: z.string(),
    displayName: z.string(),
  })).optional(),
});

const bulkUpdateSchema = z.object({
  userIds: z.array(z.string()).min(1).max(100),
  status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']).optional(),
  role: z.enum(['SUPER_ADMIN', 'STAFF']).optional(),
}).refine((data) => data.status || data.role, 'Select a bulk action.');

const createUserSchema = z.object({
  email: z.string().email(),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
  role: z.enum(['SUPER_ADMIN', 'STAFF']).default('STAFF'),
  status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']).default('APPROVED'),
  canChangePassword: z.boolean().default(true),
  grants: z.array(z.object({ modelId: z.string(), displayName: z.string() })).default([]),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        modelGrants: {
          select: {
            id: true,
            modelId: true,
            displayName: true,
          },
        },
        _count: {
          select: {
            conversations: true,
            memoryFiles: true,
            usageEvents: true,
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json({ users });
  } catch (err: any) {
    console.error('Admin users fetch error:', err);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const bulk = bulkUpdateSchema.safeParse(body);
    if (bulk.success) {
      const targetIds = bulk.data.userIds.filter((id) => id !== user.id);
      const result = await prisma.user.updateMany({ where: { id: { in: targetIds } }, data: { ...(bulk.data.status ? { status: bulk.data.status } : {}), ...(bulk.data.role ? { role: bulk.data.role } : {}) } });
      await prisma.adminAuditLog.create({ data: { userId: user.id, action: 'BULK_UPDATE_USERS', details: JSON.stringify({ count: result.count, status: bulk.data.status, role: bulk.data.role }) } });
      return NextResponse.json({ success: true, count: result.count });
    }
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }

    const { userId, status, role, displayName, canChangePassword, grants } = parsed.data;

    // Check target user
    const targetUser = await prisma.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Prevent demoting the last super admin
    if (role === 'STAFF' && targetUser.role === 'SUPER_ADMIN') {
      const superAdminCount = await prisma.user.count({ where: { role: 'SUPER_ADMIN' } });
      if (superAdminCount <= 1) {
        return NextResponse.json({ error: 'Cannot demote the only remaining Super Admin.' }, { status: 400 });
      }
    }

    // Update user fields
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(status ? { status } : {}),
        ...(role ? { role } : {}),
        ...(displayName ? { displayName } : {}),
        ...(canChangePassword !== undefined ? { canChangePassword } : {}),
      },
    });

    // If grants provided, sync user's model grants
    if (grants) {
      // Remove old grants
      await prisma.modelGrant.deleteMany({ where: { userId } });

      // Create new grants
      if (grants.length > 0) {
        // Ensure models exist in DB
        for (const g of grants) {
          await prisma.model.upsert({
            where: { id: g.modelId },
            update: {},
            create: {
              id: g.modelId,
              name: g.modelId,
              isActive: true,
              supportsTools: true,
            },
          });

          await prisma.modelGrant.create({
            data: {
              userId,
              modelId: g.modelId,
              displayName: g.displayName.trim() || g.modelId,
            },
          });
        }
      }
    }

    // Create initial profile if approved and doesn't have one
    if (status === 'APPROVED') {
      const existingProfile = await prisma.memoryFile.findUnique({
        where: { userId_path: { userId, path: '/profile.md' } },
      });

      if (!existingProfile) {
        const profileContent = `---
name: profile
description: User profile and organizational role
sources: [admin_approval]
aliases: []
---
- [stated] Name: ${targetUser.displayName}
- [stated] Email: ${targetUser.email}
- [stated] Role: ${role || targetUser.role}`;

        await prisma.memoryFile.create({
          data: {
            userId,
            path: '/profile.md',
            content: profileContent,
            version: 'v1_init',
            sizeBytes: Buffer.byteLength(profileContent, 'utf8'),
          },
        });
      }
    }

    // Log admin action
    await prisma.adminAuditLog.create({
      data: {
        userId: user.id,
        action: 'UPDATE_USER',
        targetId: userId,
        details: JSON.stringify({ status, role, displayName, grantsCount: grants?.length }),
      },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (err: any) {
    console.error('Admin update user error:', err);
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to update user') }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await getAuthenticatedUser();
  if (!admin || admin.role !== 'SUPER_ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const parsed = createUserSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid user.' }, { status: 400 });
  const input = parsed.data;
  const email = input.email.toLowerCase().trim();
  if (await prisma.user.findUnique({ where: { email } })) return NextResponse.json({ error: 'Email already exists.' }, { status: 409 });
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({ data: { email, displayName: input.displayName, passwordHash: await bcrypt.hash(input.password, 10), role: input.role, status: input.status, canChangePassword: input.canChangePassword } });
    for (const grant of input.grants) {
      await tx.model.upsert({ where: { id: grant.modelId }, update: {}, create: { id: grant.modelId, name: grant.modelId, isActive: true, supportsTools: true } });
      await tx.modelGrant.create({ data: { userId: created.id, modelId: grant.modelId, displayName: grant.displayName.trim() || grant.modelId } });
    }
    return created;
  });
  await prisma.adminAuditLog.create({ data: { userId: admin.id, action: 'CREATE_USER', targetId: user.id, details: JSON.stringify({ email, role: input.role, status: input.status }) } });
  return NextResponse.json({ success: true, user: { id: user.id, email: user.email, displayName: user.displayName } }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');

  if (!userId) {
    return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
  }

  if (userId === user.id) {
    return NextResponse.json({ error: 'You cannot delete your own account.' }, { status: 400 });
  }

  try {
    await prisma.user.delete({ where: { id: userId } });

    await prisma.adminAuditLog.create({
      data: {
        userId: user.id,
        action: 'DELETE_USER',
        targetId: userId,
        details: 'User account and all associated data permanently deleted',
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to delete user') }, { status: 500 });
  }
}
