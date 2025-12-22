import { Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import {
  IModelProvider,
  ModelMessage,
  ModelOptions,
  ModelResponse,
  StreamChunk,
} from '../interfaces/model.interface';

export abstract class BaseModelProvider implements IModelProvider {
  protected readonly logger: Logger;

  abstract readonly name: string;
  abstract readonly models: string[];

  constructor(loggerContext: string) {
    this.logger = new Logger(loggerContext);
  }

  abstract chat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Promise<ModelResponse>;

  abstract streamChat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Observable<StreamChunk>;

  abstract isAvailable(): boolean;

  abstract getDefaultModel(): string;

  /**
   * Normalize model options with defaults
   */
  protected normalizeOptions(options: ModelOptions): Required<ModelOptions> {
    return {
      model: options.model || this.getDefaultModel(),
      temperature: options.temperature ?? 0.7,
      maxTokens: options.maxTokens || 4096,
      stopSequences: options.stopSequences || [],
      topP: options.topP ?? 1.0,
      frequencyPenalty: options.frequencyPenalty ?? 0,
      presencePenalty: options.presencePenalty ?? 0,
      stream: options.stream ?? false,
    };
  }

  /**
   * Log model request
   */
  protected logRequest(
    model: string,
    messageCount: number,
    stream: boolean,
  ): void {
    this.logger.log(
      `Sending ${stream ? 'streaming ' : ''}request to ${model} (${messageCount} messages)`,
    );
  }

  /**
   * Log model response
   */
  protected logResponse(model: string, usage: any): void {
    this.logger.log(
      `Received response from ${model} (tokens: ${usage.totalTokens})`,
    );
  }

  /**
   * Handle model errors
   */
  protected handleError(error: any, model: string): never {
    this.logger.error(`Error calling ${model}`, error);
    throw new Error(`Model provider error (${this.name}): ${error.message}`);
  }
}
