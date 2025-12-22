/**
 * Example: Upload documents to Ragie AI for RAG
 *
 * This example shows how to programmatically upload documents
 * to Ragie for use with the orchestration API's RAG features.
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { RagService } from '../src/context/rag.service';
import { readFileSync } from 'fs';

async function uploadDocuments() {
  // Bootstrap the NestJS application
  const app = await NestFactory.createApplicationContext(AppModule);
  const ragService = app.get(RagService);

  const userId = 'example-user-id';

  // Example 1: Upload text content
  console.log('Uploading text content...');
  await ragService.addDocumentWithEmbedding(
    userId,
    `
    Product Features:
    - Multi-agent orchestration with intelligent planning
    - Support for OpenAI and Anthropic models
    - Built-in tool execution system
    - Vector-based semantic search
    - Real-time streaming responses
    - Comprehensive audit logging
    `,
    {
      source: 'product-docs',
      category: 'features',
      version: '1.0',
    },
  );
  console.log('Text content uploaded successfully');

  // Example 2: Upload a file (PDF, DOCX, TXT, etc.)
  // Note: In a real scenario, you would get the File object from a form upload
  console.log('Uploading file...');

  // Create a File object from local file
  const fileContent = readFileSync('./path/to/your/document.pdf');
  const blob = new Blob([fileContent], { type: 'application/pdf' });
  const file = new File([blob], 'product-guide.pdf', {
    type: 'application/pdf',
  });

  const result = await ragService.uploadFile(userId, file, {
    category: 'documentation',
    department: 'product',
  });

  if (result.success) {
    console.log(`File uploaded successfully: ${result.documentId}`);
  } else {
    console.error(`Failed to upload file: ${result.error}`);
  }

  // Example 3: Upload multiple documents in batch
  console.log('Uploading batch of documents...');
  const documents = [
    {
      content: 'FAQ: How to reset password? Navigate to settings...',
      metadata: { category: 'faq', topic: 'account' },
    },
    {
      content: 'Pricing: Our basic plan starts at $29/month...',
      metadata: { category: 'pricing', plan: 'basic' },
    },
    {
      content: 'Integration guide: Connect to our API using...',
      metadata: { category: 'technical', topic: 'api' },
    },
  ];

  for (const doc of documents) {
    await ragService.addDocumentWithEmbedding(
      userId,
      doc.content,
      doc.metadata,
    );
  }
  console.log(`Batch upload complete: ${documents.length} documents`);

  // Example 4: Search documents
  console.log('\nSearching documents...');
  const searchResults = await ragService.searchByText(
    userId,
    'how do I reset my password?',
    5,
  );

  console.log(`Found ${searchResults.length} relevant documents:`);
  searchResults.forEach((result, index) => {
    console.log(`\n${index + 1}. Similarity: ${result.similarity.toFixed(3)}`);
    console.log(`   Content: ${result.data.content.substring(0, 100)}...`);
    console.log(`   Metadata:`, result.data.metadata);
  });

  await app.close();
}

// Run the upload script
uploadDocuments().catch((error) => {
  console.error('Error uploading documents:', error);
  process.exit(1);
});
