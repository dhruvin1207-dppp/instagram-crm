import React, { useState, useRef } from 'react';
import {
  Image as ImageIcon,
  Upload,
  Link,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Plus,
  Copy,
  Info,
  Check,
  Loader2,
  ExternalLink,
  Crop,
  Smile,
  Code2,
} from 'lucide-react';
import { ContentBlock, ImageCardItem, MessageButton } from '../types';
import { api } from '../../../lib/api';
import { normalizeMediaUrl } from '../../../lib/utils';

const extractErrorMessage = (err: any, fallback: string): string => {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  if (typeof err.response?.data?.message === 'string') return err.response.data.message;
  if (typeof err.response?.data?.error === 'string') return err.response.data.error;
  if (typeof err.response?.data?.error?.message === 'string') return err.response.data.error.message;
  if (typeof err.message === 'string') return err.message;
  return fallback;
};

interface InstagramImageCardConfigProps {
  block: ContentBlock;
  onUpdateBlock: (updatedBlock: ContentBlock) => void;
  onRemoveBlock: () => void;
  onAddButtonToBlock: (blockId: string) => void;
  onRemoveButtonFromBlock: (blockId: string, buttonId: string) => void;
  onEditButton: (buttonId: string) => void;
}

export const InstagramImageCardConfig: React.FC<InstagramImageCardConfigProps> = ({
  block,
  onUpdateBlock,
  onRemoveBlock,
  onAddButtonToBlock,
  onRemoveButtonFromBlock,
  onEditButton,
}) => {
  // Normalize cards from block.cards or block.config.cards
  const initialCards: ImageCardItem[] = React.useMemo(() => {
    if (block.cards && block.cards.length > 0) {
      return block.cards;
    }
    if (block.config?.cards && block.config.cards.length > 0) {
      return block.config.cards;
    }
    return [
      {
        id: `card_${Date.now()}_1`,
        imageUrl: block.mediaUrl || '',
        title: '',
        subtitle: '',
        cardUrl: '',
        buttons: block.buttons || [],
      },
    ];
  }, [block.cards, block.config?.cards, block.mediaUrl, block.buttons]);

  const [cards, setCards] = useState<ImageCardItem[]>(initialCards);
  const [activeCardIndex, setActiveCardIndex] = useState<number>(() => {
    const idx = block.config?.activeCardIndex;
    return typeof idx === 'number' && idx >= 0 && idx < initialCards.length ? idx : 0;
  });

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Paste URL inline mode
  const [isPastingUrl, setIsPastingUrl] = useState(false);
  const [pastedUrlInput, setPastedUrlInput] = useState('');

  // Card URL popup state
  const [isCardUrlPopupOpen, setIsCardUrlPopupOpen] = useState(false);
  const [cardUrlInput, setCardUrlInput] = useState('');

  // Drag over state
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cardUrlPopupRef = useRef<HTMLDivElement>(null);

  // Sync internal state if block.cards changes externally
  React.useEffect(() => {
    if (block.cards && block.cards.length > 0) {
      setCards(block.cards);
      if (activeCardIndex >= block.cards.length) {
        setActiveCardIndex(Math.max(0, block.cards.length - 1));
      }
    }
  }, [block.cards]);

  const currentCard: ImageCardItem = cards[activeCardIndex] || cards[0] || {
    id: `card_${Date.now()}`,
    imageUrl: '',
    title: '',
    subtitle: '',
    cardUrl: '',
    buttons: [],
  };

  const commitCards = (updatedCards: ImageCardItem[], nextActiveIndex = activeCardIndex) => {
    const clampedIndex = Math.min(Math.max(0, nextActiveIndex), updatedCards.length - 1);
    setCards(updatedCards);
    setActiveCardIndex(clampedIndex);

    const firstCard = updatedCards[0];
    onUpdateBlock({
      ...block,
      mediaUrl: firstCard?.imageUrl || '',
      cards: updatedCards,
      config: {
        ...(block.config || {}),
        cards: updatedCards,
        activeCardIndex: clampedIndex,
      },
    });
  };

  const updateCurrentCard = (updates: Partial<ImageCardItem>) => {
    const updatedCards = cards.map((c, i) => (i === activeCardIndex ? { ...c, ...updates } : c));
    commitCards(updatedCards, activeCardIndex);
  };

  // Add a new card (ManyChat allows up to 10 cards in carousel)
  const handleAddNewCard = () => {
    if (cards.length >= 10) return;
    const newCard: ImageCardItem = {
      id: `card_${Date.now()}_${cards.length + 1}`,
      imageUrl: '',
      title: '',
      subtitle: '',
      cardUrl: '',
      buttons: [],
    };
    const next = [...cards, newCard];
    commitCards(next, next.length - 1);
  };

  // Duplicate current card
  const handleDuplicateCurrentCard = () => {
    if (cards.length >= 10) return;
    const duplicated: ImageCardItem = {
      ...currentCard,
      id: `card_${Date.now()}_dup`,
      title: currentCard.title ? `${currentCard.title} (Copy)` : '',
      buttons: (currentCard.buttons || []).map((b) => ({
        ...b,
        id: `btn_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      })),
    };
    const next = [...cards];
    next.splice(activeCardIndex + 1, 0, duplicated);
    commitCards(next, activeCardIndex + 1);
  };

  // Delete current card
  const handleDeleteCurrentCard = () => {
    if (cards.length <= 1) {
      // If only one card, remove the whole image block
      onRemoveBlock();
      return;
    }
    const next = cards.filter((_, i) => i !== activeCardIndex);
    const nextIndex = Math.max(0, activeCardIndex - 1);
    commitCards(next, nextIndex);
  };

  // Reorder cards
  const handleMoveCard = (direction: 'left' | 'right') => {
    if (direction === 'left' && activeCardIndex > 0) {
      const next = [...cards];
      const temp = next[activeCardIndex];
      next[activeCardIndex] = next[activeCardIndex - 1];
      next[activeCardIndex - 1] = temp;
      commitCards(next, activeCardIndex - 1);
    } else if (direction === 'right' && activeCardIndex < cards.length - 1) {
      const next = [...cards];
      const temp = next[activeCardIndex];
      next[activeCardIndex] = next[activeCardIndex + 1];
      next[activeCardIndex + 1] = temp;
      commitCards(next, activeCardIndex + 1);
    }
  };

  // Process file upload
  const handleFileUpload = async (file: File) => {
    setUploadError(null);

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setUploadError('Invalid format. Please select a JPG, JPEG, PNG, or WEBP image.');
      return;
    }

    // Validate size (max 8MB)
    if (file.size > 8 * 1024 * 1024) {
      setUploadError(
        `File too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum size is 8MB.`
      );
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result as string;
          const res = await api.post('/automations/upload-image', {
            image: base64Data,
            filename: file.name,
          });

          const data = res.data?.data;
          if (data && data.imageUrl) {
            updateCurrentCard({
              imageUrl: data.imageUrl,
              storageKey: data.storageKey,
              mimeType: data.mimeType,
              size: data.size,
            });
          }
        } catch (err: any) {
          const msg = extractErrorMessage(err, 'Image upload failed');
          setUploadError(msg);
        } finally {
          setIsUploading(false);
        }
      };
      reader.onerror = () => {
        setUploadError('Could not read the selected image file');
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      setUploadError(err.message || 'Upload process failed');
      setIsUploading(false);
    }
  };

  // Handle external image URL confirm
  const handleConfirmPastedUrl = async () => {
    const url = pastedUrlInput.trim();
    if (!url) return;

    if (!url.startsWith('https://') && !url.startsWith('http://localhost')) {
      setUploadError('Instagram requires a publicly accessible HTTPS image URL.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      const res = await api.post('/automations/validate-image-url', { url });
      if (res.data?.success || res.data?.data?.isValid) {
        updateCurrentCard({
          imageUrl: url,
          mimeType: res.data?.data?.mimeType || 'image/jpeg',
        });
        setIsPastingUrl(false);
        setPastedUrlInput('');
      } else {
        setUploadError(res.data?.error || 'Invalid or inaccessible image URL');
      }
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Validation failed';
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  // Open Card URL popup
  const handleOpenCardUrlPopup = () => {
    setCardUrlInput(currentCard.cardUrl || '');
    setIsCardUrlPopupOpen(true);
  };

  const handleSaveCardUrl = () => {
    const url = cardUrlInput.trim();
    updateCurrentCard({ cardUrl: url });
    setIsCardUrlPopupOpen(false);
  };

  return (
    <div className="relative group/block rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm transition-all overflow-visible">
      {/* Top Action Header Bar of the Card */}
      <div className="px-3.5 pt-3 pb-1 flex items-center justify-between text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <div className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" title="Image Card">
            <Crop className="w-3.5 h-3.5" />
          </div>
          {cards.length > 1 && (
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-750 px-2 py-0.5 rounded-full">
              Card {activeCardIndex + 1} of {cards.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {cards.length > 1 && (
            <>
              <button
                type="button"
                disabled={activeCardIndex === 0}
                onClick={() => handleMoveCard('left')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                title="Move Card Left"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={activeCardIndex === cards.length - 1}
                onClick={() => handleMoveCard('right')}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                title="Move Card Right"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleDuplicateCurrentCard}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            title="Duplicate Card"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleDeleteCurrentCard}
            className="p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-900/40 text-slate-400 hover:text-rose-500 transition-colors"
            title={cards.length > 1 ? 'Delete this card' : 'Delete image block'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Card Frame */}
      <div className="p-3.5 pt-1 space-y-3">
        {/* Upload Error Banner */}
        {uploadError && (
          <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 text-xs flex items-start justify-between gap-1.5 animate-in fade-in">
            <span className="flex-1">{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-rose-400 hover:text-rose-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Image Preview / Upload Area */}
        <div className="relative">
          {currentCard.imageUrl ? (
            /* Uploaded Image Preview */
            <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 group/img aspect-16/10">
              <img
                src={normalizeMediaUrl(currentCard.imageUrl)}
                alt={currentCard.title || 'Card Image'}
                className="w-full h-full object-cover"
                onLoad={() => setUploadError(null)}
                onError={() => {
                  setUploadError('Failed to load image preview. Please check image URL.');
                }}
              />

              {/* Hover Overlay with Replace and Delete */}
              <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-white/90 hover:bg-white text-slate-800 text-xs font-semibold shadow flex items-center gap-1.5 transition-all hover:scale-105"
                  title="Replace with new upload"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Replace</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPastingUrl(true);
                    setPastedUrlInput(currentCard.imageUrl);
                  }}
                  className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-slate-800 shadow transition-all hover:scale-105"
                  title="Edit image URL"
                >
                  <Link className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => updateCurrentCard({ imageUrl: '', storageKey: undefined })}
                  className="p-1.5 rounded-lg bg-rose-500/90 hover:bg-rose-600 text-white shadow transition-all hover:scale-105"
                  title="Remove image"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : isPastingUrl ? (
            /* Paste URL Input Mode */
            <div className="rounded-xl border border-blue-400 dark:border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                  <Link className="w-3.5 h-3.5 text-blue-600" />
                  <span>Paste Image URL</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsPastingUrl(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={pastedUrlInput}
                  onChange={(e) => setPastedUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmPastedUrl();
                    if (e.key === 'Escape') setIsPastingUrl(false);
                  }}
                  placeholder="https://example.com/photo.jpg"
                  className="flex-1 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg px-2.5 py-1.5 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleConfirmPastedUrl}
                  disabled={isUploading || !pastedUrlInput.trim()}
                  className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition-colors"
                  title="Validate and save image URL"
                >
                  {isUploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  )}
                </button>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                URL must start with https:// and point to a JPG, PNG, or WEBP image.
              </p>
            </div>
          ) : (
            /* Upload Image / Paste URL Dashed Container */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file);
              }}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-all ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 ring-2 ring-blue-500/20'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              {isUploading ? (
                <div className="py-4 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Uploading image...
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5">
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-700 shadow-2xs border border-slate-200 dark:border-slate-600 flex items-center justify-center text-slate-400 dark:text-slate-300 mb-1">
                    <ImageIcon className="w-5 h-5 stroke-[1.5]" />
                  </div>

                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      Upload image
                    </button>
                    <span className="text-slate-400 font-normal mx-1">or</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPastingUrl(true);
                        setPastedUrlInput('');
                      }}
                      className="text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      paste URL
                    </button>
                  </div>

                  <p className="text-[10px] text-slate-400">JPG, PNG, WEBP (Max 8MB)</p>
                </div>
              )}
            </div>
          )}

          {/* Left Arrow on Outside of Card (when previous cards exist) */}
          {activeCardIndex > 0 && (
            <button
              type="button"
              onClick={() => setActiveCardIndex((prev) => Math.max(0, prev - 1))}
              className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all z-10"
              title="Previous Card"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Right (+) Button & Card URL Trigger on Card Border matching Screenshots */}
          <div className="absolute -right-3 top-1/2 -translate-y-1/2 z-20">
            <button
              type="button"
              onClick={handleOpenCardUrlPopup}
              className={`w-6 h-6 rounded-full border shadow-md flex items-center justify-center transition-all ${
                currentCard.cardUrl
                  ? 'bg-blue-600 border-blue-600 text-white ring-2 ring-blue-500/30'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-700'
              }`}
              title={currentCard.cardUrl ? `Card URL: ${currentCard.cardUrl}` : 'Add Card Destination URL'}
            >
              {currentCard.cardUrl ? <Link className="w-3 h-3" /> : <Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            </button>

            {/* Card URL Popup matching Screenshot 1 & 2 */}
            {isCardUrlPopupOpen && (
              <div
                ref={cardUrlPopupRef}
                className="absolute left-8 -top-8 w-64 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl p-3 z-30 animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="flex items-center justify-between pb-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <div className="flex items-center gap-1">
                    <span>Card URL</span>
                    <Info className="w-3 h-3 text-slate-400 cursor-help" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCardUrlPopupOpen(false)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>

                <div className="relative">
                  <input
                    type="url"
                    value={cardUrlInput}
                    onChange={(e) => setCardUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCardUrl();
                      if (e.key === 'Escape') setIsCardUrlPopupOpen(false);
                    }}
                    placeholder="Enter URL here..."
                    className="w-full text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 pr-14 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    autoFocus
                  />
                  <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1 text-slate-400">
                    <span className="text-[10px] cursor-pointer hover:text-slate-600" title="Emoji">
                      <Smile className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[10px] cursor-pointer hover:text-slate-600" title="Variables">
                      <Code2 className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCardUrlInput('');
                      updateCurrentCard({ cardUrl: '' });
                      setIsCardUrlPopupOpen(false);
                    }}
                    className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCardUrl}
                    className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition-colors"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileUpload(file);
            e.target.value = '';
          }}
        />

        {/* Card URL pill preview if set */}
        {currentCard.cardUrl && (
          <div className="flex items-center justify-between p-1.5 px-2.5 rounded-lg bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-blue-700 dark:text-blue-300">
            <div className="flex items-center gap-1.5 min-w-0">
              <ExternalLink className="w-3 h-3 shrink-0" />
              <span className="truncate text-[11px] font-medium">{currentCard.cardUrl}</span>
            </div>
            <button
              type="button"
              onClick={handleOpenCardUrlPopup}
              className="text-[10px] font-semibold underline hover:text-blue-800 shrink-0 ml-1"
            >
              Edit
            </button>
          </div>
        )}

        {/* Title Input matching Screenshot */}
        <div>
          <input
            type="text"
            value={currentCard.title || ''}
            onChange={(e) => updateCurrentCard({ title: e.target.value })}
            placeholder="Enter title..."
            className="w-full text-xs font-bold bg-transparent border-0 border-b border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 px-0 py-1 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none transition-colors"
          />
        </div>

        {/* Subtitle Input matching Screenshot */}
        <div>
          <input
            type="text"
            value={currentCard.subtitle || ''}
            onChange={(e) => updateCurrentCard({ subtitle: e.target.value })}
            placeholder="Enter subtitle..."
            className="w-full text-xs bg-transparent border-0 border-b border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 px-0 py-1 text-slate-600 dark:text-slate-300 placeholder-slate-400 focus:outline-none transition-colors"
          />
        </div>

        {/* Card Buttons List */}
        {currentCard.buttons && currentCard.buttons.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {currentCard.buttons.map((btn) => (
              <div
                key={btn.id}
                onClick={() => onEditButton(btn.id)}
                className="w-full py-1.5 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-750 border border-slate-200 dark:border-slate-700 hover:border-blue-400 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shadow-2xs group/btn transition-colors"
              >
                <span className="truncate">{btn.title}</span>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full border border-slate-300 dark:border-slate-600 group-hover/btn:border-blue-500" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveButtonFromBlock(block.id, btn.id);
                      updateCurrentCard({
                        buttons: (currentCard.buttons || []).filter((b) => b.id !== btn.id),
                      });
                    }}
                    className="text-slate-400 hover:text-rose-500 p-0.5 rounded"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* + Add Button on Card matching ManyChat */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              const newBtn: MessageButton = {
                id: `btn_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
                title: `Button #${(currentCard.buttons?.length || 0) + 1}`,
                actionType: 'open_website',
                actionConfig: { url: 'https://' },
                nextNodeId: null,
              };
              const updatedButtons = [...(currentCard.buttons || []), newBtn];
              updateCurrentCard({ buttons: updatedButtons });
              onAddButtonToBlock(block.id);
            }}
            className="w-full py-1.5 px-3 border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-400 rounded-xl text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center justify-center gap-1 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Button</span>
          </button>
        </div>
      </div>

      {/* Card Indicators & Add Multiple Cards Row matching Screenshot 2 */}
      <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-850/60 border-t border-slate-200 dark:border-slate-700/60 rounded-b-2xl flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {cards.map((c, idx) => (
            <button
              key={c.id || idx}
              type="button"
              onClick={() => setActiveCardIndex(idx)}
              className={`w-4 h-4 rounded-[4px] border transition-all flex items-center justify-center text-[9px] font-bold ${
                idx === activeCardIndex
                  ? 'border-emerald-500 bg-emerald-500 text-white shadow-xs scale-105'
                  : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-500 hover:border-slate-400'
              }`}
              title={`Card ${idx + 1}`}
            >
              {idx + 1}
            </button>
          ))}

          {cards.length < 10 && (
            <button
              type="button"
              onClick={handleAddNewCard}
              className="w-5 h-5 rounded-[4px] border border-dashed border-slate-300 dark:border-slate-600 hover:border-blue-500 flex items-center justify-center text-slate-400 hover:text-blue-600 transition-colors"
              title="Add another image card"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" />
            </button>
          )}
        </div>

        <span className="text-[10px] text-slate-400">
          {cards.length} {cards.length === 1 ? 'card' : 'cards'}
        </span>
      </div>
    </div>
  );
};

