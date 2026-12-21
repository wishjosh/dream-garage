# Lighter copies of three Speed Ring props, made with Blender's Decimate (collapse) so that the pit wall,
# fence and tyre stacks no longer make up most of what the phone draws on the start straight.
# The original files stay as they were; the copies reuse their pictures.
# blender -b -P scripts/prepare-circuit-lowpoly.py -- <repo>
import bpy, sys, os, json, shutil, tempfile
repo = sys.argv[sys.argv.index('--') + 1]
base = os.path.join(repo, 'dist/studies/circuit-elevation/assets')
JOBS = [('concrete_road_barrier', 'barrier-study', .02), ('modular_chainlink_fence', 'modular_chainlink_fence', .25), ('old_tyre', 'old_tyre', .3)]
report = {}
for folder, name, ratio in JOBS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(base, folder, name + '.gltf'))
    before = after = 0
    for o in bpy.context.scene.objects:
        if o.type != 'MESH':
            continue
        before += sum(len(p.vertices) - 2 for p in o.data.polygons)
        # glTF splits corners at every texture seam; join them first so the collapse can work across seams
        # (each corner keeps its own texture position).
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.remove_doubles(threshold=.002); bpy.ops.object.mode_set(mode='OBJECT')
        m = o.modifiers.new('lighter', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=m.name)
        after += sum(len(p.vertices) - 2 for p in o.data.polygons)
    out = tempfile.mkdtemp()
    target = os.path.join(out, name + '-low.gltf')
    bpy.ops.export_scene.gltf(filepath=target, export_format='GLTF_SEPARATE', export_texture_dir='textures', export_yup=True)
    g = json.load(open(target))
    for image in g.get('images', []):
        image['uri'] = 'textures/' + os.path.basename(image['uri']).replace('.png', '.jpg')
        assert os.path.exists(os.path.join(base, folder, image['uri'])), image['uri']
    g['asset']['extras'] = {'derivative': 'Dream Garage Decimate %.2f of %s.gltf' % (ratio, name), 'source': 'Poly Haven CC0'}
    json.dump(g, open(os.path.join(base, folder, name + '-low.gltf'), 'w'))
    shutil.copy(os.path.join(out, name + '-low.bin'), os.path.join(base, folder, name + '-low.bin'))
    report[folder] = {'before': before, 'after': after, 'ratio': ratio}
print('REPORT', json.dumps(report))
