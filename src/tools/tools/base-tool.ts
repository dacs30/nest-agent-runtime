import { Logger } from '@nestjs/common';

export interface ToolInput {
  [key: string]: any;
}

export interface ToolOutput {
  success: boolean;
  result?: any;
  error?: string;
}

export interface ToolSchema {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export abstract class BaseTool {
  protected readonly logger: Logger;

  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly schema: ToolSchema;

  constructor(loggerContext: string) {
    this.logger = new Logger(loggerContext);
  }

  /**
   * Execute the tool with given input
   */
  abstract execute(input: ToolInput): Promise<ToolOutput>;

  /**
   * Validate tool input against schema
   */
  protected validateInput(input: ToolInput): boolean {
    const required = this.schema.parameters.required || [];
    for (const field of required) {
      if (!(field in input)) {
        throw new Error(`Missing required field: ${field}`);
      }
    }
    return true;
  }

  /**
   * Get tool definition for LLM
   */
  getDefinition(): ToolSchema {
    return this.schema;
  }
}
