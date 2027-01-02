"""Build the Host CRT shell as a GLB.

Run:  blender --background --python build_host.py -- <out.glb>
Coordinates are written in three.js axes (Y up); `place()` maps them to Blender.
The shell is a chunky rounded box with a recessed screen opening at the front.
"""
import math
import sys

import bpy
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "host.glb"

W, H, D = 1.52, 1.02, 0.85       # shell width / height / depth
BASE_Y = -0.39                   # sits on the module base plate
CENTER_Z = -0.22                 # shell centre (three.js z); front face at +0.205


def place(x, y, z):
    return Vector((x, -z, y))


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            block.remove(item)


def material(name, color, metallic, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    for modifier in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def smooth(obj, angle=math.radians(34)):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=angle)
    obj.select_set(False)


def rounded_box(name, size, location, bevel, segments, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = (size[0], size[2], size[1])   # three (x,y,z) -> Blender (x, z, y)
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        apply_modifiers(obj)
    assign(obj, mat)
    smooth(obj)
    return obj


def main():
    clear_scene()
    shell = material("Shell", (0.93, 0.9, 0.84), 0.05, 0.42)
    trim = material("Trim", (0.3, 0.32, 0.36), 0.8, 0.4)

    body = rounded_box(
        "CRT", (W, H, D),
        place(0, BASE_Y + H / 2, CENTER_Z), bevel=0.1, segments=7, mat=shell,
    )

    # Screen recess cut into the front face.
    front = CENTER_Z + D / 2
    bpy.ops.mesh.primitive_cube_add(size=1, location=place(0, BASE_Y + H * 0.56, front + 0.03))
    cutter = bpy.context.object
    cutter.scale = (1.16, 0.3, 0.72)
    bpy.ops.object.transform_apply(scale=True)
    mod = cutter.modifiers.new("Bevel", "BEVEL")
    mod.width = 0.05
    mod.segments = 4
    apply_modifiers(cutter)
    boolean = body.modifiers.new("Screen", "BOOLEAN")
    boolean.operation = "DIFFERENCE"
    boolean.solver = "EXACT"
    boolean.object = cutter
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_apply(modifier=boolean.name)
    bpy.data.objects.remove(cutter, do_unlink=True)
    smooth(body)

    # Dark trim frame sitting inside the recess so the screen reads as inset.
    rounded_box(
        "Bezel", (1.2, 0.76, 0.06),
        place(0, BASE_Y + H * 0.56, front - 0.09), bevel=0.03, segments=3, mat=trim,
    )

    # Keyboard deck in front of the shell.
    rounded_box(
        "Deck", (1.52, 0.085, 0.42),
        place(0, BASE_Y + 0.042, front + 0.21), bevel=0.03, segments=3, mat=shell,
    )

    # Vent slots on the right side.
    for index in range(6):
        rounded_box(
            f"Vent_{index}", (0.03, 0.035, 0.5),
            place(W / 2 - 0.005, BASE_Y + 0.18 + index * 0.1, CENTER_Z - 0.05),
            bevel=0.0, segments=1, mat=trim,
        )

    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True)
    print("EXPORTED", OUT)


main()
