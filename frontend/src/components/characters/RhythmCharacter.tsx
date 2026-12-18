import React from 'react';
import type { CharacterId, CharacterOption } from '../../types/rhythm';

export const CHARACTER_OPTIONS: CharacterOption[] = [
  {
    id: 'nutcracker',
    name: '호두까기 인형',
    subtitle: '클래식 오리지널',
    badgeColor: '#E11D48',
    stickLeftColor: '#F59E0B',
    stickRightColor: '#14B8A6',
  },
  {
    id: 'cat',
    name: '치즈 냥이',
    subtitle: '발랄한 리듬 고양이',
    badgeColor: '#F97316',
    stickLeftColor: '#FB923C',
    stickRightColor: '#2DD4BF',
  },
  {
    id: 'robot',
    name: '비트 로봇 비보',
    subtitle: '정확한 메트로놈 봇',
    badgeColor: '#3B82F6',
    stickLeftColor: '#F59E0B',
    stickRightColor: '#38BDF8',
  },
  {
    id: 'bear',
    name: '지휘자 곰돌이',
    subtitle: '포근한 클래식 마에스트로',
    badgeColor: '#8B5CF6',
    stickLeftColor: '#F43F5E',
    stickRightColor: '#0EA5E9',
  },
];

interface RhythmCharacterProps {
  characterId: CharacterId;
  leftStrike: boolean;
  rightStrike: boolean;
  isResting: boolean;
  isCelebrating: boolean;
}

export const RhythmCharacter: React.FC<RhythmCharacterProps> = ({
  characterId,
  leftStrike,
  rightStrike,
  isResting,
  isCelebrating,
}) => {
  const opt = CHARACTER_OPTIONS.find((c) => c.id === characterId) ?? CHARACTER_OPTIONS[0];

  // Arm/stick rotation angles around shoulder pivots
  const leftAngle = isCelebrating
    ? -52
    : isResting
      ? -18
      : leftStrike
        ? 18
        : -10;

  const rightAngle = isCelebrating
    ? 52
    : isResting
      ? 18
      : rightStrike
        ? -18
        : 10;

  return (
    <div className="relative w-full max-w-[300px] mx-auto select-none">
      <svg viewBox="0 0 260 220" className="w-full h-auto overflow-visible">
        {/* Decorative floor shadow */}
        <ellipse cx="130" cy="204" rx="95" ry="7" fill="#E6DEC8" />

        {/* === CHARACTER BODY & HEAD === */}
        {characterId === 'nutcracker' && (
          <g stroke="#1A2B4B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
            {/* Hat */}
            <rect x="92" y="18" width="76" height="44" rx="8" fill="#2B59C3" />
            <rect x="86" y="55" width="88" height="10" rx="5" fill="#FBBF24" />
            <polygon
              points="130,26 133,34 142,34 135,39 138,47 130,42 122,47 125,39 118,34 127,34"
              fill="#FBBF24"
            />
            {/* Hair curls */}
            <circle cx="88" cy="84" r="10" fill="#E5E7EB" />
            <circle cx="172" cy="84" r="10" fill="#E5E7EB" />
            {/* Face */}
            <rect x="95" y="64" width="70" height="52" rx="14" fill="#FDE2C8" />
            {/* Cheeks */}
            <circle cx="106" cy="91" r="5" fill="#FDA4AF" stroke="none" />
            <circle cx="154" cy="91" r="5" fill="#FDA4AF" stroke="none" />
            {/* Eyes */}
            <circle cx="113" cy="81" r="3.5" fill="#1A2B4B" stroke="none" />
            <circle cx="147" cy="81" r="3.5" fill="#1A2B4B" stroke="none" />
            {/* Mustache & Beard */}
            <path d="M110 95 Q122 89 130 96 Q138 89 150 95 Q138 103 130 98 Q122 103 110 95 Z" fill="#FFFFFF" />
            <rect x="120" y="102" width="20" height="16" rx="4" fill="#FFFFFF" />
            <line x1="126" y1="104" x2="126" y2="116" strokeWidth="2" />
            <line x1="134" y1="104" x2="134" y2="116" strokeWidth="2" />
            {/* Jacket */}
            <path d="M88 120 Q130 114 172 120 L178 184 L82 184 Z" fill="#E14D43" />
            <rect x="123" y="120" width="14" height="64" fill="#FBBF24" />
            <circle cx="130" cy="136" r="2.5" fill="#1A2B4B" stroke="none" />
            <circle cx="130" cy="154" r="2.5" fill="#1A2B4B" stroke="none" />
          </g>
        )}

        {characterId === 'cat' && (
          <g stroke="#1A2B4B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
            {/* Ears */}
            <polygon points="90,72 84,32 114,56" fill="#FDBA74" />
            <polygon points="92,65 89,41 108,57" fill="#FDA4AF" stroke="none" />
            <polygon points="170,72 176,32 146,56" fill="#FDBA74" />
            <polygon points="168,65 171,41 152,57" fill="#FDA4AF" stroke="none" />
            {/* Head */}
            <ellipse cx="130" cy="86" rx="45" ry="38" fill="#FED7AA" />
            {/* Forehead stripes */}
            <line x1="130" y1="50" x2="130" y2="62" stroke="#EA580C" strokeWidth="4" />
            <line x1="118" y1="53" x2="121" y2="62" stroke="#EA580C" strokeWidth="3.5" />
            <line x1="142" y1="53" x2="139" y2="62" stroke="#EA580C" strokeWidth="3.5" />
            {/* Eyes */}
            <circle cx="111" cy="84" r="4.5" fill="#1A2B4B" stroke="none" />
            <circle cx="149" cy="84" r="4.5" fill="#1A2B4B" stroke="none" />
            <circle cx="113" cy="82" r="1.5" fill="#FFFFFF" stroke="none" />
            <circle cx="151" cy="82" r="1.5" fill="#FFFFFF" stroke="none" />
            {/* Blush & Nose & Smile */}
            <ellipse cx="101" cy="94" rx="6" ry="3.5" fill="#FDA4AF" stroke="none" />
            <ellipse cx="159" cy="94" rx="6" ry="3.5" fill="#FDA4AF" stroke="none" />
            <polygon points="126,91 134,91 130,96" fill="#FB7185" stroke="none" />
            <path d="M122 100 Q130 105 138 100" fill="none" />
            {/* Whiskers */}
            <line x1="76" y1="88" x2="94" y2="91" strokeWidth="2" />
            <line x1="76" y1="98" x2="94" y2="96" strokeWidth="2" />
            <line x1="184" y1="88" x2="166" y2="91" strokeWidth="2" />
            <line x1="184" y1="98" x2="166" y2="96" strokeWidth="2" />
            {/* Hoodie Body */}
            <path d="M88 122 Q130 116 172 122 L176 184 L84 184 Z" fill="#14B8A6" />
            <ellipse cx="130" cy="154" rx="22" ry="20" fill="#FFF7ED" />
            <circle cx="130" cy="130" r="5" fill="#FBBF24" />
          </g>
        )}

        {characterId === 'robot' && (
          <g stroke="#1A2B4B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
            {/* Antenna */}
            <line x1="130" y1="48" x2="130" y2="28" />
            <circle cx="130" cy="24" r="7" fill="#F59E0B" />
            {/* Ears */}
            <rect x="78" y="72" width="12" height="24" rx="5" fill="#F59E0B" />
            <rect x="170" y="72" width="12" height="24" rx="5" fill="#F59E0B" />
            {/* Head */}
            <rect x="88" y="48" width="84" height="68" rx="18" fill="#93C5FD" />
            {/* Screen Visor */}
            <rect x="98" y="60" width="64" height="40" rx="10" fill="#1E293B" />
            {/* Glowing Eyes */}
            <circle cx="115" cy="79" r="6" fill="#38BDF8" stroke="none" />
            <circle cx="145" cy="79" r="6" fill="#38BDF8" stroke="none" />
            <path d="M120 90 Q130 96 140 90" fill="none" stroke="#38BDF8" strokeWidth="3" />
            {/* Body */}
            <rect x="86" y="120" width="88" height="64" rx="14" fill="#60A5FA" />
            <rect x="104" y="134" width="52" height="32" rx="8" fill="#EFF6FF" />
            {/* Equalizer bars */}
            <rect x="112" y="148" width="6" height="12" rx="2" fill="#F97316" stroke="none" />
            <rect x="122" y="140" width="6" height="20" rx="2" fill="#10B981" stroke="none" />
            <rect x="132" y="144" width="6" height="16" rx="2" fill="#F59E0B" stroke="none" />
            <rect x="142" y="150" width="6" height="10" rx="2" fill="#3B82F6" stroke="none" />
          </g>
        )}

        {characterId === 'bear' && (
          <g stroke="#1A2B4B" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
            {/* Ears */}
            <circle cx="92" cy="54" r="14" fill="#B47B56" />
            <circle cx="92" cy="54" r="7" fill="#FDE2C8" stroke="none" />
            <circle cx="168" cy="54" r="14" fill="#B47B56" />
            <circle cx="168" cy="54" r="7" fill="#FDE2C8" stroke="none" />
            {/* Head */}
            <ellipse cx="130" cy="84" rx="45" ry="38" fill="#C68B59" />
            {/* Muzzle */}
            <ellipse cx="130" cy="94" rx="19" ry="14" fill="#FDE2C8" />
            <ellipse cx="130" cy="89" rx="6" ry="4" fill="#1A2B4B" stroke="none" />
            <path d="M123 98 Q130 104 137 98" fill="none" />
            {/* Eyes & Cheeks */}
            <circle cx="110" cy="78" r="4" fill="#1A2B4B" stroke="none" />
            <circle cx="150" cy="78" r="4" fill="#1A2B4B" stroke="none" />
            <circle cx="101" cy="88" r="5" fill="#FDA4AF" stroke="none" />
            <circle cx="159" cy="88" r="5" fill="#FDA4AF" stroke="none" />
            {/* Tuxedo Vest */}
            <path d="M88 122 Q130 116 172 122 L176 184 L84 184 Z" fill="#6366F1" />
            <polygon points="116,122 144,122 130,152" fill="#FFFFFF" />
            {/* Bowtie */}
            <polygon points="118,124 130,130 118,136" fill="#F43F5E" />
            <polygon points="142,124 130,130 142,136" fill="#F43F5E" />
            <circle cx="130" cy="130" r="4" fill="#FB7185" />
          </g>
        )}

        {/* === LEFT ARM & RHYTHM STICK === */}
        <g
          style={{
            transformOrigin: '86px 134px',
            transform: `rotate(${leftAngle}deg)`,
            transition: 'transform 75ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          stroke="#1A2B4B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Sleeve */}
          <path d="M86 124 L62 152 L75 162 L94 136 Z" fill="#FFFFFF" fillOpacity="0.88" />
          {/* Hand */}
          <circle cx="68" cy="158" r="9" fill="#FDE2C8" />
          {/* Left Stick */}
          <rect
            x="64"
            y="148"
            width="10"
            height="46"
            rx="5"
            transform="rotate(-38 69 158)"
            fill={opt.stickLeftColor}
          />
        </g>

        {/* === RIGHT ARM & RHYTHM STICK === */}
        <g
          style={{
            transformOrigin: '174px 134px',
            transform: `rotate(${rightAngle}deg)`,
            transition: 'transform 75ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          stroke="#1A2B4B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Sleeve */}
          <path d="M174 124 L198 152 L185 162 L166 136 Z" fill="#FFFFFF" fillOpacity="0.88" />
          {/* Hand */}
          <circle cx="192" cy="158" r="9" fill="#FDE2C8" />
          {/* Right Stick */}
          <rect
            x="186"
            y="148"
            width="10"
            height="46"
            rx="5"
            transform="rotate(38 191 158)"
            fill={opt.stickRightColor}
          />
        </g>

        {/* === STRIKE IMPACT SPARKS === */}
        {leftStrike && !isCelebrating && (
          <g stroke="#F59E0B" strokeWidth="3" strokeLinecap="round">
            <line x1="88" y1="184" x2="80" y2="174" />
            <line x1="98" y1="182" x2="98" y2="170" />
            <line x1="108" y1="184" x2="114" y2="175" />
          </g>
        )}
        {rightStrike && !isCelebrating && (
          <g stroke="#14B8A6" strokeWidth="3" strokeLinecap="round">
            <line x1="152" y1="184" x2="146" y2="175" />
            <line x1="162" y1="182" x2="162" y2="170" />
            <line x1="172" y1="184" x2="180" y2="174" />
          </g>
        )}

        {/* === WOODEN PERCUSSION BAR === */}
        <rect
          x="34"
          y="189"
          width="192"
          height="13"
          rx="6.5"
          fill="#D9A354"
          stroke="#1A2B4B"
          strokeWidth="3"
        />
      </svg>
    </div>
  );
};
