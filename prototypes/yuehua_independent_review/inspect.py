import bpy, json
from pathlib import Path
out=Path(bpy.path.abspath('//'))
data={'objects':[], 'images':[], 'version':bpy.app.version_string}
for o in bpy.data.objects:
    data['objects'].append({'name':o.name,'type':o.type,'visible':not o.hide_render,'parent':o.parent.name if o.parent else None,'materials':[m.name for m in o.data.materials] if o.type=='MESH' else []})
for i in bpy.data.images:
    data['images'].append({'name':i.name,'path':i.filepath,'packed':bool(i.packed_file),'size':list(i.size)})
print('YUEHUA_INSPECT='+json.dumps(data,ensure_ascii=True))
