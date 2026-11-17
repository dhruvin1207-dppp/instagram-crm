import React, { useState, useRef } from 'react';
import {
  Video as VideoIcon,
  Upload,
  Trash2,
  X,
  Copy,
  ChevronUp,
  ChevronDown,
  Loader2,
  RefreshCw,
  AlertCircle,
  Play,
  Film,
} from 'lucide-react';
import { ContentBlock } from '../types';
import { normalizeMediaUrl } from '../../../lib/utils';
import { api } from '../../../lib/api';

const extractErrorMessage = (err: any, fallback: string): string => {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err.response?.data?.message === 'string') return err.response.data.message;
  if (typeof err.response?.data?.error === 'string') return err.response.data.error;
  if (typeof err.response?.data?.error?.message === 'string') return err.response.data.error.message;
  if (typeof err.message === 'string') return err.message;
  return fallback;
};

interface InstagramVideoConfigProps {
  block: ContentBlock;
  index: number;
  totalBlocks: number;
  onUpdateBlock: (updatedBlock: ContentBlock) => void;
  onRemoveBlock: () => void;
  onDuplicateBlock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export const InstagramVideoConfig: React.FC<InstagramVideoConfigProps> = ({
  block,
  index,
  totalBlocks,
  onUpdateBlock,
  onRemoveBlock,
  onDuplicateBlock,
  onMoveUp,
  onMoveDown,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const formatFileSize = (bytes?: number | string): string => {
    if (!bytes) return '';
    const num = typeof bytes === 'string' ? parseFloat(bytes) : bytes;
    if (isNaN(num) || num <= 0) return '';
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleFileUpload = async (file: File) => {
    setUploadError(null);

    // Validate Video format
    const validVideoRegex = /\.(mp4|mov|quicktime|webm|m4v)$/i;
    const isVideoType = file.type.startsWith('video/') || validVideoRegex.test(file.name);
    if (!isVideoType) {
      setUploadError('Invalid video format. Supported: MP4, MOV, WEBM (up to 25 MB).');
      return;
    }

    // Validate size (max 25MB)
    const MAX_SIZE = 25 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      setUploadError(
        `File too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum allowed size is 25 MB.`
      );
      return;
    }

    setIsUploading(true);
    setUploadProgress(20);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          setUploadProgress(50);
          const base64Data = reader.result as string;

          // Attempt to capture video thumbnail and duration
          let capturedThumbnail = '';
          let capturedDuration = 0;

          try {
            const tempVideo = document.createElement('video');
            tempVideo.preload = 'metadata';
            tempVideo.src = base64Data;
            tempVideo.muted = true;

            await new Promise<void>((resolve) => {
              tempVideo.onloadedmetadata = () => {
                capturedDuration = Math.round(tempVideo.duration || 0);
                tempVideo.currentTime = 1; // Seek 1s to capture a good frame
              };
              tempVideo.onseeked = () => {
                try {
                  const canvas = document.createElement('canvas');
                  canvas.width = Math.min(tempVideo.videoWidth || 320, 480);
                  canvas.height = Math.min(tempVideo.videoHeight || 240, 360);
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.drawImage(tempVideo, 0, 0, canvas.width, canvas.height);
                    capturedThumbnail = canvas.toDataURL('image/jpeg', 0.7);
                  }
                } catch {
                  // ignore
                }
                resolve();
              };
              tempVideo.onerror = () => resolve();
              setTimeout(resolve, 2000);
            });
          } catch {
            // ignore
          }

          setUploadProgress(70);
          const res = await api.post('/automations/upload-media', {
            file: base64Data,
            media: base64Data,
            mediaType: 'video',
            filename: file.name,
            duration: capturedDuration,
            thumbnail: capturedThumbnail,
          });

          setUploadProgress(95);
          const data = res.data?.data;
          if (data && (data.fileUrl || data.url)) {
            onUpdateBlock({
              ...block,
              mediaUrl: data.fileUrl || data.url,
              fileName: data.fileName || file.name,
              fileSize: formatFileSize(data.fileSize || file.size),
              duration: capturedDuration || data.duration || 0,
              thumbnailUrl: data.thumbnailUrl || capturedThumbnail,
              storageKey: data.storageKey,
              config: {
                ...(block.config || {}),
                mediaUrl: data.fileUrl || data.url,
                fileName: data.fileName || file.name,
                fileSize: formatFileSize(data.fileSize || file.size),
                duration: capturedDuration || data.duration || 0,
                thumbnailUrl: data.thumbnailUrl || capturedThumbnail,
                storageKey: data.storageKey,
              },
            });
            setUploadProgress(100);
          }
        } catch (err: any) {
          const msg = extractErrorMessage(err, 'Failed to upload video. Please try again.');
          setUploadError(msg);
        } finally {
          setIsUploading(false);
          setUploadProgress(0);
        }
      };

      reader.onerror = () => {
        setUploadError('Could not read the selected video file.');
        setIsUploading(false);
        setUploadProgress(0);
      };

      reader.readAsDataURL(file);
    } catch (e: any) {
      setUploadError(e.message || 'Video upload error');
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const hasVideo = Boolean(block.mediaUrl);

  return (
    <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden transition-all group">
      {/* Block Top Bar matching ManyChat */}
      <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-blue-600 dark:text-blue-400">
            <VideoIcon className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Video</span>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1">
          {index > 0 && (
            <button
              type="button"
              onClick={onMoveUp}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
              title="Move Up"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
          {index < totalBlocks - 1 && (
            <button
              type="button"
              onClick={onMoveDown}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
              title="Move Down"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onDuplicateBlock}
            className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
            title="Duplicate Block"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemoveBlock}
            className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors"
            title="Delete Block"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,.mp4,.mov,.webm"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileUpload(e.target.files[0]);
            }
          }}
        />

        {/* Upload Progress */}
        {isUploading && (
          <div className="mb-3 p-3 bg-blue-50/50 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/50">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Uploading video...
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-blue-100 dark:bg-blue-900/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error message */}
        {uploadError && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1">{uploadError}</div>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-rose-400 hover:text-rose-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Uploaded Video View or Drag/Drop Upload Area */}
        {hasVideo ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 overflow-hidden">
            {/* Embedded Video Player */}
            <div className="w-full h-36 bg-black relative flex items-center justify-center">
              <video
                ref={videoRef}
                src={normalizeMediaUrl(block.mediaUrl)}
                poster={normalizeMediaUrl(block.thumbnailUrl)}
                controls
                className="w-full h-full object-contain"
              />
            </div>

            <div className="p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Film className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {block.fileName || 'video-clip.mp4'}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {block.fileSize || 'Video'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="Replace Video"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateBlock({
                      ...block,
                      mediaUrl: '',
                      fileName: '',
                      fileSize: '',
                      thumbnailUrl: '',
                      duration: 0,
                      storageKey: '',
                    });
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="Clear Video"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Empty upload dropzone matching ManyChat Screenshot 3 */
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full py-7 px-4 rounded-xl border border-dashed transition-all cursor-pointer flex flex-col items-center justify-center text-center ${
              isDragging
                ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 bg-slate-50/40 dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 shadow-2xs border border-slate-200/60 dark:border-slate-700 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-2">
              <VideoIcon className="w-4 h-4 stroke-[2]" />
            </div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Upload or drag video
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
              most formats supported · 25 MB max
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

