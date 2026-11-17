import React, { useState, useEffect } from 'react';
import { X, Play, RefreshCw, Send, CheckCircle2, Instagram, Bot, ExternalLink } from 'lucide-react';
import { Node, Edge } from '@xyflow/react';
import { FlowNodeData } from '../types';
import { api } from '../../../lib/api';

interface WorkflowPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  automationName: string;
  nodes: Node[];
  edges: Edge[];
}

export const WorkflowPreviewModal: React.FC<WorkflowPreviewModalProps> = ({
  isOpen,
  onClose,
  automationName,
  nodes,
  edges,
}) => {
  if (!isOpen) return null;

  const [simulatedLogs, setSimulatedLogs] = useState<
    Array<{ id: string; sender: 'user' | 'bot' | 'system'; text: string; buttons?: any[] }>
  >([]);
  const [isRunning, setIsRunning] = useState(false);
  const [testComment, setTestComment] = useState('Can you send me the link please?');
  const [botFields, setBotFields] = useState<any[]>([]);

  // Fetch bot fields so existing values can be interpolated
  useEffect(() => {
    if (!isOpen) return;
    api
      .get('/instagram/bot-fields')
      .then((res) => {
        const list = res.data?.data || [];
        setBotFields(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        console.warn('Could not load bot fields for simulator:', err);
      });
  }, [isOpen]);

  const runSimulation = () => {
    setIsRunning(true);
    setSimulatedLogs([]);

    // Preload simulated variables with contact defaults and existing bot fields
    const simulatedVariables: Record<string, any> = {
      username: 'dhruvin_1207',
      name: 'Dhruvin Patel',
      first_name: 'Dhruvin',
      last_name: 'Patel',
      'contact.username': 'dhruvin_1207',
      'contact.first_name': 'Dhruvin',
      'contact.last_name': 'Patel',
      'contact.name': 'Dhruvin Patel',
    };

    botFields.forEach((bf) => {
      const val = bf.currentValue !== undefined && bf.currentValue !== null ? bf.currentValue : bf.defaultValue;
      if (val !== undefined && val !== null) {
        simulatedVariables[bf.name] = val;
        simulatedVariables[bf.name.toLowerCase()] = val;
        simulatedVariables[`bot.${bf.name}`] = val;
        simulatedVariables[`bot.${bf.name.toLowerCase()}`] = val;
      }
    });

    // 1. Trigger event
    const triggerNode = nodes.find((n) => n.type === 'triggerNode');
    const triggerType = (triggerNode?.data as FlowNodeData)?.triggerType || 'User comments on post';

    const logs: typeof simulatedLogs = [
      {
        id: '1',
        sender: 'system',
        text: `⚡ Trigger fired: "${triggerType}" with input: "${testComment}"`,
      },
      {
        id: '2',
        sender: 'user',
        text: testComment,
      },
    ];

    setSimulatedLogs(logs);

    // Find connected nodes
    let currentNodeId = triggerNode?.id;
    let delay = 600;

    const visited = new Set<string>();

    const executeNext = () => {
      const nextEdge = edges.find((e) => e.source === currentNodeId);
      if (!nextEdge || visited.has(nextEdge.target)) {
        setTimeout(() => {
          setSimulatedLogs((prev) => [
            ...prev,
            { id: `sys_${Date.now()}`, sender: 'system', text: '✅ Automation completed successfully.' },
          ]);
          setIsRunning(false);
        }, delay);
        return;
      }

      visited.add(nextEdge.target);
      const targetNode = nodes.find((n) => n.id === nextEdge.target);
      if (!targetNode) return;

      currentNodeId = targetNode.id;
      const data = targetNode.data as FlowNodeData;

      setTimeout(() => {
        if (targetNode.type === 'instagramNode') {
          let rawText = data.messageText || '';
          if (!rawText && data.contentBlocks && data.contentBlocks.length > 0) {
            const firstText = data.contentBlocks.find((b: any) => b.type === 'text');
            if (firstText?.text) rawText = firstText.text;
          }
          if (!rawText) rawText = 'Hello! Thanks for your comment.';

          // Interpolate variables
          const replacedText = rawText.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, varName) => {
            const trimmed = varName.trim();
            const lower = trimmed.toLowerCase();

            const key = Object.keys(simulatedVariables).find((k) => k.toLowerCase() === lower);
            if (key && simulatedVariables[key] !== undefined && simulatedVariables[key] !== null) {
              return String(simulatedVariables[key]);
            }

            if (lower.startsWith('contact.')) {
              const sub = lower.substring(8);
              const subKey = Object.keys(simulatedVariables).find((k) => k.toLowerCase() === sub);
              if (subKey && simulatedVariables[subKey] !== undefined) return String(simulatedVariables[subKey]);
            } else if (lower.startsWith('bot.')) {
              const sub = lower.substring(4);
              const subKey = Object.keys(simulatedVariables).find((k) => k.toLowerCase() === sub);
              if (subKey && simulatedVariables[subKey] !== undefined) return String(simulatedVariables[subKey]);
            }

            return match;
          });

          setSimulatedLogs((prev) => [
            ...prev,
            {
              id: `bot_${Date.now()}`,
              sender: 'bot',
              text: replacedText,
              buttons: data.buttons || [],
            },
          ]);
        } else if (targetNode.type === 'actionNode') {
          const actionSummaries: string[] = [];
          (data.actions || []).forEach((a) => {
            if (a.type === 'set_bot_field') {
              const fieldName = a.config?.botFieldName || a.config?.name || 'Bot Field';
              const val = a.config?.value !== undefined && a.config?.value !== '' ? a.config.value : a.value;
              simulatedVariables[fieldName] = val;
              simulatedVariables[fieldName.toLowerCase()] = val;
              simulatedVariables[`bot.${fieldName}`] = val;
              simulatedVariables[`bot.${fieldName.toLowerCase()}`] = val;
              actionSummaries.push(`Set Bot Field: ${fieldName} = ${val}`);
            } else if (a.type === 'set_user_field') {
              const fName = a.config?.fieldName || a.config?.name || 'User Field';
              const val = a.config?.value !== undefined && a.config?.value !== '' ? a.config.value : a.value;
              simulatedVariables[fName] = val;
              simulatedVariables[fName.toLowerCase()] = val;
              simulatedVariables[`contact.${fName}`] = val;
              actionSummaries.push(`Set User Field: ${fName} = ${val}`);
            } else if (a.type === 'add_tag') {
              const tags = Array.isArray(a.config?.tags)
                ? a.config.tags.join(', ')
                : a.config?.tag || a.value || 'tag';
              actionSummaries.push(`Add Tag: ${tags}`);
            } else if (a.type === 'remove_tag') {
              const tags = Array.isArray(a.config?.tags)
                ? a.config.tags.join(', ')
                : a.config?.tag || a.value || 'tag';
              actionSummaries.push(`Remove Tag: ${tags}`);
            } else {
              actionSummaries.push(`${a.type} -> ${a.config?.value || a.value || 'completed'}`);
            }
          });

          setSimulatedLogs((prev) => [
            ...prev,
            {
              id: `act_${Date.now()}`,
              sender: 'system',
              text: `🏷️ Action executed: ${actionSummaries.join(' | ')}`,
            },
          ]);
        } else if (targetNode.type === 'smartDelayNode') {
          setSimulatedLogs((prev) => [
            ...prev,
            {
              id: `delay_${Date.now()}`,
              sender: 'system',
              text: `⏱️ Smart Delay: ${data.delayConfig?.amount || 15} ${data.delayConfig?.unit || 'minutes'} (skipped in test)`,
            },
          ]);
        }
        executeNext();
      }, delay);
    };

    setTimeout(() => {
      executeNext();
    }, delay);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center text-white">
              <Play className="w-3.5 h-3.5 fill-white" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Preview & Test Simulator
              </h3>
              <p className="text-[10px] text-slate-400 truncate max-w-xs">{automationName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input prompt */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 text-xs">
          <input
            type="text"
            value={testComment}
            onChange={(e) => setTestComment(e.target.value)}
            placeholder="Simulate user comment or DM..."
            className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs"
          />
          <button
            onClick={runSimulation}
            disabled={isRunning || !testComment.trim()}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1 shadow-xs disabled:opacity-50"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>Simulate</span>
          </button>
        </div>

        {/* Chat simulation view */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/60 min-h-[300px]">
          {simulatedLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
              <Instagram className="w-8 h-8 mb-2 opacity-30 text-rose-500" />
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Ready to simulate workflow
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click "Simulate" to test how your Instagram audience will experience this flow.
              </p>
            </div>
          ) : (
            simulatedLogs.map((log) => {
              if (log.sender === 'system') {
                return (
                  <div key={log.id} className="text-center my-2">
                    <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {log.text}
                    </span>
                  </div>
                );
              }

              if (log.sender === 'user') {
                return (
                  <div key={log.id} className="flex justify-end">
                    <div className="max-w-[78%] bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 rounded-2xl rounded-br-xs px-3.5 py-2 text-xs">
                      {log.text}
                    </div>
                  </div>
                );
              }

              return (
                <div key={log.id} className="flex justify-start items-start gap-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shrink-0 mt-0.5">
                    <Instagram className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="max-w-[78%] space-y-1.5">
                    <div className="bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl rounded-bl-xs px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 shadow-xs">
                      {log.text}
                    </div>
                    {log.buttons && log.buttons.length > 0 && (
                      <div className="space-y-1 pt-0.5">
                        {log.buttons.map((b: any, i: number) => (
                          <div
                            key={i}
                            className="py-1.5 px-3 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 rounded-xl text-center text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center justify-center gap-1.5"
                          >
                            <span>{b.title}</span>
                            <ExternalLink className="w-3 h-3 text-blue-500/70" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
};

