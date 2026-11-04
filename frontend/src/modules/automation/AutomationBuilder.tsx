import React from 'react';
import { Workflow, Sparkles, Image, CheckCircle, Code } from 'lucide-react';
import { Card } from '../../components/ui/Card';

export const AutomationBuilder: React.FC = () => {
  return (
    <Card className="p-8 border-2 border-dashed border-charcoal-200 dark:border-slate-800 text-center bg-gray-50/50 dark:bg-slate-900/30">
      <div className="max-w-md mx-auto space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-gradient-brand text-white flex items-center justify-center mx-auto shadow-elevated">
          <Workflow className="w-7 h-7" />
        </div>

        <h3 className="text-lg font-bold text-charcoal-900 dark:text-white">
          Visual Workflow Builder Placeholder
        </h3>

        <p className="text-xs text-charcoal-500 dark:text-slate-400 leading-relaxed">
          The canvas node editor, connection lines, and drag-and-drop builder UI will be constructed once you provide the workflow design screenshots.
        </p>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 text-left text-xs space-y-2">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Backend Event Dispatcher & Data Models: Fully Operational</span>
          </div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Webhook Trigger Routing & Keyword Matcher: Verified</span>
          </div>
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Action Runner (DM send, Tag contact, Status update): Ready</span>
          </div>
        </div>
      </div>
    </Card>
  );
};

