import React, { useState } from 'react';
import {
  ArrowLeft,
  HelpCircle,
  Plus,
  Trash2,
  Edit2,
  Zap,
  CheckCircle2,
  AlertCircle,
  X,
  MessageSquare,
  Sparkles,
  Phone,
  Video,
  Info,
  Check,
  ChevronRight,
} from 'lucide-react';
import { BasicAutomation, ConversationStarterQuestion } from '../types';
import { PickAutomationModal } from './PickAutomationModal';
import { api } from '../../../lib/api';
import { useAuthStore } from '../../../stores/authStore';

interface ConversationStartersPageProps {
  automation: BasicAutomation;
  onBack: () => void;
  onSaved: () => void;
}

export const ConversationStartersPage: React.FC<ConversationStartersPageProps> = ({
  automation,
  onBack,
  onSaved,
}) => {
  const { currentWorkspace, user } = useAuthStore();
  const [questions, setQuestions] = useState<ConversationStarterQuestion[]>(
    automation.configuration?.questions || []
  );
  const [enabled, setEnabled] = useState(automation.enabled);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishFeedback, setPublishFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Edit/Add modal state
  const [editingQuestion, setEditingQuestion] = useState<ConversationStarterQuestion | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);

  // Mobile preview interactive state
  const [previewClickedQ, setPreviewClickedQ] = useState<ConversationStarterQuestion | null>(null);

  // Pick automation modal state
  const [isPickModalOpen, setIsPickModalOpen] = useState(false);

  // Open Edit modal
  const handleOpenEdit = (q: ConversationStarterQuestion) => {
    setEditingQuestion({ ...q });
    setIsAddingNew(false);
  };

  // Open Add modal
  const handleOpenAdd = () => {
    if (questions.length >= 4) return;
    const newQ: ConversationStarterQuestion = {
      id: `cs_${Date.now()}`,
      question: '',
      replyMode: 'message',
      replyText: 'Thanks for reaching out! Here is the information you requested.',
      clicks: 0,
    };
    setEditingQuestion(newQ);
    setIsAddingNew(true);
  };

  // Delete question
  const handleDeleteQuestion = (id: string) => {
    const updated = questions.filter((q) => q.id !== id);
    setQuestions(updated);
    if (previewClickedQ?.id === id) {
      setPreviewClickedQ(null);
    }
  };

  // Save question from modal
  const handleSaveQuestionModal = (savedQ: ConversationStarterQuestion) => {
    if (!savedQ.question.trim()) return;

    if (isAddingNew) {
      setQuestions([...questions, savedQ]);
    } else {
      setQuestions(questions.map((q) => (q.id === savedQ.id ? savedQ : q)));
    }
    setEditingQuestion(null);
    setIsAddingNew(false);
  };

  // Publish to Meta / Save
  const handlePublish = async () => {
    if (questions.length === 0) {
      setPublishFeedback({
        type: 'error',
        message: 'Please add at least one Conversation Starter question before publishing.',
      });
      return;
    }

    setIsPublishing(true);
    setPublishFeedback(null);

    try {
      const res = await api.post(`/basic-automations/${automation._id}/publish`, {
        configuration: {
          questions,
        },
      });

      const metaMsg = res.data?.data?.metaSyncResult?.message;
      setPublishFeedback({
        type: 'success',
        message: metaMsg || 'Conversation Starters published and activated successfully!',
      });
      setEnabled(true);
      onSaved();
    } catch (err: any) {
      setPublishFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to publish Conversation Starters.',
      });
    } finally {
      setIsPublishing(false);
    }
  };

  // Toggle enable/disable
  const handleToggle = async () => {
    const nextState = !enabled;
    setEnabled(nextState);
    try {
      await api.post(`/basic-automations/${automation._id}/toggle`, {
        enabled: nextState,
      });
      onSaved();
    } catch (err: any) {
      setEnabled(!nextState);
      setPublishFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to toggle status',
      });
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 dark:bg-slate-950 overflow-y-auto">
      {/* Top Breadcrumb & Navbar */}
      <div className="px-8 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Basic Automations</span>
          </button>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-bold">Conversation Starters</span>
        </div>

        <button
          type="button"
          onClick={() =>
            alert(
              'Conversation Starters show clickable FAQ prompt buttons to new users opening your Instagram DM. When tapped, your predefined answer is sent automatically.'
            )
          }
          className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors"
        >
          <HelpCircle className="w-4 h-4" />
          <span>Help</span>
        </button>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto w-full p-8 space-y-6">
        {/* Header with Title, Toggle, Publish */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Conversation Starters
              </h1>
              {/* Toggle switch */}
              <button
                type="button"
                onClick={handleToggle}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              A Conversation Starter gives new followers who message your Instagram account buttons with
              FAQs. Clicking a button triggers a predefined message or automation.
            </p>
          </div>

          <button
            onClick={handlePublish}
            disabled={isPublishing}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center gap-2 self-start sm:self-auto shrink-0"
          >
            {isPublishing ? (
              <span>Publishing...</span>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Publish</span>
              </>
            )}
          </button>
        </div>

        {/* Feedback Alert */}
        {publishFeedback && (
          <div
            className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              publishFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {publishFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{publishFeedback.message}</span>
            </div>
            <button
              onClick={() => setPublishFeedback(null)}
              className="p-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 rounded-lg text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Column Grid: Questions Table (Left) + Live Mobile Mockup (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Questions List Card (7 cols) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Questions ({questions.length}/4)
                </h3>
                <p className="text-[11px] text-slate-400">
                  You can add up to 4 Conversation Starters.
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAdd}
                disabled={questions.length >= 4}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  questions.length >= 4
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            {/* Questions Table */}
            {questions.length === 0 ? (
              <div className="p-10 text-center text-slate-400">
                <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  No Conversation Starters added yet
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Click "+ Add Question" to create your first FAQ starter.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                    <th className="py-3 px-6 font-semibold">Question</th>
                    <th className="py-3 px-4 font-semibold text-center w-24">Clicks</th>
                    <th className="py-3 px-6 font-semibold text-right w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {questions.map((q) => (
                    <tr
                      key={q.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="py-3.5 px-6 font-medium text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                          <span className="truncate">{q.question}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-500 dark:text-slate-400 font-semibold">
                        {q.clicks || 0}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(q)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                            title="Edit question"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                            title="Delete question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 bg-slate-50/30 dark:bg-slate-900/30">
              💡 Tip: Click any question button in the phone preview on the right to test how contacts see the reply.
            </div>
          </div>

          {/* Right: Live Mobile Instagram DM Preview (5 cols) */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-[320px] bg-slate-950 rounded-[44px] p-3 shadow-2xl border-4 border-slate-800 ring-1 ring-slate-900/50 select-none">
              {/* Phone Speaker & Camera Notch */}
              <div className="w-full flex justify-center mb-2">
                <div className="w-20 h-4 bg-slate-900 rounded-full flex items-center justify-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-slate-800" />
                  <div className="w-8 h-1 bg-slate-800 rounded-full" />
                </div>
              </div>

              {/* Instagram Screen Container */}
              <div className="w-full h-[540px] bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden flex flex-col justify-between text-slate-900 dark:text-white">
                {/* IG Top App Bar */}
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5">
                    <ArrowLeft className="w-4 h-4 text-slate-800 dark:text-slate-200" />
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 p-0.5">
                      <div className="w-full h-full bg-white dark:bg-slate-900 rounded-full flex items-center justify-center text-[10px] font-bold">
                        {currentWorkspace?.name ? currentWorkspace.name[0].toUpperCase() : 'M'}
                      </div>
                    </div>
                    <div className="leading-tight">
                      <p className="text-[11px] font-bold text-slate-900 dark:text-white flex items-center gap-1">
                        <span>{currentWorkspace?.name || 'Your Business'}</span>
                        <CheckCircle2 className="w-3 h-3 text-blue-500 fill-blue-500 text-white inline" />
                      </p>
                      <p className="text-[9px] text-slate-400">Instagram</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                    <Phone className="w-3.5 h-3.5" />
                    <Video className="w-3.5 h-3.5" />
                    <Info className="w-3.5 h-3.5" />
                  </div>
                </div>

                {/* IG Chat Thread Body */}
                <div className="flex-1 p-3.5 overflow-y-auto flex flex-col justify-end space-y-3">
                  {/* Business Header Profile Card */}
                  <div className="flex flex-col items-center text-center py-4 space-y-1">
                    <div className="w-14 h-14 rounded-full bg-slate-200 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 flex items-center justify-center text-base font-bold text-slate-600 dark:text-slate-300 shadow-sm">
                      {currentWorkspace?.name ? currentWorkspace.name[0].toUpperCase() : 'B'}
                    </div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {currentWorkspace?.name || 'Your Business'}
                    </p>
                    <p className="text-[10px] text-slate-400">Instagram • Official Business Account</p>
                  </div>

                  {/* If user clicked a simulated question */}
                  {previewClickedQ && (
                    <div className="space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                      {/* Contact outgoing message */}
                      <div className="flex justify-end">
                        <div className="bg-blue-600 text-white rounded-2xl rounded-br-sm px-3.5 py-2 text-xs max-w-[80%] shadow-sm leading-relaxed">
                          {previewClickedQ.question}
                        </div>
                      </div>

                      {/* Bot incoming reply */}
                      <div className="flex justify-start">
                        <div className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 rounded-2xl rounded-bl-sm px-3.5 py-2 text-xs max-w-[85%] shadow-sm leading-relaxed border border-slate-200/50 dark:border-slate-700">
                          {previewClickedQ.replyMode === 'automation'
                            ? '⚡ [Automated Workflow Triggered]'
                            : previewClickedQ.replyText?.replace(/\{\{\s*first_name\s*\}\}/gi, 'there') ||
                              'Thanks for contacting us!'}
                        </div>
                      </div>

                      <div className="text-center pt-1">
                        <button
                          type="button"
                          onClick={() => setPreviewClickedQ(null)}
                          className="text-[10px] text-blue-500 hover:underline"
                        >
                          Reset preview
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Conversation Starter Buttons (Visible when starting chat) */}
                  {!previewClickedQ && (
                    <div className="space-y-1.5 pt-2">
                      <p className="text-[10px] font-semibold text-slate-400 text-center uppercase tracking-wider mb-2">
                        Frequently Asked Questions
                      </p>
                      {questions.map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setPreviewClickedQ(q)}
                          className="w-full py-2 px-3 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/90 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-full text-left text-xs font-semibold text-slate-700 dark:text-slate-200 transition-all flex items-center justify-between group shadow-sm"
                        >
                          <span className="truncate">{q.question}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-500 shrink-0 ml-1" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* IG Bottom Message Input Mockup */}
                <div className="p-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 shrink-0 bg-white dark:bg-slate-900">
                  <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full px-3 py-1.5 text-[11px] text-slate-400">
                    Message...
                  </div>
                  <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                    ▲
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit / Add Question Modal */}
      {editingQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isAddingNew ? 'Add Question' : 'Edit Question'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <div className="p-6 space-y-4">
              {/* Question Text Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Question
                  </label>
                  <span
                    className={`text-[10px] ${
                      editingQuestion.question.length > 80
                        ? 'text-rose-500 font-bold'
                        : 'text-slate-400'
                    }`}
                  >
                    {editingQuestion.question.length}/80
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={80}
                  value={editingQuestion.question}
                  onChange={(e) =>
                    setEditingQuestion({ ...editingQuestion, question: e.target.value })
                  }
                  placeholder="e.g. What are your prices?"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              {/* Reply Mode Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Reply
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingQuestion({ ...editingQuestion, replyMode: 'message' })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      editingQuestion.replyMode === 'message'
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/40 ring-1 ring-blue-600 font-bold text-blue-900 dark:text-blue-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <p className="text-xs flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                      <span>Send a message</span>
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingQuestion({ ...editingQuestion, replyMode: 'automation' })
                    }
                    className={`p-3 rounded-xl border text-left transition-all ${
                      editingQuestion.replyMode === 'automation'
                        ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/40 ring-1 ring-blue-600 font-bold text-blue-900 dark:text-blue-100'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <p className="text-xs flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      <span>Connect automation</span>
                    </p>
                  </button>
                </div>
              </div>

              {/* Reply Message Editor */}
              {editingQuestion.replyMode === 'message' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Reply Message
                    </label>
                    <div className="flex items-center gap-1">
                      {['first_name', 'username'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setEditingQuestion({
                              ...editingQuestion,
                              replyText: `${editingQuestion.replyText || ''} {{${v}}}`,
                            })
                          }
                          className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded"
                        >
                          +{`{${v}}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={editingQuestion.replyText || ''}
                    onChange={(e) =>
                      setEditingQuestion({ ...editingQuestion, replyText: e.target.value })
                    }
                    placeholder="Enter response message..."
                    className="w-full p-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 leading-relaxed"
                  />
                </div>
              )}

              {/* Connect Automation Selector */}
              {editingQuestion.replyMode === 'automation' && (
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                  <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {editingQuestion.automationId ? 'Connected to Automation' : 'No workflow selected'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPickModalOpen(true)}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    {editingQuestion.automationId ? 'Change' : 'Select Workflow'}
                  </button>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/30 dark:bg-slate-900/30">
              {!isAddingNew ? (
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteQuestion(editingQuestion.id);
                    setEditingQuestion(null);
                  }}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingQuestion(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!editingQuestion.question.trim()}
                  onClick={() => handleSaveQuestionModal(editingQuestion)}
                  className={`px-5 py-2 text-xs font-semibold rounded-xl transition-all ${
                    editingQuestion.question.trim()
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pick Automation Modal when in Edit Question */}
      <PickAutomationModal
        isOpen={isPickModalOpen}
        onClose={() => setIsPickModalOpen(false)}
        selectedAutomationId={editingQuestion?.automationId}
        onSelect={(id) => {
          if (editingQuestion) {
            setEditingQuestion({ ...editingQuestion, automationId: id });
          }
        }}
      />
    </div>
  );
};

