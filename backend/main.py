from __future__ import annotations

import os
import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from analyzer import analyze_audio_file, analyze_youtube_url, extract_youtube_id
from models import DifficultyType, PresetSongSummary, RhythmChart, YouTubeAnalyzeRequest
from presets import AUDIO_DIR, get_preset_chart, list_presets

BASE_DIR = Path(__file__).resolve().parent
IS_VERCEL = bool(os.environ.get("VERCEL"))
CACHE_DIR = (
    Path(tempfile.gettempdir()) / "rhythmflow_cache"
    if IS_VERCEL
    else BASE_DIR / "cache"
)
CACHE_DIR.mkdir(parents=True, exist_ok=True)
if not IS_VERCEL:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="RhythmFlow Lab API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if AUDIO_DIR.exists():
    app.mount("/audio", StaticFiles(directory=str(AUDIO_DIR)), name="audio")


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/presets", response_model=list[PresetSongSummary])
def get_presets() -> list[PresetSongSummary]:
    return list_presets()


@app.get("/api/presets/{song_id}", response_model=RhythmChart)
def get_preset_detail(song_id: str, difficulty: DifficultyType = "medium") -> RhythmChart:
    try:
        return get_preset_chart(song_id, difficulty)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/analyze/youtube", response_model=RhythmChart)
def analyze_youtube(req: YouTubeAnalyzeRequest) -> RhythmChart:
    try:
        youtube_id = extract_youtube_id(req.url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    cache_file = CACHE_DIR / f"yt_{youtube_id}_{req.difficulty}.json"
    if cache_file.exists():
        return RhythmChart.model_validate_json(cache_file.read_text(encoding="utf-8"))

    try:
        chart = analyze_youtube_url(req.url, difficulty=req.difficulty)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"유튜브 오디오를 가져오거나 분석하는 중 오류가 발생했습니다: {exc}",
        ) from exc

    cache_file.write_text(chart.model_dump_json(indent=2), encoding="utf-8")
    return chart


@app.post("/api/analyze/upload", response_model=RhythmChart)
async def analyze_uploaded_audio(
    file: UploadFile = File(...),
    difficulty: DifficultyType = Form("medium"),
) -> RhythmChart:
    suffix = Path(file.filename or "track.mp3").suffix or ".mp3"
    with tempfile.TemporaryDirectory(prefix="rhythm_upload_") as tmp_dir:
        tmp_path = Path(tmp_dir) / f"upload{suffix}"
        with tmp_path.open("wb") as out:
            shutil.copyfileobj(file.file, out)

        try:
            return analyze_audio_file(
                tmp_path,
                chart_id=f"upload_{Path(file.filename or 'track').stem}_{difficulty}",
                title=Path(file.filename or "Uploaded Track").stem,
                composer="내 오디오 파일",
                source_type="preset",
                difficulty=difficulty,
                description="업로드한 오디오 파일 자동 분석 차트",
            )
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"오디오 분석 실패: {exc}") from exc


FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
