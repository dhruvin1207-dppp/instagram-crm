import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { Workspace } from '../../models/Workspace.js';
import { WorkspaceMember, WorkspaceRole, getDefaultPermissions, ALL_PERMISSIONS } from '../../models/WorkspaceMember.js';
import { User } from '../../models/User.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export class WorkspaceService {
  async getWorkspacesForUser(userId: string) {
    const memberships = await WorkspaceMember.find({
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).populate('workspaceId');

    return memberships
      .filter((m) => m.workspaceId)
      .map((m) => {
        const ws = m.workspaceId as any;
        const perms =
          m.permissions && m.permissions.length > 0
            ? m.permissions
            : getDefaultPermissions(m.role);
        return {
          id: ws._id,
          name: ws.name,
          slug: ws.slug,
          role: m.role,
          permissions: perms,
          timezone: ws.timezone,
          accountLimit: ws.accountLimit,
          createdAt: ws.createdAt,
        };
      });
  }

  async createWorkspace(userId: string, name: string) {
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString().slice(-4)}`;

    const workspace = await Workspace.create({
      name,
      slug,
      ownerId: new mongoose.Types.ObjectId(userId),
    });

    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: new mongoose.Types.ObjectId(userId),
      role: 'owner',
      permissions: [...ALL_PERMISSIONS],
      status: 'active',
    });

    return workspace;
  }

  async getWorkspaceById(workspaceId: string) {
    const workspace = await Workspace.findById(workspaceId).populate('ownerId', 'name email');
    if (!workspace) throw new NotFoundError('Workspace not found');
    return workspace;
  }

  async updateWorkspace(workspaceId: string, updates: { name?: string; timezone?: string; settings?: any }) {
    const workspace = await Workspace.findByIdAndUpdate(
      workspaceId,
      { $set: updates },
      { new: true }
    );
    if (!workspace) throw new NotFoundError('Workspace not found');
    return workspace;
  }

  async getMembers(workspaceId: string) {
    const members = await WorkspaceMember.find({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).populate('userId', 'name email avatarUrl');

    return members.map((m) => {
      const u = m.userId as any;
      const perms =
        m.permissions && m.permissions.length > 0
          ? m.permissions
          : getDefaultPermissions(m.role);
      return {
        id: m._id,
        userId: u?._id,
        name: u?.name || 'Team Member',
        email: u?.email || '',
        avatarUrl: u?.avatarUrl,
        role: m.role,
        permissions: perms,
        status: m.status,
        joinedAt: m.createdAt,
      };
    });
  }

  async addMember(
    workspaceId: string,
    inviterId: string,
    data: {
      name?: string;
      email: string;
      password?: string;
      role?: WorkspaceRole;
      permissions?: string[];
    }
  ) {
    const email = data.email.toLowerCase().trim();
    const role: WorkspaceRole = data.role || 'member';
    const permissions =
      data.permissions && data.permissions.length > 0
        ? data.permissions
        : getDefaultPermissions(role);

    let user = await User.findOne({ email });

    if (!user) {
      if (!data.password || data.password.trim().length < 6) {
        throw new BadRequestError('Password is required (minimum 6 characters) to create a new team member.');
      }

      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(data.password.trim(), salt);

      user = await User.create({
        name: data.name?.trim() || email.split('@')[0],
        email,
        passwordHash,
        defaultWorkspaceId: new mongoose.Types.ObjectId(workspaceId),
      });
    } else {
      // If user exists and a new password was provided by admin, update it
      if (data.password && data.password.trim().length >= 6) {
        const salt = await bcrypt.genSalt(12);
        user.passwordHash = await bcrypt.hash(data.password.trim(), salt);
      }
      if (data.name && data.name.trim()) {
        user.name = data.name.trim();
      }
      if (!user.defaultWorkspaceId) {
        user.defaultWorkspaceId = new mongoose.Types.ObjectId(workspaceId);
      }
      await user.save();
    }

    const existingMembership = await WorkspaceMember.findOne({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: user._id,
    });

    if (existingMembership) {
      if (existingMembership.status === 'active') {
        throw new ConflictError('User is already a member of this workspace');
      }
      existingMembership.status = 'active';
      existingMembership.role = role;
      existingMembership.permissions = permissions;
      await existingMembership.save();
      return {
        id: existingMembership._id,
        userId: user._id,
        name: user.name,
        email: user.email,
        role: existingMembership.role,
        permissions: existingMembership.permissions,
        status: existingMembership.status,
      };
    }

    const member = await WorkspaceMember.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: user._id,
      invitedBy: new mongoose.Types.ObjectId(inviterId),
      role,
      permissions,
      status: 'active',
    });

    return {
      id: member._id,
      userId: user._id,
      name: user.name,
      email: user.email,
      role: member.role,
      permissions: member.permissions,
      status: member.status,
    };
  }

  // Backward compatibility alias for inviteMember
  async inviteMember(
    workspaceId: string,
    inviterId: string,
    email: string,
    role: WorkspaceRole,
    permissions?: string[]
  ) {
    return this.addMember(workspaceId, inviterId, { email, role, permissions });
  }

  async updateMember(
    workspaceId: string,
    memberId: string,
    updates: {
      role?: WorkspaceRole;
      permissions?: string[];
      password?: string;
      name?: string;
    }
  ) {
    const member = await WorkspaceMember.findOne({
      _id: memberId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    }).populate('userId');

    if (!member) throw new NotFoundError('Member not found');
    if (member.role === 'owner') {
      throw new ForbiddenError('Cannot change the role or permissions of the workspace owner');
    }

    if (updates.role) {
      member.role = updates.role;
    }

    if (updates.permissions) {
      member.permissions = updates.permissions;
    } else if (updates.role && (!member.permissions || member.permissions.length === 0)) {
      member.permissions = getDefaultPermissions(updates.role);
    }

    await member.save();

    // If admin also updated password or name
    if (member.userId && (updates.password || updates.name)) {
      const user = await User.findById(member.userId);
      if (user) {
        if (updates.password && updates.password.trim().length >= 6) {
          const salt = await bcrypt.genSalt(12);
          user.passwordHash = await bcrypt.hash(updates.password.trim(), salt);
        }
        if (updates.name && updates.name.trim()) {
          user.name = updates.name.trim();
        }
        await user.save();
      }
    }

    const u = member.userId as any;
    return {
      id: member._id,
      userId: u?._id,
      name: u?.name,
      email: u?.email,
      role: member.role,
      permissions: member.permissions,
      status: member.status,
    };
  }

  async updateMemberRole(workspaceId: string, memberId: string, newRole: WorkspaceRole) {
    return this.updateMember(workspaceId, memberId, { role: newRole });
  }

  async removeMember(workspaceId: string, memberId: string) {
    const member = await WorkspaceMember.findOne({
      _id: memberId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!member) throw new NotFoundError('Member not found');
    if (member.role === 'owner') {
      throw new ForbiddenError('Cannot remove workspace owner');
    }

    await member.deleteOne();
    return { success: true };
  }
}

export const workspaceService = new WorkspaceService();

