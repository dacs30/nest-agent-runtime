import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable } from 'rxjs';
import OpenAI from 'openai';
import { BaseModelProvider } from './base.provider';
import {
  ModelMessage,
  ModelOptions,
  ModelResponse,
  StreamChunk,
} from '../interfaces/model.interface';

@Injectable()
export class OpenAIProvider extends BaseModelProvider {
  readonly name = 'openai';
  readonly models = [
    'gpt-5',
  ];

  private client: OpenAI | null = null;

  constructor(private readonly configService: ConfigService) {
    super('OpenAIProvider');
    this.initializeClient();
  }

  private initializeClient(): void {
    const apiKey = this.configService.get<string>('openai.apiKey');
    const organization = this.configService.get<string>('openai.organization');

    if (!apiKey) {
      this.logger.warn('OpenAI API key not configured');
      return;
    }

    this.client = new OpenAI({
      apiKey,
      organization: organization || undefined,
    });

    this.logger.log('OpenAI client initialized');
  }

  isAvailable(): boolean {
    return this.client !== null;
  }

  getDefaultModel(): string {
    return 'gpt-5';
  }

  async chat(
    messages: ModelMessage[],
    options: ModelOptions,
  ): Promise<ModelResponse> {
    if (!this.client) {
      throw new Error('OpenAI client not initialized');
    }

    const opts = this.normalizeOptions(options);
    this.logRequest(opts.model, messages.length, false);

    try {
      const completion = await this.client.chat.completions.create({
        model: opts.model,
        messages: messages.map((msg) => ({
          role: msg.role,
          content: msg.content,
        })),
        max_completion_tokens: opts.maxTokens,
        stop: opts.stopSequences.length > 0 ? opts.stopSequences : undefined,
        top_p: opts.topP,
        frequency_penalty: opts.frequencyPenalty,
        presence_penalty: opts.presencePenalty,
      });

      const choice = completion.choices[0];
      const usage = {
        inputTokens: completion.usage?.prompt_tokens || 0,
        outputTokens: completion.usage?.completion_tokens || 0,
        totalTokens: completion.usage?.total_tokens || 0,
      };

      this.logResponse(opts.model, usage);

      return {
        content: choice.message?.content || '',
        finishReason: this.mapFinishReason(choice.finish_reason),
        usage,
        model: completion.model,
        metadata: {
          id: completion.id,
          created: completion.created,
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
      throw new Error('OpenAI client not initialized');
    }

    const opts = this.normalizeOptions(options);
    this.logRequest(opts.model, messages.length, true);

    return new Observable((subscriber) => {
      void (async () => {
        try {
          const stream = await this.client!.chat.completions.create({
            model: opts.model,
            messages: messages.map((msg) => ({
              role: msg.role,
              content: msg.content,
            })),
            max_completion_tokens: opts.maxTokens,
            stop:
              opts.stopSequences.length > 0 ? opts.stopSequences : undefined,
            top_p: opts.topP,
            frequency_penalty: opts.frequencyPenalty,
            presence_penalty: opts.presencePenalty,
            stream: true,
          });

          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta;
            const finishReason = chunk.choices[0]?.finish_reason;

            if (delta?.content) {
              subscriber.next({
                type: 'token',
                content: delta.content,
              });
            }

            if (finishReason) {
              subscriber.next({
                type: 'done',
                finishReason,
                usage: chunk.usage
                  ? {
                      inputTokens: chunk.usage.prompt_tokens || 0,
                      outputTokens: chunk.usage.completion_tokens || 0,
                      totalTokens: chunk.usage.total_tokens || 0,
                    }
                  : undefined,
              });
            }
          }

          subscriber.complete();
        } catch (error: unknown) {
          this.logger.error('Streaming error', error);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          subscriber.next({
            type: 'error',
            error: errorMessage,
          });
          subscriber.error(error);
        }
      })();
    });
  }

  private mapFinishReason(
    reason: string | null | undefined,
  ): 'stop' | 'length' | 'error' {
    if (reason === 'stop') return 'stop';
    if (reason === 'length') return 'length';
    return 'error';
  }
}
