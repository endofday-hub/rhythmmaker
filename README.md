# 리듬 메이커 (Rhythm Maker)

노래를 선택하거나 유튜브 링크를 입력하면 음악의 박자(BPM/비트)를 분석해 4박자 리듬 카드와 바운싱 볼, 리듬 캐릭터 연주로 연습하고 9:16 동영상으로 저장할 수 있는 웹 애플리케이션입니다.

## 주요 기능
- **기본 클래식 라이브러리 (퍼블릭 도메인 MP3)**: 호두까기 인형, 라데츠키 행진곡, 산왕의 궁전에서, 터키 행진곡 (초급/중급/고급 난이도 지원)
- **노래 길이 선택 & 종료 페이드아웃**: 30초 / 1분 / 1분 30초 / 2분 / 전체 길이 조절 및 끝부분 3초 자동 페이드아웃
- **동영상 저장 기능**: 선택한 길이·캐릭터·페이드아웃이 반영된 9:16 리듬 영상을 브라우저에서 바로 녹화·다운로드
- **유튜브 링크 리듬카드 자동 생성**: 유튜브 URL 입력 → `yt-dlp` + `librosa`로 BPM·비트·리듬 패턴 추출 → YouTube IFrame과 싱크 재생 (+ ±350ms 싱크 미세조정)
- **오디오 파일 직접 분석**: 로컬 `.mp3`/`.wav` 파일 업로드 분석 지원
- **연습 모드 선택**:
  - **가이드 모드**: 4박 카운트인(`1-2-3-4`) 후 3행 리듬 카드·바운싱 볼·캐릭터 스틱 모션을 보며 따라 하기
  - **직접 치기 모드**: 키보드(`J` / `K` / `Space` / `←` `→`) 또는 화면 터치패드로 직접 연주하며 `PERFECT / GOOD / MISS` 판정 및 콤보 확인
- **선택 가능한 캐릭터 4종**: 호두까기 인형, 치즈 냥이, 비트 로봇 비보, 지휘자 곰돌이

## 실행 방법

### 1. 백엔드 실행 (Python FastAPI, 포트 8000)
```powershell
backend\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --reload --port 8000
```

### 2. 프론트엔드 실행 (Vite + React, 포트 5173)
```powershell
npm run dev --prefix frontend
```
브라우저에서 `http://localhost:5173` 접속

### 3. 테스트 및 빌드 검증
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
npm run build --prefix frontend
```
