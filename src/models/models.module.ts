import { Module } from '@nestjs/common';
import { ModelRouterService } from './model-router.service';
import { OpenAIProvider } from './providers/openai.provider';
import { AnthropicProvider } from './providers/anthropic.provider';

@Module({
  providers: [ModelRouterService, OpenAIProvider, AnthropicProvider],
  exports: [ModelRouterService, OpenAIProvider, AnthropicProvider],
})
export class ModelsModule {}
