import React, { useState } from 'react';
import {
  ArrowLeft,
  Edit2,
  Check,
  ChevronDown,
  X,
  Plus,
  Clock,
  Heart,
  AlertCircle,
  Instagram,
  Info,
} from 'lucide-react';
import {
  StoryReplyTriggerConfig,
  StorySelectionType,
  StoryReplyConditionType,
  InstagramStoryItem,
} from '../types';
import { SAMPLE_INSTAGRAM_STORIES } from '../data/instagramSampleMedia';
import { useInstagramStories } from '../hooks/useInstagramContent';

interface StoryReplyConfigProps {
  initialConfig?: Partial<StoryReplyTriggerConfig>;
  onSave: (config: StoryReplyTriggerConfig) => void;
  onBack: () => void;
  connectedAccountUsername?: string | null;
}

const DELAY_OPTIONS = [
  { label: '0 sec', value: 0 },
  { label: '30 sec', value: 30 },
  { label: '1 minute', value: 60 },
  { label: '5 minutes', value: 300 },
  { label: '10 minutes', value: 600 },
];

export const StoryReplyConfig: React.FC<StoryReplyConfigProps> = ({
  initialConfig,
  onSave,
  onBack,
  connectedAccountUsername,
}) => {
  const [triggerName, setTriggerName] = useState(initialConfig?.name || 'Story Reply #1');
  const [isEditingName, setIsEditingName] = useState(false);

  // Fetch real Instagram stories from Meta API
  const { data: realStories, isLoading: isLoadingStories } = useInstagramStories();

  // Story Selection
  const [storySelection, setStorySelection] = useState<StorySelectionType>(
    initialConfig?.story_selection || 'ALL_STORIES'
  );
  const [selectedStory, setSelectedStory] = useState<InstagramStoryItem | null>(
    initialConfig?.selected_story || null
  );

  // Demo toggle for testing empty state
  const [hasSharedStories, setHasSharedStories] = useState(false);

  const activeStories: InstagramStoryItem[] =
    realStories && realStories.length > 0
      ? realStories
      : hasSharedStories
      ? SAMPLE_INSTAGRAM_STORIES
      : [];

  // Reply Condition
  const [replyCondition, setReplyCondition] = useState<StoryReplyConditionType>(
    initialConfig?.reply_condition || 'REPLY_ANY_WORD_OR_REACTION'
  );

  // Keywords
  const [keywords, setKeywords] = useState<string[]>(
    initialConfig?.keywords && initialConfig.keywords.length > 0
      ? initialConfig.keywords
      : ['Price', 'Details', 'Interested', 'Hello']
  );
  const [keywordInput, setKeywordInput] = useState('');

  // Delay
  const [delaySeconds, setDelaySeconds] = useState<number>(
    initialConfig?.delay_seconds !== undefined ? initialConfig.delay_seconds : 0
  );
  const [delayDropdownOpen, setDelayDropdownOpen] = useState(false);

  // Automatically Like Replies
  const [autoLikeReplies, setAutoLikeReplies] = useState<boolean>(
    Boolean(initialConfig?.automatically_like_replies)
  );

  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Handle keyword add
  const handleAddKeyword = () => {
    const trimmed = keywordInput.trim();
    if (!trimmed) return;

    const parts = trimmed
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const merged = Array.from(new Set([...keywords, ...parts]));
    setKeywords(merged);
    setKeywordInput('');
  };

  const handleRemoveKeyword = (indexToRemove: number) => {
    setKeywords(keywords.filter((_, i) => i !== indexToRemove));
  };

  // Save handler
  const handleSave = () => {
    setValidationError(null);

    // Validation
    if (storySelection === 'SPECIFIC_STORY' && hasSharedStories && !selectedStory) {
      setValidationError('Please select a specific story to continue.');
      return;
    }

    if (
      replyCondition === 'REPLY_SPECIFIC_WORDS_OR_REACTION' &&
      keywords.length === 0
    ) {
      setValidationError('Please enter at least one keyword for the specific reply condition.');
      return;
    }

    const finalConfig: StoryReplyTriggerConfig = {
      name: triggerName.trim() || 'Story Reply #1',
      story_selection: storySelection,
      story_id: storySelection === 'SPECIFIC_STORY' ? selectedStory?.story_id || null : null,
      selected_story: storySelection === 'SPECIFIC_STORY' ? selectedStory : null,
      reply_condition: replyCondition,
      keywords: replyCondition === 'REPLY_SPECIFIC_WORDS_OR_REACTION' ? keywords : [],
      delay_seconds: delaySeconds,
      automatically_like_replies: autoLikeReplies,
      configured: true,
    };

    onSave(finalConfig);
    setIsSavedFeedback(true);
    setTimeout(() => setIsSavedFeedback(false), 2000);
  };

  const currentDelayLabel =
    DELAY_OPTIONS.find((o) => o.value === delaySeconds)?.label || `${delaySeconds} sec`;

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      {/* Light Green Header */}
      <div className="bg-[#EBF8F2] dark:bg-emerald-950/70 border-b border-emerald-100 dark:border-emerald-900/50 p-3.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="p-1 rounded-md text-slate-700 dark:text-slate-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            title="Back to workflow"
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

      {/* Configuration Body (Independently Scrollable) */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {validationError && (
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        {/* 1. Story Selection Section (Screenshot 3 & 5) */}
        <div>
          <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 mb-1.5">
            Message will be sent when a follower replies to:
          </label>

          <div className="relative">
            <select
              value={storySelection}
              onChange={(e) => setStorySelection(e.target.value as StorySelectionType)}
              className="w-full appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 pr-9 transition-all cursor-pointer shadow-2xs"
            >
              <option value="ALL_STORIES">All Stories</option>
              <option value="SPECIFIC_STORY">Specific Story</option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Specific Story options / Empty state */}
          {storySelection === 'SPECIFIC_STORY' && (
            <div className="mt-3 p-3.5 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Select Active Story
                </span>
                {/* Demo toggle button to test "You haven't shared a story yet!" */}
                <button
                  type="button"
                  onClick={() => setHasSharedStories(!hasSharedStories)}
                  className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {hasSharedStories ? 'Simulate 0 stories' : 'Simulate active stories'}
                </button>
              </div>

              {activeStories.length === 0 ? (
                /* Empty state matching Screenshot 5 */
                <div className="text-center py-6 px-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-2 text-slate-400">
                    <Instagram className="w-5 h-5 text-rose-500 opacity-60" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    You haven't shared a story yet!
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {connectedAccountUsername
                      ? `No active stories on @${connectedAccountUsername}. Post a story on Instagram or switch to "All Stories".`
                      : 'Post a story on Instagram or switch to "All Stories".'}
                  </p>
                </div>
              ) : (
                /* Selectable stories grid */
                <div className="grid grid-cols-3 gap-2">
                  {activeStories.map((story) => {
                    const isSelected = selectedStory?.story_id === story.story_id;
                    return (
                      <div
                        key={story.story_id}
                        onClick={() => setSelectedStory(story)}
                        className={`relative aspect-[9/16] rounded-lg overflow-hidden border cursor-pointer transition-all ${
                          isSelected
                            ? 'border-emerald-500 ring-2 ring-emerald-500/30 shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                        }`}
                      >
                        <img
                          src={story.thumbnail_url}
                          alt="Story"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-1 bg-gradient-to-t from-black/80 to-transparent text-[9px] text-white text-center font-medium">
                          {story.timestamp}
                        </div>
                        {isSelected && (
                          <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Reply Condition Section (Screenshot 4) */}
        <div>
          <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 lowercase">
            and
          </span>

          <div className="relative">
            <select
              value={replyCondition}
              onChange={(e) =>
                setReplyCondition(e.target.value as StoryReplyConditionType)
              }
              className="w-full appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 pr-9 transition-all cursor-pointer shadow-2xs"
            >
              <option value="REPLY_ANY_WORD_OR_REACTION">
                Reply Contains Any Words Or Reaction
              </option>
              <option value="REPLY_SPECIFIC_WORDS_OR_REACTION">
                Reply Contains Specific Words Or Reaction
              </option>
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>

          {/* Keyword tags / chips input */}
          {replyCondition === 'REPLY_SPECIFIC_WORDS_OR_REACTION' && (
            <div className="mt-3 p-3.5 bg-slate-50 dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                Keywords & Reactions
              </label>

              {/* Keyword chips */}
              <div className="flex flex-wrap gap-1.5 min-h-[32px]">
                {keywords.map((kw, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-2xs group"
                  >
                    <span>{kw}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveKeyword(idx)}
                      className="text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              {/* Add keyword input */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Type word (e.g. Price, Deal)..."
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddKeyword();
                    }
                  }}
                  className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={handleAddKeyword}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                Trigger fires when reply contains any of these words or reactions.
              </p>
            </div>
          )}
        </div>

        {/* 3. Delay Automation Section (Screenshot 5) */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="block text-xs font-bold text-slate-900 dark:text-slate-100 mb-0.5">
            Delay automation
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
            Wait <span className="text-blue-600 dark:text-blue-400 font-semibold">{currentDelayLabel}</span> and start next steps.
          </p>

          <div className="relative">
            <select
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(Number(e.target.value))}
              className="w-full appearance-none bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 pr-9 transition-all cursor-pointer shadow-2xs"
            >
              {DELAY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* 4. Automatically Like Replies Checkbox (Screenshot 5) */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={autoLikeReplies}
              onChange={(e) => setAutoLikeReplies(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/20 transition-all cursor-pointer"
            />
            <div>
              <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors">
                Automatically like replies
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                React with ❤️ in response.
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* Fixed Bottom Save Button Area */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <button
          type="button"
          onClick={handleSave}
          className="w-full py-2.5 px-4 bg-[#0090FF] hover:bg-[#0080E6] text-white rounded-xl text-xs font-bold transition-all shadow-xs hover:shadow-md active:scale-[0.99] flex items-center justify-center gap-1.5"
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
      </div>
    </div>
  );
};

