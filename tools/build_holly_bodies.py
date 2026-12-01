#!/usr/bin/env python3
"""Two body-only Holly previews. Reads hailey.glb and does not modify it.

The review surface is a closed matte unitard: one watertight shell, no
transparency, no crotch crease, no open back. Each file has its own skeleton
and Idle / Walk / Sit retargeted from the Quaternius woman clips.
"""
from __future__ import annotations

import json
import math
import os
import traceback

import bpy
import bmesh
from mathutils import Vector

ROOT = "/agent/repos/ai-office-3d"
HAILEY = os.path.join(ROOT, "assets/characters/hailey.glb")
PREVIEW = os.path.join(ROOT, "assets/characters/preview")
MEASURES_PATH = os.path.join(PREVIEW, "holly-bodies-measures.json")

COPYRIGHT = (
    'Based on "Japan young woman" by YOD (Sketchfab '
    "https://sketchfab.com/3d-models/japan-young-woman-1c7f142755b24de99ed75d530549d19a), "
    "CC-BY-4.0. Body reshaped, face adjusted, hair rebuilt. "
    "Idle, Walk and Sit retargeted from Quaternius woman clips, CC0."
)

# Greige stretch fabric. Cooler and flatter than the face so it reads as clothing.
UNITARD_COLOR = (0.34, 0.33, 0.32)

LOOKS = {
    "flower": {
        "glb": os.path.join(ROOT, "assets/characters/holly-flower-body.glb"),
        "bust_push": 0.110,
        "chest_rx": 0.118,
        "chest_ry": 0.090,
        "waist_rx": 0.100,
        "waist_ry": 0.078,
        "hip_rx": 0.148,
        "hip_ry": 0.108,
        "thigh": 0.092,
        "hair": "halfup",
    },
    "prince": {
        "glb": os.path.join(ROOT, "assets/characters/holly-prince-body.glb"),
        "bust_push": 0.150,
        "chest_rx": 0.142,
        "chest_ry": 0.108,
        "waist_rx": 0.082,
        "waist_ry": 0.066,
        "hip_rx": 0.132,
        "hip_ry": 0.098,
        "thigh": 0.072,
        "hair": "ponytail",
    },
}


def log(msg):
    print(f"[holly-body] {msg}", flush=True)


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def link(obj):
    bpy.context.collection.objects.link(obj)
    return obj


def set_bsdf(mat, color, roughness, metallic=0.0):
    mat.use_nodes = True
    mat.diffuse_color = (*color[:3], 1.0)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        return

    def put(names, value):
        for name in names:
            sock = bsdf.inputs.get(name)
            if sock is not None:
                sock.default_value = value
                return

    put(["Base Color"], (*color[:3], 1.0))
    put(["Roughness"], roughness)
    put(["Metallic"], metallic)
    put(["Alpha"], 1.0)
    put(["Transmission", "Transmission Weight"], 0.0)
    put(["Specular", "Specular IOR Level"], 0.12)
    if hasattr(mat, "blend_method"):
        mat.blend_method = "OPAQUE"
    mat.use_backface_culling = False


def make_material(name, color, roughness, metallic=0.0):
    old = bpy.data.materials.get(name)
    if old:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name)
    set_bsdf(mat, color, roughness, metallic)
    return mat


def assign_mat(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.material_index = 0


def mesh_from_bm(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj = bpy.data.objects.new(name, me)
    link(obj)
    return obj


def join_objs(objs, name):
    objs = [o for o in objs if o is not None]
    if not objs:
        raise RuntimeError(f"nothing to join for {name}")
    activate(objs[0])
    for obj in objs[1:]:
        obj.select_set(True)
    if len(objs) > 1:
        bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def shade_smooth(obj):
    activate(obj)
    bpy.ops.object.shade_smooth()


def add_armature(obj, arm):
    for mod in list(obj.modifiers):
        if mod.type == "ARMATURE":
            obj.modifiers.remove(mod)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    mod.use_vertex_groups = True
    return mod


def weight_constant(obj, name):
    vg = obj.vertex_groups.new(name=name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")


def weight_falloff_z(obj, z_bot, z_top, top_name, bot_name):
    vg_t = obj.vertex_groups.new(name=top_name)
    vg_b = obj.vertex_groups.new(name=bot_name)
    span = max(1e-4, z_top - z_bot)
    for v in obj.data.vertices:
        t = max(0.0, min(1.0, (v.co.z - z_bot) / span))
        t = t * t * (3 - 2 * t)
        vg_t.add([v.index], t, "REPLACE")
        vg_b.add([v.index], 1.0 - t, "REPLACE")


def bone_ht(arm, name):
    b = arm.data.bones[name]
    mw = arm.matrix_world
    return mw @ b.head_local, mw @ b.tail_local


def smoothstep(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def fresh_import():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=HAILEY)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    for obj in list(bpy.data.objects):
        if obj.type not in {"MESH", "ARMATURE"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    return arm


def separate_loose(obj):
    activate(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")
    return list(bpy.context.selected_objects)


# ---------------------------------------------------------------------------
# Head: drop every hair card, including the one across the lips
# ---------------------------------------------------------------------------

def ellipsoid_score(co):
    dx = (co.x + 0.020) / 0.086
    dy = (co.y + 0.006) / 0.096
    dz = (co.z - 1.500) / 0.098
    return dx * dx + dy * dy + dz * dz


def keep_face_vert(co):
    if co.z < 1.425 and abs(co.x) < 0.065:
        return True
    if 1.455 < co.z < 1.565 and 0.048 < abs(co.x) < 0.115 and abs(co.y) < 0.045:
        return True
    # Face surface. Cards that float in front of the lips are past y = -0.115.
    # Keep the whole face surface. Cards further forward than y = -0.16 are hair.
    if 1.420 < co.z < 1.590 and -0.160 < co.y < -0.020 and abs(co.x) < 0.095:
        return True
    if ellipsoid_score(co) < 0.78 and co.y > -0.05:
        return True
    return False


def extract_head_hands(body):
    parts = separate_loose(body)
    head_parts, hand_parts = [], []
    dropped = 0
    for obj in parts:
        verts = obj.data.vertices
        if not verts:
            continue
        n = len(verts)
        zs = [v.co.z for v in verts]
        avg_z = sum(zs) / n
        if avg_z < 1.12 and max(zs) < 1.22:
            hand_parts.append(obj)
            continue
        head_parts.append(obj)
    log(f"head islands {len(head_parts)} hand islands {len(hand_parts)} lip-card verts dropped {dropped}")
    if not head_parts or not hand_parts:
        raise RuntimeError("could not split head and hands")
    return join_objs(head_parts, "Holly_Head"), join_objs(hand_parts, "Holly_Hands")


def strip_hair(head):
    bm = bmesh.new()
    bm.from_mesh(head.data)
    bm.faces.ensure_lookup_table()
    drop = [f for f in bm.faces if not any(keep_face_vert(v.co) for v in f.verts)]
    # Also drop faces that are only barely touching the face but sit on the lips as cards:
    # every vertex is in front of the lip plane.
    for face in bm.faces:
        if face in drop:
            continue
        if all(v.co.y < -0.165 and 1.44 < v.co.z < 1.54 for v in face.verts):
            drop.append(face)
    log(f"removing {len(drop)} hair faces from {len(bm.faces)}")
    bmesh.ops.delete(bm, geom=drop, context="FACES")
    bounds = [e for e in bm.edges if e.is_boundary]
    if bounds:
        bmesh.ops.holes_fill(bm, edges=bounds, sides=300)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0006)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(head.data)
    bm.free()
    head.data.update()
    log(f"face left faces {len(head.data.polygons)} verts {len(head.data.vertices)}")
    if len(head.data.polygons) < 800:
        raise RuntimeError("face was deleted with the hair")


def keep_largest_island(head):
    """Drop leftover blonde cards that are not connected to the face."""
    parts = separate_loose(head)
    parts.sort(key=lambda o: len(o.data.vertices), reverse=True)
    main = parts[0]
    main.name = "Holly_Head"
    for extra in parts[1:]:
        bpy.data.objects.remove(extra, do_unlink=True)
    log(f"face island verts {len(main.data.vertices)} dropped islands {len(parts) - 1}")
    return main


def shave_stray_hair(head):
    """Remove hair still welded to the scalp, including cards over the mouth."""
    bm = bmesh.new()
    bm.from_mesh(head.data)
    bm.faces.ensure_lookup_table()
    drop = []
    for face in bm.faces:
        c = face.calc_center_median()
        dx = (c.x + 0.012) / 0.068
        dy = (c.y + 0.012) / 0.082
        dz = (c.z - 1.505) / 0.078
        on_face = (dx * dx + dy * dy + dz * dz) < 1.0 and c.y < -0.025
        on_neck = c.z < 1.420 and abs(c.x) < 0.055 and c.y < 0.035
        on_ear = 1.455 < c.z < 1.560 and 0.048 < abs(c.x) < 0.112 and abs(c.y) < 0.04
        if not (on_face or on_neck or on_ear):
            drop.append(face)
    bmesh.ops.delete(bm, geom=drop, context="FACES")
    bounds = [e for e in bm.edges if e.is_boundary]
    if bounds:
        bmesh.ops.holes_fill(bm, edges=bounds, sides=200)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(head.data)
    bm.free()
    head.data.update()
    log(f"shaved {len(drop)} stray faces, face now {len(head.data.polygons)}")
    if len(head.data.polygons) < 400:
        raise RuntimeError("shave removed the face")


def recolor_outer_hair(head, hair_mat, drop_fringe=False):
    """Turn leftover source hair dark brown. Leave the face texture on the face."""
    if hair_mat.name not in [m.name for m in head.data.materials if m]:
        head.data.materials.append(hair_mat)
    hair_i = head.data.materials.find(hair_mat.name)
    changed = 0
    for poly in head.data.polygons:
        c = poly.center
        dx = (c.x + 0.012) / 0.062
        dy = (c.y + 0.010) / 0.078
        dz = (c.z - 1.505) / 0.072
        # Anything on the front of the head keeps the face texture, including the forehead.
        on_face = c.y < -0.015 and 1.40 < c.z < 1.60 and abs(c.x) < 0.085
        on_neck = c.z < 1.44 and abs(c.x) < 0.06 and c.y < 0.04
        on_ear = 1.45 < c.z < 1.57 and 0.045 < abs(c.x) < 0.12 and abs(c.y) < 0.05
        if on_face or on_neck or on_ear:
            continue
        if poly.material_index != hair_i:
            poly.material_index = hair_i
            changed += 1
    if drop_fringe:
        bm = bmesh.new()
        bm.from_mesh(head.data)
        bm.faces.ensure_lookup_table()
        drop = []
        for face in bm.faces:
            c = face.calc_center_median()
            # Source fringe in front of the forehead. Keep the eyes and nose.
            # Only cards floating in front of the face surface. The face itself sits around y = -0.10.
            if c.y < -0.125 and 1.42 < c.z < 1.62 and abs(c.x) < 0.08:
                drop.append(face)
        bmesh.ops.delete(bm, geom=drop, context="FACES")
        bm.to_mesh(head.data)
        bm.free()
        log(f"removed {len(drop)} fringe faces")
    head.data.update()
    log(f"recolored {changed} outer head faces dark brown")


def sculpt_face(head):
    """Soften the doll face: smaller eyes, a slightly longer nose, a wider mouth."""
    verts = list(head.data.vertices)
    groups = {1: [], -1: []}
    for v in verts:
        co = v.co
        if 1.488 < co.z < 1.562 and co.y < -0.068 and 0.010 < abs(co.x) < 0.064:
            groups[1 if co.x > 0 else -1].append(v)
    log(f"eye verts L {len(groups[-1])} R {len(groups[1])}")
    for group in groups.values():
        if len(group) < 10:
            continue
        c = Vector((0, 0, 0))
        for v in group:
            c += v.co
        c /= len(group)
        for v in group:
            front = smoothstep(((-0.072) - v.co.y) / 0.045)
            scale = 1.0 - 0.22 * (0.40 + 0.60 * front)
            v.co.x = c.x + (v.co.x - c.x) * scale
            v.co.z = c.z + (v.co.z - c.z) * scale
            v.co.y += 0.0040 * front
    for v in verts:
        co = v.co
        dx = co.x / 0.016
        dz = (co.z - 1.508) / 0.028
        d = math.sqrt(dx * dx + dz * dz)
        if d < 1.0 and co.y < -0.082 and abs(co.x) < 0.022:
            fall = (1.0 - d) ** 2
            co.y -= 0.0055 * fall
            if co.z < 1.50:
                co.x *= 1.0 + 0.12 * fall
    mouth = [v for v in verts if abs(v.co.x) < 0.032 and 1.450 < v.co.z < 1.505 and v.co.y < -0.078]
    if len(mouth) >= 8:
        cx = sum(v.co.x for v in mouth) / len(mouth)
        cz = sum(v.co.z for v in mouth) / len(mouth)
        for v in mouth:
            v.co.x = cx + (v.co.x - cx) * 1.18
            v.co.z = cz + (v.co.z - cz) * 1.10
            if v.co.y < -0.088:
                v.co.y -= 0.0025
    head.data.update()
    log(f"mouth verts adjusted {len(mouth)}")


def warm_face(head):
    img = None
    for im in bpy.data.images:
        if im.size[0] >= 1024:
            img = im
            break
    if img is None:
        return
    try:
        import numpy as np
    except Exception:
        return
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    skin = (r > 0.30) & (r > b + 0.05) & (g > 0.18)
    px[skin, 0] = np.clip(r[skin] * 1.02 + 0.012, 0, 1)
    px[skin, 1] = np.clip(g[skin] * 0.99 + 0.006, 0, 1)
    px[skin, 2] = np.clip(b[skin] * 0.92, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.update()


# ---------------------------------------------------------------------------
# Closed unitard
# ---------------------------------------------------------------------------

def _loft(circles):
    """circles: list of equal-length vertex-coord lists. Returns a closed mesh."""
    n = len(circles[0])
    bm = bmesh.new()
    rings = []
    for pts in circles:
        rings.append([bm.verts.new(p) for p in pts])
    for i in range(len(rings) - 1):
        for s in range(n):
            s2 = (s + 1) % n
            bm.faces.new((rings[i][s], rings[i][s2], rings[i + 1][s2], rings[i + 1][s]))
    bm.faces.new(rings[-1])
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def ring_z(center, rx, ry, n=24):
    """Oval in X/Y. Front of the character is -Y."""
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        pts.append(center + Vector((math.cos(a) * rx, -math.sin(a) * ry, 0.0)))
    return pts


def ring_axis(center, tangent, rx, ry, n=16):
    tangent = tangent.normalized()
    ref = Vector((0.0, 0.0, 1.0))
    if abs(tangent.dot(ref)) > 0.92:
        ref = Vector((0.0, 1.0, 0.0))
    side = tangent.cross(ref).normalized()
    binorm = side.cross(tangent).normalized()
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        pts.append(center + side * math.cos(a) * rx + binorm * math.sin(a) * ry)
    return pts


def ring_xz(center, rx, rz, n=16):
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        pts.append(center + Vector((math.cos(a) * rx, 0.0, math.sin(a) * rz + rz * 0.15)))
    return pts


def build_unitard(arm, spec):
    n_torso = 28
    cx = -0.012
    parts = []
    # One continuous torso. Bust volume is added afterwards on this same surface.
    crx, cry = spec["chest_rx"], spec["chest_ry"]
    hx, hy = spec["hip_rx"], spec["hip_ry"]
    profile = [
        (1.370, 0.050, 0.046),
        (1.320, 0.072, 0.058),
        (1.270, crx * 0.86, cry * 0.86),
        (1.220, crx, cry),
        (1.175, crx * 0.96, cry),
        (1.125, spec["waist_rx"] + 0.016, spec["waist_ry"] + 0.010),
        (1.075, spec["waist_rx"], spec["waist_ry"]),
        (1.030, spec["waist_rx"] + 0.014, spec["waist_ry"] + 0.010),
        (0.985, hx * 0.78, hy * 0.82),
        (0.940, hx * 0.92, hy),
        (0.895, hx, hy),
        (0.850, hx * 0.90, hy * 0.92),
        (0.800, hx * 0.72, hy * 0.75),
    ]
    circles = [ring_z(Vector((cx, -0.012, z)), rx, ry, n_torso) for z, rx, ry in profile]
    parts.append(mesh_from_bm("Torso", _loft(circles)))

    def limb_loft(name, points, radii, n=16):
        circles = []
        for i, p in enumerate(points):
            if i == 0:
                tangent = points[1] - points[0]
            elif i == len(points) - 1:
                tangent = points[-1] - points[-2]
            else:
                tangent = points[i + 1] - points[i - 1]
            circles.append(ring_axis(p, tangent, radii[i], radii[i] * 0.92, n))
        return mesh_from_bm(name, _loft(circles))

    for side, sign in (("Left", 1.0), ("Right", -1.0)):
        uh, ut = bone_ht(arm, f"mixamorig:{side}UpLeg")
        kh, kt = bone_ht(arm, f"mixamorig:{side}Leg")
        fh, _ft = bone_ht(arm, f"mixamorig:{side}Foot")
        tr = spec["thigh"]
        # Start inside the pelvis so the remesh welds the leg on without a hole.
        parts.append(limb_loft(
            f"Thigh{side}",
            [uh + Vector((0.0, 0.0, 0.06)), uh.lerp(ut, 0.35), uh.lerp(ut, 0.70), ut],
            [tr * 1.08, tr, tr * 0.84, tr * 0.64],
        ))
        parts.append(limb_loft(
            f"Calf{side}",
            [kh, kh.lerp(kt, 0.28), kh.lerp(kt, 0.62), Vector((fh.x, fh.y, 0.09))],
            [0.050, 0.056, 0.044, 0.034],
        ))
        # Foot: narrow ankle into a heel and a toe, not a boot cuff.
        ankle = Vector((fh.x, fh.y, 0.085))
        heel = Vector((fh.x, fh.y + 0.028, 0.032))
        mid = Vector((fh.x, fh.y - 0.055, 0.026))
        ball = Vector((fh.x, fh.y - 0.105, 0.022))
        toe = Vector((fh.x, fh.y - 0.148, 0.014))
        foot_circles = [
            ring_xz(ankle, 0.032, 0.030),
            ring_xz(heel, 0.036, 0.026),
            ring_xz(mid, 0.034, 0.018),
            ring_xz(ball, 0.038, 0.016),
            ring_xz(toe, 0.026, 0.010),
        ]
        parts.append(mesh_from_bm(f"Foot{side}", _loft(foot_circles)))

        sh, _st = bone_ht(arm, f"mixamorig:{side}Shoulder")
        ah, at = bone_ht(arm, f"mixamorig:{side}Arm")
        eh, et = bone_ht(arm, f"mixamorig:{side}ForeArm")
        # Overlap the chest so the arm welds on. The shoulder radius stays small.
        arm_pts = [sh.lerp(ah, 0.05), ah, ah.lerp(at, 0.55), at]
        parts.append(limb_loft(f"Arm{side}", arm_pts, [0.044, 0.046, 0.040, 0.034]))
        fore_pts = [eh, eh.lerp(et, 0.5), et.lerp(eh, 0.12)]
        parts.append(limb_loft(f"Fore{side}", fore_pts, [0.034, 0.031, 0.028]))

    gusset = bmesh.new()
    bmesh.ops.create_uvsphere(gusset, u_segments=20, v_segments=14, radius=1.0)
    for v in gusset.verts:
        v.co.x *= 0.050
        v.co.y *= 0.055
        v.co.z *= 0.040
        v.co += Vector((cx, -0.006, 0.82))
    parts.append(mesh_from_bm("Gusset", gusset))

    body = join_objs(parts, "Holly_Shell")
    activate(body)
    body.data.remesh_voxel_size = 0.0085
    body.data.remesh_voxel_adaptivity = 0.0
    bpy.ops.object.voxel_remesh()
    mod = body.modifiers.new("Smooth", "SMOOTH")
    mod.factor = 0.45
    mod.iterations = 6
    bpy.ops.object.modifier_apply(modifier=mod.name)
    seal(body)
    shape_bust_and_crotch(body, spec)
    round_hips(body)
    flatten_soles(body)
    seal(body)
    fix_back_normals(body)
    n_open = boundary_count(body)
    log(f"unitard verts {len(body.data.vertices)} faces {len(body.data.polygons)} open_edges {n_open}")
    if n_open:
        raise RuntimeError(f"unitard still open ({n_open} boundary edges)")
    return body


def lower_body_metaball(arm, spec):
    """Hips and legs as blended ellipsoids. A lofted hip ring was turning into a box."""
    mb = bpy.data.metaballs.new("HipsMB")
    mb.resolution = 0.014
    mb.render_resolution = 0.010
    holder = bpy.data.objects.new("HipsMB", mb)
    bpy.context.collection.objects.link(holder)

    def ball(co, rx, ry, rz):
        el = mb.elements.new()
        el.type = "ELLIPSOID"
        el.co = Vector(co)
        el.radius = 1.0
        el.size_x = rx
        el.size_y = ry
        el.size_z = rz
        el.stiffness = 1.6

    cx = -0.012
    ball((cx, -0.012, 1.015), spec["waist_rx"] + 0.008, spec["waist_ry"], 0.045)
    # Two hip masses, one per side, so the outline follows the legs.
    spread = 0.062
    hr = spec["thigh"] * 1.15
    ball((cx - spread, -0.008, 0.93), hr, hr * 0.88, 0.08)
    ball((cx + spread, -0.008, 0.93), hr, hr * 0.88, 0.08)
    ball((cx, -0.004, 0.90), hr * 0.55, hr * 0.55, 0.05)
    # A small bridge, not a wide panel. This is what removes the crease.
    ball((cx, -0.006, 0.84), 0.042, 0.046, 0.032)
    for side in ("Left", "Right"):
        uh, ut = bone_ht(arm, f"mixamorig:{side}UpLeg")
        kh, kt = bone_ht(arm, f"mixamorig:{side}Leg")
        fh, _ft = bone_ht(arm, f"mixamorig:{side}Foot")
        tr = spec["thigh"]
        for t, rad, zscale in (
            (0.12, tr * 1.05, 0.70),
            (0.40, tr * 0.92, 0.62),
            (0.68, tr * 0.78, 0.55),
            (0.92, tr * 0.62, 0.50),
        ):
            p = uh.lerp(ut, t)
            ball(p, rad, rad * 0.92, rad * zscale)
        for t, rad in ((0.15, 0.046), (0.42, 0.050), (0.70, 0.040), (0.92, 0.032)):
            p = kh.lerp(kt, t)
            if t > 0.85:
                p = Vector((fh.x, fh.y, 0.10))
            ball(p, rad * (tr / 0.066), rad * (tr / 0.066), rad * 0.7)

    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(holder.evaluated_get(deps), depsgraph=deps)
    obj = bpy.data.objects.new("Lower", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.data.objects.remove(holder, do_unlink=True)
    log(f"lower metaball verts {len(obj.data.vertices)}")
    if len(obj.data.vertices) < 200:
        raise RuntimeError("metaball lower body failed to generate")
    return obj


def boundary_count(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    n = sum(1 for e in bm.edges if e.is_boundary)
    bm.free()
    return n


def seal(obj):
    for _ in range(3):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bounds = [e for e in bm.edges if e.is_boundary]
        if not bounds:
            bm.free()
            return
        bmesh.ops.holes_fill(bm, edges=bounds, sides=500)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()


def fix_back_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    backs = [f for f in bm.faces if f.calc_center_median().y > 0.04 and 0.95 < f.calc_center_median().z < 1.30]
    if backs:
        avg = sum(f.normal.y for f in backs) / len(backs)
        if avg < 0:
            bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
            log("flipped unitard normals")
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def shape_bust_and_crotch(obj, spec):
    """Bust grows out of the chest wall. The gusset is smoothed into one fabric panel."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    chest = []
    medial = []
    for v in bm.verts:
        co = v.co
        if co.y < 0.02 and 1.08 < co.z < 1.30 and abs(co.x) < 0.20:
            chest.append(v)
        if abs(co.x) < 0.08 and 0.70 < co.z < 1.02:
            medial.append(v)
    push = spec["bust_push"]
    for v in chest:
        co = v.co
        best = 0.0
        for sign in (-1.0, 1.0):
            dx = (co.x - sign * 0.078) / 0.125
            dz = (co.z - 1.200) / 0.100
            d = dx * dx + dz * dz
            best = max(best, math.exp(-d * 0.65))
        # Underbust falls off so the bust returns into the ribs instead of a shelf.
        tuck = smoothstep((co.z - 1.085) / 0.07)
        fall = best * tuck
        co.y -= push * fall
        co.x += (0.012 if co.x > 0 else -0.012) * fall
    if chest:
        bmesh.ops.smooth_vert(bm, verts=chest, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # Smooth the gusset. Do not pinch it; pinching opened a slit and a box.
    if medial:
        bmesh.ops.smooth_vert(
            bm, verts=medial, factor=0.65, use_axis_x=True, use_axis_y=True, use_axis_z=True
        )
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def round_hips(obj):
    """Soften the hip shelf. Leave the bust and the legs alone."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    verts = [v for v in bm.verts if 0.80 < v.co.z < 1.02 and abs(v.co.x) < 0.22]
    if verts:
        bmesh.ops.smooth_vert(
            bm, verts=verts, factor=0.85, use_axis_x=True, use_axis_y=True, use_axis_z=True
        )
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def flatten_soles(obj):
    for v in obj.data.vertices:
        if v.co.z < 0.016 and abs(v.co.x) < 0.22 and v.co.y < 0.12:
            v.co.z = 0.0
    obj.data.update()


def bind_shell(obj, arm, mat):
    assign_mat(obj, mat)
    shade_smooth(obj)
    activate(obj)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    log(f"unitard groups {len(obj.vertex_groups)}")


# ---------------------------------------------------------------------------
# Hair — all dark brown, built new, none of the blonde bob
# ---------------------------------------------------------------------------

def hair_mat():
    return make_material("HollyHair", (0.045, 0.024, 0.015), 0.55, 0.0)


def clip_mat():
    return make_material("HollyClip", (0.40, 0.15, 0.04), 0.38, 0.05)


def ribbon_mat():
    return make_material("HollyRibbon", (0.012, 0.012, 0.013), 0.22, 0.0)


def sheet(name, points_uv, nu, nv, thickness=0.004):
    """Two-sided sheet with an explicit normal. Does not use solidify (that exploded)."""
    pts = []
    for j in range(nv):
        v = 0.0 if nv == 1 else j / (nv - 1)
        row = []
        for i in range(nu):
            u = 0.0 if nu == 1 else i / (nu - 1)
            row.append(Vector(points_uv(u, v)))
        pts.append(row)
    nrm = Vector((0.0, -1.0, 0.0))
    if nu > 1 and nv > 1:
        nrm = (pts[0][1] - pts[0][0]).cross(pts[1][0] - pts[0][0])
        if nrm.length < 1e-8:
            nrm = Vector((0.0, -1.0, 0.0))
        else:
            nrm.normalize()
    bm = bmesh.new()
    front, back = [], []
    for row in pts:
        front.append([bm.verts.new(p + nrm * (thickness * 0.5)) for p in row])
        back.append([bm.verts.new(p - nrm * (thickness * 0.5)) for p in row])

    def quads(grid, flip):
        for j in range(nv - 1):
            for i in range(nu - 1):
                face = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
                bm.faces.new(tuple(reversed(face)) if flip else face)

    if nu > 1 and nv > 1:
        quads(front, False)
        quads(back, True)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return mesh_from_bm(name, bm)


def finish_hair(obj, mat, arm, falloff=None):
    assign_mat(obj, mat)
    if falloff is None:
        weight_constant(obj, "mixamorig:Head")
    else:
        weight_falloff_z(obj, falloff[0], falloff[1], "mixamorig:Head", "mixamorig:Spine2")
    add_armature(obj, arm)
    return obj


def hair_cap(name, bare_forehead):
    """Dark brown cap on a fixed skull. Not copied off the shredded source hair."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1.0)
    center = Vector((-0.012, -0.008, 1.535))
    for v in bm.verts:
        v.co.x = v.co.x * 0.095 + center.x
        v.co.y = v.co.y * 0.102 + center.y
        v.co.z = v.co.z * 0.108 + center.z
    drop = []
    for v in bm.verts:
        co = v.co
        # Crown and back only. The face stays clear; bangs are a separate fringe.
        kill = co.z < 1.560 or co.y < -0.01
        if kill:
            drop.append(v)
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return mesh_from_bm(name, bm)


def head_back_point(head):
    verts = [v.co for v in head.data.vertices if v.co.z > 1.48]
    if not verts:
        return Vector((-0.01, 0.06, 1.55))
    return max(verts, key=lambda c: c.y)


def hair_volume(name, bangs):
    """Shell outside the bob. The whole face, from the hairline down, is cut out."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=20, radius=1.0)
    for v in bm.verts:
        v.co.x = v.co.x * 0.150 - 0.030
        v.co.y = v.co.y * 0.155 + 0.030
        v.co.z = v.co.z * 0.165 + 1.490
    drop = []
    hairline = 1.590 if bangs else 1.70
    for v in bm.verts:
        if v.co.y < -0.01 and v.co.z < hairline:
            drop.append(v)
        if v.co.z < 1.30:
            drop.append(v)
    unique = list({v.index: v for v in drop}.values())
    bmesh.ops.delete(bm, geom=unique, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return mesh_from_bm(name, bm)


def build_halfup(arm, head, hmat, cmat):
    """Dark shell over the bob, a short parted fringe, and a claw on the back of the head."""
    parts = [finish_hair(hair_volume("Holly_Hair", True), hmat, arm)]
    claw_at = Vector((-0.02, 0.145, 1.520))

    def claw_uv(u, v):
        ang = -0.9 + u * 1.8
        x = math.sin(ang) * 0.042
        z = (v - 0.5) * 0.055
        y = math.cos(ang) * 0.008
        return Vector((x, y, z)) + claw_at

    parts.append(finish_hair(sheet("Holly_ClawClip", claw_uv, 12, 4, 0.006), cmat, arm))
    return parts


def build_ponytail(arm, head, hmat, rmat):
    """Hair off the forehead. A low tail and a small black bow at the nape."""
    parts = [finish_hair(hair_volume("Holly_Hair", False), hmat, arm)]
    nape = Vector((-0.015, 0.125, 1.450))

    def tail_uv(u, v):
        x = nape.x + (u - 0.5) * (0.034 - v * 0.012)
        y = nape.y + 0.004
        z = nape.z - v * 0.34
        return Vector((x, y, z))

    parts.append(finish_hair(sheet("Holly_Ponytail", tail_uv, 4, 12, 0.004), hmat, arm, (nape.z - 0.34, nape.z)))
    for i, side in enumerate((-1.0, 1.0)):
        def loop_uv(u, v, side=side):
            ang = u * math.pi
            x = nape.x + side * (0.008 + math.sin(ang) * 0.018)
            z = nape.z + 0.010 + math.cos(ang) * 0.014
            y = nape.y + 0.008
            return Vector((x, y, z))

        parts.append(finish_hair(sheet(f"Holly_Bow{i}", loop_uv, 8, 2, 0.002), rmat, arm))

        def tails(u, v, side=side):
            x = nape.x + side * 0.010
            y = nape.y + 0.006
            z = nape.z - 0.005 - v * 0.045
            return Vector((x, y, z))

        parts.append(finish_hair(sheet(f"Holly_BowTail{i}", tails, 2, 4, 0.0015), rmat, arm))
    return parts


def _is_face_landmark(co):
    if abs(co.x) < 0.016 and 1.488 < co.z < 1.532 and co.y < -0.082:
        return True
    if 0.018 < abs(co.x) < 0.055 and 1.500 < co.z < 1.555 and co.y < -0.075:
        return True
    if abs(co.x) < 0.022 and 1.450 < co.z < 1.500 and co.y < -0.080:
        return True
    return False


def tuck_mask_and_recolor(head, hair_mat, clear_bangs=False):
    """Keep every island that holds the eyes, nose, or mouth. Move only hair cards."""
    parts = separate_loose(head)
    face_parts, hair_parts = [], []
    moved = 0
    for obj in parts:
        verts = obj.data.vertices
        if not verts:
            continue
        n = len(verts)
        has_face = any(_is_face_landmark(v.co) for v in verts)
        cy = sum(v.co.y for v in verts) / n
        cz = sum(v.co.z for v in verts) / n
        cx = sum(v.co.x for v in verts) / n
        # Tiny cards that merely touch an eye landmark are hair, not the face.
        if has_face and n >= 50:
            face_parts.append(obj)
            continue
        # Hair cards sitting on the cheeks, eyes, and lips. The face islands stay.
        if cy < -0.03 and 1.40 < cz < 1.64 and abs(cx) < 0.14:
            shift = 0.16 - cy
            for v in verts:
                v.co.y += shift
            moved += n
        hair_parts.append(obj)
    log(f"protected face islands {len(face_parts)} hair islands {len(hair_parts)} mask verts moved {moved}")
    for obj in hair_parts:
        assign_mat(obj, hair_mat)
    for obj in face_parts:
        if hair_mat.name not in [m.name for m in obj.data.materials if m]:
            obj.data.materials.append(hair_mat)
        hair_i = obj.data.materials.find(hair_mat.name)
        changed = 0
        for poly in obj.data.polygons:
            c = poly.center
            # Skin band stays textured. The fringe above the brows and the back of the head do not.
            eye = 1.485 < c.z < 1.555 and 0.012 < abs(c.x) < 0.062 and c.y < -0.065
            fringe = c.z > 1.545 and c.y < -0.035 and abs(c.x) < 0.060
            back = c.y > 0.005 or c.z > 1.615
            if eye:
                continue
            if fringe or back:
                poly.material_index = hair_i
                changed += 1
        log(f"recolored {changed} polys on a face island")
    if not face_parts:
        raise RuntimeError("no face island survived; refusing to ship a mask")
    return join_objs(face_parts + hair_parts, "Holly_Head")


# ---------------------------------------------------------------------------
# Grounding — constant offset when the whole clip is level, no new keys
# ---------------------------------------------------------------------------

def low_vertex_indices(obj, zmax=0.42):
    return [i for i, v in enumerate(obj.data.vertices) if v.co.z < zmax]


def foot_min_z(obj, indices):
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(deps)
    mw = ev.matrix_world
    mz = 999.0
    for i in indices:
        z = (mw @ ev.data.vertices[i].co).z
        if z < mz:
            mz = z
    return mz


def fcurve(action, path, index):
    for fc in action.fcurves:
        if fc.data_path == path and fc.array_index == index:
            return fc
    return None


def ground_action(arm, action, shell, indices):
    path = 'pose.bones["mixamorig:Hips"].location'
    arm.animation_data.action = action
    scene = bpy.context.scene
    start = int(round(action.frame_range[0]))
    scene.frame_set(start)
    base = foot_min_z(shell, indices)
    best_i, best_sens = 1, 0.0
    for index in (0, 1, 2):
        fc = fcurve(action, path, index)
        if fc is None or len(fc.keyframe_points) == 0:
            continue
        # Probe one existing key and restore it.
        kp = fc.keyframe_points[0]
        probe_frame = int(round(kp.co.x))
        scene.frame_set(probe_frame)
        base = foot_min_z(shell, indices)
        kp.co.y += 0.04
        fc.update()
        scene.frame_set(probe_frame)
        moved = foot_min_z(shell, indices)
        kp.co.y -= 0.04
        fc.update()
        scene.frame_set(probe_frame)
        sens = (moved - base) / 0.04
        if abs(sens) > abs(best_sens):
            best_sens, best_i = sens, index
    fc = fcurve(action, path, best_i)
    if fc is None or abs(best_sens) < 0.2:
        log(f"{action.name} grounding skipped")
        return
    frames = sorted({int(round(kp.co.x)) for kp in fc.keyframe_points})
    if not frames:
        frames = list(range(start, int(round(action.frame_range[1])) + 1, 5))
    soles = []
    for frame in frames:
        scene.frame_set(frame)
        soles.append(foot_min_z(shell, indices))
    if max(abs(z) for z in soles) <= 0.008:
        log(f"{action.name} soles already {min(soles):.4f}..{max(soles):.4f}")
        return
    if max(soles) - min(soles) < 0.008:
        delta = -sum(soles) / len(soles) / best_sens
        for kp in fc.keyframe_points:
            kp.co.y += delta
        fc.update()
        log(f"{action.name} constant hip shift {delta:.4f}")
        return
    by_frame = dict(zip(frames, soles))
    for kp in fc.keyframe_points:
        frame = min(by_frame, key=lambda fr: abs(fr - kp.co.x))
        if abs(frame - kp.co.x) <= 1.0 and abs(by_frame[frame]) > 0.004:
            kp.co.y += max(-0.08, min(0.08, -by_frame[frame] / best_sens))
    fc.update()
    scene.frame_set(frames[len(frames) // 2])
    log(f"{action.name} mid sole now {foot_min_z(shell, indices):.4f}")


def setup_nla(arm):
    ad = arm.animation_data
    for action in list(bpy.data.actions):
        low = action.name.lower()
        if low.startswith("idle"):
            action.name = "Idle"
        elif low.startswith("walk"):
            action.name = "Walk"
        elif low.startswith("sit"):
            action.name = "Sit"
    while ad.nla_tracks:
        ad.nla_tracks.remove(ad.nla_tracks[0])
    ad.action = None
    for name in ("Idle", "Walk", "Sit"):
        action = bpy.data.actions[name]
        track = ad.nla_tracks.new()
        track.name = name
        track.strips.new(name, int(action.frame_range[0]), action)


def delete_unwanted(keep):
    keep = set(keep)
    for obj in list(bpy.data.objects):
        if obj not in keep:
            bpy.data.objects.remove(obj, do_unlink=True)


def measure_shell(shell):
    xs_b, ys_b, xs_w, xs_h = [], [], [], []
    for v in shell.data.vertices:
        co = v.co
        if 1.14 <= co.z <= 1.28 and co.y < 0.0 and abs(co.x) < 0.20:
            xs_b.append(co.x)
            ys_b.append(co.y)
        if 1.015 <= co.z <= 1.07 and abs(co.x) < 0.14:
            xs_w.append(co.x)
        if 0.84 <= co.z <= 0.96 and abs(co.x) < 0.20:
            xs_h.append(co.x)
    def width(xs):
        return (max(xs) - min(xs)) if xs else 0.0
    return {
        "bust_w": round(width(xs_b), 4),
        "bust_front": round(min(ys_b), 4) if ys_b else None,
        "waist_w": round(width(xs_w), 4),
        "hip_w": round(width(xs_h), 4),
        "open_edges": boundary_count(shell),
        "sole": round(min(v.co.z for v in shell.data.vertices), 4),
    }


def _superellipse_point(cx, cy, rx, ry, ang, n=4.0):
    """Point on a squircle. rx/ry already include the margin that clears the box corners."""
    c = math.cos(ang)
    s = math.sin(ang)
    acc = abs(c / rx) ** n + abs(s / ry) ** n
    t = acc ** (-1.0 / n)
    return cx + t * c, cy + t * s


def _slice_bounds(shell):
    buckets = {}
    for v in shell.data.vertices:
        k = int(round(v.co.z * 50))
        buckets.setdefault(k, []).append(v.co)
    out = {}
    for k, pts in buckets.items():
        xs = [p.x for p in pts]
        ys = [p.y for p in pts]
        out[k] = ((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5,
                  (max(xs) - min(xs)) * 0.5, (max(ys) - min(ys)) * 0.5)
    return out


def push_outside(obj, shell, gap=0.008):
    """Move cover verts that dipped inside the old shell back out. Does not edit the shell."""
    from mathutils.bvhtree import BVHTree

    deps = bpy.context.evaluated_depsgraph_get()
    bvh = BVHTree.FromObject(shell, deps)
    probe = Vector((1.5, 0.0, 0.9))
    loc, normal, _idx, _dist = bvh.find_nearest(probe)
    if normal is None:
        log("push_outside: no bvh hit")
        return 0
    outward = 1.0 if (probe - loc).dot(normal) >= 0.0 else -1.0
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    moved = 0
    for v in bm.verts:
        loc, normal, _idx, _dist = bvh.find_nearest(v.co)
        if loc is None:
            continue
        side = (v.co - loc).dot(normal) * outward
        if side < gap:
            v.co = loc + normal * outward * gap
            moved += 1
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    log(f"pushed {moved} cover verts out to {gap:.3f} m")
    return moved


def _contain_radii(rx_box, ry_box, margin=0.012, power=4.0):
    rx = max(rx_box + margin, 0.03)
    ry = max(ry_box + margin, 0.025)
    ang = math.atan2(max(ry_box, 0.001), max(rx_box, 0.001))
    for _ in range(6):
        x, y = _superellipse_point(0.0, 0.0, rx, ry, ang, power)
        if abs(x) >= rx_box + margin * 0.4 and abs(y) >= ry_box + margin * 0.4:
            return rx, ry
        rx *= 1.06
        ry *= 1.06
    return rx, ry


def _ring_from_pts(pts, power=4.0):
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    cx = (min(xs) + max(xs)) * 0.5
    cy = (min(ys) + max(ys)) * 0.5
    rx, ry = _contain_radii((max(xs) - min(xs)) * 0.5, (max(ys) - min(ys)) * 0.5, 0.012, power)
    z = sum(p.z for p in pts) / len(pts)
    ring = []
    for i in range(28):
        ang = math.tau * i / 28
        x, y = _superellipse_point(cx, cy, rx, ry, ang, power)
        ring.append(Vector((x, y, z)))
    return ring


def _band_bounds(obj, z0, dz=0.02):
    pts = [v.co for v in obj.data.vertices if abs(v.co.z - z0) < dz and abs(v.co.x) < 0.22]
    if len(pts) < 8:
        return None
    xs = [p.x for p in pts]
    ys = [p.y for p in pts]
    return ((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5,
            (max(xs) - min(xs)) * 0.5, (max(ys) - min(ys)) * 0.5)


def _reshape_hips(obj):
    """Turn the pelvis block into a smooth flare between the waist and the thighs."""
    waist = _band_bounds(obj, 1.08)
    thigh = _band_bounds(obj, 0.62)
    if not waist or not thigh:
        log("hip reshape skipped, missing band")
        return
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        z = v.co.z
        # Arms hang through this band. Leave them alone.
        if abs(v.co.x) > 0.18 or not (0.78 <= z <= 1.04):
            continue
        t = (z - 0.78) / 0.26
        flare = math.sin(t * math.pi)
        cx = waist[0] * t + thigh[0] * (1.0 - t)
        cy = waist[1] * t + thigh[1] * (1.0 - t)
        rx = (waist[2] * t + thigh[2] * (1.0 - t)) * (1.0 + 0.18 * flare)
        ry = (waist[3] * t + thigh[3] * (1.0 - t)) * (1.0 + 0.10 * flare)
        dx = v.co.x - cx
        dy = v.co.y - cy
        # How close this point is to a corner of its own cross-section.
        u = abs(dx) / max(rx, 1e-4)
        w = abs(dy) / max(ry, 1e-4)
        pull = 1.0 - 0.18 * max(0.0, u + w - 1.05)
        if abs(dx) > rx:
            v.co.x = cx + math.copysign(rx * pull, dx)
        if abs(dy) > ry:
            v.co.y = cy + math.copysign(ry * pull, dy)
    hip = [v for v in bm.verts if 0.78 < v.co.z < 1.04]
    bmesh.ops.smooth_vert(bm, verts=hip, factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    log("hips reshaped")


def cover_unitard(shell, arm):
    """Copy of the v3 shell, thickened and smoothed. The source object is not edited."""
    cover = shell.copy()
    cover.data = shell.data.copy()
    cover.name = "Holly_Cover"
    link(cover)
    bm = bmesh.new()
    bm.from_mesh(cover.data)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * 0.010
    hip = [v for v in bm.verts if 0.74 < v.co.z < 1.06]
    for _ in range(8):
        bmesh.ops.smooth_vert(bm, verts=hip, factor=0.65, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # Fill the crotch valley on this cover only. Do not pinch it shut.
    front, back = {}, {}
    for v in bm.verts:
        if 0.05 < abs(v.co.x) < 0.14 and 0.72 < v.co.z < 1.00:
            key = int(round(v.co.z * 40))
            (front if v.co.y < 0 else back).setdefault(key, []).append(v.co.y)
    for v in bm.verts:
        if abs(v.co.x) > 0.045 or not (0.72 < v.co.z < 1.00):
            continue
        key = int(round(v.co.z * 40))
        if v.co.y <= 0.01:
            ys = front.get(key) or front.get(key - 1)
            if ys:
                v.co.y = min(v.co.y, min(ys) - 0.004)
        if v.co.y >= -0.01:
            ys = back.get(key) or back.get(key - 1)
            if ys:
                v.co.y = max(v.co.y, max(ys) + 0.004)
    shoulder = [v for v in bm.verts if 1.22 < v.co.z < 1.36 and abs(v.co.x) > 0.06]
    if shoulder:
        bmesh.ops.smooth_vert(bm, verts=shoulder, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bmesh.ops.smooth_vert(bm, verts=shoulder, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(cover.data)
    bm.free()
    _reshape_hips(cover)
    for v in cover.data.vertices:
        if v.co.z < 0.01:
            v.co.z = 0.0
    cover.data.update()
    seal(cover)
    fix_back_normals(cover)
    n_open = boundary_count(cover)
    log(f"cover verts {len(cover.data.vertices)} faces {len(cover.data.polygons)} open_edges {n_open}")
    if n_open:
        raise RuntimeError(f"cover unitard is open ({n_open} boundary edges)")
    return cover


def transfer_weights(src, dst, arm):
    """Copy skin weights from the v3 shell onto the cover, then bind the same armature."""
    from mathutils.kdtree import KDTree

    kd = KDTree(len(src.data.vertices))
    for i, v in enumerate(src.data.vertices):
        kd.insert(v.co, i)
    kd.balance()
    names = [vg.name for vg in src.vertex_groups]
    groups = {name: dst.vertex_groups.new(name=name) for name in names}
    src_groups = {vg.index: vg.name for vg in src.vertex_groups}
    for v in dst.data.vertices:
        _co, idx, _dist = kd.find(v.co)
        weights = {}
        for item in src.data.vertices[idx].groups:
            name = src_groups.get(item.group)
            if name:
                weights[name] = item.weight
        total = sum(weights.values())
        if total <= 1e-6:
            weights = {"mixamorig:Hips": 1.0}
            total = 1.0
        for name, weight in weights.items():
            groups[name].add([v.index], weight / total, "REPLACE")
    add_armature(dst, arm)
    log(f"cover groups {len(dst.vertex_groups)}")


def tube(name, pts, radius, n=12):
    circles = []
    for i, p in enumerate(pts):
        if i == 0:
            tang = pts[1] - pts[0]
        elif i == len(pts) - 1:
            tang = pts[-1] - pts[-2]
        else:
            tang = pts[i + 1] - pts[i - 1]
        circles.append(ring_axis(p, tang, radius, radius * 0.82, n))
    return mesh_from_bm(name, _loft(circles))


def fuse_hair(parts, name, mat, arm):
    """Weld the locks into one volume so they stop reading as separate sticks."""
    obj = join_objs(parts, name)
    activate(obj)
    obj.data.remesh_voxel_size = 0.0085
    obj.data.remesh_voxel_adaptivity = 0.0
    bpy.ops.object.voxel_remesh()
    assign_mat(obj, mat)
    parent_to_head(obj, arm)
    log(f"fused {name} verts {len(obj.data.vertices)}")
    return obj


def parent_to_head(obj, arm):
    """Parent the hair object to the head bone in rest pose. No second armature deform."""
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = "mixamorig:Head"
    bone_world = arm.matrix_world @ arm.data.bones["mixamorig:Head"].matrix_local
    obj.matrix_parent_inverse = bone_world.inverted()
    obj.matrix_world = world


def scalp_volume(name, bare_forehead):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=18, radius=1.0)
    for v in bm.verts:
        v.co.x = v.co.x * 0.102 - 0.016
        v.co.y = v.co.y * 0.108 + 0.012
        v.co.z = v.co.z * 0.108 + 1.528
    drop = []
    y_cut = 0.015 if bare_forehead else -0.035
    for v in bm.verts:
        if v.co.z < 1.44 or (v.co.y < y_cut and v.co.z < 1.60):
            drop.append(v)
    bmesh.ops.delete(bm, geom=list({v.index: v for v in drop}.values()), context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    obj = mesh_from_bm(name, bm)
    activate(obj)
    mod = obj.modifiers.new("Thick", "SOLIDIFY")
    mod.thickness = 0.010
    mod.offset = 1.0
    mod.use_rim = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def build_halfup_cover(arm, hmat, cmat):
    """Half-up with volume: parted bangs over the blonde, layers to the shoulders, claw at the back."""
    parts = []
    cap = scalp_volume("Holly_Cap", False)
    parts.append(cap)
    # Overlapping locks, not a flat card. They sit in front of the blonde.
    for sign in (-1.0, 1.0):
        for i in range(6):
            x = sign * (0.012 + i * 0.020)
            start = Vector((x * 0.7, -0.05, 1.63))
            mid = Vector((x, -0.12, 1.56))
            end = Vector((x, -0.140, 1.555))
            parts.append(tube(f"Holly_Bang{sign}{i}", [start, mid, end], 0.014))
    # Length behind the shoulders, not bars in front of the face.
    for sign in (-1.0, 1.0):
        for k, xoff in enumerate((0.06, 0.10)):
            start = Vector((sign * xoff, 0.04, 1.52))
            mid = Vector((sign * (xoff + 0.015), 0.07, 1.34))
            end = Vector((sign * 0.07, 0.05, 1.14))
            parts.append(tube(f"Holly_Side{sign}{k}", [start, mid, end], 0.018))
    gather = Vector((-0.016, 0.140, 1.520))
    for i in range(6):
        x = -0.06 + i * 0.024
        start = gather + Vector((x * 0.3, 0.0, 0.01))
        mid = Vector((x * 0.7, 0.145, 1.34))
        end = Vector((x * 0.5, 0.11, 1.16))
        parts.append(tube(f"Holly_Back{i}", [start, mid, end], 0.022))
    claw_at = Vector((-0.016, 0.150, 1.520))

    def claw_uv(u, v):
        ang = -0.9 + u * 1.8
        return claw_at + Vector((math.sin(ang) * 0.036, math.cos(ang) * 0.008, (v - 0.5) * 0.022))

    claw = sheet("Holly_ClawClip", claw_uv, 14, 4, 0.012)
    assign_mat(claw, cmat)
    parent_to_head(claw, arm)
    hair = fuse_hair(parts, "Holly_Hair", hmat, arm)
    return [hair, claw]


def build_ponytail_cover(arm, hmat, rmat):
    """Low ponytail. A short dark fringe covers the blonde; the center of the forehead stays open below it."""
    parts = [scalp_volume("Holly_Cap", True)]
    # Light fringe of short locks. It is only there to cover the blonde.
    for sign in (-1.0, 1.0):
        for i in range(5):
            x = sign * (0.012 + i * 0.022)
            start = Vector((x * 0.6, -0.04, 1.62))
            end = Vector((x, -0.145, 1.54))
            parts.append(tube(f"Holly_Fringe{sign}{i}", [start, end], 0.012))
    for sign in (-1.0, 1.0):
        start = Vector((sign * 0.07, 0.02, 1.56))
        mid = Vector((sign * 0.09, 0.07, 1.48))
        end = Vector((-0.01, 0.11, 1.44))
        parts.append(tube(f"Holly_Sweep{sign}", [start, mid, end], 0.016))
    nape = Vector((-0.015, 0.205, 1.440))
    for i in range(7):
        x = -0.09 + i * 0.030
        start = Vector((x, 0.210, 1.560))
        mid = Vector((x * 0.45, 0.200, 1.490))
        parts.append(tube(f"Holly_Crown{i}", [start, mid, nape], 0.018))
    for i in range(6):
        x = (i - 2.5) * 0.008
        yb = 0.006 * ((i % 3) - 1)
        pts = [
            nape + Vector((x, yb, 0.0)),
            nape + Vector((x * 0.8, 0.012 + yb, -0.10)),
            nape + Vector((x * 0.45, 0.018 + yb * 0.5, -0.22)),
        ]
        parts.append(tube(f"Holly_Tail{i}", pts, 0.011))
    for i, side in enumerate((-1.0, 1.0)):
        loop = []
        for s in range(8):
            ang = s / 7.0 * math.pi
            loop.append(nape + Vector((
                side * (0.012 + math.sin(ang) * 0.022),
                0.016,
                0.014 + math.cos(ang) * 0.018,
            )))
        parts.append(tube(f"Holly_Bow{i}", loop, 0.006))
        parts.append(tube(
            f"Holly_BowTail{i}",
            [nape + Vector((side * 0.014, 0.014, 0.0)), nape + Vector((side * 0.016, 0.016, -0.05))],
            0.005,
        ))
    bows = [obj for obj in parts if obj.name.startswith("Holly_Bow")]
    hair_parts = [obj for obj in parts if obj not in bows]
    for obj in bows:
        assign_mat(obj, rmat)
        parent_to_head(obj, arm)
    hair = fuse_hair(hair_parts, "Holly_Hair", hmat, arm)
    return [hair, *bows]


def retire(obj):
    """Hide an old preview mesh. The verts stay in the file; they are not deleted."""
    obj.name = "Hidden_" + obj.name
    obj.hide_set(True)
    obj.hide_render = True
    obj.hide_viewport = True


def unlink_retired():
    for obj in list(bpy.data.objects):
        if obj.name.startswith("Hidden_"):
            for col in list(obj.users_collection):
                col.objects.unlink(obj)


def build_cover_look(key, spec, v3_path):
    log(f"==== cover {key} from {v3_path} ====")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=v3_path)
    arm = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    shell = bpy.data.objects["Holly_Shell"]
    head = bpy.data.objects["Holly_Head"]
    hands = bpy.data.objects["Holly_Hands"]
    cover = cover_unitard(shell, arm)
    unitard = make_material("UnitardCover", UNITARD_COLOR, 0.94, 0.0)
    assign_mat(cover, unitard)
    shade_smooth(cover)
    if cover.vertex_groups:
        add_armature(cover, arm)
        log(f"cover kept copied groups {len(cover.vertex_groups)}")
    else:
        transfer_weights(shell, cover, arm)
    hmat = hair_mat()
    # Hair cards that lost their material render white. Put the dark hair material back.
    # The face stays on its own material slot.
    for idx, mat in enumerate(list(head.data.materials)):
        if mat is None:
            head.data.materials[idx] = hmat
            log(f"restored dark material on head slot {idx}")
    if spec["hair"] == "halfup":
        hair = build_halfup_cover(arm, hmat, clip_mat())
    else:
        hair = build_ponytail_cover(arm, hmat, ribbon_mat())
    for obj in list(bpy.data.objects):
        if obj.type != "MESH":
            continue
        if obj in (cover, head, hands) or obj in hair:
            continue
        retire(obj)
    # Head and hands stay. The old shell and the old hair are hidden, not deleted.
    unlink_retired()

    arm.data.pose_position = "POSE"
    if arm.animation_data:
        for track in arm.animation_data.nla_tracks:
            track.mute = True
    indices = low_vertex_indices(cover)
    for action in list(bpy.data.actions):
        ground_action(arm, action, cover, indices)
    setup_nla(arm)
    for track in arm.animation_data.nla_tracks:
        track.mute = True
    arm.animation_data.action = None
    bpy.context.scene.frame_set(0)

    stats = measure_shell(cover)
    stats["look"] = key
    stats["head_tris"] = sum(len(p.vertices) - 2 for p in head.data.polygons)
    stats["shell_tris"] = sum(len(p.vertices) - 2 for p in cover.data.polygons)
    stats["hand_tris"] = sum(len(p.vertices) - 2 for p in hands.data.polygons)
    log(f"measures {json.dumps(stats)}")
    for track in arm.animation_data.nla_tracks:
        track.mute = False
    os.makedirs(os.path.dirname(spec["glb"]), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=spec["glb"],
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_skins=True,
        export_morph=False,
        export_yup=True,
        export_apply=False,
        export_image_format="JPEG",
        export_jpeg_quality=82,
        export_lights=False,
        export_cameras=False,
        export_copyright=COPYRIGHT,
        use_visible=True,
    )
    stats["bytes"] = os.path.getsize(spec["glb"])
    log(f"exported {spec['glb']} {stats['bytes']}")
    return stats


def build_look(key, spec):
    log(f"==== build {key} ====")
    arm = fresh_import()
    head, hands = extract_head_hands(bpy.data.objects["Hailey_Body"])
    hmat = hair_mat()
    head = tuck_mask_and_recolor(head, hmat, clear_bangs=(spec["hair"] == "ponytail"))
    warm_face(head)
    for mat in head.data.materials:
        if mat and mat.use_nodes:
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf and "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
                bsdf.inputs["Roughness"].default_value = 0.62

    unitard = make_material("Unitard", UNITARD_COLOR, 0.94, 0.0)
    shell = build_unitard(arm, spec)
    bind_shell(shell, arm, unitard)
    assign_mat(hands, unitard)
    # Hands already carry the licensed skin weights and an armature modifier.
    if not any(m.type == "ARMATURE" for m in hands.modifiers):
        add_armature(hands, arm)

    if spec["hair"] == "halfup":
        hair = build_halfup(arm, head, hmat, clip_mat())
    else:
        hair = build_ponytail(arm, head, hmat, ribbon_mat())

    keep = [arm, shell, head, hands, *hair]
    delete_unwanted(keep)
    for obj in list(bpy.data.objects):
        if obj.name.startswith("Icosphere"):
            bpy.data.objects.remove(obj, do_unlink=True)

    arm.data.pose_position = "POSE"
    if arm.animation_data:
        for track in arm.animation_data.nla_tracks:
            track.mute = True
    indices = low_vertex_indices(shell)
    for action in list(bpy.data.actions):
        ground_action(arm, action, shell, indices)
    setup_nla(arm)
    for track in arm.animation_data.nla_tracks:
        track.mute = True
    arm.animation_data.action = None
    bpy.context.scene.frame_set(0)

    stats = measure_shell(shell)
    stats["look"] = key
    stats["head_tris"] = sum(len(p.vertices) - 2 for p in head.data.polygons)
    stats["shell_tris"] = sum(len(p.vertices) - 2 for p in shell.data.polygons)
    stats["hand_tris"] = sum(len(p.vertices) - 2 for p in hands.data.polygons)
    log(f"measures {json.dumps(stats)}")

    for track in arm.animation_data.nla_tracks:
        track.mute = False
    os.makedirs(os.path.dirname(spec["glb"]), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=spec["glb"],
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_skins=True,
        export_morph=False,
        export_yup=True,
        export_apply=False,
        export_image_format="JPEG",
        export_jpeg_quality=82,
        export_lights=False,
        export_cameras=False,
        export_copyright=COPYRIGHT,
    )
    stats["bytes"] = os.path.getsize(spec["glb"])
    log(f"exported {spec['glb']} {stats['bytes']}")
    return stats


# ---------------------------------------------------------------------------
# Renders
# ---------------------------------------------------------------------------

def look_at(obj, target):
    direction = target - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def studio(scene):
    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.80, 0.80, 0.82, 1)
    bg.inputs[1].default_value = 0.9
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 1650
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    if hasattr(scene, "eevee"):
        scene.eevee.taa_render_samples = 16
        scene.eevee.use_gtao = True
        scene.eevee.use_ssr = False
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "RenderFloor"
    assign_mat(floor, make_material("Floor", (0.42, 0.42, 0.44), 1.0, 0.0))
    cam_data = bpy.data.cameras.new("Cam")
    cam_data.lens = 90
    cam_data.clip_start = 0.05
    cam_data.clip_end = 50
    cam = bpy.data.objects.new("Cam", cam_data)
    link(cam)
    scene.camera = cam

    def area(name, energy, loc, size=2.2):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.size = size
        if hasattr(ld, "use_shadow"):
            ld.use_shadow = True
        obj = bpy.data.objects.new(name, ld)
        link(obj)
        obj.location = loc

    area("Key", 150, (1.3, -2.2, 2.4))
    area("Fill", 60, (-1.8, -1.6, 1.7), 2.6)
    area("Rim", 40, (0.2, 2.2, 2.0), 1.6)
    return cam


def render_glb(key, glb_path):
    log(f"==== render {key} ====")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    scene = bpy.context.scene
    cam = studio(scene)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    actions = {a.name: a for a in bpy.data.actions}

    def find_action(token):
        for name, action in actions.items():
            if token in name.lower():
                return action
        raise RuntimeError(f"no {token} in {list(actions)}")

    idle, walk, sit = find_action("idle"), find_action("walk"), find_action("sit")

    def use_action(action, frame):
        if arm.animation_data is None:
            arm.animation_data_create()
        for track in arm.animation_data.nla_tracks:
            track.mute = True
        arm.animation_data.action = action
        scene.frame_set(int(frame))
        bpy.context.view_layer.update()

    best_idle, best_z = 0, 999.0
    for frame in (0, 20, 40, 60):
        if frame > idle.frame_range[1]:
            continue
        use_action(idle, frame)
        deps = bpy.context.evaluated_depsgraph_get()
        aev = arm.evaluated_get(deps)
        zs = []
        for side in ("Left", "Right"):
            name = f"mixamorig:{side}Hand"
            if name in aev.pose.bones:
                zs.append((arm.matrix_world @ aev.pose.bones[name].head).z)
        if zs and sum(zs) < best_z:
            best_z = sum(zs)
            best_idle = frame
    w0, w1 = int(walk.frame_range[0]), int(walk.frame_range[1])
    mid = (w0 + w1) // 2
    best_walk, best_sep = mid, -1.0
    for frame in range(max(w0, mid - 4), min(w1, mid + 5) + 1):
        use_action(walk, frame)
        deps = bpy.context.evaluated_depsgraph_get()
        aev = arm.evaluated_get(deps)
        sep = (aev.pose.bones["mixamorig:LeftFoot"].head - aev.pose.bones["mixamorig:RightFoot"].head).length
        if sep > best_sep:
            best_sep = sep
            best_walk = frame
    sit_frame = (int(sit.frame_range[0]) + int(sit.frame_range[1])) // 2
    log(f"idle {best_idle} walk {best_walk} sit {sit_frame}")

    target = Vector((0.0, 0.0, 0.84))
    dist = 5.15

    def shoot(filename, action, frame, cam_offset, out_dir=PREVIEW):
        use_action(action, frame)
        cam.location = target + Vector(cam_offset).normalized() * dist
        look_at(cam, target)
        path = os.path.join(out_dir, filename)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        log(f"wrote {path}")

    prefix = f"holly-{key}-body"
    shoot(f"{prefix}-front.png", idle, best_idle, (0.0, -1.0, 0.02))
    shoot(f"{prefix}-three-quarter.png", idle, best_idle, (0.72, -1.0, 0.04))
    shoot(f"{prefix}-back.png", idle, best_idle, (0.0, 1.0, 0.02))
    shoot(f"{prefix}-walk.png", walk, best_walk, (0.15, -1.0, 0.02))
    shoot(f"{prefix}-sit.png", sit, sit_frame, (0.55, -1.0, 0.08))
    shoot(f"{prefix}-side.png", idle, best_idle, (1.0, -0.15, 0.02))
    shoot(f"{prefix}-sit-low.png", sit, sit_frame, (0.05, -0.85, -0.55))
    # Head only, for the face check. Not part of the PR set.
    use_action(idle, best_idle)
    cam.location = Vector((0.0, -0.95, 1.55))
    look_at(cam, Vector((0.0, 0.0, 1.52)))
    scene.render.filepath = f"/tmp/holly-{key}-face.png"
    bpy.ops.render.render(write_still=True)
    # Low sit, to see the gusset stays closed.
    use_action(sit, sit_frame)
    cam.location = Vector((0.15, -1.7, 0.28))
    look_at(cam, Vector((0.0, 0.0, 0.55)))
    scene.render.filepath = f"/tmp/holly-{key}-sit-low.png"
    bpy.ops.render.render(write_still=True)
    return {"idle_frame": best_idle, "walk_frame": best_walk, "sit_frame": sit_frame}


def main():
    os.makedirs(PREVIEW, exist_ok=True)
    before = os.path.getmtime(HAILEY)
    v3_dir = "/tmp/holly-v3"
    os.makedirs(v3_dir, exist_ok=True)
    v3_paths = {}
    for key, spec in LOOKS.items():
        dest = os.path.join(v3_dir, f"{key}.glb")
        if not os.path.exists(dest):
            with open(spec["glb"], "rb") as src, open(dest, "wb") as out:
                out.write(src.read())
            log(f"saved v3 source {dest}")
        v3_paths[key] = dest
    all_stats = {}
    try:
        for key, spec in LOOKS.items():
            all_stats[key] = build_cover_look(key, spec, v3_paths[key])
        for key, spec in LOOKS.items():
            all_stats[key]["render"] = render_glb(key, spec["glb"])
        with open(MEASURES_PATH, "w", encoding="utf-8") as handle:
            json.dump(all_stats, handle, indent=2)
        log("done")
    except Exception:
        traceback.print_exc()
        raise
    finally:
        if os.path.getmtime(HAILEY) != before:
            raise SystemExit("hailey.glb mtime changed")


if __name__ == "__main__":
    main()
