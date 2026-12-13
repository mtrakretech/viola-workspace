import { publicErrorMessage } from '@/lib/safe-error';
import { NextResponse } from 'next/server';
import { getAuthenticatedUser, canUseWorkspaceMemory } from '@/lib/auth-user';
import { memoryList, memoryRead, memoryWrite, memoryDelete } from '@/lib/memory/tools';
import { prisma } from '@/lib/prisma';
import { ensureClientSchema } from '@/lib/ensure-client-schema';
import { allowedClientPaths } from '@/lib/memory/workspace-paths';

function normalizeMemoryMarkdown(path: unknown, content: unknown): string {
  if (typeof content !== 'string') return '';
  if (/^---\r?\n[\s\S]*?\r?\n---\r?\n/.test(content)) return content;
  const name = typeof path === 'string' ? path.split('/').pop()?.replace(/\.md$/, '') || 'memory' : 'memory';
  const yamlBlock = content.match(/^((?:[A-Za-z][A-Za-z0-9_-]*:\s*[^\n]*\r?\n)+)\r?\n/);
  if (yamlBlock) return `---\n${yamlBlock[1].trimEnd()}\n---\n\n${content.slice(yamlBlock[0].length)}`;
  return `---\nname: ${name}\ndescription: User-managed memory\n---\n\n${content}`;
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();

  const { searchParams } = new URL(req.url);
  const path = searchParams.get('path');
  const allowed = await allowedClientPaths(req);

  if (path) {
    if (!allowed(path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });
    if (searchParams.get('revisions') === 'true') {
      const file = await prisma.memoryFile.findUnique({ where: { userId_path: { userId: user.id, path } } });
      const revisions = file ? await prisma.memoryRevision.findMany({ where: { fileId: file.id }, orderBy: { createdAt: 'desc' }, take: 30 }) : [];
      return NextResponse.json({ revisions });
    }
    const res = await memoryRead(user.id, path);
    if (!res.success) {
      return NextResponse.json({ error: res.error }, { status: 404 });
    }
    return NextResponse.json({ file: res.data });
  }

  const res = await memoryList(user.id);
  return NextResponse.json({ files: (res.data || []).filter((file: { path: string }) => allowed(file.path)) });
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();

  try {
    const body = await req.json();
    const { path, content, if_version } = body;
    if (typeof path !== 'string' || !(await allowedClientPaths(req))(path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });

    if (body.action === 'restore_revision') {
      const revision = await prisma.memoryRevision.findUnique({ where: { id: body.revisionId }, include: { file: true } });
      if (!revision || revision.file.userId !== user.id || revision.file.path !== path) return NextResponse.json({ error: 'Revision not found.' }, { status: 404 });
      const restored = await memoryWrite(user.id, path, revision.content, revision.file.version, 'USER');
      return restored.success ? NextResponse.json({ success: true, version: restored.current_version }) : NextResponse.json({ error: restored.error }, { status: 409 });
    }

    const res = await memoryWrite(user.id, path, normalizeMemoryMarkdown(path, content), if_version || 'new', 'USER');
    if (!res.success) {
      return NextResponse.json({ error: res.error, details: res }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: res.message, version: res.current_version });
  } catch (err: any) {
    return NextResponse.json({ error: publicErrorMessage(err, 'Failed to save memory file') }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user?.id || user.status !== 'APPROVED') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!canUseWorkspaceMemory(user)) return NextResponse.json({ error: 'Ask your admin for access to this feature.' }, { status: 403 });
  await ensureClientSchema();

  const { searchParams } = new URL(req.url);
  const path = searchParams.get('path');
  const ifVersion = searchParams.get('if_version');

  if (!path || !ifVersion) {
    return NextResponse.json({ error: 'Missing path or if_version' }, { status: 400 });
  }
  if (!(await allowedClientPaths(req))(path)) return NextResponse.json({ error: 'Memory path unavailable.' }, { status: 403 });

  const res = await memoryDelete(user.id, path, ifVersion, 'USER');
  if (!res.success) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }

  return NextResponse.json({ success: true, message: res.message });
}
