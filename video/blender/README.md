# MED-CORE 3D MVP

## Deliverables

- `med-core-upper-arm-mvp.blend` — editable Blender scene with a textured full-body soldier, upper-arm patch, exploded patch stack, and squad edge terminal.
- `med-core-upper-arm-mvp.png` — full-body system overview.
- `med-core-wearer-patch-closeup.png` — close-up from behind of the strap-mounted patch high on the back of the upper arm (upper triceps), seen through a cut-away in the sleeve.
- `med-core-patch-exploded-detail.png` — annotated sensor-stack concept, shown at approximately 10× presentation scale.
- `medcore_soldier_patch_scene.py` — Blender scene generator.
- `export_medcore_web_glb.py` — exports the interactive web-viewer model to `../../model-assets/med-core-system.glb`.
- `../../model-assets/` — static GLB and render posters used by the website's 3D model tab.
- `assets/army-soldier-desert-camouflage.glb` — CC0 textured soldier reference mesh; see `assets/README.md`.

## Design basis

- The patch is worn high on the back of the upper arm, over the upper triceps, just above the back armpit fold (1.37 m on this mesh; the elbow is at about 1.17 m and the top of the shoulder at about 1.55 m). `docs/패치부착예시_1.png` shows the inner, torso-facing side; the model now uses the triceps side instead. At this height the inner side of the arm merges with the torso on the CC0 mesh, so the generator fits the arm's cross-section from the outside, opens the sleeve only over the outer, back and front of the arm, and lets the strap's inner run stay hidden under the sleeve where the arm rests against the body. The patch sits under the uniform sleeve with the sensor face on the skin. It is not adhesive: the patch body has a strap slot on each end, and an elastic strap threads through both slots, wraps the arm and closes with velcro on the outer side of the arm.
- The patch faces away from the front overview camera, so the overview's dashed leader starts at the band where it turns out of sight; the close-up is taken from behind.
- To show a part that is normally hidden, the generator cuts a window in the sleeve over the visible side of the strap (clean horizontal and vertical cuts, a skin surface underneath, and visible fabric edges). The cut-away is a presentation convention, also kept in the web GLB.
- The physical patch is represented as a low-profile 50 × 35 mm concept that follows the curve of the arm. The exploded stack separates the flexible cover, low-profile cell, MCU/BLE board with optical PPG and motion sensor, dual temperature points, and the housing base: the skin-contact face with temperature and PPG windows, with the strap slots on both ends. The exploded stack is enlarged for explanation and is not a production drawing.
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

Quick low-sample check that writes only to the given folder (no .blend, no web assets):

```powershell
blender -b --python .\medcore_soldier_patch_scene.py -- --preview <folder>
```

## Project references

- `docs/패치부착예시_1.png`
- `docs/패치부착예시_2.png`
- `docs/pipeline.md`
- [MED-CORE demo pipeline](https://med-core-seven.vercel.app/)
