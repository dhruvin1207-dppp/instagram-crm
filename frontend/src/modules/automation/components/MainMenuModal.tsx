import React, { useState } from 'react';
import {
  X,
  Menu,
  Plus,
  Trash2,
  ExternalLink,
  MessageSquare,
  Zap,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { BasicAutomation, MainMenuItem } from '../types';
import { PickAutomationModal } from './PickAutomationModal';
import { api } from '../../../lib/api';

interface MainMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  automation: BasicAutomation;
  onSaved: () => void;
}

export const MainMenuModal: React.FC<MainMenuModalProps> = ({
  isOpen,
  onClose,
  automation,
  onSaved,
}) => {
  const [menuTitle, setMenuTitle] = useState(automation.configuration?.menuTitle || 'Main Menu');
  const [menuItems, setMenuItems] = useState<MainMenuItem[]>(
    automation.configuration?.menuItems || [
      { id: 'mm_1', title: 'About Us', type: 'message', replyText: 'We are an Instagram-first business dedicated to providing top quality solutions and support.', clicks: 0 },
      { id: 'mm_2', title: 'Our Products', type: 'web_url', webUrl: 'https://example.com/products', clicks: 0 },
      { id: 'mm_3', title: 'Contact Support', type: 'message', replyText: 'A member of our team will respond to your inquiry shortly during business hours.', clicks: 0 },
    ]
  );
  const [enabled, setEnabled] = useState(automation.enabled);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pick automation state for a specific item
  const [activeItemForAutomation, setActiveItemForAutomation] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (menuItems.length >= 3) return;
    const newItem: MainMenuItem = {
      id: `mm_${Date.now()}`,
      title: 'New Option',
      type: 'message',
      replyText: 'Thanks for choosing this option! How else can we help?',
      clicks: 0,
    };
    setMenuItems([...menuItems, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    setMenuItems(menuItems.filter((i) => i.id !== id));
  };

  const handleUpdateItem = (id: string, updates: Partial<MainMenuItem>) => {
    setMenuItems(menuItems.map((i) => (i.id === id ? { ...i, ...updates } : i)));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/basic-automations/${automation._id}`, {
        enabled,
        configuration: {
          menuTitle,
          menuItems,
        },
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
        <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600">
                <Menu className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Main Menu Configuration
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  The persistent menu (☰) shown in Instagram Direct Messages (top-right of chat on Instagram mobile app).
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="p-6 overflow-y-auto space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Enable Toggle Banner */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Enable Main Menu
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Display persistent hamburger menu in conversations for customer navigation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  enabled ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Menu Items List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Menu Items ({menuItems.length}/3)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Meta allows up to 3 top-level items in the Instagram persistent menu.
                  </p>
                </div>
                {menuItems.length < 3 && (
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-3 py-1.5 text-xs font-semibold text-teal-600 hover:text-teal-700 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900/60 rounded-xl flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {menuItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Option {idx + 1} Title
                        </label>
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => handleUpdateItem(item.id, { title: e.target.value })}
                          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                        />
                      </div>
                      <div className="w-40">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Action
                        </label>
                        <select
                          value={item.type}
                          onChange={(e) => handleUpdateItem(item.id, { type: e.target.value as any })}
                          className="w-full px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        >
                          <option value="message">Send Message</option>
                          <option value="web_url">Open Website</option>
                          <option value="automation">Trigger Workflow</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id)}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-lg transition-colors mt-4"
                        title="Delete option"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Action payload configuration */}
                    {item.type === 'message' && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Reply Message
                        </label>
                        <input
                          type="text"
                          value={item.replyText || ''}
                          onChange={(e) => handleUpdateItem(item.id, { replyText: e.target.value })}
                          placeholder="Enter reply text..."
                          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                    )}

                    {item.type === 'web_url' && (
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                          Website URL
                        </label>
                        <input
                          type="url"
                          value={item.webUrl || ''}
                          onChange={(e) => handleUpdateItem(item.id, { webUrl: e.target.value })}
                          placeholder="https://example.com"
                          className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                        />
                      </div>
                    )}

                    {item.type === 'automation' && (
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                          {item.automationId ? 'Connected to Automation' : 'No automation selected'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveItemForAutomation(item.id)}
                          className="text-xs font-semibold text-teal-600 hover:text-teal-700"
                        >
                          {item.automationId ? 'Change' : 'Select Workflow'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/30 dark:bg-slate-900/30">
            <div className="text-[11px] text-slate-400">
              Synced with Instagram Profile API when published.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="px-5 py-2 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-md shadow-teal-500/20 transition-all flex items-center gap-1.5"
              >
                {isSaving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <PickAutomationModal
        isOpen={Boolean(activeItemForAutomation)}
        onClose={() => setActiveItemForAutomation(null)}
        onSelect={(id) => {
          if (activeItemForAutomation) {
            handleUpdateItem(activeItemForAutomation, { automationId: id });
          }
        }}
      />
    </>
  );
};

