import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';
import { memoryWrite, memoryDelete, parseFrontmatter } from '@/lib/memory/tools';
import { consolidateUserMemory } from '@/lib/memory/consolidate';

export async function GET(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  const path = searchParams.get('path');
   const showAudits = searchParams.get('audits') === 'true';
   const showRevisions = searchParams.get('revisions') === 'true';

  if (!userId) {
    return NextResponse.json({ error: 'userId is required' }, { status: 400 });
  }

  try {
    // If requesting audits
    if (showAudits) {
      const audits = await prisma.memoryAudit.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return NextResponse.json({ audits });
    }
    if (showRevisions && path) {
      const file = await prisma.memoryFile.findUnique({ where: { userId_path: { userId, path } } });
      const revisions = file ? await prisma.memoryRevision.findMany({ where: { fileId: file.id }, orderBy: { createdAt: 'desc' }, take: 30 }) : [];
      return NextResponse.json({ revisions });
    }

    // If requesting specific file content
    if (path) {
      const file = await prisma.memoryFile.findUnique({
        where: { userId_path: { userId, path } },
      });
      if (!file) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }
      return NextResponse.json({ file });
    }

    // List all files for user
    const files = await prisma.memoryFile.findMany({
      where: { userId },
      orderBy: { path: 'asc' },
    });

    const formatted = files.map((f) => {
      const { description } = parseFrontmatter(f.content);
      return {
        id: f.id,
        path: f.path,
        description,
        version: f.version,
        sizeBytes: f.sizeBytes,
        updatedAt: f.updatedAt,
        isShared: f.isShared,
      };
    });

    return NextResponse.json({ files: formatted });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to fetch memory') }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { userId, path, content, if_version, action } = body;

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    // Trigger manual consolidation
    if (action === 'consolidate') {
      const result = await consolidateUserMemory(userId);
      return NextResponse.json({ success: true, result });
    }

    if (action === 'bulk_copy') {
      const targetUserIds = Array.isArray(body.targetUserIds) ? body.targetUserIds.filter((id: unknown) => typeof id === 'string' && id !== userId) : [];
      if (!path || !targetUserIds.length) return NextResponse.json({ error: 'Select a source file and at least one target user.' }, { status: 400 });
      const source = await prisma.memoryFile.findUnique({ where: { userId_path: { userId, path } } });
      if (!source) return NextResponse.json({ error: 'Source file not found.' }, { status: 404 });
      let copied = 0;
      for (const targetUserId of targetUserIds) {
        const existing = await prisma.memoryFile.findUnique({ where: { userId_path: { userId: targetUserId, path } } });
        const result = await memoryWrite(targetUserId, path, source.content, existing?.version || 'new', `ADMIN:${user.id}`);
        if (result.success) copied++;
      }
      return NextResponse.json({ success: true, copied });
    }

    if (action === 'set_shared') {
      if (!path || typeof body.isShared !== 'boolean') return NextResponse.json({ error: 'Path and isShared are required.' }, { status: 400 });
      const file = await prisma.memoryFile.update({ where: { userId_path: { userId, path } }, data: { isShared: body.isShared } });
      return NextResponse.json({ success: true, isShared: file.isShared });
    }

    if (action === 'restore_revision') {
      const revision = await prisma.memoryRevision.findUnique({ where: { id: body.revisionId } });
      if (!revision) return NextResponse.json({ error: 'Revision not found.' }, { status: 404 });
      const file = await prisma.memoryFile.findFirst({ where: { id: revision.fileId, userId } });
      if (!file) return NextResponse.json({ error: 'File not found.' }, { status: 404 });
      const restored = await memoryWrite(userId, file.path, revision.content, file.version, `ADMIN:${user.id}`);
      return restored.success ? NextResponse.json({ success: true, version: restored.current_version }) : NextResponse.json({ error: restored.error }, { status: 409 });
    }

    if (!path || content === undefined) {
      return NextResponse.json({ error: 'Missing path or content' }, { status: 400 });
    }

    const versionToUse = if_version || 'new';
    const writeRes = await memoryWrite(
      userId,
      path,
      content,
      versionToUse,
      `ADMIN:${user.id}`
    );

    if (!writeRes.success) {
      return NextResponse.json({ error: writeRes.error, details: writeRes }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: writeRes.message, version: writeRes.current_version });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to save memory') }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  const path = searchParams.get('path');

  if (!userId || !path) {
    return NextResponse.json({ error: 'Missing userId or path' }, { status: 400 });
  }

  try {
    const file = await prisma.memoryFile.findUnique({
      where: { userId_path: { userId, path } },
    });

    if (!file) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    const deleteRes = await memoryDelete(userId, path, file.version, `ADMIN:${user.id}`);
    if (!deleteRes.success) {
      return NextResponse.json({ error: deleteRes.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to delete memory') }, { status: 500 });
  }
}
