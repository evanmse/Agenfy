// Types for Hasfy Platform

export type OSType = 'windows' | 'linux' | 'macos';

export type AgentStatus = 'active' | 'inactive' | 'error' | 'pending';

export interface Client {
  id: string;
  name: string;
  slug: string; // Normalized name for index patterns (e.g., "clientalpha")
  createdAt: Date;
  updatedAt: Date;
  apiKeys: ApiKey[];
  agents: Agent[];
}

export interface ApiKey {
  id: string;
  clientId: string;
  name: string;
  keyId: string; // OpenSearch API Key ID
  keySecret: string; // OpenSearch API Key secret
  encodedKey: string; // Base64 encoded "id:secret"
  createdAt: Date;
  revokedAt?: Date;
  lastUsedAt?: Date;
}

export interface Agent {
  id: string;
  clientId: string;
  hostname: string;
  osType: OSType;
  osVersion: string;
  agentVersion: string;
  status: AgentStatus;
  lastHeartbeat?: Date;
  ipAddress?: string;
  configVersion: string;
  installedAt: Date;
  updatedAt: Date;
}

export interface AgentConfig {
  clientSlug: string;
  apiKeyEncoded: string;
  ingestUrl: string;
  osType: OSType;
  indexPattern: string;
  flushInterval: number;
  caCertificate?: string;
}

export interface ILMPolicy {
  name: string;
  hotPhase: {
    minAge: string;
    actions: {
      rollover?: {
        maxAge?: string;
        maxSize?: string;
      };
    };
  };
  coldPhase: {
    minAge: string;
    actions: {
      readonly?: {};
      allocation?: {
        require: Record<string, string>;
      };
    };
  };
  deletePhase: {
    minAge: string;
    actions: {
      snapshot?: {
        repository: string;
      };
      delete?: {};
    };
  };
}

export interface AgentHealth {
  agentId: string;
  status: AgentStatus;
  lastHeartbeat: Date;
  eventsProcessed: number;
  errors: string[];
  cpuUsage?: number;
  memoryUsage?: number;
}

export interface DownloadRequest {
  clientId: string;
  osType: OSType;
  hostname: string;
  osVersion: string;
}

export interface OpenSearchResponse<T = any> {
  statusCode: number;
  body: T;
}

export interface ApiKeyResponse {
  id: string;
  name: string;
  api_key: string;
  encoded: string;
}

export interface IndexTemplate {
  index_patterns: string[];
  template: {
    settings: {
      number_of_shards: number;
      number_of_replicas: number;
      'index.lifecycle.name'?: string;
      'index.lifecycle.rollover_alias'?: string;
    };
    mappings: {
      properties: Record<string, any>;
    };
  };
}
