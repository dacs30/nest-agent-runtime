import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { SecurityModule } from './security/security.module';
import { ConversationsModule } from './conversations/conversations.module';
import { ContextModule } from './context/context.module';
import { ModelsModule } from './models/models.module';
import { ToolsModule } from './tools/tools.module';
import { McpModule } from './mcp/mcp.module';
import { AgentsModule } from './agents/agents.module';
import { StreamingModule } from './streaming/streaming.module';
import { OrchestrationModule } from './orchestration/orchestration.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    SecurityModule,
    ConversationsModule,
    ContextModule,
    ModelsModule,
    ToolsModule,
    McpModule,
    AgentsModule,
    StreamingModule,
    OrchestrationModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
