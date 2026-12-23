# 길가 바위 모형을 만든다. Poly Haven의 CC0 바위를 Blender로 가볍게 줄여 GLB 한 개로 모은다.
#   blender -b --factory-startup -P scripts/prepare-roadside-rocks.py -- <모형 폴더> <결과 폴더> [묶음 이름]
# 색 그림에는 틈의 그늘(AO)을 곱해 두어, 게임에서는 값싼 재질만으로도 굴곡이 보인다.
import bpy,sys,os,math
import numpy as np
root,out,*only=sys.argv[sys.argv.index('--')+1:]
os.makedirs(out,exist_ok=True)
# 묶음: [(모형, 물체 이름 조각, 새 이름, 삼각형 수, 그림 크기, 앞면을 돌릴 각도, 앞면 폭 m)]
SETS={
 'rocks-canyon':[('namaqualand_cliff_01','','blocks',1500,1024,0,14),('namaqualand_cliff_02','','ledge',2200,1024,0,30),('namaqualand_boulder_03','','boulder',420,512,0,4),('namaqualand_boulder_02','','rubble',520,512,0,6)],
 'rocks-alpine':[('mountainside','','slab',1800,1024,0,17),('rock_face_01','','ledge',1100,1024,0,12),('rock_moss_set_01','rock04','stone-a',260,512,0,3),('rock_moss_set_01','rock01','stone-b',260,512,0,3)],
 'rocks-coast':[('rock_face_02','','slab',1300,1024,0,13),('namaqualand_cliff_01','','blocks',1300,1024,0,15),('namaqualand_boulder_03','','boulder',360,512,0,4)],
}
def pixels(path,size):
 im=bpy.data.images.load(path);im.colorspace_settings.name='Non-Color';im.scale(size,size)
 a=np.empty(size*size*4,np.float32);im.pixels.foreach_get(a);return a.reshape(size,size,4)
def build(name,parts):
 bpy.ops.wm.read_factory_settings(use_empty=True);keep=[]
 for model,part,label,tris,size,turn,width in parts:
  before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{root}/{model}/{model}.gltf')
  new=[o for o in bpy.data.objects if o not in before];o=next(x for x in new if x.type=='MESH' and part in x.name)
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
  bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
  for x in new:
   if x!=o:bpy.data.objects.remove(x)
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0005);bpy.ops.mesh.quads_convert_to_tris();bpy.ops.object.mode_set(mode='OBJECT')
  m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,tris/len(o.data.polygons));bpy.ops.object.modifier_apply(modifier=m.name)
  if turn:o.rotation_euler=(0,0,math.radians(turn));bpy.ops.object.transform_apply(rotation=True)
  co=np.array([v.co[:] for v in o.data.vertices]);lo,hi=co.min(0),co.max(0);k=width/(hi[0]-lo[0])
  # 원점은 앞면 아래 가운데. 게임에서 +z가 길을 본다.
  for v in o.data.vertices:v.co=((v.co.x-(lo[0]+hi[0])/2)*k,(v.co.y-lo[1])*k,(v.co.z-lo[2])*k)
  for p in o.data.polygons:p.use_smooth=True
  while o.data.color_attributes:o.data.color_attributes.remove(o.data.color_attributes[0])
  T=f'{root}/{model}/textures/';files=os.listdir(T);stem=o.data.materials[0].name if False else ''
  diff=[f for f in files if '_diff_' in f];arm=[f for f in files if '_arm_' in f or '_ao_' in f]
  a=pixels(T+diff[0],size)
  if arm:
   ao=pixels(T+arm[0],size)[...,0:1];a[...,:3]*=.22+.78*ao**1.4
  a[...,3]=1
  im=bpy.data.images.new(label,size,size);im.pixels.foreach_set(a.ravel());im.filepath_raw=f'{out}/_{name}-{label}.png';im.file_format='PNG';im.save()
  mat=bpy.data.materials.new(label);mat.use_nodes=True;n=mat.node_tree;t=n.nodes.new('ShaderNodeTexImage');t.image=im;n.links.new(t.outputs[0],n.nodes['Principled BSDF'].inputs['Base Color']);n.nodes['Principled BSDF'].inputs['Roughness'].default_value=1
  o.data.materials.clear();o.data.materials.append(mat);o.name=o.data.name=label;keep.append(o)
  print('PART',name,label,len(o.data.polygons),[round(float(x),1) for x in (hi-lo)*k],flush=True)
  # 멀리서 쓸 간단한 모형. 같은 그림을 쓰고 삼각형만 5분의 1로 줄인다.
  f=o.copy();f.data=o.data.copy();bpy.context.collection.objects.link(f);f.name=f.data.name=label+'-far';bpy.context.view_layer.objects.active=f
  m=f.modifiers.new('d','DECIMATE');m.ratio=.2;bpy.ops.object.modifier_apply(modifier=m.name);keep.append(f);print('FAR',label,len(f.data.polygons),flush=True)
 bpy.ops.object.select_all(action='DESELECT')
 for o in keep:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb',export_format='GLB',use_selection=True,export_image_format='WEBP',export_image_quality=78,export_yup=True,export_tangents=False)
 for f in os.listdir(out):
  if f.startswith(f'_{name}-'):os.remove(f'{out}/{f}')
for name,parts in SETS.items():
 if not only or name in only:build(name,parts)
