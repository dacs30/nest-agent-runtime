export default () => ({
  port: parseInt(process.env.PORT || '3000', 10) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',

  supabase: {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10) || 6379,
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0', 10) || 0,
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    organization: process.env.OPENAI_ORGANIZATION,
  },

  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY,
  },

  ragie: {
    apiKey: process.env.RAGIE_API_KEY,
  },

  security: {
    jwtSecret: process.env.JWT_SECRET,
  },

  features: {
    enablePiiFiltering: process.env.ENABLE_PII_FILTERING === 'true',
    enableAuditLogging: process.env.ENABLE_AUDIT_LOGGING === 'true',
  },

  orchestration: {
    maxRecursionDepth:
      parseInt(process.env.MAX_RECURSION_DEPTH || '10', 10) || 10,
    maxToolCallsPerRequest:
      parseInt(process.env.MAX_TOOL_CALLS_PER_REQUEST || '50', 10) || 50,
    maxAgentSteps: parseInt(process.env.MAX_AGENT_STEPS || '20', 10) || 20,
    defaultHistoryWindow:
      parseInt(process.env.DEFAULT_HISTORY_WINDOW || '10', 10) || 10,
  },

  models: {
    defaultModel: process.env.DEFAULT_MODEL || 'gpt-4-turbo-preview',
    defaultTemperature:
      parseFloat(process.env.DEFAULT_TEMPERATURE || '0.7') || 0.7,
    defaultMaxTokens:
      parseInt(process.env.DEFAULT_MAX_TOKENS || '4096', 10) || 4096,
  },

  rateLimit: {
    ttl: parseInt(process.env.RATE_LIMIT_TTL || '60', 10) || 60,
    maxRequests:
      parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10) || 100,
  },
});
