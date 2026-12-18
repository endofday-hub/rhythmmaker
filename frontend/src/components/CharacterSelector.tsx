import React from 'react';
import type { CharacterId } from '../types/rhythm';
import { CHARACTER_OPTIONS, RhythmCharacter } from './characters/RhythmCharacter';

interface CharacterSelectorProps {
  selectedId: CharacterId;
  onSelect: (id: CharacterId) => void;
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  selectedId,
  onSelect,
}) => {
  return (
    <div className="bg-white/90 backdrop-blur-sm border-2 border-[#E5DEC9] rounded-3xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-display font-bold text-base text-[#1A2B4B]">
            연주 캐릭터 선택
          </h3>
          <p className="text-xs text-[#64748B]">
            선택한 캐릭터가 박자에 맞춰 스틱을 연주해요
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {CHARACTER_OPTIONS.map((char) => {
          const active = char.id === selectedId;
          return (
            <button
              key={char.id}
              type="button"
              onClick={() => onSelect(char.id)}
              className={`group flex flex-col items-center p-2.5 rounded-2xl border-2 transition-all cursor-pointer ${
                active
                  ? 'border-[#F29C38] bg-[#FFF8EB] shadow-sm scale-[1.02]'
                  : 'border-[#E6E0CF] bg-white hover:border-[#C9D2E3] hover:bg-[#FAF7F0]'
              }`}
            >
              <div className="w-16 h-14 pointer-events-none -mt-1">
                <RhythmCharacter
                  characterId={char.id}
                  leftStrike={false}
                  rightStrike={false}
                  isResting={false}
                  isCelebrating={active}
                />
              </div>
              <span className="mt-1 font-bold text-xs text-[#1A2B4B]">
                {char.name}
              </span>
              <span className="text-[10px] text-[#64748B] truncate max-w-full">
                {char.subtitle}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
