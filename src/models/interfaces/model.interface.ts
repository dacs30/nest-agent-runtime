import { Observable } from 'rxjs';

export interface ModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  stopSequences?: string[];
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stream?: boolean;
}

export interface ModelResponse {
  content: string;
  finishReason: 'stop' | 'length' | 'error';
  usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  model: string;
  metadata?: Record<string, any>;
}

export interface StreamChunk {
  type: 'token' | 'done' | 'error';
  content?: string;
  finishReason?: string;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
  error?: string;
}

export interface IModelProvider {
  readonly name: string;
  readonly models: string[];

  /**
   * Send a chat completion request
   */
  chat(messages: ModelMessage[], options: ModelOptions): Promise<ModelResponse>;

  /**
   * Stream a chat completion request
   */
  streamChat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Observable<StreamChunk>;

  /**
   * Check if the provider is available
   */
  isAvailable(): boolean;

  /**
   * Get the default model for this provider
   */
  getDefaultModel(): string;
}
