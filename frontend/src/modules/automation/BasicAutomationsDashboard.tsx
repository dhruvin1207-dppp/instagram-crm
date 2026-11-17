import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MessageSquare,
  UserCheck,
  HelpCircle,
  Camera,
  Menu,
  MoreVertical,
  Play,
  Pause,
  Sliders,
  AlertCircle,
  ExternalLink,
  Layers,
  ArrowRight,
  CheckCircle2,
  Clock,
  Power,
  PowerOff,
  Edit3,
} from 'lucide-react';
import { api } from '../../lib/api';
import { BasicAutomation, BasicAutomationType } from './types';
import { DefaultReplyModal } from './components/DefaultReplyModal';
import { StoryMentionModal } from './components/StoryMentionModal';
import { MainMenuModal } from './components/MainMenuModal';
import { ConversationStartersPage } from './components/ConversationStartersPage';
import { useAuthStore } from '../../stores/authStore';

export const BasicAutomationsDashboard: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();

  // Active sub-page view (null = dashboard list)
  const [activeSubPage, setActiveSubPage] = useState<'conversation_starters' | null>(null);

  // Active modal targets
  const [editingDefaultReply, setEditingDefaultReply] = useState<BasicAutomation | null>(null);
  const [editingStoryMention, setEditingStoryMention] = useState<BasicAutomation | null>(null);
  const [editingMainMenu, setEditingMainMenu] = useState<BasicAutomation | null>(null);

  // Dropdown menu tracking
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setOpenDropdownId(null);
    if (openDropdownId) {
      window.addEventListener('click', handleClickOutside);
      return () => window.removeEventListener('click', handleClickOutside);
    }
  }, [openDropdownId]);

  // Fetch all basic automations
  const { data: automations = [], isLoading, refetch } = useQuery<BasicAutomation[]>({
    queryKey: ['basic-automations', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/basic-automations');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  // Toggle automation status (Activate / Deactivate)
  const handleToggle = async (item: BasicAutomation, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setOpenDropdownId(null);
    try {
      await api.post(`/basic-automations/${item._id}/toggle`, {
        enabled: !item.enabled,
      });
      refetch();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update automation state');
    }
  };

  const getAutomationByType = (type: BasicAutomationType): BasicAutomation | undefined => {
    return automations.find((a) => a.type === type);
  };

  const csAutomation = getAutomationByType('conversation_starters');
  const defaultReplyAutomation = getAutomationByType('default_reply');
  const storyMentionAutomation = getAutomationByType('story_mention');
  const mainMenuAutomation = getAutomationByType('main_menu');
  const newFollowersAutomation = getAutomationByType('new_followers');

  // If viewing Conversation Starters full page
  if (activeSubPage === 'conversation_starters' && csAutomation) {
    return (
      <ConversationStartersPage
        automation={csAutomation}
        onBack={() => setActiveSubPage(null)}
        onSaved={() => refetch()}
      />
    );
  }

  return (
    <div className="flex-1 p-8 overflow-y-auto bg-slate-50/50 dark:bg-slate-950">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Basic Automations
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Ready-made Instagram automation templates to quickly respond, guide followers, and capture leads.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading basic automations...</div>
        ) : (
          <div className="space-y-4">
            {/* 1. Default Reply */}
            {defaultReplyAutomation && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-visible flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Default Reply: send instant replies to incoming Direct Messages
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-10">
                    Send instant automated replies when someone messages your Instagram account and no
                    other keyword or automation rule matches.
                  </p>

                  <div className="pl-10 pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setEditingDefaultReply(defaultReplyAutomation)}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
                    >
                      {defaultReplyAutomation.enabled ? 'Edit' : 'Set Up'}
                    </button>

                    {/* Activate / Deactivate Toggle Switch */}
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={(e) => handleToggle(defaultReplyAutomation, e)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          defaultReplyAutomation.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        title={defaultReplyAutomation.enabled ? 'Click to Deactivate' : 'Click to Activate'}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            defaultReplyAutomation.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[11px] font-bold ${
                          defaultReplyAutomation.enabled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {defaultReplyAutomation.enabled ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {/* Three-dot dropdown */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(
                            openDropdownId === defaultReplyAutomation._id
                              ? null
                              : defaultReplyAutomation._id
                          );
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="More options"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === defaultReplyAutomation._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1.5 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs animate-in fade-in duration-100"
                        >
                          <button
                            onClick={() => {
                              setEditingDefaultReply(defaultReplyAutomation);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            <Sliders className="w-3.5 h-3.5 text-blue-500" />
                            <span>Edit Configuration</span>
                          </button>
                          <button
                            onClick={(e) => handleToggle(defaultReplyAutomation, e)}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            {defaultReplyAutomation.enabled ? (
                              <>
                                <PowerOff className="w-3.5 h-3.5 text-rose-500" />
                                <span className="text-rose-600 dark:text-rose-400">Deactivate</span>
                              </>
                            ) : (
                              <>
                                <Power className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Illustration card */}
                <div className="w-48 h-28 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-xl border border-blue-100 dark:border-blue-900/40 p-3 flex flex-col justify-between shrink-0 shadow-inner">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                    <MessageSquare className="w-3 h-3" />
                    <span>Instant Reply</span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 rounded-lg p-2 text-[9px] shadow-sm text-slate-600 dark:text-slate-300 italic truncate border border-slate-100 dark:border-slate-700">
                    "Hi! Thanks for contacting us..."
                  </div>
                  <div className="flex justify-end text-[9px] text-blue-600 dark:text-blue-400 font-medium">
                    24/7 Auto Response
                  </div>
                </div>
              </div>
            )}

            {/* 2. Say Hi to New Followers (BETA) */}
            {newFollowersAutomation && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm relative overflow-visible flex flex-col md:flex-row md:items-center justify-between gap-6 opacity-95">
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-600">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Say hi to new followers: first impressions are everything
                      </h3>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                        BETA
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-10">
                    A one-time welcome DM sent through Meta’s official API to new Instagram followers the
                    moment they hit follow, but only the first time they do.
                  </p>

                  <div className="pl-10 pt-1 flex items-center gap-2 text-xs text-slate-400">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Unavailable for now. Meta Instagram API does not support follower-triggered DMs outside the 24-hour messaging window.{' '}
                      <a
                        href="https://developers.facebook.com/docs/messenger-platform/instagram/overview"
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        Learn more <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </span>
                  </div>
                </div>

                {/* Right Illustration card */}
                <div className="w-48 h-28 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 rounded-xl border border-amber-100 dark:border-amber-900/40 p-3 flex flex-col justify-between shrink-0 shadow-inner">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    <UserCheck className="w-3 h-3" />
                    <span>Follower Welcome</span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 rounded-lg p-2 text-[9px] shadow-sm text-slate-600 dark:text-slate-300 italic truncate border border-slate-100 dark:border-slate-700">
                    "Hi there! Thanks for following us!"
                  </div>
                  <div className="flex justify-end text-[9px] text-amber-600 dark:text-amber-400 font-medium">
                    Meta Restricted
                  </div>
                </div>
              </div>
            )}

            {/* 3. Conversation Starters */}
            {csAutomation && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-visible flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 flex items-center justify-center text-blue-600">
                      <HelpCircle className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Conversation Starters: help customers start a conversation with your business
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-10">
                    Creating a positive first impression is essential. When a new customer messages your
                    Instagram account, they'll see buttons with FAQs. Clicking a button triggers a
                    predefined message.
                  </p>

                  <div className="pl-10 pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setActiveSubPage('conversation_starters')}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
                    >
                      {csAutomation.enabled ? 'Configure' : 'Set Up'}
                    </button>

                    {/* Activate / Deactivate Toggle Switch */}
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={(e) => handleToggle(csAutomation, e)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          csAutomation.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        title={csAutomation.enabled ? 'Click to Deactivate' : 'Click to Activate'}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            csAutomation.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[11px] font-bold ${
                          csAutomation.enabled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {csAutomation.enabled ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <span className="text-[11px] text-slate-400 font-medium">
                      {csAutomation.configuration?.questions?.length || 0}/4 FAQs
                    </span>

                    {/* Three-dot dropdown */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(
                            openDropdownId === csAutomation._id ? null : csAutomation._id
                          );
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="More options"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === csAutomation._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1.5 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs animate-in fade-in duration-100"
                        >
                          <button
                            onClick={() => {
                              setActiveSubPage('conversation_starters');
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            <Sliders className="w-3.5 h-3.5 text-blue-500" />
                            <span>Edit Questions</span>
                          </button>
                          <button
                            onClick={(e) => handleToggle(csAutomation, e)}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            {csAutomation.enabled ? (
                              <>
                                <PowerOff className="w-3.5 h-3.5 text-rose-500" />
                                <span className="text-rose-600 dark:text-rose-400">Deactivate</span>
                              </>
                            ) : (
                              <>
                                <Power className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Illustration card showing FAQ buttons */}
                <div className="w-48 h-28 bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/40 dark:to-cyan-950/40 rounded-xl border border-blue-100 dark:border-blue-900/40 p-2.5 flex flex-col justify-between shrink-0 shadow-inner">
                  <div className="text-[10px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <HelpCircle className="w-3 h-3" />
                    <span>FAQ Buttons</span>
                  </div>
                  <div className="space-y-1">
                    <div className="bg-white dark:bg-slate-800 rounded-full px-2 py-0.5 text-[8px] font-semibold text-slate-700 dark:text-slate-300 truncate shadow-xs border border-slate-100 dark:border-slate-700">
                      What are your prices?
                    </div>
                    <div className="bg-white dark:bg-slate-800 rounded-full px-2 py-0.5 text-[8px] font-semibold text-slate-700 dark:text-slate-300 truncate shadow-xs border border-slate-100 dark:border-slate-700">
                      Working hours?
                    </div>
                  </div>
                  <div className="flex justify-end text-[9px] text-blue-600 dark:text-blue-400 font-medium">
                    Ice Breakers
                  </div>
                </div>
              </div>
            )}

            {/* 4. Story Mention Reply */}
            {storyMentionAutomation && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-visible flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-purple-600">
                      <Camera className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Story Mention Reply: respond to users who mention you in their Story
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-10">
                    When followers mention your Instagram account in their Story, you can send a "Thank
                    You" message or start an automated conversation to engage and chat with customers at scale.
                  </p>

                  <div className="pl-10 pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setEditingStoryMention(storyMentionAutomation)}
                      className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
                    >
                      {storyMentionAutomation.enabled ? 'Edit' : 'Set Up'}
                    </button>

                    {/* Activate / Deactivate Toggle Switch */}
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={(e) => handleToggle(storyMentionAutomation, e)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          storyMentionAutomation.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        title={storyMentionAutomation.enabled ? 'Click to Deactivate' : 'Click to Activate'}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            storyMentionAutomation.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[11px] font-bold ${
                          storyMentionAutomation.enabled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {storyMentionAutomation.enabled ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {/* Three-dot dropdown */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(
                            openDropdownId === storyMentionAutomation._id
                              ? null
                              : storyMentionAutomation._id
                          );
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="More options"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === storyMentionAutomation._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1.5 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs animate-in fade-in duration-100"
                        >
                          <button
                            onClick={() => {
                              setEditingStoryMention(storyMentionAutomation);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            <Sliders className="w-3.5 h-3.5 text-purple-500" />
                            <span>Edit Configuration</span>
                          </button>
                          <button
                            onClick={(e) => handleToggle(storyMentionAutomation, e)}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            {storyMentionAutomation.enabled ? (
                              <>
                                <PowerOff className="w-3.5 h-3.5 text-rose-500" />
                                <span className="text-rose-600 dark:text-rose-400">Deactivate</span>
                              </>
                            ) : (
                              <>
                                <Power className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Illustration card */}
                <div className="w-48 h-28 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/40 dark:to-pink-950/40 rounded-xl border border-purple-100 dark:border-purple-900/40 p-3 flex flex-col justify-between shrink-0 shadow-inner">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                    <Camera className="w-3 h-3" />
                    <span>Story Mention</span>
                  </div>
                  <div className="bg-white dark:bg-slate-800 rounded-lg p-2 text-[9px] shadow-sm text-slate-600 dark:text-slate-300 italic truncate border border-slate-100 dark:border-slate-700">
                    "Thanks for mentioning us! Take your gift ❤️"
                  </div>
                  <div className="flex justify-end text-[9px] text-purple-600 dark:text-purple-400 font-medium">
                    Story Auto DM
                  </div>
                </div>
              </div>
            )}

            {/* 5. Main Menu */}
            {mainMenuAutomation && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-visible flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2 flex-1 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600">
                      <Menu className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Main Menu: assist followers in locating information quickly
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pl-10">
                    The Main Menu is the "hamburger" menu (☰) in Instagram Direct Messages (located at the top-right
                    corner of the chat in the Instagram mobile app), providing helpful information to your contacts anytime.
                  </p>

                  <div className="pl-10 pt-2 flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setEditingMainMenu(mainMenuAutomation)}
                      className="px-4 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
                    >
                      {mainMenuAutomation.enabled ? 'Edit' : 'Set Up'}
                    </button>

                    {/* Activate / Deactivate Toggle Switch */}
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={(e) => handleToggle(mainMenuAutomation, e)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          mainMenuAutomation.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        title={mainMenuAutomation.enabled ? 'Click to Deactivate' : 'Click to Activate'}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            mainMenuAutomation.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <span
                        className={`text-[11px] font-bold ${
                          mainMenuAutomation.enabled
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {mainMenuAutomation.enabled ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <span className="text-[11px] text-slate-400 font-medium">
                      {mainMenuAutomation.configuration?.menuItems?.length || 0}/3 Options
                    </span>

                    {/* Three-dot dropdown */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(
                            openDropdownId === mainMenuAutomation._id
                              ? null
                              : mainMenuAutomation._id
                          );
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="More options"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === mainMenuAutomation._id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute left-0 top-full mt-1.5 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-xs animate-in fade-in duration-100"
                        >
                          <button
                            onClick={() => {
                              setEditingMainMenu(mainMenuAutomation);
                              setOpenDropdownId(null);
                            }}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            <Sliders className="w-3.5 h-3.5 text-teal-500" />
                            <span>Edit Configuration</span>
                          </button>
                          <button
                            onClick={(e) => handleToggle(mainMenuAutomation, e)}
                            className="w-full px-3.5 py-2 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 flex items-center gap-2.5 font-medium transition-colors"
                          >
                            {mainMenuAutomation.enabled ? (
                              <>
                                <PowerOff className="w-3.5 h-3.5 text-rose-500" />
                                <span className="text-rose-600 dark:text-rose-400">Deactivate</span>
                              </>
                            ) : (
                              <>
                                <Power className="w-3.5 h-3.5 text-emerald-500" />
                                <span className="text-emerald-600 dark:text-emerald-400">Activate</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Illustration card */}
                <div className="w-48 h-28 bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-950/40 dark:to-emerald-950/40 rounded-xl border border-teal-100 dark:border-teal-900/40 p-3 flex flex-col justify-between shrink-0 shadow-inner">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">
                    <Menu className="w-3 h-3" />
                    <span>Persistent Menu</span>
                  </div>
                  <div className="space-y-1">
                    <div className="bg-white dark:bg-slate-800 rounded px-2 py-0.5 text-[8px] font-semibold text-slate-700 dark:text-slate-300 truncate border border-slate-100 dark:border-slate-700">
                      • About Us
                    </div>
                    <div className="bg-white dark:bg-slate-800 rounded px-2 py-0.5 text-[8px] font-semibold text-slate-700 dark:text-slate-300 truncate border border-slate-100 dark:border-slate-700">
                      • Products & Pricing
                    </div>
                  </div>
                  <div className="flex justify-end text-[9px] text-teal-600 dark:text-teal-400 font-medium">
                    Messenger Profile
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {editingDefaultReply && (
        <DefaultReplyModal
          isOpen={Boolean(editingDefaultReply)}
          onClose={() => setEditingDefaultReply(null)}
          automation={editingDefaultReply}
          onSaved={() => refetch()}
        />
      )}

      {editingStoryMention && (
        <StoryMentionModal
          isOpen={Boolean(editingStoryMention)}
          onClose={() => setEditingStoryMention(null)}
          automation={editingStoryMention}
          onSaved={() => refetch()}
        />
      )}

      {editingMainMenu && (
        <MainMenuModal
          isOpen={Boolean(editingMainMenu)}
          onClose={() => setEditingMainMenu(null)}
          automation={editingMainMenu}
          onSaved={() => refetch()}
        />
      )}
    </div>
  );
};
