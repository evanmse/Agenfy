#!/usr/bin/env node

/**
 * Test script to verify OpenSearch connection
 */

import { openSearchService } from '../src/services/opensearch.service';

async function testConnection() {
  console.log('Testing OpenSearch connection...\n');

  try {
    const health = await openSearchService.getClusterHealth();
    
    console.log('✅ Connection successful!');
    console.log('\nCluster Information:');
    console.log('-------------------');
    console.log(`Status: ${health.status}`);
    console.log(`Cluster Name: ${health.cluster_name}`);
    console.log(`Number of Nodes: ${health.number_of_nodes}`);
    console.log(`Active Shards: ${health.active_shards}`);
    console.log(`Relocating Shards: ${health.relocating_shards}`);
    console.log(`Unassigned Shards: ${health.unassigned_shards}`);
    
  } catch (error: any) {
    console.error('❌ Connection failed:', error.message);
    if (error.code === 'ECONNREFUSED') {
      console.error('\nMake sure:');
      console.error('  1. OpenSearch is running');
      console.error('  2. OPENSEARCH_HOST is correct in .env');
      console.error('  3. Firewall allows connection to port 9200');
    }
    process.exit(1);
  }
}

testConnection();
