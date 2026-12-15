"""Bind the courier's segmented suit and bake reusable skeletal clips."""

import bpy, math, json, struct
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(root / "blender/agent.blend"))
if any(x.type == "ARMATURE" for x in bpy.context.scene.objects):
    raise RuntimeError("Use build.py to regenerate unbound meshes first")
parts = list(bpy.context.scene.objects)
bpy.ops.object.select_all(action="DESELECT")
for m in parts:
    m.select_set(True)
    group = m.vertex_groups.new(name=m["part"])
    group.add(list(range(len(m.data.vertices))), 1, "REPLACE")
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
skin = bpy.context.object
skin.name = "Agent"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.armature_add(enter_editmode=True)
rig = bpy.context.object
rig.name = "Courier"
bones = rig.data.edit_bones
bones[0].name = "Root"
bones[0].tail = (0, 0, 0.22)
joints = [("body", 0, 0, 0.85, "Root"), ("head", 0, 0, 1.34, "body")]
for side in (-1, 1):
    joints.extend(
        [
            ("foot" + str(side), side * 0.106, 0, 0.805, "Root"),
            (
                "shin" + str(side),
                side * 0.151,
                -(0.055 * side + 0.035),
                0.465,
                "foot" + str(side),
            ),
        ]
    )
for name, x, y, z, parent in joints:
    b = bones.new(name)
    b.head = (x, y, z)
    b.tail = (x, y, z + 0.18)
    b.parent = bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
skin.parent = rig
skin.modifiers.new("Skin", "ARMATURE").object = rig
rig.animation_data_create()
sc = bpy.context.scene
sc.render.fps = 30
for name, length in [
    ("Idle", 60),
    ("Walk", 26),
    ("Run", 16),
    ("Jump", 24),
    ("Shoot", 7),
    ("Reload", 42),
    ("Death", 30),
]:
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    rig.animation_data.action = a
    for i in range(9):
        f = 1 + round(length * i / 8)
        t = (f - 1) / length
        w = math.sin(2 * math.pi * t)
        pulse = math.sin(math.pi * t)
        for b in rig.pose.bones:
            b.rotation_mode = "XYZ"
            b.location = (0, 0, 0)
            b.rotation_euler = (0, 0, 0)
            side = -1 if "-" in b.name else 1
            if name == "Idle" and b.name == "body":
                b.location.y = 0.015 * w
            if name in ("Walk", "Run"):
                pace = 0.68 if name == "Run" else 0.42
                if b.name.startswith("foot"):
                    b.rotation_euler.x = side * w * pace + 0.12
                if b.name.startswith("shin"):
                    b.rotation_euler.x = -0.22 - pace * max(
                        0, side * math.cos(2 * math.pi * t)
                    )
                if b.name == "body":
                    b.location.y = abs(w) * 0.025
                    b.rotation_euler.y = w * 0.08
            if name == "Jump" and b.name.startswith("foot"):
                b.rotation_euler.x = (0.4 + side * 0.42) * pulse
            if name == "Jump" and b.name.startswith("shin"):
                b.rotation_euler.x = -pulse * 0.85
            if name == "Shoot" and b.name == "body":
                b.rotation_euler.x = pulse * 0.087
            if name == "Reload" and b.name == "body":
                b.rotation_euler.x = -pulse * 0.26
                b.rotation_euler.y = pulse * 0.36
            if name == "Death" and b.name == "Root":
                b.rotation_euler.z = t * t * 1.5
                b.location.y = t * 0.24
            b.keyframe_insert(data_path="rotation_euler", frame=f)
            b.keyframe_insert(data_path="location", frame=f)
    rig.animation_data.action = None
sc.frame_set(1)
sc.frame_end = 61
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "blender/agent.blend"), compress=True)
path = root / "public/assets/agent.glb"
bpy.ops.export_scene.gltf(
    filepath=str(path),
    export_format="GLB",
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_skins=True,
)
data = path.read_bytes()
n = struct.unpack_from("<I", data, 12)[0]
g = json.loads(data[20 : 20 + n])
print("SKINS", len(g["skins"]), "CLIPS", [a["name"] for a in g["animations"]])
assert len(g["animations"]) == 7
