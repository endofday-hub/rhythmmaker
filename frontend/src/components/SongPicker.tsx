import React, { useState } from 'react';
import { Music, Youtube, Sparkles, Loader2, Upload } from 'lucide-react';
import type { DifficultyType, PresetSongSummary } from '../types/rhythm';

interface SongPickerProps {
  presets: PresetSongSummary[];
  activeSongId: string | null;
  difficulty: DifficultyType;
  isLoading: boolean;
  errorMsg: string | null;
  onSelectDifficulty: (diff: DifficultyType) => void;
  onSelectPreset: (songId: string) => void;
  onAnalyzeYoutube: (url: string) => void;
  onUploadAudio: (file: File) => void;
}

const DIFFICULTY_LABELS: Record<DifficultyType, { label: string; desc: string }> = {
  easy: { label: '초급', desc: '4분음표·쉼표 중심' },
  medium: { label: '중급', desc: '8분음표 혼합' },
  hard: { label: '고급', desc: '빠른 박자·강세' },
};

export const SongPicker: React.FC<SongPickerProps> = ({
  presets,
  activeSongId,
  difficulty,
  isLoading,
  errorMsg,
  onSelectDifficulty,
  onSelectPreset,
  onAnalyzeYoutube,
  onUploadAudio,
}) => {
  const [tab, setTab] = useState<'presets' | 'youtube'>('presets');
  const [ytUrl, setYtUrl] = useState('');

  const handleSubmitYoutube = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ytUrl.trim() || isLoading) return;
    onAnalyzeYoutube(ytUrl.trim());
  };

  return (
    <div className="bg-white/90 backdrop-blur-sm border-2 border-[#E5DEC9] rounded-3xl p-4 sm:p-5 shadow-sm">
      {/* Header + Difficulty Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 bg-[#F5EFE0] p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setTab('presets')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              tab === 'presets'
                ? 'bg-white text-[#1A2B4B] shadow-sm'
                : 'text-[#64748B] hover:text-[#1A2B4B]'
            }`}
          >
            <Music className="w-4 h-4 text-[#F07B3F]" />
            기본 클래식 곡
          </button>
          <button
            type="button"
            onClick={() => setTab('youtube')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              tab === 'youtube'
                ? 'bg-white text-[#1A2B4B] shadow-sm'
                : 'text-[#64748B] hover:text-[#1A2B4B]'
            }`}
          >
            <Youtube className="w-4 h-4 text-[#EF4444]" />
            유튜브 링크 생성
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-[#64748B] mr-1">난이도</span>
          {(['easy', 'medium', 'hard'] as DifficultyType[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onSelectDifficulty(d)}
              title={DIFFICULTY_LABELS[d].desc}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                difficulty === d
                  ? 'bg-[#F59E0B] text-white border-[#D97706]'
                  : 'bg-[#FAF7F0] text-[#475569] border-[#E2DAC6] hover:bg-[#F3ECE0]'
              }`}
            >
              {DIFFICULTY_LABELS[d].label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Built-in Classic Tracks */}
      {tab === 'presets' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {presets.map((song) => {
            const isSelected = activeSongId === `preset_${song.id}_${difficulty}`;
            return (
              <button
                key={song.id}
                type="button"
                disabled={isLoading || !song.available}
                onClick={() => onSelectPreset(song.id)}
                className={`text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? 'border-[#F29C38] bg-[#FFF8EB] shadow-sm'
                    : 'border-[#E6E0CF] bg-white hover:border-[#C9D2E3] hover:bg-[#FAF7F0]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[#1A2B4B] leading-snug">
                      {song.title}
                    </h4>
                    <p className="text-xs text-[#64748B] mt-0.5">{song.composer}</p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EEF2FF] text-[#3B82F6]">
                    {Math.round(song.bpm)} BPM
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] mt-2 line-clamp-2">
                  {song.description}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 2: YouTube Link Analyzer */}
      {tab === 'youtube' && (
        <div className="space-y-3">
          <form onSubmit={handleSubmitYoutube} className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... 또는 youtu.be/..."
              className="flex-1 px-4 py-2.5 rounded-2xl border-2 border-[#E2DAC6] bg-[#FAF7F0] text-sm text-[#1A2B4B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#F29C38] focus:bg-white"
              required
            />
            <button
              type="submit"
              disabled={isLoading || !ytUrl.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#F07B3F] hover:bg-[#E0682B] disabled:opacity-60 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  박자 분석 중...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  리듬카드 생성
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>
              유튜브 오디오의 BPM·비트를 분석해 4박자 리듬 카드를 자동 생성합니다 (최대 10분).
            </span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D7DEE8] bg-[#FAF7F0] hover:bg-[#F3ECE0] text-[#1A2B4B] font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              MP3/WAV 파일 직접 분석
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                disabled={isLoading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadAudio(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
