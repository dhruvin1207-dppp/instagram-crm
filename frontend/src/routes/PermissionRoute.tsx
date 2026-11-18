import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { hasPermission, getFirstPermittedPath } from '../lib/permissions';

interface PermissionRouteProps {
  permission: string;
  children: React.ReactNode;
}

export const PermissionRoute: React.FC<PermissionRouteProps> = ({ permission, children }) => {
  const { currentWorkspace } = useAuthStore();

  const isAllowed = hasPermission(currentWorkspace, permission);

  if (!isAllowed) {
    const fallbackPath = getFirstPermittedPath(currentWorkspace);
    return <Navigate to={fallbackPath} replace />;
  }

  return <>{children}</>;
};
