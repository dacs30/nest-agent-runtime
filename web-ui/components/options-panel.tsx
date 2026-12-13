'use client';

import { OrchestrateRequest } from '@/lib/types';

interface OptionsPanelProps {
  options: OrchestrateRequest['options'];
  onChange: (options: OrchestrateRequest['options']) => void;
  onClose: () => void;
}

export function OptionsPanel({ options, onChange, onClose }: OptionsPanelProps) {
  const updateOption = (path: string[], value: unknown) => {
    const newOptions = { ...options };
    let current: Record<string, unknown> = newOptions;

    for (let i = 0; i < path.length - 1; i++) {
      if (!current[path[i]]) {
        current[path[i]] = {};
      }
      current = current[path[i]] as Record<string, unknown>;
    }

    current[path[path.length - 1]] = value;
    onChange(newOptions);
  };

  return (
    <div className="w-96 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 overflow-y-auto">
      <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 z-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Orchestration Options
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="px-6 py-4 space-y-6">
        {/* Execution Options */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
            Execution
          </h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Reasoning Level
            </label>
            <select
              value={options?.execution?.reasoningLevel || 'balanced'}
              onChange={(e) => updateOption(['execution', 'reasoningLevel'], e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="quick">Quick</option>
              <option value="balanced">Balanced</option>
              <option value="deep">Deep</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Max Steps
            </label>
            <input
              type="number"
              value={options?.execution?.maxSteps || 10}
              onChange={(e) => updateOption(['execution', 'maxSteps'], parseInt(e.target.value))}
              min={1}
              max={50}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Planning Mode
            </label>
            <select
              value={options?.execution?.planningMode || 'adaptive'}
              onChange={(e) => updateOption(['execution', 'planningMode'], e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="none">None</option>
              <option value="simple">Simple</option>
              <option value="adaptive">Adaptive</option>
              <option value="full">Full</option>
            </select>
          </div>
        </div>

        {/* Context Options */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
            Context
          </h3>

          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Include History
            </label>
            <input
              type="checkbox"
              checked={options?.context?.includeHistory ?? true}
              onChange={(e) => updateOption(['context', 'includeHistory'], e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              History Window
            </label>
            <input
              type="number"
              value={options?.context?.historyWindow || 10}
              onChange={(e) => updateOption(['context', 'historyWindow'], parseInt(e.target.value))}
              min={1}
              max={50}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Use Memory
            </label>
            <input
              type="checkbox"
              checked={options?.context?.useMemory || false}
              onChange={(e) => updateOption(['context', 'useMemory'], e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Use RAG
            </label>
            <input
              type="checkbox"
              checked={options?.context?.useRag || false}
              onChange={(e) => updateOption(['context', 'useRag'], e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Model Options */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
            Models
          </h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Preferred Model
            </label>
            <select
              value={options?.models?.preferredModel || 'gpt-5'}
              onChange={(e) => updateOption(['models', 'preferredModel'], e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="gpt-5">GPT-5 Mini</option>
              <option value="claude-3-opus">Claude 3 Opus</option>
              <option value="claude-3-sonnet">Claude 3 Sonnet</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Temperature
            </label>
            <input
              type="number"
              value={options?.models?.temperature || 0.7}
              onChange={(e) => updateOption(['models', 'temperature'], parseFloat(e.target.value))}
              min={0}
              max={2}
              step={0.1}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Response Options */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
            Response
          </h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Format
            </label>
            <select
              value={options?.response?.format || 'markdown'}
              onChange={(e) => updateOption(['response', 'format'], e.target.value)}
              className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="text">Text</option>
              <option value="markdown">Markdown</option>
              <option value="json">JSON</option>
            </select>
          </div>

          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Include Steps
            </label>
            <input
              type="checkbox"
              checked={options?.response?.includeIntermediateSteps || false}
              onChange={(e) => updateOption(['response', 'includeIntermediateSteps'], e.target.checked)}
              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
