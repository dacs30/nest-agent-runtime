'use client';

import { useState, useRef, useEffect } from 'react';
import { apiClient } from '@/lib/api-client';
import { Message, OrchestrateRequest, StreamEvent } from '@/lib/types';
import { ChatMessage } from './chat-message';
import { ChatInput } from './chat-input';
import { OptionsPanel } from './options-panel';

export function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [options, setOptions] = useState<OrchestrateRequest['options']>({
    context: {
      includeHistory: true,
      historyWindow: 10,
      useMemory: false,
      useRag: false,
    },
    execution: {
      reasoningLevel: 'balanced',
      maxSteps: 10,
      planningMode: 'adaptive',
    },
    response: {
      format: 'markdown',
      includeIntermediateSteps: false,
    },
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date(),
    };

    const tempAssistantId = `assistant-${Date.now()}`;
    const assistantPlaceholder: Message = {
      id: tempAssistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage, assistantPlaceholder]);
    setIsLoading(true);
    setError(null);

    try {
      const request: OrchestrateRequest = {
        conversationId: conversationId || undefined,
        input: {
          type: 'text',
          content: { text: content },
        },
        options,
        streaming: true,
      };

      const updateAssistant = (updater: (current: Message) => Message) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempAssistantId ? updater(m) : m)),
        );
      };

      await apiClient.streamOrchestrate(request, (event: StreamEvent) => {
        if (event.type === 'token') {
          updateAssistant((m) => ({ ...m, content: m.content + event.content }));
        } else if (event.type === 'final') {
          // Capture conversation id when available
          const convoId = event.metadata?.conversationId as string | undefined;
          if (convoId && !conversationId) {
            setConversationId(convoId);
          }

          updateAssistant(() => ({
            id: event.message.id,
            role: event.message.role,
            content: event.message.content,
            timestamp: new Date(),
          }));
          setIsLoading(false);
        } else if (event.type === 'error') {
          setError(event.error || 'Streaming error');
          updateAssistant(() => ({
            id: `error-${Date.now()}`,
            role: 'assistant',
            content: `Error: ${event.error || 'Unknown error'}`,
            timestamp: new Date(),
          }));
          setIsLoading(false);
        }
      });
    } catch (err) {
      console.error('Failed to stream message:', err);
      const errorMessage = err instanceof Error ? err.message : '';
      setError(errorMessage || 'Failed to send message');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId
            ? {
                id: `error-${Date.now()}`,
                role: 'assistant',
                content: `Error: ${errorMessage || 'Failed to process your request. Please try again.'}`,
                timestamp: new Date(),
              }
            : m,
        ),
      );
      setIsLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    setConversationId(null);
    setError(null);
  };

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Main Chat Area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                LLM Orchestration Service
              </h1>
              {conversationId && (
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Conversation: {conversationId.slice(0, 8)}...
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {conversationId && (
                <a
                  href={`/analytics/${conversationId}`}
                  className="px-4 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-700 border border-blue-300 dark:border-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                >
                  View Analytics
                </a>
              )}
              <button
                onClick={() => setShowOptions(!showOptions)}
                className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
              >
                {showOptions ? 'Hide Options' : 'Show Options'}
              </button>
              <button
                onClick={handleClearChat}
                className="px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 bg-white dark:bg-gray-700 border border-red-300 dark:border-red-600 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                Clear Chat
              </button>
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border-b border-red-200 dark:border-red-800 px-6 py-3">
            <p className="text-sm text-red-800 dark:text-red-300">{error}</p>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="max-w-md space-y-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                  Welcome to the Orchestration Service
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Start a conversation to test the multi-agent LLM orchestration system.
                  Try asking questions, requesting analysis, or giving complex tasks.
                </p>
                <div className="grid grid-cols-1 gap-2 mt-6">
                  <button
                    onClick={() => handleSendMessage('Explain quantum computing in simple terms')}
                    className="text-left px-4 py-3 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                  >
                    💡 Explain quantum computing
                  </button>
                  <button
                    onClick={() => handleSendMessage('Analyze the pros and cons of remote work')}
                    className="text-left px-4 py-3 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                  >
                    📊 Analyze remote work
                  </button>
                  <button
                    onClick={() => handleSendMessage('What are the latest trends in AI?')}
                    className="text-left px-4 py-3 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
                  >
                    🤖 AI trends
                  </button>
                </div>
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))
          )}
          {isLoading && (
            <div className="flex items-center gap-3 text-gray-500 dark:text-gray-400">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-900 dark:border-white"></div>
              <span>Processing your request...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <ChatInput onSend={handleSendMessage} disabled={isLoading} />
      </div>

      {/* Options Panel */}
      {showOptions && (
        <OptionsPanel
          options={options}
          onChange={setOptions}
          onClose={() => setShowOptions(false)}
        />
      )}
    </div>
  );
}
