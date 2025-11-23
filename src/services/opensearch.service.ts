import axios, { AxiosInstance } from 'axios';
import type { ApiKeyResponse, ILMPolicy, IndexTemplate, OpenSearchResponse } from '@/types';

export class OpenSearchService {
  private client: AxiosInstance;
  private adminUser: string;
  private adminPassword: string;

  constructor() {
    const host = process.env.OPENSEARCH_HOST || '10.10.0.11';
    const port = process.env.OPENSEARCH_PORT || '9200';
    this.adminUser = process.env.OPENSEARCH_ADMIN_USER || 'admin';
    this.adminPassword = process.env.OPENSEARCH_ADMIN_PASSWORD || '';

    this.client = axios.create({
      baseURL: `https://${host}:${port}`,
      httpsAgent: new (require('https').Agent)({
        rejectUnauthorized: false, // Accept self-signed certs
      }),
      headers: {
        'Content-Type': 'application/json',
      },
      auth: {
        username: this.adminUser,
        password: this.adminPassword,
      },
    });
  }

  /**
   * Create the ingest_worker user if it doesn't exist
   */
  async createIngestWorkerUser(): Promise<void> {
    try {
      await this.client.put('/_security/internalusers/ingest_worker', {
        password: process.env.OPENSEARCH_INGEST_PASSWORD || 'worker_password_safe_internal_only',
        backend_roles: ['hasfy_ingest_role'],
        description: 'Porteur de cles API pour agents clients',
      });
    } catch (error: any) {
      if (error.response?.status !== 409) {
        // 409 means user already exists
        throw error;
      }
    }
  }

  /**
   * Generate API key for a client
   */
  async generateApiKey(clientName: string, clientSlug: string): Promise<ApiKeyResponse> {
    const response = await this.client.post<any>('/_security/api_key', {
      name: `${clientSlug}_log_key`,
      username: 'ingest_worker',
      role_names: ['hasfy_ingest_role'],
    });

    const { id, name, api_key } = response.data;
    const encoded = Buffer.from(`${id}:${api_key}`).toString('base64');

    return {
      id,
      name,
      api_key,
      encoded,
    };
  }

  /**
   * Revoke an API key
   */
  async revokeApiKey(keyId: string): Promise<void> {
    await this.client.delete(`/_security/api_key`, {
      data: {
        ids: [keyId],
      },
    });
  }

  /**
   * Create ILM policy for log retention
   * - Hot phase: 7 days
   * - Cold phase: Move to S3
   * - Delete phase: After 90 days
   */
  async createILMPolicy(policyName: string = 'hasfy-log-policy'): Promise<void> {
    const policy: ILMPolicy = {
      name: policyName,
      hotPhase: {
        minAge: '0ms',
        actions: {
          rollover: {
            maxAge: '1d',
            maxSize: '50gb',
          },
        },
      },
      coldPhase: {
        minAge: '7d',
        actions: {
          readonly: {},
        },
      },
      deletePhase: {
        minAge: '97d', // 7 days hot + 90 days cold
        actions: {
          snapshot: {
            repository: 'hasfy-s3-repo',
          },
          delete: {},
        },
      },
    };

    await this.client.put(`/_plugins/_ism/policies/${policyName}`, policy);
  }

  /**
   * Create index template for client logs
   */
  async createIndexTemplate(clientSlug: string): Promise<void> {
    const template: IndexTemplate = {
      index_patterns: [`hasfy-${clientSlug}-*`],
      template: {
        settings: {
          number_of_shards: 1,
          number_of_replicas: 1,
          'index.lifecycle.name': 'hasfy-log-policy',
          'index.lifecycle.rollover_alias': `hasfy-${clientSlug}-logs`,
        },
        mappings: {
          properties: {
            '@timestamp': { type: 'date' },
            message: { type: 'text' },
            hostname: { type: 'keyword' },
            level: { type: 'keyword' },
            source: { type: 'keyword' },
            tags: { type: 'keyword' },
          },
        },
      },
    };

    await this.client.put(`/_index_template/hasfy-${clientSlug}-template`, template);
  }

  /**
   * Create S3 snapshot repository for log archival
   */
  async createSnapshotRepository(): Promise<void> {
    const repository = {
      type: 's3',
      settings: {
        bucket: process.env.GCS_BUCKET_NAME || 'hasfy-logs-archive',
        region: 'auto',
        endpoint: process.env.GCS_ENDPOINT || 'https://storage.googleapis.com',
        access_key: process.env.GCS_ACCESS_KEY_ID,
        secret_key: process.env.GCS_SECRET_ACCESS_KEY,
        compress: true,
        base_path: 'opensearch-snapshots',
      },
    };

    await this.client.put('/_snapshot/hasfy-s3-repo', repository);
  }

  /**
   * Check cluster health
   */
  async getClusterHealth(): Promise<any> {
    const response = await this.client.get('/_cluster/health');
    return response.data;
  }

  /**
   * Get index statistics for a client
   */
  async getClientIndexStats(clientSlug: string): Promise<any> {
    const response = await this.client.get(`/hasfy-${clientSlug}-*/_stats`);
    return response.data;
  }

  /**
   * Search logs for a specific client
   */
  async searchLogs(clientSlug: string, query: any, from: number = 0, size: number = 100): Promise<any> {
    const response = await this.client.post(`/hasfy-${clientSlug}-*/_search`, {
      from,
      size,
      query,
      sort: [{ '@timestamp': { order: 'desc' } }],
    });

    return response.data;
  }
}

export const openSearchService = new OpenSearchService();
