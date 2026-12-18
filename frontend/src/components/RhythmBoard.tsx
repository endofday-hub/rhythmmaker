import React from 'react';
import type { Measure } from '../types/rhythm';
import { RhythmCard } from './RhythmCard';

interface RhythmBoardProps {
  measures: Measure[];
  currentMeasureIndex: number;
  currentBeatIndex: number;
  beatProgress: number; // 0..1 within current beat
  phase: 'idle' | 'countin' | 'playing' | 'paused' | 'finished';
  countInStep: number; // 1..4 during count-in
  countInPrompt: string;
}

export const RhythmBoard: React.FC<RhythmBoardProps> = ({
  measures,
  currentMeasureIndex,
  currentBeatIndex,
  beatProgress,
  phase,
  countInStep,
  countInPrompt,
}) => {
  const row0 = measures[currentMeasureIndex];
  const row1 = measures[currentMeasureIndex + 1];
  const row2 = measures[currentMeasureIndex + 2];

  const isPlayingOrPaused = phase === 'playing' || phase === 'paused';

  // Ball horizontal target: centered above each of the 4 cards (12.5%, 37.5%, 62.5%, 87.5%)
  const clampedBeat = Math.max(0, Math.min(3, currentBeatIndex));
  const clampedProg = Math.max(0, Math.min(1, beatProgress));
  const startCenterPct = clampedBeat * 25 + 12.5;
  const endCenterPct = clampedBeat < 3 ? (clampedBeat + 1) * 25 + 12.5 : 12.5;
  const ballLeftPct =
    clampedBeat < 3
      ? startCenterPct + (endCenterPct - startCenterPct) * clampedProg
      : startCenterPct + (12.5 - startCenterPct) * clampedProg;
  const bounceLiftPx = Math.sin(Math.PI * clampedProg) * 22;

  if (!row0) {
    return null;
  }

  return (
    <div className="relative w-full max-w-[480px] mx-auto px-3">
      {/* Bouncing beat guide ball above Row 0 */}
      <div className="relative h-8 mb-1">
        {isPlayingOrPaused && (
          <div
            className="absolute bottom-0 -translate-x-1/2 w-5 h-5 rounded-full bg-[#F06449] border-[2.5px] border-[#1A2B4B] shadow-sm will-change-transform"
            style={{
              left: `${ballLeftPct}%`,
              transform: `translate(-50%, ${-bounceLiftPx}px)`,
            }}
          />
        )}
      </div>

      {/* Row 0 (Active measure) */}
      <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 transition-all duration-200">
        {row0.cards.map((card, idx) => (
          <RhythmCard
            key={`m${row0.index}-b${idx}`}
            card={card}
            rowDepth={0}
            isActive={isPlayingOrPaused && idx === currentBeatIndex}
            isPlayed={isPlayingOrPaused && idx < currentBeatIndex}
          />
        ))}
      </div>

      {/* Count-in overlay below Row 0 before music starts */}
      {(phase === 'idle' || phase === 'countin') && (
        <div className="mt-6 mb-3 flex flex-col items-center justify-center text-center animate-pop-in">
          <p className="font-display text-lg sm:text-xl font-bold text-[#1A2B4B] mb-4">
            {phase === 'countin' ? countInPrompt : '재생 버튼을 눌러 시작하세요!'}
          </p>
          <div className="flex items-center gap-3 sm:gap-4">
            {[1, 2, 3, 4].map((num) => {
              const lit = phase === 'countin' && num <= countInStep;
              const current = phase === 'countin' && num === countInStep;
              return (
                <div
                  key={num}
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-display text-xl font-bold border-[2.5px] transition-all duration-150 ${
                    lit
                      ? 'bg-[#F59E0B] border-[#1A2B4B] text-[#1A2B4B]'
                      : 'bg-white border-[#1A2B4B] text-[#1A2B4B]'
                  } ${current ? 'scale-115 shadow-md' : ''}`}
                >
                  {num}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Row 1 & Row 2 preview rows (Teleprompter style) */}
      {isPlayingOrPaused && (
        <div className="mt-3 space-y-2.5">
          {row1 && (
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 px-3 sm:px-4 opacity-70 scale-[0.92] origin-top transition-all duration-200">
              {row1.cards.map((card, idx) => (
                <RhythmCard
                  key={`m${row1.index}-b${idx}`}
                  card={card}
                  rowDepth={1}
                  isActive={false}
                  isPlayed={false}
                />
              ))}
            </div>
          )}

          {row2 && (
            <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5 px-6 sm:px-8 opacity-40 scale-[0.84] origin-top transition-all duration-200">
              {row2.cards.map((card, idx) => (
                <RhythmCard
                  key={`m${row2.index}-b${idx}`}
                  card={card}
                  rowDepth={2}
                  isActive={false}
                  isPlayed={false}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
