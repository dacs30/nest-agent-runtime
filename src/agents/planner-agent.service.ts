import { Injectable } from '@nestjs/common';
import { ModelRouterService } from '../models/model-router.service';
import {
  BaseAgent,
  AgentInput,
  AgentOutput,
  ExecutionPlan,
  PlanStep,
} from './agents/base-agent';

@Injectable()
export class PlannerAgentService extends BaseAgent {
  readonly name = 'planner';
  readonly description = 'Analyzes user input and generates an execution plan';

  constructor(private readonly modelRouter: ModelRouterService) {
    super('PlannerAgent');
  }

  async execute(input: AgentInput): Promise<AgentOutput> {
    this.logger.log('Generating execution plan');

    try {
      // Build planning prompt
      const planningPrompt = this.buildPlanningPrompt(input);

      // Call LLM to generate plan
      const response = await this.modelRouter.chat(
        [
          {
            role: 'system',
            content:
              'You are a planning agent. Analyze the user request and create a step-by-step execution plan. Return your plan as a JSON array of steps.',
          },
          {
            role: 'user',
            content: planningPrompt,
          },
        ],
        {
          temperature: 0.3,
          maxTokens: 2000,
        },
      );

      // Parse the plan
      const plan = this.parsePlan(response.content);

      return {
        content: `Generated plan with ${plan.steps.length} steps`,
        done: true,
        metadata: {
          plan,
        },
      };
    } catch (error: any) {
      this.logger.error('Error generating plan', error);
      return {
        content: `Error: ${error.message}`,
        done: true,
      };
    }
  }

  /**
   * Build the planning prompt
   */
  private buildPlanningPrompt(input: AgentInput): string {
    const parts: string[] = [];

    parts.push('User Request:');
    const lastMessage = input.messages[input.messages.length - 1];
    parts.push(lastMessage.content);

    if (input.context) {
      parts.push('\nContext:');
      parts.push(input.context);
    }

    if (input.tools && input.tools.length > 0) {
      parts.push('\nAvailable Tools:');
      parts.push(input.tools.join(', '));
    }

    parts.push(
      '\nCreate a step-by-step plan to fulfill this request. For each step, specify:',
    );
    parts.push('- The action to perform');
    parts.push('- Which tool or agent to use');
    parts.push('- What input is needed');

    return parts.join('\n');
  }

  /**
   * Parse LLM response into structured plan
   */
  private parsePlan(content: string): ExecutionPlan {
    // Try to extract JSON from response
    const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (Array.isArray(parsed)) {
          return {
            steps: parsed.map((step, index) => ({
              stepNumber: index + 1,
              agent: step.agent || 'default',
              action: step.action || step.description,
              input: step.input || {},
            })),
            estimatedSteps: parsed.length,
          };
        }
      } catch (error) {
        this.logger.warn('Failed to parse JSON plan');
      }
    }

    // Fallback: create a simple plan
    return {
      steps: [
        {
          stepNumber: 1,
          agent: 'default',
          action: 'Process user request',
          input: { content },
        },
      ],
      estimatedSteps: 1,
    };
  }

  /**
   * Generate a plan directly (without LLM)
   */
  async generatePlan(input: AgentInput): Promise<ExecutionPlan> {
    const output = await this.execute(input);
    return output.metadata?.plan || { steps: [], estimatedSteps: 0 };
  }
}
