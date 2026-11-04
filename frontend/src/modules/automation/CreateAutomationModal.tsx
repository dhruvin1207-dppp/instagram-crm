import React, { useState } from 'react';
import { Plus, Zap, Tag, MessageSquare, Check } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { api } from '../../lib/api';

export interface CreateAutomationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export const CreateAutomationModal: React.FC<CreateAutomationModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerType, setTriggerType] = useState('new_message');
  const [keywords, setKeywords] = useState('');
  const [actionType, setActionType] = useState('send_dm');
  const [actionMessage, setActionMessage] = useState('');
  const [actionTag, setActionTag] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsLoading(true);
    setError(null);

    const keywordList = keywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);

    const actions = [];
    if (actionType === 'send_dm') {
      actions.push({
        id: 'act_1',
        type: 'send_dm',
        config: { message: actionMessage || 'Hello! Thank you for reaching out.' },
        order: 1,
      });
    } else if (actionType === 'add_tag') {
      actions.push({
        id: 'act_1',
        type: 'add_tag',
        config: { tag: actionTag || 'Qualified Lead' },
        order: 1,
      });
    }

    try {
      await api.post('/automations', {
        name: name.trim(),
        description: description.trim() || undefined,
        triggerType,
        triggerConfiguration: {
          keywords: keywordList,
          matchType: 'contains',
        },
        actions,
        status: 'active',
      });

      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create automation.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Instagram Automation"
      description="Configure trigger criteria and target actions."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <Input
          label="Automation Name"
          type="text"
          required
          placeholder="e.g. VIP Pricing Auto-Reply"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <Input
          label="Description"
          type="text"
          placeholder="Brief description of when this workflow executes..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <Select
          label="Event Trigger"
          value={triggerType}
          onChange={(e) => setTriggerType(e.target.value)}
          options={[
            { value: 'new_message', label: 'Incoming Direct Message (DM)' },
            { value: 'keyword_match', label: 'Message or Comment Matching Keywords' },
            { value: 'new_comment', label: 'New Comment on Post or Reel' },
            { value: 'story_mention', label: 'Brand Story Mention' },
          ]}
        />

        {(triggerType === 'keyword_match' || triggerType === 'new_message') && (
          <Input
            label="Keywords to Match (comma separated)"
            type="text"
            placeholder="price, cost, demo, catalog"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            helperText="Leave empty to trigger on all incoming messages"
          />
        )}

        <div className="pt-2 border-t border-charcoal-100 dark:border-slate-800">
          <Select
            label="Action to Execute"
            value={actionType}
            onChange={(e) => setActionType(e.target.value)}
            options={[
              { value: 'send_dm', label: 'Send Automated Instagram DM Reply' },
              { value: 'add_tag', label: 'Apply Contact Tag' },
            ]}
          />

          {actionType === 'send_dm' && (
            <div className="mt-3">
              <label className="block text-xs font-semibold text-charcoal-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                DM Reply Content
              </label>
              <textarea
                rows={3}
                placeholder="Hi there! Thanks for your interest..."
                value={actionMessage}
                onChange={(e) => setActionMessage(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-charcoal-200 dark:border-slate-700 rounded-xl p-2.5 text-xs text-charcoal-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-brand-pink"
              />
            </div>
          )}

          {actionType === 'add_tag' && (
            <div className="mt-3">
              <Input
                label="Tag Name"
                type="text"
                placeholder="e.g. VIP, Pricing Inquiry, Hot Lead"
                value={actionTag}
                onChange={(e) => setActionTag(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="brand" size="sm" isLoading={isLoading}>
            Create Automation
          </Button>
        </div>
      </form>
    </Modal>
  );
};

