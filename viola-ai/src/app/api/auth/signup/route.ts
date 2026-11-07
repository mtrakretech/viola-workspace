import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const signupSchema = z.object({
  displayName: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be 100 characters or less'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(12, 'Password must be at least 12 characters').max(128),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { displayName, email, password } = parsed.data;
    const cleanEmail = email.toLowerCase().trim();

    // Check existing user
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    // Check if first user
    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        displayName: displayName.trim(),
        passwordHash,
        role: isFirstUser ? 'SUPER_ADMIN' : 'STAFF',
        status: isFirstUser ? 'APPROVED' : 'PENDING',
      },
    });

    // If first user (SUPER_ADMIN), automatically initialize default models if any
    if (isFirstUser) {
      // Create initial profile memory file
      const profileContent = `---
name: profile
description: Main profile and identity details of the account owner
sources: [initial_setup]
aliases: []
---
- [stated] Name: ${displayName.trim()}
- [stated] Role: Super Administrator & Owner
- [stated] System: Viola AI Platform`;

      await prisma.memoryFile.create({
        data: {
          userId: user.id,
          path: '/profile.md',
          content: profileContent,
          version: 'v1_init',
          sizeBytes: Buffer.byteLength(profileContent, 'utf8'),
        },
      });

      const prefContent = `---
name: preferences
description: Assistant tone, formatting, and interaction preferences
sources: [initial_setup]
aliases: []
---
- [stated] Communication style: Direct, concise, and structured.
- [stated] Formatting: Use clear headings, markdown tables, and code snippets where appropriate.`;

      await prisma.memoryFile.create({
        data: {
          userId: user.id,
          path: '/preferences.md',
          content: prefContent,
          version: 'v1_init',
          sizeBytes: Buffer.byteLength(prefContent, 'utf8'),
        },
      });
    }

    return NextResponse.json(
      {
        success: true,
        isFirstUser,
        role: user.role,
        status: user.status,
        message: isFirstUser
          ? 'Super admin account registered successfully!'
          : 'Registration submitted. Your account is pending administrator approval.',
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Signup error:', err);
    return NextResponse.json(
      { error: 'Internal server error during registration.' },
      { status: 500 }
    );
  }
}
