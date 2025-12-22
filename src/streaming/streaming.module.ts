import { Module } from '@nestjs/common';
import { StreamManagerService } from './stream-manager.service';

@Module({
  providers: [StreamManagerService],
  exports: [StreamManagerService],
})
export class StreamingModule {}
