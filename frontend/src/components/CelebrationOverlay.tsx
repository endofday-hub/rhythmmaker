import React from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import type { PlayStats, PracticeMode } from '../types/rhythm';

interface CelebrationOverlayProps {
  mode: PracticeMode;
  stats: PlayStats;
  onReplay: () => void;
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  mode,
  stats,
  onReplay,
}) => {
  const totalScored = stats.perfect + stats.good + stats.miss;
  const accuracy =
    totalScored > 0
      ? Math.round(((stats.perfect + stats.good * 0.65) / totalScored) * 100)
      : 100;

  return (
    <div className="mt-4 mb-2 flex flex-col items-center text-center animate-pop-in">
      <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1A2B4B] tracking-tight mb-2">
        Bravo!
      </div>

      {mode === 'play' ? (
        <div className="bg-white/95 border-2 border-[#F29C38] rounded-2xl px-5 py-3 shadow-sm mb-3">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-[#F07B3F] mb-1.5">
            <Trophy className="w-4 h-4" />
            정확도 {accuracy}% · 최대 콤보 {stats.maxCombo}
          </div>
          <div className="flex items-center justify-center gap-4 text-xs font-bold">
            <span className="text-emerald-600">PERFECT {stats.perfect}</span>
            <span className="text-amber-600">GOOD {stats.good}</span>
            <span className="text-slate-400">MISS {stats.miss}</span>
          </div>
        </div>
      ) : (
        <p className="text-sm font-semibold text-[#475569] mb-3">
          끝까지 멋진 리듬 연주를 완주했어요!
        </p>
      )}

      <button
        type="button"
        onClick={onReplay}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#F59E0B] hover:bg-[#D97706] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
      >
        <RotateCcw className="w-4 h-4" />
        다시 연주하기
      </button>
    </div>
  );
};
