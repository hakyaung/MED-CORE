"""Build a detailed MED-CORE upper-arm wearable MVP concept in Blender.

Run from this folder with Blender 5.x:
  blender -b --python medcore_soldier_patch_scene.py

The patch is worn on the back of the upper arm, over the triceps, under the sleeve.
It is an illustrative prototype concept, not a medical device or validated product.
"""

import math
import os
import shutil
import sys
import bpy
from mathutils import Matrix, Vector


ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_BLEND = os.path.join(ROOT, "med-core-upper-arm-mvp.blend")
OUT_HERO = os.path.join(ROOT, "med-core-upper-arm-mvp.png")
OUT_DETAIL = os.path.join(ROOT, "med-core-patch-exploded-detail.png")
OUT_WEARER = os.path.join(ROOT, "med-core-wearer-patch-closeup.png")
SOLDIER_GLB = os.path.join(ROOT, "assets", "army-soldier-desert-camouflage.glb")
WEB_ASSET_DIR = os.path.abspath(os.path.join(ROOT, "..", "..", "model-assets"))
# `-- --preview DIR`: quick low-sample renders into DIR; nothing in the repo is written.
PREVIEW_DIR = sys.argv[sys.argv.index("--preview") + 1] if "--preview" in sys.argv else None
if PREVIEW_DIR:
    OUT_HERO, OUT_DETAIL, OUT_WEARER = (os.path.join(PREVIEW_DIR, os.path.basename(p)) for p in (OUT_HERO, OUT_DETAIL, OUT_WEARER))


def spp(n):
    return 6 if PREVIEW_DIR else n


def mat(name, color, rough=0.62, metal=0.0, emission=0.0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emission:
        p.inputs["Emission Color"].default_value = (*color, 1)
        p.inputs["Emission Strength"].default_value = emission
    return m


def camo_mat(name):
    m = mat(name, (0.20, 0.25, 0.18), rough=0.88)
    n = m.node_tree.nodes
    links = m.node_tree.links
    p = n.get("Principled BSDF")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.4
    noise.inputs["Detail"].default_value = 1.0
    noise.inputs["Roughness"].default_value = 0.72
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.035, 0.055, 0.038, 1)
    ramp.color_ramp.elements[1].position = 0.79
    ramp.color_ramp.elements[1].color = (0.22, 0.21, 0.14, 1)
    middle = ramp.color_ramp.elements.new(0.51)
    middle.color = (0.095, 0.13, 0.085, 1)
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], p.inputs["Base Color"])
    return m


def use_mat(obj, m):
    obj.data.materials.append(m)
    return obj


def smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def uv(name, loc, scale, m, seg=40, rings=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    use_mat(o, m)
    smooth(o)
    return o


def box(name, loc, dims, m, bevel=0.025, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.dimensions = dims
    o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new("Rounded textile/product edges", "BEVEL")
        b.width = bevel
        b.segments = 4
        o.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    use_mat(o, m)
    return o


def rod(name, a, b, r1, r2, m, vertices=32):
    a, b = Vector(a), Vector(b)
    v = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=r1, radius2=r2,
                                     depth=v.length, location=(a + b) / 2)
    o = bpy.context.object
    o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = v.to_track_quat("Z", "Y")
    use_mat(o, m)
    smooth(o)
    return o


def tube(name, pts, m, width=0.008, cyclic=False):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.resolution_u = 16
    c.bevel_depth = width
    c.bevel_resolution = 4
    s = c.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, xyz in zip(s.points, pts):
        p.co = (*xyz, 1)
    s.use_cyclic_u = cyclic
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    use_mat(o, m)
    return o


def torus(name, loc, major, minor, m, axis=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=48, minor_segments=12, location=loc)
    o = bpy.context.object
    o.name = name
    if axis is not None:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = Vector(axis).to_track_quat("Z", "Y")
    o.scale = scale
    use_mat(o, m)
    smooth(o)
    return o


def profile_mesh(name, cx, cy, profiles, m, segments=48, subdiv=2):
    """Smooth human/clothing surface from (z, width, depth, y-offset) rings."""
    verts = []
    faces = []
    for z, rx, ry, dy in profiles:
        for i in range(segments):
            a = 2 * math.pi * i / segments
            verts.append((cx + rx * math.cos(a), cy + dy + ry * math.sin(a), z))
    for j in range(len(profiles) - 1):
        for i in range(segments):
            a = j * segments + i
            b = j * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple((len(profiles) - 1) * segments + i for i in range(segments)))
    mesh = bpy.data.meshes.new(name + " mesh")
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(m)
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    smooth(o)
    if subdiv:
        mod = o.modifiers.new("Tailored smooth profile", "SUBSURF")
        mod.levels = subdiv
        mod.render_levels = subdiv
    return o


def disk(name, loc, radius, depth, m, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth,
                                        location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    use_mat(o, m)
    smooth(o)
    return o


def load_fonts():
    regular_path = r"C:\Windows\Fonts\malgun.ttf"
    bold_path = r"C:\Windows\Fonts\malgunbd.ttf"
    fonts = {"regular": None, "bold": None}
    for key, path in (("regular", regular_path), ("bold", bold_path)):
        if os.path.exists(path):
            try:
                fonts[key] = bpy.data.fonts.load(path, check_existing=True)
            except Exception:
                pass
    return fonts


FONTS = {"regular": None, "bold": None}


def has_hangul(s):
    return any("가" <= ch <= "힣" for ch in s)


def est_width(s, size):
    """Rough rendered width of a label (Malgun Gothic), for card and callout layout."""
    return sum(size * (0.96 if has_hangul(ch) else 0.58 if ch != " " else 0.3) for ch in s)


def flat_mat(name, color, strength=1.0):
    """Unlit emission material for captions, cards and callout lines."""
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return m


def text3d(name, body, loc, size, m, rot=(math.pi / 2, 0, 0), bold=False,
           align_x="LEFT", align_y="BOTTOM_BASELINE"):
    data = bpy.data.curves.new(name, "FONT")
    data.body = body
    data.size = size
    data.extrude = 0.0006
    # Hangul keeps natural spacing; only Latin caption lines get light tracking.
    data.space_character = 1.0 if has_hangul(body) else 1.06
    data.align_x = align_x
    data.align_y = align_y
    chosen = FONTS["bold" if bold else "regular"]
    if chosen:
        data.font = chosen
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    use_mat(o, m)
    return o


def camera(name, loc, target, scale):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object
    c.name = name
    c.rotation_euler = (Vector(target) - c.location).to_track_quat("-Z", "Y").to_euler()
    c.data.type = "ORTHO"
    c.data.ortho_scale = scale
    c.data.lens = 52
    c.data.clip_end = 200
    return c


def area(name, loc, target, power, size):
    bpy.ops.object.light_add(type="AREA", location=loc)
    o = bpy.context.object
    o.name = name
    o.data.energy = power
    o.data.shape = "DISK"
    o.data.size = size
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()
    return o


def overlay(cam, name, text, x, y, size, m, bold=False, depth=2.0,
            align_x="LEFT", align_y="BOTTOM_BASELINE"):
    loc = cam.matrix_world @ Vector((x, y, -depth))
    obj = text3d(name, text, loc, size, m, rot=cam.rotation_euler, bold=bold,
                 align_x=align_x, align_y=align_y)
    obj["camera_overlay"] = True
    return obj


def overlay_path(cam, name, pts, m, width=.0025, depth=1.98):
    """Callout line drawn in camera space (always in front of the model)."""
    world = [tuple(cam.matrix_world @ Vector((p[0], p[1], -depth))) for p in pts]
    o = tube(name, world, m, width)
    o["camera_overlay"] = True
    return o


def overlay_line(cam, name, a, b, m, width=.0025, depth=1.98):
    return overlay_path(cam, name, [a, b], m, width, depth)


def overlay_dot(cam, name, x, y, r, m, depth=1.98):
    loc = cam.matrix_world @ Vector((x, y, -depth))
    bpy.ops.mesh.primitive_circle_add(vertices=32, radius=r, fill_type="NGON",
                                      location=loc, rotation=cam.rotation_euler)
    o = bpy.context.object
    o.name = name
    use_mat(o, m)
    o["camera_overlay"] = True
    return o


def overlay_card(cam, name, x, y, w, h, m, depth=2.01):
    """Rounded caption card; (x, y) is its top-left corner in camera space."""
    loc = cam.matrix_world @ Vector((x + w / 2, y - h / 2, -depth))
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=cam.rotation_euler)
    o = bpy.context.object
    o.name = name
    o.scale = (w, h, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("Rounded card corners", "BEVEL")
    b.affect = "VERTICES"
    b.width = min(w, h) * 0.22
    b.segments = 6
    use_mat(o, m)
    o["camera_overlay"] = True
    return o


def cam_xy(cam, world_point):
    """World point -> (x, y) in an orthographic camera's view plane."""
    p = cam.matrix_world.inverted() @ Vector(world_point)
    return p.x, p.y


def spread(ys, gap):
    """Push label rows apart so that neighbours are at least `gap` apart."""
    order = sorted(range(len(ys)), key=lambda i: -ys[i])
    out = list(ys)
    for a, b in zip(order, order[1:]):
        if out[a] - out[b] < gap:
            out[b] = out[a] - gap
    return out


def callouts(cam, items, x_left, x_right, size, m_text, m_line, depth=1.98, gap=None,
             dot=.009, width=.0025, bold_keys=()):
    """Labels on two columns with leader lines that end exactly on their parts.

    items: list of (key, label, world_anchor, side) with side 'L' or 'R'.
    """
    made = []
    gap = gap or size * 2.4
    for side in ("L", "R"):
        rows = [it for it in items if it[3] == side]
        if not rows:
            continue
        anchors = [cam_xy(cam, it[2]) for it in rows]
        ys = spread([a[1] for a in anchors], gap)
        for (key, label, _, _), (ax, ay), ly in zip(rows, anchors, ys):
            col = x_left if side == "L" else x_right
            end = col + (.03 if side == "L" else -.03)
            pts = [(ax, ay)]
            if abs(ly - ay) > 1e-4:
                elbow = end + (.06 if side == "L" else -.06)
                pts.append((elbow, ly))
            pts.append((end, ly))
            made.append(overlay_path(cam, f"Callout line · {key}", pts, m_line, width, depth))
            made.append(overlay_dot(cam, f"Callout dot · {key}", ax, ay, dot, m_line, depth - .001))
            made.append(overlay(cam, f"Callout · {key}", label, col, ly, size, m_text,
                                key in bold_keys, depth,
                                align_x="RIGHT" if side == "L" else "LEFT", align_y="CENTER"))
    return made


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 20
    s.cycles.use_denoising = True
    s.render.resolution_x = 1800
    s.render.resolution_y = 1012
    s.render.resolution_percentage = 100
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.render.image_settings.compression = 18
    s.render.film_transparent = False
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = "AgX - Medium High Contrast"
    s.world = bpy.data.worlds.new("MED-CORE warm studio") if not bpy.data.worlds else bpy.data.worlds[0]
    s.world.use_nodes = True
    bg = s.world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.79, 0.74, 0.66, 1)
    bg.inputs["Strength"].default_value = 0.22
    s.render.resolution_percentage = 100


def build_soldier(mats, cx=-1.78):
    skin, camo, olive, web, black, boot, brass, ivory = (mats[k] for k in
        ("skin", "camo", "olive", "web", "black", "boot", "brass", "ivory"))
    # Tailored field uniform torso, proportioned to a 1.78 m adult figure.
    profile_mesh("Field shirt · fitted torso", cx, 0,
        [(0.73,.23,.135,0),(0.79,.26,.15,0),(0.88,.24,.145,0),
         (1.00,.205,.125,0),(1.12,.23,.135,0),(1.27,.27,.15,0),
         (1.39,.34,.17,0),(1.46,.34,.16,0),(1.50,.27,.13,0)], camo)
    # Collar and neckline.
    uv("Neck", (cx, 0, 1.54), (.085,.09,.14), skin)
    box("Uniform collar · left", (cx-.075,-.11,1.475), (.12,.055,.075), olive, .02, (0,-.26,-.18))
    box("Uniform collar · right", (cx+.075,-.11,1.475), (.12,.055,.075), olive, .02, (0,.26,.18))
    # Combat trousers with shaped hips and individually modeled legs.
    profile_mesh("Field trousers · waist and seat", cx, .015,
        [(.62,.22,.135,0),(.68,.27,.15,0),(.76,.28,.16,0),(.83,.25,.15,0),(.87,.22,.14,0)], camo)
    for side, sign in (("Left",-1),("Right",1)):
        hip=(cx+sign*.135,.015,.72)
        knee=(cx+sign*.155,.025,.39)
        ankle=(cx+sign*.17,.02,.095)
        rod(side+" trouser leg",hip,knee,.138,.092,camo)
        uv(side+" knee articulation",knee,(.093,.096,.095),camo)
        rod(side+" lower trouser leg",knee,ankle,.091,.057,camo)
        # Reinforced knee pad and cargo pocket.
        box(side+" knee reinforcement",(knee[0],-.073,.405),(.16,.045,.13),olive,.028)
        box(side+" cargo pocket",(cx+sign*.245,-.105,.65),(.12,.035,.17),olive,.022)
        box(side+" cargo flap",(cx+sign*.245,-.128,.718),(.125,.018,.035),web,.012)
        # Tall field boots with a visible sole and lace rows.
        bx=cx+sign*.17
        uv(side+" boot upper",(bx,-.022,.082),(.098,.157,.095),boot)
        box(side+" boot sole",(bx,-.03,.025),(.20,.31,.035),black,.015)
        for j in range(4):
            z=.09+j*.026
            tube(side+" boot lace",[(bx-.045,-.145,z),(bx+.045,-.145,z+.008)],brass,.003)
    # Belt and front buckle.
    torus("Field belt",(cx,0,.83),.242,.024,web,scale=(1,.63,1))
    box("Belt buckle",(cx,-.17,.83),(.11,.035,.085),brass,.015)
    box("Buckle inset",(cx,-.191,.83),(.065,.009,.045),black,.007)

    # Low-profile plate carrier; exposed medial upper arm remains clear for patch.
    box("Plate carrier front panel",(cx,-.153,1.245),(.49,.09,.43),olive,.075)
    box("Plate carrier chest panel",(cx,-.204,1.28),(.40,.018,.29),web,.055)
    for z in (1.18,1.235,1.29,1.345):
        box("Carrier MOLLE webbing",(cx,-.22,z),(.34,.014,.014),olive,.005)
    for sign in (-1,1):
        px=cx+sign*.13
        box("Chest utility pouch",(px,-.242,1.28),(.115,.065,.14),web,.018)
        box("Pouch flap",(px,-.279,1.33),(.12,.015,.037),olive,.01)
        disk("Pouch snap",(px,-.289,1.329),.009,.004,brass)
    # Shoulder straps and buckles.
    for sign in (-1,1):
        tube("Carrier shoulder strap",[(cx+sign*.18,-.15,1.42),(cx+sign*.22,-.19,1.49),
                                       (cx+sign*.16,-.215,1.53)],web,.038)
        box("Shoulder strap adjuster",(cx+sign*.18,-.228,1.46),(.055,.025,.035),black,.008)
    # Zipper, stitching and utility radio pouch.
    tube("Shirt front zipper",[(cx,-.145,.91),(cx,-.162,1.11),(cx,-.174,1.43)],web,.006)
    for z in (.95,1.02,1.09):
        box("Zipper tooth",(cx,-.172,z),(.012,.008,.009),brass,.002)
    box("Waist radio pouch",(cx+.30,-.12,.91),(.14,.07,.19),web,.025)
    box("Radio antenna base",(cx+.31,-.12,1.02),(.018,.018,.18),black,.006)

    # Arms: left sleeve rolled to demonstrate the documented patch site.
    left_shoulder=(cx-.29,0,1.405)
    left_elbow=(cx-.62,-.045,1.38)
    left_wrist=(cx-.43,-.075,1.08)
    right_shoulder=(cx+.29,0,1.405)
    right_elbow=(cx+.48,-.025,1.13)
    right_wrist=(cx+.49,-.055,.82)
    for name, shoulder, elbow, wrist in (("Left",left_shoulder,left_elbow,left_wrist),
                                          ("Right",right_shoulder,right_elbow,right_wrist)):
        # Human arm volume under the sleeves.
        rod(name+" upper arm form",shoulder,elbow,.105,.073,skin)
        uv(name+" elbow",elbow,(.078,.077,.08),skin)
        rod(name+" forearm form",elbow,wrist,.074,.048,skin)
        # Hands/gloves with palm, thumb and separated fingers.
        hand=(wrist[0],wrist[1]-.015,wrist[2]-.075)
        uv(name+" glove palm",hand,(.069,.048,.09),black)
        for finger in range(4):
            dx=(finger-1.5)*.026
            start=(hand[0]+dx,hand[1]-.01,hand[2]-.04)
            end=(start[0]+dx*.12,start[1]-.003,start[2]-.105+abs(finger-1.5)*.014)
            rod(name+f" glove finger {finger+1}",start,end,.014,.011,black,20)
        thumb=(hand[0]-.065,hand[1],hand[2]+.005)
        rod(name+" glove thumb",thumb,(thumb[0]-.035,thumb[1]-.006,thumb[2]-.055),.021,.015,black,20)

    # Left shoulder/sleeve ending above the inner upper-arm patch.
    sleeve_end=Vector(left_shoulder).lerp(Vector(left_elbow),.32)
    rod("Left upper sleeve",left_shoulder,sleeve_end,.132,.105,camo)
    uv("Left deltoid cap",left_shoulder,(.145,.132,.13),camo)
    # Rolled cuff follows the arm axis; bare arm and patch are visible below it.
    axis=Vector(left_elbow)-Vector(left_shoulder)
    cuff_center=sleeve_end
    torus("Rolled sleeve cuff",cuff_center,.106,.016,olive,axis=axis,scale=(1,.86,1))
    tube("Left sleeve seam",[tuple(Vector(left_shoulder).lerp(Vector(left_elbow),.12)),
                              tuple(Vector(left_shoulder).lerp(Vector(left_elbow),.2))],web,.003)
    # Left forearm cuff and right full uniform sleeves.
    rod("Left forearm sleeve",left_elbow,left_wrist,.082,.055,camo)
    uv("Left elbow cloth cover",left_elbow,(.082,.082,.08),camo)
    rod("Right upper sleeve",right_shoulder,right_elbow,.13,.088,camo)
    uv("Right deltoid cap",right_shoulder,(.145,.13,.13),camo)
    rod("Right forearm sleeve",right_elbow,right_wrist,.087,.058,camo)
    uv("Right elbow cloth cover",right_elbow,(.085,.085,.085),camo)
    torus("Right wrist cuff",right_wrist,.058,.012,olive,
          axis=Vector(right_wrist)-Vector(right_elbow),scale=(1,.83,1))
    # Shoulder sleeve pocket and blank name/ID panel (no real unit insignia).
    box("Right sleeve utility pocket",(cx+.42,-.105,1.34),(.105,.035,.13),olive,.018)
    box("Blank sleeve ID panel",(cx+.42,-.128,1.40),(.075,.012,.035),ivory,.006)

    # Face with human proportions and restrained features.
    uv("Face · skull",(cx,-.006,1.72),(.111,.115,.14),skin)
    uv("Face · jaw",(cx,-.038,1.635),(.078,.087,.072),skin)
    for sign in (-1,1):
        uv("Ear",(cx+sign*.112,-.005,1.70),(.025,.035,.05),skin)
        uv("Eye socket",(cx+sign*.041,-.108,1.735),(.018,.011,.011),web)
        uv("Eye",(cx+sign*.041,-.117,1.736),(.008,.005,.006),ivory,24,16)
        uv("Pupil",(cx+sign*.041,-.122,1.736),(.0025,.002,.004),black,20,12)
        tube("Eyebrow",[(cx+sign*.065,-.11,1.758),(cx+sign*.04,-.12,1.765),
                         (cx+sign*.018,-.11,1.758)],boot,.006)
    uv("Nose bridge",(cx,-.121,1.704),(.022,.025,.05),skin)
    uv("Nose tip",(cx,-.142,1.683),(.026,.022,.018),skin)
    tube("Mouth",[(cx-.025,-.117,1.655),(cx,-.128,1.651),(cx+.025,-.117,1.655)],boot,.003)
    # Helmet shell, brow lip, ear coverage and chin strap.
    uv("Combat helmet shell",(cx,.005,1.835),(.16,.16,.105),olive)
    uv("Helmet rim",(cx,-.045,1.812),(.174,.145,.027),web)
    box("Helmet front shroud",(cx,-.145,1.827),(.09,.018,.028),black,.008)
    tube("Helmet chin strap",[(cx-.09,-.075,1.69),(cx-.07,-.09,1.625),
                               (cx+.07,-.09,1.625),(cx+.09,-.075,1.69)],web,.008)

    # Upper-inner-arm patch in actual sketch proportions (50 x 35 mm, <10 mm thick).
    # Left arm inner face points toward the body (+X); camera also sees this side.
    arm_center=Vector(left_shoulder).lerp(Vector(left_elbow),.56)
    patch_center=(arm_center.x+.034, arm_center.y-.083, arm_center.z+.005)
    rot=(0,0,-0.18)
    box("Worn patch · flexible housing",patch_center,(.050,.008,.035),web,.009,rot)
    box("Worn patch · skin adhesive",(patch_center[0],patch_center[1]+.006,patch_center[2]),
        (.046,.003,.031),ivory,.008,rot)
    # Subtle optical window; no exterior display or status LED.
    disk("Worn patch · optical window",(patch_center[0],patch_center[1]-.006,patch_center[2]),
         .006,.002,black)
    # Sleeve is intentionally rolled above the patch for the explanatory pose.
    return {"center":cx,"patch":patch_center,"head":(cx,0,1.84)}


def import_field_soldier(cx=-1.78, cy=0.0):
    """Import a textured, static CC0 soldier mesh and place its feet on z=0."""
    if not os.path.exists(SOLDIER_GLB):
        raise FileNotFoundError("Missing CC0 soldier mesh: " + SOLDIER_GLB)
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=SOLDIER_GLB)
    imported = [o for o in bpy.context.scene.objects if o not in before]
    meshes = [o for o in imported if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("The soldier GLB did not contain a mesh")
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
    min_x, max_x = min(v.x for v in corners), max(v.x for v in corners)
    min_y, max_y = min(v.y for v in corners), max(v.y for v in corners)
    min_z = min(v.z for v in corners)
    offset = Vector((cx-(min_x+max_x)/2, cy-(min_y+max_y)/2, -min_z))
    for o in imported:
        o.location += offset
        if o.type == "MESH":
            o.name = "Textured field soldier · CC0 reference mesh"
    bpy.context.view_layer.update()
    return {"objects": imported, "mesh": meshes[0], "center": (cx, cy),
            "height": max(v.z for v in corners)-min_z}


def soldier_ray(soldier, origin, direction, distance=3.0):
    dg = bpy.context.evaluated_depsgraph_get()
    hit, point, normal, face, obj, matrix = bpy.context.scene.ray_cast(
        dg, Vector(origin), Vector(direction).normalized(), distance=distance)
    if hit and obj in soldier["objects"]:
        return point, normal.normalized()
    return None


def surface_basis(normal):
    """Rotation whose local +Y is the surface normal and local +Z is as upright as possible."""
    y = Vector(normal).normalized()
    up = Vector((0, 0, 1))
    z = (up - y * up.dot(y)).normalized()
    x = y.cross(z).normalized()
    return Matrix((x, y, z)).transposed().to_quaternion()


class ArmProfile:
    """Sleeve radius around the upper-arm axis, sampled by angle at a few heights."""

    def __init__(self, soldier, ax, ay, zs, steps=96):
        self.ax, self.ay, self.steps = ax, ay, steps
        self.zs = sorted(zs)
        self.rows = []
        for zz in self.zs:
            row = []
            for i in range(steps):
                t = 2 * math.pi * i / steps
                hit = soldier_ray(soldier, (ax, ay, zz), (math.cos(t), math.sin(t), 0), .2)
                row.append((Vector((hit[0].x - ax, hit[0].y - ay, 0))).length if hit else None)
            # Where the arm meets the torso a ray can stop on vest or body parts that are not
            # the sleeve; drop readings far from the typical radius and fill them below.
            good = sorted(r for r in row if r)
            if good:
                mid = good[len(good) // 2]
                row = [r if r and .6 * mid <= r <= 1.3 * mid else None for r in row]
            good = [r for r in row if r]
            for i, r in enumerate(row):            # fill rare misses from neighbours
                if r is None:
                    k = 1
                    while row[(i - k) % steps] is None and row[(i + k) % steps] is None:
                        k += 1
                    row[i] = row[(i - k) % steps] or row[(i + k) % steps] or (sum(good) / len(good))
            self.rows.append(row)

    def r(self, theta, zz):
        f = (theta % (2 * math.pi)) / (2 * math.pi) * self.steps
        i0 = int(f) % self.steps
        i1 = (i0 + 1) % self.steps
        w = f - int(f)

        def at(row):
            return row[i0] * (1 - w) + row[i1] * w
        zs = self.zs
        if zz <= zs[0]:
            return at(self.rows[0])
        if zz >= zs[-1]:
            return at(self.rows[-1])
        for k in range(len(zs) - 1):
            if zs[k] <= zz <= zs[k + 1]:
                t = (zz - zs[k]) / (zs[k + 1] - zs[k])
                return at(self.rows[k]) * (1 - t) + at(self.rows[k + 1]) * t

    def point(self, theta, zz, offset):
        rr = self.r(theta, zz) + offset
        return Vector((self.ax + rr * math.cos(theta), self.ay + rr * math.sin(theta), zz))

    def theta_of(self, p):
        return math.atan2(p.y - self.ay, p.x - self.ax)


def mesh_object(name, verts, faces, m, smooth_shade=True):
    import bmesh
    me = bpy.data.meshes.new(name + " mesh")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if smooth_shade:
        smooth(o)
        me.set_sharp_from_angle(angle=math.radians(35))
    use_mat(o, m)
    return o


def arc_block(name, prof, th0, th1, z_b, z_t, off_in, off_out, m, n=None, closed=False, bevel=0.0):
    """Solid block that follows the arm surface between two angles (or all the way round)."""
    if closed:
        n = n or prof.steps
        ths = [th0 + 2 * math.pi * i / n for i in range(n)]
    else:
        n = n or max(2, int(abs(th1 - th0) / (2 * math.pi) * prof.steps * 2) + 2)
        ths = [th0 + (th1 - th0) * i / n for i in range(n + 1)]
    verts, faces = [], []
    for th in ths:
        verts += [prof.point(th, z_b, off_in), prof.point(th, z_t, off_in),
                  prof.point(th, z_t, off_out), prof.point(th, z_b, off_out)]
    count = len(ths)
    seg = count if closed else count - 1
    for i in range(seg):
        a, b = 4 * i, 4 * ((i + 1) % count)
        for k in range(4):
            k2 = (k + 1) % 4
            faces.append((a + k, a + k2, b + k2, b + k))
    if not closed:
        last = 4 * (count - 1)
        faces.append((3, 2, 1, 0))
        faces.append((last, last + 1, last + 2, last + 3))
    o = mesh_object(name, verts, faces, m)
    if bevel:
        bv = o.modifiers.new("Soft edges", "BEVEL")
        bv.width = bevel
        bv.segments = 3
        bv.limit_method = "ANGLE"
    return o


def angle_in(th, a, b):
    """True when angle th lies on the arc that runs counter-clockwise from a to b."""
    return (th - a) % (2 * math.pi) <= (b - a) % (2 * math.pi)


def cut_sleeve_window(soldier, prof, z_lo, z_hi, margin=.012, arc=None):
    """Open the sleeve between two heights on the upper arm (clean horizontal cuts).

    With arc=(a, b) only the part of the sleeve between those angles is opened, with
    clean vertical cuts at both ends; the rest (where the arm rests on the torso) stays.
    """
    import bmesh
    removed = 0
    for o in soldier["objects"]:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(mw)

        def on_arm(c, pad, arc_pad=0.0):
            if c.z < z_lo - pad or c.z > z_hi + pad:
                return False
            th = math.atan2(c.y - prof.ay, c.x - prof.ax)
            if arc and not angle_in(th, arc[0] - arc_pad, arc[1] + arc_pad):
                return False
            rr = math.hypot(c.x - prof.ax, c.y - prof.ay)
            return rr <= prof.r(th, min(max(c.z, z_lo), z_hi)) + margin
        for zc in (z_lo, z_hi):
            faces = [f for f in bm.faces if on_arm(f.calc_center_median(), .05, .35)]
            edges = {e for f in faces for e in f.edges}
            verts = {v for f in faces for v in f.verts}
            bmesh.ops.bisect_plane(bm, geom=list(verts) + list(edges) + faces,
                                   plane_co=(0, 0, zc), plane_no=(0, 0, 1))
        if arc:
            for a in arc:
                # Vertical cut through the arm axis, only on faces near that end of the arc.
                near = [f for f in bm.faces if z_lo - .01 < f.calc_center_median().z < z_hi + .01
                        and on_arm(f.calc_center_median(), .01, .35)
                        and abs((math.atan2(f.calc_center_median().y - prof.ay,
                                            f.calc_center_median().x - prof.ax) - a + math.pi)
                                % (2 * math.pi) - math.pi) < .35]
                edges = {e for f in near for e in f.edges}
                verts = {v for f in near for v in f.verts}
                bmesh.ops.bisect_plane(bm, geom=list(verts) + list(edges) + near,
                                       plane_co=(prof.ax, prof.ay, 0),
                                       plane_no=(-math.sin(a), math.cos(a), 0))
        doomed = [f for f in bm.faces if z_lo < f.calc_center_median().z < z_hi
                  and on_arm(f.calc_center_median(), 0)]
        removed += len(doomed)
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bm.transform(mw.inverted())
        bm.to_mesh(o.data)
        bm.free()
        o.data.update()
    return removed


def arm_circle(soldier, z):
    """Centre (x, y) and radius of the +X upper arm at height z.

    Rays come in from the front, the outer side and the back, and a circle is fitted to
    the hits. Above the armpit the inner side of the arm merges with the torso on this
    mesh, so it is left out of the fit.
    """
    import numpy as np
    cx, cy = soldier["center"]
    lat = None
    for j in range(-12, 13):
        hit = soldier_ray(soldier, (cx + 1.2, cy + j * .015, z), (-1, 0, 0), 1.2)
        if hit and (lat is None or hit[0].x > lat.x):
            lat = hit[0]
    if lat is None:
        raise RuntimeError("Could not find the upper arm at z=%.3f" % z)
    gx, gy, r = lat.x - .08, lat.y, .08
    for _ in range(4):
        pts = []
        for d in range(-60, 125, 10):
            t = math.radians(d)
            hit = soldier_ray(soldier, (gx + .35 * math.cos(t), gy + .35 * math.sin(t), z),
                              (-math.cos(t), -math.sin(t), 0), .35)
            if hit:
                pts.append((hit[0].x, hit[0].y))
        rs = sorted(math.hypot(x - gx, y - gy) for x, y in pts)
        pts = [(x, y) for x, y in pts if math.hypot(x - gx, y - gy) < 1.25 * rs[len(rs) // 2]]
        a = np.array([[x, y, 1.0] for x, y in pts])
        b = np.array([-(x * x + y * y) for x, y in pts])
        d_, e_, f_ = np.linalg.lstsq(a, b, rcond=None)[0]
        gx, gy = -d_ / 2, -e_ / 2
        r = math.sqrt(gx * gx + gy * gy - f_)
    return gx, gy, r


def free_arc(soldier, ax, ay, r, zs, margin_deg=7):
    """Angles (radians) of the arm surface that is clear of the torso at every height in zs.

    Starts on the outer side (0) and walks toward the back and the front until a ray
    from the arm centre no longer meets the arm's own surface.
    """
    def ok(deg):
        t = math.radians(deg)
        for zz in zs:
            hit = soldier_ray(soldier, (ax, ay, zz), (math.cos(t), math.sin(t), 0), .3)
            if not hit or not .85 * r < (Vector((hit[0].x - ax, hit[0].y - ay, 0))).length < 1.18 * r:
                return False
        return True
    hi = 0
    while hi < 175 and ok(hi + 2.5):
        hi += 2.5
    lo = 0
    while lo > -175 and ok(lo - 2.5):
        lo -= 2.5
    return math.radians(lo + margin_deg), math.radians(hi - margin_deg)


def add_wearable_patch(mats, soldier, z0=1.37, theta_deg=68):
    """Strap-mounted patch on the back of the upper arm, high on the triceps, under the sleeve.

    theta_deg is measured around the arm axis from the lateral side (+X), so 90 is
    straight back (+Y); 68 sits on the back of the arm leaning to the outside, over the
    long and lateral heads of the triceps. z0=1.37 m is the upper part of the upper arm
    on this mesh (elbow about 1.17 m, top of the shoulder about 1.55 m), just above the
    back armpit fold. The patch body has a strap slot on each end; an elastic strap
    threads through both slots, wraps the arm and closes with velcro on the outer side.
    There is no adhesive. It sits on the skin under the uniform sleeve. At this height
    the inner side of the arm merges with the torso on the CC0 mesh, so the sleeve is
    opened only over the outer, back and front of the arm, and the strap's inner run
    stays hidden under the sleeve where the arm rests against the body.
    """
    ax, ay, r_fit = arm_circle(soldier, z0)
    h = .026                      # half height of the sleeve cut-away window
    z_lo, z_hi = z0 - h, z0 + h
    arc = free_arc(soldier, ax, ay, r_fit, (z_lo - .004, z0, z_hi + .004))
    prof = ArmProfile(soldier, ax, ay, [z_lo - .014, z_lo, z0, z_hi, z_hi + .014])
    removed = cut_sleeve_window(soldier, prof, z_lo, z_hi, arc=arc)

    SKIN = -.0045                 # skin sits a few mm inside the sleeve surface
    a0, a1 = arc
    # Upper arm skin visible through the cut-away (a little wider than the opening).
    arc_block("Upper arm skin · under the sleeve", prof, a0 - .12, a1 + .12, z_lo - .014, z_hi + .014,
              SKIN - .008, SKIN, mats["skin"])
    # Cut edges of the sleeve, so the opening reads as fabric with thickness.
    for tag, zz in (("upper", z_hi), ("lower", z_lo)):
        arc_block(f"Sleeve cut edge · {tag}", prof, a0 - .0028 / r_fit, a1 + .0028 / r_fit,
                  zz - .0028, zz + .0028, SKIN - .0005, .0016, mats["sleeve_edge"])
    for tag, aa in (("front", a0), ("back", a1)):
        arc_block(f"Sleeve cut edge · {tag}", prof, aa - .0028 / r_fit, aa + .0028 / r_fit,
                  z_lo - .0028, z_hi + .0028, SKIN - .0005, .0016, mats["sleeve_edge"], n=2)

    th_p = math.radians(theta_deg)           # back of the arm, over the triceps
    Rp = prof.r(th_p, z0) + SKIN
    reach = (.025 + .0048 + .014 + .004) / Rp   # patch, slot and strap fold-back, plus a little
    if not (a0 < th_p - reach and th_p + reach < a1):
        raise RuntimeError("Sleeve opening %.0f..%.0f deg does not clear the patch at %.0f deg" % (
            math.degrees(a0), math.degrees(a1), theta_deg))
    ang = lambda s: th_p + s / Rp            # arc length (m) along the skin -> angle
    L, PH, PT = .025, .0175, .0075           # patch half length, half height, thickness
    BH = .011                                # strap half height (22 mm strap)
    slot_in, slot_out = L + .0008, L + .0048  # bar position beyond each end of the body

    body = arc_block("Wearable MVP patch · 50 × 35 mm concept", prof, ang(-L), ang(L),
                     z0 - PH, z0 + PH, SKIN, SKIN + PT, mats["blue"], n=24, bevel=.0024)
    body["concept_dimensions_mm"] = "50 x 35 x 7.5; visual concept only"
    body["placement_note"] = ("Back of the upper arm, high on the triceps just above the back armpit fold; "
                              "strap through slots on both ends; worn under the sleeve on the skin")
    mark = arc_block("Wearable patch · cover mark", prof, ang(-.011), ang(.011), z0 - .003, z0 + .003,
                     SKIN + PT - .0004, SKIN + PT + .0008, mats["ivory"], n=8)
    parts = [body, mark]
    for side, sgn in (("left", -1), ("right", 1)):
        a, b = sorted((ang(sgn * slot_in), ang(sgn * slot_out)))
        # Slot frame: a bar the strap passes under, joined to the body above and below.
        parts.append(arc_block(f"Strap slot bar · {side}", prof, a, b, z0 - BH - .0035, z0 + BH + .0035,
                               SKIN + .0038, SKIN + .0072, mats["blue"], n=3, bevel=.0012))
        for zb, zt in ((z0 + BH + .0005, z0 + BH + .0035), (z0 - BH - .0035, z0 - BH - .0005)):
            a2, b2 = sorted((ang(sgn * (L - .002)), ang(sgn * slot_out)))
            parts.append(arc_block(f"Strap slot frame · {side}", prof, a2, b2, zb, zt,
                                   SKIN, SKIN + .0072, mats["blue"], n=3))
        # Strap end folded back over the bar after passing through the slot.
        a3, b3 = sorted((ang(sgn * (slot_in - .0004)), ang(sgn * (slot_out + .014))))
        parts.append(arc_block(f"Strap fold-back · {side}", prof, a3, b3, z0 - BH, z0 + BH,
                               SKIN + .0074, SKIN + .0098, mats["slate"], n=6))
        a4, b4 = sorted((ang(sgn * (slot_in - .0006)), ang(sgn * (slot_in + .0012))))
        parts.append(arc_block(f"Strap loop edge · {side}", prof, a4, b4, z0 - BH, z0 + BH,
                               SKIN + .0010, SKIN + .0096, mats["slate"], n=2))
    # Strap on the skin: from one slot around the front of the arm to the other.
    band = arc_block("Elastic strap · threaded through both slots", prof,
                     ang(slot_in - .0004), ang(-(slot_in - .0004)) + 2 * math.pi,
                     z0 - BH, z0 + BH, SKIN, SKIN + .0024, mats["slate"])
    # Velcro overlap on the outer side of the arm, a little toward the back, where the
    # wearer can reach it and the close-up from behind still sees it.
    th_tab = math.radians(15)
    tab = arc_block("Elastic strap · velcro closure", prof, th_tab - .016 / Rp, th_tab + .016 / Rp,
                    z0 - BH + .0012, z0 + BH - .0012, SKIN + .0024, SKIN + .0046, mats["velcro"], n=6)
    tab_point = prof.point(th_tab, z0, SKIN + .0046)
    tab_normal = Vector((math.cos(th_tab), math.sin(th_tab), 0))
    for part in parts + [band, tab]:
        part["visualization_only"] = True

    outer = prof.point(th_p, z0, SKIN + PT)
    radial = Vector((math.cos(th_p), math.sin(th_p), 0))
    slot_pts = {s: prof.point(ang(sgn * (slot_in + slot_out) / 2), z0 + BH * .55, SKIN + .0098)
                for s, sgn in (("left", -1), ("right", 1))}
    print("Patch: z=%.3f, theta=%.0f deg, R=%.3f, sleeve open %.0f..%.0f deg, faces removed=%d" % (
        z0, math.degrees(th_p), Rp, math.degrees(a0), math.degrees(a1), removed))
    return {"point": outer, "normal": radial, "center": prof.point(th_p, z0, SKIN + PT / 2),
            "arc": arc, "z": z0, "housing": body, "band": band, "prof": prof,
            "skin": SKIN, "theta": th_p, "ang": ang, "slot_pts": slot_pts, "band_half": BH,
            "tab": tab, "tab_point": tab_point, "tab_normal": tab_normal,
            "arm_center": Vector((ax, ay, z0)), "window": (z_lo, z_hi)}


def view_dir(yaw, pitch):
    """Direction from the patch to a camera.

    yaw 0 is in front of the soldier, 180 behind; between 180 and 270 the camera swings
    to the outer side of this arm. pitch>0 looks down from above, pitch<0 looks up.
    """
    yr, pr = math.radians(yaw), math.radians(pitch)
    return Vector((-math.sin(yr) * math.cos(pr), -math.cos(yr) * math.cos(pr), math.sin(pr)))


def choose_patch_view(point, normal):
    """Pick a close-up angle from behind that actually sees the patch on the triceps."""
    dg = bpy.context.evaluated_depsgraph_get()
    scene = bpy.context.scene
    best = None
    for yaw, pitch in ((200, 12), (195, 10), (205, 16), (190, 12), (210, 14), (185, 8),
                       (215, 18), (180, 12), (220, 10), (200, 25), (190, 22), (175, 10)):
        d = view_dir(yaw, pitch)
        facing = d.dot(normal)
        clear = 0
        for off in ((0, 0, 0), (0, 0, .012), (0, 0, -.012), (0, .015, 0), (0, -.015, 0)):
            o = point + normal * .016 + Vector(off)
            hit, *_ = scene.ray_cast(dg, o, d, distance=1.5)
            clear += 0 if hit else 1
        score = (clear, facing)
        if clear == 5 and facing >= .62:
            print("Close-up view: yaw %d pitch %d facing %.2f" % (yaw, pitch, facing))
            return d
        if best is None or score > best[0]:
            best = (score, d, yaw, pitch)
    print("Close-up view (fallback): yaw %d pitch %d clear %d facing %.2f" % (
        best[2], best[3], best[0][0], best[0][1]))
    return best[1]


STACK_CENTER = (.28, -.02, 1.36)


def build_patch_exploded(mats, center=STACK_CENTER):
    """10x enlarged concept stack; actual worn patch remains 50 x 35 mm.

    Layers run from the skin side (bottom) to the outside (top) with clear gaps,
    and every labelled part returns an anchor so callouts land on the right layer.
    """
    ivory, dark, navy, teal, coral, metal, brass, skin, blue, silicone, slate, green = (mats[k] for k in
        ("ivory","dark","navy","teal","coral","metal","brass","skin","blue","silicone","slate","led"))
    x, y, z0 = center
    gap = .05
    layers = [("base", .24), ("thermal", .22), ("pcb", .25), ("battery", .12), ("cover", .24)]
    total = sum(h for _, h in layers) + gap * (len(layers) - 1)
    zc, spans, cur = {}, {}, z0 - total / 2
    for key, h in layers:
        zc[key] = cur + h / 2
        spans[key] = (cur, cur + h)
        cur += h + gap
    a = {}
    # 1. Housing base: the skin-contact face, with windows for the temperature
    #    sensor and the optical heart-rate sensor (no adhesive), and a strap slot
    #    on each end so the elastic strap threads through both sides.
    za = zc["base"]
    box("EXPLODED · housing base · skin-contact face", (x, y-.03, za), (.45, .03, .24), silicone, .05)
    disk("Skin-side window · dual temperature", (x-.12, y-.047, za), .045, .008, coral)
    disk("Skin-side window · temperature probe", (x-.12, y-.052, za), .016, .006, blue)
    disk("Skin-side window · optical heart rate", (x+.11, y-.047, za), .052, .008, dark)
    for dx in (-.02, .02):
        disk("Skin-side window · green LED", (x+.11+dx, y-.053, za+.012), .009, .005, green)
    box("Skin-side window · photodiode", (x+.11, y-.053, za-.018), (.02, .005, .014), metal, .003)
    for sgn in (-1, 1):
        box("Strap slot bar", (x+sgn*.262, y-.05, za), (.028, .03, .19), silicone, .01)
        for dz in (-.088, .088):
            box("Strap slot frame", (x+sgn*.243, y-.04, za+dz), (.065, .028, .022), silicone, .008)
        box("Elastic strap · through the slot", (x+sgn*.325, y-.022, za), (.17, .016, .15), slate, .012)
        box("Elastic strap · folded back over the bar", (x+sgn*.30, y-.074, za), (.08, .014, .15), slate, .012)
    a["base"] = Vector((x-.17, y-.047, za-.095))
    a["strap"] = Vector((x+.375, y-.032, za+.04))
    # 2. Thermal layer with the paired temperature points T1 (skin side) / T2 (outer side).
    zt = zc["thermal"]
    box("EXPLODED · thin thermal barrier", (x, y-.03, zt), (.43, .024, .22), dark, .04)
    box("T1 · skin-side temperature", (x-.12, y-.053, zt), (.060, .02, .045), coral, .012)
    box("T2 · outward-side temperature", (x+.12, y-.053, zt), (.060, .02, .045), coral, .012)
    tube("Heat-flow route", [(x-.085, y-.062, zt), (x+.085, y-.062, zt)], coral, .005)
    a["thermal"] = Vector((x-.12, y-.064, zt))
    # 3. Flex PCB: MCU/BLE (left), optical PPG (right, upper), 3-axis IMU (right, lower).
    zp = zc["pcb"]
    box("EXPLODED · flexible sensor PCB", (x, y-.02, zp), (.42, .028, .25), navy, .035)
    box("MCU / BLE controller", (x-.10, y-.043, zp+.015), (.11, .018, .08), metal, .012)
    for dx in (-.035, 0, .035):
        box("PCB contact", (x-.10+dx, y-.055, zp-.065), (.012, .008, .012), brass, .003)
    disk("PPG optical sensor window", (x+.11, y-.046, zp+.045), .048, .014, dark)
    for dx in (-.02, .02):
        disk("PPG emitter / photodiode", (x+.11+dx, y-.056, zp+.045), .009, .006, teal)
    box("3-axis accelerometer", (x+.11, y-.04, zp-.07), (.055, .016, .035), metal, .009)
    a["mcu"] = Vector((x-.10, y-.053, zp+.015))
    a["ppg"] = Vector((x+.11, y-.06, zp+.045))
    a["imu"] = Vector((x+.11, y-.05, zp-.07))
    # 4. Thin pouch cell, a separate replaceable service component.
    zb = zc["battery"]
    box("EXPLODED · low-profile battery", (x, y-.015, zb), (.29, .055, .12), dark, .025)
    box("Battery safety label", (x, y-.046, zb), (.19, .008, .035), ivory, .008)
    a["battery"] = Vector((x+.125, y-.045, zb))
    # 5. Soft upper cover (outside), same blue as the worn patch.
    zv = zc["cover"]
    box("EXPLODED · flexible top cover", (x, y-.01, zv), (.46, .045, .24), blue, .06)
    box("Top cover · recessed brand mark", (x, y-.037, zv), (.22, .008, .05), ivory, .012)
    a["cover"] = Vector((x+.20, y-.035, zv))

    # Alignment posts sit in the gaps between layers.
    keys = [k for k, _ in layers]
    for lo, hi in zip(keys, keys[1:]):
        g0, g1 = spans[lo][1], spans[hi][0]
        for dx in (-.19, .19):
            rod("Exploded alignment post", (x+dx, y-.028, g0), (x+dx, y-.028, g1), .004, .004, brass, 12)
    return {"x": x, "z": z0, "anchors": a, "bottom": z0 - total / 2, "top": z0 + total / 2,
            "left": x - .235, "right": x + .235, "zc": zc}


def build_terminal(mats, center=(2.20,-.05,1.10)):
    x,y,z=center
    dark, navy, screen, teal, coral, ivory, metal= (mats[k] for k in
        ("dark","navy","screen","teal","coral","ivory","metal"))
    box("Squad leader local edge terminal",(x,y,z),(.58,.16,.95),dark,.07)
    box("Rugged terminal bezel",(x,y-.09,z+.025),(.49,.018,.78),navy,.045)
    box("Local edge display",(x,y-.103,z+.035),(.43,.009,.68),screen,.032)
    text3d("Terminal · header","MED-CORE",(x-.19,y-.112,z+.31),.043,ivory,bold=True)
    text3d("Terminal · local mode","엣지 AI  ·  오프라인  ·  13:15",(x-.19,y-.112,z+.245),.024,teal)
    box("Terminal · alert banner",(x,y-.114,z+.16),(.37,.008,.085),coral,.014)
    # Values match the site's live demo pipeline for A-03 at 13:15 (stage2-edge.js).
    text3d("Terminal · alert","A-03  ·  경고",(x-.15,y-.122,z+.148),.034,navy,bold=True)
    # A compact trend graph and clearly identified estimate, not a diagnosis.
    # Kept below the alert banner (banner bottom is z+.1175).
    graph=[(x-.16,y-.122,z-.05),(x-.10,y-.122,z-.03),(x-.05,y-.122,z-.035),
           (x,y-.122,z+.005),(x+.06,y-.122,z-.005),(x+.11,y-.122,z+.045),
           (x+.17,y-.122,z+.08)]
    tube("Terminal · biometric trend",graph,teal,.006)
    text3d("Terminal · estimate","심부체온 추정  37.74°C",(x-.18,y-.119,z-.12),.026,ivory)
    text3d("Terminal · heart rate","심박  168회/분",(x-.18,y-.119,z-.19),.026,ivory)
    text3d("Terminal · prediction","약 19분 뒤 기준 38.1°C 도달",(x-.18,y-.119,z-.28),.021,coral)
    # Three tactile keys and a guarded side push-to-talk button.
    for i in range(3):
        box("Terminal hardware key",(x-.12+i*.12,y-.105,z-.43),(.07,.025,.028),metal,.008)
    disk("Terminal side alarm key",(x+.30,y-.01,z+.25),.025,.026,coral,rot=(0,math.pi/2,0))


def main():
    clear_scene()
    global FONTS
    FONTS=load_fonts()
    mats={
      "skin":mat("Skin · warm realistic mannequin",(.42,.26,.18),rough=.68),
      "camo":camo_mat("Uniform · subdued digital woodland"),
      "olive":mat("Uniform solid olive",(.19,.23,.16),rough=.84),
      "web":mat("Webbing · dark olive",(.11,.14,.10),rough=.9),
      "black":mat("Glove and rubber",(.045,.06,.055),rough=.78),
      "boot":mat("Boot leather",(.16,.13,.09),rough=.64),
      "brass":mat("Fasteners · muted brass",(.42,.31,.15),rough=.35,metal=.62),
      "ivory":mat("Warm ceramic / textile",(.82,.78,.68),rough=.4),
      "dark":mat("Graphite polymer",(.055,.075,.08),rough=.38,metal=.12),
      "navy":mat("Deep navy display frame",(.07,.10,.17),rough=.35),
      "screen":mat("OLED · dark glass",(.014,.026,.034),rough=.17,metal=.1),
      "teal":mat("Signal teal",(.13,.66,.56),rough=.32,emission=.28),
      "coral":mat("Alert coral",(.87,.32,.20),rough=.38,emission=.08),
      "metal":mat("Sensor silver",(.46,.53,.52),rough=.27,metal=.72),
      "ink":mat("Typography · warm charcoal",(.025,.035,.055),rough=.58,emission=.16),
      "floor":mat("Warm studio floor",(.72,.67,.59),rough=.92),
      "blue":mat("Patch housing · reference blue",(.10,.27,.55),rough=.45),
      "slate":mat("Elastic band · dark slate",(.075,.09,.115),rough=.86),
      "velcro":mat("Velcro tab · grey olive",(.32,.33,.29),rough=.95),
      "silicone":mat("Skin-contact silicone · light grey",(.60,.63,.66),rough=.5),
      "led":mat("PPG green LED",(.10,.75,.30),rough=.3,emission=.6),
      "sleeve_edge":mat("Sleeve cut edge · desert uniform",(.47,.37,.24),rough=.92),
      "card":flat_mat("Caption card · warm cream",(.96,.94,.90),1.05),
      "flat_ink":flat_mat("Caption ink · flat",(.03,.035,.05),1.0),
      "flat_teal":flat_mat("Callout teal · flat",(.08,.50,.43),1.0),
    }
    soldier=import_field_soldier()
    wearable=add_wearable_patch(mats,soldier)
    stack=build_patch_exploded(mats)
    build_terminal(mats)

    # BLE data path: from the patch stack's right edge to the terminal's left edge.
    s0=Vector((stack["right"]+.05,-.06,stack["z"]+.12))
    s1=Vector((2.20-.29-.04,-.08,1.26))
    def ble(t):
        return s0.lerp(s1,t)+Vector((0,0,.07*math.sin(math.pi*t)))
    tube("BLE link to local edge",[tuple(ble(i/16)) for i in range(17)],mats["teal"],.009)
    for i in range(4):
        uv("BLE link node",tuple(ble((i+1)/5)),(.015,.015,.015),mats["teal"],20,12)

    # Hero-only dashed leader from the arm to the 10x stack. The patch faces away from the
    # hero camera (it is on the back of the arm), so the leader starts where the band
    # turns out of sight, on the side nearest the patch.
    HERO_FROM,HERO_TO=Vector((3.4,-9.2,3.25)),Vector((.1,0,1.0))
    to_cam=(HERO_FROM-HERO_TO).normalized()
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    W=wearable
    lead_th=W["theta"]-math.pi/2
    for step in range(0,181,2):
        t=W["theta"]-math.radians(step)
        p=W["prof"].point(t,W["z"],.004)
        hit,*_=bpy.context.scene.ray_cast(dg,p+to_cam*.002,to_cam,distance=15)
        if not hit:
            lead_th=t
            break
    lead_dir=Vector((math.cos(lead_th),math.sin(lead_th),0))
    lead0=W["prof"].point(lead_th,W["z"],.004)+lead_dir*.03
    print("Hero leader starts %.0f deg from the patch" % math.degrees(W["theta"]-lead_th))
    lead1=Vector((stack["left"]-.05,-.04,stack["zc"]["thermal"]))
    dashes=max(1,int((lead1-lead0).length/.07))
    for i in range(dashes):
        dash=rod("Hero zoom leader dash",tuple(lead0.lerp(lead1,i/dashes)),
                 tuple(lead0.lerp(lead1,(i+.55)/dashes)),.0045,.0045,mats["ink"],10)
        dash["camera_overlay"]=True

    # Ground plane and studio lighting.
    box("Ground plane",(0,0,-.045),(200,200,.09),mats["floor"],0)
    hero=camera("Camera · hero overview",tuple(HERO_FROM),tuple(HERO_TO),6.2)
    detail=camera("Camera · exploded patch stack",(.55,-5.9,1.85),(.28,0,1.42),3.20)
    area("Key · large warm softbox",(-3.6,-4.8,5.6),(-.3,0,1.0),315,4.5)
    area("Fill · front right",(4.3,-3.5,3.6),(.2,0,1.0),185,3.6)
    area("Rim · uniform edges",(.4,2.6,4.9),(.1,0,1.0),390,3.2)
    area("Face soft fill",(-.8,-2.2,2.5),(-1.6,0,1.55),60,2.0)

    # Camera-space cover line, matching the warm palette of the live MED-CORE site.
    bpy.context.view_layer.update()
    overlay(hero,"Hero title","MED-CORE  |  위팔 생체 패치 · 분대장 엣지 단말",-2.88,1.55,.09,mats["ink"],True)
    overlay(hero,"Hero subtitle","위팔 웨어러블  ·  분대장 단말 엣지 AI  ·  부대 폐쇄망 안에서 처리",-2.86,1.37,.056,mats["ink"])
    overlay(hero,"Wearable label","01  착용 병사 · 위팔 뒤쪽(삼두) 패치",-2.84,1.08,.058,mats["ink"],True)
    overlay(hero,"Patch label","02  센서 패치 · 10배 확대",-.16,1.08,.058,mats["ink"],True)
    overlay(hero,"Terminal label","03  분대장 단말",1.65,1.08,.058,mats["ink"],True)
    overlay(hero,"Sensor key","이중 온도 T1·T2  ·  광학 PPG 심박  ·  가속도는 심박 보정에만",-.70,-1.30,.052,mats["ink"],True)
    overlay(hero,"Demo disclaimer","개념 모델 · 시연용 가상 수치 · 검증된 의료기기 아님",-2.84,-1.58,.05,mats["ink"])
    overlay(hero,"KCMVP note","KCMVP·폐쇄망은 설계 목표이며 인증을 뜻하지 않음",.30,-1.58,.05,mats["ink"])
    zx,zy=cam_xy(hero,lead0.lerp(lead1,.5))
    overlay(hero,"Hero zoom note","패치 10배 확대",zx,zy+.07,.042,mats["ink"],True,align_x="CENTER")

    scene=bpy.context.scene
    scene.camera=hero
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=OUT_HERO
    scene.render.resolution_x=1800
    scene.render.resolution_y=1012
    scene.render.resolution_percentage=100
    scene.cycles.samples=spp(20)
    scene.render.threads_mode="FIXED"
    scene.render.threads=8
    scene.render.resolution_percentage=50 if PREVIEW_DIR else 100
    if not PREVIEW_DIR:
        bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    bpy.ops.render.render(write_still=True)

    # Separate close-up output for sensor and patch review; keep hero camera active in .blend.
    hero_overlays=[o for o in bpy.context.scene.objects if o.get("camera_overlay")]
    for item in hero_overlays:
        item.hide_render=True
    ble_geometry=[o for o in bpy.context.scene.objects
                  if o.name.startswith("BLE link")]
    for item in ble_geometry:
        item.hide_render=True
    scene.camera=detail
    scene.render.filepath=OUT_DETAIL
    scene.render.resolution_x=1600
    scene.render.resolution_y=1000
    scene.cycles.samples=spp(24)
    bpy.context.view_layer.update()
    A=stack["anchors"]
    sx_l,_=cam_xy(detail,(stack["left"],-.02,stack["z"]))
    sx_r,_=cam_xy(detail,(stack["right"],-.02,stack["z"]))
    mid_x,top_y=cam_xy(detail,(stack["x"],-.02,stack["top"]))
    _,bot_y=cam_xy(detail,(stack["x"],-.02,stack["bottom"]))
    detail_notes=[
      overlay(detail,"Detail title","패치 센서 스택 · 분해 시연",-1.48,.83,.056,mats["ink"],True,depth=2.0),
      overlay(detail,"Detail subtitle","실제 착용 패치(50 × 35 mm)를 약 10배로 키운 개념도",-1.47,.71,.036,mats["ink"],depth=2.0),
      overlay(detail,"Detail axis outside","바깥쪽 ↑",mid_x,top_y+.05,.03,mats["ink"],depth=2.0,align_x="CENTER"),
      overlay(detail,"Detail axis skin","피부 쪽 ↓",mid_x,bot_y-.085,.03,mats["ink"],depth=2.0,align_x="CENTER"),
      overlay(detail,"Detail disclaimer","개념 목업 · 치수·성능 검증 전",-1.48,-.90,.03,mats["ink"],depth=2.0),
    ]
    # Every leader starts on the part it names (anchors come from the geometry).
    detail_notes+=callouts(detail,[
        ("cover","유연 상부 커버",A["cover"],"R"),
        ("battery","저프로파일 배터리",A["battery"],"R"),
        ("ppg","광학 PPG · 심박",A["ppg"],"R"),
        ("imu","IMU · 심박 움직임 보정",A["imu"],"R"),
        ("mcu","MCU · BLE 무선",A["mcu"],"L"),
        ("thermal","T1 · T2 이중 온도",A["thermal"],"L"),
        ("base","하우징 바닥 · 피부 접촉면(센서 창)",A["base"],"L"),
        ("strap","양쪽 스트랩 슬롯 · 신축성 밴드",A["strap"],"R"),
    ],sx_l-.30,sx_r+.30,.036,mats["ink"],mats["teal"],depth=2.0,bold_keys=("ppg","thermal","strap"))
    bpy.ops.render.render(write_still=True)
    for note in detail_notes:
        bpy.data.objects.remove(note, do_unlink=True)

    # Close-up from behind and a little to the outside: the angle that sees the patch high
    # on the triceps through the cut-away sleeve.
    W=wearable
    P,N=W["point"],W["normal"]
    prof,ang,SK,z0,BH=W["prof"],W["ang"],W["skin"],W["z"],W["band_half"]
    vdir=choose_patch_view(P,N)
    OS=.30                       # orthographic width of the close-up (m)
    k=OS/.44                     # caption scale relative to the earlier 0.44 m framing
    half=OS/2
    # Frame the patch a little off centre so the velcro on the outer side and its caption
    # fit on the other half of the shot.
    toward_tab=(W["tab_point"]-P)*.35
    toward_tab.z=0
    target=P.lerp(W["arm_center"],.3)+toward_tab+Vector((0,0,.004))
    wearer_cam=camera("Camera · wearable patch on soldier",tuple(target+vdir*1.2),tuple(target),OS)
    wearer_cam.data.clip_start=.005
    scene.camera=wearer_cam
    scene.render.filepath=OUT_WEARER
    scene.render.resolution_x=1200
    scene.render.resolution_y=1200
    scene.cycles.samples=spp(24)
    bpy.context.view_layer.update()
    D=.03   # caption plane: closer to the camera than anything in the shot
    ink,card,teal=mats["flat_ink"],mats["card"],mats["flat_teal"]
    dg=bpy.context.evaluated_depsgraph_get()

    def visible(pt):
        hit,*_=scene.ray_cast(dg,pt+vdir*.0025,vdir,distance=1.5)
        return not hit

    def card_block(key,lines,x,y):
        pad=.011*k
        w=max(est_width(t,s) for t,s,_ in lines)+pad*2
        h=sum(s*1.5 for _,s,_ in lines)+pad*1.2
        objs=[overlay_card(wearer_cam,f"Close-up card · {key}",x,y,w,h,card,D+.002)]
        yy=y-pad*.6
        for i,(t,s,b) in enumerate(lines):
            yy-=s*1.2
            objs.append(overlay(wearer_cam,f"Close-up text · {key} {i}",t,x+pad,yy,s,ink,b,D))
            yy-=s*.3
        return objs

    def first_visible(points):
        for p in points:
            if visible(p):
                return p
        return points[0]

    th_c=math.atan2(vdir.y,vdir.x)          # the side of the arm facing the camera
    def facing(th):
        return math.cos(th-th_c)
    def away_from_patch(th,limit):
        d=(th-W["theta"]+math.pi)%(2*math.pi)-math.pi
        return abs(d)>limit
    a0,a1=W["arc"]
    # Only where the sleeve is open: elsewhere the strap and the cut edge are under fabric.
    ths=[t for t in (th_c+math.radians(3*i) for i in range(-30,31)) if angle_in(t,a0+.05,a1-.05)]
    # Anchors on the geometry, each checked for a clear line of sight.
    patch_pt=P+Vector((0,0,.009))
    patch_x=cam_xy(wearer_cam,patch_pt)[0]
    tab_x=cam_xy(wearer_cam,W["tab_point"])[0]
    tab_side=-1 if tab_x<patch_x else 1        # image side the velcro is on
    # The slot away from the velcro, low on its bar, so its leader stays clear of the patch's.
    slots=sorted(W["slot_pts"].values(),
                 key=lambda p:(not visible(p),tab_side*cam_xy(wearer_cam,p)[0]))
    slot_pt=slots[0]-Vector((0,0,BH*1.1))
    strap_ths=sorted([t for t in ths if away_from_patch(t,.75)],key=lambda t:-facing(t))
    strap_pt=first_visible([W["tab_point"]+Vector((0,0,-BH*.3))]+[prof.point(t,z0-BH*.4,SK+.0026) for t in strap_ths])
    z_hi=W["window"][1]
    # Sleeve edge on the velcro's side of the patch, facing the camera.
    edge_cands=[prof.point(t,z_hi+.0028,-.001) for t in ths if away_from_patch(t,.5)]
    edge_cands.sort(key=lambda p:(tab_side*(cam_xy(wearer_cam,p)[0]-patch_x)<.06*half,
                                  -(p-W["arm_center"]).normalized().dot(vdir)))
    edge_pt=first_visible(edge_cands)

    s_lab=.0095*k
    near,far=("L","R") if tab_side<0 else ("R","L")
    items=[("patch","센서 패치 50 × 35 mm",patch_pt,far),
           ("slot","양쪽 스트랩 슬롯",slot_pt,far),
           ("strap","신축성 스트랩 · 벨크로",strap_pt,near),
           ("edge","군복 소매 (절개 표시)",edge_pt,near)]
    placed=[]
    for key,text,world,pref in items:
        x,y=cam_xy(wearer_cam,world)
        w=est_width(text,s_lab)+.02*k
        # Velcro and sleeve captions on the velcro's side, patch captions on the other,
        # but never let a card reach back over its own anchor.
        side=pref
        if side=="L" and x-.10*half-w<-.97*half:
            side="R"
        if side=="R" and x+.10*half+w>.97*half:
            side="L"
        placed.append([key,text,x,y,side,w])
    closeup_notes=[]
    for side in ("L","R"):
        rows=[r for r in placed if r[4]==side]
        if not rows:
            continue
        ys=spread([r[3] for r in rows],s_lab*3.4)
        ys=[min(max(v,-.36*half),.62*half) for v in ys]
        for (key,text,x,y,_,w),ly in zip(rows,ys):
            h=s_lab*2.2
            if side=="R":
                x0=max(.30*half,max(r[2] for r in rows)+.10*half)
                x0=min(x0,.97*half-w)
                end=x0-.006*k
            else:
                x0=min(-.30*half,min(r[2] for r in rows)-.10*half)-w
                x0=max(x0,-.97*half)
                end=x0+w+.006*k
            closeup_notes+=[overlay_path(wearer_cam,f"Close-up leader · {key}",[(x,y),(end,ly)],teal,.0011*k,D+.001),
                            overlay_dot(wearer_cam,f"Close-up dot · {key}",x,y,.0032*k,teal,D+.0005),
                            overlay_card(wearer_cam,f"Close-up card · {key}",x0,ly+h/2,w,h,card,D+.002),
                            overlay(wearer_cam,f"Close-up label · {key}",text,x0+.01*k,ly,s_lab,ink,True,D,align_y="CENTER")]
    closeup_notes+=card_block("title",[("위팔 뒤쪽(삼두) · 패치 착용 위치",.0135*k,True),
                                       ("삼두근 윗부분 · 겨드랑이 뒤쪽 높이 · 뒤에서 본 모습",.0088*k,False)],-.93*half,.93*half)
    closeup_notes+=card_block("note",[("군복 소매 안에서 피부에 직접 닿게 착용 · 센서는 피부 쪽 면",.0082*k,False),
                                      ("점착식이 아니라 패치 양쪽 슬롯에 끼운 스트랩을 팔에 감아 고정",.0082*k,False)],-.93*half,-.76*half)
    bpy.ops.render.render(write_still=True)
    for note in closeup_notes:
        bpy.data.objects.remove(note, do_unlink=True)

    for item in hero_overlays:
        item.hide_render=False
    for item in ble_geometry:
        item.hide_render=False
    scene.camera=hero
    scene.render.filepath=OUT_HERO
    scene.render.resolution_x=1800
    scene.render.resolution_y=1012
    if PREVIEW_DIR:
        return
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    os.makedirs(WEB_ASSET_DIR, exist_ok=True)
    for source, name in ((OUT_HERO,"med-core-overview.png"),
                         (OUT_WEARER,"med-core-patch-closeup.png"),
                         (OUT_DETAIL,"med-core-patch-stack.png")):
        shutil.copy2(source, os.path.join(WEB_ASSET_DIR,name))
    print("Scene:",OUT_BLEND)
    print("Hero render:",OUT_HERO)
    print("Patch detail:",OUT_DETAIL)
    # Web viewer focus targets (glTF is Y-up: x, z, -y) for src/model-viewer.js.
    c=wearable["center"]
    print("Focus patch (glTF):",[round(c.x,3),round(c.z,3),round(-c.y,3)])
    print("Focus stack (glTF):",[round(stack["x"],3),round(stack["z"],3),.02])


if __name__=="__main__":
    main()
