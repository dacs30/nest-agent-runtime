import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { ContextModule } from '../context/context.module';
import { AgentsModule } from '../agents/agents.module';
import { StreamingModule } from '../streaming/streaming.module';
import { ToolsModule } from '../tools/tools.module';
import { SecurityModule } from '../security/security.module';
import { ModelsModule } from '../models/models.module';
import { OrchestrationController } from './orchestration.controller';
import { OrchestrationService } from './orchestration.service';
import { ExecutionEngineService } from './execution-engine.service';

@Module({
  imports: [
    ConversationsModule,
    ContextModule,
    AgentsModule,
    StreamingModule,
    ToolsModule,
    SecurityModule,
    ModelsModule,
  ],
  controllers: [OrchestrationController],
  providers: [OrchestrationService, ExecutionEngineService],
  exports: [OrchestrationService],
})
export class OrchestrationModule {}
