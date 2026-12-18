import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Play,
  RotateCcw,
  Sparkles,
  Square,
} from 'lucide-react';
import type { BeatCard, HandType, Measure, NoteType } from '../types/rhythm';
import { RhythmCard } from './RhythmCard';

interface RhythmEditorPanelProps {
  measures: Measure[];
  isModified: boolean;
  beatShiftHalfSteps: number;
  previewMeasureIndex: number | null;
  previewBeatIndex: number;
  onShiftHalfBeat: (deltaHalfSteps: number) => void;
  onResetShift: () => void;
  onTogglePreviewMeasure: (measureIdx: number) => void;
  onUpdateCard: (measureIdx: number, beatIdx: number, patch: Partial<BeatCard>) => void;
  onCopyToNext: (measureIdx: number) => void;
  onResetToOriginal: () => void;
  onClose: () => void;
}

const NEXT_NOTE_TYPE: Record<NoteType, NoteType> = {
  quarter: 'eighth_pair',
  eighth_pair: 'rest',
  rest: 'quarter',
};

const NEXT_HAND: Record<Exclude<HandType, 'none'>, Exclude<HandType, 'none'>> = {
  left: 'right',
  right: 'both',
  both: 'left',
};

const HAND_LABELS: Record<HandType, string> = {
  left: '왼손 L',
  right: '오른손 R',
  both: '양손',
  none: '쉼표',
};

export const RhythmEditorPanel: React.FC<RhythmEditorPanelProps> = ({
  measures,
  isModified,
  beatShiftHalfSteps,
  previewMeasureIndex,
  previewBeatIndex,
  onShiftHalfBeat,
  onResetShift,
  onTogglePreviewMeasure,
  onUpdateCard,
  onCopyToNext,
  onResetToOriginal,
  onClose,
}) => {
  const handleCycleNote = (mIdx: number, bIdx: number, card: BeatCard) => {
    const nextType = NEXT_NOTE_TYPE[card.type];
    if (nextType === 'rest') {
      onUpdateCard(mIdx, bIdx, { type: 'rest', accent: false, hand: 'none' });
    } else {
      const nextHand: HandType =
        card.hand === 'none' ? (bIdx % 2 === 0 ? 'left' : 'right') : card.hand;
      onUpdateCard(mIdx, bIdx, { type: nextType, hand: nextHand });
    }
  };

  const handleCycleHand = (mIdx: number, bIdx: number, card: BeatCard) => {
    if (card.type === 'rest') return;
    const current = card.hand === 'none' ? 'left' : card.hand;
    onUpdateCard(mIdx, bIdx, { hand: NEXT_HAND[current] });
  };

  const handleToggleAccent = (mIdx: number, bIdx: number, card: BeatCard) => {
    if (card.type === 'rest') {
      onUpdateCard(mIdx, bIdx, { type: 'quarter', accent: true, hand: 'both' });
      return;
    }
    onUpdateCard(mIdx, bIdx, { accent: !card.accent });
  };

  const shiftBeats = beatShiftHalfSteps * 0.5;
  const shiftLabel =
    shiftBeats === 0 ? '0박' : `${shiftBeats > 0 ? `+${shiftBeats}` : shiftBeats}박`;

  return (
    <div className="bg-white/95 border-2 border-[#F29C38] rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Editor Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE8D6]">
        <div>
          <h3 className="font-display font-bold text-base sm:text-lg text-[#1A2B4B] flex items-center gap-1.5">
            리듬 카드 편집
            {(isModified || beatShiftHalfSteps !== 0) && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF3DB] text-[#B45309] border border-[#F59E0B]">
                수정됨
              </span>
            )}
          </h3>
          <p className="text-xs text-[#64748B]">
            카드를 클릭해 음표를 바꾸고, 마디별 <strong>1마디 반복 미리듣기</strong>와 <strong>±0.5박 시프트</strong>로 박자를 맞추세요.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!isModified && beatShiftHalfSteps === 0}
            onClick={onResetToOriginal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-[#F3ECE0] disabled:opacity-45 border border-[#DFD8C5] text-xs font-bold text-[#475569] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            원본 복원
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#F07B3F] hover:bg-[#DF6A2F] text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            편집 완료
          </button>
        </div>
      </div>

      {/* Global Half-Beat Shift Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FFF8EB] border border-[#FCD34D]">
        <div className="text-xs">
          <span className="font-bold text-[#92400E]">전체 박자 시프트</span>
          <span className="text-[#B45309] ml-2 hidden sm:inline">
            첫 박자가 반 박자 어긋났을 때 전체 마디를 통째로 이동합니다
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onShiftHalfBeat(-1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#92400E] cursor-pointer"
            title="전체 마디를 0.5박 앞당깁니다"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            -0.5박 당기기
          </button>
          <button
            type="button"
            onClick={onResetShift}
            disabled={beatShiftHalfSteps === 0}
            className="px-2.5 py-1 rounded-xl bg-white border border-[#E5DEC9] text-xs font-extrabold text-[#1A2B4B] min-w-[54px] text-center disabled:opacity-70 cursor-pointer"
            title="클릭 시 0박으로 초기화"
          >
            {shiftLabel}
          </button>
          <button
            type="button"
            onClick={() => onShiftHalfBeat(1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-[#FEF3C7] border border-[#F59E0B] text-xs font-bold text-[#92400E] cursor-pointer"
            title="전체 마디를 0.5박 뒤로 밉니다"
          >
            +0.5박 밀기
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Measure Grid */}
      <div className="max-h-[420px] overflow-y-auto pr-1 space-y-3">
        {measures.map((measure, mIdx) => {
          const isLoopingThis = previewMeasureIndex === mIdx;
          return (
            <div
              key={measure.index}
              className={`p-3 rounded-2xl border transition-colors ${
                isLoopingThis
                  ? 'bg-[#FFF8EB] border-[#F29C38] shadow-xs'
                  : 'bg-[#FCF9F2] border-[#E7DFC8]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold text-[#475569]">
                    {mIdx + 1}마디
                  </span>
                  <span className="text-[10px] font-medium text-[#94A3B8]">
                    {Math.max(0, measure.cards[0].time).toFixed(2)}s
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onTogglePreviewMeasure(mIdx)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                      isLoopingThis
                        ? 'bg-[#F07B3F] text-white border-[#DF6A2F]'
                        : 'bg-white hover:bg-[#FFF5E6] text-[#1A2B4B] border-[#DFD8C5]'
                    }`}
                    title="이 마디만 1마디 반복 재생하여 음원 박자와 맞는지 점검합니다"
                  >
                    {isLoopingThis ? (
                      <>
                        <Square className="w-3 h-3 fill-current" />
                        반복 정지
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 fill-current text-[#F07B3F]" />
                        1마디 반복
                      </>
                    )}
                  </button>

                  {mIdx < measures.length - 1 && (
                    <button
                      type="button"
                      onClick={() => onCopyToNext(mIdx)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#FFF5E6] border border-[#DFD8C5] text-[11px] font-semibold text-[#475569] cursor-pointer"
                      title="이 마디의 리듬 패턴을 다음 마디로 복사합니다"
                    >
                      <Copy className="w-3 h-3 text-[#F07B3F]" />
                      다음 마디 복제
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:gap-3">
                {measure.cards.map((card, bIdx) => (
                  <div key={`edit-m${mIdx}-b${bIdx}`} className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCycleNote(mIdx, bIdx, card)}
                      className="w-full rounded-2xl cursor-pointer hover:ring-2 hover:ring-[#F29C38] focus:outline-none transition-transform active:scale-95"
                      title="클릭하여 음표/쉼표 변경"
                    >
                      <RhythmCard
                        card={card}
                        isActive={isLoopingThis && bIdx === previewBeatIndex}
                        isPlayed={isLoopingThis && bIdx < previewBeatIndex}
                        rowDepth={0}
                      />
                    </button>

                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        disabled={card.type === 'rest'}
                        onClick={() => handleCycleHand(mIdx, bIdx, card)}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          card.type === 'rest'
                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-default'
                            : card.hand === 'left'
                              ? 'bg-[#FFF3DB] text-[#92400E] border-[#F59E0B] cursor-pointer'
                              : card.hand === 'right'
                                ? 'bg-[#E2FBF7] text-[#115E59] border-[#14B8A6] cursor-pointer'
                                : 'bg-[#EEF2FF] text-[#3730A3] border-[#6366F1] cursor-pointer'
                        }`}
                        title="연주 손 변경 (왼손 / 오른손 / 양손)"
                      >
                        {HAND_LABELS[card.hand]}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleAccent(mIdx, bIdx, card)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                          card.accent
                            ? 'bg-[#F15A3B] text-white border-[#1A2B4B]'
                            : 'bg-white text-[#64748B] border-[#DFD8C5] hover:bg-[#FFF5E6]'
                        }`}
                        title="강세(💥) 토글"
                      >
                        <Sparkles className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
