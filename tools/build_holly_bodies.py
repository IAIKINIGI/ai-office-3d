#!/usr/bin/env python3
"""Build two BODY-ONLY Holly previews from the licensed Japan young woman mesh.

Reads assets/characters/hailey.glb. Does not modify that file.
Writes:
  assets/characters/holly-flower-body.glb
  assets/characters/holly-prince-body.glb
  assets/characters/preview/holly-*-body-*.png
  assets/characters/preview/holly-bodies-measures.json

Each GLB has its own armature and Idle / Walk / Sit.
The body surface is a featureless opaque mannequin shell (no nipples,
no groin detail, no transparency). Face texture stays on the head.
Hair is rebuilt per photo. No clothes, glasses, jewellery, sword, or corset.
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
    "CC-BY-4.0. Body reshaped and hair rebuilt for a Holly body preview. "
    "Idle, Walk and Sit retargeted from Quaternius woman clips, CC0."
)

LOOKS = {
    "flower": {
        "glb": os.path.join(ROOT, "assets/characters/holly-flower-body.glb"),
        "bust_width": 0.375,
        "bust_front": -0.250,
        "waist_width": 0.205,
        "hip_width": 0.355,
        "thigh_r0": 0.090,
        "thigh_r1": 0.058,
        "hair": "halfup",
    },
    "prince": {
        "glb": os.path.join(ROOT, "assets/characters/holly-prince-body.glb"),
        "bust_width": 0.390,
        "bust_front": -0.265,
        "waist_width": 0.188,
        "hip_width": 0.340,
        "thigh_r0": 0.082,
        "thigh_r1": 0.054,
        "hair": "ponytail",
    },
}


def log(msg):
    print(f"[holly-body] {msg}", flush=True)


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def shade_smooth(obj):
    activate(obj)
    bpy.ops.object.shade_smooth()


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
    put(["Specular", "Specular IOR Level"], 0.3)
    if hasattr(mat, "blend_method"):
        mat.blend_method = "OPAQUE"
    if hasattr(mat, "surface_render_method"):
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            pass
    mat.use_backface_culling = False


def make_material(name, color, roughness, metallic=0.0):
    old = bpy.data.materials.get(name)
    if old:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name)
    set_bsdf(mat, color, roughness, metallic)
    return mat


def link(obj):
    bpy.context.collection.objects.link(obj)
    return obj


def mesh_from_bm(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.update()
    obj = bpy.data.objects.new(name, me)
    link(obj)
    return obj


def assign_mat(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.material_index = 0


def add_armature(obj, arm):
    for mod in list(obj.modifiers):
        if mod.type == "ARMATURE":
            obj.modifiers.remove(mod)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    mod.use_vertex_groups = True
    return mod


def weight_constant(obj, pairs):
    """pairs: list of (group, weight) applied to every vertex. Weights should sum to 1."""
    for name, _w in pairs:
        if name not in obj.vertex_groups:
            obj.vertex_groups.new(name=name)
    idx = list(range(len(obj.data.vertices)))
    for name, w in pairs:
        obj.vertex_groups[name].add(idx, w, "REPLACE")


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


def dist_point_segment(p, a, b):
    ab = b - a
    denom = ab.length_squared
    if denom < 1e-10:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(ab) / denom))
    return (p - (a + ab * t)).length


def smoothstep(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


def band_weight(z, z0, z1, margin):
    if z < z0 - margin or z > z1 + margin:
        return 0.0
    if z < z0:
        return smoothstep((z - (z0 - margin)) / margin)
    if z > z1:
        return smoothstep(((z1 + margin) - z) / margin)
    return 1.0


# ---------------------------------------------------------------------------
# Import and split
# ---------------------------------------------------------------------------

def fresh_import():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=HAILEY)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    # Drop anything that is not the imported character.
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


def is_face_front(co):
    return 1.445 < co.z < 1.600 and co.y < -0.050 and abs(co.x) < 0.072


def is_ear(co):
    return 1.460 < co.z < 1.560 and 0.055 < abs(co.x) < 0.125 and -0.045 < co.y < 0.045


def is_hair_vert(co):
    if co.z < 1.400:
        return False
    if is_face_front(co) or is_ear(co):
        return False
    dx = (co.x + 0.020) / 0.100
    dy = (co.y + 0.008) / 0.112
    dz = (co.z - 1.520) / 0.118
    return (dx * dx + dy * dy + dz * dz) > 1.02 or co.z > 1.610


def recolor_hair(head, hair_mat, drop_bangs=False):
    """Keep the licensed hair shells and turn them dark brown. Do not delete them.

    Deleting the cards left shredded edges around the face. Recoloring keeps the
    bob intact. The prince look also drops only the front fringe cards.
    """
    if hair_mat.name not in head.data.materials:
        head.data.materials.append(hair_mat)
    hair_i = head.data.materials.find(hair_mat.name)
    bm = bmesh.new()
    bm.from_mesh(head.data)
    bm.faces.ensure_lookup_table()
    drop = []
    recolored = 0
    for face in bm.faces:
        center = face.calc_center_median()
        bang = (
            drop_bangs
            and center.z > 1.560
            and center.y < -0.085
            and abs(center.x) < 0.075
            and ellipsoid_score(center) > 1.05
        )
        if bang or all(not keep_head_vert(v.co) for v in face.verts):
            if bang:
                drop.append(face)
            else:
                face.material_index = hair_i
                recolored += 1
    if drop:
        bmesh.ops.delete(bm, geom=drop, context="FACES")
    bm.to_mesh(head.data)
    bm.free()
    head.data.update()
    log(f"hair recolored {recolored} faces, fringe faces removed {len(drop)}")


def warm_face_texture():
    """Slightly warm the pale atlas so the face is less porcelain. Hair geo no longer uses it."""
    img = None
    for im in bpy.data.images:
        if im.size[0] >= 1024:
            img = im
            break
    if img is None:
        log("no face texture found")
        return
    try:
        import numpy as np
    except Exception:
        log("numpy missing, face texture left as imported")
        return
    px = np.array(img.pixels[:], dtype=np.float32).reshape(-1, 4)
    r, g, b = px[:, 0], px[:, 1], px[:, 2]
    skin = (r > 0.32) & (r > b + 0.045) & (g > 0.18) & (b > 0.12)
    px[skin, 0] = np.clip(r[skin] * 1.03 + 0.015, 0, 1)
    px[skin, 1] = np.clip(g[skin] * 0.985 + 0.008, 0, 1)
    px[skin, 2] = np.clip(b[skin] * 0.90, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.update()
    log(f"warmed {int(skin.sum())} face-atlas texels")


def soften_eyes(head):
    """Pull the licensed doll-eye bulge in a little. Mild on purpose."""
    verts = head.data.vertices
    left, right = [], []
    for v in verts:
        co = v.co
        if not (1.495 < co.z < 1.555 and co.y < -0.075):
            continue
        if 0.018 < co.x < 0.055:
            left.append(v)
        elif -0.055 < co.x < -0.018:
            right.append(v)
    log(f"eye verts L {len(left)} R {len(right)}")

    def shrink(group, factor=0.90):
        if len(group) < 12:
            return
        c = Vector((0, 0, 0))
        for v in group:
            c += v.co
        c /= len(group)
        for v in group:
            # Stronger on the most forward verts (the cornea).
            front = smoothstep(((-0.07) - v.co.y) / 0.045)
            f = 1.0 - (1.0 - factor) * (0.45 + 0.55 * front)
            v.co.x = c.x + (v.co.x - c.x) * f
            v.co.z = c.z + (v.co.z - c.z) * f
            v.co.y += 0.0025 * front  # sit the bulge back a touch
    shrink(left)
    shrink(right)
    head.data.update()


# ---------------------------------------------------------------------------
# Shell
# ---------------------------------------------------------------------------

def clean_skin(skin):
    for mod in list(skin.modifiers):
        skin.modifiers.remove(mod)
    for vg in list(skin.vertex_groups):
        skin.vertex_groups.remove(vg)
    bm = bmesh.new()
    bm.from_mesh(skin.data)
    drop = [f for f in bm.faces if abs(f.calc_center_median().x) > 0.22 or f.calc_center_median().z < 0.86]
    bmesh.ops.delete(bm, geom=drop, context="FACES")
    bounds = [e for e in bm.edges if e.is_boundary]
    if bounds:
        bmesh.ops.holes_fill(bm, edges=bounds, sides=200)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0015)
    bm.to_mesh(skin.data)
    bm.free()
    skin.data.update()
    activate(skin)
    mod = skin.modifiers.new("Solid", "SOLIDIFY")
    mod.thickness = 0.018
    mod.offset = 1.0
    bpy.ops.object.modifier_apply(modifier=mod.name)
    log(f"skin cleaned verts {len(skin.data.vertices)} faces {len(skin.data.polygons)}")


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


def ellipsoid_score(co):
    # Tight skull. Hair cards sit outside this; the face box below keeps cheeks and features.
    dx = (co.x + 0.020) / 0.090
    dy = (co.y + 0.010) / 0.100
    dz = (co.z - 1.505) / 0.100
    return dx * dx + dy * dy + dz * dz


def keep_head_vert(co):
    """Face, ears, and neck stay. The blonde hair shells sit outside this volume."""
    if co.z < 1.430:
        return True
    if is_ear(co):
        return True
    # Eyes, nose, mouth, cheeks. The fringe line is above this, so blonde bangs drop off.
    if 1.440 < co.z < 1.555 and co.y < -0.035 and abs(co.x) < 0.078:
        return True
    return ellipsoid_score(co) < 0.88


def classify_islands(parts):
    """Split the licensed body mesh into head-region shells and hand shells.

    Hair cards are removed afterwards by keep_head_vert, not by dropping whole islands,
    because some cards share a boundary with the scalp.
    """
    head_parts, hand_parts = [], []
    for obj in parts:
        verts = obj.data.vertices
        if not verts:
            continue
        zs = [v.co.z for v in verts]
        avg_z = sum(zs) / len(zs)
        if avg_z < 1.12 and max(zs) < 1.25:
            hand_parts.append(obj)
        else:
            head_parts.append(obj)
    log(
        f"islands head-region {len(head_parts)} ({sum(len(o.data.vertices) for o in head_parts)} verts) "
        f"hands {len(hand_parts)} ({sum(len(o.data.vertices) for o in hand_parts)} verts)"
    )
    return head_parts, hand_parts


def build_limbs(arm, spec):
    """Closed tubes along the bones. These overlap the torso so a later remesh welds them."""
    parts = []
    lh, _lt = bone_ht(arm, "mixamorig:LeftUpLeg")
    rh, _rt = bone_ht(arm, "mixamorig:RightUpLeg")
    mid = (lh + rh) * 0.5
    parts.append(tube("Pelvis", [lh + Vector((0, 0, 0.04)), mid + Vector((0, 0, 0.05)), rh + Vector((0, 0, 0.04))],
                      [0.105, 0.120, 0.105], segs=16))
    parts.append(tube("Glute", [mid + Vector((0, 0.055, 0.03)), mid + Vector((0, -0.02, 0.04))],
                      [0.095, 0.085], segs=14))

    for side in ("Left", "Right"):
        uh, ut = bone_ht(arm, f"mixamorig:{side}UpLeg")
        kh, kt = bone_ht(arm, f"mixamorig:{side}Leg")
        fh, ft = bone_ht(arm, f"mixamorig:{side}Foot")
        r0, r1 = spec["thigh_r0"], spec["thigh_r1"]
        thigh_pts = [uh + Vector((0, 0, 0.07)), uh.lerp(ut, 0.45), ut]
        parts.append(tube(f"Thigh{side}", thigh_pts, [r0 * 1.05, (r0 + r1) * 0.55, r1], segs=14))
        calf_pts = [kh, kh.lerp(kt, 0.45), kt + Vector((0, 0, 0.02))]
        parts.append(tube(f"Calf{side}", calf_pts, [r1 * 0.95, 0.050, 0.040], segs=12))
        heel = Vector((fh.x, fh.y + 0.030, 0.040))
        midfoot = Vector((fh.x * 0.4 + ft.x * 0.6, (fh.y + ft.y) * 0.5 - 0.01, 0.032))
        toe = Vector((ft.x, min(ft.y, fh.y) - 0.055, 0.024))
        parts.append(tube(f"Foot{side}", [kt + Vector((0, 0, 0.015)), heel, midfoot, toe],
                          [0.040, 0.042, 0.038, 0.026], segs=12))

        sh, _st = bone_ht(arm, f"mixamorig:{side}Shoulder")
        ah, at = bone_ht(arm, f"mixamorig:{side}Arm")
        eh, et = bone_ht(arm, f"mixamorig:{side}ForeArm")
        # Start inboard of the shoulder so the tube sinks into the torso.
        arm_pts = [sh.lerp(ah, 0.15), ah, ah.lerp(at, 0.5), at]
        parts.append(tube(f"Arm{side}", arm_pts, [0.062, 0.052, 0.046, 0.040], segs=12))
        fore_pts = [eh, eh.lerp(et, 0.55), et.lerp(eh, 0.08)]
        parts.append(tube(f"Fore{side}", fore_pts, [0.040, 0.036, 0.034], segs=12))

    # A core through the torso closes the underbust gap in the licensed skin shell.
    sp_h, _sp_t = bone_ht(arm, "mixamorig:Spine")
    s2_h, _s2_t = bone_ht(arm, "mixamorig:Spine2")
    parts.append(tube("Core", [sp_h + Vector((0, 0, -0.02)), s2_h + Vector((0, -0.02, 0.0))],
                      [0.100, 0.090], segs=14))
    nk, nt = bone_ht(arm, "mixamorig:Neck")
    parts.append(tube("Neck", [nk + Vector((0, 0, -0.04)), nk.lerp(nt, 0.35)], [0.058, 0.048], segs=12))
    limb = join_objs(parts, "Holly_Limbs")
    log(f"limbs verts {len(limb.data.vertices)} faces {len(limb.data.polygons)}")
    return limb


def fuse_shell(limbs, skin):
    activate(limbs)
    skin.select_set(True)
    limbs.select_set(True)
    bpy.ops.object.join()
    limbs.data.remesh_voxel_size = 0.0085
    limbs.data.remesh_voxel_adaptivity = 0.0
    bpy.ops.object.voxel_remesh()
    activate(limbs)
    mod = limbs.modifiers.new("Smooth", "SMOOTH")
    mod.factor = 0.40
    mod.iterations = 5
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # Keep the neck under the jaw. The head mesh owns the face.
    bm = bmesh.new()
    bm.from_mesh(limbs.data)
    high = [v for v in bm.verts if v.co.z > 1.370]
    if high:
        bmesh.ops.delete(bm, geom=high, context="VERTS")
    bounds = [e for e in bm.edges if e.is_boundary]
    if bounds:
        bmesh.ops.holes_fill(bm, edges=bounds, sides=200)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(limbs.data)
    bm.free()
    limbs.data.update()
    log(f"fused shell verts {len(limbs.data.vertices)} faces {len(limbs.data.polygons)}")
    return limbs


def arm_segments(arm):
    segs = []
    for side in ("Left", "Right"):
        for bone in ("Shoulder", "Arm", "ForeArm", "Hand"):
            name = f"mixamorig:{side}{bone}"
            if name in arm.data.bones:
                segs.append(bone_ht(arm, name))
    return segs


def is_arm_vert(co, segs):
    if co.z < 0.70 or co.z > 1.36:
        return False
    d = min(dist_point_segment(co, a, b) for a, b in segs)
    return d < 0.065 and abs(co.x) > 0.12


def sculpt_shell(obj, arm, spec):
    segs = arm_segments(arm)
    cx = -0.01
    spine_y = -0.01

    def snap():
        xs_b, ys_b, xs_w, xs_h = [], [], [], []
        for v in obj.data.vertices:
            co = v.co
            if is_arm_vert(co, segs):
                continue
            if 1.15 <= co.z <= 1.29 and co.y < 0.0 and abs(co.x) < 0.24:
                xs_b.append(co.x)
                ys_b.append(co.y)
            if 1.015 <= co.z <= 1.085 and abs(co.x) < 0.18:
                xs_w.append(co.x)
            if 0.84 <= co.z <= 0.96 and abs(co.x) < 0.22:
                xs_h.append(co.x)
        def width(xs):
            return (max(xs) - min(xs)) if xs else 0.0
        return {
            "bust_w": width(xs_b),
            "bust_front": min(ys_b) if ys_b else 0.0,
            "waist_w": width(xs_w),
            "hip_w": width(xs_h),
        }

    for iteration in range(8):
        m = snap()
        log(f"sculpt {iteration} {m}")
        for v in obj.data.vertices:
            co = v.co
            if is_arm_vert(co, segs):
                continue
            # Bust: grow width and forward projection around each breast.
            bw = band_weight(co.z, 1.14, 1.30, 0.035)
            if bw > 0 and co.y < 0.02 and abs(co.x) < 0.24:
                side = 1.0 if co.x >= cx else -1.0
                breast_x = cx + side * 0.090
                radial = math.sqrt((co.x - breast_x) ** 2 + (co.z - 1.215) ** 2)
                fall = bw * smoothstep(1.0 - radial / 0.14)
                if m["bust_w"] > 0.05:
                    need_w = spec["bust_width"] - m["bust_w"]
                    co.x += side * max(-0.004, min(0.008, need_w * 0.35)) * fall
                need_f = spec["bust_front"] - m["bust_front"]  # negative if we must go further forward
                co.y += max(-0.012, min(0.008, need_f * 0.45)) * fall * smoothstep((-co.y) / 0.08)
            # Waist: scale toward the spine.
            ww = band_weight(co.z, 1.005, 1.095, 0.03)
            if ww > 0 and abs(co.x - cx) < 0.18 and m["waist_w"] > 0.05:
                scale = spec["waist_width"] / m["waist_w"]
                scale = max(0.90, min(1.08, scale))
                # Partial step.
                scale = 1.0 + (scale - 1.0) * 0.55 * ww
                co.x = cx + (co.x - cx) * scale
                co.y = spine_y + (co.y - spine_y) * (0.65 + 0.35 * scale)
            # Hips.
            hw = band_weight(co.z, 0.84, 0.97, 0.03)
            if hw > 0 and abs(co.x - cx) < 0.22 and m["hip_w"] > 0.05:
                scale = spec["hip_width"] / m["hip_w"]
                scale = max(0.92, min(1.10, scale))
                scale = 1.0 + (scale - 1.0) * 0.5 * hw
                co.x = cx + (co.x - cx) * scale
        obj.data.update()

    # Smooth the groin into a featureless bridge and soften sculpt ridges.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    groin = []
    torso = []
    for v in bm.verts:
        if 0.72 < v.co.z < 0.98 and abs(v.co.x) < 0.09 and -0.04 < v.co.y < 0.06:
            groin.append(v)
        if 0.90 < v.co.z < 1.36 and abs(v.co.x) < 0.22:
            torso.append(v)
    if groin:
        bmesh.ops.smooth_vert(bm, verts=groin, factor=0.65, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    if torso:
        bmesh.ops.smooth_vert(bm, verts=torso, factor=0.18, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(obj.data)
    bm.free()

    # Flat soles on the floor.
    for v in obj.data.vertices:
        if v.co.z < 0.018 and abs(v.co.x) < 0.22 and v.co.y < 0.08:
            v.co.z = 0.0
    obj.data.update()
    final = snap()
    log(f"sculpt final {final}")
    return final


def bind_shell(obj, arm, mat):
    assign_mat(obj, mat)
    shade_smooth(obj)
    activate(obj)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    log(f"shell groups {len(obj.vertex_groups)}")


# ---------------------------------------------------------------------------
# Hair
# ---------------------------------------------------------------------------

def hair_mat():
    return make_material("HollyHair", (0.055, 0.028, 0.018), 0.52, 0.0)


def clip_mat():
    return make_material("HollyClip", (0.42, 0.16, 0.045), 0.34, 0.08)


def ribbon_mat():
    return make_material("HollyRibbon", (0.015, 0.015, 0.016), 0.28, 0.0)


def solidify_bm(bm, thickness):
    faces = list(bm.faces)
    if faces:
        bmesh.ops.solidify(bm, geom=faces, thickness=thickness)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))


def sheet(name, points_uv, nu, nv, thickness=0.004):
    """points_uv: callable (u, v) -> Vector, u and v in 0..1."""
    bm = bmesh.new()
    vert_grid = []
    for j in range(nv):
        row = []
        v = j / (nv - 1)
        for i in range(nu):
            u = i / (nu - 1)
            row.append(bm.verts.new(points_uv(u, v)))
        vert_grid.append(row)
    bm.verts.ensure_lookup_table()
    for j in range(nv - 1):
        for i in range(nu - 1):
            bm.faces.new((vert_grid[j][i], vert_grid[j][i + 1], vert_grid[j + 1][i + 1], vert_grid[j + 1][i]))
    solidify_bm(bm, thickness)
    return mesh_from_bm(name, bm)


def tube(name, points, radii, segs=12):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(points):
        if i == 0:
            tangent = (points[1] - points[0]).normalized()
        elif i == len(points) - 1:
            tangent = (points[-1] - points[-2]).normalized()
        else:
            tangent = (points[i + 1] - points[i - 1]).normalized()
        up = Vector((0, 1, 0))
        if abs(tangent.dot(up)) > 0.9:
            up = Vector((1, 0, 0))
        side = tangent.cross(up).normalized()
        binorm = side.cross(tangent).normalized()
        ring = []
        for s in range(segs):
            ang = 2 * math.pi * s / segs
            co = p + (side * math.cos(ang) + binorm * math.sin(ang)) * radii[i]
            ring.append(bm.verts.new(co))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            s2 = (s + 1) % segs
            bm.faces.new((rings[i][s], rings[i][s2], rings[i + 1][s2], rings[i + 1][s]))
    # caps
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return mesh_from_bm(name, bm)


def scalp_cap(name, open_front=True, bangs=False):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1.0)
    # Scale into a head-sized cap. Keep the upper/back shell.
    keep = []
    for v in bm.verts:
        v.co.x = v.co.x * 0.105 - 0.012
        v.co.y = v.co.y * 0.118 - 0.012
        v.co.z = v.co.z * 0.125 + 1.545
        drop = False
        if open_front and v.co.y < -0.035 and v.co.z < 1.600:
            drop = True
        if not bangs and v.co.y < -0.010 and v.co.z < 1.585:
            drop = True  # clear forehead for the ponytail look
        if v.co.z < 1.430:
            drop = True
        if not drop:
            keep.append(v)
    drop_verts = [v for v in bm.verts if v not in set(keep)]
    bmesh.ops.delete(bm, geom=drop_verts, context="VERTS")
    solidify_bm(bm, 0.006)
    return mesh_from_bm(name, bm)


def head_bounds(head):
    xs, ys, zs = [], [], []
    for v in head.data.vertices:
        xs.append(v.co.x)
        ys.append(v.co.y)
        zs.append(v.co.z)
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)


def build_halfup_hair(arm, head, hmat, cmat):
    """Claw clip on the recolored source hair. The bob itself is the hair mass."""
    x0, x1, _y0, y1, _z0, z1 = head_bounds(head)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)
    for v in bm.verts:
        v.co.x *= 0.046
        v.co.y *= 0.022
        v.co.z *= 0.034
        v.co += Vector(((x0 + x1) * 0.5, max(y1 - 0.02, 0.02), z1 - 0.02))
    clip = mesh_from_bm("Holly_ClawClip", bm)
    assign_mat(clip, cmat)
    weight_constant(clip, [("mixamorig:Head", 1.0)])
    add_armature(clip, arm)
    return [clip]


def build_ponytail_hair(arm, head, hmat, rmat):
    parts = []
    _x0, _x1, _y0, y1, _z0, z1 = head_bounds(head)
    # Low ponytail from the nape, falling down the back. Slightly to her left.
    base = Vector((0.02, max(y1, 0.02) + 0.03, z1 - 0.16))
    pts = []
    rad = []
    for i in range(10):
        t = i / 9
        pts.append(base + Vector((0.04 * t, 0.03 + 0.04 * t, -0.40 * t)))
        rad.append(0.026 * (1 - t) + 0.012 * t)
    pony = tube("Holly_Ponytail", pts, rad, segs=12)
    assign_mat(pony, hmat)
    weight_falloff_z(pony, 1.05, 1.46, "mixamorig:Head", "mixamorig:Spine2")
    add_armature(pony, arm)
    parts.append(pony)

    # Black satin bow, large enough to read at full-body scale. Opaque.
    def bow_loop(name, rot_z):
        bm = bmesh.new()
        nu, nv = 18, 8
        R, r = 0.045, 0.010
        grid = []
        for j in range(nv):
            row = []
            for i in range(nu):
                u = 2 * math.pi * i / nu
                v = 2 * math.pi * j / nv
                x = (R + r * math.cos(v)) * math.cos(u)
                y = r * math.sin(v)
                z = (R + r * math.cos(v)) * math.sin(u)
                co = Vector((x, y, z))
                co.rotate(Vector((0, 0, 1)).rotation_difference(Vector((0, 0, 1))))  # no-op keeps import quiet
                # yaw the loop
                ca, sa = math.cos(rot_z), math.sin(rot_z)
                co = Vector((co.x * ca - co.y * sa, co.x * sa + co.y * ca, co.z))
                co += Vector((0.06, max(y1, 0.02) + 0.02, z1 - 0.12))
                row.append(bm.verts.new(co))
            grid.append(row)
        for j in range(nv - 1):
            for i in range(nu):
                i2 = (i + 1) % nu
                bm.faces.new((grid[j][i], grid[j][i2], grid[j + 1][i2], grid[j + 1][i]))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        return mesh_from_bm(name, bm)

    loops = [bow_loop("Holly_BowA", 0.9), bow_loop("Holly_BowB", -0.5)]
    # Two short ribbon tails.
    def tail_uv(u, v, side=1.0):
        x = 0.05 + side * (0.01 + v * 0.012) + (u - 0.5) * 0.018
        y = max(y1, 0.02) + 0.03 + v * 0.01
        z = (z1 - 0.14) - v * 0.12
        return Vector((x, y, z))

    tails = [
        sheet("Holly_BowTailA", lambda u, v: tail_uv(u, v, 1), 3, 8, 0.002),
        sheet("Holly_BowTailB", lambda u, v: tail_uv(u, v, -1), 3, 8, 0.002),
    ]
    for obj in loops + tails:
        assign_mat(obj, rmat)
        weight_constant(obj, [("mixamorig:Head", 1.0)])
        add_armature(obj, arm)
        parts.append(obj)
    return parts


# ---------------------------------------------------------------------------
# Grounding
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


def shift_keys(fc, frame_delta):
    """Add a delta to keys near the given frames. Insert if a frame has no key."""
    for frame, delta in frame_delta.items():
        found = False
        for kp in fc.keyframe_points:
            if abs(kp.co.x - frame) < 0.05:
                kp.co.y += delta
                found = True
                break
        if not found:
            base = fc.evaluate(frame) if len(fc.keyframe_points) else 0.0
            fc.keyframe_points.insert(frame, base + delta, options={"FAST"})
    fc.update()


def ground_action(arm, action, shell, indices):
    path = 'pose.bones["mixamorig:Hips"].location'
    arm.animation_data.action = action
    start = int(round(action.frame_range[0]))
    # Probe which location axis moves the feet in world Z.
    scene = bpy.context.scene
    scene.frame_set(start)
    base = foot_min_z(shell, indices)
    best_i, best_sens = None, 0.0
    for index in (0, 1, 2):
        fc = fcurve(action, path, index)
        created = False
        if fc is None:
            fc = action.fcurves.new(path, index=index)
            fc.keyframe_points.insert(start, 0.0)
            created = True
        shift_keys(fc, {start: 0.04})
        scene.frame_set(start)
        moved = foot_min_z(shell, indices)
        shift_keys(fc, {start: -0.04})
        sens = (moved - base) / 0.04
        log(f"{action.name} axis {index} sens {sens:.4f}")
        if abs(sens) > abs(best_sens):
            best_sens, best_i = sens, index
        if created and abs(sens) < 0.2:
            action.fcurves.remove(fc)
    if best_i is None or abs(best_sens) < 0.2:
        log(f"{action.name} grounding skipped (no usable hips axis)")
        return
    fc = fcurve(action, path, best_i)
    if fc is None:
        fc = action.fcurves.new(path, index=best_i)
    frames = list(range(start, int(round(action.frame_range[1])) + 1))
    befores = []
    for frame in frames:
        scene.frame_set(frame)
        befores.append(foot_min_z(shell, indices))
    # Already on the floor: do not insert new keys. Inserting onto a sparse
    # curve ramps the hips and lifts the later frames.
    if max(abs(z) for z in befores) <= 0.012:
        log(f"{action.name} already grounded ({min(befores):.4f}..{max(befores):.4f}), clip left as retargeted")
        return
    deltas = {}
    for frame, mz in zip(frames, befores):
        if abs(mz) > 0.004:
            deltas[frame] = max(-0.08, min(0.08, -mz / best_sens))
    # Add the same offset onto existing keys only.
    if deltas and len(fc.keyframe_points) > 0:
        for kp in fc.keyframe_points:
            nearest = min(deltas, key=lambda fr: abs(fr - kp.co.x))
            if abs(nearest - kp.co.x) <= 1.0:
                kp.co.y += deltas[nearest]
        fc.update()
    after = []
    for frame in frames[:: max(1, len(frames) // 6)]:
        scene.frame_set(frame)
        after.append(round(foot_min_z(shell, indices), 4))
    log(f"{action.name} sole before {min(befores):.4f}..{max(befores):.4f} sample-after {after}")


# ---------------------------------------------------------------------------
# Build one look
# ---------------------------------------------------------------------------

def delete_unwanted(keep):
    keep = set(keep)
    for obj in list(bpy.data.objects):
        if obj not in keep:
            bpy.data.objects.remove(obj, do_unlink=True)


def setup_nla(arm):
    ad = arm.animation_data
    # Rename the imported actions. They come in as Idle_Armature etc.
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
        track.mute = False


def measure_world(shell, head, hair_objs):
    def verts_of(obj):
        mw = obj.matrix_world
        return [mw @ v.co for v in obj.data.vertices]

    sv = verts_of(shell)
    hv = verts_of(head)
    hair_top = 0.0
    for obj in hair_objs:
        if obj.data.vertices:
            hair_top = max(hair_top, max((obj.matrix_world @ v.co).z for v in obj.data.vertices))
    sole = min(v.z for v in sv)
    # Chin: front of the face, low, near the midline.
    chin_cands = [v for v in hv if v.y < -0.06 and abs(v.x) < 0.03 and 1.38 < v.z < 1.52]
    chin_z = min(v.z for v in chin_cands) if chin_cands else min(v.z for v in hv)
    skull = [v for v in hv if not is_hair_vert(v)]
    skull_top = max(v.z for v in skull) if skull else max(v.z for v in hv)
    crown = max(skull_top, hair_top, max(v.z for v in hv))

    def band(z0, z1, pred=None):
        sel = [v for v in sv if z0 <= v.z <= z1 and (pred(v) if pred else True)]
        if not sel:
            return None
        xs = [v.x for v in sel]
        ys = [v.y for v in sel]
        return {
            "width": max(xs) - min(xs),
            "depth": max(ys) - min(ys),
            "front": min(ys),
            "n": len(sel),
        }

    torso = lambda v: abs(v.x) < 0.24
    height = crown - sole
    head_len = max(0.001, skull_top - chin_z)
    return {
        "sole_z": round(sole, 4),
        "chin_z": round(chin_z, 4),
        "skull_top": round(skull_top, 4),
        "crown_z": round(crown, 4),
        "height_m": round(height, 4),
        "head_len_m": round(head_len, 4),
        "heads_tall": round(height / head_len, 2),
        "bust": band(1.15, 1.29, lambda v: torso(v) and v.y < 0.02),
        "waist": band(1.015, 1.085, lambda v: abs(v.x) < 0.145),
        "hips": band(0.84, 0.96, lambda v: abs(v.x) < 0.24),
        "shell_tris": sum(len(p.vertices) - 2 for p in shell.data.polygons),
        "head_tris": sum(len(p.vertices) - 2 for p in head.data.polygons),
        "hair_tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in hair_objs),
    }


def build_look(key, spec):
    log(f"==== build {key} ====")
    arm = fresh_import()
    body = bpy.data.objects["Hailey_Body"]
    skin = bpy.data.objects["Hailey_Skin"]
    parts = separate_loose(body)
    head_parts, hand_parts = classify_islands(parts)
    if not head_parts or not hand_parts:
        raise RuntimeError(f"split failed head {len(head_parts)} hands {len(hand_parts)}")
    head = join_objs(head_parts, "Holly_Head")
    hands_obj = join_objs(hand_parts, "Holly_Hands")
    warm_face_texture()
    # Roughness up a little so the face is less plastic, if the node exists.
    for mat in head.data.materials:
        if mat and mat.use_nodes:
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf and "Roughness" in bsdf.inputs and not bsdf.inputs["Roughness"].is_linked:
                bsdf.inputs["Roughness"].default_value = 0.58

    shell_mat = make_material("MannequinShell", (0.66, 0.56, 0.48), 0.78, 0.0)
    assign_mat(hands_obj, shell_mat)
    clean_skin(skin)
    limbs = build_limbs(arm, spec)
    shell = fuse_shell(limbs, skin)
    shell.name = "Holly_Shell"
    measures = sculpt_shell(shell, arm, spec)
    bind_shell(shell, arm, shell_mat)

    hmat = hair_mat()
    recolor_hair(head, hmat, drop_bangs=(spec["hair"] == "ponytail"))
    if len(head.data.polygons) < 1500:
        raise RuntimeError(f"face was lost ({len(head.data.polygons)} faces left)")
    if spec["hair"] == "halfup":
        hair = build_halfup_hair(arm, head, hmat, clip_mat())
    else:
        hair = build_ponytail_hair(arm, head, hmat, ribbon_mat())

    # Remove leftover outfit meshes and the consumed skin (joined, but name may be gone).
    keep = [arm, shell, head, hands_obj, *hair]
    delete_unwanted(keep)

    arm.data.pose_position = "POSE"
    if arm.animation_data:
        for track in arm.animation_data.nla_tracks:
            track.mute = True
    indices = low_vertex_indices(shell)
    for action in list(bpy.data.actions):
        ground_action(arm, action, shell, indices)
    setup_nla(arm)

    # Rest pose for the file.
    arm.animation_data.action = None
    bpy.context.scene.frame_set(0)
    for track in arm.animation_data.nla_tracks:
        track.mute = True
    bpy.context.view_layer.update()

    stats = measure_world(shell, head, hair)
    stats["sculpt"] = {k: round(v, 4) if isinstance(v, float) else v for k, v in measures.items()}
    stats["look"] = key
    log(f"measures {key} {json.dumps(stats)}")

    # Unmute for export. Render pass isolates one action after reimport.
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
    size = os.path.getsize(spec["glb"])
    stats["bytes"] = size
    log(f"exported {spec['glb']} {size} bytes")
    return stats


# ---------------------------------------------------------------------------
# Renders from the exported GLB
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
    # Floor is render-only.
    bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, 0))
    floor = bpy.context.active_object
    floor.name = "RenderFloor"
    fmat = make_material("Floor", (0.42, 0.42, 0.44), 1.0, 0.0)
    assign_mat(floor, fmat)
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
        return obj

    area("Key", 280, (1.3, -2.2, 2.4))
    area("Fill", 140, (-1.8, -1.6, 1.7), 2.6)
    area("Rim", 90, (0.2, 2.2, 2.0), 1.6)
    return cam


def render_glb(key, glb_path):
    log(f"==== render {key} ====")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    scene = bpy.context.scene
    cam = studio(scene)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    actions = {a.name: a for a in bpy.data.actions}
    log(f"imported actions {list(actions)} meshes {[o.name for o in bpy.data.objects if o.type=='MESH']}")
    # Prefer the action names. Fall back to anything containing the word.
    def find_action(token):
        for name, action in actions.items():
            if name.lower().startswith(token):
                return action
        for name, action in actions.items():
            if token in name.lower():
                return action
        raise RuntimeError(f"no {token} action in {list(actions)}")

    idle, walk, sit = find_action("idle"), find_action("walk"), find_action("sit")

    def use_action(action, frame):
        # Mute NLA so only this action plays.
        if arm.animation_data is None:
            arm.animation_data_create()
        for track in arm.animation_data.nla_tracks:
            track.mute = True
        arm.animation_data.action = action
        scene.frame_set(int(frame))
        bpy.context.view_layer.update()

    # A neutral idle frame: arms down, close to the rest hang. Frame 0 is fine;
    # sample a few and pick the one with the hands lowest (hanging).
    best_idle, best_z = 0, 999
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
    log(f"idle frame {best_idle}")

    # Mid-walk: frame near the middle with the feet furthest apart.
    w0, w1 = int(walk.frame_range[0]), int(walk.frame_range[1])
    mid = (w0 + w1) // 2
    best_walk, best_sep = mid, -1
    for frame in range(max(w0, mid - 4), min(w1, mid + 5) + 1):
        use_action(walk, frame)
        deps = bpy.context.evaluated_depsgraph_get()
        aev = arm.evaluated_get(deps)
        lf = aev.pose.bones["mixamorig:LeftFoot"].head
        rf = aev.pose.bones["mixamorig:RightFoot"].head
        sep = (lf - rf).length
        if sep > best_sep:
            best_sep = sep
            best_walk = frame
    s0, s1 = int(sit.frame_range[0]), int(sit.frame_range[1])
    sit_frame = (s0 + s1) // 2
    log(f"walk frame {best_walk} sit frame {sit_frame}")

    target = Vector((0.0, 0.0, 0.84))
    dist = 5.15

    def shoot(filename, action, frame, cam_offset):
        use_action(action, frame)
        cam.location = target + cam_offset.normalized() * dist
        look_at(cam, target)
        path = os.path.join(PREVIEW, filename)
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        log(f"wrote {path}")

    prefix = f"holly-{key}-body"
    shoot(f"{prefix}-front.png", idle, best_idle, Vector((0.0, -1.0, 0.02)))
    shoot(f"{prefix}-three-quarter.png", idle, best_idle, Vector((0.72, -1.0, 0.04)))
    shoot(f"{prefix}-back.png", idle, best_idle, Vector((0.0, 1.0, 0.02)))
    shoot(f"{prefix}-walk.png", walk, best_walk, Vector((0.15, -1.0, 0.02)))
    # Seated full body, turned enough that the lap and waist read the way the flower photo does.
    shoot(f"{prefix}-sit.png", sit, sit_frame, Vector((0.55, -1.0, 0.08)))

    # Side diagnostic, not part of the PR set. Used to judge bust projection.
    side_path = f"/tmp/holly-{key}-body-side.png"
    use_action(idle, best_idle)
    cam.location = target + Vector((1.0, -0.15, 0.02)).normalized() * dist
    look_at(cam, target)
    scene.render.filepath = side_path
    bpy.ops.render.render(write_still=True)
    log(f"wrote {side_path}")
    return {"idle_frame": best_idle, "walk_frame": best_walk, "sit_frame": sit_frame}


def main():
    os.makedirs(PREVIEW, exist_ok=True)
    # Never touch the source file.
    before = os.path.getmtime(HAILEY)
    all_stats = {}
    try:
        for key, spec in LOOKS.items():
            all_stats[key] = build_look(key, spec)
        render_meta = {}
        for key, spec in LOOKS.items():
            render_meta[key] = render_glb(key, spec["glb"])
            all_stats[key]["render"] = render_meta[key]
        with open(MEASURES_PATH, "w", encoding="utf-8") as f:
            json.dump(all_stats, f, indent=2)
        log(f"measures written {MEASURES_PATH}")
    except Exception:
        traceback.print_exc()
        raise
    finally:
        after = os.path.getmtime(HAILEY)
        if after != before:
            raise SystemExit("hailey.glb mtime changed; that file must not be edited")
    log("done")


if __name__ == "__main__":
    main()
