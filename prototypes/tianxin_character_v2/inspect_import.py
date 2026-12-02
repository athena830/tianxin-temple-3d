import bpy, json
from pathlib import Path

root = Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(root / 'tianxin_character_prototype.glb'))
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    o.data.calc_loop_triangles()
result = {'meshes': len(meshes), 'triangles': sum(len(o.data.loop_triangles) for o in meshes), 'materials': len({m.name for o in meshes for m in o.data.materials if m}), 'armatures': len([o for o in bpy.context.scene.objects if o.type == 'ARMATURE']), 'images': [dict(name=i.name, size=list(i.size)) for i in bpy.data.images if i.source != 'GENERATED']}
print('REIMPORT_RESULT ' + json.dumps(result, ensure_ascii=True))
