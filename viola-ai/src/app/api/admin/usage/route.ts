import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  const user = await getAuthenticatedUser();

  if (!user || user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const days = parseInt(searchParams.get('days') || '30', 10);
  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  try {
    // Total aggregate stats
    const totalAggregates = await prisma.usageEvent.aggregate({
      where: { createdAt: { gte: startDate } },
      _sum: {
        promptTokens: true,
        completionTokens: true,
        costEstimate: true,
      },
      _count: {
        id: true,
      },
    });

    // Recent events
    const recentEvents = await prisma.usageEvent.findMany({
      where: {
        createdAt: { gte: startDate },
      },
      include: {
        user: {
          select: { displayName: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    // Usage by User
    const byUserRaw = await prisma.usageEvent.groupBy({
      by: ['userId'],
      _sum: {
        promptTokens: true,
        completionTokens: true,
        costEstimate: true,
      },
      _count: { id: true },
      where: { createdAt: { gte: startDate } },
    });

    const userDetails = await prisma.user.findMany({
      where: { id: { in: byUserRaw.map((u) => u.userId) } },
      select: { id: true, displayName: true, email: true },
    });

    const userMap = new Map(userDetails.map((u) => [u.id, u]));

    const byUser = byUserRaw.map((u) => ({
      userId: u.userId,
      user: userMap.get(u.userId) || { displayName: 'Unknown', email: 'unknown' },
      promptTokens: u._sum.promptTokens || 0,
      completionTokens: u._sum.completionTokens || 0,
      totalTokens: (u._sum.promptTokens || 0) + (u._sum.completionTokens || 0),
      costEstimate: u._sum.costEstimate || 0,
      requestCount: u._count.id,
    }));

    // Usage by Model
    const byModelRaw = await prisma.usageEvent.groupBy({
      by: ['modelId'],
      _sum: {
        promptTokens: true,
        completionTokens: true,
        costEstimate: true,
      },
      _count: { id: true },
      where: { createdAt: { gte: startDate } },
    });

    const byModel = byModelRaw.map((m) => ({
      modelId: m.modelId,
      promptTokens: m._sum.promptTokens || 0,
      completionTokens: m._sum.completionTokens || 0,
      totalTokens: (m._sum.promptTokens || 0) + (m._sum.completionTokens || 0),
      costEstimate: m._sum.costEstimate || 0,
      requestCount: m._count.id,
    }));

    return NextResponse.json({
      summary: {
        totalRequests: totalAggregates._count.id || 0,
        totalPromptTokens: totalAggregates._sum.promptTokens || 0,
        totalCompletionTokens: totalAggregates._sum.completionTokens || 0,
        totalTokens: (totalAggregates._sum.promptTokens || 0) + (totalAggregates._sum.completionTokens || 0),
        totalCost: totalAggregates._sum.costEstimate || 0,
      },
      byUser,
      byModel,
      recentEvents,
    });
  } catch (err: any) {
    console.error('Usage stats error:', err);
    return NextResponse.json({ error: 'Failed to fetch usage metrics' }, { status: 500 });
  }
}
