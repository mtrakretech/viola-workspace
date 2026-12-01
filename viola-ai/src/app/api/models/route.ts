import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { listNineRouterModels } from '@/lib/providers/ninerouter';
import { getDefaultModel } from '@/lib/model-defaults';

/**
 * GET /api/models
 * Returns the models available to the current user.
 * - Super admin: returns all active models registered in the system.
 * - Regular approved staff: returns their specific ModelGrant list with custom aliases.
 */
export async function GET(req: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Account not approved' }, { status: 403 });
  }

  try {
    // Reuse the short-lived provider catalogue; user access is checked on every request.
    const liveModels = await listNineRouterModels();
    const liveIds = liveModels.map((model) => model.id.trim());
    const defaultModel = await getDefaultModel(user);
    if (user.role === 'SUPER_ADMIN') {
      // Keep administrator names and access settings intact while registering new models.
      const registered = await prisma.model.findMany({ where: { id: { in: liveIds } }, select: { id: true } });
      const known = new Set(registered.map(model => model.id));
      const missing = liveModels.filter(model => !known.has(model.id.trim()));
      if (missing.length) await prisma.model.createMany({
        data: missing.map(model => ({
          id: model.id.trim(),
          name: (model.id.split('/').pop() || model.id).replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
          contextSize: model.context_length || 128000,
          isActive: true,
          supportsTools: true,
        })),
        skipDuplicates: true,
      });
      const allModels = await prisma.model.findMany({ where: { id: { in: liveIds }, isActive: true }, orderBy: { id: 'asc' } });
      const recommended = allModels.find(model => model.id === defaultModel?.id);
      const orderedModels = recommended ? [recommended, ...allModels.filter(model => model.id !== recommended.id)] : allModels;
      return NextResponse.json({ models: orderedModels.map((m) => ({ modelId: m.id, displayName: m.name || m.id, contextSize: m.contextSize, supportsTools: m.supportsTools })) });
    }

    // Return staff user's granted models when the designated model is unavailable.
    const grants = await prisma.modelGrant.findMany({
      where: {
        userId: user.id,
        modelId: { in: liveIds },
        model: {
          isActive: true,
        },
      },
      include: {
        model: true,
      },
      orderBy: { displayName: 'asc' },
    });

    const userModels = grants.map((g) => ({
      modelId: g.modelId,
      displayName: g.displayName || g.modelId,
      contextSize: g.model.contextSize,
      supportsTools: g.model.supportsTools,
    }));

    if (defaultModel && liveIds.includes(defaultModel.id) && !userModels.some(model => model.modelId === defaultModel.id)) {
      userModels.unshift({ modelId: defaultModel.id, displayName: defaultModel.name || defaultModel.id, contextSize: defaultModel.contextSize, supportsTools: defaultModel.supportsTools });
    }
    return NextResponse.json({ models: userModels });
  } catch (err: any) {
    console.error('Error fetching models:', err);
    return NextResponse.json({ error: 'Unable to fetch live models from the configured provider. Check the provider connection and try again.' }, { status: 502 });
  }
}

/**
 * POST /api/models/sync (Admin only)
 * Syncs the model registry with 9router's live /v1/models endpoint.
 */
export async function POST(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Unauthorized: Admin required' }, { status: 403 });
  }

  try {
    const liveModels = await listNineRouterModels(true);

    let added = 0;
    let updated = 0;

    const superAdmins = await prisma.user.findMany({ where: { role: 'SUPER_ADMIN' } });

    for (const m of liveModels) {
      const modelId = m.id.trim();
      const baseName = modelId.split('/').pop() || modelId;
      const friendlyName = baseName
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (c: string) => c.toUpperCase());
      const contextSize = m.context_length || 128000;

      const existing = await prisma.model.findUnique({
        where: { id: modelId },
      });

      if (!existing) {
        await prisma.model.create({
          data: {
            id: modelId,
            name: friendlyName,
            contextSize,
            isActive: true,
            supportsTools: true,
          },
        });
        added++;
      } else {
        await prisma.model.update({
          where: { id: modelId },
          data: {
            name: friendlyName,
            contextSize,
          },
        });
        updated++;
      }

      // Grant to all super admins
      for (const admin of superAdmins) {
        await prisma.modelGrant.upsert({
          where: { userId_modelId: { userId: admin.id, modelId } },
          update: { displayName: friendlyName },
          create: {
            userId: admin.id,
            modelId,
            displayName: friendlyName,
          },
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Synced ${liveModels.length} models from 9router (${added} new, ${updated} updated).`,
      count: liveModels.length,
    });
  } catch (err: any) {
    console.error('Model sync error:', err);
    return NextResponse.json(
      { error: `Sync failed: ${err.message}` },
      { status: 500 }
    );
  }
}
