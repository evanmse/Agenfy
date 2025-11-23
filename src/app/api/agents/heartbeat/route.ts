import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

const heartbeatSchema = z.object({
  agentId: z.string(),
  status: z.enum(['active', 'error']),
  eventsProcessed: z.number().optional(),
  errors: z.array(z.string()).optional(),
  cpuUsage: z.number().optional(),
  memoryUsage: z.number().optional(),
});

/**
 * POST /api/agents/heartbeat - Agent heartbeat endpoint
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = heartbeatSchema.parse(body);

    // Update agent status
    const agent = await prisma.agent.update({
      where: { id: validatedData.agentId },
      data: {
        status: validatedData.status,
        lastHeartbeat: new Date(),
        updatedAt: new Date(),
      },
    });

    // Record health metrics
    await prisma.agentHealth.create({
      data: {
        agentId: validatedData.agentId,
        status: validatedData.status,
        eventsProcessed: validatedData.eventsProcessed || 0,
        errors: validatedData.errors || [],
        cpuUsage: validatedData.cpuUsage,
        memoryUsage: validatedData.memoryUsage,
      },
    });

    return NextResponse.json({ success: true, agent });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error processing heartbeat:', error);
    return NextResponse.json(
      { error: 'Failed to process heartbeat' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/agents/heartbeat - Get agents that haven't sent heartbeat recently
 */
export async function GET() {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    const inactiveAgents = await prisma.agent.findMany({
      where: {
        OR: [
          {
            lastHeartbeat: {
              lt: fiveMinutesAgo,
            },
          },
          {
            lastHeartbeat: null,
          },
        ],
        status: {
          not: 'inactive',
        },
      },
      include: {
        client: {
          select: {
            name: true,
            slug: true,
          },
        },
      },
    });

    // Mark agents as inactive
    await prisma.agent.updateMany({
      where: {
        id: {
          in: inactiveAgents.map(a => a.id),
        },
      },
      data: {
        status: 'inactive',
      },
    });

    return NextResponse.json({ inactiveAgents });
  } catch (error) {
    console.error('Error checking heartbeats:', error);
    return NextResponse.json(
      { error: 'Failed to check heartbeats' },
      { status: 500 }
    );
  }
}
