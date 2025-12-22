import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../database/supabase.service';
import { ToolRegistryService } from './tool-registry.service';
import { ToolInput, ToolOutput } from './tools/base-tool';

export interface ToolCallOptions {
  allowedTools?: string[];
  deniedTools?: string[];
  confidenceThreshold?: number;
  maxToolCalls?: number;
  agentStepId?: string;
}

export interface ToolCallResult {
  toolName: string;
  input: ToolInput;
  output: ToolOutput;
  success: boolean;
  executionTime: number;
}

@Injectable()
export class ToolExecutorService {
  private readonly logger = new Logger(ToolExecutorService.name);

  constructor(
    private readonly toolRegistry: ToolRegistryService,
    private readonly supabase: SupabaseService,
  ) {}

  /**
   * Execute a tool call
   */
  async executeTool(
    toolName: string,
    input: ToolInput,
    options: ToolCallOptions = {},
  ): Promise<ToolCallResult> {
    const startTime = Date.now();

    // Check if tool is allowed
    if (
      !this.toolRegistry.isToolAllowed(
        toolName,
        options.allowedTools,
        options.deniedTools,
      )
    ) {
      this.logger.warn(`Tool ${toolName} is not allowed`);
      return {
        toolName,
        input,
        output: {
          success: false,
          error: 'Tool not allowed',
        },
        success: false,
        executionTime: Date.now() - startTime,
      };
    }

    // Get the tool
    const tool = this.toolRegistry.getTool(toolName);
    if (!tool) {
      this.logger.error(`Tool ${toolName} not found`);
      return {
        toolName,
        input,
        output: {
          success: false,
          error: 'Tool not found',
        },
        success: false,
        executionTime: Date.now() - startTime,
      };
    }

    // Execute the tool
    this.logger.log(`Executing tool: ${toolName}`);
    try {
      const output = await tool.execute(input);
      const executionTime = Date.now() - startTime;

      // Log to database if agentStepId is provided
      if (options.agentStepId) {
        await this.supabase.createToolCall(
          options.agentStepId,
          toolName,
          input,
          1.0, // confidence score
        );

        // Update with result
        // Note: In production, you'd store the tool call ID and update it
      }

      return {
        toolName,
        input,
        output,
        success: output.success,
        executionTime,
      };
    } catch (error) {
      this.logger.error(`Error executing tool ${toolName}`, error);
      return {
        toolName,
        input,
        output: {
          success: false,
          error: error instanceof Error ? error.message : 'An unknown error occurred',
        },
        success: false,
        executionTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Execute multiple tool calls in parallel
   */
  async executeToolsParallel(
    toolCalls: Array<{ toolName: string; input: ToolInput }>,
    options: ToolCallOptions = {},
  ): Promise<ToolCallResult[]> {
    this.logger.log(`Executing ${toolCalls.length} tools in parallel`);

    const promises = toolCalls.map((call) =>
      this.executeTool(call.toolName, call.input, options),
    );

    return Promise.all(promises);
  }

  /**
   * Execute multiple tool calls sequentially
   */
  async executeToolsSequential(
    toolCalls: Array<{ toolName: string; input: ToolInput }>,
    options: ToolCallOptions = {},
  ): Promise<ToolCallResult[]> {
    this.logger.log(`Executing ${toolCalls.length} tools sequentially`);

    const results: ToolCallResult[] = [];
    for (const call of toolCalls) {
      const result = await this.executeTool(call.toolName, call.input, options);
      results.push(result);
    }

    return results;
  }

  /**
   * Get available tools for agent
   */
  getAvailableTools(options: ToolCallOptions = {}): string[] {
    const definitions = this.toolRegistry.getFilteredToolDefinitions(
      options.allowedTools,
      options.deniedTools,
    );
    return definitions.map((def) => def.name);
  }
}
