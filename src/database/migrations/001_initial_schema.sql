-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index on user_id for faster lookups
CREATE INDEX idx_conversations_user_id ON conversations(user_id);
CREATE INDEX idx_conversations_created_at ON conversations(created_at DESC);

-- Create messages table
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content JSONB NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('text', 'json', 'image', 'audio')),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for messages
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX idx_messages_conversation_created ON messages(conversation_id, created_at DESC);

-- Create agent_steps table
CREATE TABLE IF NOT EXISTS agent_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    agent_name TEXT NOT NULL,
    step_number INTEGER NOT NULL,
    input JSONB DEFAULT '{}'::jsonb,
    output JSONB DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- Create indexes for agent_steps
CREATE INDEX idx_agent_steps_conversation_id ON agent_steps(conversation_id);
CREATE INDEX idx_agent_steps_message_id ON agent_steps(message_id);
CREATE INDEX idx_agent_steps_status ON agent_steps(status);
CREATE INDEX idx_agent_steps_conversation_step ON agent_steps(conversation_id, step_number);

-- Create tool_calls table
CREATE TABLE IF NOT EXISTS tool_calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_step_id UUID NOT NULL REFERENCES agent_steps(id) ON DELETE CASCADE,
    tool_name TEXT NOT NULL,
    input JSONB DEFAULT '{}'::jsonb,
    output JSONB DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')),
    confidence_score FLOAT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for tool_calls
CREATE INDEX idx_tool_calls_agent_step_id ON tool_calls(agent_step_id);
CREATE INDEX idx_tool_calls_tool_name ON tool_calls(tool_name);
CREATE INDEX idx_tool_calls_status ON tool_calls(status);

-- Create conversation_memory table with vector embeddings
CREATE TABLE IF NOT EXISTS conversation_memory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value JSONB NOT NULL,
    embedding VECTOR(1536),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for conversation_memory
CREATE INDEX idx_conversation_memory_conversation_id ON conversation_memory(conversation_id);
CREATE INDEX idx_conversation_memory_key ON conversation_memory(key);
-- Create HNSW index for faster vector similarity search
CREATE INDEX idx_conversation_memory_embedding ON conversation_memory
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Create rag_documents table
CREATE TABLE IF NOT EXISTS rag_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    embedding VECTOR(1536),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for rag_documents
CREATE INDEX idx_rag_documents_user_id ON rag_documents(user_id);
CREATE INDEX idx_rag_documents_created_at ON rag_documents(created_at DESC);
-- Create HNSW index for faster vector similarity search
CREATE INDEX idx_rag_documents_embedding ON rag_documents
USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add trigger to conversations table
CREATE TRIGGER update_conversations_updated_at
    BEFORE UPDATE ON conversations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Add trigger to conversation_memory table
CREATE TRIGGER update_conversation_memory_updated_at
    BEFORE UPDATE ON conversation_memory
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security (RLS)
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE tool_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_documents ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for conversations (users can only access their own)
CREATE POLICY "Users can view their own conversations" ON conversations
    FOR SELECT USING (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can insert their own conversations" ON conversations
    FOR INSERT WITH CHECK (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can update their own conversations" ON conversations
    FOR UPDATE USING (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can delete their own conversations" ON conversations
    FOR DELETE USING (auth.jwt() ->> 'sub' = user_id);

-- Create RLS policies for messages
CREATE POLICY "Users can view messages in their conversations" ON messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = messages.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Users can insert messages in their conversations" ON messages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = messages.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

-- Create RLS policies for agent_steps
CREATE POLICY "Users can view agent_steps in their conversations" ON agent_steps
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = agent_steps.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Users can insert agent_steps in their conversations" ON agent_steps
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = agent_steps.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

-- Create RLS policies for tool_calls
CREATE POLICY "Users can view tool_calls in their agent_steps" ON tool_calls
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM agent_steps
            JOIN conversations ON conversations.id = agent_steps.conversation_id
            WHERE agent_steps.id = tool_calls.agent_step_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Users can insert tool_calls in their agent_steps" ON tool_calls
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM agent_steps
            JOIN conversations ON conversations.id = agent_steps.conversation_id
            WHERE agent_steps.id = tool_calls.agent_step_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

-- Create RLS policies for conversation_memory
CREATE POLICY "Users can view memory in their conversations" ON conversation_memory
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = conversation_memory.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Users can insert memory in their conversations" ON conversation_memory
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = conversation_memory.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

CREATE POLICY "Users can update memory in their conversations" ON conversation_memory
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM conversations
            WHERE conversations.id = conversation_memory.conversation_id
            AND conversations.user_id = auth.jwt() ->> 'sub'
        )
    );

-- Create RLS policies for rag_documents
CREATE POLICY "Users can view their own rag_documents" ON rag_documents
    FOR SELECT USING (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can insert their own rag_documents" ON rag_documents
    FOR INSERT WITH CHECK (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can update their own rag_documents" ON rag_documents
    FOR UPDATE USING (auth.jwt() ->> 'sub' = user_id);

CREATE POLICY "Users can delete their own rag_documents" ON rag_documents
    FOR DELETE USING (auth.jwt() ->> 'sub' = user_id);

-- Create helper function for vector similarity search on conversation memory
CREATE OR REPLACE FUNCTION search_conversation_memory(
    p_conversation_id UUID,
    p_query_embedding VECTOR(1536),
    p_limit INTEGER DEFAULT 5
)
RETURNS TABLE (
    id UUID,
    key TEXT,
    value JSONB,
    similarity FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        cm.id,
        cm.key,
        cm.value,
        1 - (cm.embedding <=> p_query_embedding) AS similarity
    FROM conversation_memory cm
    WHERE cm.conversation_id = p_conversation_id
    ORDER BY cm.embedding <=> p_query_embedding
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- Create helper function for RAG document search
CREATE OR REPLACE FUNCTION search_rag_documents(
    p_user_id TEXT,
    p_query_embedding VECTOR(1536),
    p_limit INTEGER DEFAULT 10,
    p_similarity_threshold FLOAT DEFAULT 0.7
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    metadata JSONB,
    similarity FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        rd.id,
        rd.content,
        rd.metadata,
        1 - (rd.embedding <=> p_query_embedding) AS similarity
    FROM rag_documents rd
    WHERE
        rd.user_id = p_user_id
        AND 1 - (rd.embedding <=> p_query_embedding) >= p_similarity_threshold
    ORDER BY rd.embedding <=> p_query_embedding
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;
