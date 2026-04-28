import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const scriptId = searchParams.get('scriptId') || '';
    const limit = parseInt(searchParams.get('limit') || '50');

    const where: Record<string, unknown> = {};
    if (scriptId) {
      where.scriptId = scriptId;
    }

    const executions = await db.execution.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { script: { select: { name: true, category: true, language: true } } },
    });

    return NextResponse.json(executions);
  } catch (error) {
    console.error('Error fetching executions:', error);
    return NextResponse.json({ error: 'Failed to fetch executions' }, { status: 500 });
  }
}
