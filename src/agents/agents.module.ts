import { Module } from '@nestjs/common';
import { ModelsModule } from '../models/models.module';
import { ToolsModule } from '../tools/tools.module';
import { PlannerAgentService } from './planner-agent.service';
import { DefaultAgentService } from './default-agent.service';
import { AgentExecutorService } from './agent-executor.service';

@Module({
  imports: [ModelsModule, ToolsModule],
  providers: [PlannerAgentService, DefaultAgentService, AgentExecutorService],
  exports: [PlannerAgentService, DefaultAgentService, AgentExecutorService],
})
export class AgentsModule {}
