import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { CacheService } from '../database/cache.service';
import { Conversation } from '../database/schemas/conversation.entity';

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);
  private readonly CACHE_TTL = 300; // 5 minutes
  private readonly CACHE_PREFIX = 'conversation:';

  constructor(
    private readonly supabase: SupabaseService,
    private readonly cache: CacheService,
  ) {}

  /**
   * Create a new conversation
   */
  async create(
    userId: string,
    title: string,
    metadata: Record<string, any> = {},
  ): Promise<Conversation> {
    this.logger.log(`Creating conversation for user ${userId}`);

    const conversation = await this.supabase.createConversation(
      userId,
      title,
      metadata,
    );

    // Cache the new conversation
    await this.cache.set(
      `${this.CACHE_PREFIX}${conversation.id}`,
      conversation,
      this.CACHE_TTL,
    );

    return conversation;
  }

  /**
   * Get a conversation by ID
   */
  async findById(conversationId: string): Promise<Conversation> {
    // Try cache first
    const cached = await this.cache.get<Conversation>(
      `${this.CACHE_PREFIX}${conversationId}`,
    );
    if (cached) {
      return cached;
    }

    // Fetch from database
    const conversation = await this.supabase.getConversation(conversationId);
    if (!conversation) {
      throw new NotFoundException(`Conversation ${conversationId} not found`);
    }

    // Cache it
    await this.cache.set(
      `${this.CACHE_PREFIX}${conversationId}`,
      conversation,
      this.CACHE_TTL,
    );

    return conversation;
  }

  /**
   * Update a conversation
   */
  async update(
    conversationId: string,
    updates: Partial<Conversation>,
  ): Promise<Conversation> {
    const conversation = await this.supabase.updateConversation(
      conversationId,
      updates,
    );

    // Invalidate cache
    await this.cache.del(`${this.CACHE_PREFIX}${conversationId}`);

    return conversation;
  }

  /**
   * Get or create a conversation
   * Used when conversationId is optional in the request
   */
  async getOrCreate(
    userId: string,
    conversationId?: string,
    title?: string,
  ): Promise<Conversation> {
    if (conversationId) {
      return this.findById(conversationId);
    }

    // Create a new conversation
    const defaultTitle = title || `Conversation ${new Date().toISOString()}`;
    return this.create(userId, defaultTitle);
  }

  /**
   * Update conversation title based on first message
   */
  async updateTitleFromContent(
    conversationId: string,
    content: string,
  ): Promise<void> {
    // Extract a title from the content (first 50 chars)
    const title = content.substring(0, 50).replace(/\n/g, ' ').trim();
    if (title) {
      await this.update(conversationId, { title });
    }
  }

  /**
   * Add metadata to a conversation
   */
  async addMetadata(
    conversationId: string,
    metadata: Record<string, any>,
  ): Promise<Conversation> {
    const conversation = await this.findById(conversationId);
    const updatedMetadata = {
      ...conversation.metadata,
      ...metadata,
    };
    return this.update(conversationId, { metadata: updatedMetadata });
  }
}
