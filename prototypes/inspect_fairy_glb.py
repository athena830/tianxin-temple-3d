import bpy, math, json, os
from mathutils import Vector

source = r'C:\Users\Aaron\Downloads\天心仙姑\tianxin-fairy.glb'
out = r'D:\Tianxin-temple\prototypes\fairy_glb_review'
os.makedirs(out, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=source)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
points = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
lo = Vector(tuple(min(p[i] for p in points) for i in range(3)))
hi = Vector(tuple(max(p[i] for p in points) for i in range(3)))
center = (lo + hi) / 2
size = hi - lo
materials = {m.name for o in meshes for m in o.data.materials if m}
images = [{'name': i.name, 'size': list(i.size), 'packed': bool(i.packed_file)} for i in bpy.data.images if i.source != 'GENERATED']
stats = {'objects': len(meshes), 'triangles': sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes), 'materials': sorted(materials), 'images': images, 'armatures': len([o for o in bpy.context.scene.objects if o.type == 'ARMATURE']), 'dimensions': list(size), 'meshes': [{'name':o.name,'vertices':len(o.data.vertices),'polygons':len(o.data.polygons)} for o in meshes]}
with open(os.path.join(out,'stats.json'),'w',encoding='utf-8') as f: json.dump(stats,f,ensure_ascii=False,indent=2)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 16
scene.render.resolution_x = 700
scene.render.resolution_y = 850
scene.render.resolution_percentage = 100
scene.world.color = (0.25, 0.25, 0.25)
scene.view_settings.view_transform = 'AgX'
def area(loc, power, scale):
    bpy.ops.object.light_add(type='AREA', location=loc)
    obj = bpy.context.object
    obj.data.energy = power
    obj.data.shape = 'DISK'
    obj.data.size = scale
    obj.rotation_euler = (center - obj.location).to_track_quat('-Z','Y').to_euler()
dim = max(size)
area(center + Vector((dim*2,-dim*3,dim*3)), dim*dim*500, dim*3)
area(center + Vector((-dim*2,-dim,dim*2)), dim*dim*300, dim*3)
area(center + Vector((-dim*3,dim*2,dim*2)), dim*dim*350, dim*3)
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.type='ORTHO'
camera.data.ortho_scale=max(size.z*1.2,size.x*1.5,size.y*1.5)
scene.camera=camera
for name, v in [('front',(1,0,0.05)),('45',(1,-1,0.05)),('side',(0,-1,0.05)),('back',(-1,0,0.05))]:
    camera.location=center + Vector(v).normalized()*dim*4
    camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=os.path.join(out,name+'.png')
    bpy.ops.render.render(write_still=True)
print('FAIRY_STATS',json.dumps(stats,ensure_ascii=False))
