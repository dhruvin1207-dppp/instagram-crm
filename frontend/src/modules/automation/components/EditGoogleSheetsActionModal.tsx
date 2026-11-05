import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  FileSpreadsheet,
  Check,
  ChevronDown,
  Search,
  RefreshCw,
  Braces,
  UserCheck,
  Tag as TagIcon,
  Package,
  Layers,
  ArrowRight,
  ExternalLink,
  HelpCircle,
  AlertCircle,
  Play,
  Loader2,
} from 'lucide-react';
import { api } from '../../../lib/api';
import { BotField, TagItem, CustomUserField } from '../types';
import { ConnectGoogleAccountModal } from './ConnectGoogleAccountModal';

interface EditGoogleSheetsActionModalProps {
  isOpen: boolean;
  actionId: string;
  actionType: string; // 'google_sheets_insert_row' | 'google_sheets_get_row' | 'google_sheets_update_row' | string
  initialConfig?: Record<string, any>;
  onSave: (config: Record<string, any>) => void;
  onClose: () => void;
}

interface SpreadsheetItem {
  id: string;
  name: string;
  modifiedTime?: string;
}

interface WorksheetItem {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

const SYSTEM_VARIABLES = [
  { label: 'First Name', tag: '{{contact.first_name}}', type: 'T' },
  { label: 'Last Name', tag: '{{contact.last_name}}', type: 'T' },
  { label: 'Full Name', tag: '{{contact.full_name}}', type: 'T' },
  { label: 'Email', tag: '{{contact.email}}', type: '@' },
  { label: 'Phone', tag: '{{contact.phone}}', type: '#' },
  { label: 'Subscribed', tag: '{{contact.subscribed}}', type: 'T' },
  { label: 'Contact Id', tag: '{{contact.id}}', type: '#' },
  { label: 'Last Reply Type', tag: '{{contact.last_reply_type}}', type: 'T' },
  // Instagram fields
  { label: 'Instagram > Username', tag: '{{contact.username}}', type: '@', isInstagram: true },
  { label: 'Instagram > Last Interaction', tag: '{{contact.last_interaction}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Last Seen', tag: '{{contact.last_seen}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Messaging Window', tag: '{{contact.messaging_window}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Follower Count', tag: '{{contact.follower_count}}', type: '#', isInstagram: true },
  { label: 'Instagram > Opted-in', tag: '{{contact.opted_in}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Follows your account', tag: '{{contact.follows_account}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Verified', tag: '{{contact.verified}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Business Follows Contact', tag: '{{contact.business_follows}}', type: 'T', isInstagram: true },
  { label: 'Instagram > Page Name', tag: '{{contact.page_name}}', type: 'T', isInstagram: true },
];

export const EditGoogleSheetsActionModal: React.FC<EditGoogleSheetsActionModalProps> = ({
  isOpen,
  actionType,
  initialConfig = {},
  onSave,
  onClose,
}) => {
  const queryClient = useQueryClient();

  const [spreadsheetId, setSpreadsheetId] = useState<string>(initialConfig.spreadsheetId || '');
  const [spreadsheetName, setSpreadsheetName] = useState<string>(initialConfig.spreadsheetName || '');
  const [sheetName, setSheetName] = useState<string>(initialConfig.sheetName || initialConfig.worksheet || '');

  // Column mappings: { [sheetColumn]: variablePattern }
  const [columnMappings, setColumnMappings] = useState<Record<string, string>>(() => {
    if (initialConfig.columnMappings && typeof initialConfig.columnMappings === 'object') {
      return { ...initialConfig.columnMappings };
    }
    if (Array.isArray(initialConfig.mappings)) {
      const map: Record<string, string> = {};
      for (const m of initialConfig.mappings) {
        if (m && m.sheetColumn) {
          map[m.sheetColumn] = m.value || '';
        }
      }
      return map;
    }
    return {};
  });

  // Get Row & Update Row specific fields
  const [searchColumn, setSearchColumn] = useState<string>(
    initialConfig.searchColumn || initialConfig.lookupColumn || ''
  );
  const [searchValue, setSearchValue] = useState<string>(
    initialConfig.searchValue || initialConfig.lookupValue || ''
  );
  const [matchType, setMatchType] = useState<'exact' | 'case_insensitive'>(
    initialConfig.matchType || 'exact'
  );

  // Dropdown states
  const [isSpreadsheetOpen, setIsSpreadsheetOpen] = useState(false);
  const [spreadsheetSearch, setSpreadsheetSearch] = useState('');
  const [isWorksheetOpen, setIsWorksheetOpen] = useState(false);
  const [isSearchColOpen, setIsSearchColOpen] = useState(false);

  // Variable picker state
  const [activePickerTarget, setActivePickerTarget] = useState<string | null>(null); // column name or 'searchValue'
  const [pickerCategory, setPickerCategory] = useState<'system' | 'custom' | 'tags' | 'bot_fields'>('system');
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  // Test execution state
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Query Google connection status with 2s polling while open
  const { data: connectionData, refetch: refetchConnection } = useQuery({
    queryKey: ['google-sheets-connection'],
    queryFn: async () => {
      const res = await api.get('/google-sheets/connection');
      return res.data?.data || { connected: false };
    },
    enabled: isOpen,
    refetchInterval: (query) => {
      return query.state.data?.connected ? false : 2000;
    },
  });

  // Query Spreadsheets
  const {
    data: spreadsheets = [],
    isLoading: isLoadingSheets,
    refetch: refetchSpreadsheets,
  } = useQuery<SpreadsheetItem[]>({
    queryKey: ['google-sheets-list'],
    queryFn: async () => {
      const res = await api.get('/google-sheets/spreadsheets');
      return res.data?.data || [];
    },
    enabled: isOpen,
  });

  useEffect(() => {
    if (connectionData?.connected) {
      refetchSpreadsheets();
    }
  }, [connectionData?.connected, refetchSpreadsheets]);

  // Query Worksheets for selected spreadsheet
  const { data: worksheets = [], isLoading: isLoadingWorksheets } = useQuery<WorksheetItem[]>({
    queryKey: ['google-sheets-worksheets', spreadsheetId],
    queryFn: async () => {
      if (!spreadsheetId) return [];
      const res = await api.get(`/google-sheets/spreadsheets/${encodeURIComponent(spreadsheetId)}/worksheets`);
      return res.data?.data || [];
    },
    enabled: Boolean(spreadsheetId && isOpen),
  });

  // Query Headers for selected worksheet
  const {
    data: headersData,
    isLoading: isLoadingHeaders,
    refetch: refetchHeaders,
    isFetching: isFetchingHeaders,
  } = useQuery<{ headers: string[] }>({
    queryKey: ['google-sheets-headers', spreadsheetId, sheetName],
    queryFn: async () => {
      if (!spreadsheetId || !sheetName) return { headers: [] };
      const res = await api.get(
        `/google-sheets/spreadsheets/${encodeURIComponent(spreadsheetId)}/worksheets/${encodeURIComponent(
          sheetName
        )}/headers`
      );
      return res.data?.data || { headers: [] };
    },
    enabled: Boolean(spreadsheetId && sheetName && isOpen),
  });

  const sheetHeaders = headersData?.headers || [];

  // Query Bot Fields
  const { data: botFields = [] } = useQuery<BotField[]>({
    queryKey: ['bot-fields'],
    queryFn: async () => {
      const res = await api.get('/bot-fields');
      return res.data?.data || [];
    },
    enabled: isOpen,
  });

  // Query Tags
  const { data: tags = [] } = useQuery<TagItem[]>({
    queryKey: ['tags'],
    queryFn: async () => {
      const res = await api.get('/tags');
      return res.data?.data || [];
    },
    enabled: isOpen,
  });

  // Query Custom User Fields
  const { data: customFields = [] } = useQuery<CustomUserField[]>({
    queryKey: ['custom-fields'],
    queryFn: async () => {
      const res = await api.get('/user-fields');
      return res.data?.data || [];
    },
    enabled: isOpen,
  });

  // Automatically select first worksheet if none selected
  useEffect(() => {
    if (worksheets.length > 0 && !sheetName) {
      setSheetName(worksheets[0].title);
    }
  }, [worksheets, sheetName]);

  // Set default search column for get/update
  useEffect(() => {
    if (sheetHeaders.length > 0 && !searchColumn) {
      const defaultEmailCol = sheetHeaders.find((h) => h.toLowerCase().includes('email'));
      setSearchColumn(defaultEmailCol || sheetHeaders[0]);
    }
  }, [sheetHeaders, searchColumn]);

  // Listen for Google OAuth popup message, storage event, or BroadcastChannel
  useEffect(() => {
    const handleAuthMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === 'GOOGLE_AUTH_SUCCESS') {
        refetchConnection();
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'google_sheets_auth_success') {
        refetchConnection();
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
      }
    };

    window.addEventListener('message', handleAuthMessage);
    window.addEventListener('storage', handleStorageEvent);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('google_sheets_auth');
      bc.onmessage = (e) => {
        if (e.data?.type === 'GOOGLE_AUTH_SUCCESS') {
          refetchConnection();
          queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
        }
      };
    }

    return () => {
      window.removeEventListener('message', handleAuthMessage);
      window.removeEventListener('storage', handleStorageEvent);
      if (bc) bc.close();
    };
  }, [refetchConnection, queryClient]);

  if (!isOpen) return null;

  const isGetRow = actionType === 'google_sheets_get_row' || actionType === 'get_row';
  const isUpdateRow =
    actionType === 'google_sheets_update_row' ||
    actionType === 'gsheets_update_row' ||
    actionType === 'update_row';
  const isInsertRow = !isGetRow && !isUpdateRow;

  const handleConnectGoogle = () => {
    setIsConnectModalOpen(true);
  };


  const handleDisconnectGoogle = async () => {
    if (window.confirm('Are you sure you want to disconnect Google Sheets?')) {
      try {
        await api.post('/google-sheets/disconnect');
        await refetchConnection();
        queryClient.invalidateQueries({ queryKey: ['google-sheets-connection'] });
        queryClient.invalidateQueries({ queryKey: ['google-sheets-config'] });
        queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
        queryClient.setQueryData(['google-sheets-config'], {
          clientId: '',
          hasClientSecret: false,
          isConfigured: false,
        });
        queryClient.setQueryData(['google-sheets-connection'], { connected: false });
        queryClient.setQueryData(['google-sheets-list'], []);
        setSpreadsheetId('');
        setSpreadsheetName('');
        setSheetName('');
      } catch (err: any) {
        alert('Failed to disconnect: ' + err.message);
      }
    }
  };

  const handleSelectSpreadsheet = (sheet: SpreadsheetItem) => {
    setSpreadsheetId(sheet.id);
    setSpreadsheetName(sheet.name);
    setSheetName('');
    setIsSpreadsheetOpen(false);
  };

  const handleSelectWorksheet = (w: WorksheetItem) => {
    setSheetName(w.title);
    setIsWorksheetOpen(false);
  };

  const handleVariableSelect = (tag: string) => {
    if (!activePickerTarget) return;

    if (activePickerTarget === 'searchValue') {
      setSearchValue(tag);
    } else {
      setColumnMappings((prev) => ({
        ...prev,
        [activePickerTarget]: tag,
      }));
    }
    setActivePickerTarget(null);
  };

  const handleSave = () => {
    // Build normalized config
    const configPayload: Record<string, any> = {
      spreadsheetId,
      spreadsheetName: spreadsheetName || spreadsheets.find((s) => s.id === spreadsheetId)?.name || '',
      sheetName,
      worksheet: sheetName,
      columnMappings,
      mappings: Object.entries(columnMappings).map(([sheetColumn, value]) => ({
        sheetColumn,
        value,
      })),
      searchColumn,
      lookupColumn: searchColumn,
      searchValue,
      lookupValue: searchValue,
      matchType,
    };

    onSave(configPayload);
    onClose();
  };

  const handleTestExecution = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await api.post('/google-sheets/test-action', {
        actionType,
        spreadsheetId,
        sheetName,
        rowData: columnMappings,
        searchColumn,
        searchValue: searchValue || 'test@example.com',
        columnUpdates: columnMappings,
        matchType,
      });

      if (res.data?.success) {
        setTestResult({
          success: true,
          message: isGetRow
            ? `Row lookup successful: ${res.data?.data?.found ? 'Match found' : 'No match found'}`
            : isUpdateRow
            ? `Row update successful: Range ${res.data?.data?.updatedRange || 'updated'}`
            : `Row inserted successfully: Range ${res.data?.data?.updatedRange || 'appended'}`,
        });
      } else {
        setTestResult({
          success: false,
          message: res.data?.message || 'Test action execution returned an error',
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.response?.data?.message || err.message || 'Test action failed',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const filteredSpreadsheets = spreadsheets.filter((s) =>
    (s.name || '').toLowerCase().includes(spreadsheetSearch.toLowerCase().trim())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Edit Google Sheets Actions
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-6">
          {/* Centered Top Branding matching ManyChat Screenshot 1 */}
          <div className="text-center flex flex-col items-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 mb-3">
              <FileSpreadsheet className="w-8 h-8" />
            </div>

            <div className="font-bold text-slate-900 dark:text-white text-base">
              {isInsertRow && 'Google Sheets Actions: Insert Row'}
              {isGetRow && 'Google Sheets Actions: Get Row by Value'}
              {isUpdateRow && 'Google Sheets Actions: Update Row'}
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isInsertRow && 'Send Manychat data to Google Sheets.'}
              {isGetRow && 'Return Google Sheets data to the automation.'}
              {isUpdateRow && 'Update an existing Google Sheets row with automation data.'}
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-lg mt-3 leading-relaxed">
              The first row of the table is used for your column titles. You could easily match Manychat
              contact data with your columns by titles names.{' '}
              <span className="text-blue-600 dark:text-blue-400 font-semibold cursor-pointer hover:underline">
                Help
              </span>
            </div>
          </div>

          {/* Google Account Connection Pill */}
          <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <div
                className={`w-2.5 h-2.5 rounded-full ${
                  connectionData?.connected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {connectionData?.connected
                  ? `Google Connected: ${connectionData.email}`
                  : 'Google Account not connected'}
              </span>
            </div>

            {connectionData?.connected ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(true)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Switch Account
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectGoogle}
                  className="text-xs font-semibold text-red-500 hover:text-red-600 hover:underline"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogle}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Connect Google Account</span>
              </button>
            )}
          </div>

          {/* Form Dropdowns matching ManyChat Screenshot 1 */}
          <div className="space-y-4">
            {/* Spreadsheet Dropdown */}
            <div className="relative">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Spreadsheet
                </label>
                {connectionData?.connected && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      refetchSpreadsheets();
                    }}
                    className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-2.5 h-2.5 ${isLoadingSheets ? 'animate-spin' : ''}`} />
                    <span>Refresh list</span>
                  </button>
                )}
              </div>

              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => setIsSpreadsheetOpen(!isSpreadsheetOpen)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-slate-400 transition-colors"
                >
                  <span className="truncate">
                    {spreadsheetName ||
                      spreadsheets.find((s) => s.id === spreadsheetId)?.name ||
                      'Select a spreadsheet...'}
                  </span>
                  <div className="flex items-center gap-1">
                    {spreadsheetId && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSpreadsheetId('');
                          setSpreadsheetName('');
                        }}
                        className="p-0.5 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 text-slate-400" />
                      </span>
                    )}
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>
                </button>
              </div>

              {/* Spreadsheet Dropdown Menu matching Screenshot 5 */}
              {isSpreadsheetOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 space-y-2 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      autoFocus
                      value={spreadsheetSearch}
                      onChange={(e) => setSpreadsheetSearch(e.target.value)}
                      placeholder="Search spreadsheet..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-1">
                    {isLoadingSheets ? (
                      <div className="p-3 text-center text-slate-400 text-xs flex items-center justify-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                        <span>Loading spreadsheets...</span>
                      </div>
                    ) : filteredSpreadsheets.length > 0 ? (
                      filteredSpreadsheets.map((s) => {
                        const isSelected = s.id === spreadsheetId;
                        return (
                          <div
                            key={s.id}
                            onClick={() => handleSelectSpreadsheet(s)}
                            className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <span className="truncate">{s.name}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </div>
                        );
                      })
                    ) : (
                      <div className="p-3 text-center text-slate-400 text-xs">
                        No spreadsheets found.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Worksheet Dropdown */}
            <div className="relative">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Worksheet
              </label>

              <button
                type="button"
                disabled={!spreadsheetId}
                onClick={() => setIsWorksheetOpen(!isWorksheetOpen)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white shadow-2xs hover:border-slate-400 disabled:opacity-50 transition-colors"
              >
                <span className="truncate">{sheetName || 'Select worksheet...'}</span>
                <div className="flex items-center gap-1">
                  {sheetName && (
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        setSheetName('');
                      }}
                      className="p-0.5 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5 text-slate-400" />
                    </span>
                  )}
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>

              {isWorksheetOpen && (
                <div
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isLoadingWorksheets ? (
                    <div className="p-3 text-center text-slate-400 text-xs flex items-center justify-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                      <span>Loading sheets...</span>
                    </div>
                  ) : (
                    worksheets.map((w) => {
                      const isSelected = w.title === sheetName;
                      return (
                        <div
                          key={w.sheetId}
                          onClick={() => handleSelectWorksheet(w)}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <span>{w.title}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* For Get Row and Update Row: Search Column & Search Value Configuration */}
          {(isGetRow || isUpdateRow) && (
            <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20 space-y-3.5">
              <div className="font-bold text-xs text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-blue-600" />
                <span>Row Lookup Match Criteria</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Search Column */}
                <div className="relative">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lookup Column
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsSearchColOpen(!isSearchColOpen)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-left text-xs font-medium text-slate-900 dark:text-white"
                  >
                    <span className="truncate">{searchColumn || 'Select column...'}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {isSearchColOpen && (
                    <div
                      className="absolute left-0 right-0 top-full mt-1 z-40 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-1 max-h-48 overflow-y-auto"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {sheetHeaders.map((h) => (
                        <div
                          key={h}
                          onClick={() => {
                            setSearchColumn(h);
                            setIsSearchColOpen(false);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                            searchColumn === h
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {h}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Search Value */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Lookup Value
                    </label>
                    <button
                      type="button"
                      onClick={() => setActivePickerTarget('searchValue')}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700"
                    >
                      <Braces className="w-3 h-3" />
                      <span>Variables</span>
                    </button>
                  </div>

                  <input
                    type="text"
                    value={searchValue}
                    onChange={(e) => setSearchValue(e.target.value)}
                    placeholder="e.g. {{contact.email}} or jane@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Match type toggle */}
              <div className="flex items-center gap-4 pt-1 text-xs">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Matching Type:
                </span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="matchType"
                    checked={matchType === 'exact'}
                    onChange={() => setMatchType('exact')}
                    className="text-blue-600"
                  />
                  <span>Exact</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="matchType"
                    checked={matchType === 'case_insensitive'}
                    onChange={() => setMatchType('case_insensitive')}
                    className="text-blue-600"
                  />
                  <span>Case-insensitive</span>
                </label>
              </div>
            </div>
          )}

          {/* Dynamic Column Mapping Table matching Screenshot 1 */}
          {(isInsertRow || isUpdateRow) && (
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Manychat Data
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Google Column Titles
                  </span>
                  <button
                    type="button"
                    onClick={() => refetchHeaders()}
                    disabled={isFetchingHeaders || !sheetName}
                    className="flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isFetchingHeaders ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {isLoadingHeaders ? (
                <div className="p-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span>Loading column titles from Google Sheet...</span>
                </div>
              ) : sheetHeaders.length > 0 ? (
                <div className="space-y-2.5">
                  {sheetHeaders.map((colName) => (
                    <div key={colName} className="grid grid-cols-2 gap-4 items-center">
                      {/* Left: Input with Arrow matching Screenshot 1 */}
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          value={columnMappings[colName] || ''}
                          onChange={(e) =>
                            setColumnMappings((prev) => ({
                              ...prev,
                              [colName]: e.target.value,
                            }))
                          }
                          placeholder="Select or enter value..."
                          className="w-full pr-14 pl-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />

                        {/* Variable Picker Button & Arrow */}
                        <div className="absolute right-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActivePickerTarget(colName)}
                            title="Insert CRM Variable"
                            className="p-1 hover:text-blue-600 dark:hover:text-blue-400 text-slate-400 transition-colors"
                          >
                            <Braces className="w-3.5 h-3.5" />
                          </button>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                        </div>
                      </div>

                      {/* Right: Read-only Column Title Box matching Screenshot 1 */}
                      <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {colName}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-slate-400 text-xs border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  {sheetName
                    ? 'No column headers found in Row 1 of this sheet.'
                    : 'Select a spreadsheet and worksheet to load column titles.'}
                </div>
              )}
            </div>
          )}

          {/* Test Action Result Banner */}
          {testResult && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                testResult.success
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800'
              }`}
            >
              {testResult.success ? (
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>

        {/* Footer Buttons matching ManyChat Screenshot 1 */}
        <div className="flex items-center justify-between px-8 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={handleTestExecution}
            disabled={isTesting || !spreadsheetId || !sheetName}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-50"
          >
            {isTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span>Test Request</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!spreadsheetId || !sheetName}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md shadow-blue-600/20 disabled:opacity-50 transition-all"
            >
              Save
            </button>
          </div>
        </div>

        {/* CRM Variable Picker Popover matching Screenshots 2, 3 & 4 */}
        {activePickerTarget && (
          <div
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/20"
            onClick={() => setActivePickerTarget(null)}
          >
            <div
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col max-h-[480px] overflow-hidden animate-in fade-in zoom-in-95 duration-100"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Select CRM Variable
                </span>
                <button
                  type="button"
                  onClick={() => setActivePickerTarget(null)}
                  className="p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Two Column Layout matching ManyChat Screenshots 2 & 4 */}
              <div className="grid grid-cols-5 flex-1 min-h-[300px] overflow-hidden">
                {/* Left Category Menu */}
                <div className="col-span-2 border-r border-slate-100 dark:border-slate-800 p-2 space-y-1 bg-slate-50/50 dark:bg-slate-950/20">
                  <button
                    type="button"
                    onClick={() => setPickerCategory('system')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                      pickerCategory === 'system'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    System Fields
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerCategory('custom')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                      pickerCategory === 'custom'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Custom User Fields
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerCategory('tags')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                      pickerCategory === 'tags'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Tags
                  </button>

                  <button
                    type="button"
                    onClick={() => setPickerCategory('bot_fields')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                      pickerCategory === 'bot_fields'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Bot Fields
                  </button>
                </div>

                {/* Right Item List */}
                <div className="col-span-3 p-2 overflow-y-auto space-y-1">
                  {pickerCategory === 'system' && (
                    <>
                      {SYSTEM_VARIABLES.map((v) => (
                        <div
                          key={v.tag}
                          onClick={() => handleVariableSelect(v.tag)}
                          className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-4 text-center font-mono text-[10px] text-slate-400 font-bold shrink-0">
                              {v.type}
                            </span>
                            <span className="truncate text-slate-800 dark:text-slate-200">
                              {v.label}
                            </span>
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  {pickerCategory === 'custom' && (
                    <>
                      {customFields.length > 0 ? (
                        customFields.map((cf) => (
                          <div
                            key={cf._id}
                            onClick={() => handleVariableSelect(`{{custom.${cf.name}}}`)}
                            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-4 text-center font-mono text-[10px] text-blue-500 font-bold shrink-0">
                                {cf.type === 'number' ? '#' : 'T'}
                              </span>
                              <span className="truncate text-slate-800 dark:text-slate-200">
                                {cf.name}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-slate-400 text-xs">
                          No custom user fields found.
                        </div>
                      )}
                    </>
                  )}

                  {pickerCategory === 'tags' && (
                    <>
                      {tags.length > 0 ? (
                        tags.map((t) => (
                          <div
                            key={t._id}
                            onClick={() => handleVariableSelect(t.name)}
                            className="flex items-center gap-2 px-3 py-2 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors"
                          >
                            <TagIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            <span className="truncate text-slate-800 dark:text-slate-200">
                              {t.name}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-slate-400 text-xs">
                          No tags found.
                        </div>
                      )}
                    </>
                  )}

                  {pickerCategory === 'bot_fields' && (
                    <>
                      {botFields.length > 0 ? (
                        botFields.map((bf) => (
                          <div
                            key={bf._id}
                            onClick={() => handleVariableSelect(`{{bot_field.${bf.name}}}`)}
                            className="flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-xs transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Package className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate text-slate-800 dark:text-slate-200">
                                {bf.name}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-slate-400 text-xs">
                          No bot fields found.
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Connect Google Account Modal / Setup Wizard */}
      {isConnectModalOpen && (
        <ConnectGoogleAccountModal
          isOpen={isConnectModalOpen}
          onClose={() => setIsConnectModalOpen(false)}
          onConnected={() => {
            refetchConnection();
            queryClient.invalidateQueries({ queryKey: ['google-sheets-list'] });
          }}
        />
      )}
    </div>
  );
};

