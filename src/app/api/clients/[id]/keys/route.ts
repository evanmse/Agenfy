import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { openSearchService } from '@/services/opensearch.service';
import { z } from 'zod';

const generateKeySchema = z.object({
  name: z.string().min(2).max(100),
});

/**
 * POST /api/clients/[id]/keys - Generate new API key for client
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();
    const validatedData = generateKeySchema.parse(body);

    // Get client
    const client = await prisma.client.findUnique({
      where: { id: params.id },
    });

    if (!client) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      );
    }

    // Generate API key in OpenSearch
    const apiKeyResponse = await openSearchService.generateApiKey(
      client.name,
      client.slug
    );

    // Store API key in database
    const apiKey = await prisma.apiKey.create({
      data: {
        clientId: client.id,
        name: validatedData.name,
        keyId: apiKeyResponse.id,
        keySecret: apiKeyResponse.api_key, // Should be encrypted in production
        encodedKey: apiKeyResponse.encoded,
      },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'generate_api_key',
        resource: client.id,
        details: {
          keyName: validatedData.name,
          keyId: apiKeyResponse.id,
        },
      },
    });

    // Return the encoded key only once
    return NextResponse.json({
      apiKey: {
        id: apiKey.id,
        name: apiKey.name,
        keyId: apiKey.keyId,
        encodedKey: apiKey.encodedKey, // Only shown once!
        createdAt: apiKey.createdAt,
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error generating API key:', error);
    return NextResponse.json(
      { error: 'Failed to generate API key' },
      { status: 500 }
    );
  }
}
