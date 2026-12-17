# MED-CORE interactive 3D assets

These static files power the `3D 모델` tab in `index.html`.

- `med-core-system.glb` is exported from the Blender presentation scene by `video/blender/export_medcore_web_glb.py`.
- The PNG files are render posters copied from the Blender generator: overview, upper-arm placement, and exploded sensor stack.
- Readings and terminal alerts in the model are illustrative demo values. This is not operational sensor data or a validated medical device.
- `med-core-report-flow.mp4` and `med-core-report-flow.jpg` show the report reaching 지통실 and 대대의무대 under the gallery. They are web copies of the animation and still in `video/blender/report-flow/` (MP4 re-encoded with faststart, no audio; still saved as JPEG). This MP4 is outside `video/`, so it is stored in plain git, not Git LFS: Vercel does not fetch LFS files.
- `MED-CORE_3D_new.mp4` is the full MED-CORE presentation video (about 76 seconds, Korean narration and background audio) shown in the `BLENDER · 보고 전달 과정` card. It is stored here, outside `video/`, so Vercel can serve it without Git LFS.
