#!/usr/bin/env node

/**
 * OpenSearch Setup Script
 * Initializes OpenSearch configuration for Hasfy
 */

import { openSearchService } from '../src/services/opensearch.service';

async function setup() {
  console.log('🚀 Hasfy OpenSearch Setup');
  console.log('=========================\n');

  try {
    // 1. Check cluster health
    console.log('1. Checking cluster health...');
    const health = await openSearchService.getClusterHealth();
    console.log(`   ✓ Cluster status: ${health.status}`);
    console.log(`   ✓ Number of nodes: ${health.number_of_nodes}\n`);

    // 2. Create ingest worker user
    console.log('2. Creating ingest_worker user...');
    await openSearchService.createIngestWorkerUser();
    console.log('   ✓ User created or already exists\n');

    // 3. Create ILM policy
    console.log('3. Creating ILM policy...');
    await openSearchService.createILMPolicy();
    console.log('   ✓ ILM policy created\n');

    // 4. Create S3 snapshot repository
    console.log('4. Creating S3 snapshot repository...');
    try {
      await openSearchService.createSnapshotRepository();
      console.log('   ✓ Snapshot repository created\n');
    } catch (error: any) {
      if (error.response?.status === 409) {
        console.log('   ✓ Snapshot repository already exists\n');
      } else {
        console.log('   ⚠ Warning: Could not create snapshot repository');
        console.log(`     ${error.message}\n`);
      }
    }

    console.log('✅ OpenSearch setup completed successfully!');
    console.log('\nNext steps:');
    console.log('  1. Create a client via the API: POST /api/clients');
    console.log('  2. Generate an API key for the client');
    console.log('  3. Download and install an agent');
    
  } catch (error: any) {
    console.error('\n❌ Setup failed:', error.message);
    if (error.response) {
      console.error('Response:', error.response.data);
    }
    process.exit(1);
  }
}

setup();
