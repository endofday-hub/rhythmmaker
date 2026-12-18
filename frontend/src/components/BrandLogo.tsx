import React from 'react';

export const BrandLogo: React.FC = () => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Custom SVG Emblem: Rhythm Sticks + Note */}
      <svg
        viewBox="0 0 56 56"
        className="w-10 h-10 sm:w-11 sm:h-11 drop-shadow-sm shrink-0"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="2"
          width="52"
          height="52"
          rx="16"
          fill="#FFF8EB"
          stroke="#1A2B4B"
          strokeWidth="3"
        />
        {/* Crossed rhythm sticks */}
        <rect
          x="12"
          y="33"
          width="32"
          height="6.5"
          rx="3.25"
          transform="rotate(-24 28 36)"
          fill="#F59E0B"
          stroke="#1A2B4B"
          strokeWidth="2.2"
        />
        <rect
          x="12"
          y="33"
          width="32"
          height="6.5"
          rx="3.25"
          transform="rotate(24 28 36)"
          fill="#14B8A6"
          stroke="#1A2B4B"
          strokeWidth="2.2"
        />
        {/* Floating eighth note */}
        <path
          d="M27 12 L38 10 L38 15 L27 17 Z"
          fill="#F06449"
          stroke="#1A2B4B"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <line
          x1="27"
          y1="12"
          x2="27"
          y2="27"
          stroke="#1A2B4B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <ellipse
          cx="23.5"
          cy="27"
          rx="5"
          ry="3.6"
          transform="rotate(-20 23.5 27)"
          fill="#F06449"
          stroke="#1A2B4B"
          strokeWidth="2"
        />
      </svg>

      <div className="flex flex-col items-start leading-none">
        <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-1">
          <span className="text-[#1A2B4B]">리듬</span>
          <span className="text-[#F07B3F]">메이커</span>
        </div>
        <span className="text-[10px] sm:text-[11px] font-bold tracking-wider text-[#64748B] uppercase mt-0.5">
          RHYTHM MAKER STUDIO
        </span>
      </div>
    </div>
  );
};
