import React, { useState, useRef, useEffect } from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  Instagram,
  Plus,
  ExternalLink,
  Image as ImageIcon,
  FileText,
  Clock,
  FormInput,
  Volume2,
  Video,
  CreditCard,
  Layers,
  CloudUpload,
  AlignLeft,
  MessageSquare,
  Zap,
  Play,
  Copy,
  Trash2,
} from 'lucide-react';
import { FlowNodeData, ContentBlock, ContentBlockType } from '../types';
import { ContentBlockMenu } from '../components/ContentBlockMenu';
import { normalizeMediaUrl } from '../../../lib/utils';

export const InstagramNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;
  const [menuOpen, setMenuOpen] = useState(false);
  const plusBtnRef = useRef<HTMLButtonElement>(null);
  const nodeRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        nodeRef.current &&
        !nodeRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Content blocks list or fallback to default legacy text
  const blocks: ContentBlock[] = React.useMemo(() => {
    if (nodeData.contentBlocks && nodeData.contentBlocks.length > 0) {
      return nodeData.contentBlocks;
    }
    // Fallback: If legacy messageText is present or initial empty state
    return [
      {
        id: `block_default_${id}`,
        type: 'text',
        position: 0,
        config: {},
        text: nodeData.messageText || '',
        buttons: nodeData.buttons || [],
      },
    ];
  }, [nodeData.contentBlocks, nodeData.messageText, nodeData.buttons, id]);

  const handlePlusClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMenuOpen((prev) => !prev);
  };

  const handleSelectBlock = (type: ContentBlockType) => {
    setMenuOpen(false);
    if (typeof nodeData.onAddContentBlock === 'function') {
      nodeData.onAddContentBlock(id, type);
    }
  };

  const handleNodeClick = () => {
    if (typeof nodeData.onOpenNodeConfig === 'function') {
      nodeData.onOpenNodeConfig(id);
    }
  };

  const handleDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof nodeData.onDuplicateNode === 'function') {
      nodeData.onDuplicateNode(id);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof nodeData.onDeleteNode === 'function') {
      nodeData.onDeleteNode(id);
    }
  };

  const renderBlockPreview = (block: ContentBlock, index: number) => {
    switch (block.type) {
      case 'text': {
        const textVal = block.text || nodeData.messageText;
        const buttons = block.buttons || (index === 0 ? nodeData.buttons : []) || [];
        const hasReply = Boolean(block.hasReply || block.config?.hasReply);
        const replyType = block.config?.replyType || 'Text';

        return (
          <div
            key={block.id || `text_${index}`}
            className="space-y-2"
          >
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (typeof nodeData.onOpenNodeConfig === 'function') {
                  nodeData.onOpenNodeConfig(id);
                }
              }}
              className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 hover:border-slate-400 transition-colors cursor-pointer"
            >
              <p className={`text-xs leading-relaxed ${textVal ? 'text-slate-800 dark:text-slate-100 font-medium' : 'text-slate-400 font-medium'}`}>
                {textVal || 'Add a text'}
              </p>
            </div>

            {/* Waiting for reply status card matching ManyChat */}
            {hasReply && (
              <>
                {replyType === 'Multiple Choice' && block.config?.options && block.config.options.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {block.config.options.map((opt) => (
                      <span
                        key={opt.id}
                        className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold text-blue-600 dark:text-blue-400"
                      >
                        {opt.label}
                      </span>
                    ))}
                  </div>
                )}
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (typeof nodeData.onOpenNodeConfig === 'function') {
                      nodeData.onOpenNodeConfig(id);
                    }
                  }}
                  className="rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 p-2.5 flex items-center gap-2 text-purple-700 dark:text-purple-300 cursor-pointer hover:bg-purple-100/60 transition-colors"
                >
                  <MessageSquare className="w-4 h-4 shrink-0 text-purple-600 dark:text-purple-400" />
                  <span className="text-xs font-semibold">
                    Waiting for {replyType} from contact...
                  </span>
                </div>
              </>
            )}

            {buttons.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {buttons.map((btn, idx) => (
                  <div
                    key={btn.id || idx}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (typeof nodeData.onEditButton === 'function') {
                        nodeData.onEditButton(id, btn.id);
                      } else if (typeof nodeData.onOpenNodeConfig === 'function') {
                        nodeData.onOpenNodeConfig(id);
                      }
                    }}
                    className="relative group w-full py-2 px-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-between shadow-2xs transition-all cursor-pointer"
                  >
                    <span className="truncate">{btn.title || 'Untitled button'}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 dark:border-slate-600 group-hover:border-blue-500 flex items-center justify-center shrink-0" />
                      <Handle
                        type="source"
                        position={Position.Right}
                        id={`btn_${btn.id}`}
                        className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-6px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {block.quickReplies && block.quickReplies.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {block.quickReplies.map((qr) => (
                  <span
                    key={qr.id}
                    className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold text-blue-600 dark:text-blue-400"
                  >
                    {qr.title}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'image': {
        const cards =
          block.cards && block.cards.length > 0
            ? block.cards
            : block.config?.cards && block.config.cards.length > 0
            ? block.config.cards
            : [
                {
                  id: 'card_1',
                  imageUrl: block.mediaUrl || '',
                  title: '',
                  subtitle: '',
                  buttons: block.buttons || [],
                },
              ];
        const activeCardIndex =
          typeof block.config?.activeCardIndex === 'number' &&
          block.config.activeCardIndex >= 0 &&
          block.config.activeCardIndex < cards.length
            ? block.config.activeCardIndex
            : 0;
        const currentCard = cards[activeCardIndex] || cards[0];
        const cardImageUrl = currentCard.imageUrl || block.mediaUrl;
        const cardTitle = currentCard.title;
        const cardSubtitle = currentCard.subtitle;
        const cardButtons =
          currentCard.buttons && currentCard.buttons.length > 0
            ? currentCard.buttons
            : block.buttons || [];

        return (
          <div
            key={block.id || `img_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-600 transition-all space-y-2 pb-2"
          >
            {/* Image display or Add an image placeholder */}
            {cardImageUrl ? (
              <div className="w-full h-36 bg-slate-100 dark:bg-slate-700 relative overflow-hidden">
                <img
                  src={normalizeMediaUrl(cardImageUrl)}
                  alt={cardTitle || 'Image preview'}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="w-full h-32 border-b border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col items-center justify-center p-3 text-slate-400">
                <div className="w-9 h-9 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center mb-1.5 text-slate-400">
                  <ImageIcon className="w-5 h-5 stroke-[1.5]" />
                </div>
                <span className="text-xs font-semibold">Add an image</span>
              </div>
            )}

            {/* Title & Subtitle */}
            <div className="px-3 pt-1">
              <p
                className={`text-xs ${
                  cardTitle
                    ? 'font-bold text-slate-800 dark:text-slate-100 leading-snug'
                    : 'font-medium text-slate-400'
                }`}
              >
                {cardTitle || 'Add a title'}
              </p>
              <p
                className={`text-[11px] mt-0.5 ${
                  cardSubtitle
                    ? 'text-slate-600 dark:text-slate-300 leading-snug'
                    : 'text-slate-400'
                }`}
              >
                {cardSubtitle || 'Add a subtitle'}
              </p>
            </div>

            {/* Buttons with handles */}
            {cardButtons.length > 0 && (
              <div className="px-3 space-y-1.5 pt-1">
                {cardButtons.map((btn, bIdx) => (
                  <div
                    key={btn.id || bIdx}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (typeof nodeData.onEditButton === 'function') {
                        nodeData.onEditButton(id, btn.id);
                      } else if (typeof nodeData.onOpenNodeConfig === 'function') {
                        nodeData.onOpenNodeConfig(id);
                      }
                    }}
                    className="relative group w-full py-2 px-3 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-between shadow-2xs transition-all cursor-pointer"
                  >
                    <span className="truncate">{btn.title || 'Untitled button'}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-300 dark:border-slate-600 group-hover:border-blue-500 flex items-center justify-center shrink-0" />
                      <Handle
                        type="source"
                        position={Position.Right}
                        id={`btn_${btn.id}`}
                        className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-6px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Multiple Cards Indicator */}
            {cards.length > 1 && (
              <div className="flex items-center justify-center gap-1 pt-1 pb-0.5">
                {cards.map((c, cIdx) => (
                  <span
                    key={c.id || cIdx}
                    className={`h-1.5 rounded-full transition-all ${
                      cIdx === activeCardIndex
                        ? 'w-4 bg-[#0084FF]'
                        : 'w-1.5 bg-slate-300 dark:bg-slate-600'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'pdf': {
        const hasFile = Boolean(block.mediaUrl || block.fileName);
        return (
          <div
            key={block.id || `pdf_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:border-slate-400 transition-colors"
          >
            {hasFile ? (
              <div className="flex items-center gap-2.5 w-full text-left">
                <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {block.fileName || 'PDF Document'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {block.fileSize || 'PDF file'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-2">
                <div className="text-slate-400 dark:text-slate-500 mb-1">
                  <FileText className="w-5 h-5 stroke-[1.5]" />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">PDF</span>
              </div>
            )}
          </div>
        );
      }

      case 'delay': {
        const sec = block.delaySeconds || block.config?.delaySeconds || 3;
        return (
          <div
            key={block.id || `delay_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-2xl bg-[#f4effc] dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60 py-2.5 px-4 flex items-center justify-center gap-2 text-purple-700 dark:text-purple-300 cursor-pointer hover:bg-purple-100/70 transition-colors shadow-2xs"
          >
            <Clock className="w-4 h-4 stroke-[2.2] text-purple-600 dark:text-purple-400" />
            <span className="text-xs font-bold">
              Waiting {sec} sec...
            </span>
          </div>
        );
      }

      case 'data_collection': {
        const questionText = block.text || block.config?.question || 'enter your name';
        const replyType = block.config?.replyType || 'Text';
        const options = block.config?.options || [];
        return (
          <div key={block.id || `dc_${index}`} className="space-y-2">
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (typeof nodeData.onOpenNodeConfig === 'function') {
                  nodeData.onOpenNodeConfig(id);
                }
              }}
              className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-3 hover:border-slate-400 transition-colors cursor-pointer"
            >
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-100 font-medium">
                {questionText}
              </p>
            </div>

            {replyType === 'Multiple Choice' && options.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {options.map((opt) => (
                  <span
                    key={opt.id}
                    className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[10px] font-semibold text-blue-600 dark:text-blue-400"
                  >
                    {opt.label}
                  </span>
                ))}
              </div>
            )}

            <div
              onClick={(e) => {
                e.stopPropagation();
                if (typeof nodeData.onOpenNodeConfig === 'function') {
                  nodeData.onOpenNodeConfig(id);
                }
              }}
              className="rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 p-2.5 flex items-center gap-2 text-purple-700 dark:text-purple-300 cursor-pointer hover:bg-purple-100/60 transition-colors"
            >
              <MessageSquare className="w-4 h-4 shrink-0 text-purple-600 dark:text-purple-400" />
              <span className="text-xs font-semibold">
                Waiting for {replyType} from contact...
              </span>
            </div>
          </div>
        );
      }

      case 'audio': {
        const hasAudio = Boolean(block.mediaUrl);
        return (
          <div
            key={block.id || `audio_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:border-slate-400 transition-colors"
          >
            {hasAudio ? (
              <div className="flex items-center gap-2.5 w-full text-left">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Volume2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {block.fileName || 'Audio snippet'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {block.fileSize || 'Voice note'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-2">
                <div className="text-slate-400 dark:text-slate-500 mb-1">
                  <Volume2 className="w-5 h-5 stroke-[1.5]" />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Audio</span>
              </div>
            )}
          </div>
        );
      }

      case 'video': {
        const hasVideo = Boolean(block.mediaUrl);
        return (
          <div
            key={block.id || `video_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 overflow-hidden cursor-pointer hover:border-slate-400 transition-colors"
          >
            {hasVideo ? (
              <div>
                <div className="w-full h-24 bg-black relative flex items-center justify-center">
                  {block.thumbnailUrl ? (
                    <img
                      src={block.thumbnailUrl}
                      alt="video thumbnail"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Video className="w-6 h-6 text-white/70" />
                  )}
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <div className="w-7 h-7 rounded-full bg-white/80 flex items-center justify-center text-slate-900 shadow">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
                <div className="p-2.5 text-left">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {block.fileName || 'Video'}
                  </p>
                  <p className="text-[10px] text-slate-400">{block.fileSize || 'Video clip'}</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-5">
                <div className="text-slate-400 dark:text-slate-500 mb-1">
                  <Video className="w-5 h-5 stroke-[1.5]" />
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video</span>
              </div>
            )}
          </div>
        );
      }

      case 'card':
        return (
          <div
            key={block.id || `card_${index}`}
            className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-2.5 flex items-center gap-2 text-slate-600 dark:text-slate-300"
          >
            <CreditCard className="w-4 h-4 text-cyan-500" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Card</span>
          </div>
        );

      case 'gallery':
        return (
          <div
            key={block.id || `gallery_${index}`}
            className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 p-2.5 flex items-center justify-between text-slate-600 dark:text-slate-300"
          >
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-pink-500" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Gallery</span>
            </div>
            <span className="bg-[#0084FF] text-white text-[9px] font-bold px-1.5 py-0.2 rounded">
              UPGRADE
            </span>
          </div>
        );

      case 'dynamic': {
        const dyn = block.dynamicRequest || block.config?.dynamicRequest || {};
        const hasUrl = Boolean(dyn.url && dyn.url.trim());
        return (
          <div
            key={block.id || `dynamic_${index}`}
            onClick={(e) => {
              e.stopPropagation();
              if (typeof nodeData.onOpenNodeConfig === 'function') {
                nodeData.onOpenNodeConfig(id);
              }
            }}
            className="rounded-xl border border-dashed border-purple-300 dark:border-purple-700/60 bg-purple-50/40 dark:bg-purple-950/20 p-3.5 flex flex-col items-center justify-center text-center cursor-pointer hover:border-purple-400 dark:hover:border-purple-600 transition-all space-y-1.5"
          >
            <div className="w-8 h-8 rounded-lg bg-purple-100 dark:bg-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
              <CloudUpload className="w-4 h-4 stroke-[2]" />
            </div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {hasUrl ? `${dyn.method || 'POST'} ${dyn.url}` : 'Add a Request For Dynamic Content'}
            </p>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div
      ref={nodeRef}
      onClick={handleNodeClick}
      className={`relative w-72 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all cursor-pointer select-none group ${
        selected
          ? 'border-[#00D084] ring-2 ring-emerald-500/20 shadow-lg'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      {/* Floating Action Controls on Top (Duplicate & Delete) */}
      <div
        className={`absolute -top-9 right-2 flex items-center gap-1 bg-white dark:bg-slate-800 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 z-20 transition-opacity ${
          selected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto'
        }`}
      >
        {typeof nodeData.onDuplicateNode === 'function' && (
          <button
            type="button"
            onClick={handleDuplicate}
            title="Duplicate Node"
            className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        )}
        {typeof nodeData.onDeleteNode === 'function' && (
          <button
            type="button"
            onClick={handleDelete}
            title="Delete Node"
            className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Target input handle on left */}
      <Handle
        type="target"
        position={Position.Left}
        id="input"
        className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125"
      />

      {/* Header matching ManyChat Screenshot 1 */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 rounded-t-2xl">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 flex items-center justify-center text-white shrink-0 shadow-2xs">
            <Instagram className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-medium text-slate-400 dark:text-slate-500 leading-none">
              Instagram
            </p>
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5 leading-snug truncate">
              {nodeData.subtitle || nodeData.title || 'Send Message #1'}
            </p>
          </div>
        </div>

        {/* Actions on the right side of header: Delete & Add content block */}
        <div className="flex items-center gap-1 shrink-0">
          {typeof nodeData.onDeleteNode === 'function' && (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete node"
              className="w-6 h-6 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* The Blue (+) Button on the right side of the node */}
          <button
            ref={plusBtnRef}
            type="button"
            onClick={handlePlusClick}
            title="Add content block"
            className="w-6 h-6 rounded-full bg-[#0084FF] hover:bg-[#0073E6] active:bg-[#0066CC] text-white flex items-center justify-center shadow-xs transition-transform hover:scale-110 active:scale-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Content Blocks List Body */}
      <div className="p-3.5 space-y-2">
        {blocks.map((block, idx) => renderBlockPreview(block, idx))}
      </div>

      {/* Output Handles */}
      {blocks.some((b) => b.type === 'data_collection' || b.hasReply || b.config?.hasReply) ? (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-100 dark:border-slate-800/60 mt-1">
          {/* Action on reply - Orange handle */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400 pr-1">
            <Zap className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            <span>Action on reply</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output_reply"
              className="!w-3.5 !h-3.5 !bg-amber-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>

          {/* If contact has not responded - Red handle */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pr-1">
            <span>If contact has not responded</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output_timeout"
              className="!w-3.5 !h-3.5 !bg-rose-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>

          {/* Next Step - Blue handle */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pr-1">
            <span>Next Step</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output"
              className="!w-3.5 !h-3.5 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>

          {/* Skip - Purple handle */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-purple-600 dark:text-purple-400 pr-1">
            <span>Skip</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output_skip"
              className="!w-3.5 !h-3.5 !bg-[#8B5CF6] !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>
        </div>
      ) : blocks.some((b) => b.type === 'dynamic' || b.type === 'dynamic_request') ? (
        <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-slate-100 dark:border-slate-800/60 mt-1">
          {/* Fallback Step - Red handle matching ManyChat Screenshot 1 */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-rose-500 dark:text-rose-400 pr-1">
            <span>Fallback Step</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output_fallback"
              className="!w-3.5 !h-3.5 !bg-rose-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>

          {/* Next Step - Blue handle */}
          <div className="relative flex justify-end items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pr-1">
            <span>Next Step</span>
            <Handle
              type="source"
              position={Position.Right}
              id="output"
              className="!w-3.5 !h-3.5 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125 !right-[-8px]"
            />
          </div>
        </div>
      ) : (
        /* Standard single output handle */
        <div className="relative flex justify-end px-3 pb-2.5 text-[10px] font-semibold text-slate-400 items-center gap-1.5">
          <span>Next Step</span>
          <Handle
            type="source"
            position={Position.Right}
            id="output"
            className="!w-3.5 !h-3.5 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125"
          />
        </div>
      )}

      {/* Floating Content Block Selection Menu anchored near the clicked (+) button */}
      {menuOpen && (
        <div
          className="absolute left-full top-0 ml-3 z-50 animate-in fade-in slide-in-from-left-2 duration-150"
          onClick={(e) => e.stopPropagation()}
        >
          <ContentBlockMenu
            isOpen={true}
            onSelectBlock={handleSelectBlock}
            onClose={() => setMenuOpen(false)}
            mode="embedded"
          />
        </div>
      )}
    </div>
  );
};
