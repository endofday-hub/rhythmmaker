from __future__ import annotations

import json
from pathlib import Path

from analyzer import analyze_audio_file
from models import DifficultyType, PresetSongSummary, RhythmChart

BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "static" / "audio"
CHARTS_DIR = BASE_DIR / "static" / "charts"

PRESET_DEFINITIONS = [
    {
        "id": "nutcracker",
        "title": "The Nutcracker — Dance of the Sugar Plum Fairy / March",
        "composer": "P. I. Tchaikovsky",
        "filename": "nutcracker.mp3",
        "fallback_bpm": 118.0,
        "description": "경쾌하고 또렷한 행진곡 박자로 리듬 스틱 연습에 가장 인기 있는 클래식",
    },
    {
        "id": "radetzky",
        "title": "Radetzky March (라데츠키 행진곡)",
        "composer": "Johann Strauss Sr.",
        "filename": "radetzky_march.mp3",
        "fallback_bpm": 116.0,
        "description": "신나는 4박자 행진곡과 강약 대비로 박수·스틱 연습에 제격인 곡",
    },
    {
        "id": "mountain-king",
        "title": "In the Hall of the Mountain King (산왕의 궁전에서)",
        "composer": "Edvard Grieg",
        "filename": "mountain_king.mp3",
        "fallback_bpm": 124.0,
        "description": "점점 빨라지고 웅장해지는 리듬으로 집중력과 템포 감각을 기르는 곡",
    },
    {
        "id": "turkish-march",
        "title": "Turkish March (터키 행진곡)",
        "composer": "W. A. Mozart",
        "filename": "turkish_march.mp3",
        "fallback_bpm": 126.0,
        "description": "경쾌한 8분음표와 4분음표 전환을 재미있게 익힐 수 있는 모차르트 명곡",
    },
]


def _chart_cache_path(song_id: str, difficulty: DifficultyType) -> Path:
    return CHARTS_DIR / f"{song_id}_{difficulty}.json"


def list_presets() -> list[PresetSongSummary]:
    items: list[PresetSongSummary] = []
    for meta in PRESET_DEFINITIONS:
        audio_path = AUDIO_DIR / meta["filename"]
        chart_path = _chart_cache_path(meta["id"], "medium")
        bpm = meta["fallback_bpm"]
        duration_sec = 0.0
        if chart_path.exists():
            try:
                data = json.loads(chart_path.read_text(encoding="utf-8"))
                bpm = float(data.get("bpm", bpm))
                duration_sec = float(data.get("durationSec", 0.0))
            except Exception:
                pass
        items.append(
            PresetSongSummary(
                id=meta["id"],
                title=meta["title"],
                composer=meta["composer"],
                bpm=bpm,
                durationSec=duration_sec,
                description=meta["description"],
                audioUrl=f"/audio/{meta['filename']}",
                available=audio_path.exists() or chart_path.exists(),
            )
        )
    return items


def get_preset_chart(song_id: str, difficulty: DifficultyType = "medium") -> RhythmChart:
    meta = next((item for item in PRESET_DEFINITIONS if item["id"] == song_id), None)
    if meta is None:
        raise KeyError(f"Unknown preset song: {song_id}")

    cache_path = _chart_cache_path(song_id, difficulty)
    if cache_path.exists():
        return RhythmChart.model_validate_json(cache_path.read_text(encoding="utf-8"))

    audio_path = AUDIO_DIR / meta["filename"]
    if not audio_path.exists():
        raise FileNotFoundError(f"Audio file not found for preset '{song_id}': {audio_path}")

    chart = analyze_audio_file(
        audio_path,
        chart_id=f"preset_{song_id}_{difficulty}",
        title=meta["title"],
        composer=meta["composer"],
        source_type="preset",
        difficulty=difficulty,
        audio_url=f"/audio/{meta['filename']}",
        description=meta["description"],
    )
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(chart.model_dump_json(indent=2), encoding="utf-8")
    return chart
