'use client';
import { SpotifyCompactPlayer } from './tigeros/Tigerfy';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PhotoMemory } from '@/data/mockAlbums';

interface PhotoLightboxProps {
  photos: PhotoMemory[];
  activePhoto: PhotoMemory | null;
  onClose: () => void;
  onSelect: (photo: PhotoMemory) => void;
}

export function PhotoLightbox({
  photos,
  activePhoto,
  onClose,
  onSelect,
}: PhotoLightboxProps) {
  const touchStartX = useRef<number | null>(null);

  const activeIndex = activePhoto
    ? photos.findIndex((p) => p.id === activePhoto.id)
    : -1;

  const goPrev = () => {
    if (activeIndex <= 0) return;
    onSelect(photos[activeIndex - 1]);
  };

  const goNext = () => {
    if (activeIndex < 0 || activeIndex >= photos.length - 1) return;
    onSelect(photos[activeIndex + 1]);
  };

  useEffect(() => {
    if (!activePhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.stopPropagation();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.stopPropagation();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  });

  return (
    <AnimatePresence>
      {activePhoto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#261A16]/90 p-4 sm:p-8"
          onClick={onClose}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            touchStartX.current = null;
            if (dx > 48) goPrev();
            if (dx < -48) goNext();
          }}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption || "Photograph"}
        >
          <motion.div
            key={activePhoto.id}
            initial={{ opacity: 0, scale: 0.94, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="pixel-box relative flex max-h-[90vh] w-full max-w-3xl flex-col bg-[#FFFDF8] p-3 sm:p-5"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <span className="font-pixel text-xs text-[#7B523B]">
                {activeIndex + 1} / {photos.length}
                {activePhoto.location ? ` · ${activePhoto.location}` : ''}
              </span>
              <SpotifyCompactPlayer collapsed/>
              <button
                type="button"
                onClick={onClose}
                className="pixel-box-sm bg-[#F7EFE2] px-2.5 py-1 font-pixel text-xs text-[#261A16] hover:bg-[#EADBC8] cursor-pointer"
              >
                Close [Esc]
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden border-2 border-[#261A16] bg-[#261A16]">
              <img
                src={activePhoto.src}
                onError={event => { const image = event.currentTarget; if (activePhoto.previewSrc && image.getAttribute('src') !== activePhoto.previewSrc) image.src = activePhoto.previewSrc; else image.alt = 'Photo unavailable or unsupported'; }}
                alt={activePhoto.caption || "Photograph"}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 max-h-[22vh] overflow-y-auto">
                {activePhoto.caption.trim() && <p className="whitespace-pre-wrap font-hand text-2xl leading-tight text-[#261A16] [overflow-wrap:anywhere]">
                  {activePhoto.caption}
                </p>}
                {activePhoto.note && (
                  <p className="mt-0.5 font-hand text-lg text-[#5A3A29]">
                    {activePhoto.note}
                  </p>
                )}
              </div>
              <div className="mt-2 flex shrink-0 items-center gap-2 sm:mt-0">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={activeIndex <= 0}
                  className="pixel-box-sm bg-[#F7EFE2] px-3 py-1 font-pixel text-xs text-[#261A16] disabled:opacity-35 hover:bg-[#EADBC8] cursor-pointer disabled:cursor-default"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={activeIndex >= photos.length - 1}
                  className="pixel-box-sm bg-[#F7EFE2] px-3 py-1 font-pixel text-xs text-[#261A16] disabled:opacity-35 hover:bg-[#EADBC8] cursor-pointer disabled:cursor-default"
                >
                  Next →
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
