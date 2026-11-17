import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  MessageCircle,
  Copy,
  Trash2,
  FileText,
  Image as ImageIcon,
  Video,
  CheckCircle2,
  AlertCircle,
  Hash,
  Send,
} from 'lucide-react';
import { FlowNodeData } from '../types';

export const WhatsAppNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const templateId = nodeData.templateId || nodeData.templateName;
  const phone = nodeData.phone || '{{phone}}';
  const bodyParams = nodeData.bodyParams || [];
  const headerParam = nodeData.headerParam;

  const isConfigured = Boolean(templateId);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onOpenNodeConfig) {
      nodeData.onOpenNodeConfig(id);
    }
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDuplicateNode) {
      nodeData.onDuplicateNode(id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (nodeData.onDeleteNode) {
      nodeData.onDeleteNode(id);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`relative w-80 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all select-none group cursor-pointer ${
        selected
          ? 'border-emerald-500 ring-2 ring-emerald-400/30 shadow-lg'
          : 'border-slate-200/90 dark:border-slate-800 hover:border-emerald-400/80'
      }`}
    >
      {/* Floating Action Controls on Top (Duplicate & Delete) */}
      <div
        className={`absolute -top-9 right-2 flex items-center gap-1 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 z-20 transition-opacity ${
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        <button
          type="button"
          onClick={handleDuplicate}
          title="Duplicate this node"
          className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          title="Delete this node"
          className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Target Connection Handle (Input from Previous Step) */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3.5 !h-3.5 !bg-emerald-500 !border-2 !border-white dark:!border-slate-900 !-left-2 shadow-xs"
      />

      {/* Node Header (WhatsApp Green Theme) */}
      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-t-2xl border-b border-emerald-200/70 dark:border-emerald-900/50 bg-[#e7f9ef] dark:bg-emerald-950/40">
        <div className="w-6 h-6 rounded-lg bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <MessageCircle className="w-3.5 h-3.5 fill-white text-emerald-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
              WhatsApp Template
            </p>
            <span className="text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300">
              API POST
            </span>
          </div>
          <p className="text-[10px] text-emerald-800/70 dark:text-emerald-300/70 font-medium leading-none mt-0.5">
            Intency WhatsApp CRM
          </p>
        </div>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2.5">
        {isConfigured ? (
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-xl space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Template
              </span>
              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 truncate max-w-[150px]">
                {templateId}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
              <span className="text-slate-400">Recipient Phone:</span>
              <span className="font-mono font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200/60 dark:border-slate-700/60">
                {phone}
              </span>
            </div>

            {/* Parameter badges */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/50 dark:border-slate-700/50">
              {bodyParams.length > 0 ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[10px] font-medium text-blue-700 dark:text-blue-300 border border-blue-200/40 dark:border-blue-900/40">
                  <Hash className="w-2.5 h-2.5" />
                  {bodyParams.length} Body Param{bodyParams.length > 1 ? 's' : ''}
                </span>
              ) : (
                <span className="text-[10px] text-slate-400">No body params</span>
              )}

              {headerParam && headerParam.type && headerParam.type !== 'none' && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-[10px] font-medium text-purple-700 dark:text-purple-300 border border-purple-200/40 dark:border-purple-900/40">
                  {headerParam.type === 'image' && <ImageIcon className="w-2.5 h-2.5" />}
                  {headerParam.type === 'video' && <Video className="w-2.5 h-2.5" />}
                  {headerParam.type === 'document' && <FileText className="w-2.5 h-2.5" />}
                  Header: {headerParam.type}
                  {headerParam.fileName && ` (${headerParam.fileName})`}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3 bg-amber-50/60 dark:bg-amber-950/30 border border-dashed border-amber-300 dark:border-amber-800/60 rounded-xl text-center space-y-1">
            <AlertCircle className="w-4 h-4 text-amber-500 mx-auto" />
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Template Not Selected
            </p>
            <p className="text-[10px] text-amber-600 dark:text-amber-400">
              Click to select a template and configure parameters
            </p>
          </div>
        )}

        {/* Footer info */}
        <div className="flex items-center justify-between pt-1 text-[10px] text-slate-400">
          <div className="flex items-center gap-1">
            {isConfigured ? (
              <>
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">Ready</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span>Requires Setup</span>
              </>
            )}
          </div>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            Next Step &rarr;
          </span>
        </div>
      </div>

      {/* Source Connection Handle (Output to Next Step) */}
      <Handle
        type="source"
        position={Position.Right}
        id="output"
        className="!w-3.5 !h-3.5 !bg-emerald-500 !border-2 !border-white dark:!border-slate-900 !-right-2 shadow-xs"
      />
    </div>
  );
};

