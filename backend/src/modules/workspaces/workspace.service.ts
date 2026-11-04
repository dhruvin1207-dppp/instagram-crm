import mongoose from 'mongoose';
import { Workspace } from '../../models/Workspace.js';
import { WorkspaceMember, WorkspaceRole } from '../../models/WorkspaceMember.js';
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
        return {
          id: ws._id,
          name: ws.name,
          slug: ws.slug,
          role: m.role,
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
      return {
        id: m._id,
        userId: u?._id,
        name: u?.name || 'Invited User',
        email: u?.email || '',
        avatarUrl: u?.avatarUrl,
        role: m.role,
        status: m.status,
        joinedAt: m.createdAt,
      };
    });
  }

  async inviteMember(workspaceId: string, inviterId: string, email: string, role: WorkspaceRole) {
    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      // In a real app we'd send an invite email; for now we can create an invited placeholder or check existing
      throw new BadRequestError('User with this email is not registered yet. Please have them register first.');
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
      await existingMembership.save();
      return existingMembership;
    }

    const member = await WorkspaceMember.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      userId: user._id,
      invitedBy: new mongoose.Types.ObjectId(inviterId),
      role,
      status: 'active',
    });

    return member;
  }

  async updateMemberRole(workspaceId: string, memberId: string, newRole: WorkspaceRole) {
    const member = await WorkspaceMember.findOne({
      _id: memberId,
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    });

    if (!member) throw new NotFoundError('Member not found');
    if (member.role === 'owner') {
      throw new ForbiddenError('Cannot change the role of the workspace owner');
    }

    member.role = newRole;
    await member.save();
    return member;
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

