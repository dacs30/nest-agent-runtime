import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Ragie } from 'ragie';
import OpenAI from 'openai';
import { SupabaseService } from '../database/supabase.service';
import {
  RagDocument,
  VectorSearchResult,
} from '../database/schemas/conversation.entity';

@Injectable()
export class RagService implements OnModuleInit {
  private readonly logger = new Logger(RagService.name);
  private ragieClient: Ragie | null = null;
  private openaiClient: OpenAI | null = null;
  private readonly useRagie: boolean;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly configService: ConfigService,
  ) {
    this.useRagie = !!this.configService.get<string>('ragie.apiKey');
  }

  onModuleInit() {
    // Initialize Ragie client
    const ragieApiKey = this.configService.get<string>('ragie.apiKey');
    if (ragieApiKey) {
      this.ragieClient = new Ragie({
        auth: ragieApiKey,
      });
      this.logger.log('Ragie AI client initialized');
    } else {
      this.logger.warn(
        'Ragie API key not configured, using fallback Supabase storage',
      );
    }

    // Initialize OpenAI client for embeddings (fallback)
    const openaiApiKey = this.configService.get<string>('openai.apiKey');
    if (openaiApiKey) {
      this.openaiClient = new OpenAI({
        apiKey: openaiApiKey,
      });
      this.logger.log('OpenAI client initialized for embeddings');
    }
  }

  /**
   * Add a document to the RAG index
   * Uses Ragie AI if available, otherwise falls back to Supabase
   */
  async addDocument(
    userId: string,
    content: string,
    embedding: number[],
    metadata: Record<string, any> = {},
  ): Promise<RagDocument> {
    this.logger.log(`Adding RAG document for user ${userId}`);

    // If Ragie is available, upload to Ragie
    if (this.ragieClient) {
      try {
        // Create a text file blob for Ragie
        const blob = new Blob([content], { type: 'text/plain' });
        const file = new File([blob], `doc-${Date.now()}.txt`, {
          type: 'text/plain',
        });

        const result = await this.ragieClient.documents.create({
          file,
          metadata: {
            userId,
            ...metadata,
          },
        });

        this.logger.log(`Document uploaded to Ragie: ${result.id}`);

        // Store reference in Supabase for tracking
        return this.supabase.createRagDocument(userId, content, embedding, {
          ...metadata,
          ragieDocumentId: result.id,
        });
      } catch (error) {
        this.logger.error('Failed to upload to Ragie, using fallback', error);
        // Fall through to Supabase fallback
      }
    }

    // Fallback: use Supabase storage
    return this.supabase.createRagDocument(
      userId,
      content,
      embedding,
      metadata,
    );
  }

  /**
   * Search RAG documents using vector similarity
   */
  async search(
    userId: string,
    queryEmbedding: number[],
    limit = 10,
    similarityThreshold = 0.7,
  ): Promise<VectorSearchResult<RagDocument>[]> {
    if (!queryEmbedding || queryEmbedding.length === 0) {
      this.logger.warn('Query embedding is empty, skipping RAG search');
      return [];
    }

    this.logger.log(
      `Searching RAG documents for user ${userId} (limit: ${limit}, threshold: ${similarityThreshold})`,
    );

    return this.supabase.searchRagDocuments(
      userId,
      queryEmbedding,
      limit,
      similarityThreshold,
    );
  }

  /**
   * Generate embedding for text using OpenAI
   * Used for Supabase fallback when Ragie is unavailable
   */
  async generateEmbedding(text: string): Promise<number[]> {
    if (!this.openaiClient) {
      this.logger.warn(
        'OpenAI not configured, using zero vector (searches will not work properly)',
      );
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return new Array(1536).fill(0);
    }

    try {
      const response = await this.openaiClient.embeddings.create({
        model: 'text-embedding-3-small',
        input: text,
        encoding_format: 'float',
      });

      return response.data[0].embedding;
    } catch (error) {
      this.logger.error('Failed to generate embedding with OpenAI', error);
      // Return zero vector as last resort
      // eslint-disable-next-line @typescript-eslint/no-unsafe-return
      return new Array(1536).fill(0);
    }
  }

  /**
   * Add document with automatic embedding generation
   */
  async addDocumentWithEmbedding(
    userId: string,
    content: string,
    metadata: Record<string, any> = {},
  ): Promise<RagDocument> {
    const embedding = await this.generateEmbedding(content);
    return this.addDocument(userId, content, embedding, metadata);
  }

  /**
   * Search documents using text query
   * Uses Ragie AI retrieval if available, otherwise falls back to Supabase
   */
  async searchByText(
    userId: string,
    query: string,
    limit = 10,
    similarityThreshold = 0.7,
  ): Promise<VectorSearchResult<RagDocument>[]> {
    this.logger.log(
      `Searching documents for user ${userId} with query: "${query}"`,
    );

    // If Ragie is available, use Ragie retrieval
    if (this.ragieClient) {
      try {
        const result = await this.ragieClient.retrievals.retrieve({
          query,
          topK: limit,
          rerank: true,
          filter: {
            userId: { eq: userId },
          },
        });

        this.logger.log(
          `Ragie returned ${result.scoredChunks?.length || 0} chunks`,
        );

        // Transform Ragie results to our format
        return (
          result.scoredChunks?.map((chunk) => ({
            data: {
              id: chunk.id || '',
              user_id: userId,
              content: chunk.text || '',
              metadata: {
                ...chunk.metadata,
                ...chunk.documentMetadata,
                chunkIndex: chunk.index,
              },
              embedding: [],
              created_at: new Date(),
            },
            similarity: chunk.score || 0,
          })) || []
        );
      } catch (error) {
        this.logger.error('Failed to search with Ragie, using fallback', error);
        // Fall through to Supabase fallback
      }
    }

    // Fallback: use Supabase with embeddings
    const embedding = await this.generateEmbedding(query);
    return this.search(userId, embedding, limit, similarityThreshold);
  }

  /**
   * Format RAG results for context building
   */
  formatRagForContext(results: VectorSearchResult<RagDocument>[]): string {
    if (results.length === 0) {
      return '';
    }

    return results
      .map((result, index) => {
        const { content, metadata } = result.data;
        const metaStr =
          Object.keys(metadata).length > 0
            ? ` (${JSON.stringify(metadata)})`
            : '';
        return `[Document ${index + 1}${metaStr}] ${content} (similarity: ${result.similarity.toFixed(2)})`;
      })
      .join('\n\n');
  }

  /**
   * Upload a file directly to Ragie (supports PDF, DOCX, TXT, etc.)
   * Only available when Ragie is configured
   */
  async uploadFile(
    userId: string,
    file: File,
    metadata: Record<string, any> = {},
  ): Promise<{ success: boolean; documentId?: string; error?: string }> {
    if (!this.ragieClient) {
      return {
        success: false,
        error: 'Ragie AI is not configured',
      };
    }

    try {
      this.logger.log(
        `Uploading file to Ragie for user ${userId}: ${file.name}`,
      );

      const result = await this.ragieClient.documents.create({
        file,
        metadata: {
          userId,
          ...metadata,
        },
      });

      this.logger.log(`File uploaded to Ragie: ${result.id}`);

      return {
        success: true,
        documentId: result.id,
      };
    } catch (error: unknown) {
      this.logger.error('Failed to upload file to Ragie', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Ragie error',
      };
    }
  }

  /**
   * Chunk text into smaller pieces for RAG indexing
   * Useful when adding large documents
   */
  chunkText(
    text: string,
    chunkSize = 500,
    overlap = 50,
  ): Array<{ content: string; index: number }> {
    const chunks: Array<{ content: string; index: number }> = [];
    const words = text.split(' ');

    for (let i = 0; i < words.length; i += chunkSize - overlap) {
      const chunk = words.slice(i, i + chunkSize).join(' ');
      chunks.push({
        content: chunk,
        index: chunks.length,
      });
    }

    return chunks;
  }

  /**
   * Add a large document by chunking it first
   */
  async addDocumentChunked(
    userId: string,
    content: string,
    metadata: Record<string, any> = {},
    chunkSize = 500,
    overlap = 50,
  ): Promise<RagDocument[]> {
    const chunks = this.chunkText(content, chunkSize, overlap);
    this.logger.log(`Adding ${chunks.length} chunks for user ${userId}`);

    const documents: RagDocument[] = [];
    for (const chunk of chunks) {
      const chunkMetadata = {
        ...metadata,
        chunkIndex: chunk.index,
        totalChunks: chunks.length,
      };
      const doc = await this.addDocumentWithEmbedding(
        userId,
        chunk.content,
        chunkMetadata,
      );
      documents.push(doc);
    }

    return documents;
  }
}
