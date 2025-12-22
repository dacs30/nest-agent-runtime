import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { OpenAIProvider } from './providers/openai.provider';
import { AnthropicProvider } from './providers/anthropic.provider';
import {
  IModelProvider,
  ModelMessage,
  ModelOptions,
  ModelResponse,
  StreamChunk,
} from './interfaces/model.interface';

export interface ModelRouterOptions extends ModelOptions {
  preferredModel?: string;
  fallbackModels?: string[];
  costPreference?: 'lowest' | 'balanced' | 'performance';
  provider?: 'openai' | 'anthropic';
}

@Injectable()
export class ModelRouterService {
  private readonly logger = new Logger(ModelRouterService.name);
  private readonly providers: Map<string, IModelProvider> = new Map();
  private readonly modelToProvider: Map<string, string> = new Map();

  constructor(
    private readonly configService: ConfigService,
    private readonly openaiProvider: OpenAIProvider,
    private readonly anthropicProvider: AnthropicProvider,
  ) {
    this.registerProviders();
  }

  private registerProviders(): void {
    // Register providers
    this.providers.set('openai', this.openaiProvider);
    this.providers.set('anthropic', this.anthropicProvider);

    // Build model -> provider mapping
    for (const [providerName, provider] of this.providers) {
      for (const model of provider.models) {
        this.modelToProvider.set(model, providerName);
      }
    }

    this.logger.log(
      `Registered ${this.providers.size} providers with ${this.modelToProvider.size} models`,
    );
  }

  /**
   * Get provider for a specific model
   */
  private getProviderForModel(model: string): IModelProvider | null {
    const providerName = this.modelToProvider.get(model);
    if (!providerName) {
      return null;
    }
    return this.providers.get(providerName) || null;
  }

  /**
   * Get provider by name
   */
  private getProvider(name: string): IModelProvider | null {
    return this.providers.get(name) || null;
  }

  /**
   * Determine which model to use based on preferences
   */
  private selectModel(options: ModelRouterOptions): {
    model: string;
    provider: IModelProvider;
  } {
    // If explicit provider is specified
    if (options.provider) {
      const provider = this.getProvider(options.provider);
      if (provider && provider.isAvailable()) {
        const model = options.preferredModel || provider.getDefaultModel();
        return { model, provider };
      }
    }

    // If preferred model is specified
    if (options.preferredModel) {
      const provider = this.getProviderForModel(options.preferredModel);
      if (provider && provider.isAvailable()) {
        return { model: options.preferredModel, provider };
      }
    }

    // Try fallback models
    if (options.fallbackModels) {
      for (const model of options.fallbackModels) {
        const provider = this.getProviderForModel(model);
        if (provider && provider.isAvailable()) {
          this.logger.log(`Using fallback model: ${model}`);
          return { model, provider };
        }
      }
    }

    // Use default from config
    const defaultModel = this.configService.get<string>('models.defaultModel');
    if (defaultModel) {
      const provider = this.getProviderForModel(defaultModel);
      if (provider && provider.isAvailable()) {
        return { model: defaultModel, provider };
      }
    }

    // Last resort: use first available provider
    for (const provider of this.providers.values()) {
      if (provider.isAvailable()) {
        const model = provider.getDefaultModel();
        this.logger.warn(
          `No preferred model available, using default: ${model}`,
        );
        return { model, provider };
      }
    }

    throw new Error('No available model providers');
  }

  /**
   * Send a chat request with automatic model selection and fallback
   */
  async chat(
    messages: ModelMessage[],
    options: ModelRouterOptions = {},
  ): Promise<ModelResponse> {
    const { model, provider } = this.selectModel(options);

    this.logger.log(`Routing to ${provider.name} with model ${model}`);

    try {
      return await provider.chat(messages, { ...options, model });
    } catch (error: any) {
      this.logger.error(
        `Error with ${provider.name}/${model}: ${error.message}`,
      );

      // Try fallback if available
      if (options.fallbackModels && options.fallbackModels.length > 0) {
        const remainingFallbacks = options.fallbackModels.filter(
          (m) => m !== model,
        );
        if (remainingFallbacks.length > 0) {
          this.logger.log('Attempting fallback model');
          return this.chat(messages, {
            ...options,
            preferredModel: undefined,
            fallbackModels: remainingFallbacks,
          });
        }
      }

      throw error;
    }
  }

  /**
   * Stream a chat request with automatic model selection
   */
  streamChat(
    messages: ModelMessage[],
    options: ModelRouterOptions = {},
  ): Observable<StreamChunk> {
    const { model, provider } = this.selectModel(options);

    this.logger.log(`Streaming to ${provider.name} with model ${model}`);

    return provider.streamChat(messages, { ...options, model }).pipe(
      catchError((error) => {
        this.logger.error(
          `Streaming error with ${provider.name}/${model}: ${error.message}`,
        );
        return throwError(() => error);
      }),
    );
  }

  /**
   * Get available models
   */
  getAvailableModels(): Array<{
    provider: string;
    model: string;
    available: boolean;
  }> {
    const models: Array<{
      provider: string;
      model: string;
      available: boolean;
    }> = [];

    for (const [providerName, provider] of this.providers) {
      const available = provider.isAvailable();
      for (const model of provider.models) {
        models.push({
          provider: providerName,
          model,
          available,
        });
      }
    }

    return models;
  }

  /**
   * Check if a specific model is available
   */
  isModelAvailable(model: string): boolean {
    const provider = this.getProviderForModel(model);
    return provider !== null && provider.isAvailable();
  }

  /**
   * Get token count estimate
   * Rough approximation: 1 token ≈ 4 characters
   */
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Calculate cost estimate (rough approximation)
   */
  estimateCost(
    model: string,
    inputTokens: number,
    outputTokens: number,
  ): number {
    // Simplified cost calculation (update with actual pricing)
    const costs: Record<string, { input: number; output: number }> = {
      'gpt-5': { input: 0.015, output: 0.045 }, // placeholder per 1K tokens
      'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
      'claude-3-opus-20240229': { input: 0.015, output: 0.075 },
      'claude-3-sonnet-20240229': { input: 0.003, output: 0.015 },
      'claude-3-haiku-20240307': { input: 0.00025, output: 0.00125 },
    };

    const pricing = costs[model] || { input: 0.001, output: 0.002 };
    return (
      (inputTokens / 1000) * pricing.input +
      (outputTokens / 1000) * pricing.output
    );
  }
}
