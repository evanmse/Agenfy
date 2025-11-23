import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Forcer le rendu dynamique
export const dynamic = 'force-dynamic';

/**
 * GET /api/agents - List all agents with their clients
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const clientId = searchParams.get('clientId');
    const status = searchParams.get('status');

    const where: any = {};
    
    if (clientId) {
      where.clientId = clientId;
    }
    
    if (status) {
      where.status = status;
    }

    const agents = await prisma.agent.findMany({
      where,
      include: {
        client: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
      orderBy: {
        lastHeartbeat: 'desc',
      },
    });

    return NextResponse.json({ agents });
  } catch (error) {
    console.error('Error fetching agents:', error);
    return NextResponse.json(
      { error: 'Failed to fetch agents' },
      { status: 500 }
    );
  }
}
