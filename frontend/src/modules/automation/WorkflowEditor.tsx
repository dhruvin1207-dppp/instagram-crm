import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  ArrowLeft,
  Edit2,
  Check,
  Undo2,
  Redo2,
  Play,
  MoreVertical,
  Plus,
  Radio,
  Save,
  Trash2,
  Copy,
  AlertCircle,
} from 'lucide-react';
import { TriggerNode } from './nodes/TriggerNode';
import { InstagramNode } from './nodes/InstagramNode';
import { ActionNode } from './nodes/ActionNode';
import { ConditionNode } from './nodes/ConditionNode';
import { RandomizerNode } from './nodes/RandomizerNode';
import { SmartDelayNode } from './nodes/SmartDelayNode';
import { CommentNode } from './nodes/CommentNode';
import { ChannelNode } from './nodes/ChannelNode';
import { StartAutomationNode } from './nodes/StartAutomationNode';
import { ComponentSelectorPanel } from './components/ComponentSelectorPanel';
import { NodeConfigPanel } from './components/NodeConfigPanel';
import { AIUpgradeModal } from './components/AIUpgradeModal';
import { WorkflowPreviewModal } from './components/WorkflowPreviewModal';
import { TriggerSelectionModal } from './components/TriggerSelectionModal';
import { TriggerConfigurationSidebar } from './components/TriggerConfigurationSidebar';
import { InstagramSendMessageConfig } from './components/InstagramSendMessageConfig';
import { StartAutomationSidebar } from './components/StartAutomationSidebar';
import { PickAutomationModal } from './components/PickAutomationModal';
import { CreateAutomationModal } from './CreateAutomationModal';
import { ActionsSidebar } from './components/ActionsSidebar';
import { PerformNextActionsModal } from './components/PerformNextActionsModal';
import { CreateBotFieldModal } from './components/CreateBotFieldModal';
import { CreateTagModal } from './components/CreateTagModal';
import { CreateUserFieldModal } from './components/CreateUserFieldModal';
import { useAccountStore } from '../../stores/accountStore';
import { Automation } from '../../types';
import {
  FlowNodeData,
  TriggerOption,
  ContentBlock,
  ContentBlockType,
  ImageCardItem,
  BotField,
  NodeActionItem,
  TagItem,
  CustomUserField,
} from './types';
import { api } from '../../lib/api';

const nodeTypes = {
  triggerNode: TriggerNode,
  instagramNode: InstagramNode,
  actionNode: ActionNode,
  actions: ActionNode,
  conditionNode: ConditionNode,
  randomizerNode: RandomizerNode,
  smartDelayNode: SmartDelayNode,
  commentNode: CommentNode,
  channelNode: ChannelNode,
  startAutomationNode: StartAutomationNode,
};

interface WorkflowEditorProps {
  automation: Automation;
  onBack: () => void;
  onSaved: (updated: Automation) => void;
}

export const WorkflowEditor: React.FC<WorkflowEditorProps> = ({
  automation,
  onBack,
  onSaved,
}) => {
  // Initial default starting trigger if none exists
  const initialNodes: Node[] =
    automation.nodes && automation.nodes.length > 0
      ? automation.nodes
      : [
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
        ];

  const initialEdges: Edge[] = automation.edges || [];

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const [automationName, setAutomationName] = useState(automation.name || 'Untitled');
  const [isRenaming, setIsRenaming] = useState(false);
  const [status, setStatus] = useState<'active' | 'draft' | 'paused'>(automation.status || 'draft');
  const [isSaved, setIsSaved] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Panels and Modals
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [componentPanelOpen, setComponentPanelOpen] = useState(false);
  const [aiUpgradeOpen, setAiUpgradeOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [triggerModalOpen, setTriggerModalOpen] = useState(false);
  const [triggerTargetNodeId, setTriggerTargetNodeId] = useState<string | null>(null);

  // Left Configuration Sidebar for Instagram Triggers (ManyChat-Inspired)
  const [leftConfigSidebarOpen, setLeftConfigSidebarOpen] = useState(false);
  const [leftConfigTriggerType, setLeftConfigTriggerType] = useState<string>(
    'instagram_post_or_reel_comment'
  );
  const [leftConfigNodeId, setLeftConfigNodeId] = useState<string | null>(null);

  // Left Configuration Sidebar for Instagram Send Message Node (ManyChat-Inspired)
  const [selectedInstagramNodeId, setSelectedInstagramNodeId] = useState<string | null>(null);
  const [selectedInstagramButtonId, setSelectedInstagramButtonId] = useState<string | null>(null);

  // Left Configuration Sidebar for Start Automation Node (ManyChat-Inspired)
  const [selectedStartAutomationNodeId, setSelectedStartAutomationNodeId] = useState<string | null>(null);
  const [pickAutomationModalOpen, setPickAutomationModalOpen] = useState(false);
  const [pickAutomationTargetNodeId, setPickAutomationTargetNodeId] = useState<string | null>(null);
  const [createAutomationModalOpen, setCreateAutomationModalOpen] = useState(false);

  // Left Configuration Sidebar & Modals for Actions Node (ManyChat-Inspired)
  const [selectedActionNodeId, setSelectedActionNodeId] = useState<string | null>(null);
  const [performNextActionsModalOpen, setPerformNextActionsModalOpen] = useState(false);
  const [createBotFieldModalOpen, setCreateBotFieldModalOpen] = useState(false);
  const [createTagModalOpen, setCreateTagModalOpen] = useState(false);
  const [createUserFieldModalOpen, setCreateUserFieldModalOpen] = useState(false);
  const [actionNodeTargetId, setActionNodeTargetId] = useState<string | null>(null);

  // Connected accounts
  const { accounts, fetchAccounts } = useAccountStore();
  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);
  const connectedAccountUsername = accounts.length > 0 ? accounts[0].username : null;

  // History stack for Undo / Redo
  const historyRef = useRef<{ nodes: Node[]; edges: Edge[] }[]>([]);
  const historyIndexRef = useRef<number>(-1);

  const recordHistory = useCallback(
    (newNodes: Node[], newEdges: Edge[]) => {
      const nextStack = historyRef.current.slice(0, historyIndexRef.current + 1);
      nextStack.push({ nodes: newNodes, edges: newEdges });
      if (nextStack.length > 30) nextStack.shift();
      historyRef.current = nextStack;
      historyIndexRef.current = nextStack.length - 1;
      setIsSaved(false);
    },
    []
  );

  const handleOpenTriggerModal = useCallback((nodeId?: string) => {
    setTriggerTargetNodeId(nodeId || null);
    setTriggerModalOpen(true);
  }, []);

  const handleOpenTriggerConfigForId = useCallback(
    (nodeId: string, triggerId: string, triggerType: string) => {
      setLeftConfigNodeId(nodeId);
      setLeftConfigTriggerType(triggerType);
      setLeftConfigSidebarOpen(true);
      setSelectedNode(null);
      setComponentPanelOpen(false);

      // Update active trigger in node
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id === nodeId) {
            const data = (n.data || {}) as FlowNodeData;
            const targetTrig = data.triggers?.find(
              (t) => t.id === triggerId || t.type === triggerType
            );
            return {
              ...n,
              data: {
                ...data,
                activeTriggerId: triggerId,
                trigger: targetTrig || data.trigger,
              },
            };
          }
          return n;
        })
      );
    },
    [setNodes]
  );

  const handleRemoveTrigger = useCallback(
    (nodeId: string, triggerId: string) => {
      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === nodeId) {
            const data = (n.data || {}) as FlowNodeData;
            const remainingTriggers = (data.triggers || []).filter(
              (t) => t.id !== triggerId
            );
            const nextActive = remainingTriggers[0];
            return {
              ...n,
              data: {
                ...data,
                triggers: remainingTriggers,
                activeTriggerId: nextActive?.id,
                trigger: nextActive,
                triggerType: nextActive ? nextActive.name : '',
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [edges, recordHistory, setNodes]
  );

  const handleOpenTriggerConfig = useCallback(
    (nodeId?: string) => {
      const targetNode = nodeId
        ? nodes.find((n) => n.id === nodeId)
        : nodes.find((n) => n.type === 'triggerNode');
      const data = targetNode?.data as FlowNodeData | undefined;

      const currentTrig =
        data?.triggers?.find((t) => t.id === data.activeTriggerId) ||
        data?.triggers?.[0] ||
        data?.trigger;

      const type =
        currentTrig?.type ||
        (data?.triggerType?.toLowerCase().includes('ref') ||
        data?.triggerType?.toLowerCase().includes('referral')
          ? 'instagram_ref_url'
          : data?.triggerType?.toLowerCase().includes('live')
          ? 'instagram_live_comments'
          : data?.triggerType?.toLowerCase().includes('ad')
          ? 'instagram_ad_click'
          : data?.triggerType?.toLowerCase().includes('story')
          ? 'instagram_story_reply'
          : data?.triggerType?.toLowerCase().includes('message') ||
            data?.triggerType?.toLowerCase().includes('user sends')
          ? 'instagram_message'
          : 'instagram_post_or_reel_comment');

      setLeftConfigNodeId(targetNode?.id || null);
      setLeftConfigTriggerType(type);
      setLeftConfigSidebarOpen(true);
      setSelectedNode(null);
      setComponentPanelOpen(false);
    },
    [nodes]
  );

  const handleSaveTriggerConfig = useCallback(
    (updatedData: Partial<FlowNodeData>) => {
      const targetId =
        leftConfigNodeId ||
        nodes.find((n) => n.type === 'triggerNode')?.id ||
        'node_trigger_start';

      let latestNodes: Node[] = [];

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === targetId || (!leftConfigNodeId && n.type === 'triggerNode')) {
            const oldData = (n.data || {}) as FlowNodeData;

            // Update in triggers array
            let updatedTriggers = oldData.triggers ? [...oldData.triggers] : [];
            const activeId = oldData.activeTriggerId;
            const updatedTriggerObj = updatedData.trigger;

            if (updatedTriggers.length > 0 && updatedTriggerObj) {
              const idx = updatedTriggers.findIndex(
                (t) => t.id === activeId || t.type === updatedTriggerObj.type
              );
              if (idx >= 0) {
                updatedTriggers[idx] = {
                  ...updatedTriggers[idx],
                  ...updatedTriggerObj,
                  configured: true,
                };
              } else {
                updatedTriggers.push({
                  id: activeId || `trig_${Date.now()}`,
                  ...updatedTriggerObj,
                  configured: true,
                });
              }
            } else if (updatedTriggerObj) {
              updatedTriggers = [
                {
                  id: activeId || `trig_${Date.now()}`,
                  ...updatedTriggerObj,
                  configured: true,
                },
              ];
            }

            const currentActive =
              updatedTriggers.find((t) => t.id === activeId) ||
              updatedTriggerObj ||
              oldData.trigger;

            return {
              ...n,
              data: {
                ...oldData,
                ...updatedData,
                triggers: updatedTriggers,
                trigger: {
                  ...(oldData.trigger || {}),
                  ...(updatedData.trigger || {}),
                  ...currentActive,
                  configured: true,
                },
                triggerConfig: {
                  ...(oldData.triggerConfig || {}),
                  ...(updatedData.triggerConfig || {}),
                  trigger: currentActive,
                  triggers: updatedTriggers,
                  configured: true,
                },
              },
            };
          }
          return n;
        });

        latestNodes = next;
        recordHistory(next, edges);
        return next;
      });

      setIsSaved(false);

      // Auto-persist trigger configuration to backend database
      if (automation?._id) {
        const triggerNode = (latestNodes.length > 0 ? latestNodes : nodes).find(
          (n) => n.type === 'triggerNode'
        );
        const triggerData = triggerNode?.data as FlowNodeData | undefined;

        api
          .patch(`/automations/${automation._id}`, {
            name: automationName,
            status,
            nodes: latestNodes.length > 0 ? latestNodes : nodes,
            edges,
            triggerType:
              triggerData?.trigger?.type ||
              triggerData?.triggerType ||
              'new_comment',
            triggerConfiguration: {
              ...(triggerData?.triggerConfig || {}),
              trigger: triggerData?.trigger,
              triggers: triggerData?.triggers,
            },
          })
          .catch((err) => {
            console.error('Failed to auto-save trigger config to DB:', err);
          });
      }
    },
    [
      leftConfigNodeId,
      nodes,
      edges,
      recordHistory,
      setNodes,
      automation?._id,
      automationName,
      status,
    ]
  );

  const selectedInstagramNode = nodes.find(
    (n) => n.id === selectedInstagramNodeId && n.type === 'instagramNode'
  );

  const selectedStartAutomationNode = nodes.find(
    (n) => n.id === selectedStartAutomationNodeId && n.type === 'startAutomationNode'
  );

  const selectedActionNode = nodes.find(
    (n) => n.id === selectedActionNodeId && (n.type === 'actionNode' || n.type === 'actions')
  );

  const handleUpdateStartAutomationNodeData = useCallback(
    (nodeId: string, updatedData: Partial<FlowNodeData>) => {
      setNodes((nds) => {
        const next = nds.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...updatedData } } : n
        );
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [edges, recordHistory, setNodes]
  );

  const handleDuplicateNode = useCallback(
    (nodeId: string) => {
      const nodeToDup = nodes.find((n) => n.id === nodeId);
      if (!nodeToDup) return;
      const newId = `node_${nodeToDup.type}_${Date.now()}`;
      const newNode: Node = {
        ...nodeToDup,
        id: newId,
        position: {
          x: nodeToDup.position.x + 50,
          y: nodeToDup.position.y + 50,
        },
        data: { ...nodeToDup.data },
      };
      const nextNodes = [...nodes, newNode];
      setNodes(nextNodes);
      recordHistory(nextNodes, edges);
      setSelectedNode(null);
      setSelectedInstagramNodeId(null);
      if (nodeToDup.type === 'startAutomationNode') {
        setSelectedStartAutomationNodeId(newId);
      }
      if (nodeToDup.type === 'actionNode') {
        setSelectedActionNodeId(newId);
      }
    },
    [edges, nodes, recordHistory, setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      const nextNodes = nodes.filter((n) => n.id !== nodeId);
      const nextEdges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId);
      setNodes(nextNodes);
      setEdges(nextEdges);
      recordHistory(nextNodes, nextEdges);
      setSelectedNode(null);
      setSelectedInstagramNodeId(null);
      setSelectedStartAutomationNodeId(null);
      setSelectedActionNodeId(null);
    },
    [edges, nodes, recordHistory, setEdges, setNodes]
  );

  const handleSelectAutomationForNode = useCallback(
    (selectedAuto: Automation) => {
      if (!pickAutomationTargetNodeId) return;
      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === pickAutomationTargetNodeId) {
            return {
              ...n,
              data: {
                ...n.data,
                selectedAutomationId: selectedAuto._id,
                selectedAutomationName: selectedAuto.name,
                selectedAutomationStatus: selectedAuto.status,
                selectedAutomationTrigger: selectedAuto.triggerType,
                linkedAutomationId: selectedAuto._id,
                linkedAutomationName: selectedAuto.name,
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [edges, pickAutomationTargetNodeId, recordHistory, setNodes]
  );

  const handleUpdateActionNodeData = useCallback(
    (nodeId: string, updatedData: Partial<FlowNodeData>) => {
      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === nodeId) {
            return {
              ...n,
              data: {
                ...n.data,
                ...updatedData,
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [edges, recordHistory, setNodes]
  );

  const handleSelectActionType = useCallback(
    (actionType: string) => {
      const targetId = actionNodeTargetId || selectedActionNodeId;
      if (!targetId) return;

      let newAction: NodeActionItem | null = null;

      if (actionType === 'set_bot_field') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'set_bot_field',
          config: {
            botFieldId: '',
            botFieldName: '',
            botFieldType: 'text',
            value: '',
            valueType: 'static',
          },
        };
      } else if (actionType === 'add_tag') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'add_tag',
          config: {
            tags: [],
          },
        };
      } else if (actionType === 'remove_tag') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'remove_tag',
          config: {
            tags: [],
          },
        };
      } else if (actionType === 'set_user_field') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'set_user_field',
          config: {
            fieldId: '',
            fieldName: '',
            fieldType: 'text',
            value: '',
            valueType: 'static',
          },
        };
      } else if (actionType === 'clear_user_field') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'clear_user_field',
          config: {
            fieldId: '',
            fieldName: '',
          },
        };
      } else if (actionType === 'delete_contact') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'delete_contact',
          config: {
            confirmed: false,
          },
        };
      } else if (actionType === 'make_external_request') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'make_external_request',
          config: {
            method: 'POST',
            url: '',
            headers: [],
            bodyMode: 'fields',
            bodyFields: [],
            queryParams: [],
            responseMappings: [],
            timeout: 30000,
          },
        };
      } else if (actionType === 'log_conversion_event') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'log_conversion_event',
          config: {
            eventName: '',
            eventId: '',
            eventValue: '',
            currency: 'USD',
          },
        };
      } else if (actionType === 'pause_all_automations') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'pause_all_automations',
          config: {
            pauseDuration: '1_hour',
          },
        };
      } else if (actionType === 'mark_conversation_open' || actionType === 'mark_open') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'mark_conversation_open',
          config: {},
        };
      } else if (actionType === 'mark_conversation_closed' || actionType === 'mark_done') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'mark_conversation_closed',
          config: {},
        };
      } else if (actionType === 'assign_conversation' || actionType === 'assign_agent') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'assign_conversation',
          config: {
            assignedTo: '',
            assigneeName: '',
            assignedGroup: '',
          },
        };
      } else if (actionType === 'notify_assignees') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'notify_assignees',
          config: {
            notificationText: 'Full Name just did something you wanted to know about.',
            viewInInbox: true,
            wholeTeam: false,
            recipients: [],
            channel: 'email',
          },
        };
      } else if (
        actionType === 'google_sheets_insert_row' ||
        actionType === 'gsheets_insert_row'
      ) {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'google_sheets_insert_row',
          config: {
            spreadsheetId: '',
            spreadsheetName: '',
            sheetName: '',
            worksheet: '',
            columnMappings: {},
            mappings: [],
          },
        };
      } else if (actionType === 'google_sheets_get_row') {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'google_sheets_get_row',
          config: {
            spreadsheetId: '',
            spreadsheetName: '',
            sheetName: '',
            worksheet: '',
            searchColumn: '',
            lookupColumn: '',
            searchValue: '',
            lookupValue: '',
            matchType: 'exact',
          },
        };
      } else if (
        actionType === 'google_sheets_update_row' ||
        actionType === 'gsheets_update_row'
      ) {
        newAction = {
          id: `act_${Date.now()}`,
          type: 'google_sheets_update_row',
          config: {
            spreadsheetId: '',
            spreadsheetName: '',
            sheetName: '',
            worksheet: '',
            searchColumn: '',
            lookupColumn: '',
            searchValue: '',
            lookupValue: '',
            columnMappings: {},
            mappings: [],
            matchType: 'exact',
          },
        };
      }

      if (newAction) {
        setNodes((nds) => {
          const next = nds.map((n) => {
            if (n.id === targetId) {
              const currentActions = (n.data?.actions as NodeActionItem[]) || [];
              return {
                ...n,
                data: {
                  ...n.data,
                  actions: [...currentActions, newAction!],
                },
              };
            }
            return n;
          });
          recordHistory(next, edges);
          return next;
        });
        setSelectedActionNodeId(targetId);
        setIsSaved(false);
      }
    },
    [actionNodeTargetId, edges, recordHistory, selectedActionNodeId, setNodes]
  );

  const handleTagCreated = useCallback(
    (newTag: TagItem) => {
      const targetId = selectedActionNodeId || actionNodeTargetId;
      if (!targetId) return;

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === targetId) {
            const currentActions = (n.data?.actions as NodeActionItem[]) || [];
            let updated = false;
            const updatedActions = currentActions.map((act) => {
              if (act.type === 'add_tag' && !updated) {
                updated = true;
                const existingTags = Array.isArray(act.config?.tags) ? act.config.tags : [];
                const merged = existingTags.includes(newTag.name) ? existingTags : [...existingTags, newTag.name];
                return {
                  ...act,
                  config: {
                    ...act.config,
                    tags: merged,
                    value: merged.join(', '),
                  },
                };
              }
              return act;
            });
            return {
              ...n,
              data: {
                ...n.data,
                actions: updatedActions,
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [actionNodeTargetId, edges, recordHistory, selectedActionNodeId, setNodes]
  );

  const handleUserFieldCreated = useCallback(
    (newField: CustomUserField) => {
      const targetId = selectedActionNodeId || actionNodeTargetId;
      if (!targetId) return;

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === targetId) {
            const currentActions = (n.data?.actions as NodeActionItem[]) || [];
            let updated = false;
            const updatedActions = currentActions.map((act) => {
              if (
                (act.type === 'set_user_field' || act.type === 'clear_user_field') &&
                !act.config?.fieldId &&
                !updated
              ) {
                updated = true;
                return {
                  ...act,
                  config: {
                    ...act.config,
                    fieldId: newField._id,
                    fieldName: newField.name,
                    fieldType: newField.type,
                    value: act.config?.value || '',
                  },
                };
              }
              return act;
            });

            if (!updated && updatedActions.length > 0) {
              const lastIdx = updatedActions.length - 1;
              if (
                updatedActions[lastIdx].type === 'set_user_field' ||
                updatedActions[lastIdx].type === 'clear_user_field'
              ) {
                updatedActions[lastIdx] = {
                  ...updatedActions[lastIdx],
                  config: {
                    ...updatedActions[lastIdx].config,
                    fieldId: newField._id,
                    fieldName: newField.name,
                    fieldType: newField.type,
                  },
                };
              }
            }

            return {
              ...n,
              data: {
                ...n.data,
                actions: updatedActions,
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [actionNodeTargetId, edges, recordHistory, selectedActionNodeId, setNodes]
  );

  const handleBotFieldCreated = useCallback(
    (newField: BotField) => {
      const targetId = selectedActionNodeId || actionNodeTargetId;
      if (!targetId) return;

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === targetId) {
            const currentActions = (n.data?.actions as NodeActionItem[]) || [];
            let updated = false;
            const updatedActions = currentActions.map((act) => {
              if (act.type === 'set_bot_field' && !act.config?.botFieldId && !updated) {
                updated = true;
                return {
                  ...act,
                  config: {
                    ...act.config,
                    botFieldId: newField._id,
                    botFieldName: newField.name,
                    botFieldType: newField.type,
                    value:
                      newField.defaultValue !== undefined && newField.defaultValue !== null
                        ? newField.defaultValue
                        : act.config?.value || '',
                  },
                };
              }
              return act;
            });

            if (!updated && updatedActions.length > 0) {
              const lastIdx = updatedActions.length - 1;
              if (updatedActions[lastIdx].type === 'set_bot_field') {
                updatedActions[lastIdx] = {
                  ...updatedActions[lastIdx],
                  config: {
                    ...updatedActions[lastIdx].config,
                    botFieldId: newField._id,
                    botFieldName: newField.name,
                    botFieldType: newField.type,
                    value:
                      newField.defaultValue !== undefined && newField.defaultValue !== null
                        ? newField.defaultValue
                        : '',
                  },
                };
              }
            }

            return {
              ...n,
              data: {
                ...n.data,
                actions: updatedActions,
              },
            };
          }
          return n;
        });
        recordHistory(next, edges);
        return next;
      });
      setIsSaved(false);
    },
    [actionNodeTargetId, edges, recordHistory, selectedActionNodeId, setNodes]
  );

  const handleUpdateInstagramNodeData = useCallback(
    (nodeId: string, updatedData: Partial<FlowNodeData>) => {
      let latestNodes: Node[] = [];

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === nodeId) {
            const oldData = (n.data || {}) as FlowNodeData;
            return {
              ...n,
              data: {
                ...oldData,
                ...updatedData,
                nodeId,
                platform: 'instagram',
                type: 'send_message',
              },
            };
          }
          return n;
        });

        latestNodes = next;
        recordHistory(next, edges);
        return next;
      });

      setIsSaved(false);

      if (automation?._id) {
        api
          .patch(`/automations/${automation._id}`, {
            name: automationName,
            status,
            nodes: latestNodes,
            edges,
          })
          .catch((err) => {
            console.error('Failed to auto-save Instagram node to DB:', err);
          });
      }
    },
    [edges, recordHistory, setNodes, automation?._id, automationName, status]
  );

  const handleAddContentBlock = useCallback(
    (nodeId: string, blockType: ContentBlockType) => {
      let latestNodes: Node[] = [];

      setNodes((nds) => {
        const next = nds.map((n) => {
          if (n.id === nodeId) {
            const oldData = (n.data || {}) as FlowNodeData;
            const existingBlocks: ContentBlock[] =
              oldData.contentBlocks && oldData.contentBlocks.length > 0
                ? [...oldData.contentBlocks]
                : [
                    {
                      id: `block_text_${Date.now()}_default`,
                      type: 'text',
                      position: 0,
                      config: {},
                      text: oldData.messageText || '',
                      buttons: oldData.buttons || [],
                    },
                  ];

            let newBlock: ContentBlock;
            if (blockType === 'image') {
              const initialCard: ImageCardItem = {
                id: `card_${Date.now()}_1`,
                imageUrl: '',
                title: '',
                subtitle: '',
                cardUrl: '',
                buttons: [],
              };
              newBlock = {
                id: `block_image_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                type: 'image',
                position: existingBlocks.length,
                mediaUrl: '',
                cards: [initialCard],
                config: {
                  cards: [initialCard],
                  activeCardIndex: 0,
                },
                buttons: [],
              };
            } else if (blockType === 'data_collection') {
              newBlock = {
                id: `block_text_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                type: 'text',
                position: existingBlocks.length,
                hasReply: true,
                config: {
                  hasReply: true,
                  replyType: 'Text',
                  question: 'Please enter your name.',
                  saveToCustomField: 'contact_name',
                  retryCount: 3,
                  expirationMinutes: 30,
                },
                text: 'Please enter your name.',
                buttons: [],
              };
            } else if (blockType === 'dynamic') {
              newBlock = {
                id: `block_dynamic_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                type: 'dynamic',
                position: existingBlocks.length,
                config: {
                  method: 'POST',
                  url: '',
                  headers: [{ id: 'h_1', key: 'Content-Type', value: 'application/json' }],
                  bodyMode: 'fields',
                  bodyFields: [],
                  rawBody: '{\n  \n}',
                  includeFullContactData: false,
                  queryParams: [],
                  responseMappings: [],
                  timeout: 30000,
                },
                dynamicRequest: {
                  method: 'POST',
                  url: '',
                  headers: [{ id: 'h_1', key: 'Content-Type', value: 'application/json' }],
                  bodyMode: 'fields',
                  bodyFields: [],
                  rawBody: '{\n  \n}',
                  includeFullContactData: false,
                  queryParams: [],
                  responseMappings: [],
                  timeout: 30000,
                },
                fallbackStep: true,
              };
            } else {
              newBlock = {
                id: `block_${blockType}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
                type: blockType,
                position: existingBlocks.length,
                config: {},
                text: blockType === 'text' ? '' : undefined,
                buttons: blockType === 'text' || blockType === 'card' ? [] : undefined,
                delaySeconds: blockType === 'delay' ? 3 : undefined,
              };
            }

            const updatedBlocks = [...existingBlocks, newBlock];
            const firstTextBlock = updatedBlocks.find((b) => b.type === 'text');

            return {
              ...n,
              data: {
                ...oldData,
                nodeId,
                platform: 'instagram',
                type: 'send_message',
                contentBlocks: updatedBlocks,
                messageText: firstTextBlock?.text || oldData.messageText || '',
                buttons: firstTextBlock?.buttons || oldData.buttons || [],
              },
            };
          }
          return n;
        });

        latestNodes = next;
        recordHistory(next, edges);
        return next;
      });

      setIsSaved(false);

      // Open left configuration sidebar for this Instagram node
      setLeftConfigSidebarOpen(false);
      setSelectedInstagramNodeId(nodeId);
      setSelectedNode(null);

      if (automation?._id) {
        api
          .patch(`/automations/${automation._id}`, {
            name: automationName,
            status,
            nodes: latestNodes,
            edges,
          })
          .catch((err) => {
            console.error('Failed to auto-save content block to DB:', err);
          });
      }
    },
    [edges, recordHistory, setNodes, automation?._id, automationName, status]
  );

  const handleOpenInstagramNodeConfig = useCallback((nodeId: string) => {
    setLeftConfigSidebarOpen(false);
    setSelectedInstagramNodeId(nodeId);
    setSelectedInstagramButtonId(null);
    setSelectedNode(null);
  }, []);

  const handleEditButton = useCallback((nodeId: string, buttonId: string) => {
    setLeftConfigSidebarOpen(false);
    setSelectedInstagramNodeId(nodeId);
    setSelectedInstagramButtonId(buttonId);
    setSelectedNode(null);
  }, []);

  const handleSelectTrigger = (triggerOption: TriggerOption) => {
    setTriggerModalOpen(false);

    const isRefUrl =
      triggerOption.id === 'instagram_ref_url' ||
      triggerOption.id === 'instagram_referral_url' ||
      triggerOption.name.toLowerCase().includes('referral');
    const isLive =
      !isRefUrl &&
      (triggerOption.id === 'instagram_live_comments' ||
        triggerOption.id === 'instagram_live_comment' ||
        triggerOption.name.toLowerCase().includes('live'));
    const isAd = !isRefUrl && triggerOption.id === 'instagram_ad_click';
    const isPostReel = !isRefUrl && triggerOption.id === 'instagram_post_or_reel_comment';
    const isStory = !isRefUrl && triggerOption.id === 'instagram_story_reply';
    const isMessage = !isRefUrl && triggerOption.id === 'instagram_message';

    const defaultName = isRefUrl
      ? 'Instagram Ref URL #1'
      : isLive
      ? 'Live Comments #1'
      : isAd
      ? 'Instagram Ads #1'
      : isPostReel
      ? 'Post or Reel Comments #1'
      : isStory
      ? 'Story Reply #1'
      : isMessage
      ? 'User sends a message'
      : triggerOption.name;

    const initialRefCode = 'w' + Math.floor(10000000 + Math.random() * 90000000);
    const initialRefUrl = `https://ig.me/m/${connectedAccountUsername || 'carelessaakash'}?ref=${initialRefCode}`;

    const targetId =
      triggerTargetNodeId ||
      nodes.find((n) => n.type === 'triggerNode')?.id ||
      'node_trigger_start';

    let finalActiveId = '';

    setNodes((nds) => {
      const exists = nds.some((n) => n.id === targetId || n.type === 'triggerNode');

      let updatedNodes: Node[];
      if (exists) {
        updatedNodes = nds.map((n) => {
          if (n.id === targetId || (!triggerTargetNodeId && n.type === 'triggerNode')) {
            const oldData = (n.data || {}) as FlowNodeData;

            // Collect existing triggers
            let existingTriggers: any[] = [];
            if (oldData.triggers && oldData.triggers.length > 0) {
              existingTriggers = [...oldData.triggers];
            } else if (
              oldData.trigger?.configured ||
              (oldData.triggerType && oldData.triggerType.trim() !== '')
            ) {
              existingTriggers = [
                {
                  id: oldData.trigger?.id || oldData.trigger?.type || 'trigger_1',
                  category: oldData.trigger?.category || 'instagram',
                  type:
                    oldData.trigger?.type ||
                    oldData.triggerType ||
                    'instagram_post_or_reel_comment',
                  name:
                    oldData.trigger?.name ||
                    oldData.triggerType ||
                    'Post or Reel Comments #1',
                  categoryLabel: oldData.trigger?.categoryLabel || 'Instagram',
                  configured: Boolean(oldData.trigger?.configured),
                  ...oldData.trigger,
                },
              ];
            }

            // Check if trigger is already in list
            const foundIndex = existingTriggers.findIndex(
              (t) => t.type === triggerOption.id || (isRefUrl && (t.type === 'instagram_ref_url' || t.type === 'instagram_referral_url'))
            );

            let activeId: string;
            let finalTriggers: any[];

            if (foundIndex >= 0) {
              activeId = existingTriggers[foundIndex].id;
              finalTriggers = existingTriggers;
            } else {
              const newTrig: any = {
                id: `trig_${triggerOption.id}_${Date.now()}`,
                category: triggerOption.category,
                type: isRefUrl
                  ? 'instagram_ref_url'
                  : isLive
                  ? 'instagram_live_comments'
                  : triggerOption.id,
                name: defaultName,
                trigger_name: defaultName,
                categoryLabel: isRefUrl ? 'Instagram Ref URL' : triggerOption.categoryLabel,
                referral_code: isRefUrl ? initialRefCode : undefined,
                referral_url: isRefUrl ? initialRefUrl : undefined,
                additional_settings: isRefUrl ? false : undefined,
                custom_url: isRefUrl ? '' : undefined,
                match_type: isLive ? 'MESSAGE_CONTAINS' : undefined,
                keywords: isLive ? ['price', 'details', 'interested'] : undefined,
                selection_type: isPostReel ? 'SPECIFIC_POST_OR_REEL' : undefined,
                story_selection: isStory ? 'ALL_STORIES' : undefined,
                configured: true,
              };
              activeId = newTrig.id;
              finalTriggers = [...existingTriggers, newTrig];
            }

            finalActiveId = activeId;
            const activeTrig =
              finalTriggers.find((t) => t.id === activeId) || finalTriggers[0];

            return {
              ...n,
              data: {
                ...oldData,
                title: 'When...',
                triggerType: activeTrig.name,
                trigger: activeTrig,
                triggers: finalTriggers,
                activeTriggerId: activeId,
                triggerConfig: {
                  ...(oldData?.triggerConfig || {}),
                  triggerId: isRefUrl
                    ? 'instagram_ref_url'
                    : isLive
                    ? 'instagram_live_comments'
                    : triggerOption.id,
                  category: triggerOption.category,
                  categoryLabel: isRefUrl ? 'Instagram Ref URL' : triggerOption.categoryLabel,
                  name: activeTrig.name,
                  trigger_name: activeTrig.name,
                  referral_code: isRefUrl ? (activeTrig.referral_code || initialRefCode) : undefined,
                  referral_url: isRefUrl ? (activeTrig.referral_url || initialRefUrl) : undefined,
                  additional_settings: isRefUrl ? (activeTrig.additional_settings ?? false) : undefined,
                  custom_url: isRefUrl ? (activeTrig.custom_url || '') : undefined,
                  match_type: isLive ? 'MESSAGE_CONTAINS' : undefined,
                  keywords: isLive ? ['price', 'details', 'interested'] : undefined,
                  selection_type: isPostReel ? 'SPECIFIC_POST_OR_REEL' : undefined,
                  story_selection: isStory ? 'ALL_STORIES' : undefined,
                },
              },
            };
          }
          return n;
        });
      } else {
        const newTrig: any = {
          id: `trig_${triggerOption.id}_${Date.now()}`,
          category: triggerOption.category,
          type: isRefUrl
            ? 'instagram_ref_url'
            : isLive
            ? 'instagram_live_comments'
            : triggerOption.id,
          name: defaultName,
          trigger_name: defaultName,
          categoryLabel: isRefUrl ? 'Instagram Ref URL' : triggerOption.categoryLabel,
          referral_code: isRefUrl ? initialRefCode : undefined,
          referral_url: isRefUrl ? initialRefUrl : undefined,
          additional_settings: isRefUrl ? false : undefined,
          custom_url: isRefUrl ? '' : undefined,
          match_type: isLive ? 'MESSAGE_CONTAINS' : undefined,
          keywords: isLive ? ['price', 'details', 'interested'] : undefined,
          selection_type: isPostReel ? 'SPECIFIC_POST_OR_REEL' : undefined,
          story_selection: isStory ? 'ALL_STORIES' : undefined,
          configured: true,
        };
        finalActiveId = newTrig.id;

        const newStartingNode: Node = {
          id: 'node_trigger_start',
          type: 'triggerNode',
          position: { x: 120, y: 180 },
          data: {
            title: 'When...',
            triggerType: defaultName,
            trigger: newTrig,
            triggers: [newTrig],
            activeTriggerId: newTrig.id,
            triggerConfig: {
              triggerId: isRefUrl
                ? 'instagram_ref_url'
                : isLive
                ? 'instagram_live_comments'
                : triggerOption.id,
              category: triggerOption.category,
              categoryLabel: isRefUrl ? 'Instagram Ref URL' : triggerOption.categoryLabel,
              name: defaultName,
              trigger_name: defaultName,
              referral_code: isRefUrl ? initialRefCode : undefined,
              referral_url: isRefUrl ? initialRefUrl : undefined,
              additional_settings: isRefUrl ? false : undefined,
              custom_url: isRefUrl ? '' : undefined,
              match_type: isLive ? 'MESSAGE_CONTAINS' : undefined,
              keywords: isLive ? ['price', 'details', 'interested'] : undefined,
              selection_type: isPostReel ? 'SPECIFIC_POST_OR_REEL' : undefined,
              story_selection: isStory ? 'ALL_STORIES' : undefined,
            },
          },
        };
        updatedNodes = [newStartingNode, ...nds];
      }

      // Check if start node has an outgoing edge to a message node
      const currentTargetId = targetId || 'node_trigger_start';
      const hasEdge = edges.some((e) => e.source === currentTargetId);
      let nextEdges = edges;
      let finalNodes = updatedNodes;

      if (!hasEdge) {
        // Connect to existing message node or create a new "Instagram Send Message" node
        let messageNode = finalNodes.find((n) => n.type === 'instagramNode');
        if (!messageNode) {
          const triggerNode = finalNodes.find((n) => n.id === currentTargetId);
          const pos = triggerNode ? triggerNode.position : { x: 120, y: 180 };
          const defaultBlockId = `block_text_${Date.now()}`;
          messageNode = {
            id: `node_instagram_${Date.now()}`,
            type: 'instagramNode',
            position: { x: pos.x + 380, y: pos.y },
            data: {
              title: 'Instagram',
              subtitle: 'Send Message #1',
              nodeId: `node_instagram_${Date.now()}`,
              platform: 'instagram',
              type: 'send_message',
              contentBlocks: [
                {
                  id: defaultBlockId,
                  type: 'text',
                  position: 0,
                  config: {},
                  text: 'Add a text',
                  buttons: [],
                },
              ],
              messageText: 'Add a text',
              buttons: [],
            },
          };
          finalNodes = [...finalNodes, messageNode];
        }

        const autoEdge: Edge = {
          id: `e_${currentTargetId}_${messageNode.id}_${Date.now()}`,
          source: currentTargetId,
          target: messageNode.id,
          sourceHandle: 'output',
          targetHandle: 'input',
          type: 'smoothstep',
          style: { stroke: '#0090FF', strokeWidth: 2 },
        };
        nextEdges = [...edges, autoEdge];
        setEdges(nextEdges);
      }

      recordHistory(finalNodes, nextEdges);
      return finalNodes;
    });

    setIsSaved(false);

    // Automatically open left configuration sidebar for the configured trigger!
    if (isPostReel || isStory || isMessage || isAd || isLive || isRefUrl) {
      setLeftConfigNodeId(targetId);
      setLeftConfigTriggerType(
        isRefUrl
          ? 'instagram_ref_url'
          : isLive
          ? 'instagram_live_comments'
          : triggerOption.id
      );
      setLeftConfigSidebarOpen(true);
      setSelectedNode(null);
    }
  };

  const processedNodes = React.useMemo(() => {
    return nodes.map((node) => {
      if (node.type === 'triggerNode') {
        return {
          ...node,
          data: {
            ...node.data,
            onOpenTriggerModal: handleOpenTriggerModal,
            onOpenTriggerConfig: handleOpenTriggerConfig,
            onOpenTriggerConfigForId: handleOpenTriggerConfigForId,
            onRemoveTrigger: handleRemoveTrigger,
          },
        };
      }
      if (node.type === 'instagramNode') {
        return {
          ...node,
          data: {
            ...node.data,
            onAddContentBlock: handleAddContentBlock,
            onOpenNodeConfig: handleOpenInstagramNodeConfig,
            onEditButton: handleEditButton,
          },
        };
      }
      if (node.type === 'startAutomationNode') {
        return {
          ...node,
          data: {
            ...node.data,
            onOpenPickAutomation: (nodeId: string) => {
              setPickAutomationTargetNodeId(nodeId);
              setPickAutomationModalOpen(true);
            },
            onOpenNodeConfig: (nodeId: string) => {
              setSelectedStartAutomationNodeId(nodeId);
              setSelectedInstagramNodeId(null);
              setSelectedNode(null);
              setSelectedActionNodeId(null);
            },
            onDuplicateNode: (nodeId: string) => handleDuplicateNode(nodeId),
            onDeleteNode: (nodeId: string) => handleDeleteNode(nodeId),
          },
        };
      }
      if (node.type === 'actionNode' || node.type === 'actions') {
        return {
          ...node,
          data: {
            ...node.data,
            onOpenActionsConfig: (nodeId: string) => {
              setSelectedActionNodeId(nodeId);
              setSelectedStartAutomationNodeId(null);
              setSelectedInstagramNodeId(null);
              setSelectedNode(null);
            },
            onOpenPerformActionsModal: (nodeId: string) => {
              setSelectedActionNodeId(nodeId);
              setActionNodeTargetId(nodeId);
              setPerformNextActionsModalOpen(true);
              setSelectedStartAutomationNodeId(null);
              setSelectedInstagramNodeId(null);
              setSelectedNode(null);
            },
            onDuplicateNode: (nodeId: string) => handleDuplicateNode(nodeId),
            onDeleteNode: (nodeId: string) => handleDeleteNode(nodeId),
          },
        };
      }
      return node;
    });
  }, [
    nodes,
    handleOpenTriggerModal,
    handleOpenTriggerConfig,
    handleOpenTriggerConfigForId,
    handleRemoveTrigger,
    handleAddContentBlock,
    handleOpenInstagramNodeConfig,
    handleEditButton,
    handleDuplicateNode,
    handleDeleteNode,
  ]);

  const handleUndo = () => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current -= 1;
      const state = historyRef.current[historyIndexRef.current];
      setNodes(state.nodes);
      setEdges(state.edges);
      setIsSaved(false);
    }
  };

  const handleRedo = () => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current += 1;
      const state = historyRef.current[historyIndexRef.current];
      setNodes(state.nodes);
      setEdges(state.edges);
      setIsSaved(false);
    }
  };

  // Connecting handles
  const onConnect = useCallback(
    (connection: Connection) => {
      const newEdge: Edge = {
        ...connection,
        id: `e_${connection.source}_${connection.target}_${Date.now()}`,
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#0090FF', strokeWidth: 2 },
      };

      let latestNodes = nodes;
      if (connection.sourceHandle && connection.sourceHandle.startsWith('btn_')) {
        const buttonId = connection.sourceHandle.replace('btn_', '');
        latestNodes = nodes.map((n) => {
          if (n.id === connection.source) {
            const oldData = (n.data || {}) as FlowNodeData;
            const updatedBlocks = (oldData.contentBlocks || []).map((b) => ({
              ...b,
              buttons: (b.buttons || []).map((btn) =>
                btn.id === buttonId ? { ...btn, nextNodeId: connection.target } : btn
              ),
            }));
            const updatedButtons = (oldData.buttons || []).map((btn) =>
              btn.id === buttonId ? { ...btn, nextNodeId: connection.target } : btn
            );
            return {
              ...n,
              data: {
                ...oldData,
                contentBlocks: updatedBlocks,
                buttons: updatedButtons,
              },
            };
          }
          return n;
        });
        setNodes(latestNodes);
      }

      setEdges((eds) => {
        const next = addEdge(newEdge, eds);
        recordHistory(latestNodes, next);
        return next;
      });
    },
    [nodes, recordHistory, setEdges, setNodes]
  );

  // Select node on click
  const onNodeClick = useCallback(
    (_: any, node: Node) => {
      if (node.type === 'instagramNode') {
        setLeftConfigSidebarOpen(false);
        setSelectedStartAutomationNodeId(null);
        setSelectedActionNodeId(null);
        setSelectedInstagramNodeId(node.id);
        setSelectedNode(null);
      } else if (node.type === 'startAutomationNode') {
        setLeftConfigSidebarOpen(false);
        setSelectedInstagramNodeId(null);
        setSelectedActionNodeId(null);
        setSelectedStartAutomationNodeId(node.id);
        setSelectedNode(null);
      } else if (node.type === 'actionNode' || node.type === 'actions') {
        setLeftConfigSidebarOpen(false);
        setSelectedInstagramNodeId(null);
        setSelectedStartAutomationNodeId(null);
        setSelectedActionNodeId(node.id);
        setSelectedNode(null);
      } else {
        setSelectedInstagramNodeId(null);
        setSelectedStartAutomationNodeId(null);
        setSelectedActionNodeId(null);
        setSelectedNode(node);
      }
      setComponentPanelOpen(false);
    },
    []
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
    setSelectedInstagramNodeId(null);
    setSelectedStartAutomationNodeId(null);
    setSelectedActionNodeId(null);
  }, []);

  // Spawn new component from Right-side Component Selector Panel
  const handleSelectComponent = (type: string) => {
    setComponentPanelOpen(false);

    // Calculate position offset
    const lastNode = nodes[nodes.length - 1];
    const newX = lastNode ? lastNode.position.x + 380 : 400;
    const newY = lastNode ? lastNode.position.y : 180;
    const newId = `node_${type}_${Date.now()}`;

    let defaultData: FlowNodeData = { title: 'Component' };

    switch (type) {
      case 'triggerNode': {
        const existingTrigger = nodes.find((n) => n.type === 'triggerNode');
        if (existingTrigger) {
          handleOpenTriggerModal(existingTrigger.id);
          return;
        }
        defaultData = {
          title: 'When...',
          triggerType: '',
          triggerConfig: {},
        };
        break;
      }
      case 'instagramNode': {
        const defaultBlockId = `block_text_${Date.now()}`;
        defaultData = {
          title: 'Instagram',
          subtitle: 'Send Message #1',
          nodeId: newId,
          platform: 'instagram',
          type: 'send_message',
          contentBlocks: [
            {
              id: defaultBlockId,
              type: 'text',
              position: 0,
              config: {},
              text: 'Add a text',
              buttons: [],
            },
          ],
          messageText: 'Add a text',
          buttons: [],
        };
        break;
      }
      case 'actionNode':
        defaultData = {
          title: 'Actions',
          actions: [],
        };
        break;
      case 'conditionNode':
        defaultData = {
          title: 'Condition',
          conditions: [{ field: 'Tag', operator: 'contains', value: 'VIP' }],
        };
        break;
      case 'randomizerNode':
        defaultData = {
          title: 'Randomizer',
          randomizerBranches: [
            { id: 'b_a', label: 'Variation A', percentage: 50 },
            { id: 'b_b', label: 'Variation B', percentage: 50 },
          ],
        };
        break;
      case 'smartDelayNode':
        defaultData = {
          title: 'Smart Delay',
          delayConfig: { amount: 15, unit: 'minutes' },
        };
        break;
      case 'commentNode':
        defaultData = {
          title: 'Comment',
          commentText: 'Add internal team note here...',
        };
        break;
      case 'channelNode':
        defaultData = {
          title: 'Channel',
          channel: 'instagram',
        };
        break;
      case 'startAutomationNode':
        defaultData = {
          title: 'Start Automation',
          executionMode: 'wait',
        };
        break;
    }

    const newNode: Node = {
      id: newId,
      type,
      position: { x: newX, y: newY },
      data: defaultData,
    };

    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);

    // Auto-connect from previously selected or last node if eligible
    let nextEdges = edges;
    const sourceNode = selectedNode || lastNode;
    if (sourceNode && sourceNode.type !== 'commentNode' && type !== 'commentNode') {
      const autoEdge: Edge = {
        id: `e_${sourceNode.id}_${newId}`,
        source: sourceNode.id,
        target: newId,
        sourceHandle: 'output',
        targetHandle: 'input',
        type: 'smoothstep',
        style: { stroke: '#0090FF', strokeWidth: 2 },
      };
      nextEdges = [...edges, autoEdge];
      setEdges(nextEdges);
    }

    recordHistory(nextNodes, nextEdges);
    if (type === 'startAutomationNode') {
      setSelectedStartAutomationNodeId(newId);
      setSelectedNode(null);
      setSelectedInstagramNodeId(null);
      setSelectedActionNodeId(null);
    } else if (type === 'actionNode') {
      setSelectedActionNodeId(newId);
      setSelectedNode(null);
      setSelectedInstagramNodeId(null);
      setSelectedStartAutomationNodeId(null);
    } else {
      setSelectedNode(newNode);
    }
  };

  // Update node data from NodeConfigPanel
  const handleUpdateNodeData = (nodeId: string, newData: FlowNodeData) => {
    setNodes((nds) => {
      const next = nds.map((n) => (n.id === nodeId ? { ...n, data: newData } : n));
      recordHistory(next, edges);
      return next;
    });
    if (selectedNode?.id === nodeId) {
      setSelectedNode((prev) => (prev ? { ...prev, data: newData } : null));
    }
  };

  // Save workflow to backend
  const handleSaveWorkflow = async (forcedStatus?: 'active' | 'draft' | 'paused') => {
    setIsSaving(true);
    setValidationError(null);

    const targetStatus = forcedStatus || status;

    // Validation before Set Live
    if (targetStatus === 'active') {
      const hasTrigger = nodes.some((n) => {
        const d = n.data as FlowNodeData;
        return (
          n.type === 'triggerNode' &&
          Boolean(d?.trigger?.configured || (d?.triggerType && d.triggerType.trim() !== ''))
        );
      });
      if (!hasTrigger) {
        setValidationError('A Trigger must be configured before setting automation Live.');
        setIsSaving(false);
        return false;
      }

      // Validation for Start Automation nodes
      for (const n of nodes) {
        if (n.type === 'startAutomationNode') {
          const d = n.data as FlowNodeData;
          const targetId = d?.selectedAutomationId || d?.linkedAutomationId;
          if (!targetId) {
            setValidationError('All Start Automation nodes must have an automation selected before publishing.');
            setIsSaving(false);
            return false;
          }
        }
      }
    }

    try {
      const triggerNode = nodes.find((n) => n.type === 'triggerNode');
      const triggerData = triggerNode?.data as FlowNodeData | undefined;

      const payload = {
        name: automationName,
        status: targetStatus,
        nodes,
        edges,
        triggerType: triggerData?.trigger?.type || triggerData?.triggerType || 'new_comment',
        triggerConfiguration: {
          ...(triggerData?.triggerConfig || {}),
          trigger: triggerData?.trigger,
        },
      };

      const res = await api.patch(`/automations/${automation._id}`, payload);
      setIsSaved(true);
      setStatus(targetStatus);
      onSaved(res.data?.data);
      return true;
    } catch (err: any) {
      console.error('Failed to save automation:', err);
      setValidationError(err.response?.data?.message || 'Failed to save automation.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleLive = async () => {
    const nextStatus = status === 'active' ? 'paused' : 'active';
    await handleSaveWorkflow(nextStatus);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-slate-950 select-none animate-in fade-in duration-150">
      {/* Top Navigation Bar (ManyChat Style) */}
      <div className="h-14 px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 shadow-xs z-30">
        {/* Left: Exit + Breadcrumbs + Name */}
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Back to Automations"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span>Automations</span>
            <span>&gt;</span>
            <span className="text-slate-500 dark:text-slate-300">
              {automation.folderId?.name || 'My Automations'}
            </span>
            <span>&gt;</span>
          </div>

          {/* Editable Name */}
          <div className="flex items-center gap-2">
            {isRenaming ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={automationName}
                  onChange={(e) => setAutomationName(e.target.value)}
                  onBlur={() => {
                    setIsRenaming(false);
                    setIsSaved(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setIsRenaming(false);
                      setIsSaved(false);
                    }
                  }}
                  autoFocus
                  className="bg-slate-100 dark:bg-slate-800 border border-blue-400 rounded-md px-2 py-0.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  onClick={() => setIsRenaming(false)}
                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div
                onClick={() => setIsRenaming(true)}
                className="flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 py-1 px-2 rounded-lg transition-colors group"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {automationName}
                </span>
                <Edit2 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            )}

            {/* Status Pill */}
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                status === 'active'
                  ? 'bg-[#E54D2E] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {status === 'active' ? '● LIVE' : status === 'paused' ? 'STOPPED' : 'DRAFT'}
            </span>
          </div>
        </div>

        {/* Center: Save state indicator */}
        <div className="flex items-center gap-2 text-xs">
          {isSaving ? (
            <span className="text-blue-500 font-medium animate-pulse">Saving changes...</span>
          ) : isSaved ? (
            <span className="flex items-center gap-1 text-slate-400 text-[11px]">
              <Check className="w-3 h-3 text-emerald-500" /> Saved
            </span>
          ) : (
            <button
              onClick={() => handleSaveWorkflow()}
              className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center gap-1"
            >
              <Save className="w-3 h-3" /> Save Draft
            </button>
          )}
        </div>

        {/* Right: Actions, Undo, Redo, Preview, Set Live */}
        <div className="flex items-center gap-2">
          {/* Undo / Redo */}
          <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800/60">
            <button
              onClick={handleUndo}
              disabled={historyIndexRef.current <= 0}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
              title="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleRedo}
              disabled={historyIndexRef.current >= historyRef.current.length - 1}
              className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
              title="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preview Button */}
          <button
            onClick={() => setPreviewOpen(true)}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-slate-700 dark:fill-slate-200" />
            <span>Preview</span>
          </button>

          {/* Set Live / Stop Button */}
          <button
            onClick={handleToggleLive}
            disabled={isSaving}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold text-white shadow-xs transition-all ${
              status === 'active'
                ? 'bg-slate-700 hover:bg-slate-800'
                : 'bg-[#0090FF] hover:bg-[#0080E6]'
            }`}
          >
            {status === 'active' ? 'Stop Automation' : 'Set Live'}
          </button>
        </div>
      </div>

      {/* Validation Warning Bar */}
      {validationError && (
        <div className="bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900 px-4 py-2 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
          <button
            onClick={() => setValidationError(null)}
            className="p-1 text-rose-500 hover:text-rose-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Area: Left Configuration Sidebar + Canvas */}
      <div className="flex-1 relative flex overflow-hidden">
        {/* Left Configuration Sidebar for Triggers (ManyChat-Inspired) */}
        <TriggerConfigurationSidebar
          isOpen={leftConfigSidebarOpen}
          triggerType={leftConfigTriggerType}
          nodeData={
            (
              nodes.find((n) => n.id === leftConfigNodeId || n.type === 'triggerNode')
                ?.data as FlowNodeData
            )
          }
          onSave={handleSaveTriggerConfig}
          onClose={() => setLeftConfigSidebarOpen(false)}
          connectedAccountUsername={connectedAccountUsername}
        />

        {/* Left Configuration Sidebar for Instagram Send Message (ManyChat-Inspired) */}
        {selectedInstagramNode && (
          <InstagramSendMessageConfig
            nodeId={selectedInstagramNode.id}
            nodeData={selectedInstagramNode.data as FlowNodeData}
            initialEditingButtonId={selectedInstagramButtonId}
            onUpdate={(updatedData) =>
              handleUpdateInstagramNodeData(selectedInstagramNode.id, updatedData)
            }
            onClose={() => {
              setSelectedInstagramNodeId(null);
              setSelectedInstagramButtonId(null);
            }}
          />
        )}

        {/* Left Configuration Sidebar for Start Automation (ManyChat-Inspired) */}
        {selectedStartAutomationNode && (
          <StartAutomationSidebar
            isOpen={Boolean(selectedStartAutomationNodeId)}
            nodeId={selectedStartAutomationNode.id}
            nodeData={selectedStartAutomationNode.data as FlowNodeData}
            onUpdate={(updatedData) =>
              handleUpdateStartAutomationNodeData(
                selectedStartAutomationNode.id,
                updatedData
              )
            }
            onClose={() => setSelectedStartAutomationNodeId(null)}
            onOpenPickAutomation={() => {
              setPickAutomationTargetNodeId(selectedStartAutomationNode.id);
              setPickAutomationModalOpen(true);
            }}
          />
        )}

        {/* Left Configuration Sidebar for Actions Node (ManyChat-Inspired) */}
        {selectedActionNode && (
          <ActionsSidebar
            isOpen={Boolean(selectedActionNodeId)}
            nodeId={selectedActionNode.id}
            nodeData={selectedActionNode.data as FlowNodeData}
            onUpdate={(updatedData) =>
              handleUpdateActionNodeData(selectedActionNode.id, updatedData)
            }
            onClose={() => setSelectedActionNodeId(null)}
            onOpenPerformActionsModal={() => {
              setActionNodeTargetId(selectedActionNode.id);
              setPerformNextActionsModalOpen(true);
            }}
            onOpenCreateBotFieldModal={() => {
              setActionNodeTargetId(selectedActionNode.id);
              setCreateBotFieldModalOpen(true);
            }}
            onOpenCreateTagModal={() => {
              setActionNodeTargetId(selectedActionNode.id);
              setCreateTagModalOpen(true);
            }}
            onOpenCreateUserFieldModal={() => {
              setActionNodeTargetId(selectedActionNode.id);
              setCreateUserFieldModalOpen(true);
            }}
          />
        )}

        {/* Workflow ReactFlow Canvas Area */}
        <div className="flex-1 relative overflow-hidden">
          <ReactFlow
            nodes={processedNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            nodeTypes={nodeTypes}
            fitView
            snapToGrid
            snapGrid={[16, 16]}
            defaultEdgeOptions={{
              type: 'smoothstep',
              animated: true,
              style: { stroke: '#0090FF', strokeWidth: 2 },
            }}
          >
            <Background gap={16} size={1} color="#CBD5E1" className="dark:opacity-20" />
            <Controls position="bottom-left" showInteractive={false} />
            <MiniMap
              position="bottom-right"
              nodeColor={(n) => {
                if (n.type === 'triggerNode') return '#F59E0B';
                if (n.type === 'instagramNode') return '#E1306C';
                if (n.type === 'actionNode') return '#F59E0B';
                if (n.type === 'conditionNode') return '#6366F1';
                return '#0090FF';
              }}
              className="!border !border-slate-200 dark:!border-slate-800 !rounded-xl !overflow-hidden !shadow-md"
            />
          </ReactFlow>

          {/* Floating Circular Blue Plus Button (Screenshot 3, 4, 5) */}
          <button
            onClick={() => setComponentPanelOpen((prev) => !prev)}
            title="Add workflow step"
            className={`absolute right-6 top-6 z-30 w-11 h-11 rounded-full bg-[#0090FF] hover:bg-[#0080E6] text-white shadow-xl shadow-blue-500/30 flex items-center justify-center transition-transform hover:scale-110 active:scale-95 ${
              componentPanelOpen ? 'rotate-45' : ''
            }`}
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Right-Side Component Selection Panel */}
          <ComponentSelectorPanel
            isOpen={componentPanelOpen}
            onClose={() => setComponentPanelOpen(false)}
            onSelectComponent={handleSelectComponent}
            onOpenAIUpgrade={() => {
              setComponentPanelOpen(false);
              setAiUpgradeOpen(true);
            }}
          />

          {/* Node Configuration Drawer */}
          <NodeConfigPanel
            selectedNode={selectedNode}
            onClose={() => setSelectedNode(null)}
            onUpdateNodeData={handleUpdateNodeData}
            onDeleteNode={handleDeleteNode}
            onOpenTriggerModal={handleOpenTriggerModal}
            onOpenTriggerConfig={handleOpenTriggerConfig}
            onOpenPickAutomation={(nodeId) => {
              setPickAutomationTargetNodeId(nodeId);
              setPickAutomationModalOpen(true);
            }}
          />
        </div>
      </div>

      {/* Trigger Selection Modal (Start automation when...) */}
      <TriggerSelectionModal
        isOpen={triggerModalOpen}
        onClose={() => setTriggerModalOpen(false)}
        onSelectTrigger={handleSelectTrigger}
        currentSelectedTriggerId={
          (
            nodes.find((n) => n.id === triggerTargetNodeId || n.type === 'triggerNode')
              ?.data as FlowNodeData
          )?.trigger?.type ||
          (
            nodes.find((n) => n.id === triggerTargetNodeId || n.type === 'triggerNode')
              ?.data as FlowNodeData
          )?.triggerType
        }
      />

      {/* Pick Automation Modal */}
      <PickAutomationModal
        isOpen={pickAutomationModalOpen}
        onClose={() => {
          setPickAutomationModalOpen(false);
          setPickAutomationTargetNodeId(null);
        }}
        onSelectAutomation={handleSelectAutomationForNode}
        currentAutomationId={automation._id}
        onNewAutomation={() => setCreateAutomationModalOpen(true)}
      />

      {/* Create Automation Modal */}
      <CreateAutomationModal
        isOpen={createAutomationModalOpen}
        onClose={() => setCreateAutomationModalOpen(false)}
        onCreated={() => setCreateAutomationModalOpen(false)}
      />

      {/* Perform Next Actions Modal */}
      <PerformNextActionsModal
        isOpen={performNextActionsModalOpen}
        onClose={() => {
          setPerformNextActionsModalOpen(false);
          setActionNodeTargetId(null);
        }}
        onSelectAction={handleSelectActionType}
      />

      {/* Create New Bot Field Modal */}
      <CreateBotFieldModal
        isOpen={createBotFieldModalOpen}
        onClose={() => setCreateBotFieldModalOpen(false)}
        onCreated={handleBotFieldCreated}
      />

      {/* Create New Tag Modal */}
      <CreateTagModal
        isOpen={createTagModalOpen}
        onClose={() => setCreateTagModalOpen(false)}
        onCreated={handleTagCreated}
      />

      {/* Create Custom User Field Modal */}
      <CreateUserFieldModal
        isOpen={createUserFieldModalOpen}
        onClose={() => setCreateUserFieldModalOpen(false)}
        onCreated={handleUserFieldCreated}
      />

      {/* AI Upgrade Modal */}
      <AIUpgradeModal isOpen={aiUpgradeOpen} onClose={() => setAiUpgradeOpen(false)} />

      {/* Workflow Preview Simulator */}
      <WorkflowPreviewModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        automationName={automationName}
        nodes={nodes}
        edges={edges}
      />
    </div>
  );
};

