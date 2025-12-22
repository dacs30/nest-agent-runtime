import { Injectable, Logger } from '@nestjs/common';
import { ModelRouterService } from '../models/model-router.service';
import { ToolExecutorService } from '../tools/tool-executor.service';
import { BaseAgent, AgentInput, AgentOutput } from './agents/base-agent';
import { PlannerAgentService } from './planner-agent.service';
import { DefaultAgentService } from './default-agent.service';

@Injectable()
export class AgentExecutorService {
  private readonly logger = new Logger(AgentExecutorService.name);
  private readonly agents: Map<string, BaseAgent> = new Map();

  constructor(
    private readonly plannerAgent: PlannerAgentService,
    private readonly defaultAgent: DefaultAgentService,
    private readonly modelRouter: ModelRouterService,
    private readonly toolExecutor: ToolExecutorService,
  ) {
    this.registerAgent(plannerAgent);
    this.registerAgent(defaultAgent);
  }

  /**
   * Register an agent
   */
  registerAgent(agent: BaseAgent): void {
    this.agents.set(agent.name, agent);
    this.logger.log(`Registered agent: ${agent.name}`);
  }

  /**
   * Execute an agent
   */
  async executeAgent(
    agentName: string,
    input: AgentInput,
  ): Promise<AgentOutput> {
    const agent = this.agents.get(agentName);
    if (!agent) {
      this.logger.error(`Agent ${agentName} not found`);
      return {
        content: `Agent ${agentName} not found`,
        done: true,
      };
    }

    this.logger.log(`Executing agent: ${agentName}`);
    return agent.execute(input);
  }

  /**
   * Execute a generic agent using LLM
   * Used when no specific agent is registered
   */
  async executeGenericAgent(input: AgentInput): Promise<AgentOutput> {
    this.logger.log('Executing generic agent');

    try {
      const response = await this.modelRouter.chat(input.messages, {
        temperature: 0.7,
        maxTokens: 4096,
      });

      return {
        content: response.content,
        done: true,
        metadata: {
          model: response.model,
          usage: response.usage,
        },
      };
    } catch (error: unknown) {
      this.logger.error('Error executing generic agent', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: `Error: ${errorMessage}`,
        done: true,
      };
    }
  }

  /**
   * Get list of available agents
   */
  getAvailableAgents(): string[] {
    return Array.from(this.agents.keys());
  }
}
