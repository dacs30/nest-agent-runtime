import { Injectable, Logger } from '@nestjs/common';
import { MessagesService } from '../conversations/messages.service';
import { MemoryService } from './memory.service';
import { RagService } from './rag.service';
import { Message } from '../database/schemas/conversation.entity';

export interface ContextOptions {
  historyWindow?: number;
  includeHistory?: boolean;
  useMemory?: boolean;
  useRag?: boolean;
  ragQuery?: string;
  ragLimit?: number;
  ragSimilarityThreshold?: number;
  memoryLimit?: number;
}

export interface Context {
  messages: Message[];
  formattedMessages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
  }>;
  memory: string;
  rag: string;
  fullContext: string;
  metadata: {
    messageCount: number;
    memoryResultCount: number;
    ragResultCount: number;
  };
}

@Injectable()
export class ContextService {
  private readonly logger = new Logger(ContextService.name);

  constructor(
    private readonly messagesService: MessagesService,
    private readonly memoryService: MemoryService,
    private readonly ragService: RagService,
  ) {}

  /**
   * Build complete context for orchestration
   */
  async buildContext(
    conversationId: string,
    userId: string,
    options: ContextOptions = {},
  ): Promise<Context> {
    const {
      historyWindow = 10,
      includeHistory = true,
      useMemory = false,
      useRag = false,
      ragQuery = '',
      ragLimit = 10,
      ragSimilarityThreshold = 0.7,
      memoryLimit = 5,
    } = options;

    this.logger.log(`Building context for conversation ${conversationId}`);

    // 1. Load conversation history
    const messages = includeHistory
      ? await this.messagesService.getRecentMessages(
          conversationId,
          historyWindow,
        )
      : [];

    // 2. Search semantic memory (if enabled)
    let memoryResults: any[] = [];
    let memoryText = '';
    if (useMemory && ragQuery) {
      memoryResults = await this.memoryService.searchByText(
        conversationId,
        ragQuery,
        memoryLimit,
      );
      memoryText = this.memoryService.formatMemoryForContext(memoryResults);
    }

    // 3. Search RAG documents (if enabled)
    let ragResults: any[] = [];
    let ragText = '';
    if (useRag && ragQuery) {
      ragResults = await this.ragService.searchByText(
        userId,
        ragQuery,
        ragLimit,
        ragSimilarityThreshold,
      );
      ragText = this.ragService.formatRagForContext(ragResults);
    }

    // 4. Format messages for LLM
    const formattedMessages = this.messagesService.formatForLLM(messages);

    // 5. Build full context string
    const fullContext = this.buildFullContextString(
      memoryText,
      ragText,
      formattedMessages,
    );

    return {
      messages,
      formattedMessages,
      memory: memoryText,
      rag: ragText,
      fullContext,
      metadata: {
        messageCount: messages.length,
        memoryResultCount: memoryResults.length,
        ragResultCount: ragResults.length,
      },
    };
  }

  /**
   * Build a formatted context string
   */
  private buildFullContextString(
    memory: string,
    rag: string,
    messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>,
  ): string {
    const parts: string[] = [];

    if (rag) {
      parts.push('=== Relevant Documents ===');
      parts.push(rag);
      parts.push('');
    }

    if (memory) {
      parts.push('=== Conversation Memory ===');
      parts.push(memory);
      parts.push('');
    }

    if (messages.length > 0) {
      parts.push('=== Conversation History ===');
      parts.push(
        messages
          .map((msg) => `${msg.role.toUpperCase()}: ${msg.content}`)
          .join('\n'),
      );
    }

    return parts.join('\n');
  }

  /**
   * Build context with token limit
   * Truncates context to fit within token budget
   */
  async buildContextWithLimit(
    conversationId: string,
    userId: string,
    options: ContextOptions,
    maxTokens: number,
  ): Promise<Context> {
    const context = await this.buildContext(conversationId, userId, options);

    // Rough token estimation (1 token ≈ 4 characters)
    const estimatedTokens = Math.ceil(context.fullContext.length / 4);

    if (estimatedTokens <= maxTokens) {
      return context;
    }

    // Need to truncate - prioritize recent messages
    this.logger.warn(
      `Context exceeds token limit (${estimatedTokens} > ${maxTokens}), truncating`,
    );

    // Calculate how many messages we can keep
    const avgMessageLength =
      context.fullContext.length / context.formattedMessages.length;
    const targetMessages = Math.floor((maxTokens * 4) / avgMessageLength);

    // Rebuild with smaller window
    return this.buildContext(conversationId, userId, {
      ...options,
      historyWindow: Math.max(1, targetMessages),
    });
  }

  /**
   * Generate a summary of the current context
   * Useful for logging or debugging
   */
  summarizeContext(context: Context): string {
    return `Context: ${context.metadata.messageCount} messages, ${context.metadata.memoryResultCount} memories, ${context.metadata.ragResultCount} documents`;
  }
}
