import { z } from 'zod';

export const envSchema = z.object({
  // Server
  PORT: z.string().optional().default('3000'),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  // Supabase
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  // Redis
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.string().optional().default('6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.string().optional().default('0'),

  // OpenAI
  OPENAI_API_KEY: z.string().min(1),
  OPENAI_ORGANIZATION: z.string().optional(),

  // Anthropic
  ANTHROPIC_API_KEY: z.string().min(1),

  // Ragie
  RAGIE_API_KEY: z.string().optional(),

  // Security
  JWT_SECRET: z.string().min(32),

  // Feature Flags
  ENABLE_PII_FILTERING: z.string().optional().default('false'),
  ENABLE_AUDIT_LOGGING: z.string().optional().default('true'),

  // Orchestration Limits
  MAX_RECURSION_DEPTH: z.string().optional().default('10'),
  MAX_TOOL_CALLS_PER_REQUEST: z.string().optional().default('50'),
  MAX_AGENT_STEPS: z.string().optional().default('20'),
  DEFAULT_HISTORY_WINDOW: z.string().optional().default('10'),

  // Model Defaults
  DEFAULT_MODEL: z.string().optional().default('gpt-4-turbo-preview'),
  DEFAULT_TEMPERATURE: z.string().optional().default('0.7'),
  DEFAULT_MAX_TOKENS: z.string().optional().default('4096'),

  // Rate Limiting
  RATE_LIMIT_TTL: z.string().optional().default('60'),
  RATE_LIMIT_MAX_REQUESTS: z.string().optional().default('100'),
});

export type Environment = z.infer<typeof envSchema>;

export function validate(config: Record<string, unknown>): Environment {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    const errors = result.error.issues.map(
      (err) => `${err.path.join('.')}: ${err.message}`,
    );
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }

  return result.data;
}
