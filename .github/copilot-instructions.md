# Hasfy - Fluent Bit Agent Management Platform

## Project Overview
Hasfy is a SaaS platform for managing Fluent Bit agents that collect logs from client systems (Windows/Mac/Linux) and send them to OpenSearch 2.11 infrastructure.

## Key Features
- OpenSearch API key generation and management
- Fluent Bit agent configuration generation (per OS)
- Agent health monitoring and status tracking
- Agent version management and updates
- Index Lifecycle Management (7-day retention + 90-day S3 archival)
- Client isolation with per-client indexes
- Rate limiting and security controls

## Technology Stack
- **Frontend/Backend**: Next.js 14+ with App Router and TypeScript
- **Database**: PostgreSQL/Prisma for client/agent tracking
- **Search/Logs**: OpenSearch 2.11
- **Storage**: Google Cloud Storage (S3-compatible) for log archival
- **Agent UI**: Python (simple interface with logo and status)

## Architecture
- Load Balancer: ingest-os.hasfy.fr
- OpenSearch Cluster: 10.10.0.11 (os-master-1)
- API Key authentication for agents
- Per-client index pattern: hasfy-{clientname}-{logtype}-YYYY.MM.DD

## Security
- API Key-based authentication (not password)
- TLS/SSL with CA certificate validation
- Rate limiting via Cloud Armor
- Key revocation capability
- Audit logging
