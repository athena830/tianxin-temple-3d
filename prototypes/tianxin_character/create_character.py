import bpy, math
from mathutils import Vector
from pathlib import Path

out = Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def mat(name, color, rough=0.65):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    return m

skin=mat('暖膚色',(0.84,0.52,0.38)); hair=mat('黑髮',(0.025,0.018,0.018)); ivory=mat('旗袍象牙白',(0.88,0.82,0.72)); purple=mat('紫色滾邊',(0.20,0.09,0.19)); eye=mat('深棕眼',(0.035,0.017,0.012),0.2); white=mat('眼白',(0.96,0.91,0.84)); shoe=mat('米白鞋',(0.86,0.79,0.69)); pink=mat('唇色',(0.55,0.23,0.21))
flower=mat('淡紫花紋',(0.43,0.32,0.43)); branch=mat('花枝',(0.34,0.29,0.32))
def sphere(name, loc, scale, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(material)
    bpy.ops.object.shade_smooth(); return o
def curve(name, points, radius, material):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.resolution_u=16; c.bevel_depth=radius; c.bevel_resolution=3
    s=c.splines.new('BEZIER'); s.bezier_points.add(len(points)-1)
    for b,p in zip(s.bezier_points,points): b.co=p; b.handle_left_type='AUTO'; b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); o.data.materials.append(material); return o

# Face looks toward -Y; units in metres.
sphere('後髮',(0,0.13,1.52),(0.52,0.35,0.62),hair)
sphere('臉',(0,-0.09,1.58),(0.43,0.34,0.47),skin)
sphere('頭頂髮',(0,0.025,1.91),(0.46,0.34,0.21),hair)
for sign in (-1,1):
    lock=sphere('分線瀏海',(sign*0.19,-0.26,1.88),(0.27,0.11,0.105),hair)
    lock.rotation_euler[1]=sign*0.32
for sign in (-1,1):
    sphere('髮側', (sign*0.405,-0.005,1.50),(0.105,0.27,0.42),hair)
    sphere('耳朵',(sign*0.425,-0.06,1.53),(0.085,0.075,0.12),skin)
    sphere('眼白',(sign*0.19,-0.391,1.62),(0.128,0.038,0.148),white)
    sphere('瞳孔',(sign*0.19,-0.424,1.62),(0.089,0.026,0.116),eye)
    sphere('眼睛亮點',(sign*0.168,-0.448,1.67),(0.023,0.012,0.026),white)
    curve('眉毛',[(sign*0.11,-0.386,1.82),(sign*0.19,-0.397,1.85),(sign*0.27,-0.36,1.82)],0.014,hair)
    sphere('手臂',(sign*0.32,0,0.78),(0.078,0.085,0.25),skin)
    sphere('手',(sign*0.34,-0.015,0.57),(0.077,0.07,0.09),skin)
    sphere('腿',(sign*0.12,0,0.33),(0.09,0.09,0.23),skin)
    sphere('鞋',(sign*0.12,-0.04,0.105),(0.105,0.16,0.07),shoe)
sphere('鼻子',(0,-0.427,1.51),(0.055,0.034,0.04),skin)
curve('微笑',[(-0.085,-0.405,1.43),(0,-0.433,1.415),(0.085,-0.405,1.43)],0.009,pink)
bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.32, radius2=0.23, depth=0.55, location=(0,0,0.83))
o=bpy.context.object; o.name='旗袍'; o.data.materials.append(ivory); bpy.ops.object.shade_smooth()
curve('衣襟滾邊',[(-0.17,-0.185,1.08),(0.02,-0.245,1.00),(0.18,-0.245,0.91)],0.012,purple)
for z,rad in [(0.56,0.32),(1.105,0.23)]:
    bpy.ops.mesh.primitive_torus_add(major_radius=rad, minor_radius=0.012, location=(0,0,z)); bpy.context.object.data.materials.append(purple)
for sign in (-1,1): sphere('短袖',(sign*0.245,0,1.005),(0.11,0.12,0.11),ivory)

# Simplified hand-painted floral motif on the front of the dress.
curve('花枝', [(-0.19,-0.266,0.62),(-0.10,-0.265,0.73),(0.01,-0.257,0.84),(0.12,-0.243,0.98)],0.004,branch)
for x,y,z in [(-0.13,-0.267,0.70),(-0.07,-0.269,0.77),(0.03,-0.260,0.85),(0.10,-0.246,0.94),(-0.17,-0.267,0.63)]:
    for j in range(5):
        a=j*math.tau/5
        sphere('花瓣',(x+math.cos(a)*0.014,y-0.006,z+math.sin(a)*0.014),(0.011,0.004,0.016),flower)
    sphere('花心',(x,y-0.011,z),(0.006,0.004,0.006),ivory)

world=bpy.context.scene.world; world.color=(0.8,0.8,0.8)
bpy.ops.object.light_add(type='AREA', location=(1,-4,4)); bpy.context.object.data.energy=500; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=4
bpy.ops.object.camera_add(location=(0,-5,1.35)); camera=bpy.context.object; camera.rotation_euler=(Vector((0,0,1.1))-camera.location).to_track_quat('-Z','Y').to_euler(); camera.data.type='ORTHO'; camera.data.ortho_scale=2.5
scene=bpy.context.scene; scene.camera=camera; scene.render.engine='CYCLES'; scene.cycles.samples=24; scene.render.resolution_x=600; scene.render.resolution_y=750; scene.render.resolution_percentage=100
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tianxin_character_prototype.blend'))
scene.render.filepath=str(out/'tianxin_character_front.png'); bpy.ops.render.render(write_still=True)
camera.location=(4,-4,1.5); camera.rotation_euler=(Vector((0,0,1.1))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(out/'tianxin_character_45.png'); bpy.ops.render.render(write_still=True)
camera.location=(5,0,1.35); camera.rotation_euler=(Vector((0,0,1.1))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(out/'tianxin_character_side.png'); bpy.ops.render.render(write_still=True)
camera.location=(0,5,1.35); camera.rotation_euler=(Vector((0,0,1.1))-camera.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(out/'tianxin_character_back.png'); bpy.ops.render.render(write_still=True)
bpy.ops.object.select_all(action='DESELECT')
for obj in scene.objects:
    if obj.type in {'MESH','CURVE'}: obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'tianxin_character_prototype.glb'),export_format='GLB',use_selection=True)
