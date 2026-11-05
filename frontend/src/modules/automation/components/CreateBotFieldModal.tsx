import React, { useState } from 'react';
import { X, HelpCircle, Check, Loader2 } from 'lucide-react';
import { api } from '../../../lib/api';
import { BotField, BotFieldType } from '../types';

interface CreateBotFieldModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (newField: BotField) => void;
}

const TYPE_OPTIONS: Array<{ label: string; value: BotFieldType }> = [
  { label: 'Text', value: 'text' },
  { label: 'Number', value: 'number' },
  { label: 'Date', value: 'date' },
  { label: 'Date & Time', value: 'datetime' },
  { label: 'True/False', value: 'boolean' },
];

export const CreateBotFieldModal: React.FC<CreateBotFieldModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const [name, setName] = useState('');
  const [selectedType, setSelectedType] = useState<BotFieldType>('text');
  const [value, setValue] = useState<any>('');
  const [description, setDescription] = useState('');
  const [folder, setFolder] = useState('Bot Fields');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const payload = {
        name: name.trim(),
        type: selectedType,
        defaultValue: value !== '' ? value : undefined,
        description: description.trim() || undefined,
        folder: folder.trim() || 'Bot Fields',
      };

      const res = await api.post('/instagram/bot-fields', payload);
      const created: BotField = res.data?.data;
      onCreated(created);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to create Bot Field.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormValid = Boolean(name.trim() && selectedType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Create New Bot Field
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Subtitle Explainer (Exact ManyChat wording) */}
          <p className="text-slate-500 dark:text-slate-400 leading-relaxed text-[11px]">
            Bot Fields allow to store your bot data and set the values depending on your contact actions.
            They look like Custom User Fields but can store values which are related to your bot: texts,
            numbers and formulas, date and time.
          </p>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 font-medium text-xs">
              {error}
            </div>
          )}

          {/* Name & Type Grid */}
          <div className="grid grid-cols-2 gap-4">
            {/* Field Name */}
            <div>
              <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <span>Name *</span>
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Product Quantity"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            {/* Field Type */}
            <div>
              <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <span>Type *</span>
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              </label>
              <select
                value={selectedType}
                onChange={(e) => {
                  const t = e.target.value as BotFieldType;
                  setSelectedType(t);
                  if (t === 'boolean') setValue(false);
                  else setValue('');
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                {TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Value Input */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Value
            </label>
            {selectedType === 'text' && (
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter text"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            )}

            {selectedType === 'number' && (
              <input
                type="number"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter number (e.g. 5)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            )}

            {selectedType === 'date' && (
              <input
                type="date"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            )}

            {selectedType === 'datetime' && (
              <input
                type="datetime-local"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            )}

            {selectedType === 'boolean' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setValue(true)}
                  className={`flex-1 py-2 px-3 rounded-xl border font-bold transition-all ${
                    value === true
                      ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  True
                </button>
                <button
                  type="button"
                  onClick={() => setValue(false)}
                  className={`flex-1 py-2 px-3 rounded-xl border font-bold transition-all ${
                    value === false
                      ? 'border-blue-500 bg-blue-50 text-blue-600 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  False
                </button>
              </div>
            )}
          </div>

          {/* Description (Optional) */}
          <div>
            <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <span>Description (Optional)</span>
              <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the purpose of this bot field..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 resize-none"
            />
          </div>

          {/* Folder */}
          <div>
            <label className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <span>Folder</span>
              <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            </label>
            <input
              type="text"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="Bot Fields"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid || isSubmitting}
              className={`px-5 py-2 rounded-xl font-bold text-white transition-all shadow-md ${
                isFormValid && !isSubmitting
                  ? 'bg-[#0090FF] hover:bg-[#0080E6] shadow-blue-500/25 cursor-pointer'
                  : 'bg-blue-300 dark:bg-blue-900/40 text-white/70 cursor-not-allowed shadow-none'
              }`}
            >
              {isSubmitting ? (
                <div className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </div>
              ) : (
                'Create'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

