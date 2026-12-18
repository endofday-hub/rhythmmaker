from __future__ import annotations

import os
import re
import tempfile
from pathlib import Path
from typing import Any

import numpy as np

from models import BeatCard, DifficultyType, Measure, RhythmChart

YOUTUBE_ID_PATTERNS = [
    re.compile(r"(?:v=|/v/|/embed/|/shorts/|youtu\.be/)([A-Za-z0-9_-]{11})"),
    re.compile(r"^([A-Za-z0-9_-]{11})$"),
]


def extract_youtube_id(url: str) -> str:
    """Extract an 11-character YouTube video ID from standard, short, or shorts URLs."""
    cleaned = url.strip()
    for pattern in YOUTUBE_ID_PATTERNS:
        match = pattern.search(cleaned)
        if match:
            return match.group(1)
    raise ValueError("올바른 유튜브 링크를 입력해 주세요.")


def _normalize_tempo(tempo: float) -> float:
    """Keep detected BPM inside a comfortable rhythm-card practice range (72..156)."""
    if tempo <= 0:
        return 108.0
    while tempo < 72.0:
        tempo *= 2.0
    while tempo > 156.0:
        tempo /= 2.0
    return round(float(tempo), 1)


def _alternating_hand(step_index: int) -> str:
    return "left" if step_index % 2 == 0 else "right"


def _smooth_measure_pattern(
    cards: list[BeatCard],
    measure_idx: int,
    difficulty: DifficultyType,
) -> list[BeatCard]:
    """Tidy raw beat classifications into readable pedagogical 4-beat phrases."""
    types = [c.type for c in cards]

    # Avoid awkward isolated single rest surrounded by eighth pairs in easy/medium mode
    if difficulty in ("easy", "medium"):
        for i in range(4):
            if types[i] == "rest":
                prev_t = types[i - 1] if i > 0 else None
                next_t = types[i + 1] if i < 3 else None
                if prev_t == "eighth_pair" and next_t == "eighth_pair":
                    types[i] = "quarter"

    # Easy mode: limit to at most 2 eighth-note cards per measure
    if difficulty == "easy":
        eighth_positions = [i for i, t in enumerate(types) if t == "eighth_pair"]
        for pos in eighth_positions[2:]:
            types[pos] = "quarter"

    # Every 4th measure (phrase cadence), end softly or with a strong anchor beat
    if measure_idx % 4 == 3 and types[3] == "eighth_pair" and difficulty != "hard":
        types[3] = "quarter"

    updated: list[BeatCard] = []
    for i, card in enumerate(cards):
        t = types[i]
        hand = "none" if t == "rest" else ("both" if card.accent else _alternating_hand(i))
        updated.append(
            BeatCard(
                type=t,
                accent=card.accent,
                hand=hand,  # type: ignore[arg-type]
                time=card.time,
                duration=card.duration,
            )
        )
    return updated


def analyze_audio_file(
    audio_path: Path,
    *,
    chart_id: str,
    title: str,
    composer: str,
    source_type: str,
    difficulty: DifficultyType = "medium",
    audio_url: str | None = None,
    youtube_id: str | None = None,
    description: str = "",
) -> RhythmChart:
    """Analyze an audio file with librosa and build 4/4 rhythm measures."""
    import librosa

    y, sr = librosa.load(str(audio_path), sr=22050, mono=True)
    duration_sec = float(librosa.get_duration(y=y, sr=sr))
    if duration_sec < 2.0:
        raise ValueError("오디오 길이가 너무 짧아 리듬을 분석할 수 없습니다.")

    hop_length = 512
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop_length)
    rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]

    raw_tempo, beat_frames = librosa.beat.beat_track(
        onset_envelope=onset_env,
        sr=sr,
        hop_length=hop_length,
        units="frames",
    )
    tempo_val = float(np.atleast_1d(raw_tempo)[0])
    bpm = _normalize_tempo(tempo_val)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop_length)

    # Fallback uniform grid if beat tracker returns too few beats
    beat_period = 60.0 / bpm
    if len(beat_times) < 8:
        first_beat = 0.5
        beat_times = np.arange(first_beat, max(first_beat + 4.0, duration_sec - 0.5), beat_period)
    else:
        # Regularize beat intervals gently when tempo was doubled/halved
        median_dt = float(np.median(np.diff(beat_times)))
        if median_dt > 0:
            if median_dt / beat_period > 1.6:
                # Subdivide detected half-beats
                expanded = []
                for idx in range(len(beat_times) - 1):
                    t0, t1 = float(beat_times[idx]), float(beat_times[idx + 1])
                    expanded.append(t0)
                    expanded.append((t0 + t1) / 2.0)
                expanded.append(float(beat_times[-1]))
                beat_times = np.array(expanded, dtype=float)
            elif beat_period / median_dt > 1.6:
                beat_times = beat_times[::2]

    first_beat_time = float(beat_times[0])
    # Trim to complete 4-beat measures
    usable_beats = (len(beat_times) // 4) * 4
    if usable_beats < 4:
        usable_beats = 4

    # Global energy percentiles for adaptive thresholds
    rms_p25 = float(np.percentile(rms, 25)) if len(rms) else 0.01
    rms_p75 = float(np.percentile(rms, 75)) if len(rms) else 0.1
    onset_p60 = float(np.percentile(onset_env, 60)) if len(onset_env) else 1.0
    onset_p85 = float(np.percentile(onset_env, 85)) if len(onset_env) else 2.0

    # Threshold adjustments by difficulty
    rest_factor = {"easy": 1.15, "medium": 0.95, "hard": 0.75}[difficulty]
    eighth_threshold = {"easy": onset_p85 * 1.05, "medium": onset_p60 * 1.1, "hard": onset_p60 * 0.85}[difficulty]

    measures: list[Measure] = []
    frame_times = librosa.frames_to_time(np.arange(len(onset_env)), sr=sr, hop_length=hop_length)

    for m_idx in range(usable_beats // 4):
        raw_cards: list[BeatCard] = []
        for b_offset in range(4):
            idx = m_idx * 4 + b_offset
            t0 = float(beat_times[idx])
            if idx + 1 < len(beat_times):
                t1 = float(beat_times[idx + 1])
            else:
                t1 = t0 + beat_period
            beat_dur = max(0.25, t1 - t0)

            mask_full = (frame_times >= t0) & (frame_times < t1)
            mask_first = (frame_times >= t0) & (frame_times < t0 + beat_dur * 0.42)
            mask_second = (frame_times >= t0 + beat_dur * 0.42) & (frame_times < t0 + beat_dur * 0.88)

            local_rms = float(np.mean(rms[mask_full])) if np.any(mask_full) else 0.0
            peak_first = float(np.max(onset_env[mask_first])) if np.any(mask_first) else 0.0
            peak_second = float(np.max(onset_env[mask_second])) if np.any(mask_second) else 0.0

            is_quiet = local_rms < max(1e-4, rms_p25 * rest_factor) and peak_first < onset_p60 * 0.75
            if is_quiet:
                note_type = "rest"
            elif peak_second > eighth_threshold and peak_first > onset_p60 * 0.6:
                note_type = "eighth_pair"
            else:
                note_type = "quarter"

            is_accent = local_rms > rms_p75 * 1.25 and peak_first > onset_p85 and b_offset in (0, 2)
            raw_cards.append(
                BeatCard(
                    type=note_type,  # type: ignore[arg-type]
                    accent=is_accent,
                    hand="none" if note_type == "rest" else _alternating_hand(b_offset),  # type: ignore[arg-type]
                    time=round(t0, 4),
                    duration=round(beat_dur, 4),
                )
            )

        smoothed = _smooth_measure_pattern(raw_cards, m_idx, difficulty)
        measures.append(Measure(index=m_idx, cards=smoothed))

    # Ensure finale card has a celebratory accent burst just like the reference video
    if measures:
        last_card = measures[-1].cards[-1]
        if last_card.type == "rest":
            last_card.type = "quarter"
        last_card.accent = True
        last_card.hand = "both"

    return RhythmChart(
        id=chart_id,
        title=title,
        composer=composer,
        sourceType=source_type,  # type: ignore[arg-type]
        audioUrl=audio_url,
        youtubeId=youtube_id,
        bpm=bpm,
        timeSignature="4/4",
        durationSec=round(duration_sec, 2),
        countInBeats=4,
        countInPrompt="스틱을 준비하세요!",
        firstBeatTime=round(first_beat_time, 4),
        difficulty=difficulty,
        description=description,
        measures=measures,
    )


def analyze_youtube_url(
    url: str,
    difficulty: DifficultyType = "medium",
) -> RhythmChart:
    """Download YouTube audio temporarily, extract beat cards, and clean up audio."""
    import imageio_ffmpeg
    import yt_dlp

    youtube_id = extract_youtube_id(url)
    canonical_url = f"https://www.youtube.com/watch?v={youtube_id}"
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()

    with tempfile.TemporaryDirectory(prefix="rhythm_yt_") as tmp_dir:
        out_tmpl = os.path.join(tmp_dir, f"{youtube_id}.%(ext)s")
        ydl_opts: dict[str, Any] = {
            "format": "bestaudio/best",
            "outtmpl": out_tmpl,
            "noplaylist": True,
            "quiet": True,
            "no_warnings": True,
            "ffmpeg_location": ffmpeg_exe,
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "wav",
                    "preferredquality": "128",
                }
            ],
        }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(canonical_url, download=False)
            duration = float(info.get("duration") or 0)
            if duration > 600:
                raise ValueError("10분 이하의 유튜브 영상만 분석할 수 있습니다.")
            info = ydl.extract_info(canonical_url, download=True)

        wav_files = list(Path(tmp_dir).glob("*.wav"))
        if not wav_files:
            # Fallback to any downloaded audio file if postprocessor skipped
            candidates = [p for p in Path(tmp_dir).iterdir() if p.is_file()]
            if not candidates:
                raise RuntimeError("유튜브 오디오를 추출하지 못했습니다.")
            audio_file = candidates[0]
        else:
            audio_file = wav_files[0]

        title = str(info.get("title") or f"YouTube Track ({youtube_id})")
        uploader = str(info.get("uploader") or info.get("channel") or "YouTube")

        return analyze_audio_file(
            audio_file,
            chart_id=f"yt_{youtube_id}_{difficulty}",
            title=title,
            composer=uploader,
            source_type="youtube",
            difficulty=difficulty,
            youtube_id=youtube_id,
            description="유튜브 오디오 박자 자동 분석 차트",
        )
