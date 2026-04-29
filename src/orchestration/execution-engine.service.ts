/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, Logger } from '@nestjs/common';
import { AgentExecutorService } from '../agents/agent-executor.service';
import { PlannerAgentService } from '../agents/planner-agent.service';
import { ToolExecutorService } from '../tools/tool-executor.service';
import { SupabaseService } from '../database/supabase.service';
import {
  ExecutionPlan,
  PlanStep,
  AgentInput,
} from '../agents/agents/base-agent';

export interface ExecutionContext {
  conversationId: string;
  messageId: string;
  userId: string;
  options: any;
  maxSteps: number;
  currentStep: number;
}

export interface ExecutionResult {
  success: boolean;
  output: string;
  steps: Array<{
    stepNumber: number;
    agent: string;
    output: string;
  }>;
  metadata: {
    stepsExecuted: number;
    toolCallsMade: number;
    tokensUsed: {
      input: number;
      output: number;
      total: number;
    };
    modelUsed?: string;
  };
}

@Injectable()
export class ExecutionEngineService {
  private readonly logger = new Logger(ExecutionEngineService.name);

  constructor(
    private readonly agentExecutor: AgentExecutorService,
    private readonly planner: PlannerAgentService,
    private readonly toolExecutor: ToolExecutorService,
    private readonly supabase: SupabaseService,
  ) {}

  /**
   * Execute a plan step by step
   */
  async executePlan(
    plan: ExecutionPlan,
    context: ExecutionContext,
  ): Promise<ExecutionResult> {
    this.logger.log(
      `Executing plan with ${plan.steps.length} steps for conversation ${context.conversationId}`,
    );

    const executedSteps: Array<{
      stepNumber: number;
      agent: string;
      output: string;
    }> = [];
    let toolCallsMade = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let lastModelUsed: string | undefined;

    try {
      for (const step of plan.steps) {
        if (context.currentStep >= context.maxSteps) {
          this.logger.warn('Max steps reached, stopping execution');
          break;
        }

        const stepResult = await this.executeStep(step, context);
        executedSteps.push({
          stepNumber: step.stepNumber,
          agent: step.agent,
          output: stepResult.output,
        });

        toolCallsMade += stepResult.toolCalls || 0;
        totalInputTokens += stepResult.tokensUsed?.input || 0;
        totalOutputTokens += stepResult.tokensUsed?.output || 0;
        if (stepResult.modelUsed) {
          lastModelUsed = stepResult.modelUsed;
        }
        context.currentStep++;
      }

      const finalOutput = executedSteps[executedSteps.length - 1]?.output || '';

      return {
        success: true,
        output: finalOutput,
        steps: executedSteps,
        metadata: {
          stepsExecuted: executedSteps.length,
          toolCallsMade,
          tokensUsed: {
            input: totalInputTokens,
            output: totalOutputTokens,
            total: totalInputTokens + totalOutputTokens,
          },
          modelUsed: lastModelUsed,
        },
      };
    } catch (error: any) {
      this.logger.error('Error executing plan', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        output: `Error: ${errorMessage}`,
        steps: executedSteps,
        metadata: {
          stepsExecuted: executedSteps.length,
          toolCallsMade,
          tokensUsed: {
            input: totalInputTokens,
            output: totalOutputTokens,
            total: totalInputTokens + totalOutputTokens,
          },
          modelUsed: lastModelUsed,
        },
      };
    }
  }

  /**
   * Execute a single step
   */
  private async executeStep(
    step: PlanStep,
    context: ExecutionContext,
  ): Promise<{ output: string; toolCalls: number; tokensUsed?: { input: number; output: number }; modelUsed?: string }> {
    this.logger.log(`Executing step ${step.stepNumber}: ${step.action}`);

    // Create agent step in database
    const agentStep = await this.supabase.createAgentStep(
      context.conversationId,
      context.messageId,
      step.agent,
      step.stepNumber,
      step.input,
    );

    // Update status to running
    await this.supabase.updateAgentStep(agentStep.id, { status: 'running' });

    try {
      // Execute the agent
      const agentInput: AgentInput = {
        messages: [{ role: 'user', content: step.action }],
        ...step.input,
      };

      const agentOutput = await this.agentExecutor.executeAgent(
        step.agent,
        agentInput,
      );

      // Execute any tool calls
      let toolCalls = 0;
      if (agentOutput.toolCalls && agentOutput.toolCalls.length > 0) {
        for (const toolCall of agentOutput.toolCalls) {
          await this.toolExecutor.executeTool(toolCall.tool, toolCall.input, {
            agentStepId: agentStep.id,
          });
          toolCalls++;
        }
      }

      // Update agent step with output
      await this.supabase.updateAgentStep(agentStep.id, {
        status: 'completed',
        output: { content: agentOutput.content },
        completed_at: new Date(),
      });

      const usage = agentOutput.metadata?.usage as { inputTokens?: number; outputTokens?: number } | undefined;
      return {
        output: agentOutput.content,
        toolCalls,
        tokensUsed: usage
          ? { input: usage.inputTokens || 0, output: usage.outputTokens || 0 }
          : undefined,
        modelUsed: agentOutput.metadata?.model as string | undefined,
      };
    } catch (error: any) {
      this.logger.error(`Error in step ${step.stepNumber}`, error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      await this.supabase.updateAgentStep(agentStep.id, {
        status: 'failed',
        output: { error: errorMessage },
        completed_at: new Date(),
      });
      throw error;
    }
  }
}
