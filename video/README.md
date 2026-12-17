# MED-CORE 3D 시각화 영상

9조 「국방 예방의료·현장 대응 통합 AI」(MED-CORE) 발표용 3D 영상입니다.
웹페이지가 아니라 **MP4 영상 파일**이 결과물이고, 3D 장면은 코드(Three.js)로 만든 뒤 Remotion으로 프레임을 찍어 영상으로 굽습니다.

- 결과물: `out/MED-CORE_3D.mp4` (1920×1080, 30fps, 약 76초, 한국어 내레이션·배경음 포함)
- 장면 시간표는 99초 기준으로 짜여 있고, 영상은 그보다 1.3배 빠르게 렌더링합니다(`src/narration.json` 의 `timeScale`).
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
| 영상 전체 빠르기 | `src/narration.json` 의 `timeScale` (1.3 = 장면 시간표보다 1.3배 빠르게). 바꾼 뒤 `npm run tts` · `npm run audio` |
| 장면 길이 | `src/timeline.ts` 의 `S` (장면 시간표 프레임, 30프레임 = 1초 · 실제 영상에서는 `timeScale` 배 짧아짐) |
| 내레이션 대사·하단 자막·말하는 타이밍 | `src/narration.json` (`text`=자막, `say`=읽는 발음, `from`/`until`=프레임 구간) |
| 화면 제목·차별점 카드·확장 시장 | `src/overlay/Overlay.tsx` |
| 장병 데이터, SBAR 문구, 응급처치 문구, 위험 지도 값 | `src/data.ts` |
| 카메라 동선 | `src/world/camera.ts` |
| 3D 장면(섬·부대·병사·AI 코어·돔·위험 지도) | `src/world/World.tsx` |
| 단말·그래프·SBAR 화면 그림 | `src/world/panels.ts` |
| 배경음·효과음 타이밍 | `scripts/make-audio.mjs` |
| 보고서 장면의 응급환자 개인카드 | `public/emergency-card.png` (아래 참고) |
| 2단계 패치 착용 모습 삽입 화면 | `src/overlay/Overlay.tsx` 의 `PatchInset`, 이미지 `public/patch-closeup.jpg` |

배경음을 빼려면 `public/bgm.wav` 를 지우고 다시 렌더링하면 됩니다.

## 내레이션(TTS)

- OpenAI `gpt-4o-mini-tts`, 목소리 `shimmer`, 속도 1.5(줄마다 `speed` 로 따로 줄 수 있음). 목소리 8종을 같은 문장으로 만들어 받아쓰기 정확도를 비교해 골랐습니다.
- 영상이 1.3배 빨라진 만큼 각 줄의 구간도 짧아집니다. 생성한 음성이 구간보다 조금 길면 `make-tts.mjs` 가 Remotion에 들어 있는 ffmpeg(atempo)로 음높이는 그대로 두고 최대 1.15배까지 맞춥니다.
- API 키는 `.env` 에 저장됩니다(`scripts/set-key.ps1` 로 입력, 화면에 표시 안 됨). `.env` 는 공유·업로드하지 마세요.
- 대사를 고친 뒤 `npm run tts` → `npm run render`. 바뀐 줄만 다시 생성하고, 각 줄이 자기 구간에 들어가는지 표로 보여 줍니다.
- 발음이 어색한 줄: `node scripts/make-tts.mjs --only s1c --takes 3 --check` — 세 번 녹음해 받아쓰기가 가장 정확한 테이크를 씁니다.
- 목소리 바꾸기: `node scripts/make-tts.mjs --voice cedar --force`
- 영어 이름·약어는 `say` 에 한글 발음으로 씁니다(MED-CORE → 메드코어, SBAR → 에스바, AI → 에이아이).
- 내레이션이 나오는 동안 배경음은 자동으로 줄어듭니다(`src/MedCore.tsx` 의 `DUCK`).
- OpenAI는 `gpt-4o-mini-tts` 를 2027-01-06에 종료한다고 공지했습니다. 이미 만든 `public/vo/*.wav` 는 계속 쓸 수 있지만, 그 뒤에 대사를 바꾸려면 다른 TTS가 필요합니다.

## 영상에 쓰는 자료 이미지

- `public/emergency-card.png` — 3단계 보고 장면에서 지통실·의무대로 이동하는 문서. `MED-CORE/docs/응급환자개인카드_MC-20260721-A03-1315.pdf` 1쪽을 1240×1754로 변환한 것입니다(시연용 가상 데이터). PDF가 바뀌면 PyMuPDF 등으로 1쪽을 같은 크기 PNG로 다시 저장하면 됩니다. SBAR 칸 강조 위치는 `src/world/panels.ts` 의 `CARD_SBAR`.
- `public/patch-closeup.jpg` — 2단계에서 잠깐 뜨는 착용 모습. `MED-CORE/model-assets/med-core-patch-closeup.png`(Blender 클로즈업, 위팔 뒤쪽 삼두 윗부분·스트랩 착용)을 가운데 부분만 잘라 960×640으로 줄인 것입니다.
- 3D 장병은 왼쪽 위팔 뒤쪽에 스트랩 밴드와 패치를 차고 있고, 패치 색이 상태 색입니다(`src/world/World.tsx` 의 `ArmBand`).

장면 구성과 Higgsfield용 실사 컷 프롬프트는 [storyboard.md](storyboard.md)에 있습니다.
