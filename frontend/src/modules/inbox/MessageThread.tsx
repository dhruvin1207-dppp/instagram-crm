import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import {
  Send,
  Image as ImageIcon,
  Check,
  CheckCheck,
  AlertCircle,
  Clock,
  Sparkles,
  Info,
  LayoutTemplate,
} from 'lucide-react';
import { Conversation, Message } from '../../types';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { getSocket, joinConversationRoom, leaveConversationRoom } from '../../lib/socket';
import { formatDateTime, cn } from '../../lib/utils';

export interface MessageThreadProps {
  conversation: Conversation;
  onConversationUpdated: (updated: Conversation) => void;
  onToggleDetails?: () => void;
  isDetailsOpen?: boolean;
}

// Ensure each message object has a guaranteed valid string _id and consistent fields
const normalizeMessage = (raw: any, fallbackIndex?: number): Message => {
  const doc = raw?._doc || raw;
  const resolvedId =
    doc?._id ||
    doc?.id ||
    doc?.instagramMessageId ||
    `msg_${Date.now()}_${fallbackIndex ?? Math.random().toString(36).substring(2, 9)}`;

  return {
    ...doc,
    _id: String(resolvedId),
    conversationId: String(doc?.conversationId || doc?.conversation?._id || ''),
    text: doc?.text ?? '',
    senderType: doc?.senderType || (raw?.senderType ? raw.senderType : 'contact'),
    deliveryStatus: doc?.deliveryStatus || 'sent',
    sentAt: doc?.sentAt || new Date().toISOString(),
    attachments: Array.isArray(doc?.attachments) ? doc.attachments : [],
  };
};

export const MessageThread: React.FC<MessageThreadProps> = ({
  conversation,
  onConversationUpdated,
  onToggleDetails,
  isDetailsOpen = false,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [totalMessages, setTotalMessages] = useState(0);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const isPrependingRef = useRef(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isInitialLoadRef = useRef(true);

  const contact = conversation.contactId;

  // Check 24-hour Instagram standard messaging window
  const replyWindowExpires = conversation.replyWindowExpiresAt
    ? new Date(conversation.replyWindowExpiresAt).getTime()
    : null;
  const isWindowActive = replyWindowExpires ? replyWindowExpires > Date.now() : true;

  const scrollToBottom = (smooth = false) => {
    const el = messagesContainerRef.current;
    if (el) {
      if (smooth) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
  };

  // Helper to deduplicate messages by ID and content signature
  const deduplicateMessages = (list: Message[]): Message[] => {
    const seenIds = new Set<string>();
    const seenContent = new Set<string>();
    const result: Message[] = [];

    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!raw) continue;
      const m = normalizeMessage(raw, i);

      if (m._id && seenIds.has(m._id)) continue;
      if (m.instagramMessageId && seenIds.has(m.instagramMessageId)) continue;

      if (m.text && m.text.trim().length > 0) {
        const timeBucket = m.sentAt ? Math.floor(new Date(m.sentAt).getTime() / 8000) : 0;
        const contentKey = `${m.senderType}_${m.text}_${timeBucket}`;
        if (seenContent.has(contentKey)) continue;
        seenContent.add(contentKey);
      }

      if (m._id) seenIds.add(m._id);
      if (m.instagramMessageId) seenIds.add(m.instagramMessageId);
      result.push(m);
    }
    return result;
  };

  // Load message thread
  const fetchMessages = async () => {
    try {
      setIsLoading(true);
      const res = await api.get(`/conversations/${conversation._id}/messages?page=1&limit=50`);
      const rawList: any[] = res.data?.data || [];
      const meta = res.data?.meta;
      const normalizedList = Array.isArray(rawList)
        ? rawList.map((m, idx) => normalizeMessage(m, idx))
        : [];
      setMessages(deduplicateMessages(normalizedList));
      setPage(1);
      setHasMoreOlder(Boolean(meta?.hasMore));
      setTotalMessages(meta?.total || 0);
    } catch (err: any) {
      console.error('Failed to load messages:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Load older messages when user requests them
  const loadEarlierMessages = async () => {
    if (isLoadingOlder || !hasMoreOlder) return;
    try {
      setIsLoadingOlder(true);
      isPrependingRef.current = true;
      const nextPage = page + 1;
      const res = await api.get(
        `/conversations/${conversation._id}/messages?page=${nextPage}&limit=50`
      );
      const rawList: any[] = res.data?.data || [];
      const meta = res.data?.meta;
      const normalizedList = Array.isArray(rawList)
        ? rawList.map((m, idx) => normalizeMessage(m, idx))
        : [];

      setMessages((prev) => deduplicateMessages([...normalizedList, ...prev]));
      setPage(nextPage);
      setHasMoreOlder(Boolean(meta?.hasMore));
      setTotalMessages(meta?.total || 0);
    } catch (err: any) {
      console.error('Failed to load earlier messages:', err);
      isPrependingRef.current = false;
    } finally {
      setIsLoadingOlder(false);
    }
  };

  useEffect(() => {
    isInitialLoadRef.current = true;
    setPage(1);
    setHasMoreOlder(false);
    setTotalMessages(0);
    fetchMessages();
    joinConversationRoom(conversation._id);

    const socket = getSocket();
    const handleNewMessage = (rawMsg: any) => {
      if (!rawMsg) return;
      const newMsg = normalizeMessage(rawMsg);

      // Discard blank ghost messages with no text and no attachments
      if (!newMsg.text?.trim() && (!newMsg.attachments || newMsg.attachments.length === 0)) {
        return;
      }

      const targetConvId = String(conversation._id || (conversation as any).id || '');
      const incomingConvId = String(newMsg.conversationId || '');

      if (incomingConvId && targetConvId && incomingConvId !== targetConvId) {
        return;
      }

      setMessages((prev) => {
        // Safely check if replacing an optimistic message
        const optimisticIndex = prev.findIndex(
          (m) =>
            Boolean(m?._id && String(m._id).startsWith('temp_')) &&
            m.text === newMsg.text &&
            m.senderType === newMsg.senderType
        );
        if (optimisticIndex !== -1) {
          const next = [...prev];
          next[optimisticIndex] = newMsg;
          return deduplicateMessages(next);
        }

        // Avoid duplicate by _id, mid, or identical content within 8s
        const timeBucket = newMsg.sentAt ? Math.floor(new Date(newMsg.sentAt).getTime() / 8000) : 0;
        const isDuplicate = prev.some((m) => {
          if (m?._id && newMsg._id && String(m._id) === String(newMsg._id)) return true;
          if (
            m?.instagramMessageId &&
            newMsg.instagramMessageId &&
            m.instagramMessageId === newMsg.instagramMessageId
          ) {
            return true;
          }
          if (!newMsg.text || !newMsg.text.trim()) return false;
          const mTimeBucket = m.sentAt ? Math.floor(new Date(m.sentAt).getTime() / 8000) : 0;
          return (
            m.senderType === newMsg.senderType &&
            m.text === newMsg.text &&
            mTimeBucket === timeBucket
          );
        });

        if (isDuplicate) return prev;
        return deduplicateMessages([...prev, newMsg]);
      });
      scrollToBottom(true);
    };

    socket.on('message:new', handleNewMessage);

    const handleMessageRead = (data: { conversationId: string; mid?: string }) => {
      const convId = String(conversation._id || (conversation as any).id || '');
      if (!data?.conversationId || String(data.conversationId) === convId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderType === 'user' ? { ...m, deliveryStatus: 'read' as const } : m
          )
        );
      }
    };

    socket.on('message:read', handleMessageRead);

    const handleMessagesCleared = (data: { conversationId: string }) => {
      const convId = String(conversation._id || (conversation as any).id || '');
      if (!data?.conversationId || String(data.conversationId) === convId) {
        setMessages([]);
        setTotalMessages(0);
        setHasMoreOlder(false);
      }
    };

    socket.on('conversation:messages-cleared', handleMessagesCleared);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:read', handleMessageRead);
      socket.off('conversation:messages-cleared', handleMessagesCleared);
      leaveConversationRoom(conversation._id);
    };
  }, [conversation._id]);

  // Periodic background sync while outgoing messages are pending 'read'
  // Guarantees status updates instantly by itself without the user having to refresh
  useEffect(() => {
    const hasPendingRead = messages.some(
      (m) => m.senderType === 'user' && m.deliveryStatus !== 'read' && m.deliveryStatus !== 'failed'
    );
    if (!hasPendingRead) return;

    const intervalId = setInterval(async () => {
      try {
        const res = await api.get(`/conversations/${conversation._id}/messages`);
        const rawServerMessages = res.data?.data;
        if (!Array.isArray(rawServerMessages)) return;
        const serverMessages: Message[] = rawServerMessages.map((sm, i) =>
          normalizeMessage(sm, i)
        );
        setMessages((prev) => {
          const statusMap = new Map(
            serverMessages
              .filter((sm) => sm?._id)
              .map((sm) => [String(sm._id), sm.deliveryStatus])
          );
          let hasDiff = false;
          const next = prev.map((m) => {
            if (!m?._id) return m;
            const serverStatus = statusMap.get(String(m._id));
            if (serverStatus && serverStatus !== m.deliveryStatus) {
              hasDiff = true;
              return { ...m, deliveryStatus: serverStatus };
            }
            return m;
          });
          return hasDiff ? next : prev;
        });
      } catch {
        // silent
      }
    }, 3000);

    return () => clearInterval(intervalId);
  }, [conversation._id, messages]);

  useLayoutEffect(() => {
    if (isPrependingRef.current) {
      isPrependingRef.current = false;
      return;
    }

    if (isInitialLoadRef.current) {
      if (!isLoading && messages.length > 0) {
        // Instantly position directly at the bottom without any animated sliding or jumping
        scrollToBottom(false);
        requestAnimationFrame(() => {
          scrollToBottom(false);
        });
        isInitialLoadRef.current = false;
      }
    } else {
      // Smooth scroll for subsequent sent or incoming live messages
      scrollToBottom(true);
    }
  }, [messages, isLoading]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;

    const messageText = inputText.trim();
    setInputText('');
    setSendError(null);
    setIsSending(true);

    // Optimistic message representation
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const optimisticMessage: Message = {
      _id: tempId,
      workspaceId: conversation.workspaceId,
      instagramAccountId:
        (conversation.instagramAccountId as any)?._id ||
        (conversation.instagramAccountId as any)?.id ||
        '',
      conversationId: conversation._id,
      contactId: contact?._id || (contact as any)?.id || '',
      senderType: 'user',
      messageType: 'text',
      text: messageText,
      attachments: [],
      deliveryStatus: 'sending',
      sentAt: new Date().toISOString(),
      isEcho: false,
    };

    setMessages((prev) => [...prev, optimisticMessage]);
    scrollToBottom(true);

    try {
      const res = await api.post(`/conversations/${conversation._id}/messages`, {
        text: messageText,
      });

      const rawConfirmed = res.data?.data;
      if (rawConfirmed) {
        const confirmedMsg = normalizeMessage(rawConfirmed);
        // Replace optimistic message with confirmed, or remove temp if socket already added it
        setMessages((prev) => {
          const alreadyAddedBySocket = prev.some(
            (m) => m?._id && confirmedMsg?._id && String(m._id) === String(confirmedMsg._id)
          );
          if (alreadyAddedBySocket) {
            return prev.filter((m) => m?._id !== tempId);
          }
          return prev.map((m) => {
            if (m?._id === tempId) {
              const isAlreadyRead = m.deliveryStatus === 'read';
              return {
                ...confirmedMsg,
                deliveryStatus: isAlreadyRead ? 'read' : confirmedMsg.deliveryStatus,
              };
            }
            return m;
          });
        });
      }
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Failed to send reply to Instagram.';
      setSendError(errMsg);
      // Mark optimistic message as failed
      setMessages((prev) =>
        prev.map((m) =>
          m?._id === tempId ? { ...m, deliveryStatus: 'failed', failureReason: errMsg } : m
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface-subtle/30 dark:bg-slate-950 select-none">
      {/* Thread Header */}
      <div className="h-16 px-5 border-b border-charcoal-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onToggleDetails}
          title="Click to view contact information"
          className="flex items-center gap-3 text-left p-1.5 -ml-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-slate-800/70 transition-colors group cursor-pointer focus:outline-none"
        >
          <Avatar
            src={contact?.profilePictureUrl}
            name={contact?.username || 'User'}
            username={contact?.username}
            size="md"
            withGradientRing
          />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-charcoal-900 dark:text-white group-hover:text-brand-pink transition-colors">
                @{contact?.username || 'instagram_user'}
              </h3>
              {contact?.fullName && (
                <span className="text-xs text-charcoal-500 hidden sm:inline">
                  ({contact.fullName})
                </span>
              )}
              <Badge variant={conversation.status === 'open' ? 'success' : 'neutral'} size="sm">
                {conversation.status}
              </Badge>
            </div>
            <p className="text-[11px] text-charcoal-400">
              Connected via @{conversation.instagramAccountId?.accountName || 'Official IG'}
            </p>
          </div>
        </button>

        {/* 24-Hour Messaging Window Indicator & Info Action Button */}
        <div className="flex items-center gap-2">
          {isWindowActive ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <Clock className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>Standard 24h Window Active</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
              <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
              <span>24h Reply Window Expired</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleDetails}
            title={isDetailsOpen ? 'Hide contact details' : 'View contact details'}
            className={cn(
              'p-2 rounded-xl border transition-all cursor-pointer',
              isDetailsOpen
                ? 'bg-brand-pink/10 border-brand-pink/30 text-brand-pink'
                : 'border-charcoal-200 dark:border-slate-700 text-charcoal-500 hover:text-charcoal-900 hover:bg-gray-100 dark:hover:bg-slate-800 dark:text-slate-400'
            )}
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Error alert if send failed */}
      {sendError && (
        <div className="px-5 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{sendError}</span>
          </div>
          <button
            onClick={() => setSendError(null)}
            className="text-[10px] uppercase font-bold text-rose-600 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Message Chat Bubbles */}
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {isLoading ? (
          <div className="space-y-4 py-8">
            <div className="flex gap-2 max-w-sm">
              <div className="w-8 h-8 rounded-full bg-charcoal-200 animate-pulse shrink-0" />
              <div className="h-12 w-48 rounded-2xl bg-charcoal-100 animate-pulse" />
            </div>
            <div className="flex justify-end">
              <div className="h-12 w-56 rounded-2xl bg-charcoal-200 animate-pulse" />
            </div>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-12 text-xs text-charcoal-400">
            No messages in this conversation thread yet.
          </div>
        ) : (
          <>
            {hasMoreOlder && (
              <div className="flex justify-center pb-2">
                <button
                  type="button"
                  onClick={loadEarlierMessages}
                  disabled={isLoadingOlder}
                  className="px-3.5 py-1.5 rounded-full text-xs font-medium text-charcoal-700 dark:text-slate-300 bg-charcoal-100 dark:bg-slate-800 hover:bg-charcoal-200 dark:hover:bg-slate-700 border border-charcoal-200/80 dark:border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  {isLoadingOlder ? (
                    <>
                      <Clock className="w-3.5 h-3.5 animate-spin text-brand-pink" />
                      <span>Loading earlier messages...</span>
                    </>
                  ) : (
                    <span>
                      Load earlier messages
                      {totalMessages > messages.length
                        ? ` (${totalMessages - messages.length} older)`
                        : ''}
                    </span>
                  )}
                </button>
              </div>
            )}
            {messages.map((msg, idx) => {
            const hasText = Boolean(msg.text && msg.text.trim());
            const hasAttachments = Boolean(msg.attachments && msg.attachments.length > 0);
            if (!hasText && !hasAttachments) {
              return null;
            }

            const isUser = msg.senderType === 'user';
            const msgKey =
              msg._id ||
              (msg as any).id ||
              msg.instagramMessageId ||
              `msg-${idx}-${msg.sentAt || ''}`;

            return (
              <div
                key={msgKey}
                className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}
              >
                <div
                  className={cn(
                    'max-w-[78%] sm:max-w-md rounded-2xl px-4 py-2.5 shadow-subtle text-xs leading-relaxed break-words',
                    isUser
                      ? 'bg-charcoal-900 text-white dark:bg-slate-100 dark:text-charcoal-900 rounded-br-xs'
                      : 'bg-white dark:bg-slate-800 text-charcoal-800 dark:text-slate-100 border border-charcoal-200/70 dark:border-slate-700 rounded-bl-xs'
                  )}
                >
                  {/* Text content */}
                  {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}

                  {/* Attachment if present */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {msg.attachments.map((att, attIdx) => (
                        <div
                          key={att.url ? `${att.url}-${attIdx}` : `att-${msgKey}-${attIdx}`}
                          className="rounded-xl overflow-hidden border border-black/10"
                        >
                          {att.type === 'image' && att.url ? (
                            <img
                              src={att.url}
                              alt="Instagram attachment"
                              className="max-h-48 w-full object-cover"
                            />
                          ) : att.type === 'template' ? (
                            <div className="p-3 bg-charcoal-50 dark:bg-slate-700/60 rounded-xl space-y-1.5 text-left">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-pink">
                                <LayoutTemplate className="w-3.5 h-3.5" />
                                <span>{att.title || 'Interactive Template'}</span>
                              </div>
                              {att.payload?.generic?.elements?.[0]?.subtitle && (
                                <p className="text-[11px] text-charcoal-500 dark:text-slate-300">
                                  {att.payload.generic.elements[0].subtitle}
                                </p>
                              )}
                              {att.url ? (
                                <a
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs text-brand-pink underline inline-block pt-1"
                                >
                                  Open Link
                                </a>
                              ) : null}
                            </div>
                          ) : att.url ? (
                            <a
                              href={att.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs underline block p-2"
                            >
                              {att.title || 'View Attachment'}
                            </a>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Message Timestamp & Status */}
                <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px] text-charcoal-400">
                  <span>{formatDateTime(msg.sentAt)}</span>
                  {isUser && (
                    <span className="inline-flex items-center gap-1">
                      {msg.deliveryStatus === 'sending' && (
                        <span className="inline-flex items-center gap-1 text-charcoal-400" title="Sending...">
                          <Clock className="w-2.5 h-2.5 animate-spin" />
                          <span>Sending</span>
                        </span>
                      )}
                      {msg.deliveryStatus === 'sent' && (
                        <span className="inline-flex items-center gap-0.5 text-charcoal-400" title="Sent to Instagram">
                          <Check className="w-3 h-3 text-charcoal-400" />
                          <span>Sent</span>
                        </span>
                      )}
                      {msg.deliveryStatus === 'delivered' && (
                        <span className="inline-flex items-center gap-0.5 text-charcoal-400" title="Delivered">
                          <CheckCheck className="w-3 h-3 text-charcoal-400" />
                          <span>Delivered</span>
                        </span>
                      )}
                      {msg.deliveryStatus === 'read' && (
                        <span
                          className="inline-flex items-center gap-1 text-[#0095F6] dark:text-sky-400 font-semibold"
                          title="Seen by recipient"
                        >
                          <CheckCheck className="w-3.5 h-3.5 text-[#0095F6] dark:text-sky-400 stroke-[2.5]" />
                          <span>Seen</span>
                        </span>
                      )}
                      {msg.deliveryStatus === 'failed' && (
                        <span
                          className="text-rose-500 font-semibold flex items-center gap-0.5 cursor-help"
                          title={msg.failureReason || 'Delivery failed via Meta Graph API'}
                        >
                          <AlertCircle className="w-2.5 h-2.5" /> Failed
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {/* Failure explanation with actionable fix */}
                {msg.deliveryStatus === 'failed' && msg.failureReason && (
                  <div className="max-w-[85%] mt-1 px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/40 text-[10.5px] text-rose-700 dark:text-rose-300 flex items-start gap-1.5 leading-snug">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                    <div>
                      {msg.failureReason.includes('Outside of Instagram App') || msg.failureReason.includes('(#200)') ? (
                        <span>
                          <strong>Instagram Action Needed:</strong> In the Instagram phone app for <strong>@{conversation.instagramAccountId?.accountName || 'your account'}</strong>, go to <em>Settings &rarr; Messages and story replies &rarr; Connected tools</em> and turn ON <strong>&quot;Allow access to messages&quot;</strong>.
                        </span>
                      ) : msg.failureReason.includes('window') || msg.failureReason.includes('24') ? (
                        <span>
                          <strong>24-Hour Window Expired:</strong> Instagram policy allows replies only within 24 hours of the contact&apos;s last message. Ask the user to send a new message on Instagram to reopen the window.
                        </span>
                      ) : (
                        <span>{msg.failureReason}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer Area */}
      <div className="p-3.5 bg-white dark:bg-slate-900 border-t border-charcoal-200/80 dark:border-slate-800 shrink-0">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type your official Instagram reply..."
            disabled={isSending}
            className="flex-1 bg-gray-50 dark:bg-slate-800 border border-charcoal-200 dark:border-slate-700 text-charcoal-900 dark:text-white rounded-xl px-4 py-2.5 text-xs placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-brand-pink/30 focus:border-brand-pink transition-colors disabled:opacity-60"
          />

          <Button
            type="submit"
            variant="brand"
            size="md"
            disabled={!inputText.trim() || isSending}
            isLoading={isSending}
            rightIcon={<Send className="w-3.5 h-3.5" />}
          >
            Send
          </Button>
        </form>

        <div className="flex items-center justify-between mt-2 px-1 text-[10px] text-charcoal-400">
          {/* <span>Replies are securely routed via Meta Graph API v21.0</span> */}
          <span></span>
          <span>Press Enter to send</span>
        </div>
      </div>
    </div>
  );
};

