export interface MessageDto {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  contentType: 'text' | 'json' | 'image' | 'audio';
}

export interface MetadataDto {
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
}

export interface IntermediateStepDto {
  stepNumber: number;
  agent: string;
  action: string;
  result: string;
}

export class OrchestrateResponseDto {
  conversationId: string;
  message: MessageDto;
  metadata: MetadataDto;
  intermediateSteps?: IntermediateStepDto[];
}
