export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: Record<string, any>;
  content_type: 'text' | 'json' | 'image' | 'audio';
  metadata: Record<string, any>;
  created_at: Date;
}

export interface AgentStep {
  id: string;
  conversation_id: string;
  message_id: string;
  agent_name: string;
  step_number: number;
  input: Record<string, any>;
  output: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed';
  metadata: Record<string, any>;
  created_at: Date;
  completed_at?: Date;
}

export interface ToolCall {
  id: string;
  agent_step_id: string;
  tool_name: string;
  input: Record<string, any>;
  output: Record<string, any>;
  status: 'pending' | 'running' | 'completed' | 'failed';
  confidence_score: number;
  metadata: Record<string, any>;
  created_at: Date;
}

export interface ConversationMemory {
  id: string;
  conversation_id: string;
  key: string;
  value: Record<string, any>;
  embedding: number[];
  created_at: Date;
  updated_at: Date;
}

export interface RagDocument {
  id: string;
  user_id: string;
  content: string;
  metadata: Record<string, any>;
  embedding: number[];
  created_at: Date;
}

export interface VectorSearchResult<T> {
  data: T;
  similarity: number;
}
