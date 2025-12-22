import { Module } from '@nestjs/common';
import { ToolRegistryService } from './tool-registry.service';
import { ToolExecutorService } from './tool-executor.service';
import { CalculatorTool } from './tools/calculator.tool';
import { WebSearchTool } from './tools/web-search.tool';

@Module({
  providers: [
    ToolRegistryService,
    ToolExecutorService,
    CalculatorTool,
    WebSearchTool,
  ],
  exports: [ToolRegistryService, ToolExecutorService],
})
export class ToolsModule {}
