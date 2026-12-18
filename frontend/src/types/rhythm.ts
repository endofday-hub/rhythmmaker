export type NoteType = 'quarter' | 'eighth_pair' | 'rest';
export type HandType = 'left' | 'right' | 'both' | 'none';
export type DifficultyType = 'easy' | 'medium' | 'hard';
export type PracticeMode = 'guide' | 'play';
export type CharacterId = 'nutcracker' | 'cat' | 'robot' | 'bear';
export type JudgmentType = 'PERFECT' | 'GOOD' | 'MISS';

export interface BeatCard {
  type: NoteType;
  accent: boolean;
  hand: HandType;
  time: number;
  duration: number;
}

export interface Measure {
  index: number;
  cards: BeatCard[];
}

export interface RhythmChart {
  id: string;
  title: string;
  composer: string;
  sourceType: 'preset' | 'youtube';
  audioUrl?: string | null;
  youtubeId?: string | null;
  bpm: number;
  timeSignature: string;
  durationSec: number;
  countInBeats: number;
  countInPrompt: string;
  firstBeatTime: number;
  difficulty: DifficultyType;
  description: string;
  measures: Measure[];
}

export interface PresetSongSummary {
  id: string;
  title: string;
  composer: string;
  bpm: number;
  durationSec: number;
  description: string;
  audioUrl: string;
  available: boolean;
}

export interface CharacterOption {
  id: CharacterId;
  name: string;
  subtitle: string;
  badgeColor: string;
  stickLeftColor: string;
  stickRightColor: string;
}

export interface HitFeedback {
  id: number;
  judgment: JudgmentType;
  hand: 'left' | 'right';
}

export interface PlayStats {
  perfect: number;
  good: number;
  miss: number;
  combo: number;
  maxCombo: number;
  totalExpected: number;
}
