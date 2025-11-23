import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/clients/[id] - Get client by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const client = await prisma.client.findUnique({
      where: { id: params.id },
      include: {
        apiKeys: {
          where: {
            revokedAt: null,
          },
          select: {
            id: true,
            name: true,
            keyId: true,
            createdAt: true,
            lastUsedAt: true,
            // Don't expose the actual key
            keySecret: false,
            encodedKey: false,
          },
        },
        agents: {
          orderBy: {
            lastHeartbeat: 'desc',
          },
        },
      },
    });

    if (!client) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ client });
  } catch (error) {
    console.error('Error fetching client:', error);
    return NextResponse.json(
      { error: 'Failed to fetch client' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/clients/[id] - Delete a client
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Get client with API keys
    const client = await prisma.client.findUnique({
      where: { id: params.id },
      include: {
        apiKeys: {
          where: {
            revokedAt: null,
          },
        },
      },
    });

    if (!client) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      );
    }

    // Revoke all active API keys in OpenSearch
    // Note: Implement proper error handling for production
    for (const apiKey of client.apiKeys) {
      try {
        // await openSearchService.revokeApiKey(apiKey.keyId);
      } catch (error) {
        console.error(`Failed to revoke key ${apiKey.keyId}:`, error);
      }
    }

    // Delete client (cascade will delete API keys and agents)
    await prisma.client.delete({
      where: { id: params.id },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'delete_client',
        resource: params.id,
        details: {
          clientName: client.name,
        },
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting client:', error);
    return NextResponse.json(
      { error: 'Failed to delete client' },
      { status: 500 }
    );
  }
}
