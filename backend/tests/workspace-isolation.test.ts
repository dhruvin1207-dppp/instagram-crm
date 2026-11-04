import { describe, it, expect, vi } from 'vitest';
import { requireRole } from '../src/middleware/rbac.js';
import { ForbiddenError } from '../src/utils/errors.js';

describe('Multi-Tenant SaaS Workspace Isolation & RBAC', () => {
  it('should allow owner or admin to pass rbac check for admin actions', () => {
    const middleware = requireRole('admin');
    const next = vi.fn();

    const mockReqAdmin: any = {
      membership: { role: 'admin' },
    };
    const mockReqOwner: any = {
      membership: { role: 'owner' },
    };

    middleware(mockReqAdmin, {} as any, next);
    expect(next).toHaveBeenCalledWith();

    next.mockClear();
    middleware(mockReqOwner, {} as any, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('should block viewer or member from executing admin-only operations', () => {
    const middleware = requireRole('admin');
    const next = vi.fn();

    const mockReqViewer: any = {
      membership: { role: 'viewer' },
    };

    middleware(mockReqViewer, {} as any, next);
    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));

    next.mockClear();
    const mockReqMember: any = {
      membership: { role: 'member' },
    };
    middleware(mockReqMember, {} as any, next);
    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });

  it('should reject request when no workspace membership is attached', () => {
    const middleware = requireRole('member');
    const next = vi.fn();

    const mockReqNoMembership: any = {};
    middleware(mockReqNoMembership, {} as any, next);
    expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
  });
});
