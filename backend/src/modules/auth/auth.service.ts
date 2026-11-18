import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { User, IUser } from '../../models/User.js';
import { Workspace } from '../../models/Workspace.js';
import { WorkspaceMember, getDefaultPermissions } from '../../models/WorkspaceMember.js';
import { generateAccessToken, generateRefreshToken } from '../../middleware/auth.js';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

export class AuthService {
  async register(data: { name: string; email: string; password: string; workspaceName?: string }) {
    const existingUser = await User.findOne({ email: data.email });
    if (existingUser) {
      throw new ConflictError('A user with this email address already exists.');
    }

    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const user = new User({
      name: data.name,
      email: data.email,
      passwordHash,
    });
    await user.save();

    // Create user's initial default workspace
    const wsName = data.workspaceName || `${data.name}'s Workspace`;
    const slug = `${data.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString().slice(-4)}`;

    const workspace = await Workspace.create({
      name: wsName,
      slug,
      ownerId: user._id,
    });

    // Add user as owner in WorkspaceMember
    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: user._id,
      role: 'owner',
      status: 'active',
    });

    user.defaultWorkspaceId = workspace._id;
    await user.save();

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        defaultWorkspaceId: workspace._id,
      },
      workspace: {
        id: workspace._id,
        name: workspace.name,
        slug: workspace.slug,
        role: 'owner',
      },
      accessToken,
      refreshToken,
    };
  }

  async login(email: string, password: string) {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const isValid = await user.comparePassword(password);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    user.lastLoginAt = new Date();
    await user.save();

    // Resolve workspaces
    const memberships = await WorkspaceMember.find({ userId: user._id, status: 'active' }).populate('workspaceId');
    const workspaces = memberships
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
        };
      });

    let currentWorkspace = workspaces[0];
    if (user.defaultWorkspaceId) {
      const match = workspaces.find((w) => w.id.toString() === user.defaultWorkspaceId?.toString());
      if (match) currentWorkspace = match;
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        defaultWorkspaceId: currentWorkspace?.id,
      },
      workspaces,
      currentWorkspace,
      accessToken,
      refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedError('Refresh token required');
    }

    try {
      const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as any;
      const user = await User.findById(decoded.userId);
      if (!user) {
        throw new UnauthorizedError('User not found');
      }

      const newAccessToken = generateAccessToken(user);
      const newRefreshToken = generateRefreshToken(user);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          avatarUrl: user.avatarUrl,
        },
      };
    } catch (err) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
  }

  async forgotPassword(email: string) {
    const user = await User.findOne({ email });
    if (!user) {
      // Don't disclose whether email exists for security
      return { message: 'If an account exists with this email, instructions have been sent.' };
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save();

    // In production this sends an email; in dev/test we return the token
    return {
      message: 'Password reset token generated successfully',
      devResetToken: process.env.NODE_ENV !== 'production' ? resetToken : undefined,
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      throw new BadRequestError('Password reset token is invalid or has expired.');
    }

    const salt = await bcrypt.genSalt(12);
    user.passwordHash = await bcrypt.hash(newPassword, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return { message: 'Password has been successfully updated.' };
  }

  async getMe(userId: string) {
    const user = await User.findById(userId).select('-passwordHash');
    if (!user) {
      throw new NotFoundError('User not found');
    }

    const memberships = await WorkspaceMember.find({ userId: user._id, status: 'active' }).populate('workspaceId');
    const workspaces = memberships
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
        };
      });

    return {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        defaultWorkspaceId: user.defaultWorkspaceId,
      },
      workspaces,
    };
  }
}

export const authService = new AuthService();

