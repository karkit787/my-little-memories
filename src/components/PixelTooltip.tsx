'use client';

import { motion, AnimatePresence } from 'motion/react';
import { InteractiveHitbox } from '@/engine/types';

interface PixelTooltipProps {
  hitbox: InteractiveHitbox | null;
  position: { x: number; y: number } | null;
}

export function PixelTooltip({ hitbox, position }: PixelTooltipProps) {
  return (
    <AnimatePresence>
      {hitbox && position && (
        <motion.div
          key={hitbox.id}
          initial={{ opacity: 0, y: 4, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 2, scale: 0.97 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          style={{
            left: position.x,
            top: position.y,
          }}
          className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-full pb-2"
        >
          <div className="pixel-box-sm bg-[#F7EFE2] px-3 py-1.5 text-center">
            <p className="font-pixel text-xs font-semibold tracking-wide text-[#261A16] whitespace-nowrap">
              {hitbox.label}
            </p>
            {hitbox.subtitle && (
              <p className="font-pixel text-[10px] text-[#7B523B] whitespace-nowrap">
                {hitbox.subtitle}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
