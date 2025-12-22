import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable } from 'rxjs';
import Anthropic from '@anthropic-ai/sdk';
import { BaseModelProvider } from './base.provider';
import {
  ModelMessage,
  ModelOptions,
  ModelResponse,
  StreamChunk,
} from '../interfaces/model.interface';

@Injectable()
export class AnthropicProvider extends BaseModelProvider {
  readonly name = 'anthropic';
  readonly models = [
    'claude-3-opus-20240229',
    'claude-3-sonnet-20240229',
    'claude-3-haiku-20240307',
  ];

  private client: Anthropic | null = null;

  constructor(private readonly configService: ConfigService) {
    super('AnthropicProvider');
    this.initializeClient();
  }

  private initializeClient(): void {
    const apiKey = this.configService.get<string>('anthropic.apiKey');

    if (!apiKey) {
      this.logger.warn('Anthropic API key not configured');
      return;
    }

    this.client = new Anthropic({
      apiKey,
    });

    this.logger.log('Anthropic client initialized');
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  getDefaultModel(): string {
    return 'claude-3-opus-20240229';
  }

  async chat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Promise<ModelResponse> {
    if (!this.client) {
      throw new Error('Anthropic client not initialized');
    }

    const opts = this.normalizeOptions(options);
    this.logRequest(opts.model, messages.length, false);

    try {
      // Anthropic requires system messages to be separate
      const systemMessage = messages.find((m) => m.role === 'system');
      const conversationMessages = messages
        .filter((m) => m.role !== 'system')
        .map((msg) => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content,
        }));

      const response = await this.client.messages.create({
        model: opts.model,
        max_tokens: opts.maxTokens,
        temperature: opts.temperature,
        top_p: opts.topP,
        system: systemMessage?.content,
        messages: conversationMessages,
        stop_sequences:
          opts.stopSequences.length > 0 ? opts.stopSequences : undefined,
      });

      const content =
        response.content[0].type === 'text' ? response.content[0].text : '';

      const usage = {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      };

      this.logResponse(opts.model, usage);

      return {
        content,
        finishReason: this.mapStopReason(response.stop_reason),
        usage,
        model: response.model,
        metadata: {
          id: response.id,
          role: response.role,
        },
      };
    } catch (error) {
      return this.handleError(error, opts.model);
    }
  }

  streamChat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Observable<StreamChunk> {
    if (!this.client) {
      throw new Error('Anthropic client not initialized');
    }

    const opts = this.normalizeOptions(options);
    this.logRequest(opts.model, messages.length, true);

    return new Observable((subscriber) => {
      (async () => {
        try {
          const systemMessage = messages.find((m) => m.role === 'system');
          const conversationMessages = messages
            .filter((m) => m.role !== 'system')
            .map((msg) => ({
              role: msg.role as 'user' | 'assistant',
              content: msg.content,
            }));

          const stream = await this.client!.messages.stream({
            model: opts.model,
            max_tokens: opts.maxTokens,
            temperature: opts.temperature,
            top_p: opts.topP,
            system: systemMessage?.content,
            messages: conversationMessages,
            stop_sequences:
              opts.stopSequences.length > 0 ? opts.stopSequences : undefined,
          });

          for await (const event of stream) {
            if (event.type === 'content_block_delta') {
              if (event.delta.type === 'text_delta') {
                subscriber.next({
                  type: 'token',
                  content: event.delta.text,
                });
              }
            }

            if (event.type === 'message_stop') {
              const message = await stream.finalMessage();
              subscriber.next({
                type: 'done',
                finishReason: this.mapStopReason(message.stop_reason),
                usage: {
                  inputTokens: message.usage.input_tokens,
                  outputTokens: message.usage.output_tokens,
                  totalTokens:
                    message.usage.input_tokens + message.usage.output_tokens,
                },
              });
            }
          }

          subscriber.complete();
        } catch (error: any) {
          this.logger.error('Streaming error', error);
          subscriber.next({
            type: 'error',
            error: error.message,
          });
          subscriber.error(error);
        }
      })();
    });
  }

  private mapStopReason(
    reason: string | null | undefined,
  ): 'stop' | 'length' | 'error' {
    if (reason === 'end_turn' || reason === 'stop_sequence') return 'stop';
    if (reason === 'max_tokens') return 'length';
    return 'error';
  }
}
