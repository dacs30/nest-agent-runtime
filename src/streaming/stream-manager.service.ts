import { Injectable, Logger } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';

export type StreamEvent =
  | { type: 'token'; content: string }
  | { type: 'agent_start'; agent: string }
  | { type: 'agent_end'; agent: string; output: any }
  | { type: 'tool_call'; tool: string; input: any }
  | { type: 'tool_result'; tool: string; output: any }
  | { type: 'final'; message: any; metadata: any }
  | { type: 'error'; error: string };

@Injectable()
export class StreamManagerService {
  private readonly logger = new Logger(StreamManagerService.name);

  /**
   * Create a stream observable
   */
  createStream(): {
    observable: Observable<StreamEvent>;
    emitter: Subject<StreamEvent>;
  } {
    const emitter = new Subject<StreamEvent>();
    return {
      observable: emitter.asObservable(),
      emitter,
    };
  }

  /**
   * Format stream event for SSE
   */
  formatSSE(event: StreamEvent): string {
    return `data: ${JSON.stringify(event)}\n\n`;
  }
}
