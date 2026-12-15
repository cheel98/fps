"""Re-import delivered GLBs, report geometry, and render review images."""

import bpy
import json
import math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / ".test-artifacts"
out.mkdir(exist_ok=True)
reports = []
for asset in ("agent", "ak47", "m416", "awm"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / "public/assets" / (asset + ".glb")))
    helpers = {
        b.custom_shape
        for o in bpy.context.scene.objects
        if o.type == "ARMATURE"
        for b in o.pose.bones
        if b.custom_shape
    }
    for helper in helpers:
        helper.hide_render = True
    # glTF importer creates a hidden Icosphere as a bone display helper.
    meshes = [
        o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render
    ]
    points = [o.matrix_world @ Vector(p) for o in meshes for p in o.bound_box]
    lo = Vector([min(p[i] for p in points) for i in range(3)])
    hi = Vector([max(p[i] for p in points) for i in range(3)])
    report = dict(
        asset=asset,
        meshes=len(meshes),
        dimensions=list(hi - lo),
        triangles=sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons),
        vertices=sum(len(o.data.vertices) for o in meshes),
    )
    assert all(math.isfinite(c) for o in meshes for v in o.data.vertices for c in v.co)
    if asset == "agent":
        rig = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
        report["bones"] = len(rig.data.bones)
        report["unweighted"] = sum(
            not v.groups for o in meshes for v in o.data.vertices
        )
        report["clips"] = sorted(a.name for a in bpy.data.actions)
        print(
            "WEIGHT_AUDIT",
            report,
            [
                (
                    o.name,
                    len(o.data.vertices),
                    sum(not v.groups for v in o.data.vertices),
                )
                for o in meshes
            ],
            flush=True,
        )
        assert report["unweighted"] == 0
        assert len(report["clips"]) == 7
    reports.append(report)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x = 900
    sc.render.resolution_y = 1000 if asset == "agent" else 360
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.world = bpy.data.worlds.new("Studio")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (
        0.36,
        0.43,
        0.56,
        1,
    )
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    sc.view_settings.view_transform = "AgX"
    center = (lo + hi) / 2
    for name, pos, power, size, color in [
        ("Key", (2, -3, 4), 650, 4, (1, 0.89, 0.74)),
        ("Fill", (-3, -1, 2), 450, 3, (0.56, 0.78, 1)),
        ("Rim", (1, 3, 3), 850, 3, (0.7, 0.88, 1)),
    ]:
        data = bpy.data.lights.new(name, "AREA")
        data.energy = power
        data.shape = "DISK"
        data.size = size
        data.color = color
        light = bpy.data.objects.new(name, data)
        sc.collection.objects.link(light)
        light.location = center + Vector(pos)
        light.rotation_euler = (
            (center - light.location).to_track_quat("-Z", "Y").to_euler()
        )
    data = bpy.data.cameras.new("Review")
    cam = bpy.data.objects.new("Review", data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    data.type = "ORTHO"
    cam.location = center + Vector(
        (2.3, -5, 1.6) if asset == "agent" else (4, -0.55, 1.1)
    )
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    inv = cam.matrix_world.inverted()
    projected = [inv @ p for p in points]
    width = max(p.x for p in projected) - min(p.x for p in projected)
    height = max(p.y for p in projected) - min(p.y for p in projected)
    aspect = sc.render.resolution_x / sc.render.resolution_y
    # Blender's ortho scale is the camera's horizontal span for landscape.
    data.ortho_scale = (
        max(width, height * aspect) * 1.22
        if aspect > 1
        else max(height, width / aspect) * 1.22
    )
    sc.render.filepath = str(out / (asset + ".png"))
    bpy.ops.render.render(write_still=True)
    if asset == "agent":
        cam.location = center + Vector((-2.3, 5, 1.6))
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(out / "agent-back.png")
        bpy.ops.render.render(write_still=True)
out.joinpath("models-qa.json").write_text(json.dumps(reports, indent=2))
print(json.dumps(reports))
