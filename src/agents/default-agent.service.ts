/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Injectable } from '@nestjs/common';
import { ModelRouterService } from '../models/model-router.service';
import { BaseAgent, AgentInput, AgentOutput } from './agents/base-agent';

@Injectable()
export class DefaultAgentService extends BaseAgent {
  readonly name = 'default';
  readonly description =
    'General-purpose agent for answering questions and performing standard tasks';

  constructor(private readonly modelRouter: ModelRouterService) {
    super(DefaultAgentService.name);
  }

  async execute(input: AgentInput): Promise<AgentOutput> {
    this.logger.log('Executing default agent');

    try {
      // Build system message
      const systemMessage = {
        role: 'system' as const,
        content:
          'You are a helpful AI assistant. Provide clear, accurate, and helpful responses to user questions and tasks.',
      };

      // Use the model router to get the best model and execute the task
      const response = await this.modelRouter.chat(
        [systemMessage, ...input.messages],
        {
          temperature: 0.7,
          maxTokens: 4096,
        },
      );

      this.logger.log('Default agent completed successfully');

      return {
        content: response.content,
        done: true,
        metadata: {
          model: response.model,
          usage: response.usage,
          finishReason: response.finishReason,
        },
      };
    } catch (error: any) {
      this.logger.error('Default agent execution failed', error);

      return {
        content: `I encountered an error while processing your request: ${error.message}`,
        done: true,
        metadata: {
          error: String(error.message),
        },
      };
    }
  }
}
