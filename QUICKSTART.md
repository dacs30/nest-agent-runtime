# Quick Start Guide

Get the LLM Orchestration Service and Web UI running in minutes!

## Project Structure

This is a monorepo containing:
- **Root**: NestJS backend API (nest-agent-runtime)
- **web-ui/**: Next.js frontend UI

Both projects coexist with proper TypeScript isolation configured in `tsconfig.json` and `nest-cli.json`.

## Prerequisites

- Node.js 18+ installed
- pnpm installed (`npm install -g pnpm`)
- Supabase account with database setup
- Redis running locally or remotely
- OpenAI API key
- Anthropic API key

## Step 1: Environment Configuration

Copy the example environment file and configure your credentials:

```bash
cp .env.example .env
```

Edit `.env` and fill in your credentials:

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# OpenAI
OPENAI_API_KEY=sk-...

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Security
JWT_SECRET=your-32-char-secret-key-here

# Optional: Ragie AI for RAG
RAGIE_API_KEY=your-ragie-key
```

## Step 2: Database Setup

Run the database migrations in Supabase:

```bash
# Navigate to the Supabase SQL editor and run the migration file
# File: src/database/migrations/001_initial_schema.sql
```

This will create:
- All necessary tables (conversations, messages, agent_steps, tool_calls, etc.)
- pgvector extension for RAG
- Row Level Security (RLS) policies
- Vector similarity search functions

## Step 3: Install Dependencies

```bash
# Install backend dependencies
pnpm install

# Install web UI dependencies
cd web-ui
pnpm install
cd ..
```

## Step 4: Start the Services

### Option A: Run Both Services Separately

**Terminal 1 - Backend (Port 3000):**
```bash
pnpm run start:dev
```

**Terminal 2 - Web UI (Port 3001):**
```bash
cd web-ui
pnpm dev
```

### Option B: Run in Background

```bash
# Start backend
pnpm run start:dev &

# Start web UI
cd web-ui && pnpm dev &
```

## Step 5: Test the System

### Access the Web UI

Open your browser and navigate to:
```
http://localhost:3001
```

### Try Example Prompts

1. **Simple Query:**
   ```
   Explain quantum computing in simple terms
   ```

2. **Complex Analysis:**
   ```
   Analyze the pros and cons of remote work and provide a structured report
   ```

3. **Multi-step Task:**
   ```
   Research the latest trends in AI and summarize the top 3
   ```

### Test via API Directly

```bash
curl -X POST http://localhost:3000/api/v1/orchestrate \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "type": "text",
      "content": "What are the benefits of TypeScript?"
    },
    "options": {
      "execution": {
        "reasoningLevel": "balanced",
        "maxSteps": 5
      }
    }
  }'
```

## Service URLs

- **Backend API**: http://localhost:3000/api
- **Orchestration Endpoint**: http://localhost:3000/api/v1/orchestrate
- **Web UI**: http://localhost:3001
- **API Docs**: http://localhost:3000/api/docs (if Swagger is configured)

## Troubleshooting

### Backend Won't Start

1. Check if all environment variables are set
2. Verify Supabase and Redis connections
3. Ensure database migrations have been run
4. Check if port 3000 is available

### Web UI Connection Errors

1. Verify backend is running on port 3000
2. Check `.env.local` in web-ui directory
3. Ensure CORS is enabled (it should be by default)

### Database Errors

1. Verify Supabase URL and keys are correct
2. Check if pgvector extension is installed
3. Ensure RLS policies are created
4. Verify database migrations ran successfully

### Redis Connection Issues

1. Check if Redis is running: `redis-cli ping`
2. Verify Redis host and port in .env
3. If using Redis Cloud, check credentials

## Next Steps

- **Configure Options**: Use the Options panel in the UI to customize execution
- **Add RAG Documents**: Use the RAG service to index your documents
- **Create Custom Tools**: Extend the tool system with your own tools
- **Add Custom Agents**: Implement specialized agents for your use case
- **Enable MCP**: Connect to Model Context Protocol servers

## Documentation

- **Main README**: See `README.md` for full documentation
- **Web UI README**: See `web-ui/README.md` for UI-specific docs
- **API Examples**: See `examples/` directory for API usage examples

## Support

If you encounter issues:
1. Check the logs in the terminal
2. Review the troubleshooting section
3. Ensure all prerequisites are met
4. Verify environment variables are correctly set

Enjoy orchestrating your LLM agents! =�
