import React, { useState } from 'react';
import {
  User,
  Mail,
  Phone,
  MessageSquare,
  Tag,
  ShieldCheck,
  AlertTriangle,
  HelpCircle,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Calendar,
  Clock,
  Briefcase,
  Megaphone,
  Layers,
  ChevronDown,
  UserCheck,
  Image as ImageIcon,
  Sparkles,
  Link as LinkIcon,
} from 'lucide-react';
import { InstagramAdResponseItem, AdLeadStatus } from '../types';

interface MemberItem {
  _id: string;
  user: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    profilePictureUrl?: string;
  };
  role: string;
}

interface AdsDetailsPanelProps {
  item: InstagramAdResponseItem;
  members?: MemberItem[];
  isLoadingMembers?: boolean;
  canAssign?: boolean;
  onUpdateStatus: (status: AdLeadStatus) => Promise<void>;
  onAssignMember: (userId: string | null) => Promise<void>;
}

export const AdsDetailsPanel: React.FC<AdsDetailsPanelProps> = ({
  item,
  members = [],
  isLoadingMembers = false,
  canAssign = true,
  onUpdateStatus,
  onAssignMember,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newStatus = e.target.value as AdLeadStatus;
    if (newStatus === item.leadStatus) return;
    setIsUpdatingStatus(true);
    try {
      await onUpdateStatus(newStatus);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAssignChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const newUserId = val === 'unassigned' ? null : val;
    setIsAssigning(true);
    try {
      await onAssignMember(newUserId);
    } finally {
      setIsAssigning(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getResponseTime = () => {
    if (!item.firstResponseAt) return 'Pending Response';
    const received = new Date(item.createdAt).getTime();
    const responded = new Date(item.firstResponseAt).getTime();
    const diffMs = Math.max(0, responded - received);
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);

    if (diffMins < 1) return '< 1 min';
    if (diffMins < 60) return `${diffMins} mins`;
    if (diffHours < 24) return `${diffHours} hr ${diffMins % 60}m`;
    return `${Math.floor(diffHours / 24)} days`;
  };

  const leadStatusOptions: { value: AdLeadStatus; label: string; color: string }[] = [
    { value: 'new', label: 'New Lead', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/50' },
    { value: 'unread', label: 'Unread', color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50' },
    { value: 'replied', label: 'Replied', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' },
    { value: 'interested', label: 'Interested', color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/50' },
    { value: 'qualified', label: 'Qualified', color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50' },
    { value: 'converted', label: 'Converted', color: 'text-green-700 bg-green-50 dark:bg-green-950/50' },
    { value: 'lost', label: 'Lost / Closed', color: 'text-slate-600 bg-slate-100 dark:bg-slate-800' },
  ];

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-y-auto">
      {/* Header */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          Lead & Attribution Details
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Meta Ads source attribution and customer CRM profile
        </p>
      </div>

      <div className="p-4 space-y-5 text-xs">
        {/* Customer Profile Card */}
        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/20 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-pink-500 to-amber-500 p-0.5 shrink-0 shadow-2xs">
              {item.profilePictureUrl ? (
                <img
                  src={item.profilePictureUrl}
                  alt={item.username}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 font-bold text-sm">
                  {item.username.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-900 dark:text-white text-sm truncate flex items-center gap-1.5">
                <span>{item.customerName || `@${item.username}`}</span>
                {item.source === 'paid_ad' && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300">
                    Paid Ad
                  </span>
                )}
              </div>
              <div className="text-slate-500 dark:text-slate-400 text-xs truncate">
                @{item.username}
              </div>
            </div>
          </div>

          {/* Contact Fields */}
          <div className="space-y-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-800/80">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400" />
                <span>Instagram ID:</span>
              </span>
              <button
                type="button"
                onClick={() => copyToClipboard(item.customerInstagramId, 'igsid')}
                className="font-mono text-[11px] text-slate-900 dark:text-slate-200 hover:text-blue-600 flex items-center gap-1 cursor-pointer"
                title="Copy IGSID"
              >
                <span>{item.customerInstagramId}</span>
                {copiedKey === 'igsid' ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Copy className="w-3 h-3 text-slate-400" />
                )}
              </button>
            </div>

            {item.contactId?.email && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>Email:</span>
                </span>
                <span className="font-medium text-slate-900 dark:text-slate-200 truncate max-w-[150px]">
                  {item.contactId.email}
                </span>
              </div>
            )}

            {item.contactId?.phone && (
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>Phone:</span>
                </span>
                <span className="font-medium text-slate-900 dark:text-slate-200">
                  {item.contactId.phone}
                </span>
              </div>
            )}

            {item.contactId?.tags && item.contactId.tags.length > 0 && (
              <div className="pt-1.5 flex flex-wrap gap-1 items-center">
                <Tag className="w-3 h-3 text-slate-400 mr-0.5" />
                {item.contactId.tags.map((t, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-200/70 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Lead Management & Assignment */}
        <div className="space-y-3 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center justify-between">
            <span>Lead Status & Team Member</span>
            {(isUpdatingStatus || isAssigning) && (
              <span className="text-[10px] text-blue-600 dark:text-blue-400 animate-pulse">
                Saving...
              </span>
            )}
          </div>

          {/* Lead Status Select */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Lead Stage
            </label>
            <div className="relative">
              <select
                value={item.leadStatus}
                onChange={handleStatusChange}
                disabled={isUpdatingStatus}
                className="w-full appearance-none px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer disabled:opacity-50"
              >
                {leadStatusOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>

          {/* Team Assignment Select */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Assigned Team Member
              </label>
              {!canAssign && (
                <span className="text-[10px] text-slate-400">Managed by Admin</span>
              )}
            </div>
            {canAssign ? (
              <div className="relative">
                <select
                  value={item.assignedTo?._id || item.assignedTo?.id || item.assignedTo || 'unassigned'}
                  onChange={handleAssignChange}
                  disabled={isAssigning || isLoadingMembers}
                  className="w-full appearance-none px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer disabled:opacity-50"
                >
                  <option value="unassigned">Unassigned</option>
                  {members.map((m: any) => {
                    const mId = m.userId?._id || m.userId || m._id || m.id || m.user?._id;
                    const mName = m.name || (m.user ? `${m.user.firstName || ''} ${m.user.lastName || ''}`.trim() : '') || 'Member';
                    const mEmail = m.email || m.user?.email || '';
                    if (!mId) return null;
                    return (
                      <option key={mId} value={mId}>
                        {mName} {mEmail ? `(${mEmail})` : ''}
                      </option>
                    );
                  })}
                </select>
                <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            ) : (
              <div className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200">
                {item.assignedTo?.name || item.assignedTo?.firstName
                  ? `👤 ${item.assignedTo.name || `${item.assignedTo.firstName} ${item.assignedTo.lastName || ''}`}`
                  : '⚪ Unassigned'}
              </div>
            )}
          </div>
        </div>

        {/* Ad Attribution Information */}
        <div className="space-y-3 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5 text-blue-500" />
              <span>Meta Ad Attribution</span>
            </div>

            {/* Attribution Status Badge */}
            {item.attributionStatus === 'verified_direct_referral' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <ShieldCheck className="w-3 h-3" />
                Verified Ad DM
              </span>
            ) : item.attributionStatus === 'verified_media_mapping' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                Verified Ad Media
              </span>
            ) : item.attributionStatus === 'ambiguous' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                <AlertTriangle className="w-3 h-3" />
                Ambiguous
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                <HelpCircle className="w-3 h-3" />
                Organic / Unverified
              </span>
            )}
          </div>

          {/* Ad Creative Preview */}
          {item.creativeThumbnailUrl && (
            <div className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 max-h-36 bg-slate-100 dark:bg-slate-800">
              <img
                src={item.creativeThumbnailUrl}
                alt={item.adName || 'Ad Creative'}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                <span className="text-[10px] text-white font-medium truncate">
                  Creative ID: {item.creativeId}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400">
            {/* Campaign Name */}
            <div>
              <span className="text-slate-400 block text-[10px]">Campaign:</span>
              <span className="font-medium text-slate-900 dark:text-white truncate block">
                {item.campaignName || (item.campaignId ? `ID: ${item.campaignId}` : '—')}
              </span>
            </div>

            {/* Ad Set Name */}
            {item.adSetName && (
              <div>
                <span className="text-slate-400 block text-[10px]">Ad Set:</span>
                <span className="font-medium text-slate-900 dark:text-white truncate block">
                  {item.adSetName}
                </span>
              </div>
            )}

            {/* Ad Name & ID */}
            <div>
              <span className="text-slate-400 block text-[10px]">Ad Name:</span>
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-900 dark:text-white truncate">
                  {item.adName || 'Meta Ad'}
                </span>
                {item.adId && (
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.adId!, 'adid')}
                    className="text-[10px] text-slate-400 hover:text-blue-600 flex items-center gap-1 cursor-pointer"
                    title="Copy Ad ID"
                  >
                    <span>ID: {item.adId.slice(-6)}</span>
                    {copiedKey === 'adid' ? (
                      <Check className="w-2.5 h-2.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-2.5 h-2.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Destination */}
            {item.adDestination && (
              <div>
                <span className="text-slate-400 block text-[10px]">Destination:</span>
                <span className="font-medium text-slate-900 dark:text-white truncate block">
                  {item.adDestination}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Interaction Timestamps & Meta */}
        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Interaction Timeline</span>
          </div>

          <div className="space-y-1.5 text-slate-600 dark:text-slate-400 pt-1">
            <div className="flex items-center justify-between">
              <span>Received At:</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {formatDate(item.createdAt)}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span>Response Time:</span>
              <span
                className={`font-semibold ${
                  item.firstResponseAt
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {getResponseTime()}
              </span>
            </div>

            {item.publicReplySentAt && (
              <div className="flex items-center justify-between">
                <span>Public Reply:</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {formatDate(item.publicReplySentAt)}
                </span>
              </div>
            )}

            {item.privateReplySentAt && (
              <div className="flex items-center justify-between">
                <span>Private Reply:</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {formatDate(item.privateReplySentAt)}
                </span>
              </div>
            )}

            {item.mediaPermalink && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <a
                  href={item.mediaPermalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>View Original Post on Instagram</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

