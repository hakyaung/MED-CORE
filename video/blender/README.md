# MED-CORE 3D MVP

## Deliverables

- `med-core-upper-arm-mvp.blend` — editable Blender scene with a textured full-body soldier, upper-arm patch, exploded patch stack, and squad edge terminal.
- `med-core-upper-arm-mvp.png` — full-body system overview.
- `med-core-wearer-patch-closeup.png` — close-up of the patch placement on the upper arm.
- `med-core-patch-exploded-detail.png` — annotated sensor-stack concept, shown at approximately 10× presentation scale.
- `medcore_soldier_patch_scene.py` — Blender scene generator.
- `export_medcore_web_glb.py` — exports the interactive web-viewer model to `../../model-assets/med-core-system.glb`.
- `../../model-assets/` — static GLB and render posters used by the website's 3D model tab.
- `assets/army-soldier-desert-camouflage.glb` — CC0 textured soldier reference mesh; see `assets/README.md`.

## Design basis

- The patch follows `docs/패치부착예시_1.png`: upper inner arm, below the armpit, with the intended sensor contact on the skin side under clothing. The hero view places a small visible marker on the uniform to make its position legible; this is a presentation convention, not a validated attachment method.
- The physical patch is represented as a low-profile 50 × 35 mm concept. The exploded stack separates the flexible cover, low-profile cell, MCU/BLE board, optical PPG, motion sensor, dual temperature points, and replaceable skin-contact adhesive. The exploded stack is enlarged for explanation and is not a production drawing.
- `docs/패치부착예시_2.png` describes PPG as the primary heart-rate signal and the accelerometer as motion correction. The temperature sensor stack is shown as a measurement concept; this render does not establish core-temperature accuracy.
- The separate squad terminal displays illustrative local-edge values and an alert. All readings are demo values. The on-premises / closed-network target is based on `docs/pipeline.md` and the [MED-CORE demo pipeline](https://med-core-seven.vercel.app/); the render does not claim KCMVP certification or a working secure radio.
- `docs/MED-CORE 체온 측정 정확도 근거.pdf` also includes an alternate chest-center concept. This model follows the upper-arm sketches instead of combining attachment locations.

## Validation boundaries

- This is a visual concept model, not a medical device or a validated prototype.
- Geometry, sensor placement, contact pressure, fabric interference, battery life, radio performance, data accuracy, and medical/field performance remain unvalidated.
- No diagnosis, core-temperature accuracy, medical-device approval, KCMVP certification, or operational field capability is claimed.

## Regenerate

From this directory in Blender 5.x:

```powershell
blender -b --python .\medcore_soldier_patch_scene.py
blender -b --python .\export_medcore_web_glb.py
```

## Project references

- `docs/패치부착예시_1.png`
- `docs/패치부착예시_2.png`
- `docs/pipeline.md`
- [MED-CORE demo pipeline](https://med-core-seven.vercel.app/)
