"""Blender 4.5 -b --python-exit-code 1 --python scripts/export-lamp-coupes.py -- TRACK.blend V12.blend"""
from pathlib import Path
import json
import struct
import sys

import bpy

dest = Path(__file__).resolve().parent / "coupe-sources"


def export(blend, model):
    bpy.ops.wm.open_mainfile(filepath=str(Path(blend).resolve()))
    body = bpy.data.objects["Body"]
    # Join the fitted panels in memory so each material has one budget across
    # the car. Keep the wheel transforms and shared mesh instances intact.
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH" and obj.parent is None and obj.name != "Shadow":
            obj.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    # Remove duplicate triangles left by the V12 aperture cuts.
    before = len(body.data.polygons)
    body.data.validate(clean_customdata=False)
    print(model, "removed duplicate faces:", before - len(body.data.polygons))
    for child in body.children:
        if child.name.startswith("Wheel_"):
            child.select_set(True)
    # The builder uses vertex colours, with representative texels for trim.
    original = (dest / (model + ".glb")).read_bytes()
    asset = json.loads(original[20:20+struct.unpack_from("<I", original, 12)[0]])["asset"]
    output = dest / (model + "-lamps.glb")
    bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", use_selection=True,
                              export_texcoords=False, export_image_format="NONE", export_animations=False,
                              export_copyright=asset["copyright"] + " (modified)")
    # Preserve the donor's license and source links through both exports.
    data = output.read_bytes()
    end = 20 + struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:end])
    gltf["asset"]["extras"] = dict(asset["extras"], changes="Redesigned front and rear lights" +
        ("; removed plate, opened lower grille and lowered exhausts" if model == "track-day-coupe" else ""))
    chunk = json.dumps(gltf, separators=(",", ":")).encode()
    chunk += b" " * (-len(chunk) % 4)
    binary = data[end:]
    output.write_bytes(data[:8] + struct.pack("<II", 20+len(chunk)+len(binary), len(chunk)) + b"JSON" + chunk + binary)


track, grand = sys.argv[sys.argv.index("--")+1:]
export(track, "track-day-coupe")
export(grand, "v12-grand-coupe")
