'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ConversationAnalytics } from '@/lib/analytics-types';

export default function AnalyticsPage() {
  const params = useParams();
  const conversationId = params.conversationId as string;

  const [analytics, setAnalytics] = useState<ConversationAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
        const apiPrefix = process.env.NEXT_PUBLIC_API_PREFIX || '/api/v1';

        const response = await fetch(
          `${apiUrl}${apiPrefix}/conversations/${conversationId}/analytics`
        );

        if (!response.ok) {
          throw new Error('Failed to fetch analytics');
        }

        const data = await response.json();
        setAnalytics(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, [conversationId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-gray-600 dark:text-gray-400">Loading analytics...</div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-red-600 dark:text-red-400">Error: {error || 'No data'}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Conversation Analytics
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                ID: {conversationId}
              </p>
            </div>
            <Link
              href="/"
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
            >
              Back to Chat
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Statistics Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Messages"
            value={analytics.stats.totalMessages}
            subtitle={`${analytics.stats.userMessages} user, ${analytics.stats.assistantMessages} assistant`}
            color="blue"
          />
          <StatCard
            title="Agent Steps"
            value={analytics.stats.totalAgentSteps}
            subtitle={`${analytics.stats.completedSteps} completed, ${analytics.stats.failedSteps} failed`}
            color="green"
          />
          <StatCard
            title="Tool Calls"
            value={analytics.stats.totalToolCalls}
            subtitle={`${analytics.stats.uniqueTools.length} unique tools`}
            color="purple"
          />
          <StatCard
            title="Unique Agents"
            value={analytics.stats.uniqueAgents.length}
            subtitle={analytics.stats.uniqueAgents.join(', ') || 'None'}
            color="orange"
          />
        </div>

        {/* Conversation Details */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Conversation Details
          </h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Title</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {analytics.conversation.title}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">User ID</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {analytics.conversation.user_id}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Created</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {new Date(analytics.conversation.created_at).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Updated</dt>
              <dd className="mt-1 text-sm text-gray-900 dark:text-white">
                {new Date(analytics.conversation.updated_at).toLocaleString()}
              </dd>
            </div>
          </dl>
        </div>

        {/* Messages Timeline */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Messages ({analytics.messages.length})
          </h2>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {analytics.messages.map((message) => (
              <div
                key={message.id}
                className="border-l-4 pl-4 py-2"
                style={{
                  borderColor:
                    message.role === 'user'
                      ? '#3b82f6'
                      : message.role === 'assistant'
                      ? '#10b981'
                      : '#6b7280',
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium capitalize text-gray-900 dark:text-white">
                    {message.role}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {new Date(message.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-gray-700 dark:text-gray-300 truncate">
                  {typeof message.content === 'string'
                    ? message.content
                    : message.content.content || JSON.stringify(message.content)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Agent Steps */}
        {analytics.agentSteps.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Agent Steps ({analytics.agentSteps.length})
            </h2>
            <div className="space-y-3">
              {analytics.agentSteps.map((step) => (
                <div
                  key={step.id}
                  className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        Step {step.step_number}: {step.agent_name}
                      </span>
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${
                          step.status === 'completed'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : step.status === 'failed'
                            ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                            : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                        }`}
                      >
                        {step.status}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(step.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer text-gray-600 dark:text-gray-400">
                      View Details
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded text-xs overflow-x-auto">
                      {JSON.stringify(
                        { input: step.input, output: step.output },
                        null,
                        2
                      )}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tool Calls */}
        {analytics.toolCalls.length > 0 && (
          <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Tool Calls ({analytics.toolCalls.length})
            </h2>
            <div className="space-y-3">
              {analytics.toolCalls.map((tool) => (
                <div
                  key={tool.id}
                  className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {tool.tool_name}
                      </span>
                      {tool.confidence_score !== null && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          Confidence: {(tool.confidence_score * 100).toFixed(1)}%
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {new Date(tool.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                  <details className="text-sm">
                    <summary className="cursor-pointer text-gray-600 dark:text-gray-400">
                      View Details
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded text-xs overflow-x-auto">
                      {JSON.stringify({ input: tool.input, output: tool.output }, null, 2)}
                    </pre>
                  </details>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  color,
}: {
  title: string;
  value: number;
  subtitle: string;
  color: 'blue' | 'green' | 'purple' | 'orange';
}) {
  const colors = {
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    green: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
      <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">{title}</h3>
      <p className={`text-3xl font-bold ${colors[color]}`}>{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{subtitle}</p>
    </div>
  );
}
