import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MessageCircle,
  Key,
  RefreshCw,
  Plus,
  Trash2,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Send,
  Eye,
  FileText,
  Image as ImageIcon,
  Video,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { FlowNodeData } from '../types';
import { api } from '../../../lib/api';

export interface WhatsAppTemplateConfigProps {
  data: FlowNodeData;
  onChange: (updatedData: FlowNodeData) => void;
}

export const WhatsAppTemplateConfig: React.FC<WhatsAppTemplateConfigProps> = ({
  data,
  onChange,
}) => {
  const queryClient = useQueryClient();

  // Internal editable state from node data
  const [templateId, setTemplateId] = useState(data.templateId || '');
  const [templateName, setTemplateName] = useState(data.templateName || '');
  const [phone, setPhone] = useState(data.phone || '{{phone}}');
  const [bodyParams, setBodyParams] = useState<string[]>(data.bodyParams || []);
  const [headerType, setHeaderType] = useState<'none' | 'image' | 'video' | 'document'>(
    data.headerParam?.type === 'document' ||
      data.headerParam?.type === 'image' ||
      data.headerParam?.type === 'video'
      ? data.headerParam.type
      : 'none'
  );
  const [headerUrl, setHeaderUrl] = useState(data.headerParam?.url || data.headerParam?.mediaUrl || '');
  const [fileName, setFileName] = useState(data.headerParam?.fileName || '');

  // UI state
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [testPhone, setTestPhone] = useState('91XXXXXXXXXX');
  const [testStatus, setTestStatus] = useState<{ status: 'success' | 'error'; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');

  // Quick inline API Key state (if not set in workspace)
  const [inlineKeyInput, setInlineKeyInput] = useState('');
  const [isSavingKey, setIsSavingKey] = useState(false);
  const [keySaveMessage, setKeySaveMessage] = useState<string | null>(null);

  // 1. Fetch Workspace WhatsApp API Key status
  const { data: whatsappConfig, refetch: refetchConfig } = useQuery({
    queryKey: ['settings-whatsapp-config'],
    queryFn: async () => {
      const res = await api.get('/settings/whatsapp-config');
      return res.data?.data || { whatsappApiKey: '', isConfigured: false };
    },
  });

  const isKeyConfigured = Boolean(whatsappConfig?.isConfigured && whatsappConfig?.whatsappApiKey);
  const activeKey = whatsappConfig?.whatsappApiKey || '';

  // 2. Fetch Templates from external proxy
  const {
    data: templatesData,
    isLoading: isLoadingTemplates,
    isRefetching: isRefetchingTemplates,
    refetch: refetchTemplates,
  } = useQuery({
    queryKey: ['whatsapp-templates', activeKey],
    queryFn: async () => {
      const res = await api.get('/automations/whatsapp/templates');
      return res.data?.data || { templates: [], configured: false };
    },
  });

  const templates: any[] = templatesData?.templates || [];
  const selectedTemplate = templates.find((t) => t.templateId === templateId || t.name === templateId);

  // Sync back to node data whenever inputs change
  useEffect(() => {
    const updated: FlowNodeData = {
      ...data,
      templateId,
      templateName: templateName || templateId,
      phone,
      bodyParams,
      headerParam:
        headerType !== 'none' && headerUrl.trim()
          ? {
              type: headerType,
              url: headerUrl.trim(),
              ...(headerType === 'document' && fileName.trim() ? { fileName: fileName.trim() } : {}),
            }
          : undefined,
    };
    onChange(updated);
  }, [templateId, templateName, phone, bodyParams, headerType, headerUrl, fileName]);

  // When a template is selected from dropdown, auto-detect parameters
  const handleSelectTemplate = (tId: string) => {
    const found = templates.find((t) => t.templateId === tId || t.name === tId);
    setTemplateId(tId);
    if (found) {
      setTemplateName(found.name || tId);

      // Auto-detect header type
      if (
        found.headerType &&
        (found.headerType === 'image' || found.headerType === 'video' || found.headerType === 'document')
      ) {
        setHeaderType(found.headerType);
      } else {
        setHeaderType('none');
      }

      // Auto-detect body parameters
      if (found.bodyParamsCount > 0) {
        const newParams: string[] = [];
        for (let i = 0; i < found.bodyParamsCount; i++) {
          newParams.push(
            bodyParams[i] ||
              (found.sampleBodyParams && found.sampleBodyParams[i]
                ? found.sampleBodyParams[i]
                : `{{param_${i + 1}}}`)
          );
        }
        setBodyParams(newParams);
      } else {
        setBodyParams([]);
      }
    }
  };

  // Add / remove / update body params
  const handleAddBodyParam = () => {
    setBodyParams([...bodyParams, '']);
  };

  const handleUpdateBodyParam = (index: number, val: string) => {
    const copy = [...bodyParams];
    copy[index] = val;
    setBodyParams(copy);
  };

  const handleRemoveBodyParam = (index: number) => {
    setBodyParams(bodyParams.filter((_, i) => i !== index));
  };

  // Inline variable insertion helper
  const handleInsertVariable = (index: number, variable: string) => {
    const current = bodyParams[index] || '';
    handleUpdateBodyParam(index, current ? `${current} {{${variable}}}` : `{{${variable}}}`);
  };

  // File upload for header media (Image, Video, Document)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Data = reader.result as string;
        const res = await api.post('/automations/upload-media', {
          file: base64Data,
          filename: file.name,
          mediaType: headerType === 'document' ? 'pdf' : headerType,
        });

        if (res.data?.data?.mediaUrl) {
          setHeaderUrl(res.data.data.mediaUrl);
          if (headerType === 'document') {
            setFileName(file.name);
          }
        }
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      console.error('File upload failed:', err);
    } finally {
      setIsUploading(false);
    }
  };

  // Inline Save API Key
  const handleSaveInlineKey = async () => {
    if (!inlineKeyInput.trim()) return;
    if (!inlineKeyInput.trim().startsWith('ic_')) {
      setKeySaveMessage('Key must start with "ic_"');
      return;
    }

    setIsSavingKey(true);
    setKeySaveMessage(null);
    try {
      await api.patch('/settings/whatsapp-config', {
        whatsappApiKey: inlineKeyInput.trim(),
      });
      await refetchConfig();
      await refetchTemplates();
      setKeySaveMessage('API Key saved successfully!');
      setTimeout(() => setKeySaveMessage(null), 3000);
    } catch (err: any) {
      setKeySaveMessage(err.response?.data?.message || err.message || 'Failed to save key');
    } finally {
      setIsSavingKey(false);
    }
  };

  // Build the live payload preview according to the 4 user formats
  const buildCurrentPayload = (targetPhoneNumber = phone) => {
    const payload: Record<string, any> = {
      phone: targetPhoneNumber.replace(/\D/g, '') || '91XXXXXXXXXX',
      templateId: templateId || 'your_template_name',
    };

    if (bodyParams.length > 0) {
      payload.bodyParams = bodyParams;
    }

    if (headerType !== 'none' && headerUrl) {
      const headerObj: Record<string, any> = {
        type: headerType,
        url: headerUrl,
      };
      if (headerType === 'document' && fileName) {
        headerObj.fileName = fileName;
      }
      payload.headerParam = headerObj;
    }

    return payload;
  };

  const currentPayloadJson = JSON.stringify(buildCurrentPayload(), null, 2);

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(currentPayloadJson);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  // Test send live request
  const handleSendTest = async () => {
    if (!templateId) {
      setTestStatus({ status: 'error', message: 'Please select a template first.' });
      return;
    }

    setIsTesting(true);
    setTestStatus(null);
    try {
      const res = await api.post('/automations/whatsapp/send-template', {
        phone: testPhone,
        templateId,
        bodyParams: bodyParams.length > 0 ? bodyParams : undefined,
        headerParam:
          headerType !== 'none' && headerUrl
            ? {
                type: headerType,
                url: headerUrl,
                fileName: headerType === 'document' ? fileName : undefined,
              }
            : undefined,
      });

      setTestStatus({
        status: 'success',
        message: `Success: ${JSON.stringify(res.data?.data || 'Template queued')}`,
      });
    } catch (err: any) {
      setTestStatus({
        status: 'error',
        message: err.response?.data?.message || err.response?.data?.error || err.message,
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* 1. API Key Status Card */}
      <div
        className={`p-3 rounded-xl border transition-all ${
          isKeyConfigured
            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60'
            : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key
              className={`w-4 h-4 ${
                isKeyConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            />
            <span className="font-bold text-slate-800 dark:text-slate-100">
              WhatsApp Integration Key (X-API-Key)
            </span>
          </div>
          {isKeyConfigured ? (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Connected
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              Key Required
            </span>
          )}
        </div>

        {isKeyConfigured ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
            Active Key: {activeKey.substring(0, 5)}••••••••••••
          </p>
        ) : (
          <div className="mt-2 space-y-2">
            <p className="text-[11px] text-amber-700 dark:text-amber-300">
              Enter your WhatsApp CRM X-API-Key (starts with <code className="font-mono font-bold">ic_</code>):
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="ic_your_api_key_here"
                value={inlineKeyInput}
                onChange={(e) => setInlineKeyInput(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <button
                type="button"
                onClick={handleSaveInlineKey}
                disabled={isSavingKey || !inlineKeyInput.trim()}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition-colors disabled:opacity-50"
              >
                {isSavingKey ? 'Saving...' : 'Save Key'}
              </button>
            </div>
            {keySaveMessage && (
              <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                {keySaveMessage}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 2. Recipient Phone Number */}
      <div className="space-y-1.5">
        <label className="font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
          <span>Recipient Phone Number</span>
          <span className="text-[10px] font-normal text-slate-400">Country code, no '+'</span>
        </label>
        <div className="space-y-1">
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. {{phone}} or 91XXXXXXXXXX"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-slate-400">Insert:</span>
            {['{{phone}}', '{{whatsapp_id}}', '{{contact.phone}}'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPhone(v)}
                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Template Selection */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="font-bold text-slate-700 dark:text-slate-200">
            Select WhatsApp Template
          </label>
          <button
            type="button"
            onClick={() => refetchTemplates()}
            disabled={isLoadingTemplates || isRefetchingTemplates}
            className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            <RefreshCw
              className={`w-3 h-3 ${isLoadingTemplates || isRefetchingTemplates ? 'animate-spin' : ''}`}
            />
            Refresh Templates
          </button>
        </div>

        <div className="space-y-1.5">
          <input
            type="text"
            placeholder="Search templates by name..."
            value={templateSearch}
            onChange={(e) => setTemplateSearch(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <select
            value={templateId}
            onChange={(e) => handleSelectTemplate(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">-- Choose a template ({templates.length} available) --</option>
            {templates
              .filter((t) => {
                if (!templateSearch.trim()) return true;
                const q = templateSearch.toLowerCase();
                return (
                  (t.name || '').toLowerCase().includes(q) ||
                  (t.templateId || '').toLowerCase().includes(q)
                );
              })
              .map((t) => (
                <option key={t.templateId} value={t.templateId}>
                  {t.name} ({t.category || 'UTILITY'}){t.bodyParamsCount > 0 ? ` [${t.bodyParamsCount} params]` : ''}{t.headerType && t.headerType !== 'none' ? ` [Header: ${t.headerType}]` : ''}
                </option>
              ))}
          </select>
        </div>

        {/* Selected Template Preview Box */}
        {selectedTemplate && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  {selectedTemplate.category || 'UTILITY'}
                </span>
                {selectedTemplate.headerType && selectedTemplate.headerType !== 'none' && (
                  <span className="font-semibold px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 uppercase">
                    Header: {selectedTemplate.headerType}
                  </span>
                )}
              </div>
              <span className="text-slate-400 font-mono">
                Lang: {selectedTemplate.language || 'en'}
              </span>
            </div>
            {selectedTemplate.bodyText && (
              <p className="text-[11px] text-slate-700 dark:text-slate-200 italic bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/50 dark:border-slate-800 whitespace-pre-wrap">
                "{selectedTemplate.bodyText}"
              </p>
            )}
          </div>
        )}
      </div>

      {/* 4. Body Parameters (Format 2: Template With Body Parameters) */}
      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div>
            <label className="font-bold text-slate-700 dark:text-slate-200 block">
              Body Parameters ({bodyParams.length})
            </label>
            <p className="text-[10px] text-slate-400">
              Maps to <code className="font-mono font-bold">bodyParams: ["Param1", "Param2"]</code>
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddBodyParam}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-semibold text-[11px] transition-colors"
          >
            <Plus className="w-3 h-3" />
            Add Parameter
          </button>
        </div>

        {bodyParams.length === 0 ? (
          <p className="text-[10px] text-slate-400 italic">
            No body parameters needed for this template. (Matches Format 1: Without Parameters)
          </p>
        ) : (
          <div className="space-y-2.5">
            {bodyParams.map((param, index) => (
              <div
                key={index}
                className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600 dark:text-slate-300 text-[11px]">
                    Parameter {index + 1} (e.g. &#123;&#123;{index + 1}&#125;&#125;)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBodyParam(index)}
                    className="text-rose-500 hover:text-rose-700 p-0.5 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={param}
                  onChange={(e) => handleUpdateBodyParam(index, e.target.value)}
                  placeholder={`Value for Param ${index + 1} (e.g. {{name}} or custom text)`}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />

                {/* Variable insertion chips */}
                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  <span className="text-[10px] text-slate-400">Insert:</span>
                  {['name', 'username', 'phone', 'first_name', 'date'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleInsertVariable(index, v)}
                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-mono hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                    >
                      &#123;&#123;{v}&#125;&#125;
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Header Media URL & File Name (Format 3 & Format 4) */}
      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div>
          <label className="font-bold text-slate-700 dark:text-slate-200 block">
            Header Media / Document Parameter
          </label>
          <p className="text-[10px] text-slate-400">
            For templates requiring an image, video, or document attachment
          </p>
        </div>

        {/* Header Type Selector */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'none', label: 'None', icon: null },
              { id: 'image', label: 'Image', icon: <ImageIcon className="w-3 h-3" /> },
              { id: 'video', label: 'Video', icon: <Video className="w-3 h-3" /> },
              { id: 'document', label: 'Document', icon: <FileText className="w-3 h-3" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setHeaderType(item.id)}
              className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg font-semibold text-[11px] border transition-all ${
                headerType === item.id
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        {headerType !== 'none' && (
          <div className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
            {/* Media URL Input */}
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 dark:text-slate-200 text-[11px]">
                {headerType === 'image' && 'Image URL (Format 3)'}
                {headerType === 'video' && 'Video URL'}
                {headerType === 'document' && 'Document URL (Format 4)'}
              </label>
              <input
                type="text"
                value={headerUrl}
                onChange={(e) => setHeaderUrl(e.target.value)}
                placeholder="https://example.com/media.jpg or upload below"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
              />
            </div>

            {/* Document Original File Name (Format 4 requirement) */}
            {headerType === 'document' && (
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-200 text-[11px]">
                  Original File Name (<code className="font-mono">fileName</code>)
                </label>
                <input
                  type="text"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="e.g. Invoice_101.pdf"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            )}

            {/* File Upload Option */}
            <div className="pt-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 text-[11px] font-medium transition-colors">
                <Upload className="w-3.5 h-3.5 text-emerald-500" />
                <span>{isUploading ? 'Uploading file...' : 'Or Upload File From Computer'}</span>
                <input
                  type="file"
                  onChange={handleFileUpload}
                  disabled={isUploading}
                  className="hidden"
                  accept={
                    headerType === 'image'
                      ? 'image/*'
                      : headerType === 'video'
                      ? 'video/*'
                      : '.pdf,.doc,.docx,.xls,.xlsx'
                  }
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* 6. Collapsible JSON Payload Preview (Shows exact 4 formats) */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
        <button
          type="button"
          onClick={() => setShowJsonPreview(!showJsonPreview)}
          className="w-full flex items-center justify-between text-slate-600 dark:text-slate-300 font-semibold text-[11px] p-1.5 rounded hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5 text-emerald-500" />
            Payload Preview (POST https://backend-crm.intency.in/api/external/send-template)
          </span>
          {showJsonPreview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {showJsonPreview && (
          <div className="relative p-2.5 rounded-xl bg-slate-950 text-slate-200 font-mono text-[10px] space-y-1 overflow-x-auto">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800 text-[9px] text-slate-400">
              <span>Headers: X-API-Key: {activeKey ? `${activeKey.substring(0, 5)}...` : 'ic_...'}</span>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
              >
                {copiedPayload ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedPayload ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="text-emerald-400 leading-relaxed">{currentPayloadJson}</pre>
          </div>
        )}
      </div>

      {/* 7. Live Test Sending */}
      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
        <span className="font-bold text-slate-800 dark:text-slate-100 text-[11px] block">
          Test WhatsApp Dispatch
        </span>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={testPhone}
            onChange={(e) => setTestPhone(e.target.value)}
            placeholder="91XXXXXXXXXX"
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          <button
            type="button"
            onClick={handleSendTest}
            disabled={isTesting || !templateId}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition-colors disabled:opacity-50"
          >
            <Send className="w-3 h-3" />
            {isTesting ? 'Sending...' : 'Test Send'}
          </button>
        </div>

        {testStatus && (
          <div
            className={`p-2 rounded-lg text-[10px] ${
              testStatus.status === 'success'
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
            }`}
          >
            {testStatus.message}
          </div>
        )}
      </div>
    </div>
  );
};

