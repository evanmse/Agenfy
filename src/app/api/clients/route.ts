import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { openSearchService } from '@/services/opensearch.service';
import { z } from 'zod';

const createClientSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
});

/**
 * GET /api/clients - List all clients
 */
export async function GET() {
  try {
    const clients = await prisma.client.findMany({
      include: {
        apiKeys: {
          where: {
            revokedAt: null,
          },
        },
        agents: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return NextResponse.json({ clients });
  } catch (error) {
    console.error('Error fetching clients:', error);
    return NextResponse.json(
      { error: 'Failed to fetch clients' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/clients - Create a new client
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = createClientSchema.parse(body);

    // Generate slug from name (lowercase, no spaces)
    const slug = validatedData.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .substring(0, 50);

    // Check if slug already exists
    const existingClient = await prisma.client.findUnique({
      where: { slug },
    });

    if (existingClient) {
      return NextResponse.json(
        { error: 'Client with this name already exists' },
        { status: 409 }
      );
    }

    // Create client
    const client = await prisma.client.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        slug,
      },
    });

    // Generate initial API key for the client
    const apiKeyResponse = await openSearchService.generateApiKey(
      client.name,
      client.slug
    );

    // Store API key in database
    await prisma.apiKey.create({
      data: {
        clientId: client.id,
        name: `${client.name} - Initial Key`,
        keyId: apiKeyResponse.id,
        keySecret: apiKeyResponse.api_key, // Should be encrypted in production
        encodedKey: apiKeyResponse.encoded,
      },
    });

    // Create index template for this client
    await openSearchService.createIndexTemplate(client.slug);

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'create_client',
        resource: client.id,
        details: {
          clientName: client.name,
          slug: client.slug,
        },
      },
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error creating client:', error);
    return NextResponse.json(
      { error: 'Failed to create client' },
      { status: 500 }
    );
  }
}
