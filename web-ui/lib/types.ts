// API Types matching the NestJS backend

export interface OrchestrateRequest {
  conversationId?: string;
  input: {
    type: 'text' | 'json' | 'image' | 'audio';
    content: string | Record<string, unknown>;
  };
  options?: {
    execution?: {
      reasoningLevel?: 'quick' | 'balanced' | 'deep';
      maxSteps?: number;
      planningMode?: 'none' | 'simple' | 'adaptive' | 'full';
      parallelToolExecution?: boolean;
    };
    agents?: {
      allowedAgents?: string[];
      deniedAgents?: string[];
      defaultAgent?: string;
    };
    tools?: {
      allowedTools?: string[];
      deniedTools?: string[];
      maxToolCalls?: number;
      confidenceThreshold?: number;
    };
    models?: {
      preferredModel?: string;
      fallbackModels?: string[];
      maxTokens?: number;
      temperature?: number;
      costPreference?: 'low' | 'balanced' | 'performance';
    };
    context?: {
      historyWindow?: number;
      includeHistory?: boolean;
      useMemory?: boolean;
      useRag?: boolean;
      ragQuery?: string;
      ragLimit?: number;
      ragSimilarityThreshold?: number;
    };
    governance?: {
      piiMode?: 'allow' | 'detect' | 'filter';
      auditLevel?: 'none' | 'basic' | 'full';
    };
    response?: {
      format?: 'text' | 'json' | 'markdown';
      includeIntermediateSteps?: boolean;
    };
  };
  streaming?: boolean;
}

export interface OrchestrateResponse {
  conversationId: string;
  message: {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    contentType: 'text' | 'json' | 'image' | 'audio';
  };
  metadata: {
    modelUsed: string;
    tokensUsed: {
      input: number;
      output: number;
    };
    agentActivity: Array<{
      agent: string;
      steps: number;
      toolCalls: number;
    }>;
    executionTime: number;
  };
  intermediateSteps?: Array<{
    stepNumber: number;
    agent: string;
    action: string;
    result: unknown;
  }>;
}

export type StreamEvent =
  | { type: 'token'; content: string }
  | { type: 'agent_start'; agent: string }
  | { type: 'agent_end'; agent: string; output: unknown }
  | { type: 'tool_call'; tool: string; input: unknown }
  | { type: 'tool_result'; tool: string; output: unknown }
  | {
      type: 'final';
      message: {
        id: string;
        role: 'assistant' | 'user' | 'system';
        content: string;
        contentType?: string;
      };
      metadata: Record<string, unknown>;
    }
  | { type: 'error'; error: string };


export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

export interface ChatSession {
  conversationId: string | null;
  messages: Message[];
  isLoading: boolean;
  error: string | null;
}
