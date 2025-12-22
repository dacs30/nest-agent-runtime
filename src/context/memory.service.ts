/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import {
  ConversationMemory,
  VectorSearchResult,
} from '../database/schemas/conversation.entity';

@Injectable()
export class MemoryService {
  private readonly logger = new Logger(MemoryService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Store a memory with embedding
   * This will be used by agents to store important information
   */
  async store(
    conversationId: string,
    key: string,
    value: Record<string, any>,
    embedding?: number[],
  ): Promise<ConversationMemory> {
    this.logger.log(
      `Storing memory '${key}' for conversation ${conversationId}`,
    );

    return this.supabase.storeMemory(conversationId, key, value, embedding);
  }

  /**
   * Search conversation memory using vector similarity
   * Requires embeddings to be generated for the query
   */
  async search(
    conversationId: string,
    queryEmbedding: number[],
    limit = 5,
  ): Promise<VectorSearchResult<ConversationMemory>[]> {
    if (!queryEmbedding || queryEmbedding.length === 0) {
      this.logger.warn('Query embedding is empty, skipping memory search');
      return [];
    }

    this.logger.log(
      `Searching memory for conversation ${conversationId} (limit: ${limit})`,
    );

    return this.supabase.searchConversationMemory(
      conversationId,
      queryEmbedding,
      limit,
    );
  }

  /**
   * Generate a simple embedding from text
   * In production, this should call an embedding model (OpenAI, etc.)
   * For now, this is a placeholder
   */
  async generateEmbedding(text: string): Promise<number[]> {
    // TODO: Implement actual embedding generation
    // This should call OpenAI embeddings API or similar
    this.logger.warn('Using placeholder embedding generation');
    return new Array(1536).fill(0);
  }

  /**
   * Store memory with automatic embedding generation
   */
  async storeWithEmbedding(
    conversationId: string,
    key: string,
    value: Record<string, any>,
  ): Promise<ConversationMemory> {
    const text = JSON.stringify(value);
    const embedding = await this.generateEmbedding(text);
    return this.store(conversationId, key, value, embedding);
  }

  /**
   * Search memory using text query (auto-generates embedding)
   */
  async searchByText(
    conversationId: string,
    query: string,
    limit = 5,
  ): Promise<VectorSearchResult<ConversationMemory>[]> {
    const embedding = await this.generateEmbedding(query);
    return this.search(conversationId, embedding, limit);
  }

  /**
   * Format memory results for context building
   */
  formatMemoryForContext(
    results: VectorSearchResult<ConversationMemory>[],
  ): string {
    if (results.length === 0) {
      return '';
    }

    return results
      .map((result) => {
        const { key, value } = result.data;
        return `[Memory: ${key}] ${JSON.stringify(value)} (similarity: ${result.similarity.toFixed(2)})`;
      })
      .join('\n');
  }
}
