import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const language = searchParams.get('language') || '';

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
      ];
    }

    if (category) {
      where.category = category;
    }

    if (language) {
      where.language = language;
    }

    const scripts = await db.script.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { executions: true } } },
    });

    return NextResponse.json(scripts);
  } catch (error) {
    console.error('Error fetching scripts:', error);
    return NextResponse.json({ error: 'Failed to fetch scripts' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, category, language, code, filePath, tags, parameters } = body;

    if (!name || !description || !category || !code) {
      return NextResponse.json(
        { error: 'Name, description, category, and code are required' },
        { status: 400 }
      );
    }

    const script = await db.script.create({
      data: {
        name,
        description,
        category,
        language: language || 'python',
        code,
        filePath: filePath || null,
        tags: tags || '',
        parameters: typeof parameters === 'string' ? parameters : JSON.stringify(parameters || []),
      },
    });

    return NextResponse.json(script, { status: 201 });
  } catch (error) {
    console.error('Error creating script:', error);
    return NextResponse.json({ error: 'Failed to create script' }, { status: 500 });
  }
}
