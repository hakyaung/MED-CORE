# MED-CORE 3D 시각화 영상

9조 「국방 예방의료·현장 대응 통합 AI」(MED-CORE) 발표용 3D 영상입니다.
웹페이지가 아니라 **MP4 영상 파일**이 결과물이고, 3D 장면은 코드(Three.js)로 만든 뒤 Remotion으로 프레임을 찍어 영상으로 굽습니다.

- 결과물: `out/MED-CORE_3D.mp4` (1920×1080, 30fps, 99초, 한국어 내레이션·배경음 포함)
- 모든 인원·생체값·보고서는 사이트와 같은 **시연용 가상 데이터**입니다.

## 다시 렌더링하기

```powershell
npm install
npm run audio    # 배경음(public/bgm.wav) 다시 만들기 — 직접 합성한 음원이라 저작권 문제 없음
npm run tts      # 내레이션(public/vo/*.wav) — 바뀐 줄만 OpenAI TTS로 다시 생성
npm run render   # out/MED-CORE_3D.mp4
```

미리보기·수정용 편집 화면(타임라인 스크럽):

```powershell
npm run studio
```

## 어디를 고치면 되나

| 바꾸고 싶은 것 | 파일 |
| --- | --- |
| 장면 길이(초) | `src/timeline.ts` 의 `S` (30프레임 = 1초) |
| 내레이션 대사·하단 자막·말하는 타이밍 | `src/narration.json` (`text`=자막, `say`=읽는 발음, `from`/`until`=프레임 구간) |
| 화면 제목·차별점 카드·확장 시장 | `src/overlay/Overlay.tsx` |
| 장병 데이터, SBAR 문구, 응급처치 문구, 위험 지도 값 | `src/data.ts` |
| 카메라 동선 | `src/world/camera.ts` |
| 3D 장면(섬·부대·병사·AI 코어·돔·위험 지도) | `src/world/World.tsx` |
| 단말·그래프·SBAR 화면 그림 | `src/world/panels.ts` |
| 배경음·효과음 타이밍 | `scripts/make-audio.mjs` |

배경음을 빼려면 `public/bgm.wav` 를 지우고 다시 렌더링하면 됩니다.

## 내레이션(TTS)

- OpenAI `gpt-4o-mini-tts`, 목소리 `shimmer`, 속도 1.15. 목소리 8종을 같은 문장으로 만들어 받아쓰기 정확도를 비교해 골랐습니다.
- API 키는 `.env` 에 저장됩니다(`scripts/set-key.ps1` 로 입력, 화면에 표시 안 됨). `.env` 는 공유·업로드하지 마세요.
- 대사를 고친 뒤 `npm run tts` → `npm run render`. 바뀐 줄만 다시 생성하고, 각 줄이 자기 구간에 들어가는지 표로 보여 줍니다.
- 발음이 어색한 줄: `node scripts/make-tts.mjs --only s1c --takes 3 --check` — 세 번 녹음해 받아쓰기가 가장 정확한 테이크를 씁니다.
- 목소리 바꾸기: `node scripts/make-tts.mjs --voice cedar --force`
- 영어 이름·약어는 `say` 에 한글 발음으로 씁니다(MED-CORE → 메드코어, SBAR → 에스바, AI → 에이아이).
- 내레이션이 나오는 동안 배경음은 자동으로 줄어듭니다(`src/MedCore.tsx` 의 `DUCK`).
- OpenAI는 `gpt-4o-mini-tts` 를 2027-01-06에 종료한다고 공지했습니다. 이미 만든 `public/vo/*.wav` 는 계속 쓸 수 있지만, 그 뒤에 대사를 바꾸려면 다른 TTS가 필요합니다.

장면 구성과 Higgsfield용 실사 컷 프롬프트는 [storyboard.md](storyboard.md)에 있습니다.
