import React from 'react';
import { Badge } from '../../components/ui/Badge';

export interface AutomationStatusBadgeProps {
  status: 'active' | 'draft' | 'paused';
}

export const AutomationStatusBadge: React.FC<AutomationStatusBadgeProps> = ({ status }) => {
  const config = {
    active: { label: 'Active', variant: 'success' as const },
    paused: { label: 'Paused', variant: 'warning' as const },
    draft: { label: 'Draft', variant: 'neutral' as const },
  };

  const item = config[status] || config.draft;

  return (
    <Badge variant={item.variant} size="sm" dot>
      {item.label}
    </Badge>
  );
};

