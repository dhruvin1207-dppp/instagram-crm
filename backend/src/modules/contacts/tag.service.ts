import mongoose from 'mongoose';
import { Tag, ITag } from '../../models/Tag.js';
import { Contact } from '../../models/Contact.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';

const DEFAULT_WORKSPACE_TAGS = [
  { name: 'contactedbywhatsapp', color: '#10B981' },
  { name: 'Group', color: '#3B82F6' },
  { name: 'Talk to them in Future', color: '#8B5CF6' },
  { name: 'Hot Lead', color: '#EF4444' },
];

export class TagService {
  /**
   * Fetch all tags for a workspace. Seeds defaults if none exist and pulls any
   * existing tags already stored on contacts for complete backwards compatibility.
   */
  async getTags(workspaceId: string, instagramAccountId?: string): Promise<ITag[]> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    let tags = await Tag.find({ workspaceId: wsId }).sort({ name: 1 });

    // If no tags defined in Tag collection, check if contacts have tags or seed defaults
    if (tags.length === 0) {
      try {
        // Collect distinct tags from contacts in this workspace
        const existingContactTags: string[] = await Contact.find({ workspaceId: wsId }).distinct('tags');
        const tagsToInsert = [...DEFAULT_WORKSPACE_TAGS];

        for (const ct of existingContactTags) {
          if (ct && !tagsToInsert.some((t) => t.name.toLowerCase() === ct.toLowerCase())) {
            tagsToInsert.push({ name: ct, color: '#3B82F6' });
          }
        }

        const tagDocs = tagsToInsert.map((t) => ({
          workspaceId: wsId,
          userId: wsId, // fallback system/workspace user
          name: t.name,
          color: t.color || '#3B82F6',
        }));

        await Tag.insertMany(tagDocs, { ordered: false });
      } catch {
        // Ignore duplicate key errors if inserted concurrently
      }

      tags = await Tag.find({ workspaceId: wsId }).sort({ name: 1 });
    }

    return tags;
  }

  /**
   * Create a new tag for the workspace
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

    // Check case-insensitive duplicate in the same workspace
    const existing = await Tag.findOne({
      workspaceId: wsId,
      name: { $regex: new RegExp(`^${trimmedName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}$`, 'i') },
    });

    if (existing) {
      return existing;
    }

    const newTag = await Tag.create({
      workspaceId: wsId,
      userId: uId,
      instagramAccountId: data.instagramAccountId && mongoose.Types.ObjectId.isValid(data.instagramAccountId)
        ? new mongoose.Types.ObjectId(data.instagramAccountId)
        : undefined,
      name: trimmedName,
      color: data.color || '#3B82F6',
    });

    return newTag;
  }

  /**
   * Delete a tag by ID
   */
  async deleteTag(workspaceId: string, tagId: string): Promise<boolean> {
    const wsId = new mongoose.Types.ObjectId(workspaceId);
    const tag = await Tag.findOne({ _id: tagId, workspaceId: wsId });
    if (!tag) {
      throw new NotFoundError('Tag not found.');
    }
    await tag.deleteOne();
    return true;
  }
}

export const tagService = new TagService();

