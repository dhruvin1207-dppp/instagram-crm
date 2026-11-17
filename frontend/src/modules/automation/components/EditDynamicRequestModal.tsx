import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Trash2,
  Plus,
  Play,
  Save,
  Clock,
  HelpCircle,
  FileText,
  Check,
  AlertCircle,
  Copy,
  Code2,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2,
  User,
  Shield,
  Layers,
  Search,
  Mail,
  Phone,
  Ban,
  Instagram,
} from 'lucide-react';
import {
  ContentBlock,
  DynamicRequestConfig,
  DynamicRequestMethod,
  DynamicRequestHeader,
  DynamicRequestBodyField,
  DynamicResponseMapping,
} from '../types';
import { api } from '../../../lib/api';

interface EditDynamicRequestModalProps {
  isOpen: boolean;
  block: ContentBlock;
  automationId?: string;
  nodeId?: string;
  onSave: (updatedBlock: ContentBlock) => void;
  onClose: () => void;
}

type TabType = 'headers' | 'body' | 'response' | 'mapping';

export const EditDynamicRequestModal: React.FC<EditDynamicRequestModalProps> = ({
  isOpen,
  block,
  automationId,
  nodeId,
  onSave,
  onClose,
}) => {
  // Normalize existing config
  const initialConfig: DynamicRequestConfig = useMemo(() => {
    const raw = block.dynamicRequest || block.config?.dynamicRequest || block.config || {};
    return {
      method: (raw.method as DynamicRequestMethod) || 'POST',
      url: raw.url || '',
      headers:
        raw.headers && raw.headers.length > 0
          ? raw.headers
          : [{ id: 'h_1', key: 'Content-Type', value: 'application/json' }],
      bodyMode: raw.bodyMode || 'fields',
      bodyFields:
        raw.bodyFields && raw.bodyFields.length > 0
          ? raw.bodyFields
          : [],
      rawBody: raw.rawBody || '{\n  \n}',
      includeFullContactData: Boolean(raw.includeFullContactData),
      queryParams: raw.queryParams || [],
      responseMappings: raw.responseMappings || [],
      timeout: raw.timeout || 30000,
      testContactId: raw.testContactId || '',
      lastTestResult: raw.lastTestResult,
    };
  }, [block]);

  const [activeTab, setActiveTab] = useState<TabType>('headers');
  const [method, setMethod] = useState<DynamicRequestMethod>(initialConfig.method);
  const [url, setUrl] = useState<string>(initialConfig.url);
  const [headers, setHeaders] = useState<DynamicRequestHeader[]>(initialConfig.headers);
  const [bodyMode, setBodyMode] = useState<'fields' | 'raw'>(initialConfig.bodyMode || 'fields');
  const [bodyFields, setBodyFields] = useState<DynamicRequestBodyField[]>(initialConfig.bodyFields || []);
  const [rawBody, setRawBody] = useState<string>(initialConfig.rawBody || '{\n  \n}');
  const [includeFullContactData, setIncludeFullContactData] = useState<boolean>(
    Boolean(initialConfig.includeFullContactData)
  );
  const [queryParams, setQueryParams] = useState<DynamicRequestHeader[]>(initialConfig.queryParams || []);
  const [responseMappings, setResponseMappings] = useState<DynamicResponseMapping[]>(
    initialConfig.responseMappings
  );
  const [testContactId, setTestContactId] = useState<string>(initialConfig.testContactId || '');

  // Testing & Execution state
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<any>(initialConfig.lastTestResult || null);
  const [urlError, setUrlError] = useState<string | null>(null);

  // Contacts search for testing
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactSearch, setContactSearch] = useState('');
  const [contactDropdownOpen, setContactDropdownOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<any>(null);

  // Variable insertion popover
  const [variablePickerOpen, setVariablePickerOpen] = useState(false);
  const [activeVariableTarget, setActiveVariableTarget] = useState<{
    type: 'url' | 'header' | 'field' | 'rawBody';
    index?: number;
  } | null>(null);

  // Drawer / Sub-modal states
  const [logsOpen, setLogsOpen] = useState(false);
  const [logs, setLogs] = useState<any[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);

  // Field Picker Popover state for "(+) Add a Field"
  const [fieldPickerOpen, setFieldPickerOpen] = useState(false);
  const [fieldPickerCategory, setFieldPickerCategory] = useState<'system' | 'custom'>('system');
  const [fieldPickerSearch, setFieldPickerSearch] = useState('');
  const [instagramSectionExpanded, setInstagramSectionExpanded] = useState(false);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const fieldPickerRef = useRef<HTMLDivElement>(null);
  const addFieldBtnRef = useRef<HTMLButtonElement>(null);

  // Load custom fields for workspace
  useEffect(() => {
    if (!isOpen) return;
    api
      .get('/custom-fields')
      .then((res) => {
        const list = res.data?.data || res.data || [];
        setCustomFields(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        console.warn('Could not load custom fields:', err);
      });
  }, [isOpen]);

  // Click outside to close Field Picker popover
  useEffect(() => {
    if (!fieldPickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        fieldPickerRef.current &&
        !fieldPickerRef.current.contains(e.target as Node) &&
        addFieldBtnRef.current &&
        !addFieldBtnRef.current.contains(e.target as Node)
      ) {
        setFieldPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [fieldPickerOpen]);

  // Sync when initial block changes
  useEffect(() => {
    setMethod(initialConfig.method);
    setUrl(initialConfig.url);
    setHeaders(initialConfig.headers);
    setBodyMode(initialConfig.bodyMode || 'fields');
    setBodyFields(initialConfig.bodyFields || []);
    setRawBody(initialConfig.rawBody || '{\n  \n}');
    setIncludeFullContactData(Boolean(initialConfig.includeFullContactData));
    setQueryParams(initialConfig.queryParams || []);
    setResponseMappings(initialConfig.responseMappings || []);
    setTestContactId(initialConfig.testContactId || '');
    setTestResult(initialConfig.lastTestResult || null);
  }, [initialConfig]);

  // Load contacts for testing
  useEffect(() => {
    if (!isOpen) return;
    api
      .get('/contacts?limit=50')
      .then((res) => {
        const list = Array.isArray(res.data?.data)
          ? res.data.data
          : Array.isArray(res.data?.data?.contacts)
          ? res.data.data.contacts
          : Array.isArray(res.data?.contacts)
          ? res.data.contacts
          : Array.isArray(res.data)
          ? res.data
          : [];
        setContacts(list);
        if (testContactId && list.length > 0) {
          const match = list.find((c: any) => c._id === testContactId || c.id === testContactId);
          if (match) {
            setSelectedContact(match);
          } else {
            setSelectedContact(list[0]);
            setTestContactId(list[0]._id || list[0].id);
          }
        } else if (list.length > 0) {
          setSelectedContact(list[0]);
          setTestContactId(list[0]._id || list[0].id);
        }
      })
      .catch((err) => {
        console.warn('Could not load contacts for testing:', err);
      });
  }, [isOpen, testContactId]);

  // Validate URL onChange
  const handleUrlChange = (val: string) => {
    setUrl(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setUrlError(null);
      return;
    }
    if (!trimmed.toLowerCase().startsWith('https://')) {
      setUrlError('Only HTTPS URLs are allowed (e.g. https://api.example.com)');
    } else {
      setUrlError(null);
    }
  };

  // Header helpers
  const handleAddHeader = () => {
    setHeaders([...headers, { id: `h_${Date.now()}`, key: '', value: '' }]);
  };

  const handleUpdateHeader = (index: number, key: string, value: string) => {
    const next = [...headers];
    next[index] = { ...next[index], key, value };
    setHeaders(next);
  };

  const handleRemoveHeader = (index: number) => {
    setHeaders(headers.filter((_, idx) => idx !== index));
  };

  // Body Fields helpers
  const handleAddField = () => {
    setFieldPickerOpen((prev) => !prev);
  };

  interface FieldOptionItem {
    label: string;
    key: string;
    value: string;
    type: 'string' | 'number' | 'boolean';
    iconType: 'text' | 'number' | 'boolean' | 'email' | 'phone' | 'clock' | 'circle' | 'slash';
    isFullContactData?: boolean;
  }

  const systemStandardFields: FieldOptionItem[] = [
    { label: 'First Name', key: 'first_name', value: '{{contact.first_name}}', type: 'string', iconType: 'text' },
    { label: 'Last Name', key: 'last_name', value: '{{contact.last_name}}', type: 'string', iconType: 'text' },
    { label: 'Full Name', key: 'full_name', value: '{{contact.name}}', type: 'string', iconType: 'text' },
    { label: 'Email', key: 'email', value: '{{contact.email}}', type: 'string', iconType: 'email' },
    { label: 'Phone', key: 'phone', value: '{{contact.phone}}', type: 'string', iconType: 'phone' },
    { label: 'Last Text Input', key: 'last_input', value: '{{last_message.text}}', type: 'string', iconType: 'text' },
    { label: 'Subscribed', key: 'subscribed_at', value: '{{contact.subscribed_at}}', type: 'string', iconType: 'clock' },
    { label: 'Contact Id', key: 'contact_id', value: '{{contact.id}}', type: 'number', iconType: 'number' },
    { label: 'Last Reply Type', key: 'last_reply_type', value: '{{contact.last_reply_type}}', type: 'string', iconType: 'slash' },
    { label: 'Full Contact Data', key: 'full_contact_data', value: '', type: 'string', iconType: 'text', isFullContactData: true },
  ];

  const instagramSystemFields: FieldOptionItem[] = [
    { label: 'Last Interaction', key: 'last_interaction', value: '{{contact.last_interaction}}', type: 'string', iconType: 'clock' },
    { label: 'Last Seen', key: 'last_seen', value: '{{contact.last_seen}}', type: 'string', iconType: 'clock' },
    { label: 'Messaging window segment', key: 'messaging_window_segment', value: '{{contact.messaging_window_segment}}', type: 'string', iconType: 'circle' },
    { label: 'Follower Count', key: 'follower_count', value: '{{contact.follower_count}}', type: 'number', iconType: 'number' },
    { label: 'Username', key: 'username', value: '{{contact.username}}', type: 'string', iconType: 'text' },
    { label: 'Opted-in', key: 'opted_in', value: '{{contact.opted_in}}', type: 'boolean', iconType: 'boolean' },
    { label: 'Follows your account', key: 'follows_your_account', value: '{{contact.follows_your_account}}', type: 'boolean', iconType: 'boolean' },
    { label: 'Verified', key: 'is_verified', value: '{{contact.is_verified}}', type: 'boolean', iconType: 'boolean' },
    { label: 'Business Follows Contact', key: 'business_follows_contact', value: '{{contact.business_follows_contact}}', type: 'boolean', iconType: 'boolean' },
    { label: 'Page Name', key: 'page_name', value: '{{instagram_account.name}}', type: 'string', iconType: 'text' },
  ];

  const renderFieldIcon = (iconType: string) => {
    switch (iconType) {
      case 'text':
        return (
          <span className="w-4 h-4 flex items-center justify-center text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">
            T
          </span>
        );
      case 'number':
        return (
          <span className="w-4 h-4 flex items-center justify-center text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">
            #
          </span>
        );
      case 'boolean':
        return (
          <span className="w-4 h-4 flex items-center justify-center text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">
            %
          </span>
        );
      case 'email':
        return <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />;
      case 'phone':
        return <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />;
      case 'clock':
        return <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />;
      case 'circle':
        return <span className="w-2.5 h-2.5 rounded-full border border-slate-400 inline-block" />;
      case 'slash':
        return <Ban className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />;
      default:
        return (
          <span className="w-4 h-4 flex items-center justify-center text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">
            T
          </span>
        );
    }
  };

  const handleSelectFieldOption = (item: FieldOptionItem) => {
    if (item.isFullContactData) {
      setIncludeFullContactData(true);
      setFieldPickerOpen(false);
      return;
    }

    const newField: DynamicRequestBodyField = {
      id: `f_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      key: item.key,
      value: item.value,
      type: item.type,
    };

    setBodyFields((prev) => [...prev, newField]);
    setFieldPickerOpen(false);
  };

  const handleSelectCustomField = (cf: any) => {
    const key = cf.name || cf.key || 'custom_field';
    const type: 'string' | 'number' | 'boolean' =
      cf.type === 'number' ? 'number' : cf.type === 'boolean' ? 'boolean' : 'string';
    const newField: DynamicRequestBodyField = {
      id: `f_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      key,
      value: `{{contact.customFields.${key}}}`,
      type,
    };
    setBodyFields((prev) => [...prev, newField]);
    setFieldPickerOpen(false);
  };

  const handleUpdateField = (index: number, updates: Partial<DynamicRequestBodyField>) => {
    const next = [...bodyFields];
    next[index] = { ...next[index], ...updates };
    setBodyFields(next);
  };

  const handleRemoveField = (index: number) => {
    setBodyFields(bodyFields.filter((_, idx) => idx !== index));
  };

  // Add Full Contact Data button
  const handleAddFullContactData = () => {
    setIncludeFullContactData(true);
  };

  const filteredStandardFields = useMemo(() => {
    const q = fieldPickerSearch.trim().toLowerCase();
    if (!q) return systemStandardFields;
    return systemStandardFields.filter(
      (f) => f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q)
    );
  }, [fieldPickerSearch]);

  const filteredInstagramFields = useMemo(() => {
    const q = fieldPickerSearch.trim().toLowerCase();
    if (!q) return instagramSystemFields;
    return instagramSystemFields.filter(
      (f) => f.label.toLowerCase().includes(q) || f.key.toLowerCase().includes(q)
    );
  }, [fieldPickerSearch]);

  const filteredCustomFields = useMemo(() => {
    const q = fieldPickerSearch.trim().toLowerCase();
    if (!q) return customFields;
    return customFields.filter((cf) => {
      const name = (cf.name || cf.key || '').toLowerCase();
      return name.includes(q);
    });
  }, [customFields, fieldPickerSearch]);

  // Response Mapping helpers
  const handleAddMapping = () => {
    setResponseMappings([
      ...responseMappings,
      {
        id: `map_${Date.now()}`,
        jsonPath: '',
        variableName: '',
        destination: 'automation_variable',
      },
    ]);
  };

  const handleUpdateMapping = (index: number, updates: Partial<DynamicResponseMapping>) => {
    const next = [...responseMappings];
    next[index] = { ...next[index], ...updates };
    setResponseMappings(next);
  };

  const handleRemoveMapping = (index: number) => {
    setResponseMappings(responseMappings.filter((_, idx) => idx !== index));
  };

  // Variable Insertion popover
  const availableVariables = [
    { label: 'First Name', value: '{{contact.first_name}}', category: 'Contact' },
    { label: 'Last Name', value: '{{contact.last_name}}', category: 'Contact' },
    { label: 'Username', value: '{{contact.username}}', category: 'Contact' },
    { label: 'Instagram ID', value: '{{contact.instagram_id}}', category: 'Contact' },
    { label: 'Email', value: '{{contact.email}}', category: 'Contact' },
    { label: 'Phone', value: '{{contact.phone}}', category: 'Contact' },
    { label: 'Last Message Text', value: '{{last_message.text}}', category: 'Conversation' },
    { label: 'Workspace ID', value: '{{workspace.id}}', category: 'System' },
  ];

  const handleInsertVariable = (variableValue: string) => {
    if (!activeVariableTarget) return;

    if (activeVariableTarget.type === 'url') {
      setUrl((prev) => prev + variableValue);
    } else if (activeVariableTarget.type === 'header' && activeVariableTarget.index !== undefined) {
      const idx = activeVariableTarget.index;
      const current = headers[idx];
      if (current) {
        handleUpdateHeader(idx, current.key, (current.value || '') + variableValue);
      }
    } else if (activeVariableTarget.type === 'field' && activeVariableTarget.index !== undefined) {
      const idx = activeVariableTarget.index;
      const current = bodyFields[idx];
      if (current) {
        handleUpdateField(idx, { value: (current.value || '') + variableValue });
      }
    } else if (activeVariableTarget.type === 'rawBody') {
      setRawBody((prev) => prev + variableValue);
    }

    setVariablePickerOpen(false);
    setActiveVariableTarget(null);
  };

  // Generate live JSON preview on the right
  const liveJsonPreview = useMemo(() => {
    if (bodyMode === 'raw') {
      try {
        const parsed = JSON.parse(rawBody);
        return JSON.stringify(parsed, null, 2);
      } catch {
        return rawBody;
      }
    }

    const obj: Record<string, any> = {};
    if (includeFullContactData) {
      obj.instagram_id = '{{contact.instagram_id}}';
      obj.username = '{{contact.username}}';
      obj.first_name = '{{contact.first_name}}';
      obj.last_name = '{{contact.last_name}}';
      obj.email = '{{contact.email}}';
      obj.phone = '{{contact.phone}}';
    }

    bodyFields.forEach((f) => {
      if (f.key && f.key.trim()) {
        const k = f.key.trim();
        if (f.type === 'number') {
          const num = Number(f.value);
          obj[k] = isNaN(num) ? f.value : num;
        } else if (f.type === 'boolean') {
          obj[k] = f.value === 'true' || f.value === true;
        } else {
          obj[k] = f.value;
        }
      }
    });

    return JSON.stringify(obj, null, 2);
  }, [bodyMode, rawBody, bodyFields, includeFullContactData]);

  // Test Request Handler
  const handleTestRequest = async () => {
    if (!url.trim()) {
      setUrlError('Request URL is required.');
      return;
    }
    if (!url.trim().toLowerCase().startsWith('https://')) {
      setUrlError('Only HTTPS URLs are allowed.');
      return;
    }

    setIsTesting(true);
    try {
      const res = await api.post('/automations/test-dynamic-request', {
        method,
        url: url.trim(),
        headers,
        bodyMode,
        bodyFields,
        rawBody,
        includeFullContactData,
        queryParams,
        responseMappings,
        timeout: 30000,
        testContactId: selectedContact?._id || selectedContact?.id || testContactId,
        automationId,
        nodeId,
      });

      const data = res.data?.data || res.data;
      setTestResult(data);
      setActiveTab('response');
    } catch (err: any) {
      setTestResult({
        success: false,
        statusCode: err.response?.status || 500,
        statusText: err.response?.data?.error || err.message || 'Execution Error',
        executionTimeMs: 0,
        headers: {},
        data: null,
        error: err.response?.data?.error || err.message || 'Test request failed.',
      });
      setActiveTab('response');
    } finally {
      setIsTesting(false);
    }
  };

  // Save handler
  const handleSaveModal = () => {
    if (!url.trim()) {
      setUrlError('Request URL is required.');
      return;
    }
    if (!url.trim().toLowerCase().startsWith('https://')) {
      setUrlError('Only HTTPS URLs are allowed.');
      return;
    }

    const updatedConfig: DynamicRequestConfig = {
      method,
      url: url.trim(),
      headers,
      bodyMode,
      bodyFields,
      rawBody,
      includeFullContactData,
      queryParams,
      responseMappings,
      timeout: 30000,
      testContactId: selectedContact?._id || selectedContact?.id || testContactId,
      lastTestResult: testResult || undefined,
    };

    onSave({
      ...block,
      dynamicRequest: updatedConfig,
      config: {
        ...(block.config || {}),
        ...updatedConfig,
        dynamicRequest: updatedConfig,
      },
    });
    onClose();
  };

  // View Logs Drawer loader
  const handleOpenLogs = () => {
    setLogsOpen(true);
    setLoadingLogs(true);
    const query = new URLSearchParams();
    if (automationId) query.set('automationId', automationId);
    if (nodeId) query.set('nodeId', nodeId);
    query.set('limit', '30');

    api
      .get(`/automations/dynamic-request-logs?${query.toString()}`)
      .then((res) => {
        const list = res.data?.data || res.data || [];
        setLogs(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        console.error('Failed to load request logs:', err);
      })
      .finally(() => {
        setLoadingLogs(false);
      });
  };

  // Helper to safely extract response path for mapping preview
  const extractPathPreview = (path: string) => {
    if (!testResult?.data || !path) return null;
    const normalized = path.replace(/\[(\w+)\]/g, '.$1').replace(/^\./, '');
    const parts = normalized.split('.');
    let curr = testResult.data;
    for (const p of parts) {
      if (curr === null || curr === undefined) return undefined;
      curr = curr[p];
    }
    return curr;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
      <div
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header matching ManyChat Screenshot 2 */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
            Edit Request
          </h2>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleOpenLogs}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1.5 transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>View logs</span>
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1.5 transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Help</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Request Configuration Section (Screenshot 2 & 3) */}
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-850/40 shrink-0 space-y-3">
          <div className="grid grid-cols-12 gap-3 items-start">
            {/* 1. Request Type */}
            <div className="col-span-3 sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Request Type
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as DynamicRequestMethod)}
                className="w-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs cursor-pointer"
              >
                <option value="POST">POST</option>
                <option value="GET">GET</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
              </select>
            </div>

            {/* 2. Request URL */}
            <div className="col-span-9 sm:col-span-6">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  Request URL
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  Only https links are allowed
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={url}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  placeholder="Enter URL (e.g. https://manychat.com)"
                  className={`w-full text-xs bg-white dark:bg-slate-800 border rounded-xl pl-3 pr-9 py-2 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 shadow-2xs ${
                    urlError
                      ? 'border-rose-400 focus:ring-rose-500'
                      : 'border-slate-300 dark:border-slate-700 focus:ring-blue-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setActiveVariableTarget({ type: 'url' });
                    setVariablePickerOpen(true);
                  }}
                  className="absolute right-2 px-1.5 py-1 text-slate-500 hover:text-blue-600 rounded text-xs font-mono font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition-colors"
                  title="Insert variable"
                >
                  &#123;&#125;
                </button>
              </div>
              {urlError && (
                <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>{urlError}</span>
                </p>
              )}
            </div>

            {/* 3. Contact for Testing */}
            <div className="col-span-12 sm:col-span-4 relative">
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Contact for testing &#9432;
              </label>
              <div className="relative">
                <div
                  onClick={() => setContactDropdownOpen(!contactDropdownOpen)}
                  className="w-full flex items-center justify-between text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 shadow-2xs cursor-pointer hover:border-blue-400 transition-colors"
                >
                  <span className="truncate font-medium">
                    {selectedContact ? (
                      <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold">
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span>@{selectedContact.username || selectedContact.fullName || 'Contact'}</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">Select contact for testing...</span>
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    {selectedContact && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedContact(null);
                          setTestContactId('');
                        }}
                        className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </div>
                </div>

                {/* Autocomplete / contact selection list */}
                {contactDropdownOpen && contacts.length > 0 && (
                  <div
                    className="absolute left-0 right-0 top-full mt-1 max-h-48 overflow-y-auto bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 p-1.5 space-y-1 animate-in fade-in duration-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="relative mb-1">
                      <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400" />
                      <input
                        type="text"
                        autoFocus
                        value={contactSearch}
                        onChange={(e) => setContactSearch(e.target.value)}
                        placeholder="Search contact..."
                        className="w-full pl-7 pr-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    {contacts
                      .filter((c) => {
                        if (!contactSearch.trim()) return true;
                        const q = contactSearch.toLowerCase();
                        return (
                          (c.username && c.username.toLowerCase().includes(q)) ||
                          (c.fullName && c.fullName.toLowerCase().includes(q)) ||
                          (c.email && c.email.toLowerCase().includes(q))
                        );
                      })
                      .slice(0, 15)
                      .map((c) => {
                        const isChosen = selectedContact && (selectedContact._id === c._id || selectedContact.id === c._id);
                        return (
                          <div
                            key={c._id || c.id}
                            onClick={() => {
                              setSelectedContact(c);
                              setTestContactId(c._id || c.id);
                              setContactDropdownOpen(false);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs cursor-pointer transition-colors ${
                              isChosen
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <User className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{c.fullName || c.username}</span>
                              <span className="text-[10px] text-slate-400 truncate">
                                @{c.username || 'user'}
                              </span>
                            </div>
                            {isChosen && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Navigation Tabs (Headers | Body | Response | Response mapping) */}
        <div className="px-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-6 shrink-0 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('headers')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'headers'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Headers
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('body')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'body'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {['POST', 'PUT'].includes(method) ? 'Body' : 'Query Params'}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('response')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
              activeTab === 'response'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>Response</span>
            {testResult && (
              <span
                className={`w-2 h-2 rounded-full ${
                  testResult.success ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mapping')}
            className={`py-3 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'mapping'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Response mapping
          </button>
        </div>

        {/* Main Tab Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: HEADERS */}
          {activeTab === 'headers' && (
            <div className="space-y-4">
              {headers.length > 0 && (
                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1">
                    <div className="col-span-5">Key</div>
                    <div className="col-span-6">Value</div>
                    <div className="col-span-1 text-center"></div>
                  </div>

                  {headers.map((h, idx) => (
                    <div key={h.id || idx} className="grid grid-cols-12 gap-3 items-center">
                      <div className="col-span-5">
                        <input
                          type="text"
                          value={h.key}
                          onChange={(e) => handleUpdateHeader(idx, e.target.value, h.value)}
                          placeholder="e.g. Authorization"
                          className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                        />
                      </div>

                      <div className="col-span-6 relative flex items-center">
                        <input
                          type="text"
                          value={h.value}
                          onChange={(e) => handleUpdateHeader(idx, h.key, e.target.value)}
                          placeholder="e.g. Bearer {{token}}"
                          className="w-full text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-3 pr-9 py-2 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setActiveVariableTarget({ type: 'header', index: idx });
                            setVariablePickerOpen(true);
                          }}
                          className="absolute right-2 px-1.5 py-1 text-slate-500 hover:text-blue-600 rounded text-xs font-mono font-bold bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 transition-colors"
                          title="Insert variable"
                        >
                          &#123;&#125;
                        </button>
                      </div>

                      <div className="col-span-1 flex justify-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveHeader(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete header"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={handleAddHeader}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 pt-1"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Request Header</span>
              </button>
            </div>
          )}

          {/* TAB 2: BODY (Visual Fields vs Raw JSON with Live Preview matching Screenshot 4) */}
          {activeTab === 'body' && (
            <div className="space-y-3">
              {/* Header Action Bar */}
              <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Request Body
                  </span>

                  {['POST', 'PUT'].includes(method) && (
                    <>
                      <button
                        type="button"
                        onClick={handleAddFullContactData}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline"
                      >
                        + Add Full Contact Data
                      </button>

                      <div className="relative">
                        <button
                          ref={addFieldBtnRef}
                          type="button"
                          onClick={handleAddField}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          (+) Add a Field
                        </button>

                        {/* FIELD PICKER POPOVER matching ManyChat Screenshot 1, 2, 3 */}
                        {fieldPickerOpen && (
                          <div
                            ref={fieldPickerRef}
                            className="absolute top-full left-0 mt-2 z-50 w-[420px] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col"
                            style={{ minHeight: '340px' }}
                          >
                            {/* Search bar & Help header */}
                            <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900">
                              <div className="relative flex-1">
                                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                  type="text"
                                  value={fieldPickerSearch}
                                  onChange={(e) => setFieldPickerSearch(e.target.value)}
                                  placeholder="Search..."
                                  autoFocus
                                  className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                              </div>
                              <div className="flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 px-1 font-medium select-none">
                                <HelpCircle className="w-3.5 h-3.5 text-blue-500" />
                                <span>Help</span>
                              </div>
                            </div>

                            {/* Two-Column Selector */}
                            <div className="flex flex-1 min-h-[290px] divide-x divide-slate-100 dark:divide-slate-800">
                              {/* Left Category Column */}
                              <div className="w-[140px] shrink-0 p-2 space-y-1 bg-slate-50/70 dark:bg-slate-900/40">
                                <button
                                  type="button"
                                  onClick={() => setFieldPickerCategory('system')}
                                  className={`w-full text-left text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors ${
                                    fieldPickerCategory === 'system'
                                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/40 dark:hover:bg-slate-800/50'
                                  }`}
                                >
                                  System Fields
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFieldPickerCategory('custom')}
                                  className={`w-full text-left text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors ${
                                    fieldPickerCategory === 'custom'
                                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs'
                                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/40 dark:hover:bg-slate-800/50'
                                  }`}
                                >
                                  Custom User Fields
                                </button>
                              </div>

                              {/* Right Fields List */}
                              <div className="flex-1 p-2 max-h-[300px] overflow-y-auto space-y-0.5">
                                {fieldPickerCategory === 'system' ? (
                                  <>
                                    {filteredStandardFields.map((item) => (
                                      <button
                                        type="button"
                                        key={item.key}
                                        onClick={() => handleSelectFieldOption(item)}
                                        className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors group"
                                      >
                                        <div className="w-4 h-4 flex items-center justify-center shrink-0">
                                          {renderFieldIcon(item.iconType)}
                                        </div>
                                        <span className="text-xs text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 font-medium">
                                          {item.label}
                                        </span>
                                      </button>
                                    ))}

                                    {/* Instagram Collapsible Section */}
                                    <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800">
                                      <button
                                        type="button"
                                        onClick={() => setInstagramSectionExpanded(!instagramSectionExpanded)}
                                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                                      >
                                        <div className="flex items-center gap-2">
                                          <Instagram className="w-3.5 h-3.5 text-pink-500" />
                                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                            Instagram
                                          </span>
                                        </div>
                                        {instagramSectionExpanded || fieldPickerSearch.trim() ? (
                                          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                                        )}
                                      </button>

                                      {(instagramSectionExpanded || (fieldPickerSearch.trim() && filteredInstagramFields.length > 0)) && (
                                        <div className="pl-3 space-y-0.5 mt-0.5">
                                          {filteredInstagramFields.map((item) => (
                                            <button
                                              type="button"
                                              key={item.key}
                                              onClick={() => handleSelectFieldOption(item)}
                                              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors group"
                                            >
                                              <div className="w-4 h-4 flex items-center justify-center shrink-0">
                                                {renderFieldIcon(item.iconType)}
                                              </div>
                                              <span className="text-xs text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 font-medium">
                                                {item.label}
                                              </span>
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    {filteredStandardFields.length === 0 &&
                                      filteredInstagramFields.length === 0 && (
                                        <div className="py-8 text-center text-xs text-slate-400">
                                          No matching system fields
                                        </div>
                                      )}
                                  </>
                                ) : (
                                  <>
                                    {filteredCustomFields.length === 0 ? (
                                      <div className="py-8 px-3 text-center text-slate-400 text-xs">
                                        <p className="font-medium">No custom user fields found</p>
                                        <p className="text-[11px] text-slate-400 mt-1">
                                          Custom fields configured in your workspace will appear here.
                                        </p>
                                      </div>
                                    ) : (
                                      filteredCustomFields.map((cf) => (
                                        <button
                                          type="button"
                                          key={cf._id || cf.id || cf.name}
                                          onClick={() => handleSelectCustomField(cf)}
                                          className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors group"
                                        >
                                          <div className="w-4 h-4 flex items-center justify-center shrink-0">
                                            {renderFieldIcon(
                                              cf.type === 'number'
                                                ? 'number'
                                                : cf.type === 'boolean'
                                                ? 'boolean'
                                                : cf.type === 'date'
                                                ? 'clock'
                                                : 'text'
                                            )}
                                          </div>
                                          <span className="text-xs text-slate-700 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400 font-medium">
                                            {cf.name || cf.key}
                                          </span>
                                        </button>
                                      ))
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400">Mode:</span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setBodyMode('fields')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                        bodyMode === 'fields'
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Fields
                    </button>
                    <button
                      type="button"
                      onClick={() => setBodyMode('raw')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                        bodyMode === 'raw'
                          ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-2xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Raw JSON
                    </button>
                  </div>
                </div>
              </div>

              {/* Two Column Layout: Editor (Left) & Preview (Right) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch min-h-[300px]">
                {/* Left Column: Visual Fields or Raw Textarea */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 p-3 overflow-y-auto max-h-[380px] space-y-2.5">
                  {bodyMode === 'fields' ? (
                    !includeFullContactData && bodyFields.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-slate-400 text-xs text-center space-y-2">
                        <Code2 className="w-8 h-8 text-slate-300 stroke-[1.5]" />
                        <p>No fields configured yet.</p>
                        <p className="text-[11px] text-slate-400">
                          Click "+ Add Full Contact Data" or "(+) Add a Field" above.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {/* Line 1: Full Contact Data chip if enabled (matching ManyChat Screenshot 1) */}
                        {includeFullContactData && (
                          <div className="flex items-center gap-2.5 py-1">
                            <span className="w-4 text-center text-slate-400 font-mono text-xs select-none">
                              1
                            </span>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600 text-white font-medium text-xs shadow-2xs">
                              <span>Full Contact Data</span>
                              <button
                                type="button"
                                onClick={() => setIncludeFullContactData(false)}
                                className="p-0.5 hover:bg-blue-700 rounded transition-colors"
                                title="Remove Full Contact Data"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Configured Body Fields */}
                        {bodyFields.map((field, idx) => {
                          const lineNum = (includeFullContactData ? 2 : 1) + idx;
                          return (
                            <div
                              key={field.id || idx}
                              className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40"
                            >
                              <span className="w-4 text-center text-slate-400 font-mono text-xs select-none">
                                {lineNum}
                              </span>

                              <input
                                type="text"
                                value={field.key}
                                onChange={(e) => handleUpdateField(idx, { key: e.target.value })}
                                placeholder="Key"
                                className="w-1/3 min-w-[90px] text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                              />

                              <span className="text-slate-400 font-bold">:</span>

                              <div className="relative flex-1 flex items-center">
                                <input
                                  type="text"
                                  value={field.value}
                                  onChange={(e) =>
                                    handleUpdateField(idx, { value: e.target.value })
                                  }
                                  placeholder="Value"
                                  className="w-full text-xs font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg pl-2 pr-7 py-1 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveVariableTarget({ type: 'field', index: idx });
                                    setVariablePickerOpen(true);
                                  }}
                                  className="absolute right-1 px-1 py-0.5 text-slate-500 hover:text-blue-600 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-700"
                                  title="Insert Variable"
                                >
                                  &#123;&#125;
                                </button>
                              </div>

                              <select
                                value={field.type || 'string'}
                                onChange={(e) =>
                                  handleUpdateField(idx, { type: e.target.value as any })
                                }
                                className="text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-1.5 py-1 text-slate-700 dark:text-slate-200"
                              >
                                <option value="string">Text</option>
                                <option value="number">Number</option>
                                <option value="boolean">Boolean</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => handleRemoveField(idx)}
                                className="p-1 text-slate-400 hover:text-rose-500 rounded transition-colors"
                                title="Delete field"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : (
                    <div className="relative h-full flex flex-col">
                      <textarea
                        rows={12}
                        value={rawBody}
                        onChange={(e) => setRawBody(e.target.value)}
                        placeholder="{\n  \n}"
                        className="w-full h-full font-mono text-xs bg-transparent border-0 resize-none text-slate-800 dark:text-slate-100 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Right Column: Live JSON Preview Pane */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-3 flex flex-col overflow-hidden">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 mb-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(liveJsonPreview);
                        setCopiedRaw(true);
                        setTimeout(() => setCopiedRaw(false), 1500);
                      }}
                      className="text-[10px] text-slate-500 hover:text-blue-600 flex items-center gap-1 font-semibold"
                    >
                      {copiedRaw ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedRaw ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="flex-1 overflow-auto text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre leading-relaxed">
                    {liveJsonPreview}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RESPONSE */}
          {activeTab === 'response' && (
            <div className="space-y-4">
              {!testResult ? (
                <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 space-y-2.5">
                  <Clock className="w-10 h-10 text-slate-300 stroke-[1.5]" />
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    No request executed yet
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-sm">
                    Click the <strong>Test Request</strong> button below to execute this external API call and inspect the actual response headers and body.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Status Bar */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-md text-white ${
                          testResult.success
                            ? 'bg-emerald-600'
                            : 'bg-rose-600'
                        }`}
                      >
                        {testResult.statusCode || (testResult.success ? 200 : 500)} {testResult.statusText || (testResult.success ? 'OK' : 'Error')}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{testResult.executionTimeMs || 0} ms</span>
                      </span>
                    </div>

                    <span className="text-[11px] text-slate-400">
                      Executed via backend proxy
                    </span>
                  </div>

                  {/* Error banner if present */}
                  {testResult.error && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{testResult.error}</span>
                    </div>
                  )}

                  {/* Response Body Viewer */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Response Body
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const str =
                            typeof testResult.data === 'object'
                              ? JSON.stringify(testResult.data, null, 2)
                              : String(testResult.data || '');
                          navigator.clipboard.writeText(str);
                          setCopiedRaw(true);
                          setTimeout(() => setCopiedRaw(false), 1500);
                        }}
                        className="text-[10px] text-slate-500 hover:text-blue-600 flex items-center gap-1 font-semibold"
                      >
                        {copiedRaw ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRaw ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <pre className="p-3 text-xs font-mono text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 max-h-72 overflow-auto whitespace-pre leading-relaxed">
                      {typeof testResult.data === 'object'
                        ? JSON.stringify(testResult.data, null, 2)
                        : String(testResult.data || 'No response body')}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: RESPONSE MAPPING */}
          {activeTab === 'mapping' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-xs text-blue-800 dark:text-blue-300 leading-relaxed">
                Extract values from the API response and map them to automation variables or contact custom fields for use in downstream automation nodes.
              </div>

              {responseMappings.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-12 gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1">
                    <div className="col-span-4">Response JSON Path</div>
                    <div className="col-span-3">Save As</div>
                    <div className="col-span-3">Destination</div>
                    <div className="col-span-2 text-center">Preview</div>
                  </div>

                  {responseMappings.map((mapItem, idx) => {
                    const previewVal = extractPathPreview(mapItem.jsonPath);
                    return (
                      <div
                        key={mapItem.id || idx}
                        className="grid grid-cols-12 gap-3 items-center p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs"
                      >
                        {/* JSON Path */}
                        <div className="col-span-4">
                          <input
                            type="text"
                            value={mapItem.jsonPath}
                            onChange={(e) =>
                              handleUpdateMapping(idx, { jsonPath: e.target.value })
                            }
                            placeholder="e.g. data.customer_id"
                            className="w-full text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                          />
                        </div>

                        {/* Variable Name */}
                        <div className="col-span-3">
                          <input
                            type="text"
                            value={mapItem.variableName}
                            onChange={(e) =>
                              handleUpdateMapping(idx, { variableName: e.target.value })
                            }
                            placeholder="e.g. api_customer_id"
                            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                          />
                        </div>

                        {/* Destination */}
                        <div className="col-span-3">
                          <select
                            value={mapItem.destination}
                            onChange={(e) =>
                              handleUpdateMapping(idx, {
                                destination: e.target.value as any,
                              })
                            }
                            className="w-full text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-slate-800 dark:text-slate-100"
                          >
                            <option value="automation_variable">Automation Variable</option>
                            <option value="contact_custom_field">Contact Custom Field</option>
                          </select>
                        </div>

                        {/* Preview & Delete */}
                        <div className="col-span-2 flex items-center justify-between gap-1">
                          <span
                            className="text-[11px] truncate font-mono text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded max-w-[80px]"
                            title={String(previewVal ?? 'None')}
                          >
                            {previewVal !== undefined && previewVal !== null
                              ? String(previewVal)
                              : '-'}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveMapping(idx)}
                            className="p-1 text-slate-400 hover:text-rose-500 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-xs text-slate-400">
                  No response mappings configured yet. Click the button below to add one.
                </div>
              )}

              <button
                type="button"
                onClick={handleAddMapping}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 pt-1"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Mapping</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer (Cancel on left, Test Request & Save on right) */}
        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestRequest}
              disabled={isTesting}
              className="px-4 py-2 border border-blue-600 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs disabled:opacity-60"
            >
              {isTesting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Testing...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-blue-600 dark:fill-blue-400" />
                  <span>Test Request</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSaveModal}
              className="px-5 py-2 bg-[#0084FF] hover:bg-[#0073E6] active:bg-[#0066CC] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        </div>
      </div>

      {/* Variable Picker Popover */}
      {variablePickerOpen && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-center p-4">
          <div
            className="w-full max-w-sm bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Insert Dynamic Variable
              </h3>
              <button
                type="button"
                onClick={() => setVariablePickerOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1">
              {availableVariables.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  onClick={() => handleInsertVariable(v.value)}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-between text-xs transition-colors group"
                >
                  <span className="font-semibold text-slate-700 dark:text-slate-200 group-hover:text-blue-600">
                    {v.label}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 group-hover:text-blue-500">
                    {v.value}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* View Logs Drawer */}
      {logsOpen && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-end">
          <div
            className="w-full max-w-md h-full bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Request Execution Logs</span>
              </h3>
              <button
                type="button"
                onClick={() => setLogsOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingLogs ? (
                <div className="flex items-center justify-center py-12 text-slate-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-xs">Loading logs...</span>
                </div>
              ) : logs.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  No execution logs recorded yet.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log._id || log.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {log.method} {log.url}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          log.success
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {log.statusCode || (log.success ? 200 : 500)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{new Date(log.createdAt).toLocaleTimeString()}</span>
                      <span>{log.executionTimeMs} ms</span>
                    </div>

                    {log.error && (
                      <p className="text-[11px] text-rose-500 font-medium">{log.error}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>Dynamic Request Guide</span>
              </h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>Dynamic Request</strong> allows your Instagram automation to communicate with external web services and APIs in real time.
              </p>
              <div>
                <strong className="block text-slate-800 dark:text-slate-100 mb-1">
                  1. Supported Variables
                </strong>
                <p>Use variables in URL, Headers, and Body:</p>
                <ul className="list-disc pl-5 space-y-0.5 mt-1 font-mono text-[11px] text-slate-500">
                  <li>&#123;&#123;contact.first_name&#125;&#125;</li>
                  <li>&#123;&#123;contact.instagram_id&#125;&#125;</li>
                  <li>&#123;&#123;contact.email&#125;&#125;</li>
                  <li>&#123;&#123;contact.phone&#125;&#125;</li>
                  <li>&#123;&#123;last_message.text&#125;&#125;</li>
                </ul>
              </div>

              <div>
                <strong className="block text-slate-800 dark:text-slate-100 mb-1">
                  2. Response Mapping
                </strong>
                <p>
                  Extract any field from the JSON response (e.g. <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">data.customer_id</code>) and save it as an automation variable accessible in subsequent nodes like <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded">&#123;&#123;api_customer_id&#125;&#125;</code>.
                </p>
              </div>

              <div>
                <strong className="block text-slate-800 dark:text-slate-100 mb-1">
                  3. Fallback Step
                </strong>
                <p>
                  If the API request fails, times out, or returns a 4xx/5xx code, the automation smoothly executes the connected Fallback Step node instead of crashing.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

