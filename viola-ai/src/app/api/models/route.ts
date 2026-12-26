import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { listNineRouterModels } from '@/lib/providers/ninerouter';
import { getDefaultModel, getModels } from '@/lib/model-defaults';

/**
 * GET /api/models
 * Returns the models available to the current user.
 * - Super admin: returns all active models registered in the system.
 * - Regular approved staff: returns the one model the admin decided for them.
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
    if (user.role === 'SUPER_ADMIN') {
      const defaultModel = await getDefaultModel(user);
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

    // The admin decides the model, so staff get that one, or the backup while the provider does not offer it.
    const { model, backup } = await getModels(user);
    const mine = [model, backup].find(item => item && liveIds.includes(item.id));
    const userModels = mine ? [{ modelId: mine.id, displayName: mine.name || mine.id, contextSize: mine.contextSize, supportsTools: mine.supportsTools }] : [];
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
      { error: 'Sync failed.' },
      { status: 500 }
    );
  }
}
