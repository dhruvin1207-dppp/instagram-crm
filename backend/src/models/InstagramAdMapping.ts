import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IInstagramAdMapping extends Document {
  workspaceId: mongoose.Types.ObjectId;
  instagramAccountId: mongoose.Types.ObjectId;
  adAccountId: string;
  campaignId: string;
  campaignName: string;
  adSetId: string;
  adSetName: string;
  adId: string;
  adName: string;
  creativeId?: string;
  creativeName?: string;
  effectiveInstagramMediaId?: string;
  effectiveObjectStoryId?: string;
  instagramActorId?: string;
  thumbnailUrl?: string;
  adStatus?: string;
  lastSyncedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InstagramAdMappingSchema = new Schema<IInstagramAdMapping>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    instagramAccountId: {
      type: Schema.Types.ObjectId,
      ref: 'InstagramAccount',
      required: true,
      index: true,
    },
    adAccountId: { type: String, required: true, trim: true, index: true },
    campaignId: { type: String, required: true, trim: true, index: true },
    campaignName: { type: String, required: true, trim: true },
    adSetId: { type: String, required: true, trim: true, index: true },
    adSetName: { type: String, required: true, trim: true },
    adId: { type: String, required: true, trim: true, index: true },
    adName: { type: String, required: true, trim: true },
    creativeId: { type: String, trim: true, index: true },
    creativeName: { type: String, trim: true },
    effectiveInstagramMediaId: { type: String, trim: true, index: true },
    effectiveObjectStoryId: { type: String, trim: true, index: true },
    instagramActorId: { type: String, trim: true },
    thumbnailUrl: { type: String },
    adStatus: { type: String, default: 'ACTIVE' },
    lastSyncedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for rapid media-to-ad lookups
InstagramAdMappingSchema.index(
  { workspaceId: 1, effectiveInstagramMediaId: 1 },
  { sparse: true }
);
InstagramAdMappingSchema.index(
  { workspaceId: 1, effectiveObjectStoryId: 1 },
  { sparse: true }
);
InstagramAdMappingSchema.index({ workspaceId: 1, adId: 1 });

export const InstagramAdMapping: Model<IInstagramAdMapping> =
  mongoose.models.InstagramAdMapping ||
  mongoose.model<IInstagramAdMapping>('InstagramAdMapping', InstagramAdMappingSchema);

