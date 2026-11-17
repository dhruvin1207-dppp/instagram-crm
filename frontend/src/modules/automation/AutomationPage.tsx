import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Zap, Layers, GitCommit } from 'lucide-react';
import { MyAutomationsDashboard } from './MyAutomationsDashboard';
import { BasicAutomationsDashboard } from './BasicAutomationsDashboard';
import { SequencesDashboard } from '../sequences/SequencesDashboard';
import { BasicPlaceholderPage } from './BasicPlaceholderPage';
import { SequencesPlaceholderPage } from './SequencesPlaceholderPage';
import { AutomationTemplatesModal } from './AutomationTemplatesModal';
import { WorkflowEditor } from './WorkflowEditor';
import { AutomationTemplate } from './types';
import { Automation, AutomationFolder } from '../../types';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';

export const AutomationPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { currentWorkspace } = useAuthStore();

  // Navigation tabs: 'my_automations' | 'basic' | 'sequences'
  const [navTab, setNavTab] = useState<'my_automations' | 'basic' | 'sequences'>('my_automations');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [triggerFilter, setTriggerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedFolderId, setSelectedFolderId] = useState('all');
  const [isTrashView, setIsTrashView] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');

  // Active workflow editor target (null if dashboard is visible)
  const [editingAutomation, setEditingAutomation] = useState<Automation | null>(null);

  // Template modal
  const [templatesModalOpen, setTemplatesModalOpen] = useState(false);

  // 1. Fetch Folders
  const { data: foldersData } = useQuery({
    queryKey: ['automation-folders', currentWorkspace?.id],
    queryFn: async () => {
      const res = await api.get('/automations/folders');
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const folders: AutomationFolder[] = foldersData || [];

  // 2. Fetch Automations
  const { data: automationsData, isLoading, refetch } = useQuery({
    queryKey: [
      'automations',
      currentWorkspace?.id,
      selectedFolderId,
      triggerFilter,
      statusFilter,
      searchTerm,
      isTrashView,
    ],
    queryFn: async () => {
      const params: any = {
        isTrash: isTrashView,
      };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (triggerFilter !== 'all') params.triggerType = triggerFilter;
      if (selectedFolderId !== 'all') params.folderId = selectedFolderId;
      if (searchTerm.trim()) params.search = searchTerm.trim();

      const res = await api.get('/automations', { params });
      return res.data?.data || [];
    },
    enabled: Boolean(currentWorkspace?.id),
  });

  const automations: Automation[] = automationsData || [];

  // Handle template selection
  const handleSelectTemplate = async (template: AutomationTemplate) => {
    setTemplatesModalOpen(false);
    try {
      const payload = {
        name: template.title,
        description: template.description,
        status: 'draft',
        triggerType:
          template.nodes.find((n) => n.type === 'triggerNode')?.data?.triggerType ||
          'new_comment',
        nodes: template.nodes,
        edges: template.edges,
        folderId: selectedFolderId !== 'all' ? selectedFolderId : undefined,
      };

      const res = await api.post('/automations', payload);
      const created = res.data?.data;
      queryClient.invalidateQueries({ queryKey: ['automations'] });
      setEditingAutomation(created);
    } catch (err) {
      console.error('Failed to create automation from template:', err);
    }
  };

  // Start from scratch
  const handleStartFromScratch = async () => {
    setTemplatesModalOpen(false);
    try {
      const payload = {
        name: 'Untitled Automation',
        status: 'draft',
        triggerType: 'new_comment',
        nodes: [
          {
            id: 'node_trigger_start',
            type: 'triggerNode',
            position: { x: 120, y: 180 },
            data: {
              title: 'When...',
              triggerType: '',
              triggerConfig: {},
            },
          },
        ],
        edges: [],
        folderId: selectedFolderId !== 'all' ? selectedFolderId : undefined,
      };

      const res = await api.post('/automations', payload);
      const created = res.data?.data;
      queryClient.invalidateQueries({ queryKey: ['automations'] });
      setEditingAutomation(created);
    } catch (err) {
      console.error('Failed to start automation from scratch:', err);
    }
  };

  // If in workflow editor view, render full-screen builder
  if (editingAutomation) {
    return (
      <WorkflowEditor
        automation={editingAutomation}
        onBack={() => {
          setEditingAutomation(null);
          refetch();
        }}
        onSaved={(updated) => {
          setEditingAutomation(updated);
          refetch();
        }}
      />
    );
  }

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-slate-50/50 dark:bg-slate-950">
      {/* ManyChat-Style Secondary Left Navigation Sidebar */}
      <div className="w-56 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 p-3 space-y-1 shrink-0 select-none hidden md:block">
        <div className="px-3 py-2 mb-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Automation
          </p>
        </div>

        {/* 1. My Automations */}
        <button
          onClick={() => {
            setNavTab('my_automations');
            setIsTrashView(false);
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            navTab === 'my_automations' && !isTrashView
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <Zap className="w-4 h-4 text-blue-500" />
          <span>My Automations</span>
        </button>

        {/* 2. Basic */}
        <button
          onClick={() => setNavTab('basic')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            navTab === 'basic'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <Layers className="w-4 h-4 text-slate-400" />
          <span>Basic</span>
        </button>

        {/* 3. Sequences */}
        <button
          onClick={() => setNavTab('sequences')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            navTab === 'sequences'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
          }`}
        >
          <GitCommit className="w-4 h-4 text-purple-500" />
          <span>Sequences</span>
        </button>
      </div>

      {/* Main Content Area */}
      {navTab === 'my_automations' && (
        <MyAutomationsDashboard
          automations={automations}
          folders={folders}
          selectedFolderId={selectedFolderId}
          onSelectFolder={setSelectedFolderId}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          triggerFilter={triggerFilter}
          onTriggerFilterChange={setTriggerFilter}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          viewMode={viewMode}
          onToggleViewMode={() => setViewMode((prev) => (prev === 'list' ? 'grid' : 'list'))}
          onOpenNewAutomation={() => setTemplatesModalOpen(true)}
          onOpenAutomation={(auto) => setEditingAutomation(auto)}
          onRefresh={() => {
            queryClient.invalidateQueries({ queryKey: ['automations'] });
            refetch();
          }}
          isTrashView={isTrashView}
          onToggleTrashView={() => setIsTrashView((prev) => !prev)}
          isLoading={isLoading}
        />
      )}

      {navTab === 'basic' && (
        <BasicAutomationsDashboard />
      )}

      {navTab === 'sequences' && (
        <SequencesDashboard onEditWorkflow={(auto) => setEditingAutomation(auto)} />
      )}

      {/* Templates Modal */}
      <AutomationTemplatesModal
        isOpen={templatesModalOpen}
        onClose={() => setTemplatesModalOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        onStartFromScratch={handleStartFromScratch}
      />
    </div>
  );
};
