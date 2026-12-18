from __future__ import annotations

import math
import wave
from pathlib import Path

import numpy as np
from fastapi.testclient import TestClient

from analyzer import analyze_audio_file, extract_youtube_id
from main import app

client = TestClient(app)


def _write_click_wav(path: Path, bpm: float = 120.0, bars: int = 4) -> None:
    sr = 22050
    beat_sec = 60.0 / bpm
    total_beats = bars * 4
    total_samples = int(sr * (total_beats * beat_sec + 1.0))
    samples = np.zeros(total_samples, dtype=np.float32)

    for b in range(total_beats):
        start = int((0.2 + b * beat_sec) * sr)
        click_len = int(0.06 * sr)
        t = np.arange(click_len) / sr
        env = np.exp(-t * 45.0)
        tone = 0.7 * np.sin(2.0 * math.pi * 880.0 * t) * env
        end = min(total_samples, start + click_len)
        samples[start:end] += tone[: end - start]

        # Add an eighth-note subdivision on beat 2 of each bar
        if b % 4 == 1:
            mid = int((0.2 + (b + 0.5) * beat_sec) * sr)
            end_mid = min(total_samples, mid + click_len)
            samples[mid:end_mid] += 0.55 * tone[: end_mid - mid]

    pcm = np.clip(samples * 32767.0, -32767, 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def test_extract_youtube_id_variants() -> None:
    assert extract_youtube_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ") == "dQw4w9WgXcQ"
    assert extract_youtube_id("https://youtu.be/dQw4w9WgXcQ?t=12") == "dQw4w9WgXcQ"
    assert extract_youtube_id("https://youtube.com/shorts/dQw4w9WgXcQ") == "dQw4w9WgXcQ"


def test_analyze_audio_file_builds_4_beat_measures(tmp_path: Path) -> None:
    wav_path = tmp_path / "clicks.wav"
    _write_click_wav(wav_path, bpm=120.0, bars=4)

    chart = analyze_audio_file(
        wav_path,
        chart_id="test_clicks",
        title="Test Clicks",
        composer="Unit Test",
        source_type="preset",
        difficulty="medium",
    )
    assert chart.bpm >= 72.0
    assert len(chart.measures) >= 2
    for measure in chart.measures:
        assert len(measure.cards) == 4
    assert chart.measures[-1].cards[-1].accent is True


def test_health_and_presets_endpoints() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}

    presets_res = client.get("/api/presets")
    assert presets_res.status_code == 200
    data = presets_res.json()
    assert len(data) >= 4
    assert any(item["id"] == "nutcracker" and item["available"] is True for item in data)

    detail_res = client.get("/api/presets/nutcracker?difficulty=medium")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["audioUrl"] == "/audio/nutcracker.mp3"
    assert len(detail["measures"]) > 5


def test_invalid_youtube_url_returns_400() -> None:
    res = client.post("/api/analyze/youtube", json={"url": "not-a-valid-url", "difficulty": "medium"})
    assert res.status_code == 400
