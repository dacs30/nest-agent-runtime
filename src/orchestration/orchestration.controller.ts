/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Req,
  HttpException,
  HttpStatus,
  Res,
} from '@nestjs/common';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import type { ToolCall } from '../database/schemas/conversation.entity';
import { OptionalAuthGuard } from '../security/optional-auth.guard';
import { OrchestrationService } from './orchestration.service';
import { OrchestrateRequestDto } from './dto/orchestrate-request.dto';
import { OrchestrateResponseDto } from './dto/orchestrate-response.dto';
import { ConversationsService } from '../conversations/conversations.service';
import { MessagesService } from '../conversations/messages.service';
import { SupabaseService } from '../database/supabase.service';
import { StreamManagerService } from '../streaming/stream-manager.service';

@Controller('v1')
@UseGuards(OptionalAuthGuard)
export class OrchestrationController {
  constructor(
    private readonly orchestrationService: OrchestrationService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly supabase: SupabaseService,
    private readonly streamManager: StreamManagerService,
  ) {}

  @Post('orchestrate')
  async orchestrate(
    @Req() req: ExpressRequest,
    @Body() body: OrchestrateRequestDto,
    @Res({ passthrough: true }) res?: ExpressResponse,
  ): Promise<OrchestrateResponseDto | void> {
    try {
      const authReq = req as ExpressRequest & { user?: { userId?: string } };
      const userId = authReq.user?.userId;
      if (!userId) {
        throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
      }

      // Check if streaming is requested
      if (body.streaming) {
        if (!res) {
          throw new HttpException('Streaming requires response', HttpStatus.INTERNAL_SERVER_ERROR);
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const { observable, emitter } = this.streamManager.createStream();

        const subscription = observable.subscribe({
          next: (event) => res.write(this.streamManager.formatSSE(event)),
          error: (err) => {
            const message = err instanceof Error ? err.message : 'Unknown error';
            res.write(this.streamManager.formatSSE({ type: 'error', error: message }));
            res.end();
          },
          complete: () => {
            res.write('data: [DONE]\n\n');
            res.end();
          },
        });

        req.on('close', () => {
          subscription.unsubscribe();
          emitter.complete();
        });

        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        await this.orchestrationService.orchestrateStream(userId, body, emitter);
        return;
      }

      return await this.orchestrationService.orchestrate(userId, body);
    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : 'Internal server error';
      throw new HttpException(message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  @Get('conversations/:conversationId/analytics')
  async getConversationAnalytics(
    @Req() req: ExpressRequest,
    @Param('conversationId') conversationId: string,
  ) {
    try {
      const authReq = req as ExpressRequest & { user?: { userId?: string } };
      const userId = authReq.user?.userId;
      if (!userId) {
        throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
      }

      // Get conversation
      const conversation = await this.conversations.findById(conversationId);
      if (!conversation) {
        throw new HttpException('Conversation not found', HttpStatus.NOT_FOUND);
      }

      // Get all messages
      const messages = await this.messages.findByConversation(
        conversationId,
        100,
        0,
      );

      // Get agent steps
      const agentSteps = await this.supabase.getConversationAgentSteps(
        conversationId,
      );

      // Get tool calls for these agent steps
      const agentStepIds: string[] = agentSteps.map((step) => step.id);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      const toolCalls: ToolCall[] = await this.supabase.getToolCallsByAgentStepIds(
        agentStepIds,
      );

      // Calculate statistics
      const stats = {
        totalMessages: messages.length,
        userMessages: messages.filter((m) => m.role === 'user').length,
        assistantMessages: messages.filter((m) => m.role === 'assistant')
          .length,
        systemMessages: messages.filter((m) => m.role === 'system').length,
        totalAgentSteps: agentSteps.length,
        completedSteps: agentSteps.filter((s) => s.status === 'completed')
          .length,
        failedSteps: agentSteps.filter((s) => s.status === 'failed').length,
        totalToolCalls: toolCalls.length,
        uniqueAgents: [...new Set(agentSteps.map((s) => s.agent_name))],
        uniqueTools: [...new Set(toolCalls.map((t) => t.tool_name))],
      };

      return {
        conversation,
        messages,
        agentSteps,
        toolCalls,
        stats,
      };
    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : 'Internal server error';
      throw new HttpException(message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
