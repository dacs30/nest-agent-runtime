import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  Conversation,
  Message,
  AgentStep,
  ToolCall,
  ConversationMemory,
  RagDocument,
  VectorSearchResult,
} from './schemas/conversation.entity';

@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClient;
  private serviceRoleClient: SupabaseClient;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const url = this.configService.get<string>('supabase.url');
    const anonKey = this.configService.get<string>('supabase.anonKey');
    const serviceRoleKey = this.configService.get<string>(
      'supabase.serviceRoleKey',
    );

    if (!url || !anonKey || !serviceRoleKey) {
      throw new Error('Supabase configuration is missing');
    }

    // Client with anon key (respects RLS)
    this.client = createClient(url, anonKey);

    // Client with service role key (bypasses RLS)
    this.serviceRoleClient = createClient(url, serviceRoleKey);

    this.logger.log('Supabase clients initialized');
  }

  /**
   * Get the standard Supabase client (respects RLS)
   */
  getClient(): SupabaseClient {
    return this.client;
  }

  /**
   * Get the service role client (bypasses RLS)
   * Use this for internal operations that need full access
   */
  getServiceRoleClient(): SupabaseClient {
    return this.serviceRoleClient;
  }

  /**
   * Set auth token for user-specific operations
   */
  setAuthToken(token: string) {
    const url = this.configService.get<string>('supabase.url');
    const anonKey = this.configService.get<string>('supabase.anonKey');

    if (!url || !anonKey) {
      throw new Error('Supabase configuration is missing');
    }

    return createClient(url, anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });
  }

  // Conversation operations
  async createConversation(
    userId: string,
    title: string,
    metadata: Record<string, any> = {},
  ): Promise<Conversation> {
    const { data, error } = await this.serviceRoleClient
      .from('conversations')
      .insert({
        user_id: userId,
        title,
        metadata,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to create conversation', error);
      throw new Error(`Failed to create conversation: ${error.message}`);
    }

    return data;
  }

  async getConversation(conversationId: string): Promise<Conversation | null> {
    const { data, error } = await this.serviceRoleClient
      .from('conversations')
      .select()
      .eq('id', conversationId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      this.logger.error('Failed to get conversation', error);
      throw new Error(`Failed to get conversation: ${error.message}`);
    }

    return data;
  }

  async updateConversation(
    conversationId: string,
    updates: Partial<Conversation>,
  ): Promise<Conversation> {
    const { data, error } = await this.serviceRoleClient
      .from('conversations')
      .update(updates)
      .eq('id', conversationId)
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to update conversation', error);
      throw new Error(`Failed to update conversation: ${error.message}`);
    }

    return data;
  }

  // Message operations
  async createMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: Record<string, any>,
    contentType: 'text' | 'json' | 'image' | 'audio',
    metadata: Record<string, any> = {},
  ): Promise<Message> {
    const { data, error } = await this.serviceRoleClient
      .from('messages')
      .insert({
        conversation_id: conversationId,
        role,
        content,
        content_type: contentType,
        metadata,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to create message', error);
      throw new Error(`Failed to create message: ${error.message}`);
    }

    return data;
  }

  async getConversationMessages(
    conversationId: string,
    limit = 50,
    offset = 0,
  ): Promise<Message[]> {
    const { data, error } = await this.serviceRoleClient
      .from('messages')
      .select()
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) {
      this.logger.error('Failed to get messages', error);
      throw new Error(`Failed to get messages: ${error.message}`);
    }

    return data || [];
  }

  // Agent step operations
  async createAgentStep(
    conversationId: string,
    messageId: string,
    agentName: string,
    stepNumber: number,
    input: Record<string, any>,
    metadata: Record<string, any> = {},
  ): Promise<AgentStep> {
    const { data, error } = await this.serviceRoleClient
      .from('agent_steps')
      .insert({
        conversation_id: conversationId,
        message_id: messageId,
        agent_name: agentName,
        step_number: stepNumber,
        input,
        status: 'pending',
        metadata,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to create agent step', error);
      throw new Error(`Failed to create agent step: ${error.message}`);
    }

    return data;
  }

  async updateAgentStep(
    stepId: string,
    updates: Partial<AgentStep>,
  ): Promise<AgentStep> {
    const { data, error } = await this.serviceRoleClient
      .from('agent_steps')
      .update(updates)
      .eq('id', stepId)
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to update agent step', error);
      throw new Error(`Failed to update agent step: ${error.message}`);
    }

    return data;
  }

  async getConversationAgentSteps(
    conversationId: string,
  ): Promise<AgentStep[]> {
    const { data, error } = await this.serviceRoleClient
      .from('agent_steps')
      .select()
      .eq('conversation_id', conversationId)
      .order('step_number', { ascending: true });

    if (error) {
      this.logger.error('Failed to get agent steps', error);
      throw new Error(`Failed to get agent steps: ${error.message}`);
    }

    return data || [];
  }

  // Tool call operations
  async createToolCall(
    agentStepId: string,
    toolName: string,
    input: Record<string, any>,
    confidenceScore?: number,
    metadata: Record<string, any> = {},
  ): Promise<ToolCall> {
    const { data, error } = await this.serviceRoleClient
      .from('tool_calls')
      .insert({
        agent_step_id: agentStepId,
        tool_name: toolName,
        input,
        status: 'pending',
        confidence_score: confidenceScore,
        metadata,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to create tool call', error);
      throw new Error(`Failed to create tool call: ${error.message}`);
    }

    return data;
  }

  async updateToolCall(
    toolCallId: string,
    updates: Partial<ToolCall>,
  ): Promise<ToolCall> {
    const { data, error } = await this.serviceRoleClient
      .from('tool_calls')
      .update(updates)
      .eq('id', toolCallId)
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to update tool call', error);
      throw new Error(`Failed to update tool call: ${error.message}`);
    }

    return data;
  }

  async getToolCallsByAgentStepIds(
    agentStepIds: string[],
  ): Promise<ToolCall[]> {
    if (agentStepIds.length === 0) {
      return [];
    }

    const { data, error } = await this.serviceRoleClient
      .from('tool_calls')
      .select()
      .in('agent_step_id', agentStepIds)
      .order('created_at', { ascending: true });

    if (error) {
      this.logger.error('Failed to get tool calls', error);
      throw new Error(`Failed to get tool calls: ${error.message}`);
    }

    return data || [];
  }

  // Conversation memory operations
  async storeMemory(
    conversationId: string,
    key: string,
    value: Record<string, any>,
    embedding?: number[],
  ): Promise<ConversationMemory> {
    const { data, error } = await this.serviceRoleClient
      .from('conversation_memory')
      .upsert(
        {
          conversation_id: conversationId,
          key,
          value,
          embedding,
        },
        {
          onConflict: 'conversation_id,key',
        },
      )
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to store memory', error);
      throw new Error(`Failed to store memory: ${error.message}`);
    }

    return data;
  }

  async searchConversationMemory(
    conversationId: string,
    queryEmbedding: number[],
    limit = 5,
  ): Promise<VectorSearchResult<ConversationMemory>[]> {
    const { data, error } = await this.serviceRoleClient.rpc(
      'search_conversation_memory',
      {
        p_conversation_id: conversationId,
        p_query_embedding: queryEmbedding,
        p_limit: limit,
      },
    );

    if (error) {
      this.logger.error('Failed to search conversation memory', error);
      throw new Error(`Failed to search conversation memory: ${error.message}`);
    }

    return (
      data?.map((item: any) => ({
        data: {
          id: item.id,
          conversation_id: conversationId,
          key: item.key,
          value: item.value,
          embedding: [],
          created_at: new Date(),
          updated_at: new Date(),
        },
        similarity: item.similarity,
      })) || []
    );
  }

  // RAG document operations
  async createRagDocument(
    userId: string,
    content: string,
    embedding: number[],
    metadata: Record<string, any> = {},
  ): Promise<RagDocument> {
    const { data, error } = await this.serviceRoleClient
      .from('rag_documents')
      .insert({
        user_id: userId,
        content,
        embedding,
        metadata,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Failed to create RAG document', error);
      throw new Error(`Failed to create RAG document: ${error.message}`);
    }

    return data;
  }

  async searchRagDocuments(
    userId: string,
    queryEmbedding: number[],
    limit = 10,
    similarityThreshold = 0.7,
  ): Promise<VectorSearchResult<RagDocument>[]> {
    const { data, error } = await this.serviceRoleClient.rpc(
      'search_rag_documents',
      {
        p_user_id: userId,
        p_query_embedding: queryEmbedding,
        p_limit: limit,
        p_similarity_threshold: similarityThreshold,
      },
    );

    if (error) {
      this.logger.error('Failed to search RAG documents', error);
      throw new Error(`Failed to search RAG documents: ${error.message}`);
    }

    return (
      data?.map((item: any) => ({
        data: {
          id: item.id,
          user_id: userId,
          content: item.content,
          metadata: item.metadata,
          embedding: [],
          created_at: new Date(),
        },
        similarity: item.similarity,
      })) || []
    );
  }
}
