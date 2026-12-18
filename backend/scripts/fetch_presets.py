from __future__ import annotations

import subprocess
import sys
import tempfile
from pathlib import Path

import httpx
import imageio_ffmpeg

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from analyzer import analyze_audio_file
from models import DifficultyType
from presets import AUDIO_DIR, CHARTS_DIR, PRESET_DEFINITIONS

WIKIMEDIA_FILES: dict[str, str] = {
    "nutcracker": "File:Tchaikovsky_-_Dance_of_the_Sugar_Plum_Fairy_-_The_Nutcracker.ogg",
    "radetzky": "File:Radetzky_March.ogg",
    "mountain-king": "File:Musopen_-_In_the_Hall_Of_The_Mountain_King.ogg",
    "turkish-march": "File:Mozart_-_Piano_Sonata_No._11_in_A_major_-_III._Allegro_(Turkish_March).ogg",
}

MAX_CLIP_SECONDS = 130


def resolve_wikimedia_url(file_title: str) -> str:
    params = {
        "action": "query",
        "titles": file_title,
        "prop": "imageinfo",
        "iiprop": "url",
        "format": "json",
    }
    headers = {"User-Agent": "RhythmFlowLab/1.0 (https://github.com/local/rhythmmaker)"}
    resp = httpx.get("https://commons.wikimedia.org/w/api.php", params=params, headers=headers, timeout=30.0)
    resp.raise_for_status()
    pages = resp.json()["query"]["pages"]
    for page in pages.values():
        info = page.get("imageinfo")
        if info:
            return str(info[0]["url"])
    raise RuntimeError(f"Could not resolve URL for {file_title}")


def download_and_convert_to_mp3(source_url: str, target_mp3: Path) -> None:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    headers = {"User-Agent": "RhythmFlowLab/1.0 (https://github.com/local/rhythmmaker)"}
    with tempfile.TemporaryDirectory() as tmp_dir:
        raw_path = Path(tmp_dir) / "source.audio"
        with httpx.stream("GET", source_url, headers=headers, follow_redirects=True, timeout=60.0) as r:
            r.raise_for_status()
            with raw_path.open("wb") as f:
                for chunk in r.iter_bytes():
                    f.write(chunk)

        target_mp3.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            ffmpeg_exe,
            "-y",
            "-i",
            str(raw_path),
            "-t",
            str(MAX_CLIP_SECONDS),
            "-af",
            f"afade=t=out:st={MAX_CLIP_SECONDS - 2}:d=2",
            "-acodec",
            "libmp3lame",
            "-ab",
            "160k",
            str(target_mp3),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main() -> None:
    force_refresh = "--force" in sys.argv
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    CHARTS_DIR.mkdir(parents=True, exist_ok=True)
    frontend_audio_dir = BACKEND_DIR.parent / "frontend" / "public" / "audio"
    frontend_audio_dir.mkdir(parents=True, exist_ok=True)

    for meta in PRESET_DEFINITIONS:
        song_id = meta["id"]
        mp3_path = AUDIO_DIR / meta["filename"]
        if force_refresh or not mp3_path.exists():
            wiki_title = WIKIMEDIA_FILES[song_id]
            print(f"[{song_id}] Resolving {wiki_title}...")
            url = resolve_wikimedia_url(wiki_title)
            print(f"[{song_id}] Downloading & converting to {mp3_path.name}...")
            download_and_convert_to_mp3(url, mp3_path)
        else:
            print(f"[{song_id}] MP3 already exists, skipping download.")

        (frontend_audio_dir / meta["filename"]).write_bytes(mp3_path.read_bytes())

        for diff in ("easy", "medium", "hard"):
            chart_path = CHARTS_DIR / f"{song_id}_{diff}.json"
            difficulty: DifficultyType = diff  # type: ignore[assignment]
            print(f"[{song_id}] Generating {difficulty} rhythm chart...")
            chart = analyze_audio_file(
                mp3_path,
                chart_id=f"preset_{song_id}_{difficulty}",
                title=meta["title"],
                composer=meta["composer"],
                source_type="preset",
                difficulty=difficulty,
                audio_url=f"/audio/{meta['filename']}",
                description=meta["description"],
            )
            chart_path.write_text(chart.model_dump_json(indent=2), encoding="utf-8")
            print(f"[{song_id}] Saved {chart_path.name} ({chart.bpm} BPM, {len(chart.measures)} measures)")


if __name__ == "__main__":
    main()
