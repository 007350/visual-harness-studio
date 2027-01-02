"""Build the circular studio platform as a GLB.

Run:  blender --background --python build_platform.py -- <out.glb>
Coordinates are written in three.js axes (Y up); `place()` maps them to Blender.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "platform.glb"

RING = 4.06          # radius of the seven module wells
TOP = -0.30          # platform top surface (three.js y)
BOTTOM = -1.08
R_OUT = 5.9
WELL_R = 1.18        # module well radius
HUB_R = 1.42         # centre well radius
FLOOR = -0.56        # well floor
RIM_MINOR = 0.07


def place(x, y, z):
    """three.js (x, y, z) -> Blender (x, -z, y)."""
    return Vector((x, -z, y))


def ring_position(index):
    angle = -3 * math.pi / 4 + (index + 1) * math.pi * 2 / 7
    return math.cos(angle) * RING, math.sin(angle) * RING


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            block.remove(item)


def material(name, color, metallic, roughness, emission=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission[0], 1)
        bsdf.inputs["Emission Strength"].default_value = emission[1]
    return mat


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def apply_modifiers(obj):
    bpy.context.view_layer.objects.active = obj
    for modifier in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def smooth(obj, angle=math.radians(32)):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=angle)
    obj.select_set(False)


def build_platform(alu, dark, glow, polished):
    # Main disc with softened outer edges.
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=192, radius=R_OUT, depth=TOP - BOTTOM,
        location=place(0, (TOP + BOTTOM) / 2, 0),
    )
    disc = bpy.context.object
    disc.name = "Platform"
    bevel = disc.modifiers.new("OuterBevel", "BEVEL")
    bevel.width = 0.14
    bevel.segments = 5
    apply_modifiers(disc)

    # Cut the eight wells.
    cutters = []
    for index in range(7):
        x, z = ring_position(index)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=96, radius=WELL_R, depth=1.2, location=place(x, FLOOR + 0.6, z),
        )
        cutters.append(bpy.context.object)
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=128, radius=HUB_R, depth=1.2, location=place(0, FLOOR + 0.6, 0),
    )
    cutters.append(bpy.context.object)
    bpy.context.view_layer.objects.active = disc
    for cutter in cutters:
        boolean = disc.modifiers.new("Well", "BOOLEAN")
        boolean.operation = "DIFFERENCE"
        boolean.solver = "EXACT"
        boolean.object = cutter
        bpy.ops.object.modifier_apply(modifier=boolean.name)
        bpy.data.objects.remove(cutter, do_unlink=True)

    soft = disc.modifiers.new("EdgeSoften", "BEVEL")
    soft.width = 0.022
    soft.segments = 2
    soft.limit_method = "ANGLE"
    soft.angle_limit = math.radians(40)
    apply_modifiers(disc)
    assign(disc, alu)
    smooth(disc)

    wells = [(x, z, WELL_R) for x, z in (ring_position(i) for i in range(7))]
    wells.append((0, 0, HUB_R))

    # Raised rims around every well.
    for index, (x, z, radius) in enumerate(wells):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=radius + RIM_MINOR, minor_radius=RIM_MINOR,
            major_segments=112, minor_segments=18,
            location=place(x, TOP + 0.004, z),
        )
        rim = bpy.context.object
        rim.name = f"Rim_{index}"
        rim.scale = (1, 1, 0.62)
        bpy.ops.object.transform_apply(scale=True)
        assign(rim, polished)
        smooth(rim)

    # Dark seat inside each well so modules read as docked.
    for index, (x, z, radius) in enumerate(wells):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=96, radius=radius - 0.012, depth=0.02,
            location=place(x, FLOOR + 0.01, z),
        )
        seat = bpy.context.object
        seat.name = f"Seat_{index}"
        assign(seat, dark)

    # Light band around the side.
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=192, radius=R_OUT + 0.012, depth=0.17, location=place(0, -0.78, 0),
    )
    band = bpy.context.object
    band.name = "GlowBand"
    assign(band, glow)
    smooth(band)

    # Scribed rings on the top face, built as thin skin tubes.
    lines = bmesh.new()
    for radius in (HUB_R + 0.42, HUB_R + 0.78, R_OUT - 0.36, R_OUT - 0.18):
        bmesh.ops.create_circle(lines, cap_ends=False, segments=192, radius=radius)
    ring_obj = bpy.data.objects.new("Grooves", bpy.data.meshes.new("Grooves"))
    bpy.context.collection.objects.link(ring_obj)
    lines.to_mesh(ring_obj.data)
    lines.free()
    ring_obj.data.transform(Matrix.Translation(place(0, TOP + 0.002, 0)))
    bpy.context.view_layer.objects.active = ring_obj
    bpy.ops.object.modifier_add(type="SKIN")
    skin = ring_obj.modifiers[-1]
    skin.branch_smoothing = 1.0
    for vert in ring_obj.data.skin_vertices[0].data:
        vert.radius = (0.011, 0.011)
    apply_modifiers(ring_obj)
    assign(ring_obj, dark)
    smooth(ring_obj)

    # Edge ticks merged into one mesh.
    ticks = bmesh.new()
    for index in range(168):
        angle = index * math.tau / 168
        long = index % 7 == 0
        length = 0.17 if long else 0.085
        width = 0.03 if long else 0.014
        radius = R_OUT - 0.27
        matrix = (
            Matrix.Translation(place(math.cos(angle) * radius, TOP + 0.003, math.sin(angle) * radius))
            @ Matrix.Rotation(angle, 4, "Y")
            @ Matrix.Diagonal((length, 0.006, width, 1))
        )
        bmesh.ops.create_cube(ticks, size=1, matrix=matrix)
    tick_obj = bpy.data.objects.new("Ticks", bpy.data.meshes.new("Ticks"))
    bpy.context.collection.objects.link(tick_obj)
    ticks.to_mesh(tick_obj.data)
    ticks.free()
    assign(tick_obj, dark)


def main():
    clear_scene()
    alu = material("Aluminum", (0.86, 0.88, 0.9), 1.0, 0.3)
    dark = material("Dark", (0.12, 0.13, 0.15), 0.5, 0.6)
    glow = material("Glow", (0.3, 0.75, 1.0), 0.0, 0.2, emission=((0.35, 0.8, 1.0), 2.5))
    polished = material("Polished", (0.92, 0.94, 0.96), 1.0, 0.08)
    build_platform(alu, dark, glow, polished)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True)
    print("EXPORTED", OUT)


main()
