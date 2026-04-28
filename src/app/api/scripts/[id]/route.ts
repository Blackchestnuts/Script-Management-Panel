import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const script = await db.script.findUnique({
      where: { id },
      include: { executions: { orderBy: { createdAt: 'desc' }, take: 50 } },
    });

    if (!script) {
      return NextResponse.json({ error: 'Script not found' }, { status: 404 });
    }

    return NextResponse.json(script);
  } catch (error) {
    console.error('Error fetching script:', error);
    return NextResponse.json({ error: 'Failed to fetch script' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, description, category, language, code, filePath, tags, parameters } = body;

    const existing = await db.script.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Script not found' }, { status: 404 });
    }

    const script = await db.script.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(category !== undefined && { category }),
        ...(language !== undefined && { language }),
        ...(code !== undefined && { code }),
        ...(filePath !== undefined && { filePath }),
        ...(tags !== undefined && { tags }),
        ...(parameters !== undefined && {
          parameters: typeof parameters === 'string' ? parameters : JSON.stringify(parameters),
        }),
      },
    });

    return NextResponse.json(script);
  } catch (error) {
    console.error('Error updating script:', error);
    return NextResponse.json({ error: 'Failed to update script' }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const existing = await db.script.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Script not found' }, { status: 404 });
    }

    await db.script.delete({ where: { id } });

    return NextResponse.json({ message: 'Script deleted successfully' });
  } catch (error) {
    console.error('Error deleting script:', error);
    return NextResponse.json({ error: 'Failed to delete script' }, { status: 500 });
  }
}
