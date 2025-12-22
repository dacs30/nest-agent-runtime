import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { ContextService } from './context.service';
import { MemoryService } from './memory.service';
import { RagService } from './rag.service';

@Module({
  imports: [ConversationsModule],
  providers: [ContextService, MemoryService, RagService],
  exports: [ContextService, MemoryService, RagService],
})
export class ContextModule {}
