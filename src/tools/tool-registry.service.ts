import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { BaseTool, ToolSchema } from './tools/base-tool';
import { CalculatorTool } from './tools/calculator.tool';
import { WebSearchTool } from './tools/web-search.tool';

@Injectable()
export class ToolRegistryService implements OnModuleInit {
  private readonly logger = new Logger(ToolRegistryService.name);
  private readonly tools: Map<string, BaseTool> = new Map();

  constructor(
    private readonly calculatorTool: CalculatorTool,
    private readonly webSearchTool: WebSearchTool,
  ) {}

  onModuleInit() {
    this.registerTool(this.calculatorTool);
    this.registerTool(this.webSearchTool);
    this.logger.log(`Registered ${this.tools.size} tools`);
  }

  /**
   * Register a tool
   */
  registerTool(tool: BaseTool): void {
    if (this.tools.has(tool.name)) {
      this.logger.warn(`Tool ${tool.name} already registered, overwriting`);
    }
    this.tools.set(tool.name, tool);
    this.logger.log(`Registered tool: ${tool.name}`);
  }

  /**
   * Get a tool by name
   */
  getTool(name: string): BaseTool | undefined {
    return this.tools.get(name);
  }

  /**
   * Get all registered tools
   */
  getAllTools(): BaseTool[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get tool definitions for LLM
   */
  getToolDefinitions(): ToolSchema[] {
    return this.getAllTools().map((tool) => tool.getDefinition());
  }

  /**
   * Get filtered tool definitions
   */
  getFilteredToolDefinitions(
    allowedTools?: string[],
    deniedTools?: string[],
  ): ToolSchema[] {
    let tools = this.getAllTools();

    if (deniedTools && deniedTools.length > 0) {
      tools = tools.filter((tool) => !deniedTools.includes(tool.name));
    }

    if (allowedTools && allowedTools.length > 0) {
      tools = tools.filter((tool) => allowedTools.includes(tool.name));
    }

    return tools.map((tool) => tool.getDefinition());
  }

  /**
   * Check if a tool exists
   */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Check if a tool is allowed
   */
  isToolAllowed(
    name: string,
    allowedTools?: string[],
    deniedTools?: string[],
  ): boolean {
    if (deniedTools && deniedTools.includes(name)) {
      return false;
    }

    if (allowedTools && !allowedTools.includes(name)) {
      return false;
    }

    return this.hasTool(name);
  }
}
