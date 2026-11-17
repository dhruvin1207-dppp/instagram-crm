import React, { useState, useRef } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  X,
  Copy,
  ChevronUp,
  ChevronDown,
  Loader2,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import { ContentBlock } from '../types';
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

interface InstagramPdfConfigProps {
  block: ContentBlock;
  index: number;
  totalBlocks: number;
  onUpdateBlock: (updatedBlock: ContentBlock) => void;
  onRemoveBlock: () => void;
  onDuplicateBlock: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export const InstagramPdfConfig: React.FC<InstagramPdfConfigProps> = ({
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

    // Validate PDF
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setUploadError('Invalid file type. Please upload a PDF document (.pdf).');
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
    setUploadProgress(15);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          setUploadProgress(45);
          const base64Data = reader.result as string;

          const res = await api.post('/automations/upload-media', {
            file: base64Data,
            media: base64Data,
            mediaType: 'pdf',
            filename: file.name,
          });

          setUploadProgress(85);
          const data = res.data?.data;
          if (data && (data.fileUrl || data.url)) {
            onUpdateBlock({
              ...block,
              mediaUrl: data.fileUrl || data.url,
              fileName: data.fileName || file.name,
              fileSize: formatFileSize(data.fileSize || file.size),
              storageKey: data.storageKey,
              config: {
                ...(block.config || {}),
                mediaUrl: data.fileUrl || data.url,
                fileName: data.fileName || file.name,
                fileSize: formatFileSize(data.fileSize || file.size),
                storageKey: data.storageKey,
              },
            });
            setUploadProgress(100);
          }
        } catch (err: any) {
          const msg = extractErrorMessage(err, 'Failed to upload PDF file. Please try again.');
          setUploadError(msg);
        } finally {
          setIsUploading(false);
          setUploadProgress(0);
        }
      };

      reader.onerror = () => {
        setUploadError('Could not read the selected PDF file.');
        setIsUploading(false);
        setUploadProgress(0);
      };

      reader.readAsDataURL(file);
    } catch (e: any) {
      setUploadError(e.message || 'Upload error');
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

  const hasPdf = Boolean(block.mediaUrl || block.fileName);

  return (
    <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden transition-all group">
      {/* Block Top Bar matching ManyChat */}
      <div className="px-3.5 py-2 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-md bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">PDF</span>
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
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              handleFileUpload(e.target.files[0]);
            }
          }}
        />

        {/* Upload Progress Bar */}
        {isUploading && (
          <div className="mb-3 p-3 bg-blue-50/50 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/50">
            <div className="flex items-center justify-between text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1.5">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Uploading PDF...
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

        {/* Uploaded View or Drag/Drop Upload Area */}
        {hasPdf ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {block.fileName || 'document.pdf'}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {block.fileSize || 'PDF Document'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {block.mediaUrl && (
                <a
                  href={block.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                  title="View PDF"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                title="Replace PDF"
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
                    storageKey: '',
                  });
                }}
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                title="Clear PDF"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* Empty upload dropzone matching ManyChat Screenshot 1 */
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
              <Upload className="w-4 h-4 stroke-[2]" />
            </div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              Upload or drag PDF
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
              25 MB max
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

