# 스토리보드 · MED-CORE 3D 시각화 (약 76초)

발표 대본(`MED-CORE/docs/pitch.md`)과 같은 순서입니다. 발표자가 말하는 동안 배경 영상으로 틀어도 되고, 자막만으로도 이해되도록 만들었습니다.

시간은 실제 영상 기준입니다(장면 시간표 99초를 1.3배 빠르게 재생).

| 시간 | 장면 | 3D 화면 | 화면 문구 |
| --- | --- | --- | --- |
| 0:00–0:04 | 타이틀 | 디오라마 섬(부대·행군로·고지) 전경으로 천천히 접근 | MED-CORE · 국방 예방의료·현장 대응 통합 AI |
| 0:04–0:10 | 문제 제기 | 장병 1명 옆 온도계가 차올라 38.5°C에서 뒤늦게 경보 | 기존 체온 경고 패치는 이미 위험해진 뒤에 울립니다 → 그 앞과 뒤를 붙였습니다 |
| 0:10–0:25 | 1단계 훈련 전 | 입력 카드 5장(훈련계획·기상·근무표·기준선·위험 이력)이 AI 코어로 흡수 → 장병 8명에게 빔, 위험도별 링 → A-03 기준 38.5→38.1°C → 행군로 급경사 구간 강조 | 훈련 전에 누가, 언제 위험한지 먼저 계산합니다 |
| 0:25–0:41 | 2단계 훈련 중 | 행군 중 위팔 뒤쪽(삼두 윗부분)에 스트랩으로 찬 패치 · 착용 모습 삽입 화면 → 분대장 단말 데이터 → A-03 추세 그래프(약 20분 뒤 도달 예상) → 단말 경고, 응급처치 체크, 그늘로 이동 | 기준에 닿기 전에 분대장 단말이 먼저 알립니다 |
| 0:41–0:56 | 3단계 보고·환류 | 응급환자 개인카드(SBAR 포함, `MED-CORE/docs/응급환자개인카드_MC-20260721-A03-1315.pdf`) 자동 정리 → 폐쇄망 돔 → 온프레미스 서버 → 지통실·의무대 동시 수신 → 위험 지도 막대(+1) → 1단계로 환류 | 지통실·의무대에 같은 보고가 동시에 도착합니다 / 쌓인 경고는 위험 지도가 되어 다음 훈련을 바꿉니다 |
| 0:56–1:05 | 차별점 | 섬을 공전, 카드 4장 | 사전 예측 · 개인 기준선 추세 · 폐쇄망 논스톱 · 데이터 환류 |
| 1:05–1:12 | 확장 | 섬에서 퍼지는 동심원 3개 | 1차 국방·공공 → 2차 특수직·산업안전 → 3차 민간 헬스케어·스포츠 |
| 1:12–1:16 | 마무리 | 로고 | AI는 돕고, 진단·처치·후송 결정은 의무 인력과 지휘관 |

## Higgsfield 실사 컷 (선택)

Higgsfield를 연결하면 아래 컷을 생성해 타이틀 앞이나 장면 사이에 넣을 수 있습니다. 3D 영상과 톤을 맞추도록 따뜻한 크림·오렌지 색감을 지정했습니다.
연결 방법: Claude Code에 `higgsfield` MCP 서버(`https://mcp.higgsfield.ai/mcp`)를 등록해 두었습니다. 터미널에서 `claude` 를 실행해 `/mcp` → higgsfield → 인증하면 됩니다. 유료 구독이 필요하고, 생성할 때마다 크레딧이 차감됩니다.

1. **오프닝 (5초)** — Cinematic wide shot, a squad of soldiers in olive field uniforms with rucksacks marching up a dusty hill trail under a harsh summer sun, heat haze, warm cream and orange color grade, soft film grain, slow dolly forward. No text, no insignia.
2. **패치 클로즈업 (4초)** — Macro close-up of a small rectangular wearable biosensor patch held by an elastic strap around the back of a soldier's upper arm, on the skin under a rolled-up olive sleeve, subtle orange status light pulsing, sweat droplets, shallow depth of field, warm sunlight, slow push-in.
3. **분대장 단말 (4초)** — Over-the-shoulder shot of a squad leader holding a rugged tablet outdoors, screen glowing with an orange warning banner and a checklist, soldiers resting in tree shade in the background, warm tones.
4. **그늘 응급처치 (4초)** — A medic kneeling beside a seated soldier under a pine tree, loosening his gear and applying ice packs to the neck, calm and professional mood, golden afternoon light.
5. **의무대 수신 (4초)** — Inside a small military medical room, a medic reads an incoming structured report on a monitor, ambulance visible through the window, calm, warm interior light.

주의: 실제 부대 마크·계급장·특정 인물 모습은 넣지 않습니다. 생성 결과는 실제 사례가 아닌 연출 컷입니다.
