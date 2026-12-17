# Renders text-free base views from the saved MED-CORE .blend files for image-to-image work.
# Opens the file, hides labels and overlays, renders to OUT_DIR. Never saves the .blend.
#   blender -b FILE.blend --python clean_render.py -- OUT_DIR {mvp|flow} [spp]
import bpy, os, re, sys

argv = sys.argv[sys.argv.index("--") + 1:]
OUT, MODE = argv[0], argv[1]
SPP = int(argv[2]) if len(argv) > 2 else 64
os.makedirs(OUT, exist_ok=True)


def tree(o):
    yield o
    for c in o.children:
        yield from tree(c)


def hide(o):
    for x in tree(o):
        x.animation_data_clear()      # keyed visibility would undo the hide at render time
        x.hide_render = True


def setup(scene, w, h):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = SPP
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False


def shot(scene, cam, name, w, h):
    setup(scene, w, h)
    scene.camera = bpy.data.objects[cam]
    scene.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)
    print("WROTE", scene.render.filepath)


if MODE == "mvp":
    sc = bpy.context.scene
    for o in list(sc.objects):
        if o.get("camera_overlay") or o.type == "FONT" and not o.name.startswith("Terminal ·"):
            hide(o)
        if o.name.startswith(("Hero zoom leader", "BLE link")):
            hide(o)
    shot(sc, "Camera · hero overview", "base-overview.png", 1800, 1012)
    shot(sc, "Camera · wearable patch on soldier", "base-closeup.png", 1200, 1200)
    shot(sc, "Camera · exploded patch stack", "base-stack.png", 1600, 1000)

elif MODE == "flow":
    sc = bpy.context.scene            # run with -S "보고 전달 · 전경 스틸" so it is the active scene
    assert sc.name == "보고 전달 · 전경 스틸", sc.name
    sc.frame_set(sc.frame_end)
    graphic = re.compile(r"^(0[1-4] |Closed network · anchor|Fork · |Patch bubble|Card copy|Arrival ring)")
    for o in list(sc.objects):
        if o.parent is None and graphic.match(o.name):
            hide(o)
        if o.parent and o.parent.type == "CAMERA":
            hide(o)
        if o.name.startswith("Still "):
            hide(o)
    shot(sc, "Camera · report flow", "base-flow.png", 1920, 1080)
