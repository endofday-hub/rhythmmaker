import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Gamepad2,
  Eye,
  Loader2,
  Video,
  Clock,
  X,
  Pencil,
  Gauge,
} from 'lucide-react';
import type {
  BeatCard,
  CharacterId,
  DifficultyType,
  HitFeedback,
  Measure,
  PlayStats,
  PracticeMode,
  PresetSongSummary,
  RhythmChart,
} from './types/rhythm';
import { BrandLogo } from './components/BrandLogo';
import { RhythmBoard } from './components/RhythmBoard';
import { RhythmEditorPanel } from './components/RhythmEditorPanel';
import { RhythmCharacter } from './components/characters/RhythmCharacter';
import { CharacterSelector } from './components/CharacterSelector';
import { SongPicker } from './components/SongPicker';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { soundEngine } from './utils/audioEngine';
import { loadYouTubeIframeAPI, type YTPlayerInstance } from './utils/youtubePlayer';
import { exportRhythmVideo, type VideoOrientation } from './utils/videoExporter';

interface NoteHitEvent {
  id: number;
  time: number;
  hand: 'left' | 'right' | 'both';
  accent: boolean;
}

type PlayerPhase = 'idle' | 'countin' | 'playing' | 'paused' | 'finished';

const DURATION_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: '30초', value: 30 },
  { label: '1분', value: 60 },
  { label: '1분 30초', value: 90 },
  { label: '2분', value: 120 },
  { label: '전체', value: null },
];

const TEMPO_PRESETS = [0.75, 0.85, 1.0, 1.15, 1.25];

const FADE_OUT_SECONDS = 3.0;

const EMPTY_STATS: PlayStats = {
  perfect: 0,
  good: 0,
  miss: 0,
  combo: 0,
  maxCombo: 0,
  totalExpected: 0,
};

export function App() {
  const [presets, setPresets] = useState<PresetSongSummary[]>([]);
  const [chart, setChart] = useState<RhythmChart | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyType>('medium');
  const [durationLimitSec, setDurationLimitSec] = useState<number | null>(60);
  const [tempoRate, setTempoRate] = useState<number>(1.0);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('guide');
  const [characterId, setCharacterId] = useState<CharacterId>('nutcracker');
  const [stickAssistSound, setStickAssistSound] = useState<boolean>(false);
  const [syncOffsetMs, setSyncOffsetMs] = useState<number>(0);

  const [isLoadingSong, setIsLoadingSong] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);

  // Video export state
  const [videoOrientation, setVideoOrientation] = useState<VideoOrientation>('portrait');
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportStatusText, setExportStatusText] = useState<string>('');
  const exportAbortRef = useRef<AbortController | null>(null);

  // Rhythm editor & 1-measure preview state
  const [isEditingRhythm, setIsEditingRhythm] = useState<boolean>(false);
  const [editedMeasures, setEditedMeasures] = useState<Measure[] | null>(null);
  const [beatShiftHalfSteps, setBeatShiftHalfSteps] = useState<number>(0);
  const [previewMeasureIndex, setPreviewMeasureIndex] = useState<number | null>(null);
  const [previewBeatIndex, setPreviewBeatIndex] = useState<number>(0);

  // Playback state
  const [phase, setPhase] = useState<PlayerPhase>('idle');
  const [countInStep, setCountInStep] = useState<number>(0);
  const [currentMeasureIndex, setCurrentMeasureIndex] = useState<number>(0);
  const [currentBeatIndex, setCurrentBeatIndex] = useState<number>(0);
  const [beatProgress, setBeatProgress] = useState<number>(0);

  // Character strike animations
  const [leftStrike, setLeftStrike] = useState<boolean>(false);
  const [rightStrike, setRightStrike] = useState<boolean>(false);

  // Interactive Play mode stats & floating feedback
  const [stats, setStats] = useState<PlayStats>(EMPTY_STATS);
  const [feedbacks, setFeedbacks] = useState<HitFeedback[]>([]);

  // Media refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);

  // Mutable animation-frame refs
  const rafRef = useRef<number | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const previewFiredIdsRef = useRef<Set<string>>(new Set());
  const lastPreviewSeekMsRef = useRef<number>(0);
  const countInTimerRef = useRef<number | null>(null);
  const firedEventIdsRef = useRef<Set<number>>(new Set());
  const judgedEventIdsRef = useRef<Set<number>>(new Set());
  const missedEventIdsRef = useRef<Set<number>>(new Set());
  const leftTimeoutRef = useRef<number | null>(null);
  const rightTimeoutRef = useRef<number | null>(null);
  const feedbackSeqRef = useRef<number>(0);

  // Restore saved user edits and half-beat shift for the active chart
  useEffect(() => {
    setIsEditingRhythm(false);
    setPreviewMeasureIndex(null);
    setPreviewBeatIndex(0);
    if (!chart) {
      setEditedMeasures(null);
      setBeatShiftHalfSteps(0);
      return;
    }

    try {
      const savedShift = localStorage.getItem(`rhythm_shift_${chart.id}`);
      const parsedShift = savedShift ? Number(savedShift) : 0;
      setBeatShiftHalfSteps(Number.isFinite(parsedShift) ? parsedShift : 0);
    } catch {
      setBeatShiftHalfSteps(0);
    }

    try {
      const raw = localStorage.getItem(`rhythm_edit_${chart.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Measure[];
        if (Array.isArray(parsed) && parsed.length === chart.measures.length) {
          setEditedMeasures(parsed);
          return;
        }
      }
    } catch {
      // ignore corrupted storage
    }
    setEditedMeasures(null);
  }, [chart]);

  const baseMeasures = useMemo<Measure[]>(() => {
    if (!chart) return [];
    const raw = editedMeasures ?? chart.measures;
    if (beatShiftHalfSteps === 0) return raw;

    const shiftSec = beatShiftHalfSteps * 0.5 * (60 / Math.max(60, chart.bpm));
    return raw.map((m) => ({
      ...m,
      cards: m.cards.map((c) => ({
        ...c,
        time: Number((c.time + shiftSec).toFixed(4)),
      })),
    }));
  }, [beatShiftHalfSteps, chart, editedMeasures]);

  // Trim measures to selected song duration & add finale accent on the last beat
  const effectiveMeasures = useMemo<Measure[]>(() => {
    if (baseMeasures.length === 0) return [];
    if (durationLimitSec === null) return baseMeasures;

    const sliced = baseMeasures.filter((m) => m.cards[0].time < durationLimitSec);
    const chosen = sliced.length > 0 ? sliced : [baseMeasures[0]];
    if (editedMeasures !== null) {
      return chosen;
    }
    const cloned = chosen.map((m, idx) => {
      if (idx !== chosen.length - 1) return m;
      const cards = m.cards.map((c, bIdx) => {
        if (bIdx !== m.cards.length - 1) return c;
        return {
          ...c,
          type: c.type === 'rest' ? ('quarter' as const) : c.type,
          accent: true,
          hand: 'both' as const,
        };
      });
      return { ...m, cards };
    });
    return cloned;
  }, [baseMeasures, durationLimitSec, editedMeasures]);

  // Flatten effective measures into individual note hit timestamps
  const noteEvents = useMemo<NoteHitEvent[]>(() => {
    if (effectiveMeasures.length === 0) return [];
    const list: NoteHitEvent[] = [];
    let seq = 0;
    effectiveMeasures.forEach((measure) => {
      measure.cards.forEach((card, beatIdx) => {
        if (card.type === 'rest') return;
        const cardHand: 'left' | 'right' | 'both' =
          card.hand === 'left' || card.hand === 'right' || card.hand === 'both'
            ? card.hand
            : beatIdx % 2 === 0
              ? 'left'
              : 'right';

        if (card.type === 'quarter') {
          list.push({
            id: seq++,
            time: card.time,
            hand: cardHand,
            accent: card.accent,
          });
        } else if (card.type === 'eighth_pair') {
          list.push({
            id: seq++,
            time: card.time,
            hand: cardHand === 'right' ? 'right' : 'left',
            accent: false,
          });
          list.push({
            id: seq++,
            time: card.time + card.duration * 0.5,
            hand: cardHand === 'left' ? 'left' : cardHand === 'both' ? 'both' : 'right',
            accent: card.accent,
          });
        }
      });
    });
    return list;
  }, [effectiveMeasures]);

  const restoreMediaVolume = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.volume = 1.0;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setVolume(100);
      } catch {
        // ignore if player is still initializing
      }
    }
  }, []);

  const stopAllTimersAndMedia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (countInTimerRef.current !== null) {
      window.clearInterval(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
        ytPlayerRef.current.seekTo(0, true);
      } catch {
        // ignore if player is still initializing
      }
    }
    restoreMediaVolume();
  }, [restoreMediaVolume]);

  const resetPlaybackState = useCallback(() => {
    stopAllTimersAndMedia();
    firedEventIdsRef.current.clear();
    judgedEventIdsRef.current.clear();
    missedEventIdsRef.current.clear();
    setPhase('idle');
    setCountInStep(0);
    setCurrentMeasureIndex(0);
    setCurrentBeatIndex(0);
    setBeatProgress(0);
    setLeftStrike(false);
    setRightStrike(false);
    setFeedbacks([]);
    setStats({ ...EMPTY_STATS, totalExpected: noteEvents.length });
  }, [noteEvents.length, stopAllTimersAndMedia]);

  // Fetch preset catalog on mount
  useEffect(() => {
    let active = true;
    fetch('/api/presets')
      .then((res) => res.json())
      .then((data: PresetSongSummary[]) => {
        if (!active) return;
        setPresets(data);
        const firstAvailable = data.find((p) => p.available) ?? data[0];
        if (firstAvailable) {
          void loadPresetChart(firstAvailable.id, 'medium');
        }
      })
      .catch(() => {
        if (active) {
          setErrorMsg('백엔드 API 서버에 연결할 수 없습니다.');
        }
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadPresetChart = useCallback(
    async (songId: string, diff: DifficultyType) => {
      setIsLoadingSong(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      resetPlaybackState();
      if (localAudioUrl) {
        URL.revokeObjectURL(localAudioUrl);
        setLocalAudioUrl(null);
      }
      try {
        const res = await fetch(`/api/presets/${songId}?difficulty=${diff}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || '곡 데이터를 불러오지 못했습니다.');
        }
        const data: RhythmChart = await res.json();
        setChart(data);
        setSyncOffsetMs(0);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '오류가 발생했습니다.');
      } finally {
        setIsLoadingSong(false);
      }
    },
    [localAudioUrl, resetPlaybackState]
  );

  const handleAnalyzeYoutube = useCallback(
    async (url: string) => {
      setIsLoadingSong(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      resetPlaybackState();
      if (localAudioUrl) {
        URL.revokeObjectURL(localAudioUrl);
        setLocalAudioUrl(null);
      }
      try {
        const res = await fetch('/api/analyze/youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, difficulty }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || '유튜브 분석에 실패했습니다.');
        }
        const data: RhythmChart = await res.json();
        setChart(data);
        setSyncOffsetMs(0);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '유튜브 분석 중 오류가 발생했습니다.');
      } finally {
        setIsLoadingSong(false);
      }
    },
    [difficulty, localAudioUrl, resetPlaybackState]
  );

  const handleUploadAudio = useCallback(
    async (file: File) => {
      setIsLoadingSong(true);
      setErrorMsg(null);
      setNoticeMsg(null);
      resetPlaybackState();
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('difficulty', difficulty);
        const res = await fetch('/api/analyze/upload', {
          method: 'POST',
          body: formData,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || '오디오 분석에 실패했습니다.');
        }
        const data: RhythmChart = await res.json();
        const objUrl = URL.createObjectURL(file);
        setLocalAudioUrl(objUrl);
        setChart({ ...data, audioUrl: objUrl });
        setSyncOffsetMs(0);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '파일 분석 실패');
      } finally {
        setIsLoadingSong(false);
      }
    },
    [difficulty, resetPlaybackState]
  );

  // When difficulty changes while a preset is active, reload that preset chart
  const handleChangeDifficulty = (nextDiff: DifficultyType) => {
    setDifficulty(nextDiff);
    if (chart && chart.sourceType === 'preset' && chart.id.startsWith('preset_')) {
      const songId = chart.id.replace(/^preset_/, '').replace(/_(easy|medium|hard)$/, '');
      void loadPresetChart(songId, nextDiff);
    }
  };

  // Mount YouTube player when chart.youtubeId changes
  useEffect(() => {
    if (!chart?.youtubeId || !ytContainerRef.current) {
      if (ytPlayerRef.current) {
        ytPlayerRef.current.destroy();
        ytPlayerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    void loadYouTubeIframeAPI()
      .then((YT) => {
        if (cancelled || !ytContainerRef.current) return;
        if (ytPlayerRef.current) {
          ytPlayerRef.current.destroy();
        }
        ytPlayerRef.current = new YT.Player(ytContainerRef.current, {
          videoId: chart.youtubeId!,
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
          },
          events: {
            onStateChange: (event) => {
              if (event.data === YT.PlayerState.ENDED) {
                finishTrack();
              }
            },
          },
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : '유튜브 플레이어 로드 실패');
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chart?.youtubeId]);

  const triggerStrikeAnimation = useCallback((hand: 'left' | 'right' | 'both') => {
    if (hand === 'left' || hand === 'both') {
      setLeftStrike(true);
      if (leftTimeoutRef.current) window.clearTimeout(leftTimeoutRef.current);
      leftTimeoutRef.current = window.setTimeout(() => setLeftStrike(false), 110);
    }
    if (hand === 'right' || hand === 'both') {
      setRightStrike(true);
      if (rightTimeoutRef.current) window.clearTimeout(rightTimeoutRef.current);
      rightTimeoutRef.current = window.setTimeout(() => setRightStrike(false), 110);
    }
  }, []);

  const finishTrack = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // ignore
      }
    }
    restoreMediaVolume();
    setPhase('finished');
    soundEngine.playCelebration();
    void confetti({
      particleCount: 95,
      spread: 75,
      origin: { y: 0.55 },
    });
  }, [restoreMediaVolume]);

  const getMediaTime = useCallback((): number => {
    if (chart?.youtubeId && ytPlayerRef.current) {
      try {
        return ytPlayerRef.current.getCurrentTime();
      } catch {
        return 0;
      }
    }
    if (audioRef.current) {
      return audioRef.current.currentTime;
    }
    return 0;
  }, [chart?.youtubeId]);

  const applyMediaTempo = useCallback((rate: number) => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
      audioRef.current.preservesPitch = true;
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.setPlaybackRate(rate);
      } catch {
        // ignore if player is still initializing
      }
    }
  }, []);

  useEffect(() => {
    applyMediaTempo(tempoRate);
  }, [applyMediaTempo, tempoRate]);

  // Main 60fps synchronization + end fade-out loop
  useEffect(() => {
    if (phase !== 'playing' || !chart || effectiveMeasures.length === 0) {
      return;
    }

    const lastMeasure = effectiveMeasures[effectiveMeasures.length - 1];
    const lastCard = lastMeasure.cards[lastMeasure.cards.length - 1];
    const chartEndTime = lastCard.time + lastCard.duration;
    const mediaFadeDuration = FADE_OUT_SECONDS * tempoRate;
    const fadeStart = Math.max(0, chartEndTime - Math.min(mediaFadeDuration, chartEndTime * 0.45));

    const tick = () => {
      const rawTime = getMediaTime();
      const t = rawTime + syncOffsetMs / 1000;

      // Smooth fade-out over the last ~3 seconds
      if (t >= fadeStart) {
        const vol = Math.max(0, Math.min(1, (chartEndTime - t) / Math.max(0.2, chartEndTime - fadeStart)));
        if (audioRef.current) {
          audioRef.current.volume = vol;
        }
        if (ytPlayerRef.current) {
          try {
            ytPlayerRef.current.setVolume(Math.round(vol * 100));
          } catch {
            // ignore
          }
        }
      } else {
        restoreMediaVolume();
      }

      // Check track end
      if (t >= chartEndTime + 0.12) {
        finishTrack();
        return;
      }

      // Locate current measure & beat
      let foundMeasure = 0;
      let foundBeat = 0;
      let prog = 0;

      for (let m = 0; m < effectiveMeasures.length; m++) {
        const cards = effectiveMeasures[m].cards;
        const mStart = cards[0].time;
        const mEnd = cards[cards.length - 1].time + cards[cards.length - 1].duration;
        if (t < mStart) {
          foundMeasure = m;
          foundBeat = 0;
          prog = 0;
          break;
        }
        if (t >= mStart && t < mEnd) {
          foundMeasure = m;
          for (let b = 0; b < cards.length; b++) {
            const c = cards[b];
            if (t >= c.time && t < c.time + c.duration) {
              foundBeat = b;
              prog = (t - c.time) / Math.max(0.05, c.duration);
              break;
            }
          }
          break;
        }
        foundMeasure = m;
        foundBeat = cards.length - 1;
        prog = 1;
      }

      setCurrentMeasureIndex(foundMeasure);
      setCurrentBeatIndex(foundBeat);
      setBeatProgress(prog);

      // Trigger character guide strikes (Guide mode) or stick assist sound
      for (const ev of noteEvents) {
        if (ev.time <= t && !firedEventIdsRef.current.has(ev.id)) {
          firedEventIdsRef.current.add(ev.id);
          if (practiceMode === 'guide') {
            triggerStrikeAnimation(ev.hand);
          }
          if (stickAssistSound) {
            soundEngine.playStickTap(ev.hand, ev.accent);
          }
        }

        // Play mode miss detection (normalized to real wall-clock seconds)
        if (
          practiceMode === 'play' &&
          (t - ev.time) / tempoRate > 0.23 &&
          !judgedEventIdsRef.current.has(ev.id) &&
          !missedEventIdsRef.current.has(ev.id)
        ) {
          missedEventIdsRef.current.add(ev.id);
          setStats((prev) => ({
            ...prev,
            miss: prev.miss + 1,
            combo: 0,
          }));
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    chart,
    effectiveMeasures,
    finishTrack,
    getMediaTime,
    noteEvents,
    phase,
    practiceMode,
    restoreMediaVolume,
    stickAssistSound,
    syncOffsetMs,
    tempoRate,
    triggerStrikeAnimation,
  ]);

  const startMediaPlayback = useCallback(() => {
    restoreMediaVolume();
    applyMediaTempo(tempoRate);
    setPhase('playing');
    if (chart?.youtubeId && ytPlayerRef.current) {
      ytPlayerRef.current.playVideo();
    } else if (audioRef.current) {
      void audioRef.current.play();
    }
  }, [applyMediaTempo, chart?.youtubeId, restoreMediaVolume, tempoRate]);

  const stopPreview = useCallback(() => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    previewFiredIdsRef.current.clear();
    setPreviewMeasureIndex(null);
    setPreviewBeatIndex(0);
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // ignore
      }
    }
  }, []);

  const handlePlayOrResume = useCallback(() => {
    if (!chart) return;
    soundEngine.unlock();
    stopPreview();
    setIsEditingRhythm(false);

    if (phase === 'paused') {
      startMediaPlayback();
      return;
    }

    if (phase === 'finished') {
      resetPlaybackState();
    }

    // Start 4-beat count-in ("스틱을 준비하세요! 1-2-3-4")
    firedEventIdsRef.current.clear();
    judgedEventIdsRef.current.clear();
    missedEventIdsRef.current.clear();
    setStats({ ...EMPTY_STATS, totalExpected: noteEvents.length });
    setCurrentMeasureIndex(0);
    setCurrentBeatIndex(0);
    setBeatProgress(0);
    setPhase('countin');

    const beatMs = (60 / Math.max(40, chart.bpm * tempoRate)) * 1000;
    let step = 1;
    setCountInStep(1);
    soundEngine.playCountInClick(1);

    if (countInTimerRef.current !== null) {
      window.clearInterval(countInTimerRef.current);
    }

    countInTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step <= 4) {
        setCountInStep(step);
        soundEngine.playCountInClick(step);
      } else {
        if (countInTimerRef.current !== null) {
          window.clearInterval(countInTimerRef.current);
          countInTimerRef.current = null;
        }
        startMediaPlayback();
      }
    }, beatMs);
  }, [chart, noteEvents.length, phase, resetPlaybackState, startMediaPlayback, stopPreview, tempoRate]);

  const handlePause = useCallback(() => {
    if (phase === 'countin') {
      resetPlaybackState();
      return;
    }
    if (phase !== 'playing') return;
    setPhase('paused');
    if (audioRef.current) audioRef.current.pause();
    if (ytPlayerRef.current) ytPlayerRef.current.pauseVideo();
  }, [phase, resetPlaybackState]);

  const handleChangeDuration = (nextVal: number | null) => {
    stopPreview();
    setDurationLimitSec(nextVal);
    if (phase !== 'idle') {
      resetPlaybackState();
    }
  };

  const persistEditedMeasures = useCallback(
    (nextMeasures: Measure[]) => {
      setEditedMeasures(nextMeasures);
      if (chart) {
        try {
          localStorage.setItem(`rhythm_edit_${chart.id}`, JSON.stringify(nextMeasures));
        } catch {
          // ignore quota errors
        }
      }
    },
    [chart]
  );

  const handleUpdateCard = useCallback(
    (measureIdx: number, beatIdx: number, patch: Partial<BeatCard>) => {
      if (!chart) return;
      const source = editedMeasures ?? chart.measures;
      const next = source.map((m, mI) => {
        if (mI !== measureIdx) return m;
        return {
          ...m,
          cards: m.cards.map((c, bI) => (bI === beatIdx ? { ...c, ...patch } : c)),
        };
      });
      persistEditedMeasures(next);
    },
    [chart, editedMeasures, persistEditedMeasures]
  );

  const handleCopyMeasureToNext = useCallback(
    (measureIdx: number) => {
      if (!chart) return;
      const source = editedMeasures ?? chart.measures;
      const srcMeasure = source[measureIdx];
      const dstMeasure = source[measureIdx + 1];
      if (!srcMeasure || !dstMeasure) return;

      const next = source.map((m, mI) => {
        if (mI !== measureIdx + 1) return m;
        return {
          ...m,
          cards: m.cards.map((dstCard, bI) => {
            const template = srcMeasure.cards[bI];
            return {
              ...dstCard,
              type: template.type,
              hand: template.hand,
              accent: template.accent,
            };
          }),
        };
      });
      persistEditedMeasures(next);
    },
    [chart, editedMeasures, persistEditedMeasures]
  );

  const handleResetEdits = useCallback(() => {
    stopPreview();
    setEditedMeasures(null);
    setBeatShiftHalfSteps(0);
    if (chart) {
      try {
        localStorage.removeItem(`rhythm_edit_${chart.id}`);
        localStorage.removeItem(`rhythm_shift_${chart.id}`);
      } catch {
        // ignore
      }
    }
  }, [chart, stopPreview]);

  const handleShiftHalfBeat = useCallback(
    (deltaHalfSteps: number) => {
      if (!chart) return;
      setBeatShiftHalfSteps((prev) => {
        const next = Math.max(-16, Math.min(16, prev + deltaHalfSteps));
        try {
          localStorage.setItem(`rhythm_shift_${chart.id}`, String(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [chart]
  );

  const handleResetShift = useCallback(() => {
    setBeatShiftHalfSteps(0);
    if (chart) {
      try {
        localStorage.removeItem(`rhythm_shift_${chart.id}`);
      } catch {
        // ignore
      }
    }
  }, [chart]);

  const handleTogglePreviewMeasure = useCallback(
    (measureIdx: number) => {
      if (!chart) return;
      soundEngine.unlock();
      if (previewMeasureIndex === measureIdx) {
        stopPreview();
        return;
      }

      const targetMeasure = effectiveMeasures[measureIdx];
      if (!targetMeasure) return;

      stopAllTimersAndMedia();
      setPhase('idle');
      previewFiredIdsRef.current.clear();
      const startSec = Math.max(0, targetMeasure.cards[0].time - syncOffsetMs / 1000);
      lastPreviewSeekMsRef.current = performance.now();

      if (chart.youtubeId && ytPlayerRef.current) {
        try {
          ytPlayerRef.current.setVolume(100);
          ytPlayerRef.current.setPlaybackRate(tempoRate);
          ytPlayerRef.current.seekTo(startSec, true);
          ytPlayerRef.current.playVideo();
        } catch {
          // ignore
        }
      } else if (audioRef.current) {
        audioRef.current.volume = 1.0;
        audioRef.current.playbackRate = tempoRate;
        audioRef.current.preservesPitch = true;
        audioRef.current.currentTime = startSec;
        void audioRef.current.play();
      }

      setPreviewMeasureIndex(measureIdx);
      setPreviewBeatIndex(0);
    },
    [chart, effectiveMeasures, previewMeasureIndex, stopAllTimersAndMedia, stopPreview, syncOffsetMs]
  );

  // 1-measure loop preview synchronization loop
  useEffect(() => {
    if (previewMeasureIndex === null || !chart) {
      return;
    }
    const measure = effectiveMeasures[previewMeasureIndex];
    if (!measure) {
      stopPreview();
      return;
    }

    const loopStart = Math.max(0, measure.cards[0].time);
    const loopEnd =
      measure.cards[measure.cards.length - 1].time +
      measure.cards[measure.cards.length - 1].duration;

    const previewTick = () => {
      const nowMs = performance.now();
      const t = getMediaTime() + syncOffsetMs / 1000;

      if (t >= loopEnd - 0.02 || t < loopStart - 0.4) {
        const cooldownMs = chart.youtubeId ? 480 : 120;
        if (nowMs - lastPreviewSeekMsRef.current >= cooldownMs) {
          lastPreviewSeekMsRef.current = nowMs;
          previewFiredIdsRef.current.clear();
          const seekTarget = Math.max(0, loopStart - syncOffsetMs / 1000);
          if (chart.youtubeId && ytPlayerRef.current) {
            try {
              ytPlayerRef.current.seekTo(seekTarget, true);
            } catch {
              // ignore
            }
          } else if (audioRef.current) {
            audioRef.current.currentTime = seekTarget;
          }
          setPreviewBeatIndex(0);
        }
      } else {
        let activeB = 0;
        for (let b = 0; b < measure.cards.length; b++) {
          const c = measure.cards[b];
          if (t >= c.time && t < c.time + c.duration) {
            activeB = b;
            break;
          }
          if (t >= c.time) activeB = b;
        }
        setPreviewBeatIndex(activeB);

        // Fire character strikes & optional stick assist taps within the looping measure
        measure.cards.forEach((c, bIdx) => {
          if (c.type === 'rest') return;
          const hand: 'left' | 'right' | 'both' =
            c.hand === 'left' || c.hand === 'right' || c.hand === 'both'
              ? c.hand
              : bIdx % 2 === 0
                ? 'left'
                : 'right';

          const firstKey = `${bIdx}-0`;
          if (t >= c.time && !previewFiredIdsRef.current.has(firstKey)) {
            previewFiredIdsRef.current.add(firstKey);
            const hitHand = c.type === 'eighth_pair' && hand === 'right' ? 'right' : c.type === 'eighth_pair' ? 'left' : hand;
            triggerStrikeAnimation(hitHand);
            if (stickAssistSound) {
              soundEngine.playStickTap(hitHand, c.type === 'quarter' && c.accent);
            }
          }

          if (c.type === 'eighth_pair') {
            const secondTime = c.time + c.duration * 0.5;
            const secondKey = `${bIdx}-1`;
            if (t >= secondTime && !previewFiredIdsRef.current.has(secondKey)) {
              previewFiredIdsRef.current.add(secondKey);
              const secondHand = hand === 'left' ? 'left' : hand === 'both' ? 'both' : 'right';
              triggerStrikeAnimation(secondHand);
              if (stickAssistSound) {
                soundEngine.playStickTap(secondHand, c.accent);
              }
            }
          }
        });
      }

      previewRafRef.current = requestAnimationFrame(previewTick);
    };

    previewRafRef.current = requestAnimationFrame(previewTick);
    return () => {
      if (previewRafRef.current !== null) {
        cancelAnimationFrame(previewRafRef.current);
        previewRafRef.current = null;
      }
    };
  }, [
    chart,
    effectiveMeasures,
    getMediaTime,
    previewMeasureIndex,
    stickAssistSound,
    stopPreview,
    syncOffsetMs,
    triggerStrikeAnimation,
  ]);

  // Export rhythm playback as downloadable video
  const handleExportVideo = async () => {
    if (!chart || effectiveMeasures.length === 0 || isExportingVideo) return;
    stopPreview();
    resetPlaybackState();
    setErrorMsg(null);
    setNoticeMsg(null);

    const controller = new AbortController();
    exportAbortRef.current = controller;
    setIsExportingVideo(true);
    setExportProgress(0);
    setExportStatusText('동영상 준비 중...');

    try {
      const res = await exportRhythmVideo({
        chart,
        effectiveMeasures,
        characterId,
        stickAssistSound,
        orientation: videoOrientation,
        tempoRate,
        fadeDurationSec: FADE_OUT_SECONDS,
        signal: controller.signal,
        onProgress: (pct, label) => {
          setExportProgress(pct);
          setExportStatusText(label);
        },
      });
      setNoticeMsg(
        res.hadAudioTrack
          ? `동영상('${res.filename}')을 저장했습니다! (오디오·페이드아웃 포함)`
          : `동영상('${res.filename}')을 저장했습니다! (유튜브 음원은 브라우저 보안상 스틱 가이드음으로 저장됨)`
      );
    } catch (err) {
      if (err instanceof Error && !err.message.includes('취소')) {
        setErrorMsg(err.message);
      }
    } finally {
      setIsExportingVideo(false);
      exportAbortRef.current = null;
    }
  };

  // Interactive Play mode hit handler (keyboard or tap pad)
  const handleUserStrike = useCallback(
    (hand: 'left' | 'right') => {
      soundEngine.unlock();
      triggerStrikeAnimation(hand);
      soundEngine.playStickTap(hand, false);

      if (phase !== 'playing' || practiceMode !== 'play') return;

      const t = getMediaTime() + syncOffsetMs / 1000;
      let bestEvent: NoteHitEvent | null = null;
      let bestDiff = Infinity;

      for (const ev of noteEvents) {
        if (judgedEventIdsRef.current.has(ev.id) || missedEventIdsRef.current.has(ev.id)) {
          continue;
        }
        const diff = Math.abs(ev.time - t) / tempoRate;
        if (diff <= 0.23 && diff < bestDiff) {
          bestDiff = diff;
          bestEvent = ev;
        }
      }

      if (!bestEvent) return;

      judgedEventIdsRef.current.add(bestEvent.id);
      const judgment = bestDiff <= 0.105 ? 'PERFECT' : 'GOOD';
      setStats((prev) => {
        const nextCombo = prev.combo + 1;
        return {
          ...prev,
          perfect: judgment === 'PERFECT' ? prev.perfect + 1 : prev.perfect,
          good: judgment === 'GOOD' ? prev.good + 1 : prev.good,
          combo: nextCombo,
          maxCombo: Math.max(prev.maxCombo, nextCombo),
        };
      });

      const fid = ++feedbackSeqRef.current;
      setFeedbacks((prev) => [...prev.slice(-4), { id: fid, judgment, hand }]);
      window.setTimeout(() => {
        setFeedbacks((prev) => prev.filter((item) => item.id !== fid));
      }, 480);
    },
    [getMediaTime, noteEvents, phase, practiceMode, syncOffsetMs, tempoRate, triggerStrikeAnimation]
  );

  // Keyboard shortcuts for Play mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.repeat) return;
      const key = e.key.toLowerCase();
      if (key === 'j' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleUserStrike('left');
      } else if (key === 'k' || e.key === 'ArrowRight' || e.code === 'Space') {
        e.preventDefault();
        if (phase === 'idle' && e.code === 'Space') {
          handlePlayOrResume();
        } else {
          handleUserStrike('right');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlayOrResume, handleUserStrike, phase]);

  const activeCard =
    previewMeasureIndex !== null
      ? effectiveMeasures[previewMeasureIndex]?.cards[previewBeatIndex]
      : effectiveMeasures[currentMeasureIndex]?.cards[currentBeatIndex];
  const isCharacterResting =
    (phase === 'playing' || previewMeasureIndex !== null) && activeCard?.type === 'rest';

  const effectiveDurationLabel = useMemo(() => {
    if (effectiveMeasures.length === 0) return '0초';
    const last = effectiveMeasures[effectiveMeasures.length - 1];
    const lastC = last.cards[last.cards.length - 1];
    const sec = Math.round((lastC.time + lastC.duration) / tempoRate);
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}분 ${rem > 0 ? `${rem}초` : ''}` : `${rem}초`;
  }, [effectiveMeasures, tempoRate]);

  return (
    <div className="relative min-h-screen bg-[#FBF6EA] text-[#1A2B4B] pb-14 overflow-hidden">
      {/* Playful corner blobs matching reference video */}
      <div className="pointer-events-none fixed -top-24 -left-24 w-64 h-64 rounded-full bg-[#FDE68A]/55 blur-sm" />
      <div className="pointer-events-none fixed -top-16 -right-16 w-56 h-56 rounded-full bg-[#BFDBFE]/45 blur-sm" />
      <div className="pointer-events-none fixed -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#BBF7D0]/45 blur-sm" />
      <div className="pointer-events-none fixed -bottom-20 -right-20 w-72 h-72 rounded-full bg-[#A5F3FC]/45 blur-sm" />

      <div className="relative z-10 max-w-5xl mx-auto px-4 pt-5 sm:pt-7 space-y-5">
        {/* Top Brand & Song Header */}
        <header className="flex flex-col items-center text-center">
          <BrandLogo />
          {chart && (
            <div className="mt-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1A2B4B]">
                {chart.title}
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] font-medium">
                {chart.composer} · {Math.round(chart.bpm * tempoRate)} BPM
                {tempoRate !== 1 && ` (${tempoRate.toFixed(2).replace(/\.00$/, '')}x)`} ·{' '}
                {effectiveMeasures.length}마디 ({effectiveDurationLabel})
              </p>
            </div>
          )}
        </header>

        {/* Main Practice Stage Card */}
        <section className="relative bg-[#FCF9F2]/95 border-2 border-[#E7DFC8] rounded-[32px] p-4 sm:p-6 shadow-[0_12px_36px_rgba(26,43,75,0.08)]">
          {/* Practice Mode & Playback Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 pb-3 border-b border-[#EFE8D6]">
            {/* Practice Mode Switcher */}
            <div className="flex items-center gap-1 bg-[#F2EBDA] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPracticeMode('guide')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  practiceMode === 'guide'
                    ? 'bg-white text-[#1A2B4B] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1A2B4B]'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-[#3B82F6]" />
                가이드 모드
              </button>
              <button
                type="button"
                onClick={() => setPracticeMode('play')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  practiceMode === 'play'
                    ? 'bg-white text-[#1A2B4B] shadow-sm'
                    : 'text-[#64748B] hover:text-[#1A2B4B]'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5 text-[#F07B3F]" />
                직접 치기 모드
              </button>
            </div>

            {/* Playback & Export Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStickAssistSound((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  stickAssistSound
                    ? 'bg-[#FFF5E6] border-[#F29C38] text-[#B45309]'
                    : 'bg-white border-[#DFD8C5] text-[#64748B]'
                }`}
                title="음표마다 박자 스틱 가이드음 듣기"
              >
                {stickAssistSound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                스틱음 {stickAssistSound ? 'ON' : 'OFF'}
              </button>

              {phase === 'playing' ? (
                <button
                  type="button"
                  onClick={handlePause}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#1A2B4B] hover:bg-[#2A3F66] text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  일시정지
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!chart || isLoadingSong || isExportingVideo}
                  onClick={handlePlayOrResume}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#F07B3F] hover:bg-[#DF6A2F] disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {phase === 'paused' ? '계속 재생' : '연습 시작'}
                </button>
              )}

              <button
                type="button"
                disabled={!chart || isExportingVideo}
                onClick={resetPlaybackState}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[#F5EFE0] disabled:opacity-50 border border-[#DFD8C5] text-xs font-bold text-[#475569] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                처음으로
              </button>

              <button
                type="button"
                disabled={!chart || isLoadingSong || isExportingVideo}
                onClick={() => {
                  stopPreview();
                  resetPlaybackState();
                  setIsEditingRhythm((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  isEditingRhythm
                    ? 'bg-[#FFF3DB] border-[#F59E0B] text-[#B45309]'
                    : 'bg-white hover:bg-[#F5EFE0] border-[#DFD8C5] text-[#475569]'
                }`}
                title="리듬 카드를 클릭해 음표/쉼표/강세를 직접 수정합니다"
              >
                <Pencil className="w-3.5 h-3.5" />
                리듬 편집
              </button>

              <div className="inline-flex items-center rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-0.5">
                <button
                  type="button"
                  disabled={isExportingVideo}
                  onClick={() => setVideoOrientation('portrait')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    videoOrientation === 'portrait'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#1E3A8A]'
                  }`}
                  title="세로 9:16 쇼츠 포맷 (720×1280)"
                >
                  세로
                </button>
                <button
                  type="button"
                  disabled={isExportingVideo}
                  onClick={() => setVideoOrientation('landscape')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    videoOrientation === 'landscape'
                      ? 'bg-white text-[#1E3A8A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#1E3A8A]'
                  }`}
                  title="가로 16:9 와이드 포맷 (1280×720)"
                >
                  가로
                </button>
                <button
                  type="button"
                  disabled={!chart || isLoadingSong || isExportingVideo}
                  onClick={() => void handleExportVideo()}
                  className="ml-0.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer"
                  title="선택한 길이, 포맷, 페이드아웃이 적용된 리듬 영상을 저장합니다"
                >
                  <Video className="w-3.5 h-3.5" />
                  동영상 저장
                </button>
              </div>
            </div>
          </div>

          {/* Song Duration & Tempo Selector Bar */}
          <div className="space-y-2.5 mb-4 pb-3 border-b border-[#EFE8D6] text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-bold text-[#475569] mr-1">
                  <Clock className="w-3.5 h-3.5 text-[#F07B3F]" />
                  노래 길이
                </span>
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={isExportingVideo}
                    onClick={() => handleChangeDuration(opt.value)}
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                      durationLimitSec === opt.value
                        ? 'bg-[#1A2B4B] text-white border-[#1A2B4B]'
                        : 'bg-white text-[#475569] border-[#DFD8C5] hover:bg-[#F5EFE0]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-medium text-[#64748B]">
                종료 3초 전 자동 페이드아웃 적용
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-bold text-[#475569] mr-1">
                  <Gauge className="w-3.5 h-3.5 text-[#3B82F6]" />
                  템포 속도
                </span>
                {TEMPO_PRESETS.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    disabled={isExportingVideo}
                    onClick={() => setTempoRate(rate)}
                    className={`px-2.5 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                      Math.abs(tempoRate - rate) < 0.001
                        ? 'bg-[#3B82F6] text-white border-[#2563EB]'
                        : 'bg-white text-[#475569] border-[#DFD8C5] hover:bg-[#F5EFE0]'
                    }`}
                  >
                    {rate === 1.0 ? '1.0x (원속)' : `${rate}x`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 min-w-[200px]">
                <input
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  disabled={isExportingVideo}
                  value={tempoRate}
                  onChange={(e) => setTempoRate(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-[#3B82F6] cursor-pointer"
                  aria-label="템포 미세 조절"
                />
                <span className="font-bold text-[#1A2B4B] tabular-nums">
                  {tempoRate.toFixed(2)}x
                  {chart ? ` · ${Math.round(chart.bpm * tempoRate)} BPM` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Video Export Progress Banner */}
          {isExportingVideo && (
            <div className="mb-4 p-3.5 rounded-2xl bg-[#EFF6FF] border-2 border-[#BFDBFE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#1E3A8A]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {exportStatusText}
                  </span>
                  <span>{exportProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white overflow-hidden">
                  <div
                    className="h-full bg-[#3B82F6] transition-all duration-150"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => exportAbortRef.current?.abort()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#BFDBFE] text-xs font-bold text-[#1E3A8A] hover:bg-blue-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                취소
              </button>
            </div>
          )}

          {/* Export Notice Banner */}
          {noticeMsg && !isExportingVideo && (
            <div className="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center justify-between gap-2">
              <span>{noticeMsg}</span>
              <button
                type="button"
                onClick={() => setNoticeMsg(null)}
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Interactive Score Banner (Play mode only) */}
          {practiceMode === 'play' && phase !== 'finished' && (
            <div className="flex items-center justify-center gap-4 text-xs font-bold mb-2 bg-white/80 border border-[#E7DFC8] rounded-full py-1.5 px-4 w-fit mx-auto">
              <span className="text-[#F07B3F]">COMBO {stats.combo}</span>
              <span className="text-emerald-600">PERFECT {stats.perfect}</span>
              <span className="text-amber-600">GOOD {stats.good}</span>
              <span className="text-slate-400">MISS {stats.miss}</span>
            </div>
          )}

          {/* Loading State */}
          {isLoadingSong && (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-9 h-9 text-[#F07B3F] animate-spin" />
              <p className="font-bold text-sm text-[#1A2B4B]">
                음악의 박자와 리듬 카드를 준비하고 있어요...
              </p>
            </div>
          )}

          {/* Rhythm Editor Panel OR Teleprompter Board OR Celebration */}
          {!isLoadingSong && chart && (
            <>
              {isEditingRhythm ? (
                <RhythmEditorPanel
                  measures={effectiveMeasures}
                  isModified={editedMeasures !== null}
                  beatShiftHalfSteps={beatShiftHalfSteps}
                  previewMeasureIndex={previewMeasureIndex}
                  previewBeatIndex={previewBeatIndex}
                  onShiftHalfBeat={handleShiftHalfBeat}
                  onResetShift={handleResetShift}
                  onTogglePreviewMeasure={handleTogglePreviewMeasure}
                  onUpdateCard={handleUpdateCard}
                  onCopyToNext={handleCopyMeasureToNext}
                  onResetToOriginal={handleResetEdits}
                  onClose={() => {
                    stopPreview();
                    setIsEditingRhythm(false);
                  }}
                />
              ) : phase === 'finished' ? (
                <CelebrationOverlay
                  mode={practiceMode}
                  stats={stats}
                  onReplay={handlePlayOrResume}
                />
              ) : (
                <RhythmBoard
                  measures={effectiveMeasures}
                  currentMeasureIndex={currentMeasureIndex}
                  currentBeatIndex={currentBeatIndex}
                  beatProgress={beatProgress}
                  phase={phase}
                  countInStep={countInStep}
                  countInPrompt={chart.countInPrompt}
                />
              )}

              {/* Bottom Character Stage */}
              <div className="relative mt-4 pt-2 flex flex-col items-center">
                {/* Floating Hit Feedback Badges (Play Mode) */}
                <div className="relative h-6 w-full max-w-[300px] pointer-events-none">
                  {feedbacks.map((fb) => (
                    <span
                      key={fb.id}
                      className={`absolute bottom-0 font-display text-sm font-extrabold animate-hit-burst ${
                        fb.hand === 'left' ? 'left-8' : 'right-8'
                      } ${fb.judgment === 'PERFECT' ? 'text-emerald-600' : 'text-amber-500'}`}
                    >
                      {fb.judgment}!
                    </span>
                  ))}
                </div>

                <RhythmCharacter
                  characterId={characterId}
                  leftStrike={leftStrike}
                  rightStrike={rightStrike}
                  isResting={isCharacterResting}
                  isCelebrating={phase === 'finished'}
                />

                {/* Play Mode Tactile Drum Pads & Keyboard Hint */}
                {practiceMode === 'play' && phase !== 'finished' && (
                  <div className="mt-3 w-full max-w-[360px] space-y-2">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onPointerDown={() => handleUserStrike('left')}
                        className="py-3 rounded-2xl bg-[#FFF3DB] active:bg-[#FDE0A6] border-2 border-[#F59E0B] font-display font-bold text-sm text-[#92400E] shadow-sm active:scale-95 transition-transform cursor-pointer select-none"
                      >
                        왼손 스틱 (J / ←)
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => handleUserStrike('right')}
                        className="py-3 rounded-2xl bg-[#E2FBF7] active:bg-[#B8F4EB] border-2 border-[#14B8A6] font-display font-bold text-sm text-[#115E59] shadow-sm active:scale-95 transition-transform cursor-pointer select-none"
                      >
                        오른손 스틱 (K / Space)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Hidden HTML5 Audio element for Preset & Uploaded MP3s */}
          <audio
            ref={audioRef}
            src={chart?.audioUrl ?? undefined}
            onEnded={finishTrack}
            className="hidden"
          />

          {/* Compact YouTube Video Player + Sync Fine-Tuning when playing YouTube */}
          {chart?.youtubeId && (
            <div className="mt-5 pt-4 border-t border-[#EFE8D6] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="w-full sm:w-56 aspect-video rounded-2xl overflow-hidden border-2 border-[#E2DAC6] bg-black shrink-0">
                <div ref={ytContainerRef} className="w-full h-full" />
              </div>
              <div className="flex-1 w-full space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#475569]">
                  <span className="inline-flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#F07B3F]" />
                    유튜브 박자 싱크 미세 조정
                  </span>
                  <span className="text-[#F07B3F]">
                    {syncOffsetMs > 0 ? `+${syncOffsetMs}` : syncOffsetMs} ms
                  </span>
                </div>
                <input
                  type="range"
                  min={-350}
                  max={350}
                  step={10}
                  value={syncOffsetMs}
                  onChange={(e) => setSyncOffsetMs(Number(e.target.value))}
                  className="w-full accent-[#F07B3F] cursor-pointer"
                />
                <p className="text-[11px] text-[#64748B]">
                  영상 소리와 카드가 약간 어긋난다면 슬라이더로 박자를 즉시 맞출 수 있어요.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Song Picker & Character Picker Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7">
            <SongPicker
              presets={presets}
              activeSongId={chart?.id ?? null}
              difficulty={difficulty}
              isLoading={isLoadingSong}
              errorMsg={errorMsg}
              onSelectDifficulty={handleChangeDifficulty}
              onSelectPreset={(id) => void loadPresetChart(id, difficulty)}
              onAnalyzeYoutube={(url) => void handleAnalyzeYoutube(url)}
              onUploadAudio={(file) => void handleUploadAudio(file)}
            />
          </div>
          <div className="lg:col-span-5">
            <CharacterSelector
              selectedId={characterId}
              onSelect={setCharacterId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
