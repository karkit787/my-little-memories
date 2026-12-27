'use client';

import { motion } from 'motion/react';
import { PhotoMemory } from '@/data/mockAlbums';

interface PolaroidCardProps {
  photo: PhotoMemory;
  onOpen: (photo: PhotoMemory) => void;
}

function StickerBadge({ sticker }: { sticker?: PhotoMemory['sticker'] }) {
  if (!sticker || sticker === 'tape') {
    return (
      <div
        className="pointer-events-none absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 rotate-[-2deg] border border-[#261A16]/25 bg-[#F2C97D]/70 shadow-xs"
        aria-hidden="true"
      />
    );
  }

  const labelMap = {
    heart: { bg: '#EBC3BE', border: '#B0726C', shape: 'heart' },
    leaf: { bg: '#C2D4B8', border: '#566E54', shape: 'leaf' },
    star: { bg: '#FFF4CC', border: '#C48A36', shape: 'star' },
  } as const;

  const cfg = labelMap[sticker];
  return (
    <div
      className="pointer-events-none absolute -top-2 right-3 flex h-5 w-5 items-center justify-center border-2 border-[#261A16] shadow-xs"
      style={{ backgroundColor: cfg.bg }}
      aria-hidden="true"
    >
      <span
        className="block h-2 w-2"
        style={{ backgroundColor: cfg.border }}
      />
    </div>
  );
}

export function PolaroidCard({ photo, onOpen }: PolaroidCardProps) {
  return (
    <motion.button
      type="button"
      onClick={() => onOpen(photo)}
      whileHover={{ scale: 1.025, rotate: 0, y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: 'spring', stiffness: 360, damping: 24 }}
      style={{ rotate: `${photo.rotation}deg` }}
      className="group relative flex w-full flex-col border-2 border-[#261A16] bg-[#FFFDF8] p-2.5 pb-4 text-left shadow-[4px_4px_0_rgba(38,26,22,0.18)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7B523B]"
    >
      <StickerBadge sticker={photo.sticker} />

      {/* Photo corner accents */}
      <span className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t-2 border-l-2 border-[#9A6B4C]/60" />
      <span className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t-2 border-r-2 border-[#9A6B4C]/60" />

      <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#261A16]/25 bg-[#EADBC8]">
        {/* High-resolution photograph — intentionally NOT pixelated */}
        <img
          src={photo.previewSrc || photo.src}
          alt={photo.caption || "Photograph"}
          loading="lazy"
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="mt-2.5 px-0.5">
        {photo.caption.trim() && <p className="whitespace-pre-wrap font-hand text-xl leading-tight text-[#261A16] [overflow-wrap:anywhere]">
          {photo.caption}
        </p>}
        <div className="mt-1 flex items-center justify-between gap-2 font-pixel text-[10px] text-[#7B523B]">
          <span>{photo.date}</span>
          {photo.location && <span className="truncate">{photo.location}</span>}
        </div>
        {photo.note && (
          <p className="mt-1.5 font-hand text-base leading-snug text-[#5A3A29]">
            “{photo.note}”
          </p>
        )}
      </div>
    </motion.button>
  );
}
