"""MED-CORE report flow: field -> closed-network server -> command post and battalion medical unit.

A separate Blender scene that adds the stage-3 step of the MED-CORE video: the squad
leader's terminal turns the checked first aid into the emergency patient card (SBAR), the
card goes to the on-premises server inside the unit's closed network, and the same card
reaches the command post (지통실) and the battalion medical unit (대대의무대) at once.

It does not change ../medcore_soldier_patch_scene.py or anything it writes; it only
imports that script's helpers (materials, text, the CC0 soldier and the strap-mounted
upper-arm patch). The card image is ../../public/emergency-card.png, page 1 of
docs/응급환자개인카드_MC-20260721-A03-1315.pdf.

Run from this folder with Blender 5.x:
  blender -b --python medcore_report_flow_scene.py
      -> med-core-report-flow.blend, med-core-report-flow.png, med-core-report-flow.mp4
  blender -b --python medcore_report_flow_scene.py -- --check DIR [--frames 1,100,200,330]
      -> quick low-sample renders into DIR only; nothing in the repo is written.

The .blend holds two scenes that share the same objects:
  "보고 전달 · 전경 스틸"   Cycles, the overview still (last frame, with title and notes)
  "보고 전달 · 애니메이션"  EEVEE, 1920x1080, 30 fps, with subtitles
All values are demo values. This is a concept scene, not a validated system.
"""

import math
import os
import shutil
import subprocess
import sys
import tempfile

import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER_DIR = os.path.dirname(HERE)
sys.dont_write_bytecode = True   # leave no __pycache__ next to the main scene script
if BLENDER_DIR not in sys.path:
    sys.path.insert(0, BLENDER_DIR)
import medcore_soldier_patch_scene as base  # noqa: E402  helpers only; its main() is not run

CARD_PNG = os.path.abspath(os.path.join(BLENDER_DIR, "..", "public", "emergency-card.png"))
OUT_BLEND = os.path.join(HERE, "med-core-report-flow.blend")
OUT_STILL = os.path.join(HERE, "med-core-report-flow.png")
OUT_MP4 = os.path.join(HERE, "med-core-report-flow.mp4")

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default=None):
    return ARGS[ARGS.index(name) + 1] if name in ARGS else default


CHECK_DIR = opt("--check")
CHECK_FRAMES = [int(f) for f in (opt("--frames") or "").split(",") if f]

# ───────── timeline (30 fps) ─────────
FPS = 30
END = 330
CHECKS = (10, 22, 34, 46)       # first-aid items ticked on the terminal
MAKE_CARD = 54                  # "→ 응급환자 개인카드 자동 생성"
TUBE0 = (54, 70)                # terminal -> card
CARD_IN = (64, 78)              # card appears
REVEAL = (66, 112)              # card fills in from the top
SBAR_ON = 100                   # SBAR section highlighted
DOME = (124, 152)               # closed network rises
FLY1 = (132, 176)               # copy: card -> server
SERVER_PULSE = (172, 194)
SPLIT = (186, 234)              # copies: server -> command post and medical unit
ARRIVE = 236

# ───────── layout (metres, Z up, the camera looks toward +Y) ─────────
SOLDIER = (-6.6, -1.2)
TERMINAL = Vector((-4.2, -2.9, 1.15))
TERMINAL_YAW = 14
TERMINAL_SCALE = 1.15
BUBBLE = Vector((-4.2, -3.2, 3.9))
BUBBLE_R = .62
CARD = Vector((-2.1, -1.6, 2.45))
CARD_W = 1.5
CARD_H = CARD_W * 1754 / 1240
COPY_W = .62
COPY_H = COPY_W * 1754 / 1240
SERVER = Vector((.4, 3.4, 0))
SERVER_TOP = SERVER + Vector((0, -.1, 2.32))
HQ = Vector((5.2, 4.2, 0))
MED = Vector((5.0, -2.6, 0))
HQ_HOVER = HQ + Vector((0, -.4, 3.5))
MED_HOVER = MED + Vector((0, -.4, 3.25))
DOME_C = Vector((.2, .9, 0))
DOME_R = (11.0, 8.0, 5.4)

# Camera keys: frame, camera location, look-at point.
CAM_KEYS = [
    (1, (-3.9, -14.6, 5.2), (-5.2, -2.3, 2.35)),
    (44, (-3.5, -14.4, 5.3), (-4.9, -2.3, 2.4)),
    (100, (-1.8, -11.6, 4.5), (-2.6, -2.0, 2.2)),
    (128, (-1.6, -12.4, 5.1), (-2.4, -1.6, 2.1)),
    (200, (4.0, -24.2, 18.8), (.6, 1.0, 1.0)),
    (END, (4.7, -23.9, 18.6), (.6, 1.0, 1.0)),
]
LABEL_REF = 24.0      # labels keep the size they have at this camera distance
OV_D = 2.0            # camera-space overlay depth; lens 50 / 36 mm -> half width .72, half height .405

FIRST_AID = ("즉시 행군 중지, 그늘로 이동", "군장·장구 풀기", "의식·호흡 확인", "물·아이스팩으로 냉각 시작")


# ───────── small helpers ─────────
def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = .15
    bpy.context.collection.objects.link(o)
    o.location = loc
    if parent:
        o.parent = parent
    return o


def adopt(objs, parent):
    for o in objs:
        if o.parent is None:
            o.parent = parent
    return objs


def new_objects(fn, *a, **k):
    before = set(bpy.data.objects)
    result = fn(*a, **k)
    return result, [o for o in bpy.data.objects if o not in before]


def no_shadow(*objs):
    for o in objs:
        o.visible_shadow = False


def tree_of(o):
    out = [o]
    for c in o.children:
        out += tree_of(c)
    return out


def track(o, cam):
    """Keep `o` parallel to the image plane (labels stay level on screen)."""
    c = o.constraints.new("COPY_ROTATION")
    c.target = cam
    return c


def distance_scale(o, anchor, cam, expr):
    """Scale `o` from its anchor's distance to the camera (d), e.g. 'd / 24.0'."""
    for i in range(3):
        fc = o.driver_add("scale", i)
        drv = fc.driver
        drv.type = "SCRIPTED"
        v = drv.variables.new()
        v.name = "d"
        v.type = "LOC_DIFF"
        v.targets[0].id = anchor
        v.targets[1].id = cam
        drv.expression = expr
        if not drv.is_simple_expression:
            print("WARNING: driver is not a simple expression:", expr)


def set_interp(kind):
    bpy.context.preferences.edit.keyframe_new_interpolation_type = kind


def visible(objs, on=None, off=None):
    """Keyframe render and viewport visibility: shown from `on` until `off`."""
    for o in objs:
        for f, hidden in ((0, on is not None), (on, False), (off, True)):
            if f is None:
                continue
            o.hide_render = hidden
            o.hide_viewport = hidden
            o.keyframe_insert("hide_render", frame=f)
            o.keyframe_insert("hide_viewport", frame=f)


def pop(o, on=None, off=None, dur=7):
    """Scale-in at `on`, scale-out at `off` (keyframed)."""
    tiny = (1e-4,) * 3
    if on is not None and on > 1:
        o.scale = tiny
        o.keyframe_insert("scale", frame=on - 1)
        o.scale = (1.08,) * 3
        o.keyframe_insert("scale", frame=on + dur - 2)
        o.scale = (1,) * 3
        o.keyframe_insert("scale", frame=on + dur)
    if off is not None:
        o.scale = (1,) * 3
        o.keyframe_insert("scale", frame=off - 5)
        o.scale = tiny
        o.keyframe_insert("scale", frame=off)


def smooth01(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def arc(a, b, lift, n=56):
    a, b = Vector(a), Vector(b)
    m = (a + b) / 2 + Vector((0, 0, lift))
    return [(1 - t) ** 2 * a + 2 * (1 - t) * t * m + t * t * b for t in (i / n for i in range(n + 1))]


def along(pts, t):
    """Point at fraction t of the polyline's length."""
    lens = [(pts[i + 1] - pts[i]).length for i in range(len(pts) - 1)]
    goal = sum(lens) * max(0.0, min(1.0, t))
    for i, L in enumerate(lens):
        if goal <= L or i == len(lens) - 1:
            return pts[i].lerp(pts[i + 1], goal / L if L else 0)
        goal -= L
    return pts[-1]


def sock(node, ident, out=False):
    return next(s for s in (node.outputs if out else node.inputs) if s.identifier == ident)


# ───────── materials ─────────
def fade_mat(name, color, strength=1.0, alpha=1.0, front=None, depth_fade=None):
    """Unlit colour mixed with transparency; the 'Alpha' value node is keyframed.
    With `front` set, faces seen from outside get alpha*front and the far, inner side alpha.
    depth_fade=(y_near, y_far, k): alpha*k at local y_near rising to alpha at y_far."""
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    a = nt.nodes.new("ShaderNodeValue")
    a.name = "Alpha"
    a.outputs[0].default_value = alpha
    fac = a.outputs[0]
    if front is not None:
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        side = nt.nodes.new("ShaderNodeMath")
        side.operation = "MULTIPLY_ADD"          # backfacing * (1 - front) + front
        nt.links.new(geo.outputs["Backfacing"], side.inputs[0])
        side.inputs[1].default_value = 1 - front
        side.inputs[2].default_value = front
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        nt.links.new(side.outputs[0], mul.inputs[0])
        nt.links.new(a.outputs[0], mul.inputs[1])
        fac = mul.outputs[0]
    if depth_fade is not None:
        y0, y1, k = depth_fade
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Object"], sep.inputs[0])
        mr = nt.nodes.new("ShaderNodeMapRange")
        nt.links.new(sep.outputs["Y"], mr.inputs["Value"])
        mr.inputs["From Min"].default_value = y0
        mr.inputs["From Max"].default_value = y1
        mr.inputs["To Min"].default_value = k
        mr.inputs["To Max"].default_value = 1.0
        mul2 = nt.nodes.new("ShaderNodeMath")
        mul2.operation = "MULTIPLY"
        nt.links.new(mr.outputs["Result"], mul2.inputs[0])
        nt.links.new(fac, mul2.inputs[1])
        fac = mul2.outputs[0]
    nt.links.new(fac, mix.inputs[0])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def key_alpha(m, frames_values):
    node = m.node_tree.nodes["Alpha"]
    for f, v in frames_values:
        node.outputs[0].default_value = v
        node.outputs[0].keyframe_insert("default_value", frame=f)


def key_strength(m, frames_values, socket="Emission Strength"):
    nt = m.node_tree
    node = nt.nodes.get("Principled BSDF") or next(n for n in nt.nodes if n.type == "EMISSION")
    s = node.inputs[socket] if socket in node.inputs else node.inputs["Strength"]
    for f, v in frames_values:
        s.default_value = v
        s.keyframe_insert("default_value", frame=f)


def image_mat(name, img, reveal=None, coords="UV", radius=None):
    """Unlit image. reveal=(f0, f1) fills it in from the top over those frames.
    coords='OBJECT' maps a disc of `radius` (local XY) onto the image."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 1.0
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tc = nt.nodes.new("ShaderNodeTexCoord")
    if coords == "OBJECT":
        tex.extension = "EXTEND"
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Location"].default_value = (.5, .5, 0)
        mp.inputs["Scale"].default_value = (.5 / radius, .5 / radius, 1)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        nt.links.new(mp.outputs["Vector"], tex.inputs["Vector"])
    else:
        nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])
    color = tex.outputs["Color"]
    if reveal:
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["UV"], sep.inputs[0])
        r = nt.nodes.new("ShaderNodeValue")
        r.name = "Alpha"          # keyed with key_alpha: 0 = blank paper, 1 = full card
        add = nt.nodes.new("ShaderNodeMath")
        add.operation = "ADD"
        nt.links.new(sep.outputs["Y"], add.inputs[0])
        nt.links.new(r.outputs[0], add.inputs[1])
        gt = nt.nodes.new("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        nt.links.new(add.outputs[0], gt.inputs[0])
        gt.inputs[1].default_value = 1.0
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        nt.links.new(gt.outputs[0], sock(mix, "Factor_Float"))
        sock(mix, "A_Color").default_value = (.93, .92, .90, 1)
        nt.links.new(color, sock(mix, "B_Color"))
        color = sock(mix, "Result_Color", out=True)
        key_alpha(m, [(reveal[0], 0.0), (reveal[1], 1.0)])
    nt.links.new(color, em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return m


# ───────── geometry pieces ─────────
def rounded_plane(name, w, h, m, round_frac=.3):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
    o = bpy.context.object
    o.name = name
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("Rounded corners", "BEVEL")
    b.affect = "VERTICES"
    b.width = min(w, h) * round_frac
    b.segments = 6
    base.use_mat(o, m)
    no_shadow(o)
    return o


def disc(name, r, m, z=0.0, verts=64):
    bpy.ops.mesh.primitive_circle_add(vertices=verts, radius=r, fill_type="NGON", location=(0, 0, z))
    o = bpy.context.object
    o.name = name
    base.use_mat(o, m)
    no_shadow(o)
    return o


def check_icon(name, size, M, parent):
    """Green disc with a white tick, facing local +Z."""
    r = size * .46
    root = empty(name + " · tick", parent=parent)
    d = disc(name + " · tick disc", r, M["ok_flat"])
    t = base.tube(name + " · tick mark", [(-.45 * r, .02 * r, .004), (-.1 * r, -.33 * r, .004), (.46 * r, .36 * r, .004)],
                  M["white_flat"], .085 * r)
    no_shadow(t)
    adopt([d, t], root)
    return root


def text_flat(name, body, loc, size, m, bold=False, align_x="LEFT"):
    o = base.text3d(name, body, loc, size, m, rot=(0, 0, 0), bold=bold, align_x=align_x)
    no_shadow(o)
    return o


def label(name, at, lines, M, cam, show=None, hide=None, pad=.11, bg="card", align="CENTER", expr=None,
          parent=None):
    """Annotation that faces the camera and keeps its on-screen size.

    lines: dicts with t (text), size, bold, mat (key in M), icon ('check').
    Returns (anchor, pop container)."""
    A = empty(name + " · anchor", at, parent)
    if parent is None:
        track(A, cam)
    B = empty(name + " · screen size", parent=A)
    if expr != "none":
        distance_scale(B, A, cam, expr or "d / %.1f" % LABEL_REF)
    C = empty(name + " · pop", parent=B)
    if not lines:
        pop(C, show, hide)
        return A, C
    widths = []
    for ln in lines:
        w = base.est_width(ln["t"], ln["size"])
        if ln.get("icon"):
            w += ln["size"] * 1.15
        widths.append(w)
    gap = .3
    H = sum(ln["size"] for ln in lines) + gap * sum(ln["size"] for ln in lines[1:]) + 2 * pad
    W = max(widths) + 2 * pad
    if bg:
        rounded_plane(name + " · card", W, H, M[bg + "_flat"] if bg + "_flat" in M else M[bg]).parent = C
    y = H / 2 - pad
    for i, (ln, w) in enumerate(zip(lines, widths)):
        if i:
            y -= gap * ln["size"]
        base_y = y - ln["size"] * .84
        x = -w / 2 if align == "CENTER" else -W / 2 + pad
        if ln.get("icon") == "check":
            ic = check_icon(name, ln["size"], M, C)
            ic.location = (x + ln["size"] * .46, base_y + ln["size"] * .34, .012)
            x += ln["size"] * 1.15
        text_flat(f"{name} · {ln['t'][:14]}", ln["t"], (x, base_y, .012), ln["size"],
                  M[ln.get("mat", "ink_flat")], bold=ln.get("bold", False)).parent = C
        y -= ln["size"]
    pop(C, show, hide)
    return A, C


def line(t, size=.18, bold=False, mat="ink_flat", icon=None):
    return {"t": t, "size": size, "bold": bold, "mat": mat, "icon": icon}


def tree(name, loc, h, m_leaf, m_trunk):
    x, y = loc
    bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=.09 * h / 2.2, depth=.6 * h / 2.2, location=(x, y, .3 * h / 2.2))
    trunk = bpy.context.object
    trunk.name = name + " · trunk"
    base.use_mat(trunk, m_trunk)
    bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=.62 * h / 2.2, radius2=0, depth=h * .78,
                                    location=(x, y, .45 * h / 2.2 + h * .39))
    leaf = bpy.context.object
    leaf.name = name + " · crown"
    leaf.rotation_euler.z = (x * 7 + y * 3) % 1.0
    base.use_mat(leaf, m_leaf)


def build_terminal(M):
    """Squad leader's edge terminal (same body as the main MVP scene) showing the first-aid check."""
    box, text3d = base.box, base.text3d
    root = empty("Squad leader terminal · report flow")
    made = []

    def keep(o):
        made.append(o)
        return o
    keep(box("Terminal body", (0, 0, 0), (.58, .16, .95), M["dark"], .07))
    keep(box("Terminal bezel", (0, -.09, .025), (.49, .018, .78), M["navy"], .045))
    keep(box("Terminal display", (0, -.103, .035), (.43, .009, .68), M["screen"], .032))
    keep(text3d("Terminal · header", "MED-CORE", (-.19, -.112, .31), .04, M["ivory"], bold=True))
    keep(text3d("Terminal · mode", "엣지 AI  ·  오프라인  ·  13:15", (-.19, -.112, .258), .021, M["teal"]))
    keep(box("Terminal · alert banner", (0, -.114, .2), (.37, .008, .066), M["coral"], .014))
    keep(text3d("Terminal · alert", "경고 · A-03", (-.165, -.122, .189), .028, M["navy"], bold=True))
    keep(text3d("Terminal · first aid", "응급처치 체크", (-.19, -.112, .125), .021, M["ivory"], bold=True))
    fills = []
    for i, item in enumerate(FIRST_AID):
        z = .075 - i * .058
        keep(box(f"Terminal · check box {i + 1}", (-.17, -.111, z + .007), (.028, .006, .028), M["metal"], .004))
        f = keep(box(f"Terminal · check mark {i + 1}", (-.17, -.117, z + .007), (.022, .006, .022), M["ok"], .003))
        fills.append(f)
        keep(text3d(f"Terminal · item {i + 1}", item, (-.145, -.113, z), .0185, M["ivory"]))
    gen = keep(text3d("Terminal · card made", "→ 응급환자 개인카드 자동 생성", (-.19, -.114, -.215), .0195,
                      M["teal"], bold=True))
    keep(text3d("Terminal · record note", "체크한 조치는 그대로 기록", (-.19, -.113, -.262), .016, M["metal"]))
    for i in range(3):
        keep(box("Terminal hardware key", (-.12 + i * .12, -.105, -.43), (.07, .025, .028), M["metal"], .008))
    keep(base.disk("Terminal side alarm key", (.30, -.01, .25), .025, .026, M["coral"], rot=(0, math.pi / 2, 0)))
    adopt(made, root)
    for f, frame in zip(fills, CHECKS):
        pop(f, frame, dur=5)
    pop(gen, MAKE_CARD, dur=6)
    root.location = TERMINAL
    root.rotation_euler = (0, 0, math.radians(TERMINAL_YAW))
    root.scale = (TERMINAL_SCALE,) * 3
    return root


def building(name, loc, w, d, h, wall, roof, yaw, windows=(.14, .36)):
    box = base.box
    root = empty(name)
    parts = [
        box(name + " · walls", (0, 0, h / 2), (w, d, h), wall, .04),
        box(name + " · roof", (0, 0, h + .11), (w + .34, d + .34, .22), roof, .05),
        box(name + " · plinth", (0, 0, .05), (w + .12, d + .12, .1), roof, .02),
        box(name + " · door", (-w * .18, -d / 2 - .02, .66), (.72, .06, 1.3), M_["glass"], .02),
    ]
    for i, xx in enumerate(w * k for k in windows):
        parts.append(box(f"{name} · window {i + 1}", (xx, -d / 2 - .02, h * .58), (.62, .06, .52), M_["glass"], .02))
    adopt(parts, root)
    root.location = loc
    root.rotation_euler.z = math.radians(yaw)
    return root


def sign(name, root, text, d, h, w=1.5):
    plate = base.box(name + " · sign", (-0.0, -d / 2 - .045, h - .36), (w, .04, .36), M_["cream"], .02)
    t = base.text3d(name + " · sign text", text, (0, -d / 2 - .07, h - .45), .22, M_["ink"], bold=True,
                    align_x="CENTER")
    adopt([plate, t], root)


def build_hq(M):
    w, d, h = 3.4, 2.6, 2.5
    root = building("지통실 · command post", HQ, w, d, h, M["hq_wall"], M["hq_roof"], 8)
    sign("지통실", root, "지통실", d, h)
    mast = base.rod("지통실 · antenna mast", (1.15, .75, h + .22), (1.15, .75, h + 1.5), .045, .03, M["metal"], 8)
    dish = base.disk("지통실 · dish", (.55, .7, h + .5), .3, .06, M["ivory"], rot=(math.radians(60), 0, math.radians(-30)))
    lamp = base.uv("지통실 · antenna lamp", (1.15, .75, h + 1.56), (.075, .075, .075), M["lamp"], 16, 10)
    adopt([mast, dish, lamp], root)
    return root


def build_med(M):
    w, d, h = 3.4, 2.4, 2.3
    root = building("대대의무대 · battalion medical unit", MED, w, d, h, M["med_wall"], M["med_roof"], 10,
                    windows=(.1,))
    sign("대대의무대", root, "대대의무대", d, h, w=1.9)
    # Medical mark as in the video: an orange cross on a white disc (not the protective emblem).
    em_parts = [base.disk("대대의무대 · mark disc", (w * .34, -d / 2 - .04, h * .55), .4, .03, M["white"])]
    for dims in ((.48, .02, .14), (.14, .02, .48)):
        em_parts.append(base.box("대대의무대 · mark bar", (w * .34, -d / 2 - .065, h * .55), dims, M["accent"], .005))
    adopt(em_parts, root)
    return root


def build_ambulance(M, loc, yaw):
    box = base.box
    root = empty("Ambulance")
    parts = [
        box("Ambulance · body", (0, 0, .78), (2.0, 1.06, 1.05), M["white"], .07),
        box("Ambulance · cab", (1.32, 0, .6), (.72, 1.0, .74), M["white"], .07),
        box("Ambulance · windscreen", (1.66, 0, .78), (.05, .84, .3), M["glass"], .01),
        box("Ambulance · stripe L", (.2, -.54, .74), (2.6, .02, .14), M["accent"], 0),
        box("Ambulance · stripe R", (.2, .54, .74), (2.6, .02, .14), M["accent"], 0),
        box("Ambulance · light bar", (.75, 0, 1.34), (.42, .26, .08), M["siren"], .02),
    ]
    for x in (-.62, .95):
        for y in (-.5, .5):
            parts.append(base.disk("Ambulance · wheel", (x, y, .22), .22, .16, M["black"], rot=(math.pi / 2, 0, 0)))
    adopt(parts, root)
    root.location = loc
    root.rotation_euler.z = math.radians(yaw)
    return root


def build_server(M):
    box = base.box
    root = empty("On-premises AI server")
    parts = [
        box("Server · plinth", (0, 0, .06), (1.35, 1.05, .12), M["hq_roof"], .02),
        box("Server · rack", (0, 0, 1.12), (.92, .8, 2.0), M["dark"], .05),
        box("Server · door", (0, -.41, 1.12), (.8, .02, 1.84), M["screen"], .02),
    ]
    for r in range(8):
        z = .4 + r * .2
        parts.append(box(f"Server · unit {r + 1}", (-.05, -.425, z), (.62, .012, .1), M["navy"], .008))
        for c in range(3):
            parts.append(box("Server · LED", (.3 + c * .035, -.432, z), (.018, .01, .018), M["led_server"], 0))
    adopt(parts, root)
    root.location = SERVER
    root.rotation_euler.z = math.radians(6)
    return root


def build_dome(M):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=(0, 0, 0))
    shell = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(shell.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context="VERTS")
    bm.to_mesh(shell.data)
    bm.free()
    shell.data.transform(Matrix.Diagonal((*DOME_R, 1)))
    base.smooth(shell)
    shell.name = "Closed network dome · fill"
    shell.location = DOME_C
    base.use_mat(shell, M["dome_fill"])
    wire = shell.copy()
    wire.data = shell.data.copy()
    wire.name = "Closed network dome · wire"
    bpy.context.collection.objects.link(wire)
    wire.data.materials.clear()
    base.use_mat(wire, M["dome_wire"])
    mod = wire.modifiers.new("Network lines", "WIREFRAME")
    mod.thickness = .022
    mod.use_replace = True
    ring_pts = [(DOME_C.x + DOME_R[0] * math.cos(t), DOME_C.y + DOME_R[1] * math.sin(t), .04)
                for t in (2 * math.pi * i / 160 for i in range(160))]
    ring = base.tube("Closed network dome · ground ring", ring_pts, M["dome_ring"], .07, cyclic=True)
    no_shadow(shell, wire, ring)
    for o in (shell, wire):
        o.scale = (1, 1, .02)
        o.keyframe_insert("scale", frame=DOME[0])
        o.scale = (1, 1, 1)
        o.keyframe_insert("scale", frame=DOME[1])
    key_alpha(M["dome_fill"], [(DOME[0], 0), (DOME[0] + 12, .08)])
    key_alpha(M["dome_wire"], [(DOME[0], 0), (DOME[0] + 12, .55)])
    key_alpha(M["dome_ring"], [(DOME[0], 0), (DOME[0] + 16, .9)])
    return shell, wire, ring


def card_group(name, at, w, mat, M, cam, back=True):
    """Card plane facing the camera. Returns (anchor, pop container)."""
    A = empty(name + " · anchor", at)
    track(A, cam)
    C = empty(name + " · pop", parent=A)
    h = w * 1754 / 1240
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
    p = bpy.context.object
    p.name = name + " · page"
    p.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    base.use_mat(p, mat)
    p.parent = C
    if back:
        bk = rounded_plane(name + " · edge", w + .04 * w, h + .04 * w, M["paper_edge"], .02)
        bk.location.z = -.006
        bk.parent = C
    no_shadow(p)
    return A, C


def path_tube(name, pts, m, r, t0, t1):
    o = base.tube(name, [tuple(p) for p in pts], m, r)
    c = o.data
    c.use_fill_caps = True
    c.bevel_factor_mapping_end = "SPLINE"
    c.bevel_factor_end = 0.0
    c.keyframe_insert("bevel_factor_end", frame=t0)
    c.bevel_factor_end = 1.0
    c.keyframe_insert("bevel_factor_end", frame=t1)
    no_shadow(o)
    visible([o], on=t0)
    return o


def fly(anchor, pts, f0, f1, s0, s1):
    set_interp("LINEAR")
    for f in range(f0, f1 + 1):
        t = smooth01((f - f0) / (f1 - f0))
        anchor.location = along(pts, t)
        anchor.keyframe_insert("location", frame=f)
        anchor.scale = (s0 + (s1 - s0) * t,) * 3
        anchor.keyframe_insert("scale", frame=f)
    set_interp("BEZIER")


def overlay(cam, coll, name, text, x, y, size, m, bold=False, align_x="LEFT"):
    """Text fixed in camera space. The camera is aimed by a constraint, so its rotation is
    taken from the evaluated matrix, not from rotation_euler."""
    o = base.text3d(name, text, (0, 0, 0), size, m, rot=(0, 0, 0), bold=bold, align_x=align_x)
    # Set the matrix itself: location/rotation set above are not in matrix_world until the
    # depsgraph updates, and to_camera() reads matrix_world.
    o.matrix_world = cam.matrix_world @ Matrix.Translation((x, y, -OV_D))
    return to_camera(o, cam, coll)


def overlay_card(cam, coll, name, x, y, w, h, m):
    """Rounded card in camera space; (x, y) is its top-left corner."""
    o = rounded_plane(name, w, h, m, .3)
    o.matrix_world = cam.matrix_world @ Matrix.Translation((x + w / 2, y - h / 2, -(OV_D + .01)))
    return to_camera(o, cam, coll)


def to_camera(o, cam, coll):
    mw = o.matrix_world.copy()
    o.parent = cam
    o.matrix_parent_inverse = cam.matrix_world.inverted()
    o.matrix_world = mw
    for c in list(o.users_collection):
        c.objects.unlink(o)
    coll.objects.link(o)
    no_shadow(o)
    return o


# ───────── the close-up shown in the bubble ─────────
def render_patch_closeup(W, path, samples):
    scene = bpy.context.scene
    c = W["center"]
    n = W["normal"]
    cam_loc = c + n * .42 + Vector((0, 0, .05))
    cam = base.camera("Camera · patch close-up (temporary)", tuple(cam_loc), tuple(c), .21)
    key = base.area("Close-up key (temporary)", tuple(cam_loc + Vector((-.25, 0, .35))), tuple(c), 9, .6)
    fill = base.area("Close-up fill (temporary)", tuple(cam_loc + Vector((.3, -.1, -.1))), tuple(c), 3.5, .6)
    keep = (scene.camera, scene.render.resolution_x, scene.render.resolution_y,
            scene.render.resolution_percentage, scene.cycles.samples, scene.render.filepath)
    scene.camera = cam
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    scene.cycles.samples = samples
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    (scene.camera, scene.render.resolution_x, scene.render.resolution_y,
     scene.render.resolution_percentage, scene.cycles.samples, scene.render.filepath) = keep
    for o in (cam, key, fill):
        bpy.data.objects.remove(o, do_unlink=True)


def render_scene_cli(blend, scene_name, out, what):
    """Render one scene of a saved .blend in a fresh Blender process (see main)."""
    cmd = [bpy.app.binary_path, "--factory-startup", "-b", blend, "-S", scene_name, "-o", out] + what
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    tail = "\n".join((res.stdout + res.stderr).splitlines()[-15:])
    if res.returncode != 0 or "Error" in tail:
        raise RuntimeError("Render of %s failed:\n%s" % (scene_name, tail))
    print(tail)


M_ = {}


def main():
    base.clear_scene()
    base.FONTS = base.load_fonts()
    bpy.context.preferences.filepaths.save_version = 0   # no .blend1 next to the output
    scene = bpy.context.scene
    scene.name = "보고 전달 · 전경 스틸"
    world_bg = scene.world
    world_bg.node_tree.nodes["Background"].inputs["Strength"].default_value = .38

    shared = bpy.data.collections.new("MED-CORE 보고 전달 · 공용")
    scene.collection.children.link(shared)
    still_ui = bpy.data.collections.new("전경 스틸 · 제목과 주석")
    scene.collection.children.link(still_ui)
    layer = scene.view_layers[0]
    layer.active_layer_collection = next(lc for lc in layer.layer_collection.children if lc.collection == shared)

    mat, flat = base.mat, base.flat_mat
    M = M_
    M.update({
        "skin": mat("Skin · warm realistic mannequin", (.42, .26, .18), rough=.68),
        "ivory": mat("Warm ceramic / textile", (.82, .78, .68), rough=.4),
        "dark": mat("Graphite polymer", (.055, .075, .08), rough=.38, metal=.12),
        "navy": mat("Deep navy display frame", (.07, .10, .17), rough=.35),
        "screen": mat("OLED · dark glass", (.014, .026, .034), rough=.17, metal=.1),
        "teal": mat("Signal teal", (.13, .66, .56), rough=.32, emission=.28),
        "coral": mat("Alert coral", (.87, .32, .20), rough=.38, emission=.08),
        "metal": mat("Sensor silver", (.46, .53, .52), rough=.27, metal=.72),
        "blue": mat("Patch housing · reference blue", (.10, .27, .55), rough=.45),
        "slate": mat("Elastic band · dark slate", (.075, .09, .115), rough=.86),
        "velcro": mat("Velcro tab · grey olive", (.32, .33, .29), rough=.95),
        "sleeve_edge": mat("Sleeve cut edge · desert uniform", (.47, .37, .24), rough=.92),
        "ok": mat("Check green", (.16, .62, .34), rough=.4, emission=.35),
        "floor": mat("Warm studio floor", (.72, .67, .59), rough=.92),
        "ground": mat("Unit ground · dry grass", (.56, .55, .40), rough=.95),
        "field": mat("Training field · sand", (.70, .63, .47), rough=.95),
        "leaf": mat("Tree · olive", (.20, .27, .14), rough=.85),
        "leaf2": mat("Tree · sage", (.27, .33, .18), rough=.85),
        "trunk": mat("Tree trunk", (.24, .17, .11), rough=.9),
        "hq_wall": mat("Command post · warm concrete", (.74, .70, .61), rough=.8),
        "hq_roof": mat("Roof · dark slate", (.28, .26, .24), rough=.7),
        "med_wall": mat("Medical unit · white", (.90, .89, .86), rough=.7),
        "med_roof": mat("Medical unit · orange roof", (.80, .38, .18), rough=.6),
        "glass": mat("Window · dark glass", (.05, .07, .09), rough=.15, metal=.2),
        "white": mat("Painted white", (.93, .92, .90), rough=.5),
        "black": mat("Tyre rubber", (.04, .04, .045), rough=.8),
        "accent": mat("MED-CORE accent orange", (.86, .38, .16), rough=.45, emission=.15),
        "lamp": mat("Antenna lamp", (.95, .35, .18), rough=.3, emission=.5),
        "siren": mat("Ambulance light bar", (.95, .35, .18), rough=.3, emission=.2),
        "led_server": mat("Server LEDs", (.13, .80, .62), rough=.3, emission=.6),
        "ink": mat("Sign ink", (.04, .045, .06), rough=.6),
        "cream": mat("Sign plate cream", (.93, .90, .83), rough=.6),
        "ink_flat": flat("Label ink · flat", (.035, .04, .055), 1.0),
        "muted_flat": flat("Label muted · flat", (.15, .145, .14), 1.0),
        "ok_flat": flat("Label green · flat", (.07, .52, .28), 1.0),
        "accent_flat": flat("Label accent · flat", (.80, .33, .12), 1.0),
        "white_flat": flat("Label white · flat", (.98, .98, .97), 1.05),
        "card_flat": flat("Label card · cream", (.97, .955, .925), 1.04),
        "pill_flat": flat("Label pill · accent", (.86, .38, .16), 1.0),
        "soft_flat": flat("Label card · soft accent", (.99, .90, .83), 1.02),
        "teal_flat": flat("Callout teal · flat", (.08, .50, .43), 1.0),
        "paper_edge": flat("Card edge · warm grey", (.70, .68, .64), 1.0),
        "dome_fill": fade_mat("Closed network · fill", (.98, .62, .38), 1.0, 0, front=0.0),
        "dome_wire": fade_mat("Closed network · lines", (.92, .45, .18), 1.2, 0, depth_fade=(-DOME_R[1], DOME_R[1] * .4, .25)),
        "dome_ring": fade_mat("Closed network · ground ring", (.90, .42, .16), 1.3, 0),
    })

    # ── lights (shared by the close-up pre-pass and the scene)
    bpy.ops.object.light_add(type="SUN", location=(-6, -9, 14))
    sun = bpy.context.object
    sun.name = "Sun · warm afternoon"
    sun.data.energy = 1.25
    sun.data.color = (1.0, .95, .88)
    sun.data.angle = math.radians(5)
    sun.rotation_euler = (Vector((0, 0, 0)) - sun.location).to_track_quat("-Z", "Y").to_euler()
    base.area("Fill · soft sky above", (2, -8, 13), (0, 0, 0), 700, 14)

    # ── A-03 with the strap-mounted patch on the upper triceps (same build as the main scene)
    soldier = base.import_field_soldier(*SOLDIER)
    W = base.add_wearable_patch(M, soldier)
    tmp = tempfile.mkdtemp(prefix="medcore-flow-")
    bubble_png = os.path.join(tmp, "patch-closeup.png")
    render_patch_closeup(W, bubble_png, 6 if CHECK_DIR else 32)
    if CHECK_DIR:
        os.makedirs(CHECK_DIR, exist_ok=True)
        shutil.copy(bubble_png, os.path.join(CHECK_DIR, "patch-closeup.png"))
    bubble_img = bpy.data.images.load(bubble_png)
    bubble_img.pack()
    card_img = bpy.data.images.load(CARD_PNG, check_existing=True)
    card_img.pack()

    # ── ground, platform, trees
    base.box("Studio floor", (0, 0, -.42), (200, 200, .09), M["floor"], 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=128, radius=1, depth=1, location=(DOME_C.x, DOME_C.y, -.18))
    plat = bpy.context.object
    plat.name = "Unit ground · platform"
    plat.scale = (DOME_R[0] + .7, DOME_R[1] + .7, .36)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bv = plat.modifiers.new("Soft edge", "BEVEL")
    bv.width = .1
    bv.segments = 3
    base.use_mat(plat, M["ground"])
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=.02, location=(-5.4, -1.9, .002))
    field = bpy.context.object
    field.name = "B 훈련장 · sand"
    field.scale = (2.9, 1.9, 1)
    base.use_mat(field, M["field"])
    for i, (x, y, h) in enumerate([(-9.4, 1.2, 2.3), (-8.2, 3.8, 2.0), (-5.6, 5.6, 2.4), (-2.8, 6.4, 1.9),
                                   (-9.6, -2.4, 1.9), (-1.0, -6.2, 1.7), (9.2, 1.6, 2.2), (9.8, -2.8, 1.8),
                                   (8.8, 5.2, 1.9), (-3.2, 2.6, 1.8), (1.6, -6.0, 1.6), (2.6, 6.8, 1.8)]):
        tree(f"Tree {i + 1}", (x, y), h, M["leaf" if i % 2 else "leaf2"], M["trunk"])

    # ── animation camera (shared) and its target
    target = empty("Camera target")
    bpy.ops.object.camera_add(location=CAM_KEYS[0][1])
    cam = bpy.context.object
    cam.name = "Camera · report flow"
    cam.data.lens = 50
    cam.data.sensor_width = 36
    cam.data.clip_start = .1
    cam.data.clip_end = 300
    ct = cam.constraints.new("TRACK_TO")
    ct.target = target
    ct.track_axis = "TRACK_NEGATIVE_Z"
    ct.up_axis = "UP_Y"
    for f, loc, look in CAM_KEYS:
        cam.location = loc
        cam.keyframe_insert("location", frame=f)
        target.location = look
        target.keyframe_insert("location", frame=f)

    # ── 01 field: terminal, bubble with the patch close-up
    build_terminal(M)
    A, C = label("Patch bubble", BUBBLE, [], M, cam, bg=None, expr="sqrt(d / 12.0)")
    ring = base.torus("Patch bubble · ring", (0, 0, .004), BUBBLE_R, .022, M["teal"])
    ring.parent = C
    ring.rotation_euler = (0, 0, 0)
    face = disc("Patch bubble · close-up", BUBBLE_R, image_mat("Patch close-up · bubble", bubble_img, coords="OBJECT",
                                                               radius=BUBBLE_R))
    face.parent = C
    no_shadow(ring, face)
    cap_lines = [line("A-03 · 위팔 뒤쪽(삼두 윗부분)", .135, True),
                 line("패치를 스트랩으로 감아 소매 안에 착용", .11, mat="muted_flat")]
    cap_w = max(base.est_width(ln["t"], ln["size"]) for ln in cap_lines) + 2 * .07
    # To the left of the bubble: above the soldier's head, clear of the card on the right.
    label("Patch bubble caption", (-(BUBBLE_R + .08 + cap_w / 2), 0, .01), cap_lines,
          M, cam, pad=.07, expr="none", parent=C)
    lateral = W["prof"].point(0.0, W["z"], .01)
    lead_to = BUBBLE + Vector((0, .02, 0))
    dashes = max(1, int((lead_to - lateral).length / .09))
    for i in range(dashes):
        dash = base.rod("Patch bubble · leader", tuple(lateral.lerp(lead_to, i / dashes)),
                        tuple(lateral.lerp(lead_to, (i + .55) / dashes)), .012, .012, M["teal"], 8)
        no_shadow(dash)
    label("01 terminal", TERMINAL + Vector((1.45, -.3, .05)),
          [line("01  분대장 단말 · 엣지 AI", .2, True), line("체크한 응급처치를 그대로 기록", .16, mat="muted_flat")],
          M, cam)

    # ── 02 emergency patient card (page 1 of the PDF)
    card_m = image_mat("Emergency patient card · reveal", card_img, reveal=REVEAL)
    copy_m = image_mat("Emergency patient card · copy", card_img)
    A_card, C_card = card_group("02 emergency card", CARD, CARD_W, card_m, M, cam)
    pop(C_card, CARD_IN[0], dur=CARD_IN[1] - CARD_IN[0])
    # SBAR section: x .19-.93, y .295-.44 of the page, from the top.
    sb = empty("02 card · SBAR highlight", parent=C_card)
    x0, x1 = -CARD_W / 2 + .19 * CARD_W, -CARD_W / 2 + .93 * CARD_W
    y0, y1 = CARD_H / 2 - .295 * CARD_H, CARD_H / 2 - .44 * CARD_H
    t = .016
    for nm, (cx, cy, w, h) in {"top": ((x0 + x1) / 2, y0, x1 - x0 + t, t), "bottom": ((x0 + x1) / 2, y1, x1 - x0 + t, t),
                               "left": (x0, (y0 + y1) / 2, t, y0 - y1), "right": (x1, (y0 + y1) / 2, t, y0 - y1)}.items():
        bar = rounded_plane(f"SBAR frame · {nm}", w, h, M["pill_flat"], .0)
        bar.location = (cx, cy, .01)
        bar.parent = sb
    pill = rounded_plane("SBAR pill", .62, .13, M["pill_flat"], .5)
    pill.location = (x1 - .31, y0 + .1, .012)
    pill.parent = sb
    tx = text_flat("SBAR pill · text", "SBAR 자동 정리", (x1 - .31, y0 + .072, .02), .078, M["white_flat"], True, "CENTER")
    tx.parent = sb
    pop(sb, SBAR_ON, dur=6)
    label("02 card", CARD + Vector((0, 0, CARD_H / 2 + .42)),
          [line("02  응급환자 개인카드 자동 정리", .2, True), line("SBAR 포함 · MC-20260721-A03-1315", .16,
                                                                mat="muted_flat")],
          M, cam, show=CARD_IN[0] + 4)
    p0 = arc(TERMINAL + Vector((.38, -.05, .52)), CARD + Vector((-CARD_W / 2 - .02, 0, -.1)), .45)
    path_tube("Path · terminal to card", p0, M["teal"], .032, *TUBE0)

    # ── 03 closed network and the on-premises server
    build_dome(M)
    label("Closed network", (DOME_C.x, DOME_C.y, DOME_R[2] + .45),
          [line("부대 폐쇄망 안에서만 처리", .2, True, mat="accent_flat")], M, cam, show=DOME[0] + 14, bg="soft")
    srv = build_server(M)
    key_strength(M["led_server"], [(1, .6), (SERVER_PULSE[0], .6), (SERVER_PULSE[0] + 6, 4.0),
                                   (SERVER_PULSE[1], 1.2)])
    label("03 server", SERVER + Vector((2.2, -1.2, .4)),
          [line("03  온프레미스 AI 서버", .2, True), line("부대 폐쇄망 안에서 정리 · 전송", .16, mat="muted_flat")],
          M, cam, show=FLY1[0] + 10)
    p1 = arc(CARD + Vector((.35, .1, CARD_H / 2 + .02)), SERVER_TOP, 1.5)
    path_tube("Path · card to server", p1, M["teal"], .032, *FLY1)
    A1, C1 = card_group("Card copy · to server", p1[0], COPY_W, copy_m, M, cam)
    visible(tree_of(A1), FLY1[0], FLY1[1] + 2)
    fly(A1, p1, FLY1[0], FLY1[1], .7, .45)

    # ── 04 command post and battalion medical unit, at the same time
    build_hq(M)
    build_med(M)
    build_ambulance(M, MED + Vector((2.6, .8, 0)), -62)
    key_strength(M["lamp"], [(f, 3.0 if (f // 12) % 2 else .3) for f in range(1, END + 1, 12)])
    key_strength(M["siren"], [(1, .2), (ARRIVE, .2)] +
                 [(f, 4.0 if (f // 8) % 2 else .2) for f in range(ARRIVE + 2, END + 1, 8)])
    label("Fork", SERVER_TOP + Vector((0, 0, .75)), [line("동시 전송", .17, True, mat="white_flat")], M, cam,
          show=SPLIT[0], bg="pill", pad=.08)
    for key, hover, lift, place, sub in (("지통실", HQ_HOVER, 1.0, Vector((2.2, 0, -.15)), "후송·통제 판단"),
                                         ("대대의무대", MED_HOVER, 1.2, Vector((2.3, 0, -.1)), "수용 준비")):
        pts = arc(SERVER_TOP, hover, lift)
        path_tube(f"Path · server to {key}", pts, M["teal"], .032, *SPLIT)
        A2, C2 = card_group(f"Card copy · {key}", pts[0], COPY_W, copy_m, M, cam)
        visible(tree_of(A2), SPLIT[0])
        fly(A2, pts, SPLIT[0], SPLIT[1], .55, 1.0)
        tick = check_icon(f"Card copy · {key}", .22, M, C2)
        tick.location = (COPY_W / 2 - .02, COPY_H / 2 - .02, .03)
        pop(tick, ARRIVE + 4, dur=6)
        ring_m = fade_mat(f"Arrival ring · {key}", (.12, .70, .45), 2.0, 0)
        roof_z = 2.75 if key == "지통실" else 2.55
        glow = base.torus(f"Arrival ring · {key}", (hover.x, hover.y + .4, roof_z), 1.0, .05, ring_m)
        no_shadow(glow)
        glow.scale = (.8, .8, 1)
        glow.keyframe_insert("scale", frame=ARRIVE)
        glow.scale = (2.6, 2.6, 1)
        glow.keyframe_insert("scale", frame=ARRIVE + 26)
        key_alpha(ring_m, [(ARRIVE - 1, 0), (ARRIVE, .95), (ARRIVE + 26, 0)])
        name = "04  " + key
        label(f"04 {key} · before", hover + place, [line(name, .22, True), line(sub, .16, mat="muted_flat")],
              M, cam, show=SPLIT[0] + 6, hide=ARRIVE + 2)
        label(f"04 {key} · received", hover + place,
              [line(name, .22, True), line(f"13:16 수신 · {sub}", .16, True, mat="ok_flat", icon="check")],
              M, cam, show=ARRIVE + 2)

    # ── still overlays (title, notes) on the last frame
    scene.frame_set(END)
    bpy.context.view_layer.update()
    layer.active_layer_collection = next(lc for lc in layer.layer_collection.children if lc.collection == still_ui)
    ink, muted = M["ink_flat"], M["muted_flat"]
    overlay(cam, still_ui, "Still title", "MED-CORE  |  응급 보고 전달 과정 · 지통실 · 대대의무대",
            -.68, .345, .027, ink, True)
    overlay(cam, still_ui, "Still subtitle",
            "분대장 단말의 처치 기록 → 응급환자 개인카드(SBAR) → 부대 폐쇄망 온프레미스 서버 → 지통실·대대의무대 동시 수신",
            -.68, .312, .0155, ink)
    overlay(cam, still_ui, "Still disclaimer",
            "개념 장면 · 시연용 가상 데이터(A-03 · 2026-07-21 13:15) · 검증된 의료기기 아님 · 결정은 의무 인력과 지휘관",
            -.68, -.388, .0135, muted)
    overlay(cam, still_ui, "Still KCMVP note", "폐쇄망·KCMVP는 설계 목표이며 인증을 뜻하지 않음",
            .68, -.388, .0135, muted, align_x="RIGHT")

    # ── animation scene: same objects, EEVEE, subtitles
    anim = bpy.data.scenes.new("보고 전달 · 애니메이션")
    anim.collection.children.link(shared)
    anim_ui = bpy.data.collections.new("애니메이션 · 자막")
    anim.collection.children.link(anim_ui)
    anim.world = scene.world
    anim.camera = cam
    for s in (scene, anim):
        s.frame_start, s.frame_end = 1, END
        s.render.fps = FPS
        s.render.resolution_x, s.render.resolution_y = 1920, 1080
        s.render.resolution_percentage = 100
        s.view_settings.view_transform = "AgX"
        s.view_settings.look = "AgX - Medium High Contrast"
    anim.render.engine = "BLENDER_EEVEE"
    anim.eevee.taa_render_samples = 16
    scene.camera = cam
    scene.frame_current = END

    def caption(key, text, on, off):
        w = base.est_width(text, .021) + .05
        objs = [overlay_card(cam, anim_ui, f"Caption card · {key}", -w / 2, -.300, w, .052, M["card_flat"]),
                overlay(cam, anim_ui, f"Caption · {key}", text, 0, -.333, .021, ink, True, align_x="CENTER")]
        visible(objs, on, off)

    caption("1", "처치 기록은 분대장 단말에서 응급환자 개인카드로 자동 정리되고", 6, 120)
    caption("2", "부대 폐쇄망 안의 온프레미스 서버를 거쳐 지통실과 대대의무대로 동시에 전송됩니다", 124, 236)
    caption("3", "같은 보고를 받은 지통실은 후송·통제를, 대대의무대는 수용 준비를 바로 시작합니다", 240, END + 1)
    overlay(cam, anim_ui, "Header", "MED-CORE · 응급 보고 전달 과정", .68, .35, .022, ink, True, align_x="RIGHT")
    overlay(cam, anim_ui, "Header note", "시연용 가상 데이터 · A-03 · 2026-07-21 13:15", .68, .322, .0125, muted,
            align_x="RIGHT")
    overlay(cam, anim_ui, "Anim disclaimer", "개념 장면 · 폐쇄망·KCMVP는 설계 목표이며 인증을 뜻하지 않음",
            -.68, -.39, .0105, muted)

    # ── render
    # The still renders here. The animation scene renders in a second Blender process opened
    # on the saved file with that scene active: rendering a scene that is not the active one
    # from this process evaluates the shared, animated objects at the active scene's frame.
    shutil.rmtree(tmp, ignore_errors=True)
    r = anim.render
    r.image_settings.media_type = "VIDEO"
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.ffmpeg.audio_codec = "NONE"
    r.filepath = "//render/med-core-report-flow_"
    if CHECK_DIR:
        os.makedirs(CHECK_DIR, exist_ok=True)
        scene.cycles.samples = 8
        scene.render.resolution_percentage = 50
        scene.render.filepath = os.path.join(CHECK_DIR, "still.png")
        bpy.ops.render.render(write_still=True)
        if CHECK_FRAMES:
            r.resolution_percentage = 50
            anim.eevee.taa_render_samples = 12
            r.image_settings.media_type = "IMAGE"
            r.image_settings.file_format = "PNG"
            blend = os.path.join(CHECK_DIR, "check.blend")
            bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
            render_scene_cli(blend, anim.name, os.path.join(CHECK_DIR, "f####"),
                             ["-f", ",".join(str(f) for f in CHECK_FRAMES)])
        return

    scene.cycles.samples = 32
    scene.render.filepath = OUT_STILL
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND, compress=True)
    bpy.ops.render.render(write_still=True)
    vid_dir = tempfile.mkdtemp(prefix="medcore-flow-video-")
    render_scene_cli(OUT_BLEND, anim.name, os.path.join(vid_dir, "flow_"), ["-a"])
    made = [f for f in os.listdir(vid_dir) if f.endswith(".mp4")]
    if not made:
        raise RuntimeError("No MP4 was written to " + vid_dir)
    shutil.move(os.path.join(vid_dir, made[0]), OUT_MP4)
    shutil.rmtree(vid_dir, ignore_errors=True)
    print("Wrote", OUT_BLEND, OUT_STILL, OUT_MP4)


if __name__ == "__main__":
    main()
