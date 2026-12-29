import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  Info,
  Plus,
  Trash2,
  ExternalLink,
  AlignLeft,
  Image as ImageIcon,
  FileText,
  Clock,
  FormInput,
  Volume2,
  Video,
  CreditCard,
  Layers,
  CloudUpload,
  X,
  MessageSquare,
} from 'lucide-react';
import { FlowNodeData, ContentBlock, ContentBlockType, MessageButton, DataCollectionReplyType, ImageCardItem } from '../types';
import { ContentBlockMenu } from './ContentBlockMenu';
import { EditButtonPanel } from './EditButtonPanel';
import { EditDataCollectionPanel } from './EditDataCollectionPanel';
import { InstagramImageCardConfig } from './InstagramImageCardConfig';
import { EditDynamicRequestModal } from './EditDynamicRequestModal';
import { InstagramPdfConfig } from './InstagramPdfConfig';
import { InstagramDelayConfig } from './InstagramDelayConfig';
import { InstagramAudioConfig } from './InstagramAudioConfig';
import { InstagramVideoConfig } from './InstagramVideoConfig';

interface InstagramSendMessageConfigProps {
  nodeId: string;
  nodeData: FlowNodeData;
  onUpdate: (updatedData: Partial<FlowNodeData>) => void;
  onClose: () => void;
  onDelete?: () => void;
  initialEditingButtonId?: string | null;
  onEditingButtonChange?: (buttonId: string | null) => void;
}

export const InstagramSendMessageConfig: React.FC<InstagramSendMessageConfigProps> = ({
  nodeId,
  nodeData,
  onUpdate,
  onClose,
  onDelete,
  initialEditingButtonId,
  onEditingButtonChange,
}) => {
  // Title state (e.g. "Send Message #1")
  const [title, setTitle] = useState(
    nodeData.subtitle || nodeData.title || 'Send Message #1'
  );
  const [isEditingTitle, setIsEditingTitle] = useState(false);

  // Active button being edited in EditButtonPanel
  const [activeEditingButtonId, setActiveEditingButtonIdState] = useState<string | null>(
    initialEditingButtonId || null
  );

  const setActiveEditingButtonId = (btnId: string | null) => {
    setActiveEditingButtonIdState(btnId);
    onEditingButtonChange?.(btnId);
  };

  // Active Data Collection block being edited in EditDataCollectionPanel
  const [activeEditingDataCollectionBlockId, setActiveEditingDataCollectionBlockId] = useState<string | null>(null);

  // Active Dynamic Request block being edited in EditDynamicRequestModal
  const [activeEditingDynamicBlockId, setActiveEditingDynamicBlockId] = useState<string | null>(null);

  // Content blocks state
  const [contentBlocks, setContentBlocks] = useState<ContentBlock[]>(() => {
    if (nodeData.contentBlocks && nodeData.contentBlocks.length > 0) {
      return nodeData.contentBlocks;
    }
    // Default initial text block
    return [
      {
        id: `block_text_${Date.now()}`,
        type: 'text',
        position: 0,
        config: {},
        text: nodeData.messageText || '',
        buttons: nodeData.buttons || [],
        quickReplies: [],
      },
    ];
  });

  // Sync when nodeData changes
  useEffect(() => {
    if (nodeData.contentBlocks && nodeData.contentBlocks.length > 0) {
      setContentBlocks(nodeData.contentBlocks);
    }
    if (nodeData.subtitle || nodeData.title) {
      setTitle(nodeData.subtitle || nodeData.title || 'Send Message #1');
    }
  }, [nodeData.contentBlocks, nodeData.subtitle, nodeData.title]);

  useEffect(() => {
    if (initialEditingButtonId !== undefined) {
      setActiveEditingButtonIdState(initialEditingButtonId);
    }
  }, [initialEditingButtonId]);

  const commitBlocks = (newBlocks: ContentBlock[]) => {
    setContentBlocks(newBlocks);
    const firstTextBlock = newBlocks.find((b) => b.type === 'text');
    onUpdate({
      subtitle: title,
      title: 'Instagram',
      nodeId,
      platform: 'instagram',
      type: 'send_message',
      contentBlocks: newBlocks,
      messageText: firstTextBlock?.text || '',
      buttons: firstTextBlock?.buttons || [],
    });
  };

  const handleTitleSave = () => {
    setIsEditingTitle(false);
    const trimmed = title.trim() || 'Send Message #1';
    setTitle(trimmed);
    onUpdate({
      subtitle: trimmed,
      contentBlocks,
    });
  };

  // Add new content block
  const handleAddBlock = (type: ContentBlockType) => {
    if (type === 'data_collection') {
      const newBlock: ContentBlock = {
        id: `block_text_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'text',
        position: contentBlocks.length,
        hasReply: true,
        config: {
          hasReply: true,
          replyType: 'Text',
          question: 'Please enter your name.',
          saveToCustomField: 'contact_name',
          retryCount: 3,
          expirationMinutes: 30,
        },
        text: 'Please enter your name.',
        buttons: [],
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      setActiveEditingButtonId(null);
      setActiveEditingDataCollectionBlockId(newBlock.id);
      return;
    }

    if (type === 'image') {
      const initialCard: ImageCardItem = {
        id: `card_${Date.now()}_1`,
        imageUrl: '',
        title: '',
        subtitle: '',
        cardUrl: '',
        buttons: [],
      };
      const newBlock: ContentBlock = {
        id: `block_image_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'image',
        position: contentBlocks.length,
        mediaUrl: '',
        cards: [initialCard],
        config: {
          cards: [initialCard],
          activeCardIndex: 0,
        },
        buttons: [],
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      return;
    }

    if (type === 'dynamic') {
      const newBlock: ContentBlock = {
        id: `block_dynamic_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'dynamic',
        position: contentBlocks.length,
        config: {
          method: 'POST',
          url: '',
          headers: [{ id: 'h_1', key: 'Content-Type', value: 'application/json' }],
          bodyMode: 'fields',
          bodyFields: [],
          rawBody: '{\n  \n}',
          includeFullContactData: false,
          queryParams: [],
          responseMappings: [],
          timeout: 30000,
        },
        dynamicRequest: {
          method: 'POST',
          url: '',
          headers: [{ id: 'h_1', key: 'Content-Type', value: 'application/json' }],
          bodyMode: 'fields',
          bodyFields: [],
          rawBody: '{\n  \n}',
          includeFullContactData: false,
          queryParams: [],
          responseMappings: [],
          timeout: 30000,
        },
        fallbackStep: true,
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      setActiveEditingDynamicBlockId(newBlock.id);
      return;
    }

    if (type === 'pdf') {
      const newBlock: ContentBlock = {
        id: `block_pdf_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'pdf',
        position: contentBlocks.length,
        mediaUrl: '',
        fileName: '',
        fileSize: '',
        config: {},
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      return;
    }

    if (type === 'delay') {
      const newBlock: ContentBlock = {
        id: `block_delay_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'delay',
        position: contentBlocks.length,
        delaySeconds: 3,
        config: { delaySeconds: 3 },
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      return;
    }

    if (type === 'audio') {
      const newBlock: ContentBlock = {
        id: `block_audio_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'audio',
        position: contentBlocks.length,
        mediaUrl: '',
        fileName: '',
        fileSize: '',
        duration: 0,
        config: {},
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      return;
    }

    if (type === 'video') {
      const newBlock: ContentBlock = {
        id: `block_video_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        type: 'video',
        position: contentBlocks.length,
        mediaUrl: '',
        fileName: '',
        fileSize: '',
        duration: 0,
        thumbnailUrl: '',
        config: {},
      };
      const next = [...contentBlocks, newBlock];
      commitBlocks(next);
      return;
    }

    const newBlock: ContentBlock = {
      id: `block_${type}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type,
      position: contentBlocks.length,
      config: {},
      text: type === 'text' ? '' : undefined,
      buttons: type === 'text' || type === 'card' ? [] : undefined,
      delaySeconds: type === 'delay' ? 3 : undefined,
    };
    const next = [...contentBlocks, newBlock];
    commitBlocks(next);
  };

  // Duplicate block
  const handleDuplicateBlock = (blockId: string) => {
    const idx = contentBlocks.findIndex((b) => b.id === blockId);
    if (idx === -1) return;
    const target = contentBlocks[idx];
    const clone: ContentBlock = {
      ...JSON.parse(JSON.stringify(target)),
      id: `block_${target.type}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      position: idx + 1,
    };
    const next = [...contentBlocks.slice(0, idx + 1), clone, ...contentBlocks.slice(idx + 1)];
    commitBlocks(next);
  };

  // Move block up
  const handleMoveBlockUp = (blockId: string) => {
    const idx = contentBlocks.findIndex((b) => b.id === blockId);
    if (idx <= 0) return;
    const next = [...contentBlocks];
    const temp = next[idx - 1];
    next[idx - 1] = next[idx];
    next[idx] = temp;
    commitBlocks(next);
  };

  // Move block down
  const handleMoveBlockDown = (blockId: string) => {
    const idx = contentBlocks.findIndex((b) => b.id === blockId);
    if (idx === -1 || idx >= contentBlocks.length - 1) return;
    const next = [...contentBlocks];
    const temp = next[idx + 1];
    next[idx + 1] = next[idx];
    next[idx] = temp;
    commitBlocks(next);
  };

  // Remove block
  const handleRemoveBlock = (blockId: string) => {
    const next = contentBlocks.filter((b) => b.id !== blockId);
    commitBlocks(next);
    if (activeEditingDataCollectionBlockId === blockId) {
      setActiveEditingDataCollectionBlockId(null);
    }
  };

  // Update block text
  const handleUpdateBlockText = (blockId: string, text: string) => {
    const next = contentBlocks.map((b) =>
      b.id === blockId ? { ...b, text } : b
    );
    commitBlocks(next);
  };

  // Add button to a block and immediately open Edit Button panel
  const handleAddButton = (blockId: string) => {
    let createdButtonId = '';
    const next = contentBlocks.map((b) => {
      if (b.id === blockId) {
        const existingButtons = b.buttons || [];
        const newBtn: MessageButton = {
          id: `btn_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
          title: `New Button #${existingButtons.length + 1}`,
          actionType: 'instagram',
          actionConfig: {
            url: 'https://',
          },
          nextNodeId: null,
        };
        createdButtonId = newBtn.id;

        // If this is an image block with cards, attach button to active card
        if (b.type === 'image' && b.cards && b.cards.length > 0) {
          const activeIndex = b.config?.activeCardIndex || 0;
          const updatedCards = b.cards.map((card, idx) => {
            if (idx === activeIndex) {
              return {
                ...card,
                buttons: [...(card.buttons || []), newBtn],
              };
            }
            return card;
          });
          return {
            ...b,
            buttons: [...existingButtons, newBtn],
            cards: updatedCards,
            config: {
              ...(b.config || {}),
              cards: updatedCards,
            },
          };
        }

        return {
          ...b,
          buttons: [...existingButtons, newBtn],
        };
      }
      return b;
    });
    commitBlocks(next);
    if (createdButtonId) {
      setActiveEditingButtonId(createdButtonId);
    }
  };

  // Remove button from a block
  const handleRemoveButton = (blockId: string, btnId: string) => {
    const next = contentBlocks.map((b) => {
      if (b.id === blockId) {
        const updatedCards = (b.cards || []).map((card) => ({
          ...card,
          buttons: (card.buttons || []).filter((btn) => btn.id !== btnId),
        }));
        return {
          ...b,
          buttons: (b.buttons || []).filter((btn) => btn.id !== btnId),
          cards: updatedCards,
          config: {
            ...(b.config || {}),
            cards: updatedCards,
          },
        };
      }
      return b;
    });
    commitBlocks(next);
    if (activeEditingButtonId === btnId) {
      setActiveEditingButtonId(null);
    }
  };

  // Save updated button properties from EditButtonPanel
  const handleSaveButton = (updatedBtn: MessageButton) => {
    const next = contentBlocks.map((b) => {
      let isChanged = false;
      let newButtons = b.buttons;
      if (b.buttons && b.buttons.some((btn) => btn.id === updatedBtn.id)) {
        newButtons = b.buttons.map((btn) => (btn.id === updatedBtn.id ? updatedBtn : btn));
        isChanged = true;
      }
      let newCards = b.cards;
      if (b.cards && Array.isArray(b.cards)) {
        newCards = b.cards.map((card) => {
          if (card.buttons && card.buttons.some((btn) => btn.id === updatedBtn.id)) {
            isChanged = true;
            return {
              ...card,
              buttons: card.buttons.map((btn) => (btn.id === updatedBtn.id ? updatedBtn : btn)),
            };
          }
          return card;
        });
      }
      if (isChanged) {
        return {
          ...b,
          buttons: newButtons,
          cards: newCards,
          config: {
            ...(b.config || {}),
            cards: newCards,
          },
        };
      }
      return b;
    });
    commitBlocks(next);
  };

  // Add quick reply to a specific block (or first block)
  const handleAddQuickReply = (targetBlockId?: string) => {
    const next = contentBlocks.map((b, idx) => {
      const isTarget = targetBlockId ? b.id === targetBlockId : idx === 0;
      if (isTarget) {
        const existing = b.quickReplies || [];
        return {
          ...b,
          quickReplies: [
            ...existing,
            { id: `qr_${Date.now()}`, title: `Quick Reply #${existing.length + 1}` },
          ],
        };
      }
      return b;
    });
    commitBlocks(next);
  };

  // Remove quick reply
  const handleRemoveQuickReply = (qrId: string, targetBlockId?: string) => {
    const next = contentBlocks.map((b, idx) => {
      const isTarget = targetBlockId ? b.id === targetBlockId : idx === 0;
      if (isTarget) {
        return {
          ...b,
          quickReplies: (b.quickReplies || []).filter((qr) => qr.id !== qrId),
        };
      }
      return b;
    });
    commitBlocks(next);
  };

  // Toggle Contact's reply on a text block
  const handleToggleReplyOnTextBlock = (blockId: string, enabled: boolean) => {
    const next = contentBlocks.map((b) => {
      if (b.id === blockId) {
        const currentConfig = b.config || {};
        return {
          ...b,
          hasReply: enabled,
          config: {
            ...currentConfig,
            hasReply: enabled,
            replyType: currentConfig.replyType || 'Text',
            question: b.text || 'Please enter your name.',
            saveToCustomField: currentConfig.saveToCustomField || 'contact_name',
            retryCount: currentConfig.retryCount || 3,
            expirationMinutes: currentConfig.expirationMinutes || 30,
          },
        };
      }
      return b;
    });
    commitBlocks(next);
    if (enabled) {
      setActiveEditingButtonId(null);
      setActiveEditingDataCollectionBlockId(blockId);
    } else if (activeEditingDataCollectionBlockId === blockId) {
      setActiveEditingDataCollectionBlockId(null);
    }
  };

  const getBlockIcon = (type: ContentBlockType) => {
    switch (type) {
      case 'text':
        return <AlignLeft className="w-3.5 h-3.5" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5" />;
      case 'pdf':
        return <FileText className="w-3.5 h-3.5" />;
      case 'delay':
        return <Clock className="w-3.5 h-3.5" />;
      case 'data_collection':
        return <FormInput className="w-3.5 h-3.5" />;
      case 'audio':
        return <Volume2 className="w-3.5 h-3.5" />;
      case 'video':
        return <Video className="w-3.5 h-3.5" />;
      case 'card':
        return <CreditCard className="w-3.5 h-3.5" />;
      case 'gallery':
        return <Layers className="w-3.5 h-3.5" />;
      case 'dynamic':
        return <CloudUpload className="w-3.5 h-3.5" />;
      default:
        return <AlignLeft className="w-3.5 h-3.5" />;
    }
  };

  const firstBlock = contentBlocks[0];
  const quickReplies = firstBlock?.quickReplies || [];

  // All buttons across all content blocks (including image cards)
  const allButtons: MessageButton[] = React.useMemo(() => {
    const list: MessageButton[] = [];
    contentBlocks.forEach((b) => {
      if (b.buttons && Array.isArray(b.buttons)) {
        list.push(...b.buttons);
      }
      if (b.cards && Array.isArray(b.cards)) {
        b.cards.forEach((card) => {
          if (card.buttons && Array.isArray(card.buttons)) {
            list.push(...card.buttons);
          }
        });
      }
    });
    return list;
  }, [contentBlocks]);

  const currentActiveButton = allButtons.find(
    (btn) => btn.id === activeEditingButtonId
  );

  const activeDataCollectionBlock = contentBlocks.find(
    (b) =>
      (b.type === 'data_collection' || b.hasReply || b.config?.hasReply) &&
      b.id === activeEditingDataCollectionBlockId
  );

  const activeDynamicBlock = contentBlocks.find(
    (b) => b.type === 'dynamic' && b.id === activeEditingDynamicBlockId
  );

  return (
    <>
      <aside className="w-[360px] shrink-0 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30 shadow-lg flex flex-col animate-in slide-in-from-left duration-200">
        {/* Pink Header matching ManyChat Screenshot 1 */}
        <div className="bg-[#FAECEF] dark:bg-rose-950/50 border-b border-rose-100 dark:border-rose-900/40 p-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-700 dark:text-slate-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            </button>

            {isEditingTitle ? (
              <div className="flex items-center gap-1 flex-1">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={handleTitleSave}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleTitleSave();
                  }}
                  className="w-full text-xs font-bold bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 rounded px-1.5 py-0.5 text-slate-900 dark:text-slate-100 focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleTitleSave}
                  className="p-1 text-rose-600 hover:text-rose-700"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => setIsEditingTitle(true)}
                className="flex items-center gap-1.5 cursor-pointer group truncate"
                title="Click to rename"
              >
                <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-rose-700 dark:group-hover:text-rose-400">
                  {title}
                </h2>
                <Edit2 className="w-3 h-3 text-slate-400 group-hover:text-rose-600 dark:group-hover:text-rose-400 shrink-0 opacity-80" />
              </div>
            )}
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors shrink-0 ml-2"
              title="Delete node"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Main Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Info Banner: Send within 24 hour window */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pb-1">
            <span>Send within 24 hour window</span>
            <Info className="w-3.5 h-3.5 text-slate-400 cursor-help" />
          </div>

          {/* List of Configured Content Blocks */}
          <div className="space-y-3">
            {contentBlocks.map((block, index) => {
              if (block.type === 'text') {
                const hasReply = Boolean(block.hasReply || block.config?.hasReply);
                const replyTypeVal = block.config?.replyType || 'Text';
                const isActiveReply = activeEditingDataCollectionBlockId === block.id;

                return (
                  <div
                    key={block.id}
                    className={`rounded-xl border bg-white dark:bg-slate-800 shadow-2xs overflow-hidden transition-all ${
                      isActiveReply
                        ? 'border-2 border-[#00D084] ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <textarea
                          rows={3}
                          value={block.text || ''}
                          onChange={(e) => handleUpdateBlockText(block.id, e.target.value)}
                          placeholder={hasReply ? 'enter your name' : 'Enter your text...'}
                          className="w-full text-xs bg-transparent border-0 resize-none text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                        />
                        {contentBlocks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBlock(block.id)}
                            className="text-slate-400 hover:text-rose-500 p-0.5 rounded transition-colors shrink-0"
                            title="Remove block"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Contact's reply pill & note matching ManyChat Screenshot 1 when reply functionality is active */}
                      {hasReply ? (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-col gap-1 mt-2">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveEditingButtonId(null);
                                setActiveEditingDataCollectionBlockId(block.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                            >
                              <span>Contact's reply: {replyTypeVal}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleReplyOnTextBlock(block.id, false);
                              }}
                              className="text-slate-400 hover:text-rose-500 p-1 rounded"
                              title="Turn off reply requirement"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            Note: Automation pauses until contact replies
                          </span>
                        </div>
                      ) : null}

                      {/* Buttons List inside text card */}
                      {block.buttons && block.buttons.length > 0 && (
                        <div className="space-y-1.5 pt-2">
                          {block.buttons.map((btn) => {
                            const isActive = activeEditingButtonId === btn.id;
                            return (
                              <div
                                key={btn.id}
                                onClick={() => setActiveEditingButtonId(btn.id)}
                                className={`flex items-center justify-between py-2 px-3 rounded-xl text-xs cursor-pointer transition-all ${
                                  isActive
                                    ? 'border-2 border-[#00D084] ring-2 ring-emerald-500/20 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold shadow-xs'
                                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-200 font-medium'
                                }`}
                              >
                                <span className="truncate">{btn.title || 'Untitled button'}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                                      isActive
                                        ? 'border-[#00D084]'
                                        : 'border-slate-400 dark:border-slate-500'
                                    }`}
                                  />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveButton(block.id, btn.id);
                                    }}
                                    className="text-slate-400 hover:text-rose-500 p-0.5 rounded transition-colors"
                                    title="Delete button"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Quick Replies chips */}
                      {block.quickReplies && block.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-2">
                          {block.quickReplies.map((qr) => (
                            <span
                              key={qr.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                            >
                              <span>{qr.title}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveQuickReply(qr.id, block.id)}
                                className="hover:text-rose-500"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Add Button & Contact's Reply Actions */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleAddButton(block.id)}
                            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            <span>Add Button</span>
                          </button>

                          {!hasReply && (
                            <button
                              type="button"
                              onClick={() => handleToggleReplyOnTextBlock(block.id, true)}
                              className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-700 flex items-center gap-1"
                              title="Turn this text into a question and wait for contact's reply"
                            >
                              <MessageSquare className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>+ Contact's reply</span>
                            </button>
                          )}
                        </div>

                        {contentBlocks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBlock(block.id)}
                            className="text-slate-400 hover:text-rose-500 p-1"
                            title="Remove block"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* + Add Quick Reply button right under the card matching screenshot */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 mt-2 flex items-center">
                        <button
                          type="button"
                          onClick={() => handleAddQuickReply(block.id)}
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>+ Add Quick Reply</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              if (block.type === 'data_collection') {
                const isActive = activeEditingDataCollectionBlockId === block.id;
                const questionVal = block.text || block.config?.question || '';
                const replyTypeVal = block.config?.replyType || 'Text';

                return (
                  <div
                    key={block.id}
                    onClick={() => {
                      setActiveEditingButtonId(null);
                      setActiveEditingDataCollectionBlockId(block.id);
                    }}
                    className={`rounded-xl bg-white dark:bg-slate-800 p-3 shadow-2xs space-y-2.5 transition-all cursor-pointer ${
                      isActive
                        ? 'border-2 border-[#00D084] ring-2 ring-emerald-500/20'
                        : 'border border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <textarea
                        rows={2}
                        value={questionVal}
                        onChange={(e) => {
                          const val = e.target.value;
                          const next = contentBlocks.map((b) =>
                            b.id === block.id
                              ? {
                                  ...b,
                                  text: val,
                                  config: { ...(b.config || {}), question: val },
                                }
                              : b
                          );
                          commitBlocks(next);
                        }}
                        placeholder="Please enter your name."
                        className="w-full text-xs bg-transparent border-0 resize-none text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveBlock(block.id);
                        }}
                        className="text-slate-400 hover:text-rose-500 p-0.5 rounded transition-colors shrink-0"
                        title="Remove Data Collection"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Contact's reply pill & note matching ManyChat Screenshot 1 */}
                    <div className="pt-1.5 border-t border-slate-100 dark:border-slate-700/60 flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveEditingButtonId(null);
                          setActiveEditingDataCollectionBlockId(block.id);
                        }}
                        className="self-start inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
                      >
                        <span>Contact's reply: {replyTypeVal}</span>
                      </button>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        Note: Automation pauses until contact replies
                      </span>
                    </div>
                  </div>
                );
              }

              if (block.type === 'dynamic') {
                const dyn = block.dynamicRequest || block.config?.dynamicRequest || {};
                const hasUrl = Boolean(dyn.url && dyn.url.trim());
                return (
                  <div
                    key={block.id}
                    className="space-y-1.5"
                  >
                    {/* Purple Dynamic Request Card matching ManyChat Screenshot 1 */}
                    <div
                      onClick={() => setActiveEditingDynamicBlockId(block.id)}
                      className="group rounded-xl border-2 border-purple-300 dark:border-purple-700 bg-[#F5F0FF] dark:bg-purple-950/40 p-3.5 shadow-2xs hover:border-purple-400 dark:hover:border-purple-600 cursor-pointer transition-all relative"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-900/60 flex items-center justify-center text-purple-600 dark:text-purple-300 shrink-0">
                            <CloudUpload className="w-4 h-4 stroke-[2]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-purple-950 dark:text-purple-200 truncate">
                              {hasUrl ? `${dyn.method || 'POST'} ${dyn.url}` : 'Add a request for dynamic content'}
                            </p>
                            <p className="text-[10px] text-purple-600/70 dark:text-purple-400 truncate">
                              {hasUrl ? 'Click to edit request & mappings' : 'Click to configure request'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveBlock(block.id);
                          }}
                          className="text-purple-400 hover:text-rose-500 p-0.5 rounded transition-colors"
                          title="Remove block"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* + Fallback Step button matching ManyChat Screenshot 1 */}
                    <div className="flex items-center justify-center py-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-default">
                        <span className="text-rose-500 font-bold">+</span>
                        <span>Fallback Step</span>
                      </span>
                    </div>
                  </div>
                );
              }

              if (block.type === 'image') {
                return (
                  <InstagramImageCardConfig
                    key={block.id}
                    block={block}
                    onUpdateBlock={(updatedBlock) => {
                      const next = contentBlocks.map((b) =>
                        b.id === updatedBlock.id ? updatedBlock : b
                      );
                      commitBlocks(next);
                    }}
                    onRemoveBlock={() => handleRemoveBlock(block.id)}
                    onAddButtonToBlock={(blockId) => handleAddButton(blockId)}
                    onRemoveButtonFromBlock={(blockId, btnId) =>
                      handleRemoveButton(blockId, btnId)
                    }
                    onEditButton={(btnId) => {
                      setActiveEditingButtonId(btnId);
                    }}
                  />
                );
              }

              if (block.type === 'pdf') {
                return (
                  <InstagramPdfConfig
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={contentBlocks.length}
                    onUpdateBlock={(updatedBlock) => {
                      const next = contentBlocks.map((b) =>
                        b.id === updatedBlock.id ? updatedBlock : b
                      );
                      commitBlocks(next);
                    }}
                    onRemoveBlock={() => handleRemoveBlock(block.id)}
                    onDuplicateBlock={() => handleDuplicateBlock(block.id)}
                    onMoveUp={() => handleMoveBlockUp(block.id)}
                    onMoveDown={() => handleMoveBlockDown(block.id)}
                  />
                );
              }

              if (block.type === 'delay') {
                return (
                  <InstagramDelayConfig
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={contentBlocks.length}
                    onUpdateBlock={(updatedBlock) => {
                      const next = contentBlocks.map((b) =>
                        b.id === updatedBlock.id ? updatedBlock : b
                      );
                      commitBlocks(next);
                    }}
                    onRemoveBlock={() => handleRemoveBlock(block.id)}
                    onDuplicateBlock={() => handleDuplicateBlock(block.id)}
                    onMoveUp={() => handleMoveBlockUp(block.id)}
                    onMoveDown={() => handleMoveBlockDown(block.id)}
                  />
                );
              }

              if (block.type === 'audio') {
                return (
                  <InstagramAudioConfig
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={contentBlocks.length}
                    onUpdateBlock={(updatedBlock) => {
                      const next = contentBlocks.map((b) =>
                        b.id === updatedBlock.id ? updatedBlock : b
                      );
                      commitBlocks(next);
                    }}
                    onRemoveBlock={() => handleRemoveBlock(block.id)}
                    onDuplicateBlock={() => handleDuplicateBlock(block.id)}
                    onMoveUp={() => handleMoveBlockUp(block.id)}
                    onMoveDown={() => handleMoveBlockDown(block.id)}
                  />
                );
              }

              if (block.type === 'video') {
                return (
                  <InstagramVideoConfig
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={contentBlocks.length}
                    onUpdateBlock={(updatedBlock) => {
                      const next = contentBlocks.map((b) =>
                        b.id === updatedBlock.id ? updatedBlock : b
                      );
                      commitBlocks(next);
                    }}
                    onRemoveBlock={() => handleRemoveBlock(block.id)}
                    onDuplicateBlock={() => handleDuplicateBlock(block.id)}
                    onMoveUp={() => handleMoveBlockUp(block.id)}
                    onMoveDown={() => handleMoveBlockDown(block.id)}
                  />
                );
              }

              // Other content blocks
              return (
                <div
                  key={block.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 shadow-2xs flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                      {getBlockIcon(block.type)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 capitalize">
                        {block.type.replace('_', ' ')}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        Content Block #{index + 1}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveBlock(block.id)}
                    className="p-1 text-slate-400 hover:text-rose-500 rounded"
                    title="Remove block"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Quick Replies Row */}
          {quickReplies.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {quickReplies.map((qr) => (
                <span
                  key={qr.id}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                >
                  <span>{qr.title}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveQuickReply(qr.id)}
                    className="hover:text-rose-500"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* + Add Quick Reply Button */}
          <button
            type="button"
            onClick={handleAddQuickReply}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-300 dark:border-slate-700 hover:border-slate-400 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Quick Reply</span>
          </button>

          {/* Add one of the content blocks section (ManyChat Screenshots 1 & 2) */}
          <div className="pt-2">
            <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
              Add one of the content blocks:
            </h3>
            <ContentBlockMenu
              isOpen={true}
              onSelectBlock={handleAddBlock}
              mode="embedded"
            />
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-xs transition-colors"
          >
            Choose Next Step
          </button>
        </div>
      </aside>

      {/* Docked / Floating Edit Button Configuration Panel */}
      {currentActiveButton && (
        <div className="absolute left-[360px] top-0 bottom-0 z-40 shadow-2xl">
          <EditButtonPanel
            button={currentActiveButton}
            onSave={handleSaveButton}
            onDelete={(btnId) => {
              const targetBlock = contentBlocks.find(
                (b) =>
                  (b.buttons && b.buttons.some((btn) => btn.id === btnId)) ||
                  (b.cards &&
                    b.cards.some((c) => c.buttons && c.buttons.some((btn) => btn.id === btnId)))
              );
              if (targetBlock) {
                handleRemoveButton(targetBlock.id, btnId);
              }
            }}
            onClose={() => setActiveEditingButtonId(null)}
          />
        </div>
      )}

      {/* Docked / Floating Edit Data Collection Configuration Panel */}
      {activeDataCollectionBlock && (
        <div className="absolute left-[360px] top-0 bottom-0 z-40 shadow-2xl">
          <EditDataCollectionPanel
            block={activeDataCollectionBlock}
            onUpdate={(updated) => {
              const next = contentBlocks.map((b) => (b.id === updated.id ? updated : b));
              commitBlocks(next);
            }}
            onDelete={(blockId) => {
              const target = contentBlocks.find((b) => b.id === blockId);
              if (target && target.type === 'text') {
                const next = contentBlocks.map((b) => {
                  if (b.id === blockId) {
                    const { hasReply: _, ...restConfig } = b.config || {};
                    return {
                      ...b,
                      hasReply: false,
                      config: restConfig,
                    };
                  }
                  return b;
                });
                commitBlocks(next);
              } else {
                handleRemoveBlock(blockId);
              }
              setActiveEditingDataCollectionBlockId(null);
            }}
            onClose={() => setActiveEditingDataCollectionBlockId(null)}
          />
        </div>
      )}

      {/* Edit Dynamic Request Modal */}
      {activeDynamicBlock && (
        <EditDynamicRequestModal
          isOpen={Boolean(activeDynamicBlock)}
          block={activeDynamicBlock}
          automationId={nodeData.linkedAutomationId || nodeData.automationId}
          nodeId={nodeId}
          onSave={(updatedBlock) => {
            const next = contentBlocks.map((b) => (b.id === updatedBlock.id ? updatedBlock : b));
            commitBlocks(next);
          }}
          onClose={() => setActiveEditingDynamicBlockId(null)}
        />
      )}
    </>
  );
};

