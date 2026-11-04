import React, { useState } from 'react';
import {
  Search,
  X,
  Plus,
  Zap,
  Flame,
  MessageCircle,
  MessageSquare,
  Video,
  Radio,
  ExternalLink,
  Users,
  Target,
} from 'lucide-react';
import { AUTOMATION_TEMPLATES } from './templates/automationTemplates';
import { AutomationTemplate, AutomationGoal, AutomationTriggerFilter } from './types';

interface AutomationTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTemplate: (template: AutomationTemplate) => void;
  onStartFromScratch: () => void;
}

export const AutomationTemplatesModal: React.FC<AutomationTemplatesModalProps> = ({
  isOpen,
  onClose,
  onSelectTemplate,
  onStartFromScratch,
}) => {
  if (!isOpen) return null;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGoal, setSelectedGoal] = useState<AutomationGoal>('all');
  const [selectedTrigger, setSelectedTrigger] = useState<AutomationTriggerFilter>('all');

  // Filter templates
  const filteredTemplates = AUTOMATION_TEMPLATES.filter((tpl) => {
    // Search match
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const match =
        tpl.title.toLowerCase().includes(term) || tpl.description.toLowerCase().includes(term);
      if (!match) return false;
    }

    // Goal filter
    if (selectedGoal !== 'all' && tpl.goal !== selectedGoal) {
      return false;
    }

    // Trigger filter
    if (selectedTrigger !== 'all' && tpl.triggerCategory !== selectedTrigger) {
      return false;
    }

    return true;
  });

  const recommendedTemplates = filteredTemplates.filter((t) => t.isPopular || t.goal === 'traffic');
  const discoverTemplates = filteredTemplates.filter((t) => !recommendedTemplates.includes(t));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl h-[85vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="p-4 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Templates
          </h2>

          <div className="flex items-center gap-3">
            <button
              onClick={onStartFromScratch}
              className="py-1.5 px-3.5 border border-slate-300 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-blue-600 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Start From Scratch</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Instagram templates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Main Body: Left Sidebar Filters + Right Templates Grid */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Categories Sidebar */}
          <div className="w-56 p-4 border-r border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto space-y-5 shrink-0 text-xs select-none">
            {/* All */}
            <button
              onClick={() => {
                setSelectedGoal('all');
                setSelectedTrigger('all');
              }}
              className={`w-full text-left py-1.5 px-3 rounded-lg font-semibold transition-colors ${
                selectedGoal === 'all' && selectedTrigger === 'all'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              All templates
            </button>

            {/* By Goal */}
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                By goal
              </p>
              {[
                { id: 'followers', label: 'Grow your followers' },
                { id: 'engage', label: 'Engage your audience' },
                { id: 'traffic', label: 'Drive traffic' },
              ].map((g) => (
                <button
                  key={g.id}
                  onClick={() => {
                    setSelectedGoal(g.id as AutomationGoal);
                    setSelectedTrigger('all');
                  }}
                  className={`w-full text-left py-1.5 px-3 rounded-lg transition-colors ${
                    selectedGoal === g.id
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* By Trigger */}
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-1.5">
                By trigger
              </p>
              {[
                { id: 'comment', label: 'Post or Reel comment' },
                { id: 'dm', label: 'DM' },
                { id: 'story', label: 'Story reply' },
                { id: 'live', label: 'Live comment' },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    setSelectedTrigger(t.id as AutomationTriggerFilter);
                    setSelectedGoal('all');
                  }}
                  className={`w-full text-left py-1.5 px-3 rounded-lg transition-colors ${
                    selectedTrigger === t.id
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Content Area: Cards Grid */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6 bg-slate-50/50 dark:bg-slate-950">
            {filteredTemplates.length === 0 ? (
              <div className="text-center py-16 text-slate-400">
                <p className="text-sm font-semibold">No templates found</p>
                <p className="text-xs mt-1">Try clearing your search or filter criteria.</p>
              </div>
            ) : (
              <>
                {/* Recommended Section */}
                {recommendedTemplates.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-3">
                      Recommended
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {recommendedTemplates.map((template) => (
                        <TemplateCard
                          key={template.id}
                          template={template}
                          onClick={() => onSelectTemplate(template)}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Discover More Templates Section */}
                {discoverTemplates.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-3">
                      Discover more Templates
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {discoverTemplates.map((template) => (
                        <TemplateCard
                          key={template.id}
                          template={template}
                          onClick={() => onSelectTemplate(template)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Reusable Template Card Component
const TemplateCard: React.FC<{ template: AutomationTemplate; onClick: () => void }> = ({
  template,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-subtle hover:shadow-md hover:border-blue-400 dark:hover:border-blue-600 transition-all cursor-pointer flex flex-col justify-between group"
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug group-hover:text-blue-600 transition-colors">
            {template.title}
          </h4>
          {template.isPopular && (
            <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-orange-500 text-white shadow-xs shrink-0">
              POPULAR
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
          {template.description}
        </p>
      </div>

      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
        <span className="flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
          <Zap className="w-3 h-3 text-amber-500" />
          <span>Quick Automation</span>
        </span>
        <ExternalLink className="w-3 h-3 text-slate-300 group-hover:text-blue-500 transition-colors" />
      </div>
    </div>
  );
};

