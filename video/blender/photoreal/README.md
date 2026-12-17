# MED-CORE photoreal concept images

Photoreal versions of the Blender renders, made with an image model (OpenAI `gpt-image-2.6-sunburst`, Images edit API) from clean, text-free Blender renders. Each image keeps the framing and layout of its Blender view.

| File | Blender source | Shows |
| --- | --- | --- |
| `med-core-photoreal-overview.png` | `../med-core-upper-arm-mvp.blend`, camera "hero overview" | Soldier with the strap visible through a small window in the upper sleeve, the exploded patch, and the squad leader's edge terminal |
| `med-core-photoreal-patch-closeup.png` | same file, camera "wearable patch on soldier" | Back of the upper arm (upper triceps): the patch on the skin under the sleeve, held by an elastic strap through both slots, velcro on the outer side |
| `med-core-photoreal-patch-stack.png` | same file, camera "exploded patch stack" | Exploded sensor stack: cover, battery, PPG/MCU/IMU board, T1·T2 thermal layer, housing base with strap slots |
| `med-core-photoreal-report-flow.png` | `../report-flow/med-core-report-flow.blend`, scene "전경 스틸" | Field site under the closed-network dome: terminal → on-premises server → 지통실 and 대대의무대 at the same time |

Each image carries a small note in the lower left: "AI 생성 개념 이미지 (Blender 렌더 기반) · 실제 장비·현장 사진 아님 · 시연용".

## Validation boundaries

- These are AI-generated concept images, not photographs of a real device, unit, person or site.
- The image model redraws details, so small parts (component layout, screen contents, strap hardware) can differ from the Blender model. The Blender files remain the reference design.
- The camouflage is a generic pattern, the medical unit uses an orange cross on a white plate (not the protective emblem), and no unit insignia appear.
- Nothing here shows measured performance, medical-device approval, KCMVP certification or a working network.

## How they were made

1. `clean_render.py` opens a saved .blend, hides titles, labels, leaders, captions and the floating card copies, and renders the plain views with Cycles (48 spp, denoised). It never saves the .blend.

   ```powershell
   $B = "..\_portable\blender-5.2.5-windows-x64\blender.exe"
   & $B --factory-startup -b ..\med-core-upper-arm-mvp.blend --python .\clean_render.py -- .\work\base mvp 48
   & $B --factory-startup -b ..\report-flow\med-core-report-flow.blend -S "보고 전달 · 전경 스틸" --python .\clean_render.py -- .\work\base flow 48
   ```

2. `photoreal_edit.mjs` sends each render with its prompt to the Images edit API. `prompts.json` holds the prompts used. The close-up and the report-flow image took a second, minimal edit pass on the first result: covering bare skin below the sleeve window, and joining the terminal-to-server light trail. The key is read from `OPENAI_API_KEY`, or from the .env file named by `MEDCORE_ENV_FILE`, and is never printed.

3. The small note was added afterwards with Pillow (Malgun Gothic).

Results differ on every run, so re-running gives new images rather than these exact ones.
