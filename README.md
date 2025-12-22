# Nest Agent Runtime

A production-ready LLM orchestration service built with NestJS, featuring multi-agent reasoning, tool execution, MCP integrations, conversation management, and streaming responses.

## Features

- **Multi-Agent System**: Planner agent coordinates specialized agents for complex tasks
- **Tool Execution**: Extensible tool system with built-in calculator and web search
- **MCP Integration**: Connect to Model Context Protocol servers for external capabilities
- **Conversation Management**: Persistent conversations with history and context
- **Context Building**: Automatic context assembly from history, memory, and RAG
- **Vector Search**: Semantic memory using Supabase pgvector
- **RAG with Ragie AI**: Production-ready RAG using Ragie AI for document indexing and semantic retrieval
- **Model Routing**: Support for OpenAI and Anthropic with automatic fallback
- **Streaming**: Server-Sent Events for real-time responses (infrastructure ready)
- **Security**: JWT authentication with Supabase, PII filtering, rate limiting
- **Observability**: Comprehensive logging and metadata tracking

## Architecture

```
nest-agent-runtime/
├── src/
│   ├── config/              # Environment configuration
│   ├── database/            # Supabase + Redis
│   ├── security/            # JWT auth, PII filter
│   ├── conversations/       # Conversation & message management
│   ├── context/             # History, memory, RAG
│   ├── models/              # OpenAI, Anthropic providers
│   ├── tools/               # Tool execution system
│   ├── mcp/                 # MCP integration
│   ├── agents/              # Agent system
│   ├── streaming/           # SSE infrastructure
│   └── orchestration/       # Core orchestration logic
```

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm
- Supabase account
- Redis (optional)
- OpenAI API key
- Anthropic API key

### Installation

1. Install dependencies:

```bash
pnpm install
```

2. Configure environment:

```bash
cp .env.example .env
# Edit .env with your credentials
```

3. Set up Supabase database:

   - Create a Supabase project
   - Run migration from `src/database/migrations/001_initial_schema.sql`
   - Add connection details to `.env`

4. Start the server:

```bash
pnpm run start:dev
```

Server runs on: `http://localhost:3000/api`

## API Usage

### POST /api/v1/orchestrate

Main endpoint for orchestrating LLM requests with agents and tools.

**Authentication:**
```
Authorization: Bearer <supabase-jwt-token>
```

**Simple Request:**

```json
{
  "input": {
    "type": "text",
    "content": "What is 25 times 16?"
  },
  "options": {
    "tools": {
      "allowedTools": ["calculator"]
    }
  }
}
```

**Advanced Request:**

```json
{
  "conversationId": "existing-conversation-id",
  "input": {
    "type": "text",
    "content": "Research and summarize recent AI developments"
  },
  "options": {
    "execution": {
      "maxSteps": 10,
      "parallelToolExecution": true
    },
    "agents": {
      "allowedAgents": ["planner", "research"]
    },
    "tools": {
      "allowedTools": ["web_search"],
      "maxToolCalls": 20
    },
    "models": {
      "preferredModel": "gpt-4-turbo-preview",
      "fallbackModels": ["claude-3-opus-20240229"]
    },
    "context": {
      "historyWindow": 10,
      "includeHistory": true,
      "useMemory": false,
      "useRag": false
    },
    "response": {
      "includeIntermediateSteps": true
    }
  }
}
```

**Response:**

```json
{
  "conversationId": "uuid",
  "message": {
    "id": "uuid",
    "role": "assistant",
    "content": "The result is 400.",
    "contentType": "text"
  },
  "metadata": {
    "modelUsed": "gpt-4-turbo-preview",
    "tokensUsed": {
      "input": 150,
      "output": 20
    },
    "agentActivity": [
      {
        "agent": "planner",
        "steps": 1,
        "toolCalls": 1
      }
    ],
    "executionTime": 1200
  }
}
```

## Configuration

Key environment variables:

```env
# Server
PORT=3000

# Supabase
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=your-key
SUPABASE_SERVICE_ROLE_KEY=your-key

# Model Providers
OPENAI_API_KEY=sk-xxx
ANTHROPIC_API_KEY=sk-ant-xxx

# Ragie AI (Optional - for RAG)
RAGIE_API_KEY=your-ragie-key

# Security
JWT_SECRET=your-secret

# Features
ENABLE_PII_FILTERING=false
ENABLE_AUDIT_LOGGING=true
MAX_RECURSION_DEPTH=10
MAX_TOOL_CALLS_PER_REQUEST=50
```

See `.env.example` for all options.

## Development

**Run in development mode:**

```bash
pnpm run start:dev
```

**Build for production:**

```bash
pnpm run build
pnpm run start:prod
```

**Run tests:**

```bash
pnpm run test          # Unit tests
pnpm run test:e2e      # E2E tests
pnpm run test:cov      # Coverage
```

## RAG with Ragie AI

The system integrates with [Ragie AI](https://ragie.ai) for production-ready RAG (Retrieval-Augmented Generation) capabilities.

### Setup

1. **Get a Ragie API key** from [https://ragie.ai](https://ragie.ai)
2. **Add to your `.env` file:**
   ```env
   RAGIE_API_KEY=your-ragie-api-key
   ```

### Features

- **Automatic Indexing**: Documents are automatically chunked, embedded, and indexed
- **Semantic Search**: Uses advanced semantic similarity matching
- **Reranking**: Built-in reranking for improved relevance
- **Multi-Format Support**: PDF, DOCX, TXT, and more
- **Metadata Filtering**: Filter searches by custom metadata
- **Fallback Support**: Automatically falls back to Supabase if Ragie is unavailable

### Usage

**Enable RAG in requests:**

```json
{
  "input": {
    "type": "text",
    "content": "What is our refund policy?"
  },
  "options": {
    "context": {
      "useRag": true,
      "ragQuery": "refund policy"
    }
  }
}
```

**Upload documents programmatically:**

```typescript
import { RagService } from './context/rag.service';

// Upload a file
await ragService.uploadFile(userId, file, {
  category: 'policy',
  version: '1.0'
});

// Add text content
await ragService.addDocumentWithEmbedding(userId, content, {
  source: 'website',
  page: 'about'
});
```

**Search documents:**

```typescript
const results = await ragService.searchByText(
  userId,
  'customer support hours',
  10 // limit
);
```

### Ragie vs Supabase

The system supports two RAG backends with intelligent fallback:

| Feature | Ragie AI | Supabase + pgvector |
|---------|----------|---------------------|
| Setup | API key only | Requires pgvector + OpenAI setup |
| Chunking | Automatic | Manual |
| Embeddings | Automatic | OpenAI API (`text-embedding-3-small`) |
| Reranking | Built-in | Not available |
| Multi-format | PDF, DOCX, etc. | Text only |
| Performance | Optimized | Good |
| Cost | Pay per API call | Database + embedding costs |

**Intelligent Fallback Strategy:**

1. **Ragie Available** → Uses Ragie for everything (no embeddings needed)
2. **Ragie Unavailable** → Falls back to Supabase with OpenAI embeddings
3. **OpenAI Unavailable** → Logs warning, searches may not work properly

**When Ragie is used:**
- `RAGIE_API_KEY` is configured
- Automatically falls back to Supabase if Ragie fails or times out

## Extending the System

### Adding Custom Tools

1. Create tool in `src/tools/tools/my-tool.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { BaseTool, ToolInput, ToolOutput } from './base-tool';

@Injectable()
export class MyTool extends BaseTool {
  readonly name = 'my_tool';
  readonly description = 'My custom tool';
  readonly schema = { /* ... */ };

  async execute(input: ToolInput): Promise<ToolOutput> {
    // Implementation
    return { success: true, result: 'done' };
  }
}
```

2. Register in `tool-registry.service.ts`

### Adding Custom Agents

1. Create agent in `src/agents/agents/my-agent.ts`:

```typescript
import { Injectable } from '@nestjs/common';
import { BaseAgent, AgentInput, AgentOutput } from './base-agent';

@Injectable()
export class MyAgent extends BaseAgent {
  readonly name = 'my_agent';
  readonly description = 'My custom agent';

  async execute(input: AgentInput): Promise<AgentOutput> {
    // Implementation
    return { content: 'response', done: true };
  }
}
```

2. Register in `agent-executor.service.ts`

## Database

Uses Supabase (Postgres) with pgvector for semantic search.

**Tables:**
- `conversations` - Conversation metadata
- `messages` - Chat messages
- `agent_steps` - Agent execution tracking
- `tool_calls` - Tool execution logs
- `conversation_memory` - Semantic memory (with vectors)
- `rag_documents` - RAG documents (with vectors)

See `src/database/migrations/README.md` for setup.

## Security

- **Authentication**: JWT tokens from Supabase
- **Authorization**: Row Level Security (RLS) policies
- **PII Protection**: Optional PII filtering
- **Rate Limiting**: Redis-based rate limiting
- **Audit Logging**: Full execution tracking

## Production Deployment

1. Set `NODE_ENV=production`
2. Use strong `JWT_SECRET`
3. Enable audit logging
4. Configure Redis for caching
5. Set up monitoring
6. Use environment-specific configs

## License

MIT

## Built With

- [NestJS](https://nestjs.com/) - Framework
- [Supabase](https://supabase.com/) - Database + Auth
- [OpenAI](https://openai.com/) - GPT Models
- [Anthropic](https://anthropic.com/) - Claude Models
- [Ragie AI](https://ragie.ai/) - RAG & Document Retrieval
- [Redis](https://redis.io/) - Caching
- [pgvector](https://github.com/pgvector/pgvector) - Vector Search
