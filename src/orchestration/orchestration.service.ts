import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Subject } from 'rxjs';
import { ConversationsService } from '../conversations/conversations.service';
import { MessagesService } from '../conversations/messages.service';
import { ContextService } from '../context/context.service';
import { PlannerAgentService } from '../agents/planner-agent.service';
import { AgentExecutorService } from '../agents/agent-executor.service';
import { ExecutionEngineService } from './execution-engine.service';
import { PiiFilterService } from '../security/pii-filter.service';
import { OrchestrateRequestDto } from './dto/orchestrate-request.dto';
import { OrchestrateResponseDto } from './dto/orchestrate-response.dto';
import { ModelRouterService } from '../models/model-router.service';
import { StreamEvent } from '../streaming/stream-manager.service';

@Injectable()
export class OrchestrationService {
  private readonly logger = new Logger(OrchestrationService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly conversations: ConversationsService,
    private readonly messages: MessagesService,
    private readonly contextService: ContextService,
    private readonly planner: PlannerAgentService,
    private readonly agentExecutor: AgentExecutorService,
    private readonly executionEngine: ExecutionEngineService,
    private readonly piiFilter: PiiFilterService,
    private readonly modelRouter: ModelRouterService,
  ) {}

  /**
   * Determine if a request needs complex multi-step planning
   * Most queries should use the default agent - only complex orchestration needs the planner
   */
  private needsPlanning(
    userContent: string,
    planningMode: string = 'adaptive',
  ): boolean {
    // If planning is disabled, never use planner
    if (planningMode === 'none' || planningMode === 'simple') {
      return false;
    }

    // If planning is forced, always use planner
    if (planningMode === 'full') {
      return true;
    }

    // Adaptive planning (default): Be very conservative
    // The planner should ONLY be used for requests that explicitly need
    // multi-step orchestration with multiple tools/agents

    // Check for explicit multi-step orchestration requests
    const needsOrchestration = [
      /use (multiple|several|different) (tools|agents|services)/i,
      /first.*then.*finally/i,
      /step 1.*step 2/i,
    ];

    const explicitlyNeedsPlanning = needsOrchestration.some((pattern) =>
      pattern.test(userContent),
    );

    if (explicitlyNeedsPlanning) {
      return true;
    }

    // Default: Use the default agent for everything else
    // The default agent can handle: conversations, questions, planning help,
    // analysis, explanations, creative tasks, etc.
    return false;
  }

  /**
   * Main orchestration method
   */
  async orchestrate(
    userId: string,
    request: OrchestrateRequestDto,
  ): Promise<OrchestrateResponseDto> {
    const startTime = Date.now();
    this.logger.log(`Orchestrating request for user ${userId}`);

    try {
      // 1. Get or create conversation
      const conversation = await this.conversations.getOrCreate(
        userId,
        request.conversationId,
      );

      // 2. Extract user content as string first
      let userContent: string;
      if (typeof request.input.content === 'string') {
        userContent = request.input.content;
      } else if (
        typeof request.input.content === 'object' &&
        request.input.content !== null
      ) {
        // Extract text from object: { text: "..." } or { content: "..." }
        const contentObj = request.input.content as Record<string, any>;
        if (typeof contentObj.text === 'string') {
          userContent = contentObj.text;
        } else if (typeof contentObj.content === 'string') {
          userContent = contentObj.content;
        } else {
          userContent = JSON.stringify(request.input.content);
        }
      } else {
        userContent = String(request.input.content);
      }

      // 3. Create user message with consistent structure
      const userMessage = await this.messages.create(
        conversation.id,
        'user',
        { content: userContent },
        request.input.type,
      );

      // 4. Build context (history + memory + RAG)
      const context = await this.contextService.buildContext(
        conversation.id,
        userId,
        {
          ...request.options?.context,
          ragQuery: request.options?.context?.ragQuery || userContent,
        },
      );

      // 5. Decide if we need complex planning or simple response
      const planningMode = request.options?.execution?.planningMode || 'adaptive';
      const needsPlanning = this.needsPlanning(userContent, planningMode);

      let finalContent: string;
      let agentUsed: string;
      let stepsExecuted = 0;
      let toolCallsMade = 0;
      let tokensUsed = { input: 0, output: 0 };
      let modelUsed: string | undefined;

      if (needsPlanning) {
        this.logger.log('Complex request detected - using planner');

        // Generate plan with planner agent
        const plan = await this.planner.generatePlan({
          messages: [
            ...context.formattedMessages,
            {
              role: 'user' as const,
              content: userContent,
            },
          ],
          context: context.fullContext,
        });

        // Execute the plan
        const maxSteps =
          request.options?.execution?.maxSteps ||
          this.configService.get<number>('orchestration.maxAgentSteps') ||
          20;

        const executionResult = await this.executionEngine.executePlan(plan, {
          conversationId: conversation.id,
          messageId: userMessage.id,
          userId,
          options: request.options,
          maxSteps,
          currentStep: 0,
        });

        finalContent = executionResult.output;
        agentUsed = 'planner';
        stepsExecuted = executionResult.metadata.stepsExecuted;
        toolCallsMade = executionResult.metadata.toolCallsMade;
        tokensUsed = {
          input: executionResult.metadata.tokensUsed.input,
          output: executionResult.metadata.tokensUsed.output,
        };
        modelUsed = executionResult.metadata.modelUsed;
      } else {
        this.logger.log('Simple request detected - using default agent');

        // Use default agent directly with conversation history
        const agentResult = await this.agentExecutor.executeAgent('default', {
          messages: [
            ...context.formattedMessages,
            {
              role: 'user' as const,
              content: userContent,
            },
          ],
          context: context.fullContext,
        });

        finalContent = agentResult.content;
        agentUsed = 'default';
        stepsExecuted = 1;
        toolCallsMade = 0;
        const usage = agentResult.metadata?.usage as { inputTokens?: number; outputTokens?: number } | undefined;
        tokensUsed = {
          input: usage?.inputTokens || 0,
          output: usage?.outputTokens || 0,
        };
        modelUsed = agentResult.metadata?.model as string | undefined;
      }

      // 6. Filter PII if enabled
      const filteredContent = this.piiFilter.isEnabled()
        ? this.piiFilter.filterString(finalContent)
        : finalContent;

      // 7. Create assistant message
      const assistantMessage = await this.messages.createAssistantMessage(
        conversation.id,
        filteredContent,
        {
          model: modelUsed,
          steps: stepsExecuted,
          toolCalls: toolCallsMade,
        },
      );

      // 8. Build response
      const response: OrchestrateResponseDto = {
        conversationId: conversation.id,
        message: {
          id: assistantMessage.id,
          role: 'assistant',
          content: filteredContent,
          contentType: 'text',
        },
        metadata: {
          modelUsed: modelUsed || 'unknown',
          tokensUsed: {
            input: tokensUsed.input,
            output: tokensUsed.output,
          },
          agentActivity: [
            {
              agent: agentUsed,
              steps: stepsExecuted,
              toolCalls: toolCallsMade,
            },
          ],
          executionTime: Date.now() - startTime,
        },
      };

      return response;
    } catch (error: any) {
      this.logger.error('Orchestration error', error);
      throw error;
    }
  }

  /**
   * Streaming orchestration using SSE
   */
  async orchestrateStream(
    userId: string,
    request: OrchestrateRequestDto,
    emitter: Subject<StreamEvent>,
  ): Promise<void> {
    const startTime = Date.now();
    this.logger.log(`Streaming orchestration for user ${userId}`);

    const safeEmit = (event: StreamEvent) => {
      try {
        emitter.next(event);
      } catch (err) {
        this.logger.error('Failed to emit stream event', err);
      }
    };

    try {
      const conversation = await this.conversations.getOrCreate(
        userId,
        request.conversationId,
      );

      // Extract user content
      let userContent: string;
      if (typeof request.input.content === 'string') {
        userContent = request.input.content;
      } else if (
        typeof request.input.content === 'object' &&
        request.input.content !== null
      ) {
        const contentObj = request.input.content as Record<string, any>;
        if (typeof contentObj.text === 'string') {
          userContent = contentObj.text;
        } else if (typeof contentObj.content === 'string') {
          userContent = contentObj.content;
        } else {
          userContent = JSON.stringify(request.input.content);
        }
      } else {
        userContent = String(request.input.content);
      }

      const userMessage = await this.messages.create(
        conversation.id,
        'user',
        { content: userContent },
        request.input.type,
      );

      const context = await this.contextService.buildContext(
        conversation.id,
        userId,
        {
          ...request.options?.context,
          ragQuery: request.options?.context?.ragQuery || userContent,
        },
      );

      const planningMode = request.options?.execution?.planningMode || 'adaptive';
      const needsPlanning = this.needsPlanning(userContent, planningMode);

      if (needsPlanning) {
        safeEmit({ type: 'agent_start', agent: 'planner' });

        const plan = await this.planner.generatePlan({
          messages: [
            ...context.formattedMessages,
            {
              role: 'user' as const,
              content: userContent,
            },
          ],
          context: context.fullContext,
        });

        const maxSteps =
          request.options?.execution?.maxSteps ||
          this.configService.get<number>('orchestration.maxAgentSteps') ||
          20;

        const executionResult = await this.executionEngine.executePlan(plan, {
          conversationId: conversation.id,
          messageId: userMessage.id,
          userId,
          options: request.options,
          maxSteps,
          currentStep: 0,
        });

        const filteredContent = this.piiFilter.isEnabled()
          ? this.piiFilter.filterString(executionResult.output)
          : executionResult.output;

        safeEmit({
          type: 'agent_end',
          agent: 'planner',
          output: filteredContent,
        });

        const assistantMessage = await this.messages.createAssistantMessage(
          conversation.id,
          filteredContent,
          {
            model: executionResult.metadata.modelUsed,
            steps: executionResult.metadata.stepsExecuted,
            toolCalls: executionResult.metadata.toolCallsMade,
          },
        );

        safeEmit({
          type: 'final',
          message: {
            id: assistantMessage.id,
            role: 'assistant',
            content: filteredContent,
            contentType: 'text',
          },
          metadata: {
            modelUsed: executionResult.metadata.modelUsed || 'unknown',
            tokensUsed: {
              input: executionResult.metadata.tokensUsed.input,
              output: executionResult.metadata.tokensUsed.output,
            },
            agentActivity: [
              {
                agent: 'planner',
                steps: executionResult.metadata.stepsExecuted,
                toolCalls: executionResult.metadata.toolCallsMade,
              },
            ],
            conversationId: conversation.id,
            executionTime: Date.now() - startTime,
          },
        });

        emitter.complete();
        return;
      }

      // Default / simple path: stream tokens from model
      safeEmit({ type: 'agent_start', agent: 'default' });

      const systemMessage = {
        role: 'system' as const,
        content:
          'You are a helpful AI assistant. Provide clear, accurate, and helpful responses to user questions and tasks.',
      };

      const messages = [
        systemMessage,
        ...context.formattedMessages,
        {
          role: 'user' as const,
          content: userContent,
        },
      ];

      let accumulated = '';
      let usage: { inputTokens: number; outputTokens: number; totalTokens: number } | undefined;

      await new Promise<void>((resolve, reject) => {
        const stream$ = this.modelRouter.streamChat(messages, {
          temperature: 0.7,
          maxTokens: 4096,
          preferredModel: request.options?.models?.preferredModel,
          fallbackModels: request.options?.models?.fallbackModels,
        });

        const subscription = stream$.subscribe({
          next: (chunk) => {
            if (chunk.type === 'token' && chunk.content) {
              accumulated += chunk.content;
              safeEmit({ type: 'token', content: chunk.content });
            } else if (chunk.type === 'done') {
              usage = chunk.usage;
            } else if (chunk.type === 'error') {
              reject(new Error(chunk.error || 'Stream error'));
            }
          },
          error: reject,
          complete: () => {
            subscription.unsubscribe();
            resolve();
          },
        });
      });

      safeEmit({ type: 'agent_end', agent: 'default', output: accumulated });

      const filteredContent = this.piiFilter.isEnabled()
        ? this.piiFilter.filterString(accumulated)
        : accumulated;

      const assistantMessage = await this.messages.createAssistantMessage(
        conversation.id,
        filteredContent,
        {
          model: request.options?.models?.preferredModel || 'gpt-5',
          steps: 1,
          toolCalls: 0,
        },
      );

      safeEmit({
        type: 'final',
        message: {
          id: assistantMessage.id,
          role: 'assistant',
          content: filteredContent,
          contentType: 'text',
        },
        metadata: {
          modelUsed:
            request.options?.models?.preferredModel || 'gpt-5',
          tokensUsed: {
            input: usage?.inputTokens || 0,
            output: usage?.outputTokens || 0,
          },
          agentActivity: [
            {
              agent: 'default',
              steps: 1,
              toolCalls: 0,
            },
          ],
          conversationId: conversation.id,
          executionTime: Date.now() - startTime,
        },
      });

      emitter.complete();
    } catch (error: any) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error('Streaming orchestration error', error);
      safeEmit({ type: 'error', error: message });
      emitter.complete();
    }
  }
}
