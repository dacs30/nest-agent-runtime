import { Logger } from '@nestjs/common';
import { ModelMessage } from '../../models/interfaces/model.interface';

export interface AgentInput {
  messages: ModelMessage[];
  context?: string;
  tools?: string[];
  [key: string]: any;
}

export interface AgentOutput {
  content: string;
  toolCalls?: Array<{ tool: string; input: any }>;
  nextAgent?: string;
  done: boolean;
  metadata?: Record<string, any>;
}

export interface ExecutionPlan {
  steps: PlanStep[];
  estimatedSteps: number;
}

export interface PlanStep {
  stepNumber: number;
  agent: string;
  action: string;
  input: any;
  dependencies?: number[]; // step numbers this depends on
}

export abstract class BaseAgent {
  protected readonly logger: Logger;

  abstract readonly name: string;
  abstract readonly description: string;

  constructor(loggerContext: string) {
    this.logger = new Logger(loggerContext);
  }

  /**
   * Execute the agent with given input
   */
  abstract execute(input: AgentInput): Promise<AgentOutput>;

  /**
   * Get agent capabilities
   */
  getCapabilities(): { name: string; description: string } {
    return {
      name: this.name,
      description: this.description,
    };
  }
}
