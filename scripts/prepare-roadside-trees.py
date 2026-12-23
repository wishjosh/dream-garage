# 길가 나무 그림을 만든다. Poly Haven의 CC0 나무 모형을 Blender로 찍어 투명한 배경의 그림으로 남긴다.
#   blender -b --factory-startup -P scripts/prepare-roadside-trees.py -- <모형 폴더> <찍은 그림 폴더>
# 찍은 그림은 scripts/prepare-roadside-atlas.py가 서킷별로 한 장씩 모은다.
import bpy,sys,os,math
from mathutils import Vector,Matrix
root,out,*only=sys.argv[sys.argv.index('--')+1:]
os.makedirs(out,exist_ok=True)
# 이름: (모형, 쓸 물체 이름 조각, [(돌림 각도, 옆, 앞뒤, 배율)...])
one=[(0,0,0,1)]
SHOTS={
 'fir-a':('fir_sapling_medium','_a_',[(0,0,0,1),(100,0,0,.98)]),
 'fir-b':('fir_sapling_medium','_b_',[(0,0,0,1),(110,0,0,.98)]),
 'fir-c':('fir_sapling_medium','_c_',[(0,0,0,1),(80,0,0,.97)]),
 'lime-a':('tree_small_02','',[(0,0,0,1),(75,.02,.06,.97),(150,-.03,.05,.94),(230,.03,.08,1.02),(300,-.02,.1,.9)]),
 'lime-b':('tree_small_02','',[(40,0,0,1),(130,.03,.06,.92),(200,-.03,.06,1.0),(280,.0,.1,.96),(340,.02,.08,.88)]),
 'umbrella-a':('island_tree_02','',one),
 'umbrella-b':('island_tree_02','',[(80,0,0,1)]),
 'bush-a':('searsia_lucida','_a_',[(0,0,0,1),(70,.5,.3,.9),(150,-.6,.3,.85),(220,.1,.6,1)]),
 'bush-b':('searsia_lucida','_b_',[(0,0,0,1),(100,.6,.3,1),(200,-.6,.4,.9)]),
 'aloe-a':('quiver_tree_01','',one),
 'aloe-b':('quiver_tree_02','',one),
}
for name,(model,part,copies) in SHOTS.items():
 if only and name not in only:continue
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene
 bpy.ops.import_scene.gltf(filepath=f'{root}/{model}/{model}.gltf')
 every=[o for o in sc.objects if o.type=='MESH'];use=[o for o in every if part in o.name]
 for o in every:
  if o not in use:o.hide_render=True
 box=[o.matrix_world@Vector(c) for o in use for c in o.bound_box]
 mid=Vector(((min(p.x for p in box)+max(p.x for p in box))/2,(min(p.y for p in box)+max(p.y for p in box))/2,min(p.z for p in box)))
 if name.startswith('lime'):
  # 여러 그루를 겹쳐 수관을 빽빽하게 하되, 줄기 밑동은 한곳에 모은다.
  foot=[o.matrix_world@v.co for o in use for v in o.data.vertices if (o.matrix_world@v.co).z<mid.z+.25]
  mid=Vector((sum(p.x for p in foot)/len(foot),sum(p.y for p in foot)/len(foot),mid.z))
 shown=[]
 for o in use:
  base=o.matrix_world.copy()
  for turn,x,y,scale in copies:
   c=o.copy();sc.collection.objects.link(c);c.parent=None
   c.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(turn),4,'Z')@Matrix.Scale(scale,4)@Matrix.Translation(-mid)@base;shown.append(c)
  o.hide_render=True
 bpy.context.view_layer.update()
 box=[o.matrix_world@Vector(c) for o in shown for c in o.bound_box]
 x0,x1=min(p.x for p in box),max(p.x for p in box);h=max(p.z for p in box)
 w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.70,.80,1,1);b.inputs[1].default_value=.75
 # 해는 앞쪽 왼편 위에 두어 윤곽이 살고 속은 어둡게 남는다.
 s=bpy.data.lights.new('s','SUN');s.energy=4.2;s.angle=.06;s.color=(1,.93,.8);so=bpy.data.objects.new('s',s);so.rotation_euler=(math.radians(52),0,math.radians(-48));sc.collection.objects.link(so)
 size=max(x1-x0,h)*1.03
 cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=size;cam.clip_end=400;co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co
 co.location=((x0+x1)/2,-60,size/2);co.rotation_euler=(math.pi/2,0,0)
 sc.render.engine='CYCLES';sc.cycles.samples=48;sc.cycles.use_denoising=True;sc.render.film_transparent=True;sc.cycles.transparent_max_bounces=32
 sc.render.resolution_x=sc.render.resolution_y=768;sc.view_settings.view_transform='Standard';sc.render.image_settings.color_mode='RGBA'
 sc.render.filepath=f'{out}/{name}.png';bpy.ops.render.render(write_still=True);print('DONE',name,round(size,2),flush=True)
