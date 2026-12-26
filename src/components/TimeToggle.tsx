'use client';

import { TimeOfDay } from '@/engine/types';
import { TIME_THEMES } from '@/engine/palette';

interface TimeToggleProps {
  mode: 'auto' | TimeOfDay;
  activeTime: TimeOfDay;
  onChange: (next: 'auto' | TimeOfDay) => void;
}

const MODES: Array<{ id: 'auto' | TimeOfDay; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'morning', label: 'Morn' },
  { id: 'afternoon', label: 'Noon' },
  { id: 'sunset', label: 'Dusk' },
  { id: 'night', label: 'Night' },
];

export function TimeToggle({ mode, activeTime, onChange }: TimeToggleProps) {
  return (
    <div
      className="pixel-box-sm inline-flex items-center gap-1 bg-[#F7EFE2]/95 px-2 py-1"
      role="group"
      aria-label="Room lighting time of day"
    >
      <span
        className="mr-1 inline-block h-2.5 w-2.5 border border-[#261A16]"
        style={{ backgroundColor: TIME_THEMES[activeTime].sunOrMoonColor }}
        aria-hidden="true"
      />
      {MODES.map((m) => {
        const isSelected = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => onChange(m.id)}
            className={`font-pixel px-1.5 py-0.5 text-[11px] transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[#7B523B] text-[#FFF8EC]'
                : 'text-[#5A3A29] hover:bg-[#EADBC8]'
            }`}
          >
            {m.label}
          </button>
        );
      })}
    </div>
  );
}
