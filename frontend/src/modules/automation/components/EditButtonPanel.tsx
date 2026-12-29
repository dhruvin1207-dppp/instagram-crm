import React, { useState, useEffect } from 'react';
import {
  X,
  Trash2,
  Instagram,
  Sparkles,
  Globe,
  Zap,
  Filter,
  Shuffle,
  Clock,
  ExternalLink,
  Code2,
} from 'lucide-react';
import { MessageButton, ButtonActionType } from '../types';

interface EditButtonPanelProps {
  button: MessageButton;
  onSave: (updatedButton: MessageButton) => void;
  onDelete: (buttonId: string) => void;
  onClose: () => void;
}

interface ActionOption {
  type: ButtonActionType;
  title: string;
  icon: React.ReactNode;
}

export const EditButtonPanel: React.FC<EditButtonPanelProps> = ({
  button,
  onSave,
  onDelete,
  onClose,
}) => {
  const [title, setTitle] = useState(button.title ?? '');
  const [actionType, setActionType] = useState<ButtonActionType>(
    button.actionType || 'instagram'
  );
  const [url, setUrl] = useState(button.actionConfig?.url || 'https://');

  // Re-sync local state only when switching to a different button (button.id changes),
  // so typing or clearing the input does not snap back to a default title on each keystroke.
  useEffect(() => {
    setTitle(button.title ?? '');
    setActionType(button.actionType || 'instagram');
    setUrl(button.actionConfig?.url || 'https://');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [button.id]);

  const handleTitleChange = (newTitle: string) => {
    // Limit to 20 characters (Instagram button title limit)
    const truncated = newTitle.slice(0, 20);
    setTitle(truncated);
    onSave({
      ...button,
      title: truncated,
      actionType,
      actionConfig: {
        ...(button.actionConfig || {}),
        url,
      },
    });
  };

  const handleSelectAction = (newAction: ButtonActionType) => {
    setActionType(newAction);
    onSave({
      ...button,
      title,
      actionType: newAction,
      actionConfig: {
        ...(button.actionConfig || {}),
        url: newAction === 'open_website' ? (url || 'https://') : url,
      },
    });
  };

  const handleUrlChange = (newUrl: string) => {
    setUrl(newUrl);
    onSave({
      ...button,
      title,
      actionType: 'open_website',
      actionConfig: {
        ...(button.actionConfig || {}),
        url: newUrl,
      },
    });
  };

  const actionOptions: ActionOption[] = [
    {
      type: 'instagram',
      title: 'Instagram',
      icon: (
        <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shrink-0 shadow-2xs">
          <Instagram className="w-3.5 h-3.5 text-white" />
        </div>
      ),
    },
    {
      type: 'ai_step',
      title: 'AI Step',
      icon: (
        <div className="w-6 h-6 rounded-md bg-purple-50 dark:bg-purple-950/50 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0 border border-purple-100 dark:border-purple-800">
          <Sparkles className="w-3.5 h-3.5" />
        </div>
      ),
    },
    {
      type: 'open_website',
      title: 'Open website',
      icon: (
        <div className="w-6 h-6 rounded-md bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 border border-blue-100 dark:border-blue-800">
          <Globe className="w-3.5 h-3.5" />
        </div>
      ),
    },
    {
      type: 'action',
      title: 'Perform Actions',
      icon: (
        <div className="w-6 h-6 rounded-md bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0 border border-amber-100 dark:border-amber-800">
          <Zap className="w-3.5 h-3.5" />
        </div>
      ),
    },
    {
      type: 'condition',
      title: 'Condition',
      icon: (
        <div className="w-6 h-6 rounded-md bg-cyan-50 dark:bg-cyan-950/50 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0 border border-cyan-100 dark:border-cyan-800">
          <Filter className="w-3.5 h-3.5" />
        </div>
      ),
    },
    {
      type: 'randomizer',
      title: 'Randomizer',
      icon: (
        <div className="w-6 h-6 rounded-md bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 border border-indigo-100 dark:border-indigo-800">
          <Shuffle className="w-3.5 h-3.5" />
        </div>
      ),
    },
    {
      type: 'smart_delay',
      title: 'Smart Delay',
      icon: (
        <div className="w-6 h-6 rounded-md bg-orange-50 dark:bg-orange-950/50 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0 border border-orange-100 dark:border-orange-800">
          <Clock className="w-3.5 h-3.5" />
        </div>
      ),
    },
  ];

  return (
    <aside className="w-[320px] shrink-0 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-xl flex flex-col z-40 animate-in slide-in-from-left-2 duration-150">
      {/* Panel Header */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
        <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
          Edit Button
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Section 1: Set up this button */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Set up this button
          </h3>

          <div>
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1.5">
              Button title
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                value={title}
                maxLength={20}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Button title"
                className="w-full text-xs font-medium pl-3 pr-14 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all shadow-2xs"
              />
              <div className="absolute right-2.5 flex items-center gap-1.5 text-slate-400 pointer-events-none select-none">
                <Code2 className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-mono text-slate-400">
                  {title.length}/20
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: When this button is pressed */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
            When this button is pressed
          </h3>

          <div className="space-y-1.5">
            {actionOptions.map((opt) => {
              const isSelected = actionType === opt.type;
              return (
                <div key={opt.type}>
                  <div
                    onClick={() => handleSelectAction(opt.type)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30 ring-1 ring-blue-500/20'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {opt.icon}
                      <span
                        className={`text-xs font-semibold truncate ${
                          isSelected
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.title}
                      </span>
                    </div>

                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                    )}
                  </div>

                  {/* If Open website is selected, display URL input field */}
                  {isSelected && opt.type === 'open_website' && (
                    <div className="mt-2 pl-2 pr-1 pb-1 space-y-1 animate-in fade-in duration-150">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        Website URL
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="url"
                          value={url}
                          onChange={(e) => handleUrlChange(e.target.value)}
                          placeholder="https://example.com"
                          className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                        />
                        {url && (
                          <a
                            href={url.startsWith('http') ? url : `https://${url}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-slate-400 hover:text-blue-500 rounded-md shrink-0"
                            title="Open URL"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Panel Footer */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => onDelete(button.id)}
          className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:text-rose-600 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Delete button</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 bg-[#0084FF] hover:bg-[#0073E6] text-white text-xs font-bold rounded-lg shadow-2xs transition-colors"
        >
          Done
        </button>
      </div>
    </aside>
  );
};

