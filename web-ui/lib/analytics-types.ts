export interface ConversationAnalytics {
  conversation: {
    id: string;
    user_id: string;
    title: string;
    metadata: Record<string, unknown>;
    created_at: string;
    updated_at: string;
  };
  messages: Array<{
    id: string;
    conversation_id: string;
    role: 'user' | 'assistant' | 'system';
    content: { content?: string } & Record<string, unknown>;
    content_type: string;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
  agentSteps: Array<{
    id: string;
    conversation_id: string;
    message_id: string | null;
    agent_name: string;
    step_number: number;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    status: 'pending' | 'running' | 'completed' | 'failed';
    metadata: Record<string, unknown>;
    created_at: string;
    completed_at: string | null;
  }>;
  toolCalls: Array<{
    id: string;
    agent_step_id: string;
    tool_name: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    status: 'pending' | 'running' | 'completed' | 'failed';
    confidence_score: number | null;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
  stats: {
    totalMessages: number;
    userMessages: number;
    assistantMessages: number;
    systemMessages: number;
    totalAgentSteps: number;
    completedSteps: number;
    failedSteps: number;
    totalToolCalls: number;
    uniqueAgents: string[];
    uniqueTools: string[];
  };
}
