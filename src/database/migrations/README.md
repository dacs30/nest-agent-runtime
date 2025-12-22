# Database Migrations

## Setup Instructions

### 1. Create a Supabase Project

Go to [supabase.com](https://supabase.com) and create a new project.

### 2. Run the Initial Migration

1. Open your Supabase project dashboard
2. Navigate to the SQL Editor
3. Copy the contents of `001_initial_schema.sql`
4. Paste and execute the SQL

This will:
- Enable the pgvector extension
- Create all necessary tables (conversations, messages, agent_steps, tool_calls, conversation_memory, rag_documents)
- Set up indexes and vector search indexes
- Create Row Level Security (RLS) policies
- Add helper functions for vector similarity search

### 3. Configure Environment Variables

Update your `.env` file with:

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

You can find these values in:
- Supabase Dashboard → Settings → API

### 4. Verify Setup

After running the migration, verify that:
1. All tables are created
2. RLS is enabled on all tables
3. The pgvector extension is active
4. Vector indexes are created

You can check this in the Supabase Table Editor.

## Vector Search

This schema uses pgvector for semantic search:

- **conversation_memory**: Stores conversation-specific memory with embeddings
- **rag_documents**: Stores user documents with embeddings for RAG

Both tables have HNSW indexes for fast approximate nearest neighbor search.

## Row Level Security (RLS)

All tables have RLS enabled to ensure users can only access their own data:

- Users are identified by the `sub` claim in the JWT token
- The service role key bypasses RLS for internal operations
- All policies check the JWT `sub` against `user_id` fields

## Helper Functions

### search_conversation_memory

Search for similar memories within a conversation:

```sql
SELECT * FROM search_conversation_memory(
  'conversation-uuid',
  '[embedding-vector]',
  5
);
```

### search_rag_documents

Search for similar documents for a user:

```sql
SELECT * FROM search_rag_documents(
  'user-id',
  '[embedding-vector]',
  10,
  0.7
);
```
