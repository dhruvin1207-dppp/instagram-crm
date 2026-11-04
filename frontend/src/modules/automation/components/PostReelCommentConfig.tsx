import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  Video,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Info,
  Loader2,
  Plus,
  X,
  Trash2,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import {
  PostReelCommentTriggerConfig,
  PostReelSelectionType,
  PostReelConditionType,
  PostReelStep1Config,
  PostReelStep2Config,
  PostReelStep3Config,
  InstagramMediaItem,
} from '../types';
import { SAMPLE_INSTAGRAM_POSTS_AND_REELS } from '../data/instagramSampleMedia';
import { useInstagramMedia } from '../hooks/useInstagramContent';
import { MediaSelectionModal } from './MediaSelectionModal';

interface PostReelCommentConfigProps {
  initialConfig?: Partial<PostReelCommentTriggerConfig>;
  onSave: (config: PostReelCommentTriggerConfig) => void;
  onBack: () => void;
  connectedAccountUsername?: string | null;
}

const DEFAULT_INCLUDE_KEYWORDS = ['Price', 'Details', 'Interested', 'Buy', 'Information'];
const DEFAULT_EXCLUDE_KEYWORDS = ['Spam', 'Fake'];

const DEFAULT_REPLIES = [
  'Info sent! Check your inbox 📩',
  'Link sent! See DMs 👋',
  'Check your inbox, details sent 💬',
];

export const PostReelCommentConfig: React.FC<PostReelCommentConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
  connectedAccountUsername,
}) => {
  // Current active step: 1, 2, or 3
  const [currentStep, setCurrentStep] = useState<number>(initialConfig?.current_step || 1);

  // Trigger name
  const [triggerName, setTriggerName] = useState(
    initialConfig?.name || 'Post or Reel Comments #1'
  );
  const [isEditingName, setIsEditingName] = useState(false);

  // Step 1: Media selection
  const [selectionType, setSelectionType] = useState<PostReelSelectionType>(
    initialConfig?.step_1?.selection_type ||
      initialConfig?.selection_type ||
      'SPECIFIC_POST_OR_REEL'
  );

  const [selectedMedia, setSelectedMedia] = useState<InstagramMediaItem | null>(
    initialConfig?.step_1?.media || initialConfig?.media || null
  );

  const [showAllModalOpen, setShowAllModalOpen] = useState(false);

  // Step 2: Keywords
  const [conditionType, setConditionType] = useState<PostReelConditionType>(
    initialConfig?.step_2?.condition_type || 'SPECIFIC_KEYWORDS'
  );

  const [includeKeywords, setIncludeKeywords] = useState<string[]>(
    initialConfig?.step_2?.include_keywords || DEFAULT_INCLUDE_KEYWORDS
  );
  const [excludeKeywords, setExcludeKeywords] = useState<string[]>(
    initialConfig?.step_2?.exclude_keywords || DEFAULT_EXCLUDE_KEYWORDS
  );

  // Input states for adding keywords
  const [isAddingInclude, setIsAddingInclude] = useState(false);
  const [includeInput, setIncludeInput] = useState('');
  const [isAddingExclude, setIsAddingExclude] = useState(false);
  const [excludeInput, setExcludeInput] = useState('');

  // Step 3: Public replies
  const [publicReplyEnabled, setPublicReplyEnabled] = useState<boolean>(
    initialConfig?.step_3?.public_reply_enabled !== undefined
      ? initialConfig.step_3.public_reply_enabled
      : true
  );

  const [replies, setReplies] = useState<string[]>(
    initialConfig?.step_3?.replies && initialConfig.step_3.replies.length > 0
      ? initialConfig.step_3.replies
      : DEFAULT_REPLIES
  );

  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Fetch REAL Instagram Media from connected Meta Graph API account
  const { data: realMedia, isLoading: isLoadingMedia } = useInstagramMedia();

  const mediaSource: InstagramMediaItem[] =
    realMedia && realMedia.length > 0
      ? realMedia
      : connectedAccountUsername
      ? realMedia || []
      : SAMPLE_INSTAGRAM_POSTS_AND_REELS;

  const quickThumbnails = mediaSource.slice(0, 4);

  // Auto-select first real post if user hasn't selected one yet
  useEffect(() => {
    if (realMedia && realMedia.length > 0) {
      if (!selectedMedia || selectedMedia.media_id.startsWith('media_reel_')) {
        setSelectedMedia(realMedia[0]);
      }
    } else if (!selectedMedia && mediaSource.length > 0) {
      setSelectedMedia(mediaSource[0]);
    }
  }, [realMedia, mediaSource, selectedMedia]);

  // Validation per step
  const isStep1Valid =
    selectionType === 'ALL_POSTS_AND_REELS' ||
    selectionType === 'NEXT_POST_OR_REEL' ||
    (selectionType === 'SPECIFIC_POST_OR_REEL' && Boolean(selectedMedia));

  const isStep2Valid =
    conditionType === 'ANY_COMMENT' ||
    (conditionType === 'SPECIFIC_KEYWORDS' && includeKeywords.length > 0);

  const isStep3Valid =
    !publicReplyEnabled ||
    (publicReplyEnabled && replies.some((r) => r.trim().length > 0));

  // Keyword Helpers
  const handleAddIncludeKeyword = () => {
    const trimmed = includeInput.trim();
    if (!trimmed) return;
    const exists = includeKeywords.some(
      (kw) => kw.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists) {
      setIncludeKeywords([...includeKeywords, trimmed]);
    }
    setIncludeInput('');
    setIsAddingInclude(false);
  };

  const handleRemoveIncludeKeyword = (idx: number) => {
    setIncludeKeywords(includeKeywords.filter((_, i) => i !== idx));
  };

  const handleAddExcludeKeyword = () => {
    const trimmed = excludeInput.trim();
    if (!trimmed) return;
    const exists = excludeKeywords.some(
      (kw) => kw.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists) {
      setExcludeKeywords([...excludeKeywords, trimmed]);
    }
    setExcludeInput('');
    setIsAddingExclude(false);
  };

  const handleRemoveExcludeKeyword = (idx: number) => {
    setExcludeKeywords(excludeKeywords.filter((_, i) => i !== idx));
  };

  // Reply Helpers
  const handleAddReplyField = () => {
    setReplies([...replies, '']);
  };

  const handleUpdateReplyText = (idx: number, text: string) => {
    const updated = [...replies];
    updated[idx] = text;
    setReplies(updated);
  };

  const handleDeleteReply = (idx: number) => {
    if (replies.length <= 1) {
      setReplies(['']);
    } else {
      setReplies(replies.filter((_, i) => i !== idx));
    }
  };

  // Build full typed payload
  const buildConfigPayload = (stepToSave = currentStep): PostReelCommentTriggerConfig => {
    const step1Data: PostReelStep1Config = {
      selection_type: selectionType,
      media: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia : null,
      media_id: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia?.media_id || null : null,
      media_type: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia?.media_type || null : null,
      thumbnail_url: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia?.thumbnail_url || null : null,
      caption: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia?.caption || null : null,
    };

    const step2Data: PostReelStep2Config = {
      condition_type: conditionType,
      include_keywords: conditionType === 'SPECIFIC_KEYWORDS' ? includeKeywords : [],
      exclude_keywords: conditionType === 'SPECIFIC_KEYWORDS' ? excludeKeywords : [],
    };

    const step3Data: PostReelStep3Config = {
      public_reply_enabled: publicReplyEnabled,
      reply_type: publicReplyEnabled ? 'RANDOM_MULTIPLE' : null,
      replies: publicReplyEnabled ? replies.filter((r) => r.trim().length > 0) : [],
    };

    return {
      name: triggerName.trim() || 'Post or Reel Comments #1',
      selection_type: selectionType,
      media: selectionType === 'SPECIFIC_POST_OR_REEL' ? selectedMedia : null,
      current_step: stepToSave,
      step_1: step1Data,
      step_2: step2Data,
      step_3: step3Data,
      configured: true,
    };
  };

  // Navigation handlers
  const handleContinueStep1 = () => {
    if (!isStep1Valid) return;
    setValidationError(null);
    setCurrentStep(2);
    onSave(buildConfigPayload(2));
  };

  const handleContinueStep2 = () => {
    if (!isStep2Valid) {
      setValidationError('Please add at least one included keyword to continue.');
      return;
    }
    setValidationError(null);
    setCurrentStep(3);
    onSave(buildConfigPayload(3));
  };

  const handleFinalSave = () => {
    if (!isStep3Valid) {
      setValidationError('Please enter at least one public reply message or select "No".');
      return;
    }
    setValidationError(null);
    const finalPayload = buildConfigPayload(3);
    onSave(finalPayload);
    setIsSavedFeedback(true);
    setTimeout(() => {
      setIsSavedFeedback(false);
      onBack(); // Return to canvas view
    }, 1200);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Light Green ManyChat Header */}
      <div className="bg-[#EBF8F2] dark:bg-emerald-950/70 border-b border-emerald-100 dark:border-emerald-900/50 p-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (currentStep === 3) setCurrentStep(2);
              else if (currentStep === 2) setCurrentStep(1);
              else onBack();
            }}
            className="p-1 rounded-md text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            title="Back"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
          </button>

          {isEditingName ? (
            <div className="flex items-center gap-1 flex-1">
              <input
                type="text"
                value={triggerName}
                onChange={(e) => setTriggerName(e.target.value)}
                onBlur={() => setIsEditingName(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsEditingName(false);
                }}
                className="w-full text-xs font-bold bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded px-1.5 py-0.5 text-slate-900 dark:text-slate-100 focus:outline-none"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="p-1 text-emerald-600 hover:text-emerald-700"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => setIsEditingName(true)}
              className="flex items-center gap-1.5 cursor-pointer group truncate"
              title="Click to rename"
            >
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                {triggerName}
              </h2>
              <Edit2 className="w-3 h-3 text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 opacity-80" />
            </div>
          )}
        </div>
      </div>

      {/* Step Progress Bar (Screenshot 1: 33%, Screenshot 1 step 2: 66%, Screenshot 2 step 3: 100%) */}
      <div className="px-5 pt-4 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
          <span>Step {currentStep} of 3</span>
          <div className="flex items-center gap-2 text-[10px]">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`hover:underline ${currentStep === 1 ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}
            >
              1. Post
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => isStep1Valid && setCurrentStep(2)}
              disabled={!isStep1Valid}
              className={`hover:underline ${currentStep === 2 ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}
            >
              2. Keywords
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => isStep1Valid && isStep2Valid && setCurrentStep(3)}
              disabled={!isStep1Valid || !isStep2Valid}
              className={`hover:underline ${currentStep === 3 ? 'text-emerald-600 font-bold' : 'text-slate-400'}`}
            >
              3. Reply
            </button>
          </div>
        </div>
        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${(currentStep / 3) * 100}%` }}
          />
        </div>
      </div>

      {/* Validation banner */}
      {validationError && (
        <div className="px-5 py-2 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
          <button type="button" onClick={() => setValidationError(null)} className="p-0.5">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 1: WHICH POST OR REEL DO YOU WANT TO USE IN AUTOMATION?              */}
      {/* ========================================================================= */}
      {currentStep === 1 && (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              Which Post or Reel do you want to use in automation?
            </h3>
          </div>

          <div className="space-y-3">
            {/* OPTION 1: Specific Post or Reel */}
            <div
              onClick={() => setSelectionType('SPECIFIC_POST_OR_REEL')}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
                selectionType === 'SPECIFIC_POST_OR_REEL'
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Specific Post or Reel
                </span>
                {selectionType === 'SPECIFIC_POST_OR_REEL' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>

              {/* Thumbnails Row */}
              {isLoadingMedia ? (
                <div className="flex items-center justify-center py-4 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-500 mr-2" />
                  <span className="text-xs">Loading Instagram posts...</span>
                </div>
              ) : quickThumbnails.length === 0 ? (
                <div className="py-3 px-2 bg-slate-50 dark:bg-slate-850 rounded-lg text-center mb-2.5">
                  <p className="text-[11px] text-slate-500">
                    {connectedAccountUsername
                      ? `No published posts found on @${connectedAccountUsername}.`
                      : 'No posts available.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 mb-2.5">
                  {quickThumbnails.map((item) => {
                    const isItemChosen =
                      selectionType === 'SPECIFIC_POST_OR_REEL' &&
                      selectedMedia?.media_id === item.media_id;

                    return (
                      <div
                        key={item.media_id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectionType('SPECIFIC_POST_OR_REEL');
                          setSelectedMedia(item);
                        }}
                        className={`relative aspect-square rounded-lg overflow-hidden border bg-slate-100 dark:bg-slate-800 transition-all cursor-pointer group ${
                          isItemChosen
                            ? 'border-emerald-500 ring-2 ring-emerald-500 shadow-xs scale-102'
                            : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <img
                          src={item.thumbnail_url}
                          alt={item.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        {item.media_type === 'REEL' && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded bg-black/60 flex items-center justify-center text-white">
                            <Video className="w-2.5 h-2.5" />
                          </div>
                        )}
                        {isItemChosen && (
                          <div className="absolute inset-0 bg-emerald-900/30 flex items-center justify-center">
                            <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Show All Link */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectionType('SPECIFIC_POST_OR_REEL');
                  setShowAllModalOpen(true);
                }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>Show All</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              {/* Selected media preview pill */}
              {selectionType === 'SPECIFIC_POST_OR_REEL' && selectedMedia && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    Selected:
                  </span>
                  <span className="truncate flex-1 font-medium">{selectedMedia.caption || 'Media item'}</span>
                </div>
              )}
            </div>

            {/* OPTION 2: All Posts or Reels */}
            <div
              onClick={() => setSelectionType('ALL_POSTS_AND_REELS')}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
                selectionType === 'ALL_POSTS_AND_REELS'
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    All Posts or Reels
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Trigger automation when people comment on any current or future post.
                  </p>
                </div>
                {selectionType === 'ALL_POSTS_AND_REELS' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 ml-2">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
            </div>

            {/* OPTION 3: Next Post or Reel */}
            <div
              onClick={() => setSelectionType('NEXT_POST_OR_REEL')}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
                selectionType === 'NEXT_POST_OR_REEL'
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Next Post or Reel
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Applies to the next upcoming post or reel you publish on Instagram.
                  </p>
                </div>
                {selectionType === 'NEXT_POST_OR_REEL' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 ml-2">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 2: WHAT WILL START YOUR DM AUTOMATION? (Screenshot 1)                 */}
      {/* ========================================================================= */}
      {currentStep === 2 && (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              What will start your DM automation?
            </h3>
          </div>

          <div className="space-y-3">
            {/* OPTION A: Specific Keywords */}
            <div
              onClick={() => setConditionType('SPECIFIC_KEYWORDS')}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer space-y-3.5 ${
                conditionType === 'SPECIFIC_KEYWORDS'
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Specific Keywords
                </span>
                {conditionType === 'SPECIFIC_KEYWORDS' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>

              {/* 1. Comments include these Keywords */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Comments include these Keywords:
                  </span>
                  {!isAddingInclude && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsAddingInclude(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                      <span>Keyword</span>
                    </button>
                  )}
                </div>

                {/* Inline Add Input */}
                {isAddingInclude && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 p-1.5 bg-white dark:bg-slate-800 rounded-lg border border-emerald-400 dark:border-emerald-600"
                  >
                    <input
                      type="text"
                      placeholder="Type keyword and press Enter..."
                      value={includeInput}
                      onChange={(e) => setIncludeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddIncludeKeyword();
                        }
                      }}
                      className="flex-1 text-xs bg-transparent px-1.5 py-0.5 text-slate-900 dark:text-slate-100 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddIncludeKeyword}
                      className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingInclude(false);
                        setIncludeInput('');
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Included Keyword Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {includeKeywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveIncludeKeyword(idx);
                        }}
                        className="text-emerald-600 hover:text-rose-500 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {includeKeywords.length === 0 && !isAddingInclude && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      * Add at least one keyword (e.g. Price, Link).
                    </p>
                  )}
                </div>
              </div>

              {/* 2. Comments exclude these Keywords */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Comments exclude these Keywords:
                  </span>
                  {!isAddingExclude && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsAddingExclude(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                      <span>Keyword</span>
                    </button>
                  )}
                </div>

                {/* Inline Add Input */}
                {isAddingExclude && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1.5 p-1.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-600"
                  >
                    <input
                      type="text"
                      placeholder="Type keyword to exclude..."
                      value={excludeInput}
                      onChange={(e) => setExcludeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddExcludeKeyword();
                        }
                      }}
                      className="flex-1 text-xs bg-transparent px-1.5 py-0.5 text-slate-900 dark:text-slate-100 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleAddExcludeKeyword}
                      className="px-2 py-0.5 bg-slate-700 hover:bg-slate-800 text-white rounded text-[11px] font-semibold"
                    >
                      Add
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingExclude(false);
                        setExcludeInput('');
                      }}
                      className="p-1 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Excluded Keyword Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {excludeKeywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      <span>{kw}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveExcludeKeyword(idx);
                        }}
                        className="text-slate-400 hover:text-rose-500 transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {excludeKeywords.length === 0 && !isAddingExclude && (
                    <span className="text-[11px] text-slate-400 italic">None</span>
                  )}
                </div>
              </div>

              {/* Note (Screenshot 1) */}
              <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-1 leading-relaxed">
                Keywords are not case-sensitive, e.g. "Hello" and "hello" are recognised as the same.
              </p>
            </div>

            {/* OPTION B: Any Comment */}
            <div
              onClick={() => setConditionType('ANY_COMMENT')}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
                conditionType === 'ANY_COMMENT'
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Any comment
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Start automation when people comment anything on your post or reel.
                  </p>
                </div>
                {conditionType === 'ANY_COMMENT' && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 ml-2">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STEP 3: WOULD YOU LIKE TO SET UP PUBLIC REPLY IN THE FEED? (Screenshot 2) */}
      {/* ========================================================================= */}
      {currentStep === 3 && (
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              Would you like to set up Public Reply in the feed?
            </h3>
          </div>

          <div className="space-y-3">
            {/* OPTION A: Yes, random multiple replies */}
            <div
              onClick={() => setPublicReplyEnabled(true)}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer space-y-3 ${
                publicReplyEnabled
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Yes, random multiple replies
                </span>
                {publicReplyEnabled && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>

              {/* Reply message input cards (Screenshot 2) */}
              <div className="space-y-2.5">
                {replies.map((reply, idx) => (
                  <div
                    key={idx}
                    onClick={(e) => e.stopPropagation()}
                    className="relative group bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500/20 transition-all shadow-2xs"
                  >
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={reply}
                      placeholder={`Reply #${idx + 1} (e.g. Check your inbox! 📩)`}
                      onChange={(e) => handleUpdateReplyText(idx, e.target.value)}
                      className="w-full text-xs bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none resize-none leading-relaxed"
                    />

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-750 text-[10px] text-slate-400">
                      <span>{reply.length} / 300</span>
                      {replies.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReply(idx)}
                          className="text-slate-400 hover:text-rose-500 transition-colors p-0.5"
                          title="Delete reply"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {/* + New Replies button (Screenshot 2) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPublicReplyEnabled(true);
                    handleAddReplyField();
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>+ New Replies</span>
                </button>
              </div>
            </div>

            {/* OPTION B: No */}
            <div
              onClick={() => setPublicReplyEnabled(false)}
              className={`rounded-xl border p-3.5 transition-all duration-150 cursor-pointer ${
                !publicReplyEnabled
                  ? 'border-emerald-500 bg-emerald-50/10 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    No
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Do not post a public comment reply under the user's comment.
                  </p>
                </div>
                {!publicReplyEnabled && (
                  <div className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 ml-2">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FIXED BOTTOM NAVIGATION AREA (Screenshot 1 & 2)                           */}
      {/* ========================================================================= */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 flex items-center justify-between gap-3">
        {/* Back navigation button */}
        <button
          type="button"
          onClick={() => {
            if (currentStep === 3) setCurrentStep(2);
            else if (currentStep === 2) setCurrentStep(1);
            else onBack();
          }}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors shadow-2xs"
          title="Go back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Primary action: Continue (for Step 1 & 2) or Save (for Step 3) */}
        {currentStep === 1 && (
          <button
            type="button"
            onClick={handleContinueStep1}
            disabled={!isStep1Valid}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
              isStep1Valid
                ? 'bg-[#0090FF] hover:bg-[#0080E6] text-white hover:shadow-md active:scale-[0.99]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200 dark:border-slate-700'
            }`}
          >
            <span>Continue</span>
          </button>
        )}

        {currentStep === 2 && (
          <button
            type="button"
            onClick={handleContinueStep2}
            disabled={!isStep2Valid}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
              isStep2Valid
                ? 'bg-[#0090FF] hover:bg-[#0080E6] text-white hover:shadow-md active:scale-[0.99]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200 dark:border-slate-700'
            }`}
          >
            <span>Continue</span>
          </button>
        )}

        {currentStep === 3 && (
          <button
            type="button"
            onClick={handleFinalSave}
            disabled={!isStep3Valid}
            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 ${
              isStep3Valid
                ? 'bg-[#0090FF] hover:bg-[#0080E6] text-white hover:shadow-md active:scale-[0.99]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200 dark:border-slate-700'
            }`}
          >
            {isSavedFeedback ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved</span>
              </>
            ) : (
              <span>Save</span>
            )}
          </button>
        )}
      </div>

      {/* Full Media Selection Modal */}
      <MediaSelectionModal
        isOpen={showAllModalOpen}
        onClose={() => setShowAllModalOpen(false)}
        onSelectMedia={(media) => {
          setSelectedMedia(media);
          setSelectionType('SPECIFIC_POST_OR_REEL');
        }}
        selectedMediaId={selectedMedia?.media_id}
        connectedAccountUsername={connectedAccountUsername}
      />
    </div>
  );
};
