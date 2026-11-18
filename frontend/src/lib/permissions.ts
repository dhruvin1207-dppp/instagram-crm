import { Workspace, WorkspaceRole, ALL_MODULE_PERMISSIONS } from '../types';

export function getDefaultPermissionsForRole(role: WorkspaceRole): string[] {
  switch (role) {
    case 'owner':
    case 'admin':
      return ALL_MODULE_PERMISSIONS.map((p) => p.id);
    case 'member':
      return ['overview', 'inbox', 'contacts', 'engagement', 'automation', 'ads_responses'];
    case 'viewer':
      return ['overview', 'inbox', 'analytics'];
    default:
      return ['inbox'];
  }
}

export function hasPermission(workspace: Workspace | null, permissionId: string): boolean {
  if (!workspace) return false;

  // Workspace owner and admin have full access across all modules
  if (workspace.role === 'owner' || workspace.role === 'admin') {
    return true;
  }

  // If specific permissions are defined on workspace membership, check strictly
  if (Array.isArray(workspace.permissions) && workspace.permissions.length > 0) {
    return workspace.permissions.includes(permissionId);
  }

  // Fallback for existing memberships without stored permissions
  const defaults = getDefaultPermissionsForRole(workspace.role);
  return defaults.includes(permissionId);
}

const MODULE_PATH_MAP: Record<string, string> = {
  overview: '/',
  inbox: '/inbox',
  contacts: '/contacts',
  engagement: '/engagement',
  automation: '/automation',
  ads_responses: '/ads-responses',
  analytics: '/analytics',
  settings: '/settings',
};

export function getFirstPermittedPath(workspace: Workspace | null): string {
  if (!workspace) return '/';
  if (hasPermission(workspace, 'overview')) return '/';

  for (const perm of ALL_MODULE_PERMISSIONS) {
    if (hasPermission(workspace, perm.id)) {
      return MODULE_PATH_MAP[perm.id] || '/';
    }
  }

  return '/inbox';
}
