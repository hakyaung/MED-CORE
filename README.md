# MED-CORE · 국방 예방의료·현장 대응 통합 AI

장병마다 맞춤형 AI 에이전트를 붙여 **훈련 전 위험 예측 → 훈련 중 실시간 경고·응급처치 → 지통실·의무대 정형화 보고**를 부대 폐쇄망(온프레미스·엣지) 안에서 한 흐름으로 잇는 개념 시연입니다.

화면의 인원·생체값·보고는 모두 가상 예시이며, 실제 측정·송신·진단은 하지 않습니다.

운용 목표는 온프레미스 모델이지만, 지금 MVP는 시간 제약으로 AI 에이전트 부분에 **OpenAI API**를 씁니다. 같은 호출 형식이라 서버 주소만 바꾸면 온프레미스 모델로 교체됩니다.

## 파이프라인 구조

```
1단계 훈련·근무 전 ──▶ 2단계 훈련·작전 중 ──▶ 3단계 위기·종료 후
 개인 기준선·피로도      엣지 추세 예측·경고      SBAR 정형화·동시 전송
 고위험 인원·시간대      응급처치 안내            위험 지도·차기 지침
        ▲                                              │
        └────────────── 위험 지도 환류 ────────────────┘
```

| 단계 | 코드 | 입력 | 출력 |
| --- | --- | --- | --- |
| 1 훈련·근무 전 | `src/pipeline/stage1-pretraining.js` | 입대 초기 기준선, 과거 위험 이력, 3주 전 확정 훈련계획, 기상 예보, 근무표, 지난 위험 지도 | 개인별 경고 기준(누적 피로자 하향), 고위험 인원·시간대 |
| 2 훈련·작전 중 | `src/pipeline/stage2-edge.js` | 패치 심부체온·심박(5분 간격), 1단계 개인 기준 | 기준 도달 예상 시각, 간부 단말 경고, 응급처치 안내 |
| 3 위기·종료 후 | `src/pipeline/stage3-report.js` | 생체 추세, 현장 처치 내역, 위치·시각·훈련 종류 | SBAR 보고, 지통실·의무대 동시 전송 기록, 위험 지도, 차기 훈련 지침 |

- `src/pipeline/index.js`의 `runPipeline()`이 세 단계를 순서대로 돌리고, 갱신된 위험 지도로 다음 훈련의 1단계를 다시 계산합니다.
- `src/data/sample-unit.js`는 가상 소대 8명, 행군 계획, 예보, 지난 위험 지도와 모의 센서값을 담습니다.
- `src/app.js`는 결과를 그리기만 합니다. 계산 로직은 파이프라인 모듈에만 둡니다.
- `api/agent.js`(Vercel 함수)와 `api/_lib/agent.js`가 AI 에이전트입니다. 파이프라인이 계산한 값을 받아 **1단계 훈련 전 브리핑**과 **3단계 SBAR 정리**를 만듭니다. 키는 서버에만 있고 브라우저로 내려가지 않습니다.
- **RAG**: `knowledge/*.md`(시연용 지침 5종)를 `api/_lib/rag.js`가 항목 단위로 잘라 BM25(한글 2글자 묶음)로 찾습니다. 경고 단계에 맞춰 조치·작성·서식·인계 관점으로 나눠 검색하고, 찾은 항목을 AI에 근거로 넘긴 뒤 AI가 인용한 근거만 문서에 남깁니다. 임베딩 모델이나 외부 검색 서비스를 쓰지 않아 폐쇄망 서버에서도 그대로 돕니다.
- **응급환자 개인카드**: `src/report/card.js`가 SBAR를 개인카드 서식으로 옮깁니다. 숫자·시각·인원·훈련 정보는 파이프라인 값으로 채우고, AI는 서술 칸(추정 병명, 환자 유형, SBAR, 참고사항)만 씁니다. `api/report.js`가 같은 카드를 PDF(A4 한 장)와 Word(.docx) 파일로 만듭니다.
- 근무표와 훈련일정은 피로도 가중치와 경고 기준 보정용 **입력**으로만 씁니다. 근무 편성 기능은 범위 밖입니다.

자세한 설계는 [docs/pipeline.md](docs/pipeline.md), 발표 대본은 [docs/pitch.md](docs/pitch.md)에 있습니다.

## 로컬 실행

Node.js 22 이상. 처음 한 번 `npm install`(PDF·Word 생성용 pdf-lib, @pdf-lib/fontkit, docx).

```bash
npm run setup:ai   # OpenAI API 키 입력(화면에 표시 안 됨) → .env.local, 원하면 Vercel에도 저장
npm run dev        # http://127.0.0.1:4173 (정적 화면 + /api/agent + /api/report)
npm test           # 파이프라인·RAG·개인카드·PDF/Word 테스트(실제 API는 부르지 않음)
```

키가 없어도 화면은 모두 동작하고, AI 버튼만 "키 미설정"으로 안내합니다.

포트를 바꾸려면 `PORT=5000 npm run dev`.

## Vercel 배포

빌드 단계가 없는 정적 사이트와 함수 두 개(`api/agent.js`, `api/report.js`)입니다. `vercel.json`이 `knowledge/`와 글꼴 파일을 함수에 함께 싣습니다. 저장소 루트의 `index.html`이 첫 화면입니다.

1. Vercel에서 **Add New → Project**로 `hakyaung/MED-CORE` 저장소를 가져옵니다.
2. Framework Preset은 **Other**, Build Command와 Output Directory는 비워 둡니다.
3. 이후 `main`에 푸시할 때마다 자동으로 다시 배포됩니다.

`vercel.json`에 보안 헤더(CSP 등)가 들어 있고, 브라우저는 외부 스크립트·폰트·API를 쓰지 않습니다.

PDF에는 나눔고딕(`api/_lib/fonts/`, SIL Open Font License, 라이선스 전문 `OFL.txt`)을 필요한 글자만 넣습니다. Word 파일은 받는 PC의 맑은 고딕으로 열립니다.

### 환경변수

| 이름 | 설명 |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI API 키. `npm run setup:ai`가 Vercel production에 Secret으로 넣습니다 |
| `OPENAI_MODEL` | 사용할 모델. setup이 계정에서 쓸 수 있는 저가 모델을 제안합니다 |
| `OPENAI_BASE_URL` | 선택. 온프레미스 모델 서버 주소(예: `http://10.0.0.5:8000/v1`). 비우면 OpenAI API |

환경변수를 바꾼 뒤에는 다시 배포해야 적용됩니다. 공개 주소이므로 OpenAI 대시보드에서 프로젝트 사용 한도를 걸어 두세요. 서버는 같은 곳에서 10분에 20회까지만 받습니다.
