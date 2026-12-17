# MED-CORE report flow (지통실 · 대대의무대 전달 과정)

A separate Blender scene for stage 3 of the MED-CORE video: how one report reaches the command post and the battalion medical unit. It adds to the 3D MVP in the parent folder and changes nothing there.

## Deliverables

- `med-core-report-flow.blend` — editable scene with two scenes sharing the same objects:
  - `보고 전달 · 전경 스틸` — Cycles overview with title and notes (the last frame of the animation).
  - `보고 전달 · 애니메이션` — EEVEE, 1920×1080, 30 fps, 330 frames (11 s), with subtitles.
- `med-core-report-flow.png` — overview still.
- `med-core-report-flow.mp4` — the animation (no audio).
- `medcore_report_flow_scene.py` — scene generator.

## What it shows

1. **01 Field: squad leader's terminal (edge AI).** A-03 wears the strap-mounted patch high on the back of the upper arm (upper triceps), under the sleeve. The patch geometry comes from the main scene's generator, and the round inset is a close-up of it rendered from behind. The terminal ticks the first-aid steps from the video (`video/src/data.ts`) and records them.
2. **02 Emergency patient card.** The terminal makes the card automatically. The card is page 1 of `docs/응급환자개인카드_MC-20260721-A03-1315.pdf` (`video/public/emergency-card.png`). It fills in from the top, and its SBAR section is highlighted.
3. **03 Closed network · on-premises AI server.** The unit's closed network rises as a dome, and a copy of the card travels to the on-premises server inside it.
4. **04 Command post and battalion medical unit, at once.** Two copies leave the server together and arrive at 13:16. Each building shows a received tick and its next step: 후송·통제 판단 (evacuation and control) for 지통실 and 수용 준비 (preparing to admit the patient) for 대대의무대.

The medical unit carries the video's mark, an orange cross on a white disc. It is not the protective emblem.

## Validation boundaries

- Concept scene with demo values (A-03, 2026-07-21 13:15). It is not a medical device or a working system.
- The closed network and KCMVP are design targets. The scene does not claim certification, a secure radio, or measured delivery times.
- AI organizes the report. Diagnosis, treatment and evacuation decisions stay with medical staff and commanders.

## Regenerate

From this folder in Blender 5.x:

```powershell
blender -b --python .\medcore_report_flow_scene.py
```

The script renders the still in the same process. It then renders the animation scene in a second Blender process opened on the saved `.blend`, because that scene has to be the active scene for its animated objects to follow the frame.

Quick low-sample check that writes only to the given folder (no files in the repo):

```powershell
blender -b --python .\medcore_report_flow_scene.py -- --check <folder> --frames 1,100,200,330
```

The script imports helpers from `../medcore_soldier_patch_scene.py`, including the materials, text, the CC0 soldier (`../assets/`) and the upper-arm strap patch. It does not run that script's `main()`, and it writes no bytecode next to it.
