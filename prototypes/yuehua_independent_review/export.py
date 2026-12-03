import bpy, json, os
from mathutils import Vector
out=r'D:\Tianxin-temple\prototypes\yuehua_independent_review'
os.makedirs(out, exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
chosen=[]
for o in list(bpy.context.scene.objects):
    if o.type in {'MESH','CURVE'} and not o.hide_render and not any(s in o.name.lower() for s in ['display only','ground plane','backdrop','floor','sweep']):
        o.select_set(True);chosen.append(o)
bpy.context.view_layer.objects.active=chosen[0]
bpy.ops.object.convert(target='MESH')
selected=list(bpy.context.selected_objects)
triangles=sum(len(o.data.polygons and [t for p in o.data.polygons for t in range(max(0,len(p.vertices)-2))] or []) for o in selected if o.type=='MESH')
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'yuehua_sample.glb'),export_format='GLB',use_selection=True,export_animations=False)
print('EXPORT_STATS '+json.dumps({'selected':len(selected),'triangles':triangles,'objects':[o.name for o in selected]},ensure_ascii=True))
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=os.path.join(out,'yuehua_sample.glb'))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
print('IMPORT_STATS '+json.dumps({'meshes':len(meshes),'materials':len({m.name for o in meshes for m in o.data.materials if m}),'armatures':len([o for o in bpy.context.scene.objects if o.type=='ARMATURE']),'triangles':sum(sum(max(0,len(p.vertices)-2) for p in o.data.polygons) for o in meshes),'images':[(i.name,list(i.size)) for i in bpy.data.images if i.name!='Render Result']},ensure_ascii=True))
