import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Share2, Instagram, MessageCircle, MessageSquare } from 'lucide-react';
import { FlowNodeData } from '../types';

export const ChannelNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as FlowNodeData;
  const channel = nodeData.channel || 'instagram';

  const getChannelInfo = () => {
    switch (channel) {
      case 'whatsapp':
        return {
          title: 'WhatsApp',
          icon: <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />,
          color: 'text-emerald-600',
        };
      case 'messenger':
        return {
          title: 'Facebook Messenger',
          icon: <MessageSquare className="w-3.5 h-3.5 text-blue-500" />,
          color: 'text-blue-600',
        };
      default:
        return {
          title: 'Instagram DM',
          icon: <Instagram className="w-3.5 h-3.5 text-rose-500" />,
          color: 'text-rose-600',
        };
    }
  };

  const info = getChannelInfo();

  return (
    <div
      className={`w-64 rounded-xl bg-white dark:bg-slate-900 shadow-md border transition-all ${
        selected
          ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white dark:!border-slate-900"
      />

      <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 rounded-t-xl">
        <div className="w-5 h-5 rounded-md bg-blue-500 flex items-center justify-center text-white shrink-0 shadow-xs">
          <Share2 className="w-3 h-3 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-none">
            Channel Switch
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
            Route message
          </p>
        </div>
      </div>

      <div className="p-3.5">
        <div className="flex items-center gap-2.5 p-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 rounded-lg">
          {info.icon}
          <span className={`text-xs font-semibold ${info.color}`}>{info.title}</span>
        </div>
      </div>

      <div className="relative flex justify-end px-3 pb-2 text-[10px] font-semibold text-slate-400 items-center gap-1">
        <span>Next Step</span>
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white dark:!border-slate-900"
        />
      </div>
    </div>
  );
};

