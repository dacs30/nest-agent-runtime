import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsEnum,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class InputDto {
  @IsEnum(['text', 'json', 'image', 'audio'])
  type: 'text' | 'json' | 'image' | 'audio';

  @IsObject()
  content: any;
}

class ExecutionOptionsDto {
  @IsOptional()
  @IsString()
  reasoningLevel?: string;

  @IsOptional()
  maxSteps?: number;

  @IsOptional()
  @IsString()
  planningMode?: string;

  @IsOptional()
  @IsBoolean()
  parallelToolExecution?: boolean;
}

class AgentOptionsDto {
  @IsOptional()
  allowedAgents?: string[];

  @IsOptional()
  deniedAgents?: string[];

  @IsOptional()
  @IsString()
  defaultAgent?: string;
}

class ToolOptionsDto {
  @IsOptional()
  allowedTools?: string[];

  @IsOptional()
  deniedTools?: string[];

  @IsOptional()
  maxToolCalls?: number;

  @IsOptional()
  confidenceThreshold?: number;
}

class ModelOptionsDto {
  @IsOptional()
  @IsString()
  preferredModel?: string;

  @IsOptional()
  fallbackModels?: string[];

  @IsOptional()
  @IsString()
  costPreference?: string;
}

class ContextOptionsDto {
  @IsOptional()
  historyWindow?: number;

  @IsOptional()
  @IsBoolean()
  includeHistory?: boolean;

  @IsOptional()
  @IsBoolean()
  useMemory?: boolean;

  @IsOptional()
  @IsBoolean()
  useRag?: boolean;

  @IsOptional()
  @IsString()
  ragQuery?: string;
}

class GovernanceOptionsDto {
  @IsOptional()
  @IsString()
  piiMode?: string;

  @IsOptional()
  @IsString()
  auditLevel?: string;
}

class ResponseOptionsDto {
  @IsOptional()
  @IsString()
  format?: string;

  @IsOptional()
  @IsBoolean()
  includeIntermediateSteps?: boolean;
}

class OrchestrationOptionsDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => ExecutionOptionsDto)
  execution?: ExecutionOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => AgentOptionsDto)
  agents?: AgentOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ToolOptionsDto)
  tools?: ToolOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ModelOptionsDto)
  models?: ModelOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContextOptionsDto)
  context?: ContextOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => GovernanceOptionsDto)
  governance?: GovernanceOptionsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => ResponseOptionsDto)
  response?: ResponseOptionsDto;
}

export class OrchestrateRequestDto {
  @IsOptional()
  @IsString()
  conversationId?: string;

  @ValidateNested()
  @Type(() => InputDto)
  input: InputDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => OrchestrationOptionsDto)
  options?: OrchestrationOptionsDto;

  @IsOptional()
  @IsBoolean()
  streaming?: boolean;
}
