"""Export the presentation scene as a browser-friendly GLB.

Run after medcore_soldier_patch_scene.py:
  blender -b --python export_medcore_web_glb.py
"""

import os
import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
SCENE = os.path.join(ROOT, "med-core-upper-arm-mvp.blend")
OUT = os.path.abspath(os.path.join(ROOT, "..", "..", "model-assets", "med-core-system.glb"))
os.makedirs(os.path.dirname(OUT), exist_ok=True)

bpy.ops.wm.open_mainfile(filepath=SCENE)

# Convert non-camera text and bevelled curves (terminal labels, graph, and BLE
# path) to meshes so the browser export preserves them without exporting the
# camera-facing editorial captions.
convertible = [
    obj for obj in bpy.context.scene.objects
    if obj.type in {"CURVE", "FONT", "SURFACE"} and not obj.get("camera_overlay")
]
bpy.ops.object.select_all(action="DESELECT")
for obj in convertible:
    obj.select_set(True)
if convertible:
    bpy.context.view_layer.objects.active = convertible[0]
    bpy.ops.object.convert(target="MESH")

# Keep the textured soldier, wearable, exploded sensor stack, terminal and
# connecting geometry. The studio floor and camera-space captions are omitted.
bpy.ops.object.select_all(action="DESELECT")
included = []
for obj in bpy.context.scene.objects:
    if obj.type != "MESH" or obj.name == "Ground plane" or obj.get("camera_overlay"):
        continue
    obj.select_set(True)
    included.append(obj.name)

if not included:
    raise RuntimeError("No MED-CORE model meshes selected for the web GLB")
bpy.context.view_layer.objects.active = bpy.context.scene.objects.get(included[0])
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_yup=True,
    export_cameras=False,
    export_lights=False,
    export_apply=True,
    export_materials="EXPORT",
    export_image_format="AUTO",
    export_extras=True,
)
print("Web GLB:", OUT)
print("Included geometry objects:", len(included))
