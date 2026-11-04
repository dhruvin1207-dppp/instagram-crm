import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  HeartHandshake,
  MessageCircle,
  AtSign,
  Sparkles,
  ExternalLink,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  Filter,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Avatar } from '../../components/ui/Avatar';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuthStore } from '../../stores/authStore';
import { useAccountStore } from '../../stores/accountStore';
import { api } from '../../lib/api';
import { formatDateTime, formatTimeAgo } from '../../lib/utils';
import { Comment, EngagementEvent } from '../../types';

export const EngagementPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();
  const { selectedAccountId } = useAccountStore();

  const [activeTab, setActiveTab] = useState('comments');
  const [selectedComment, setSelectedComment] = useState<Comment | null>(null);
  const [replyText, setReplyText] = useState('');
  const [isReplying, setIsReplying] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  // Fetch comments
  const { data: commentsData, isLoading: isCommentsLoading } = useQuery({
    queryKey: ['engagement-comments', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params: any = { limit: 50 };
      if (selectedAccountId !== 'all') params.instagramAccountId = selectedAccountId;
      const res = await api.get('/engagement/comments', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  // Fetch mentions / events
  const { data: eventsData, isLoading: isEventsLoading } = useQuery({
    queryKey: ['engagement-events', currentWorkspace?.id, selectedAccountId],
    queryFn: async () => {
      const params: any = { limit: 50 };
      if (selectedAccountId !== 'all') params.instagramAccountId = selectedAccountId;
      const res = await api.get('/engagement/events', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const comments: Comment[] = commentsData || [];
  const events: EngagementEvent[] = eventsData || [];

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComment || !replyText.trim() || isReplying) return;

    setIsReplying(true);
    setReplyError(null);

    try {
      await api.post(`/engagement/comments/${selectedComment._id}/reply`, {
        message: replyText.trim(),
      });
      queryClient.invalidateQueries({ queryKey: ['engagement-comments'] });
      setSelectedComment(null);
      setReplyText('');
    } catch (err: any) {
      setReplyError(err.response?.data?.message || 'Failed to post reply to Instagram.');
    } finally {
      setIsReplying(false);
    }
  };

  const tabs = [
    { id: 'comments', label: 'Post & Reel Comments', count: comments.length },
    { id: 'mentions', label: 'Mentions & Tags', count: events.filter((e) => e.eventType === 'mention').length },
    { id: 'activity', label: 'Activity Feed', count: events.length },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-charcoal-200/60 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold text-charcoal-900 dark:text-white tracking-tight flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-brand-pink" />
            Instagram Engagement
          </h1>
          <p className="text-xs text-charcoal-500 dark:text-slate-400 mt-0.5">
            Monitor and respond to comments, mentions, and interactions across connected accounts.
          </p>
        </div>

        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* Tab 1: Comments */}
      {activeTab === 'comments' && (
        <div className="space-y-4">
          {isCommentsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : comments.length === 0 ? (
            <EmptyState
              icon={<MessageCircle className="w-6 h-6" />}
              title="No comments recorded"
              description="Comments left on your Instagram Posts and Reels will be synchronized here via Webhooks."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {comments.map((comment) => (
                <Card key={comment._id} className="flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={comment.from?.username} size="sm" withGradientRing />
                        <div>
                          <span className="font-bold text-xs text-charcoal-900 dark:text-white">
                            @{comment.from?.username}
                          </span>
                          <span className="text-[10px] text-charcoal-400 block">
                            via @{comment.instagramAccountId?.username}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Badge
                          variant={comment.replyStatus === 'replied' ? 'success' : 'warning'}
                          size="sm"
                        >
                          {comment.replyStatus}
                        </Badge>
                        <span className="text-[10px] text-charcoal-400">
                          {formatTimeAgo(comment.postedAt)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-charcoal-800 dark:text-slate-200 leading-relaxed bg-gray-50 dark:bg-slate-800/50 p-3 rounded-xl border border-charcoal-100 dark:border-slate-800">
                      "{comment.text}"
                    </p>

                    {comment.replyText && (
                      <div className="mt-2.5 pl-3 border-l-2 border-brand-pink text-xs">
                        <span className="text-[10px] text-charcoal-400 font-semibold block">
                          Your reply:
                        </span>
                        <p className="text-charcoal-700 dark:text-slate-300 italic">
                          "{comment.replyText}"
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-charcoal-100 dark:border-slate-800">
                    <span className="text-[11px] text-charcoal-400 font-mono">
                      Media ID: {comment.mediaId?.slice(-8) || 'Post'}
                    </span>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/inbox?search=${comment.from?.username}`)}
                        className="text-xs"
                      >
                        Send DM
                      </Button>
                      <Button
                        variant="brand"
                        size="sm"
                        onClick={() => {
                          setSelectedComment(comment);
                          setReplyText('');
                        }}
                        className="text-xs"
                      >
                        Reply on Post
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Mentions */}
      {activeTab === 'mentions' && (
        <div className="space-y-4">
          {events.filter((e) => e.eventType === 'mention').length === 0 ? (
            <EmptyState
              icon={<AtSign className="w-6 h-6" />}
              title="No mentions found"
              description="When other users mention your connected Instagram handle in posts, stories, or comments, they will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events
                .filter((e) => e.eventType === 'mention')
                .map((event) => (
                  <Card key={event._id} className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Avatar name={event.actor?.username} size="sm" withGradientRing />
                        <span className="font-bold text-xs text-charcoal-900 dark:text-white">
                          @{event.actor?.username}
                        </span>
                      </div>
                      <span className="text-[10px] text-charcoal-400">
                        {formatTimeAgo(event.occurredAt)}
                      </span>
                    </div>

                    <p className="text-xs text-charcoal-700 dark:text-slate-300">
                      {event.contentPreview}
                    </p>

                    <div className="pt-2 flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/inbox?search=${event.actor?.username}`)}
                        className="text-xs"
                      >
                        Message in DM
                      </Button>
                    </div>
                  </Card>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Activity Feed */}
      {activeTab === 'activity' && (
        <Card className="p-0 overflow-hidden">
          <div className="divide-y divide-charcoal-100 dark:divide-slate-800">
            {events.length === 0 ? (
              <div className="py-12 text-center text-xs text-charcoal-400">
                No activity events logged yet.
              </div>
            ) : (
              events.map((event) => (
                <div key={event._id} className="p-4 flex items-center justify-between hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <div className="flex items-center gap-3">
                    <Avatar name={event.actor?.username} size="sm" withGradientRing />
                    <div>
                      <p className="text-xs text-charcoal-800 dark:text-slate-200">
                        <strong className="text-charcoal-900 dark:text-white">
                          @{event.actor?.username}
                        </strong>{' '}
                        {event.eventType === 'comment' ? 'commented on your post' : 'mentioned your brand'}
                      </p>
                      <p className="text-[11px] text-charcoal-400 mt-0.5 truncate max-w-md">
                        {event.contentPreview}
                      </p>
                    </div>
                  </div>

                  <span className="text-[10px] text-charcoal-400">
                    {formatTimeAgo(event.occurredAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* Reply Modal */}
      {selectedComment && (
        <Modal
          isOpen={Boolean(selectedComment)}
          onClose={() => setSelectedComment(null)}
          title={`Reply to @${selectedComment.from?.username}'s Comment`}
          description="Your reply will be published publicly under the Instagram post using official Meta APIs."
        >
          <form onSubmit={handlePostReply} className="space-y-4">
            {replyError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {replyError}
              </div>
            )}

            <div className="p-3 bg-gray-50 dark:bg-slate-800/60 rounded-xl border border-charcoal-100 dark:border-slate-700 text-xs">
              <span className="text-charcoal-400 text-[10px] block uppercase font-bold">
                Original Comment:
              </span>
              <p className="text-charcoal-800 dark:text-slate-200 mt-1 italic">
                "{selectedComment.text}"
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Your Public Reply
              </label>
              <textarea
                required
                rows={3}
                placeholder="Write your Instagram comment reply..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl p-3 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedComment(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="brand"
                size="sm"
                isLoading={isReplying}
                disabled={!replyText.trim() || isReplying}
                rightIcon={<Send className="w-3.5 h-3.5" />}
              >
                Post Reply on Instagram
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

