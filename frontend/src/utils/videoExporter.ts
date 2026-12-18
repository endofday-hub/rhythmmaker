import type { BeatCard, CharacterId, Measure, RhythmChart } from '../types/rhythm';
import { CHARACTER_OPTIONS } from '../components/characters/RhythmCharacter';

export type VideoOrientation = 'portrait' | 'landscape';

export interface VideoExportOptions {
  chart: RhythmChart;
  effectiveMeasures: Measure[];
  characterId: CharacterId;
  stickAssistSound: boolean;
  orientation?: VideoOrientation;
  tempoRate?: number;
  fadeDurationSec?: number;
  onProgress?: (percent: number, label: string) => void;
  signal?: AbortSignal;
}

export interface VideoExportResult {
  filename: string;
  hadAudioTrack: boolean;
}

function pickSupportedMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  const candidates: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const item of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(item.mime)) {
      return { mimeType: item.mime, ext: item.ext };
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function scheduleMetronomeClick(
  ctx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  when: number,
  beatNumber: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(beatNumber === 1 ? 1046.5 : 784, when);
  osc.frequency.exponentialRampToValueAtTime(beatNumber === 1 ? 520 : 420, when + 0.06);
  gain.gain.setValueAtTime(0.32, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + 0.09);
}

function scheduleStickTap(
  ctx: AudioContext,
  dest: MediaStreamAudioDestinationNode,
  when: number,
  hand: 'left' | 'right' | 'both',
  accent: boolean
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const baseFreq = hand === 'left' ? 740 : hand === 'right' ? 880 : 640;
  osc.frequency.setValueAtTime(accent ? baseFreq * 1.15 : baseFreq, when);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, when + 0.055);
  gain.gain.setValueAtTime(accent ? 0.34 : 0.22, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + 0.065);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(when);
  osc.stop(when + 0.07);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawNoteSymbol(
  ctx: CanvasRenderingContext2D,
  card: BeatCard,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (card.type === 'quarter') {
    ctx.save();
    ctx.translate(cx - size * 0.06, cy + size * 0.16);
    ctx.rotate(-0.38);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.15, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillRect(cx + size * 0.04, cy - size * 0.36, size * 0.075, size * 0.52);
  } else if (card.type === 'eighth_pair') {
    const beamY = cy - size * 0.33;
    ctx.fillRect(cx - size * 0.18, beamY, size * 0.47, size * 0.09);
    // Left stem + head
    ctx.fillRect(cx - size * 0.18, beamY, size * 0.07, size * 0.5);
    ctx.save();
    ctx.translate(cx - size * 0.24, cy + size * 0.17);
    ctx.rotate(-0.38);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.135, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Right stem + head
    ctx.fillRect(cx + size * 0.22, beamY, size * 0.07, size * 0.5);
    ctx.save();
    ctx.translate(cx + size * 0.16, cy + size * 0.17);
    ctx.rotate(-0.38);
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.135, size * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Quarter rest zigzag
    ctx.lineWidth = Math.max(3, size * 0.075);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.05, cy - size * 0.32);
    ctx.lineTo(cx + size * 0.1, cy - size * 0.14);
    ctx.lineTo(cx - size * 0.08, cy + size * 0.02);
    ctx.lineTo(cx + size * 0.08, cy + size * 0.17);
    ctx.quadraticCurveTo(cx - size * 0.14, cy + size * 0.22, cx + size * 0.02, cy + size * 0.36);
    ctx.stroke();
  }

  if (card.accent) {
    const bx = cx + size * 0.36;
    const by = cy + size * 0.36;
    const outerR = size * 0.2;
    const innerR = size * 0.1;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = bx + Math.cos(angle) * r;
      const py = by + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#F15A3B';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1A2B4B';
    ctx.stroke();
  }

  ctx.restore();
}

function drawCardRow(
  ctx: CanvasRenderingContext2D,
  measure: Measure,
  centerX: number,
  topY: number,
  cardSize: number,
  gap: number,
  depth: 0 | 1 | 2,
  activeBeatIdx: number,
  isPlaying: boolean
) {
  const totalWidth = cardSize * 4 + gap * 3;
  const startX = centerX - totalWidth / 2;

  ctx.save();
  if (depth === 1) ctx.globalAlpha = 0.68;
  if (depth === 2) ctx.globalAlpha = 0.38;

  measure.cards.forEach((card, idx) => {
    const x = startX + idx * (cardSize + gap);
    const isRest = card.type === 'rest';
    const isActive = depth === 0 && isPlaying && idx === activeBeatIdx;
    const isPlayed = depth === 0 && isPlaying && idx < activeBeatIdx;

    const bg = isRest
      ? isActive
        ? '#DCE7FA'
        : '#E6ECF5'
      : isActive
        ? '#FFF9EB'
        : '#FFFFFF';

    const border = isActive ? (isRest ? '#7FA3F2' : '#F29C38') : '#D7DEE8';
    const noteColor =
      depth === 0 && (isActive || isPlayed)
        ? isRest
          ? '#6D8CE8'
          : '#F07B3F'
        : depth === 0
          ? '#1A2B4B'
          : depth === 1
            ? '#4B5B76'
            : '#8B98AD';

    roundRectPath(ctx, x, topY, cardSize, cardSize, 20);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = isActive ? 4.5 : 2.5;
    ctx.strokeStyle = border;
    ctx.stroke();

    drawNoteSymbol(ctx, card, x + cardSize / 2, topY + cardSize / 2, cardSize * 0.72, noteColor);
  });

  ctx.restore();
}

function drawCharacterCanvas(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  cx: number,
  baseY: number,
  leftStrike: boolean,
  rightStrike: boolean,
  isCelebrating: boolean,
  isResting: boolean
) {
  const opt = CHARACTER_OPTIONS.find((c) => c.id === characterId) ?? CHARACTER_OPTIONS[0];
  ctx.save();
  ctx.translate(cx, baseY);

  // Shadow
  ctx.fillStyle = '#E6DEC8';
  ctx.beginPath();
  ctx.ellipse(0, 12, 118, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1A2B4B';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Body & Head by characterId
  if (characterId === 'nutcracker') {
    roundRectPath(ctx, -46, -210, 92, 52, 10);
    ctx.fillStyle = '#2B59C3';
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, -54, -166, 108, 12, 6);
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, -42, -154, 84, 62, 16);
    ctx.fillStyle = '#FDE2C8';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1A2B4B';
    ctx.beginPath();
    ctx.arc(-20, -132, 4.5, 0, Math.PI * 2);
    ctx.arc(20, -132, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Jacket
    ctx.beginPath();
    ctx.moveTo(-50, -88);
    ctx.lineTo(50, -88);
    ctx.lineTo(58, -10);
    ctx.lineTo(-58, -10);
    ctx.closePath();
    ctx.fillStyle = '#E14D43';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(-9, -88, 18, 78);
    ctx.strokeRect(-9, -88, 18, 78);
  } else if (characterId === 'cat') {
    // Ears
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.moveTo(-48, -142);
    ctx.lineTo(-55, -192);
    ctx.lineTo(-18, -162);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(48, -142);
    ctx.lineTo(55, -192);
    ctx.lineTo(18, -162);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Head
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath();
    ctx.ellipse(0, -128, 54, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1A2B4B';
    ctx.beginPath();
    ctx.arc(-22, -130, 5, 0, Math.PI * 2);
    ctx.arc(22, -130, 5, 0, Math.PI * 2);
    ctx.fill();
    // Body
    roundRectPath(ctx, -50, -84, 100, 74, 18);
    ctx.fillStyle = '#14B8A6';
    ctx.fill();
    ctx.stroke();
  } else if (characterId === 'robot') {
    ctx.beginPath();
    ctx.moveTo(0, -172);
    ctx.lineTo(0, -196);
    ctx.stroke();
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(0, -200, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, -52, -172, 104, 80, 20);
    ctx.fillStyle = '#93C5FD';
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, -38, -158, 76, 48, 12);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(-18, -135, 7, 0, Math.PI * 2);
    ctx.arc(18, -135, 7, 0, Math.PI * 2);
    ctx.fill();
    roundRectPath(ctx, -52, -88, 104, 78, 16);
    ctx.fillStyle = '#60A5FA';
    ctx.fill();
    ctx.stroke();
  } else {
    // Bear
    ctx.fillStyle = '#B47B56';
    ctx.beginPath();
    ctx.arc(-44, -166, 17, 0, Math.PI * 2);
    ctx.arc(44, -166, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C68B59';
    ctx.beginPath();
    ctx.ellipse(0, -130, 54, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FDE2C8';
    ctx.beginPath();
    ctx.ellipse(0, -118, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1A2B4B';
    ctx.beginPath();
    ctx.arc(-22, -136, 5, 0, Math.PI * 2);
    ctx.arc(22, -136, 5, 0, Math.PI * 2);
    ctx.fill();
    roundRectPath(ctx, -50, -86, 100, 76, 18);
    ctx.fillStyle = '#6366F1';
    ctx.fill();
    ctx.stroke();
  }

  // Arms & Sticks
  const leftDeg = isCelebrating ? -52 : isResting ? -18 : leftStrike ? 18 : -10;
  const rightDeg = isCelebrating ? 52 : isResting ? 18 : rightStrike ? -18 : 10;

  ctx.save();
  ctx.translate(-52, -72);
  ctx.rotate((leftDeg * Math.PI) / 180);
  roundRectPath(ctx, -28, -4, 34, 16, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(-24, 6);
  ctx.rotate(-0.62);
  roundRectPath(ctx, -6, -4, 12, 56, 6);
  ctx.fillStyle = opt.stickLeftColor;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.save();
  ctx.translate(52, -72);
  ctx.rotate((rightDeg * Math.PI) / 180);
  roundRectPath(ctx, -6, -4, 34, 16, 8);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.translate(24, 6);
  ctx.rotate(0.62);
  roundRectPath(ctx, -6, -4, 12, 56, 6);
  ctx.fillStyle = opt.stickRightColor;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Horizontal percussion bar
  roundRectPath(ctx, -118, -4, 236, 15, 7.5);
  ctx.fillStyle = '#D9A354';
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export async function exportRhythmVideo(
  options: VideoExportOptions
): Promise<VideoExportResult> {
  const {
    chart,
    effectiveMeasures,
    characterId,
    stickAssistSound,
    orientation = 'portrait',
    tempoRate = 1.0,
    fadeDurationSec = 3.0,
    onProgress,
    signal,
  } = options;
  const isLandscape = orientation === 'landscape';
  const safeTempo = Math.max(0.5, Math.min(2.0, tempoRate));

  if (effectiveMeasures.length === 0) {
    throw new Error('내보낼 리듬 마디가 없습니다.');
  }

  onProgress?.(3, '오디오 및 녹화 장치 준비 중...');

  const beatSec = 60 / Math.max(40, chart.bpm * safeTempo);
  const countInTotalSec = 4 * beatSec;
  const lastM = effectiveMeasures[effectiveMeasures.length - 1];
  const lastC = lastM.cards[lastM.cards.length - 1];
  const sourceMusicEndSec = lastC.time + lastC.duration;
  const musicDurationSec = sourceMusicEndSec / safeTempo;
  const celebrationSec = 2.2;
  const totalSec = countInTotalSec + musicDurationSec + celebrationSec;

  // Build hit events
  const events: Array<{ time: number; hand: 'left' | 'right' | 'both'; accent: boolean }> = [];
  effectiveMeasures.forEach((m) => {
    m.cards.forEach((c, idx) => {
      if (c.type === 'rest') return;
      const baseTime = Math.max(0, c.time);
      if (c.type === 'quarter') {
        events.push({
          time: baseTime,
          hand: c.hand === 'both' ? 'both' : idx % 2 === 0 ? 'left' : 'right',
          accent: c.accent,
        });
      } else {
        events.push({ time: baseTime, hand: 'left', accent: false });
        events.push({ time: baseTime + c.duration * 0.5, hand: 'right', accent: c.accent });
      }
    });
  });

  // Prepare Web Audio mixer
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  const dest = audioCtx.createMediaStreamDestination();

  let decodedBuffer: AudioBuffer | null = null;
  if (chart.audioUrl) {
    try {
      onProgress?.(8, '음원 파일 디코딩 중...');
      const resp = await fetch(chart.audioUrl);
      if (resp.ok) {
        const arr = await resp.arrayBuffer();
        decodedBuffer = await audioCtx.decodeAudioData(arr);
      }
    } catch {
      decodedBuffer = null;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = isLandscape ? 1280 : 720;
  canvas.height = isLandscape ? 720 : 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    await audioCtx.close();
    throw new Error('캔버스 2D 컨텍스트를 초기화할 수 없습니다.');
  }

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const { mimeType, ext } = pickSupportedMimeType();
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Schedule all audio right before recording begins
  const audioBaseTime = audioCtx.currentTime + 0.12;
  for (let b = 1; b <= 4; b++) {
    scheduleMetronomeClick(audioCtx, dest, audioBaseTime + (b - 1) * beatSec, b);
  }

  if (decodedBuffer) {
    const src = audioCtx.createBufferSource();
    src.buffer = decodedBuffer;
    src.playbackRate.value = safeTempo;
    const gain = audioCtx.createGain();
    const musicStart = audioBaseTime + countInTotalSec;
    const musicEnd = musicStart + musicDurationSec;
    const fadeStart = Math.max(musicStart, musicEnd - Math.min(fadeDurationSec, musicDurationSec * 0.45));

    gain.gain.setValueAtTime(1.0, musicStart);
    gain.gain.setValueAtTime(1.0, fadeStart);
    gain.gain.linearRampToValueAtTime(0.0, musicEnd);

    src.connect(gain);
    gain.connect(dest);
    src.start(musicStart, 0);
    src.stop(musicEnd + 0.05);
  }

  if (stickAssistSound || !decodedBuffer) {
    events.forEach((ev) => {
      scheduleStickTap(audioCtx, dest, audioBaseTime + countInTotalSec + ev.time / safeTempo, ev.hand, ev.accent);
    });
  }

  // Confetti seeds for celebration frames
  const confettiSeeds = Array.from({ length: 46 }, (_, i) => ({
    x: ((i * 97) % (canvas.width - 40)) + 20,
    speed: 140 + ((i * 41) % 180),
    offset: (i * 29) % 240,
    color: ['#F06449', '#F59E0B', '#14B8A6', '#3B82F6', '#EC4899'][i % 5],
  }));

  return await new Promise<VideoExportResult>((resolve, reject) => {
    let rafId = 0;
    let cancelled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      videoStream.getTracks().forEach((t) => t.stop());
      void audioCtx.close();
    };

    const onAbort = () => {
      cancelled = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      cleanup();
      reject(new Error('동영상 저장이 취소되었습니다.'));
    };

    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.onstop = () => {
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      if (cancelled) return;

      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const safeTitle = chart.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 40) || 'rhythm';
      const orientTag = isLandscape ? '가로' : '세로';
      const filename = `리듬메이커_${safeTitle}_${orientTag}.${ext}`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      onProgress?.(100, '동영상 저장 완료!');
      resolve({ filename, hadAudioTrack: Boolean(decodedBuffer) });
    };

    recorder.onerror = () => {
      cleanup();
      reject(new Error('동영상 녹화 중 오류가 발생했습니다.'));
    };

    recorder.start(250);
    const startWall = performance.now();

    const drawLoop = () => {
      if (cancelled) return;
      const elapsedSec = (performance.now() - startWall) / 1000;
      const pct = Math.min(99, Math.round((elapsedSec / totalSec) * 100));

      // Background
      ctx.fillStyle = '#FBF6EA';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Corner decorative pastel blobs
      ctx.fillStyle = 'rgba(253, 230, 138, 0.6)';
      ctx.beginPath();
      ctx.arc(30, 40, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(191, 219, 254, 0.55)';
      ctx.beginPath();
      ctx.arc(canvas.width - 30, 90, 95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(165, 243, 252, 0.5)';
      ctx.beginPath();
      ctx.arc(canvas.width - 50, canvas.height - 50, 125, 0, Math.PI * 2);
      ctx.fill();

      // Header branding: 리듬 메이커
      ctx.textAlign = 'center';
      ctx.font = isLandscape ? '800 30px "Noto Sans KR", sans-serif' : '800 36px "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#1A2B4B';
      ctx.fillText('리듬 메이커', canvas.width / 2, isLandscape ? 54 : 108);

      ctx.font = isLandscape ? '700 24px "Noto Sans KR", sans-serif' : '700 26px "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#1A2B4B';
      const maxTitleLen = isLandscape ? 46 : 30;
      const displayTitle =
        chart.title.length > maxTitleLen ? `${chart.title.slice(0, maxTitleLen - 1)}…` : chart.title;
      ctx.fillText(displayTitle, canvas.width / 2, isLandscape ? 92 : 158);

      ctx.font = isLandscape ? '500 18px "Noto Sans KR", sans-serif' : '500 20px "Noto Sans KR", sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.fillText(
        `${chart.composer} · ${Math.round(chart.bpm * safeTempo)} BPM`,
        canvas.width / 2,
        isLandscape ? 122 : 192
      );

      const isCountIn = elapsedSec < countInTotalSec;
      const isFinished = elapsedSec >= countInTotalSec + musicDurationSec;
      const mediaT = Math.max(0, elapsedSec - countInTotalSec) * safeTempo;

      let curMeasure = 0;
      let curBeat = 0;
      let beatProg = 0;
      let leftStrike = false;
      let rightStrike = false;

      if (!isCountIn && !isFinished) {
        onProgress?.(pct, `동영상 녹화 중... (${pct}%)`);
        for (let m = 0; m < effectiveMeasures.length; m++) {
          const cards = effectiveMeasures[m].cards;
          const mStart = cards[0].time;
          const mEnd = cards[cards.length - 1].time + cards[cards.length - 1].duration;
          if (mediaT < mStart) {
            curMeasure = m;
            break;
          }
          if (mediaT >= mStart && mediaT < mEnd) {
            curMeasure = m;
            for (let b = 0; b < cards.length; b++) {
              if (mediaT >= cards[b].time && mediaT < cards[b].time + cards[b].duration) {
                curBeat = b;
                beatProg = (mediaT - cards[b].time) / Math.max(0.05, cards[b].duration);
                break;
              }
            }
            break;
          }
          curMeasure = m;
          curBeat = 3;
          beatProg = 1;
        }

        for (const ev of events) {
          const delta = mediaT - ev.time;
          if (delta >= 0 && delta <= 0.11) {
            if (ev.hand === 'left' || ev.hand === 'both') leftStrike = true;
            if (ev.hand === 'right' || ev.hand === 'both') rightStrike = true;
          }
        }
      } else if (isCountIn) {
        onProgress?.(pct, '카운트인 녹화 중...');
      } else {
        onProgress?.(pct, '피날레 장면 마무리 중...');
      }

      const boardCenterX = isLandscape ? 430 : canvas.width / 2;
      const charCenterX = isLandscape ? 1020 : canvas.width / 2;
      const charBaseY = isLandscape ? 570 : 1120;

      if (isFinished) {
        // Draw Bravo + confetti
        const finElapsed = elapsedSec - (countInTotalSec + musicDurationSec);
        confettiSeeds.forEach((c) => {
          const py = ((c.offset + finElapsed * c.speed) % (canvas.height - 160)) + 80;
          ctx.fillStyle = c.color;
          ctx.fillRect(c.x, py, 12, 8);
        });
        ctx.font = '800 76px "Noto Sans KR", sans-serif';
        ctx.fillStyle = '#1A2B4B';
        ctx.fillText('Bravo!', boardCenterX, isLandscape ? 410 : 520);
      } else {
        const row0 = effectiveMeasures[curMeasure];
        const row1 = effectiveMeasures[curMeasure + 1];
        const row2 = effectiveMeasures[curMeasure + 2];

        const cardSize = isLandscape ? 136 : 132;
        const gap = isLandscape ? 18 : 18;
        const row0Top = isLandscape ? 196 : 310;

        // Bouncing ball when playing
        if (!isCountIn && row0) {
          const totalW = cardSize * 4 + gap * 3;
          const startX = boardCenterX - totalW / 2;
          const x0 = startX + curBeat * (cardSize + gap) + cardSize / 2;
          const x1 =
            curBeat < 3
              ? startX + (curBeat + 1) * (cardSize + gap) + cardSize / 2
              : startX + cardSize / 2;
          const bx = x0 + (x1 - x0) * beatProg;
          const by = row0Top - 22 - Math.sin(Math.PI * beatProg) * 34;

          ctx.fillStyle = '#F06449';
          ctx.strokeStyle = '#1A2B4B';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(bx, by, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        if (row0) {
          drawCardRow(ctx, row0, boardCenterX, row0Top, cardSize, gap, 0, curBeat, !isCountIn);
        }

        if (isCountIn) {
          const step = Math.min(4, Math.floor(elapsedSec / beatSec) + 1);
          ctx.font = '700 32px "Noto Sans KR", sans-serif';
          ctx.fillStyle = '#1A2B4B';
          ctx.fillText(chart.countInPrompt, boardCenterX, isLandscape ? 430 : 535);

          for (let n = 1; n <= 4; n++) {
            const cx = boardCenterX + (n - 2.5) * 86;
            const cy = isLandscape ? 510 : 615;
            ctx.beginPath();
            ctx.arc(cx, cy, n === step ? 32 : 28, 0, Math.PI * 2);
            ctx.fillStyle = n <= step ? '#F59E0B' : '#FFFFFF';
            ctx.fill();
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#1A2B4B';
            ctx.stroke();

            ctx.font = '800 28px "Noto Sans KR", sans-serif';
            ctx.fillStyle = '#1A2B4B';
            ctx.fillText(String(n), cx, cy + 10);
          }
        } else {
          if (row1) {
            drawCardRow(
              ctx,
              row1,
              boardCenterX,
              row0Top + (isLandscape ? 162 : 158),
              isLandscape ? 124 : 120,
              16,
              1,
              0,
              false
            );
          }
          if (row2) {
            drawCardRow(
              ctx,
              row2,
              boardCenterX,
              row0Top + (isLandscape ? 308 : 302),
              isLandscape ? 112 : 108,
              14,
              2,
              0,
              false
            );
          }
        }
      }

      const isResting =
        !isCountIn &&
        !isFinished &&
        effectiveMeasures[curMeasure]?.cards[curBeat]?.type === 'rest';

      drawCharacterCanvas(
        ctx,
        characterId,
        charCenterX,
        charBaseY,
        leftStrike,
        rightStrike,
        isFinished,
        isResting
      );

      if (elapsedSec >= totalSec) {
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);
  });
}
