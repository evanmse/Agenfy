import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { configGeneratorService } from '@/services/config-generator.service';
import { packageBuilderService, PackageBuilderService } from '@/services/package-builder.service';
import { z } from 'zod';
import type { OSType } from '@/types';

// Forcer le rendu dynamique pour les query params
export const dynamic = 'force-dynamic';

const downloadSchema = z.object({
  clientId: z.string(),
  osType: z.enum(['windows', 'linux', 'macos']),
  hostname: z.string().min(1),
  osVersion: z.string(),
});

/**
 * POST /api/agents/download - Generate and download agent configuration
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = downloadSchema.parse(body);

    // Get client with active API key
    const client = await prisma.client.findUnique({
      where: { id: validatedData.clientId },
      include: {
        apiKeys: {
          where: {
            revokedAt: null,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!client) {
      return NextResponse.json(
        { error: 'Client not found' },
        { status: 404 }
      );
    }

    if (client.apiKeys.length === 0) {
      return NextResponse.json(
        { error: 'No active API key found for this client' },
        { status: 400 }
      );
    }

    const apiKey = client.apiKeys[0];
    const agentVersion = process.env.AGENT_VERSION || '3.1.9';

    // Generate installation package
    const installPackage = configGeneratorService.generateInstallPackage(
      client.slug,
      validatedData.osType as OSType,
      apiKey.encodedKey,
      agentVersion
    );

    // Register the agent in database
    const agent = await prisma.agent.upsert({
      where: {
        clientId_hostname: {
          clientId: client.id,
          hostname: validatedData.hostname,
        },
      },
      update: {
        osType: validatedData.osType,
        osVersion: validatedData.osVersion,
        agentVersion,
        configVersion: new Date().toISOString(),
        status: 'pending',
      },
      create: {
        clientId: client.id,
        hostname: validatedData.hostname,
        osType: validatedData.osType,
        osVersion: validatedData.osVersion,
        agentVersion,
        configVersion: new Date().toISOString(),
        status: 'pending',
      },
    });

    // Update API key last used
    await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    // Create audit log
    await prisma.auditLog.create({
      data: {
        action: 'download_agent',
        resource: agent.id,
        details: {
          clientName: client.name,
          hostname: validatedData.hostname,
          osType: validatedData.osType,
        },
      },
    });

    return NextResponse.json({
      agent,
      package: installPackage,
      downloadUrl: `/api/agents/${agent.id}/package`,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Error generating agent package:', error);
    return NextResponse.json(
      { error: 'Failed to generate agent package' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/agents/download - Download complete agent package
 * Query params: 
 *   - client (slug): Client identifier
 *   - os (osType): Operating system (windows|linux|macos)
 *   - hostname: Machine hostname (optional, auto-generated if missing)
 *   - format: 'package' (default) or 'config' (legacy config file only)
 * 
 * Exemples:
 *   /api/agents/download?client=acme&os=linux&hostname=server01
 *   /api/agents/download?client=acme&os=windows&hostname=desktop-001
 *   /api/agents/download?client=acme&os=macos&hostname=macbook-pro
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const clientSlug = searchParams.get('client');
    const osType = searchParams.get('os') as OSType;
    const hostname = searchParams.get('hostname');
    const format = searchParams.get('format') || 'package';

    // Validation des paramètres requis
    if (!clientSlug || !osType) {
      return NextResponse.json(
        { error: 'Missing required parameters: client, os' },
        { status: 400 }
      );
    }

    if (!['windows', 'linux', 'macos'].includes(osType)) {
      return NextResponse.json(
        { error: 'Invalid os parameter. Must be: windows, linux, or macos' },
        { status: 400 }
      );
    }

    // Get client with active API key
    const client = await prisma.client.findUnique({
      where: { slug: clientSlug },
      include: {
        apiKeys: {
          where: {
            revokedAt: null,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!client || client.apiKeys.length === 0) {
      return NextResponse.json(
        { error: 'Client not found or no active API key' },
        { status: 404 }
      );
    }

    const apiKey = client.apiKeys[0];
    const agentVersion = process.env.AGENT_VERSION || '3.1.9';
    const ingestUrl = process.env.NEXT_PUBLIC_INGEST_URL || 'https://ingest-os.hasfy.fr';

    // Format legacy: retourner seulement le fichier de configuration
    if (format === 'config') {
      const indexPattern = `hasfy-${client.slug}-syslogs-$Y.$M.$D`;
      const config = configGeneratorService.generateFluentBitConfig({
        clientSlug: client.slug,
        apiKeyEncoded: apiKey.encodedKey,
        ingestUrl,
        osType,
        indexPattern,
        flushInterval: 5,
      });

      return new NextResponse(config, {
        headers: {
          'Content-Type': 'text/plain',
          'Content-Disposition': 'attachment; filename="fluent-bit.conf"',
        },
      });
    }

    // Format package: générer l'archive complète
    const effectiveHostname = hostname || `${clientSlug}-${osType}-${Date.now()}`;
    
    const packageBuffer = await packageBuilderService.buildAgentPackage({
      clientSlug: client.slug,
      clientName: client.name,
      hostname: effectiveHostname,
      osType,
      apiKeyEncoded: apiKey.encodedKey,
      agentVersion,
      ingestUrl,
    });

    // Enregistrer l'agent dans la base de données
    await prisma.agent.upsert({
      where: {
        clientId_hostname: {
          clientId: client.id,
          hostname: effectiveHostname,
        },
      },
      update: {
        osType,
        agentVersion,
        configVersion: new Date().toISOString(),
        status: 'pending',
      },
      create: {
        clientId: client.id,
        hostname: effectiveHostname,
        osType,
        osVersion: 'unknown', // Sera mis à jour lors du premier heartbeat
        agentVersion,
        configVersion: new Date().toISOString(),
        status: 'pending',
      },
    });

    // Logger le téléchargement
    await prisma.auditLog.create({
      data: {
        action: 'download_agent_package',
        resource: `${clientSlug}/${effectiveHostname}`,
        details: {
          clientName: client.name,
          hostname: effectiveHostname,
          osType,
          agentVersion,
        },
      },
    });

    // Mettre à jour la dernière utilisation de la clé API
    await prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    // Déterminer le type MIME et l'extension
    const filename = PackageBuilderService.getPackageFilename(clientSlug, osType);
    const contentType = osType === 'windows' 
      ? 'application/zip'
      : 'application/gzip';

    // Convert Buffer to Uint8Array for NextResponse
    const uint8Array = new Uint8Array(packageBuffer);

    return new NextResponse(uint8Array, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': packageBuffer.length.toString(),
        'X-Agent-Version': agentVersion,
        'X-Client-Slug': clientSlug,
      },
    });
  } catch (error) {
    console.error('Error generating agent package:', error);
    return NextResponse.json(
      { error: 'Failed to generate agent package', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
