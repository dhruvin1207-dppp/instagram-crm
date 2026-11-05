import React from 'react';
import { NodeProps } from '@xyflow/react';
import { MessageSquareText } from 'lucide-react';
import { FlowNodeData } from '../types';

export const CommentNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as FlowNodeData;
  const commentText = nodeData.commentText || 'Add internal note or documentation here...';

  return (
    <div
      className={`w-60 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3 shadow-sm transition-all ${
        selected ? 'ring-2 ring-amber-400 shadow-md' : 'hover:border-amber-300'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-800 dark:text-amber-400 mb-1.5">
        <MessageSquareText className="w-3.5 h-3.5" />
        <span>NOTE / COMMENT</span>
      </div>
      <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed italic whitespace-pre-wrap">
        {commentText}
      </p>
    </div>
  );
};

