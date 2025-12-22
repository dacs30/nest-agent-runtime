import { Injectable } from '@nestjs/common';
import { BaseTool, ToolInput, ToolOutput, ToolSchema } from './base-tool';

@Injectable()
export class CalculatorTool extends BaseTool {
  readonly name = 'calculator';
  readonly description =
    'Performs basic arithmetic operations (add, subtract, multiply, divide)';
  readonly schema: ToolSchema = {
    name: this.name,
    description: this.description,
    parameters: {
      type: 'object',
      properties: {
        operation: {
          type: 'string',
          enum: ['add', 'subtract', 'multiply', 'divide'],
          description: 'The arithmetic operation to perform',
        },
        a: {
          type: 'number',
          description: 'The first number',
        },
        b: {
          type: 'number',
          description: 'The second number',
        },
      },
      required: ['operation', 'a', 'b'],
    },
  };

  constructor() {
    super('CalculatorTool');
  }

  execute(input: ToolInput): Promise<ToolOutput> {
    try {
      this.validateInput(input);

      const { operation, a, b } = input;
      const numA = Number(a);
      const numB = Number(b);

      if (!Number.isFinite(numA) || !Number.isFinite(numB)) {
        return Promise.resolve({
          success: false,
          error: 'Invalid number inputs: a and b must be finite numbers',
        });
      }

      let result: number;

      switch (operation) {
        case 'add':
          result = numA + numB;
          break;
        case 'subtract':
          result = numA - numB;
          break;
        case 'multiply':
          result = numA * numB;
          break;
        case 'divide':
          if (numB === 0) {
            return Promise.resolve({
              success: false,
              error: 'Division by zero',
            });
          }
          result = numA / numB;
          break;
        default:
          return Promise.resolve({
            success: false,
            error: `Unknown operation: ${operation}`,
          });
      }

      this.logger.log(`Calculated: ${numA} ${operation} ${numB} = ${result}`);

      return Promise.resolve({
        success: true,
        result,
      });
    } catch (error: any) {
      this.logger.error('Calculator error', error);
      return Promise.resolve({
        success: false,
        error:
          error instanceof Error ? error.message : 'An unknown error occurred',
      });
    }
  }
}
