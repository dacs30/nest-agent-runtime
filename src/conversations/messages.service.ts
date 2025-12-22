/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { CacheService } from '../database/cache.service';
import { Message } from '../database/schemas/conversation.entity';

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);
  private readonly CACHE_TTL = 300; // 5 minutes
  private readonly CACHE_PREFIX = 'messages:';

  constructor(
    private readonly supabase: SupabaseService,
    private readonly cache: CacheService,
  ) {}

  /**
   * Create a new message
   */
  async create(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: Record<string, any>,
    contentType: 'text' | 'json' | 'image' | 'audio',
    metadata: Record<string, any> = {},
  ): Promise<Message> {
    this.logger.log(
      `Creating ${role} message in conversation ${conversationId}`,
    );

    const message = await this.supabase.createMessage(
      conversationId,
      role,
      content,
      contentType,
      metadata,
    );

    // Invalidate ALL cached messages for this conversation
    // Delete all keys matching: messages:conversationId:*
    await this.cache.delPattern(`${this.CACHE_PREFIX}${conversationId}:*`);

    return message;
  }

  /**
   * Get all messages for a conversation
   */
  async findByConversation(
    conversationId: string,
    limit = 50,
    offset = 0,
  ): Promise<Message[]> {
    const cacheKey = `${this.CACHE_PREFIX}${conversationId}:${limit}:${offset}`;

    // Try cache first
    const cached = await this.cache.get<Message[]>(cacheKey);
    if (cached) {
      return cached;
    }

    // Fetch from database
    const messages = await this.supabase.getConversationMessages(
      conversationId,
      limit,
      offset,
    );

    // Cache it
    await this.cache.set(cacheKey, messages, this.CACHE_TTL);

    return messages;
  }

  /**
   * Get recent messages (for history window)
   */
  async getRecentMessages(
    conversationId: string,
    limit: number,
  ): Promise<Message[]> {
    const messages = await this.findByConversation(conversationId, limit, 0);
    return messages.slice(-limit); // Get the most recent N messages
  }

  /**
   * Create a user message
   */
  async createUserMessage(
    conversationId: string,
    content: any,
    type: 'text' | 'json' | 'image' | 'audio' = 'text',
  ): Promise<Message> {
    return this.create(conversationId, 'user', { content }, type);
  }

  /**
   * Create an assistant message
   */
  async createAssistantMessage(
    conversationId: string,
    content: string,
    metadata: Record<string, any> = {},
  ): Promise<Message> {
    return this.create(
      conversationId,
      'assistant',
      { content },
      'text',
      metadata,
    );
  }

  /**
   * Create a system message
   */
  async createSystemMessage(
    conversationId: string,
    content: string,
  ): Promise<Message> {
    return this.create(conversationId, 'system', { content }, 'text');
  }

  /**
   * Format messages for LLM API calls
   */
  formatForLLM(messages: Message[]): Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }> {
    return messages.map((msg, index) => {
      let contentStr: string;

      // If content is already a string, use it directly
      if (typeof msg.content === 'string') {
        contentStr = msg.content;
      } else if (typeof msg.content === 'object' && msg.content !== null) {
        // If content is an object, try to extract the text
        // Handle various formats: { text: "..." }, { content: "..." }, or plain object
        const contentObj = msg.content;

        if (typeof contentObj.text === 'string') {
          contentStr = contentObj.text;
        } else if (typeof contentObj.content === 'string') {
          contentStr = contentObj.content;
        } else {
          // If no text/content field, stringify the whole object
          contentStr = JSON.stringify(msg.content);
          this.logger.warn(
            `Message ${index} content is object without text/content field, stringifying`,
          );
        }
      } else {
        // Fallback for any other type
        contentStr = String(msg.content);
        this.logger.warn(
          `Message ${index} content is unexpected type: ${typeof msg.content}`,
        );
      }

      return {
        role: msg.role,
        content: contentStr,
      };
    });
  }
}
