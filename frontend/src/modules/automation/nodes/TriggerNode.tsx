import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import {
  Zap,
  Plus,
  Instagram,
  Users,
  CheckCircle2,
  ChevronRight,
  X,
  MessageSquare,
  MessageCircle,
} from 'lucide-react';
import { FlowNodeData, TriggerItem } from '../types';

export const TriggerNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as FlowNodeData;

  // Build unified list of triggers (supporting multiple triggers in starting step)
  const triggerList: TriggerItem[] = React.useMemo(() => {
    if (nodeData.triggers && nodeData.triggers.length > 0) {
      return nodeData.triggers;
    }
    if (
      nodeData.trigger?.configured ||
      (nodeData.triggerType && nodeData.triggerType.trim() !== '')
    ) {
      const isReferralLegacy =
        nodeData.trigger?.type?.includes('ref') ||
        nodeData.triggerType?.toLowerCase().includes('ref') ||
        nodeData.triggerType?.toLowerCase().includes('referral');
      const isLiveLegacy =
        !isReferralLegacy &&
        (nodeData.trigger?.type?.includes('live') ||
          nodeData.triggerType?.toLowerCase().includes('live'));
      const isAdLegacy =
        !isReferralLegacy &&
        (nodeData.trigger?.type?.includes('ad') ||
          nodeData.triggerType?.toLowerCase().includes('ad'));
      const isStoryLegacy =
        !isReferralLegacy &&
        (nodeData.trigger?.type?.includes('story') ||
          nodeData.triggerType?.toLowerCase().includes('story'));
      const isMessageLegacy =
        !isReferralLegacy &&
        (nodeData.trigger?.type?.includes('message') ||
          nodeData.triggerType?.toLowerCase().includes('message'));

      return [
        {
          id: nodeData.trigger?.id || nodeData.trigger?.type || 'trigger_1',
          category: nodeData.trigger?.category || 'instagram',
          type:
            nodeData.trigger?.type ||
            (isReferralLegacy
              ? 'instagram_ref_url'
              : isLiveLegacy
              ? 'instagram_live_comments'
              : isAdLegacy
              ? 'instagram_ad_click'
              : isStoryLegacy
              ? 'instagram_story_reply'
              : isMessageLegacy
              ? 'instagram_message'
              : 'instagram_post_or_reel_comment'),
          name:
            nodeData.trigger?.name ||
            (isReferralLegacy
              ? 'Instagram Ref URL #1'
              : isLiveLegacy
              ? 'Live Comments #1'
              : isAdLegacy
              ? 'Instagram Ads #1'
              : nodeData.triggerType || 'Post or Reel Comments #1'),
          trigger_name:
            nodeData.trigger?.trigger_name ||
            (isReferralLegacy
              ? 'Instagram Ref URL #1'
              : isLiveLegacy
              ? 'Live Comments #1'
              : undefined),
          categoryLabel:
            nodeData.trigger?.categoryLabel ||
            (isReferralLegacy
              ? 'Instagram Ref URL'
              : isLiveLegacy
              ? 'Live Comments'
              : isAdLegacy
              ? 'Instagram Ads'
              : nodeData.trigger?.category === 'contact_event'
              ? 'Contact Event'
              : 'Instagram'),
          configured: Boolean(nodeData.trigger?.configured),
          ...nodeData.trigger,
        },
      ];
    }
    return [];
  }, [nodeData.triggers, nodeData.trigger, nodeData.triggerType]);

  const hasTriggers = triggerList.length > 0;

  const handleClickTrigger = (
    e: React.MouseEvent,
    triggerItem: TriggerItem
  ) => {
    e.stopPropagation();
    if (typeof nodeData.onOpenTriggerConfigForId === 'function') {
      nodeData.onOpenTriggerConfigForId(id, triggerItem.id, triggerItem.type);
    } else if (typeof nodeData.onOpenTriggerConfig === 'function') {
      nodeData.onOpenTriggerConfig(id);
    }
  };

  const handleAddNewTrigger = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof nodeData.onOpenTriggerModal === 'function') {
      nodeData.onOpenTriggerModal(id);
    }
  };

  const handleRemoveTrigger = (
    e: React.MouseEvent,
    triggerId: string
  ) => {
    e.stopPropagation();
    if (typeof nodeData.onRemoveTrigger === 'function') {
      nodeData.onRemoveTrigger(id, triggerId);
    }
  };

  const renderTriggerIcon = (item: TriggerItem) => {
    if (item.category === 'instagram' || !item.category) {
      return (
        <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-[1.5px] shrink-0 flex items-center justify-center shadow-2xs">
          <div className="w-full h-full bg-white dark:bg-slate-900 rounded-[6px] flex items-center justify-center">
            <Instagram className="w-3.5 h-3.5 text-rose-500" />
          </div>
        </div>
      );
    }

    return (
      <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
        <Users className="w-4 h-4" />
      </div>
    );
  };

  const getTriggerTitle = (item: TriggerItem) => {
    const t = item.type.toLowerCase();
    const n = (item.name || '').toLowerCase();
    if (t.includes('ref') || t.includes('referral') || n.includes('ref') || n.includes('referral')) {
      return 'User clicks a referral link';
    }
    if (t.includes('live') || n.includes('live')) {
      return 'User comments on your Live';
    }
    if (t === 'instagram_ad_click' || t.includes('ad') || n.includes('ad')) {
      return 'User clicks an Instagram Ad';
    }
    if (
      t === 'instagram_post_or_reel_comment' ||
      t.includes('post') ||
      t.includes('reel') ||
      (t.includes('comment') && !t.includes('live')) ||
      (n.includes('comment') && !n.includes('live'))
    ) {
      return 'User comments on your Post or Reel';
    }
    if (t === 'instagram_story_reply' || t.includes('story') || n.includes('story')) {
      return 'User replies to your Story';
    }
    if (
      t === 'instagram_message' ||
      t.includes('message') ||
      n.includes('user sends') ||
      n.includes('message')
    ) {
      return 'User sends a message';
    }
    return item.title || item.name || 'Trigger configured';
  };

  return (
    <div
      onClick={(e) => {
        if (hasTriggers) {
          handleClickTrigger(e, triggerList[0]);
        } else {
          handleAddNewTrigger(e);
        }
      }}
      className={`w-80 rounded-2xl bg-white dark:bg-slate-900 shadow-md border transition-all cursor-pointer ${
        selected
          ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-lg'
          : hasTriggers
          ? 'border-emerald-200/90 dark:border-emerald-900/60 hover:border-emerald-400'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
      }`}
    >
      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center border border-amber-200/50 dark:border-amber-800/30">
            <Zap className="w-3 h-3 text-amber-600 dark:text-amber-400" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tracking-tight">
            When...
          </span>
        </div>

        {hasTriggers && (
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/50">
              <CheckCircle2 className="w-3 h-3" />
              Configured
            </span>
          </div>
        )}
      </div>

      {/* Node Body */}
      <div className="p-3">
        {hasTriggers ? (
          <div className="space-y-2.5">
            {/* Stack of configured trigger cards (ManyChat style) */}
            {triggerList.map((item, index) => {
              const isSelectedTrigger = nodeData.activeTriggerId
                ? nodeData.activeTriggerId === item.id
                : index === 0;

              const isReferral =
                item.type === 'instagram_ref_url' ||
                item.type === 'instagram_referral_url' ||
                item.type.includes('ref') ||
                item.name?.toLowerCase().includes('ref') ||
                item.name?.toLowerCase().includes('referral');

              const isLive =
                !isReferral &&
                (item.type === 'instagram_live_comments' ||
                  item.type === 'instagram_live_comment' ||
                  item.type.includes('live') ||
                  item.name.toLowerCase().includes('live'));

              const isPostOrReel =
                !isReferral &&
                !isLive &&
                (item.type === 'instagram_post_or_reel_comment' ||
                  item.type.includes('post') ||
                  item.type.includes('reel') ||
                  (item.type.includes('comment') && !item.type.includes('live')));

              const isStory =
                !isReferral &&
                !isLive &&
                (item.type === 'instagram_story_reply' ||
                  item.type.includes('story'));

              const isMessage =
                !isReferral &&
                !isLive &&
                (item.type === 'instagram_message' ||
                  (item.type.includes('message') && !item.type.includes('live')));

              const isAd =
                !isReferral &&
                !isLive &&
                (item.type === 'instagram_ad_click' ||
                  item.type.includes('ad'));

              const subtitle =
                item.trigger_name ||
                item.name ||
                (isReferral
                  ? 'Instagram Ref URL #1'
                  : isLive
                  ? 'Live Comments #1'
                  : isAd
                  ? 'Instagram Ads #1'
                  : isPostOrReel
                  ? 'Post or Reel Comments #1'
                  : isStory
                  ? 'Story Reply #1'
                  : 'Trigger #1');

              return (
                <div
                  key={item.id || `${item.type}_${index}`}
                  onClick={(e) => handleClickTrigger(e, item)}
                  className={`group relative rounded-xl border p-2.5 transition-all cursor-pointer ${
                    isSelectedTrigger
                      ? 'border-emerald-500 bg-emerald-50/25 dark:bg-emerald-950/25 ring-1 ring-emerald-500/30 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/30 hover:border-emerald-400 hover:bg-emerald-50/15'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {/* Trigger Icon */}
                    {renderTriggerIcon(item)}

                    {/* Trigger Info */}
                    <div className="min-w-0 flex-1">
                      {/* Main Trigger Action Title */}
                      <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">
                        {getTriggerTitle(item)}
                      </h4>

                      {/* Trigger Subtitle / Instance Name */}
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-0.5 truncate">
                        {subtitle}
                      </p>

                      {/* Post / Reel Details if present */}
                      {isPostOrReel && (
                        <div className="mt-1.5 space-y-1">
                          {item.selection_type === 'SPECIFIC_POST_OR_REEL' && item.media ? (
                            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 p-1 rounded-md border border-slate-200 dark:border-slate-700">
                              <img
                                src={item.media.thumbnail_url}
                                alt="Post thumbnail"
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded object-cover"
                              />
                              <span className="text-[10px] font-medium text-slate-700 dark:text-slate-200 truncate max-w-[130px]">
                                {item.media.caption || 'Selected post'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {item.selection_type === 'NEXT_POST_OR_REEL'
                                ? 'Next Post or Reel'
                                : 'All Posts or Reels'}
                            </span>
                          )}

                          {item.step_2?.condition_type === 'SPECIFIC_KEYWORDS' &&
                            (item.step_2?.include_keywords?.length || 0) > 0 && (
                              <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                                Keywords: {item.step_2.include_keywords.join(', ')}
                              </p>
                          )}
                        </div>
                      )}

                      {/* Story Details if present */}
                      {isStory && (
                        <div className="mt-1.5">
                          <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {item.story_selection === 'SPECIFIC_STORY'
                              ? 'Specific Story'
                              : 'All Stories'}
                          </span>
                        </div>
                      )}

                      {/* Message Details if present */}
                      {isMessage && (
                        <div className="mt-1.5 space-y-0.5">
                          {(item.keywords?.length || 0) > 0 && (
                            <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate">
                              Keywords: {item.keywords?.join(', ')}
                            </p>
                          )}
                          {(item.conditions?.length || 0) > 0 && (
                            <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-medium truncate">
                              {item.conditions?.length} condition(s)
                            </p>
                          )}
                        </div>
                      )}

                      {/* Referral Link Details if present */}
                      {isReferral && item.referral_code && (
                        <div className="mt-1.5 space-y-0.5">
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            ref={item.referral_code}
                          </span>
                        </div>
                      )}

                      {/* Live Comments Details if present */}
                      {isLive && (
                        <div className="mt-1.5 space-y-0.5">
                          {item.match_type === 'ANY_MESSAGE_OR_REACTION' ? (
                            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              Any message or reaction
                            </span>
                          ) : (
                            <>
                              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                {item.match_type === 'MESSAGE_IS'
                                  ? 'Message is'
                                  : item.match_type === 'MESSAGE_CONTAINS'
                                  ? 'Message contains'
                                  : item.match_type === 'MESSAGE_CONTAINS_WHOLE_WORD'
                                  ? 'Message contains whole word'
                                  : item.match_type === 'MESSAGE_BEGINS_WITH'
                                  ? 'Message begins with'
                                  : 'Keywords'}
                              </span>
                              {(item.keywords?.length || 0) > 0 && (
                                <p className="text-[9px] text-slate-500 dark:text-slate-400 truncate mt-1">
                                  Keywords: {item.keywords.join(', ')}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Right Chevron & Remove on Hover */}
                    <div className="flex items-center gap-1 shrink-0 mt-0.5">
                      {triggerList.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => handleRemoveTrigger(e, item.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-all"
                          title="Remove trigger"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* + New Trigger Button Below Trigger List (Matching Screenshot 10) */}
            <button
              type="button"
              onClick={handleAddNewTrigger}
              className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-dashed border-blue-400 dark:border-blue-600 hover:border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 rounded-xl text-xs font-semibold transition-all shadow-2xs hover:shadow-xs active:scale-[0.99] mt-2"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>+ New Trigger</span>
            </button>
          </div>
        ) : (
          /* Unconfigured Empty State */
          <div className="space-y-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              A Trigger is an event that starts your Automation. Click to add a Trigger.
            </p>
            <button
              type="button"
              onClick={handleAddNewTrigger}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 border border-dashed border-blue-400 dark:border-blue-600 hover:border-blue-500 text-blue-600 dark:text-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 rounded-xl text-xs font-semibold transition-all shadow-2xs hover:shadow-xs active:scale-[0.99]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>+ New Trigger</span>
            </button>
          </div>
        )}
      </div>

      {/* Output Handle with 'Then' label */}
      <div className="relative flex justify-end px-3 pb-2.5 text-[10px] font-semibold text-slate-400 items-center gap-1">
        <span>Then</span>
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          className="!w-3.5 !h-3.5 !bg-blue-500 !border-2 !border-white dark:!border-slate-900 transition-transform hover:scale-125"
        />
      </div>
    </div>
  );
};
