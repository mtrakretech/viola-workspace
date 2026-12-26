import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { listNineRouterModels } from '@/lib/providers/ninerouter';
import { modelsInUse, readDefaults } from '@/lib/model-defaults';
import { z } from 'zod';

/** The whole list, with how often each model answered in the last 30 days. */
async function listModels() {
  const [models, used] = await Promise.all([
    prisma.model.findMany({ include: { _count: { select: { grants: true } } }, orderBy: { id: 'asc' } }),
    prisma.usageEvent.groupBy({ by: ['modelId'], where: { createdAt: { gte: new Date(Date.now() - 30 * 86400000) } }, _count: { _all: true } }),
  ]);
  const counts = new Map(used.map(row => [row.modelId, row._count._all]));
  return models.map(model => ({ ...model, used: counts.get(model.id) || 0 }));
}

const updateModelSchema = z.object({
  modelId: z.string(),
  isActive: z.boolean().optional(),
  contextSize: z.number().nullable().optional(),
  supportsTools: z.boolean().optional(),
  name: z.string().trim().min(1).max(100).optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED' || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const models = await listModels();

    return NextResponse.json({ models });
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch models' }, { status: 500 });
  }
}

/**
 * POST /api/admin/models
 * Handles bulk operations: 'sync', 'enableAll', 'disableAll', 'add'
 */
export async function POST(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED' || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({ action: 'sync' }));
    const action = body.action || 'sync';

    if (action === 'bulk') {
      const parsed = z.object({ modelIds: z.array(z.string().min(1)).min(1).max(1000), isActive: z.boolean() }).safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: 'Select up to 1,000 models and an action.' }, { status: 400 });
      // Models the team is set to use always stay on.
      const inUse = parsed.data.isActive ? [] : modelsInUse(await readDefaults());
      const ids = parsed.data.modelIds.filter(id => !inUse.includes(id));
      const kept = parsed.data.modelIds.length - ids.length;
      const updated = await prisma.model.updateMany({ where: { id: { in: ids } }, data: { isActive: parsed.data.isActive } });
      const models = await listModels();
      return NextResponse.json({ success: true, message: `${updated.count} models switched ${parsed.data.isActive ? 'on' : 'off'}.${kept ? ` ${kept} in use stayed on.` : ''}`, models });
    }

    if (action === 'disableAll') {
      await prisma.model.updateMany({ where: { id: { notIn: modelsInUse(await readDefaults()) } }, data: { isActive: false } });
      const allModels = await listModels();
      return NextResponse.json({ success: true, message: 'All models switched off, except those in use.', models: allModels });
    }

    if (action === 'enableAll') {
      await prisma.model.updateMany({ data: { isActive: true } });
      const allModels = await listModels();
      return NextResponse.json({ success: true, message: 'All models enabled.', models: allModels });
    }

    if (action === 'add') {
      const { modelId, name, contextSize } = body;
      if (!modelId) {
        return NextResponse.json({ error: 'Model ID is required' }, { status: 400 });
      }

      const cleanId = modelId.trim();
      const friendlyName = name?.trim() || cleanId.split('/').pop()?.replace(/[-_]/g, ' ') || cleanId;

      const created = await prisma.model.upsert({
        where: { id: cleanId },
        update: {
          name: friendlyName,
          contextSize: contextSize || 128000,
          isActive: true,
        },
        create: {
          id: cleanId,
          name: friendlyName,
          contextSize: contextSize || 128000,
          supportsTools: true,
          isActive: true,
        },
      });

      // Grant to all super admins
      const superAdmins = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN' } });
      for (const admin of superAdmins) {
        await prisma.modelGrant.upsert({
          where: { userId_modelId: { userId: admin.id, modelId: cleanId } },
          update: {},
          create: { userId: admin.id, modelId: cleanId, displayName: friendlyName },
        });
      }

      const allModels = await listModels();

      return NextResponse.json({ success: true, message: `Model ${cleanId} added.`, models: allModels });
    }

    // Default: 'sync' with 9router
    const routerModels = await listNineRouterModels();
    const superAdmins = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN' } });

    let syncedCount = 0;
    for (const m of routerModels) {
      const cleanId = m.id.trim();
      const baseName = cleanId.split('/').pop() || cleanId;
      const friendlyName = baseName
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

      await prisma.model.upsert({
        where: { id: cleanId },
        update: {
          contextSize: m.context_length || 128000,
        },
        create: {
          id: cleanId,
          name: friendlyName,
          contextSize: m.context_length || 128000,
          supportsTools: true,
          isActive: true,
        },
      });

      for (const admin of superAdmins) {
        await prisma.modelGrant.upsert({
          where: { userId_modelId: { userId: admin.id, modelId: cleanId } },
          update: {},
          create: { userId: admin.id, modelId: cleanId, displayName: friendlyName },
        });
      }
      syncedCount++;
    }

    const allModels = await listModels();

    return NextResponse.json({
      success: true,
      message: `Successfully synced ${syncedCount} live models from 9router.`,
      models: allModels,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: publicErrorMessage(err, 'Failed to sync models from 9router') },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.status !== 'APPROVED' || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateModelSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid payload' }, { status: 400 });
    }

    const { modelId, isActive, contextSize, supportsTools, name } = parsed.data;

    if (isActive === false && modelsInUse(await readDefaults()).includes(modelId)) return NextResponse.json({ error: 'This model is in use. Choose another one for the team first.' }, { status: 409 });

    const updated = await prisma.model.update({
      where: { id: modelId },
      data: {
        ...(isActive !== undefined ? { isActive } : {}),
        ...(contextSize !== undefined ? { contextSize } : {}),
        ...(supportsTools !== undefined ? { supportsTools } : {}),
        ...(name !== undefined ? { name } : {}),
      },
    });

    return NextResponse.json({ success: true, model: updated });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to update model') }, { status: 500 });
  }
}
