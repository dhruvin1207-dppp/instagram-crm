import mongoose from 'mongoose';
import { Tag, ITag } from '../../models/Tag.js';
import { Contact } from '../../models/Contact.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

export class TagService {
  /**
   * Fetch tags created in a specific user account for the workspace.
   * Scoped to the authenticated user and/or workspace and optionally filtered by instagramAccountId.
   * Absolutely NO random or dummy tags are seeded or returned.
   */
  async getTags(workspaceId: string, userId?: string, instagramAccountId?: string): Promise<any[]> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const uId = userId && mongoose.Types.ObjectId.isValid(userId)
      ? new mongoose.Types.ObjectId(userId)
      : undefined;

    // Filter strictly by workspace and user account
    const query: any = { workspaceId: wsId };
    if (uId) {
      query.userId = uId;
    }

    if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
      const igId = new mongoose.Types.ObjectId(instagramAccountId);
      query.$or = [
        { instagramAccountId: igId },
        { instagramAccountId: null },
        { instagramAccountId: { $exists: false } },
      ];
    }

    let tags = await Tag.find(query).sort({ name: 1 });

    // Backwards compatibility: If contacts in this workspace have tags that aren't in Tag collection yet,
    // sync only those genuine contact tags for this user account (no dummy/seed tags).
    try {
      const contactTags: string[] = await Contact.find({ workspaceId: wsId }).distinct('tags');
      const missingTags = contactTags.filter(
        (ct) => ct && !tags.some((t) => t.name.toLowerCase() === ct.toLowerCase().trim())
      );

      if (missingTags.length > 0 && uId) {
        const toInsert = missingTags.map((name) => ({
          workspaceId: wsId,
          userId: uId,
          name: name.trim(),
          color: '#3B82F6',
        }));
        await Tag.insertMany(toInsert, { ordered: false }).catch(() => {});
        tags = await Tag.find(query).sort({ name: 1 });
      }
    } catch {
      // Non-blocking sync
    }

    // Compute real-time contact counts for each tag in this workspace/account
    try {
      const matchStage: any = { workspaceId: wsId };
      if (instagramAccountId && mongoose.Types.ObjectId.isValid(instagramAccountId)) {
        matchStage.instagramAccountId = new mongoose.Types.ObjectId(instagramAccountId);
      }

      const tagCounts = await Contact.aggregate([
        { $match: matchStage },
        { $unwind: '$tags' },
        { $group: { _id: { $toLower: '$tags' }, count: { $sum: 1 } } },
      ]);

      const countMap: Record<string, number> = {};
      for (const tc of tagCounts) {
        if (tc._id) {
          countMap[tc._id] = tc.count;
        }
      }

      return tags.map((t) => {
        const plain = t.toObject ? t.toObject() : t;
        const count = countMap[t.name.toLowerCase()] || 0;
        return {
          ...plain,
          contactsCount: count,
          contactCount: count,
        };
      });
    } catch {
      return tags;
    }
  }

  /**
   * Create a new tag for the specific user account in the workspace
   */
  async createTag(
    workspaceId: string,
    userId: string,
    data: { name: string; color?: string; instagramAccountId?: string }
  ): Promise<ITag> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const uId = new mongoose.Types.ObjectId(userId);
    const trimmedName = (data.name || '').trim();

    if (!trimmedName) {
      throw new BadRequestError('Tag name is required.');
    }

    // Check case-insensitive duplicate in the same workspace and user account
    const existing = await Tag.findOne({
      workspaceId: wsId,
      userId: uId,
      name: { $regex: new RegExp(`^${trimmedName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
    });

    if (existing) {
      return existing;
    }

    const newTag = await Tag.create({
      workspaceId: wsId,
      userId: uId,
      instagramAccountId:
        data.instagramAccountId && mongoose.Types.ObjectId.isValid(data.instagramAccountId)
          ? new mongoose.Types.ObjectId(data.instagramAccountId)
          : undefined,
      name: trimmedName,
      color: data.color || '#3B82F6',
    });

    return newTag;
  }

  /**
   * Delete a tag by ID for this user/workspace
   */
  async deleteTag(workspaceId: string, tagId: string, userId?: string): Promise<boolean> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const filter: any = { _id: tagId, workspaceId: wsId };
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      filter.userId = new mongoose.Types.ObjectId(userId);
    }
    const tag = await Tag.findOne(filter);
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    await tag.deleteOne();
    return true;
  }
}

export const tagService = new TagService();
