"""Build the Session receipt-printer shell as a GLB.

Run:  blender --background --python build_printer.py -- <out.glb>
The paper roll and tape stay procedural in R3F; this is only the housing.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio_lib as lib  # noqa: E402

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "printer.glb"

W, H, D = 1.08, 0.46, 0.92
BASE_Y = -0.42
CENTER_Z = -0.08


def main():
    lib.clear_scene()
    shell = lib.material("Shell", (0.94, 0.93, 0.9), 0.04, 0.42)
    trim = lib.material("Trim", (0.3, 0.32, 0.36), 0.8, 0.4)

    body = lib.rounded_box(
        "Printer", (W, H, D), lib.place(0, BASE_Y + H / 2, CENTER_Z), bevel=0.07, segments=6, mat=shell,
    )

    # Paper trough: an open slot on top so the roll and tape read as exposed.
    trough = lib.rounded_box(
        "Trough", (0.8, 0.2, 0.5), lib.place(0, BASE_Y + H - 0.03, CENTER_Z + 0.12), bevel=0.03, segments=3, mat=trim,
    )
    lib.cut(body, trough)
    lib.smooth(body)

    # Dark liner under the trough so the slot has depth.
    lib.rounded_box(
        "Liner", (0.78, 0.02, 0.48), lib.place(0, BASE_Y + H - 0.125, CENTER_Z + 0.12), bevel=0.0, segments=1, mat=trim,
    )

    # Front lip that the tape drapes over.
    lib.rounded_box(
        "Lip", (W - 0.1, 0.05, 0.12), lib.place(0, BASE_Y + H - 0.02, CENTER_Z + D / 2 - 0.04), bevel=0.02, segments=3, mat=trim,
    )

    # Red eject button on the right side.
    lib.cylinder("Button", 0.06, 0.05, lib.place(W / 2 + 0.01, BASE_Y + 0.16, 0.3), lib.material("Red", (0.9, 0.15, 0.2), 0.1, 0.3), rotation=(0, math.pi / 2, 0))
    lib.cylinder("ButtonRing", 0.08, 0.02, lib.place(W / 2 + 0.005, BASE_Y + 0.16, 0.3), trim, rotation=(0, math.pi / 2, 0))

    lib.export(OUT)


main()
