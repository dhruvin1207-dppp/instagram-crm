import React, { useState, useRef, useEffect } from 'react';
import {
  Volume2,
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
  Pause,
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

interface InstagramAudioConfigProps {
  block: ContentBlock;
  index: number;
  totalBlocks: number;
  onUpdateBlock: (updatedBlock: ContentBlock) => void;
  onRemoveBlock: () => void;
  onDuplicateBlock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export const InstagramAudioConfig: React.FC<InstagramAudioConfigProps> = ({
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

  // Audio player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(block.duration || 0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const formatFileSize = (bytes?: number | string): string => {
    if (!bytes) return '';
    const num = typeof bytes === 'string' ? parseFloat(bytes) : bytes;
    if (isNaN(num) || num <= 0) return '';
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatTime = (secs: number): string => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const mins = Math.floor(secs / 60);
    const remaining = Math.floor(secs % 60);
    return `${mins}:${remaining < 10 ? '0' : ''}${remaining}`;
  };

  const handleFileUpload = async (file: File) => {
    setUploadError(null);

    // Validate Audio format
    const validAudioRegex = /\.(mp3|m4a|wav|aac|ogg)$/i;
    const isAudioType = file.type.startsWith('audio/') || validAudioRegex.test(file.name);
    if (!isAudioType) {
      setUploadError(
        'Invalid audio format. Supported: m4a, x-m4a, wav, x-wav, aac, mp3, ogg.'
      );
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

          // Attempt to extract duration using temp audio element
          let detectedDuration = 0;
          try {
            const tempAudio = new Audio();
            tempAudio.src = base64Data;
            await new Promise<void>((resolve) => {
              tempAudio.onloadedmetadata = () => {
                detectedDuration = Math.round(tempAudio.duration || 0);
                resolve();
              };
              tempAudio.onerror = () => resolve();
              setTimeout(resolve, 1500);
            });
          } catch {
            // ignore duration detection errors
          }

          setUploadProgress(70);
          const res = await api.post('/automations/upload-media', {
            file: base64Data,
            media: base64Data,
            mediaType: 'audio',
            filename: file.name,
            duration: detectedDuration,
          });

          setUploadProgress(95);
          const data = res.data?.data;
          if (data && (data.fileUrl || data.url)) {
            onUpdateBlock({
              ...block,
              mediaUrl: data.fileUrl || data.url,
              fileName: data.fileName || file.name,
              fileSize: formatFileSize(data.fileSize || file.size),
              duration: detectedDuration || data.duration || 0,
              storageKey: data.storageKey,
              config: {
                ...(block.config || {}),
                mediaUrl: data.fileUrl || data.url,
                fileName: data.fileName || file.name,
                fileSize: formatFileSize(data.fileSize || file.size),
                duration: detectedDuration || data.duration || 0,
                storageKey: data.storageKey,
              },
            });
            setDuration(detectedDuration || data.duration || 0);
            setUploadProgress(100);
          }
        } catch (err: any) {
          const msg = extractErrorMessage(err, 'Failed to upload audio. Please try again.');
          setUploadError(msg);
        } finally {
          setIsUploading(false);
          setUploadProgress(0);
        }
      };

      reader.onerror = () => {
        setUploadError('Could not read the selected audio file.');
        setIsUploading(false);
        setUploadProgress(0);
      };

      reader.readAsDataURL(file);
    } catch (e: any) {
      setUploadError(e.message || 'Audio upload error');
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const togglePlayback = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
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

  const hasAudio = Boolean(block.mediaUrl);

  return (
    <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden transition-all group">
      {/* Block Top Bar matching ManyChat */}
      <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Volume2 className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Audio</span>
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
          accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileUpload(e.target.files[0]);
            }
          }}
        />

        {/* Upload Progress */}
        {isUploading && (
          <div className="mb-3 p-3 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/50">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Uploading audio...
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-emerald-100 dark:bg-emerald-900/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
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

        {/* Uploaded Audio View or Drag/Drop Upload Area */}
        {hasAudio ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3 space-y-2.5">
            {/* Hidden audio element */}
            <audio
              ref={audioRef}
              src={normalizeMediaUrl(block.mediaUrl)}
              onTimeUpdate={() => {
                if (audioRef.current) {
                  setCurrentTime(audioRef.current.currentTime);
                }
              }}
              onLoadedMetadata={() => {
                if (audioRef.current) {
                  setDuration(audioRef.current.duration);
                }
              }}
              onEnded={() => {
                setIsPlaying(false);
                setCurrentTime(0);
              }}
            />

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={togglePlayback}
                  className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-xs transition-colors cursor-pointer"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {block.fileName || 'audio-snippet.mp3'}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {formatTime(currentTime)} / {formatTime(duration)} · {block.fileSize || 'Audio'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="Replace Audio"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (audioRef.current) {
                      audioRef.current.pause();
                    }
                    setIsPlaying(false);
                    onUpdateBlock({
                      ...block,
                      mediaUrl: '',
                      fileName: '',
                      fileSize: '',
                      duration: 0,
                      storageKey: '',
                    });
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="Clear Audio"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrubber Progress Bar */}
            <div className="w-full">
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={currentTime}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) {
                    audioRef.current.currentTime = val;
                  }
                }}
                className="w-full h-1 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
              />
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
                ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                : 'border-slate-300 dark:border-slate-700 hover:border-emerald-400 bg-slate-50/40 dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 shadow-2xs border border-slate-200/60 dark:border-slate-700 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2">
              <Volume2 className="w-4 h-4 stroke-[2]" />
            </div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Upload or drag audio
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
              m4a, x-m4a, wav, x-wav, aac · 25 MB max
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

