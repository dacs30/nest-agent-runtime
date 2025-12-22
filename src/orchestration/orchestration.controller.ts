import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  UseGuards,
  Request,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { OptionalAuthGuard } from '../security/optional-auth.guard';
import { OrchestrationService } from './orchestration.service';
import { OrchestrateRequestDto } from './dto/orchestrate-request.dto';
import { OrchestrateResponseDto } from './dto/orchestrate-response.dto';
import { ConversationsService } from '../conversations/conversations.service';
import { MessagesService } from '../conversations/messages.service';
import { SupabaseService } from '../database/supabase.service';

@Controller('v1')
@UseGuards(OptionalAuthGuard)
export class OrchestrationController {
  constructor(
    private readonly orchestrationService: OrchestrationService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly supabase: SupabaseService,
  ) {}

  @Post('orchestrate')
  async orchestrate(
    @Request() req: any,
    @Body() body: OrchestrateRequestDto,
  ): Promise<OrchestrateResponseDto> {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
      }

      // Check if streaming is requested
      if (body.streaming) {
        // TODO: Implement SSE streaming
        throw new HttpException(
          'Streaming not yet implemented',
          HttpStatus.NOT_IMPLEMENTED,
        );
      }

      return await this.orchestrationService.orchestrate(userId, body);
    } catch (error: any) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        error.message || 'Internal server error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('conversations/:conversationId/analytics')
  async getConversationAnalytics(
    @Request() req: any,
    @Param('conversationId') conversationId: string,
  ) {
    try {
      const userId = req.user?.userId;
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
      const agentStepIds = agentSteps.map((step) => step.id);
      const toolCalls = await this.supabase.getToolCallsByAgentStepIds(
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
      throw new HttpException(
        error.message || 'Internal server error',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
