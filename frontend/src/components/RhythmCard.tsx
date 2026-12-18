import React from 'react';
import type { BeatCard } from '../types/rhythm';

interface RhythmCardProps {
  card: BeatCard;
  isActive: boolean;
  isPlayed: boolean;
  rowDepth: 0 | 1 | 2;
}

export const RhythmCard: React.FC<RhythmCardProps> = ({
  card,
  isActive,
  isPlayed,
  rowDepth,
}) => {
  const isRest = card.type === 'rest';
  const highlighted = rowDepth === 0 && (isActive || isPlayed);

  // Colors matched to the reference Flow Music Lab video
  const noteColor = highlighted
    ? isRest
      ? '#6D8CE8'
      : '#F07B3F'
    : rowDepth === 0
      ? '#1A2B4B'
      : rowDepth === 1
        ? '#4B5B76'
        : '#8B98AD';

  const cardBg = isRest
    ? isActive
      ? 'bg-[#DCE7FA]'
      : 'bg-[#E6ECF5]'
    : isActive
      ? 'bg-[#FFF9EB]'
      : 'bg-white';

  const borderStyle = isActive
    ? isRest
      ? 'border-[3px] border-[#7FA3F2] shadow-[0_6px_18px_rgba(127,163,242,0.28)] scale-[1.04]'
      : 'border-[3px] border-[#F29C38] shadow-[0_6px_18px_rgba(242,156,56,0.28)] scale-[1.04]'
    : 'border-2 border-[#D7DEE8] shadow-[0_3px_8px_rgba(26,43,75,0.06)]';

  return (
    <div
      className={`relative flex items-center justify-center rounded-2xl transition-all duration-150 select-none aspect-square ${cardBg} ${borderStyle}`}
    >
      {card.type === 'quarter' && (
        <svg viewBox="0 0 80 80" className="w-[62%] h-[62%]">
          <ellipse
            cx="35"
            cy="55"
            rx="11"
            ry="8"
            transform="rotate(-22 35 55)"
            fill={noteColor}
          />
          <rect x="42" y="14" width="5.2" height="40" rx="2.6" fill={noteColor} />
        </svg>
      )}

      {card.type === 'eighth_pair' && (
        <svg viewBox="0 0 84 80" className="w-[68%] h-[68%]">
          {/* Top beam */}
          <path d="M27 16 L65 16 L65 23 L27 23 Z" fill={noteColor} />
          {/* Left stem & notehead */}
          <rect x="27" y="16" width="5" height="39" rx="2" fill={noteColor} />
          <ellipse
            cx="21"
            cy="56"
            rx="10.5"
            ry="7.5"
            transform="rotate(-22 21 56)"
            fill={noteColor}
          />
          {/* Right stem & notehead */}
          <rect x="60" y="16" width="5" height="39" rx="2" fill={noteColor} />
          <ellipse
            cx="54"
            cy="56"
            rx="10.5"
            ry="7.5"
            transform="rotate(-22 54 56)"
            fill={noteColor}
          />
        </svg>
      )}

      {card.type === 'rest' && (
        <svg viewBox="0 0 60 80" className="w-[54%] h-[54%]">
          <path
            d="M27 14 C33 20 35 24 27 31 C22 35 23 39 30 43 L24 49 C19 52 19 59 26 65 C22 60 23 55 28 53 C33 51 35 53 37 56 L39 54 C35 48 31 44 26 40 C32 35 37 30 33 22 C31 18 29 15 27 14 Z"
            fill={noteColor}
            stroke={noteColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {card.accent && (
        <div
          className="absolute -bottom-1.5 -right-1.5 w-8 h-8 sm:w-9 sm:h-9 pointer-events-none"
          title="강세 / 피날레 타격!"
        >
          <svg viewBox="0 0 40 40" className="w-full h-full drop-shadow-sm">
            <polygon
              points="20,2 24,11 34,6 29,15 38,20 29,25 34,34 24,29 20,38 16,29 6,34 11,25 2,20 11,15 6,6 16,11"
              fill="#F15A3B"
              stroke="#1A2B4B"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="20,9 22.5,14.5 28,12 25.5,17.5 31,20 25.5,22.5 28,28 22.5,25.5 20,31 17.5,25.5 12,28 14.5,22.5 9,20 14.5,17.5 12,12 17.5,14.5"
              fill="#FBBF24"
            />
          </svg>
        </div>
      )}
    </div>
  );
};
