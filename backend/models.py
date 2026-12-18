from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

NoteType = Literal["quarter", "eighth_pair", "rest"]
HandType = Literal["left", "right", "both", "none"]
DifficultyType = Literal["easy", "medium", "hard"]
SourceType = Literal["preset", "youtube"]


class BeatCard(BaseModel):
    type: NoteType
    accent: bool = False
    hand: HandType = "left"
    time: float = Field(..., description="Timestamp in seconds relative to media start")
    duration: float = Field(..., description="Beat duration in seconds")


class Measure(BaseModel):
    index: int
    cards: list[BeatCard]


class RhythmChart(BaseModel):
    id: str
    title: str
    composer: str
    sourceType: SourceType
    audioUrl: str | None = None
    youtubeId: str | None = None
    bpm: float
    timeSignature: str = "4/4"
    durationSec: float
    countInBeats: int = 4
    countInPrompt: str = "스틱을 준비하세요!"
    firstBeatTime: float = 0.0
    difficulty: DifficultyType = "medium"
    description: str = ""
    measures: list[Measure]


class PresetSongSummary(BaseModel):
    id: str
    title: str
    composer: str
    bpm: float
    durationSec: float
    description: str
    audioUrl: str
    available: bool = True


class YouTubeAnalyzeRequest(BaseModel):
    url: str
    difficulty: DifficultyType = "medium"
