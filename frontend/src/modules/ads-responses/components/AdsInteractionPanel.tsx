import React, { useState } from 'react';
import {
  MessageSquare,
  MessageCircle,
  ExternalLink,
  Send,
  Lock,
  Globe,
  Clock,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Info,
  CornerDownRight,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  InstagramAdResponseItem,
  PrivateReplyEligibility,
} from '../types';

interface AdsInteractionPanelProps {
  item: InstagramAdResponseItem;
  commentDetails?: any;
  privateReplyEligibility?: PrivateReplyEligibility | null;
  conversationMessages: any[];
  isLoadingConversation: boolean;
  onSendPublicReply: (message: string) => Promise<void>;
  onSendPrivateReply: (text: string) => Promise<void>;
  onSendDmReply: (text: string) => Promise<void>;
}

export const AdsInteractionPanel: React.FC<AdsInteractionPanelProps> = ({
  item,
  commentDetails,
  privateReplyEligibility,
  conversationMessages,
  isLoadingConversation,
  onSendPublicReply,
  onSendPrivateReply,
  onSendDmReply,
}) => {
  // Reply mode: 'public' | 'private' | 'dm' | null
  const [activeReplyMode, setActiveReplyMode] = useState<'public' | 'private' | 'dm' | null>(
    item.interactionType === 'ad_dm' ? 'dm' : null
  );

  const [replyText, setReplyText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSend = async () => {
    if (!replyText.trim()) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (activeReplyMode === 'public') {
        await onSendPublicReply(replyText.trim());
        setReplyText('');
        setActiveReplyMode(null);
      } else if (activeReplyMode === 'private') {
        await onSendPrivateReply(replyText.trim());
        setReplyText('');
        setActiveReplyMode(null);
      } else if (activeReplyMode === 'dm') {
        await onSendDmReply(replyText.trim());
        setReplyText('');
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Failed to send reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatRemainingTime = (ms: number) => {
    if (ms <= 0) return 'Expired';
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}d ${hours % 24}h remaining`;
    return `${hours}h remaining`;
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
      {/* Interaction Header */}
      <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-pink-500 to-amber-500 p-0.5 shrink-0 shadow-2xs">
            {item.profilePictureUrl ? (
              <img
                src={item.profilePictureUrl}
                alt={item.username}
                className="w-full h-full rounded-full object-cover"
              />
            ) : (
              <div className="w-full h-full rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-xs">
                {item.username.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                @{item.username}
              </span>
              {item.customerName && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                  ({item.customerName})
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              <span>IGSID: {item.customerInstagramId}</span>
              {item.mediaId && <span>• Media ID: {item.mediaId}</span>}
            </div>
          </div>
        </div>

        {/* Post / Reel Link if available */}
        {item.mediaPermalink && (
          <a
            href={item.mediaPermalink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors shrink-0"
          >
            <span>View Post</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* 1. Comment Interaction View */}
        {item.interactionType === 'ad_comment' && (
          <div className="space-y-3">
            {/* Original Comment Card */}
            <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-pink-600 dark:text-pink-400 uppercase tracking-wider flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5" />
                  Original Ad Comment
                </span>
                <span className="text-[10px] text-slate-400">
                  {new Date(item.createdAt).toLocaleString()}
                </span>
              </div>

              <p className="text-sm text-slate-900 dark:text-slate-100 font-medium leading-relaxed bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 shadow-2xs">
                "{item.originalComment || 'Price please?'}"
              </p>

              {/* Status Tags */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {item.publicReplySentAt && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3 h-3" />
                    Public Reply Sent
                  </span>
                )}
                {item.privateReplySentAt ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
                    <Lock className="w-3 h-3" />
                    Private Reply Sent ({new Date(item.privateReplySentAt).toLocaleDateString()})
                  </span>
                ) : privateReplyEligibility?.eligible ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                    <Clock className="w-3 h-3" />
                    Private Reply Eligible ({formatRemainingTime(privateReplyEligibility.remainingMs)})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                    <Lock className="w-3 h-3" />
                    {privateReplyEligibility?.reason || 'Private Reply Ineligible'}
                  </span>
                )}
              </div>
            </div>

            {/* Existing Public Replies List */}
            {commentDetails?.publicReplies && commentDetails.publicReplies.length > 0 && (
              <div className="space-y-2 pl-4 border-l-2 border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  Public Replies ({commentDetails.publicReplies.length}):
                </span>
                {commentDetails.publicReplies.map((reply: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                        <CornerDownRight className="w-3 h-3" />
                        You replied publicly
                      </span>
                      <span>{new Date(reply.repliedAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200">{reply.message}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Private Reply Content if Sent */}
            {item.privateReplyText && (
              <div className="p-3.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/60 space-y-1">
                <div className="flex items-center justify-between text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                  <span className="flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Private DM Sent to Commenter
                  </span>
                  <span>{new Date(item.privateReplySentAt!).toLocaleString()}</span>
                </div>
                <p className="text-xs text-slate-800 dark:text-slate-200">{item.privateReplyText}</p>
              </div>
            )}

            {/* Action Buttons for Comment */}
            {!activeReplyMode && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveReplyMode('public')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 shadow-2xs transition-all cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Reply Publicly</span>
                </button>

                <button
                  type="button"
                  disabled={!privateReplyEligibility?.eligible}
                  onClick={() => setActiveReplyMode('private')}
                  title={privateReplyEligibility?.reason || 'Send Private DM to commenter'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border shadow-2xs transition-all cursor-pointer ${
                    privateReplyEligibility?.eligible
                      ? 'border-purple-300 dark:border-purple-700 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-400 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Reply Privately</span>
                  {privateReplyEligibility?.eligible && (
                    <span className="text-[10px] px-1.5 py-0.2 bg-purple-200 dark:bg-purple-900 rounded font-bold">
                      7d
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 2. Direct Message Conversation View */}
        {item.interactionType === 'ad_dm' && (
          <div className="space-y-3">
            {/* Ad Referral Header Banner */}
            <div className="p-3 rounded-xl bg-purple-50/50 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/50 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                <span className="font-semibold text-purple-800 dark:text-purple-300 truncate">
                  Referral from: {item.adName || 'Instagram Sponsored Ad'}
                </span>
              </div>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold shrink-0">
                Verified Ad DM
              </span>
            </div>

            {/* DM Message Bubbles */}
            {isLoadingConversation ? (
              <div className="space-y-2 py-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className="h-9 w-48 bg-slate-100 dark:bg-slate-800 rounded-2xl animate-pulse" />
                  </div>
                ))}
              </div>
            ) : conversationMessages.length > 0 ? (
              <div className="space-y-2.5 py-2">
                {conversationMessages.map((msg: any) => {
                  const isUser = msg.senderType === 'user';
                  return (
                    <div
                      key={msg._id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[75%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                          isUser
                            ? 'bg-blue-600 text-white rounded-br-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-xs'
                        }`}
                      >
                        <p>{msg.text || (msg.attachments?.length ? '[Attachment]' : '')}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5 px-1">
                        {new Date(msg.sentAt || msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-xs">
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Initial Message:
                </p>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  "{item.firstMessage || 'I am interested in your advertisement'}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* 3. Story Interaction View */}
        {item.interactionType === 'ad_story_interaction' && (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Instagram Story Interaction
              </span>
              <p className="text-xs text-slate-800 dark:text-slate-200">
                {item.firstMessage || 'Customer responded to or mentioned your Instagram Story Ad.'}
              </p>
              <div className="text-[10px] text-slate-400">
                Story ID: {item.storyId || 'Current active story'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Reply Composer Bar */}
      {activeReplyMode && (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          {/* Active Mode Header */}
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1.5">
              {activeReplyMode === 'public' && (
                <span className="text-blue-600 dark:text-blue-400 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" />
                  Replying publicly to comment...
                </span>
              )}
              {activeReplyMode === 'private' && (
                <span className="text-purple-600 dark:text-purple-400 flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" />
                  Sending private DM reply to commenter (1 time limit)...
                </span>
              )}
              {activeReplyMode === 'dm' && (
                <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Replying via Instagram Direct Message...
                </span>
              )}
            </span>

            {item.interactionType === 'ad_comment' && (
              <button
                type="button"
                onClick={() => {
                  setActiveReplyMode(null);
                  setReplyText('');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-[11px]"
              >
                Cancel
              </button>
            )}
          </div>

          {/* Textarea Composer */}
          <div className="relative">
            <textarea
              rows={2}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={
                activeReplyMode === 'public'
                  ? 'Write a public comment reply...'
                  : activeReplyMode === 'private'
                  ? 'Write a private message to this commenter...'
                  : 'Type your message...'
              }
              className="w-full p-2.5 pr-12 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none shadow-2xs"
            />
            <button
              type="button"
              disabled={isSubmitting || !replyText.trim()}
              onClick={handleSend}
              className="absolute right-2 bottom-2.5 p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 transition-colors shadow-xs cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

