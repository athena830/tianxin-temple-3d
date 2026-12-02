import bpy
import math
from mathutils import Vector, Euler

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def make_mat(name, base_color, roughness=0.75, metallic=0.0, emission_color=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_color and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat

def set_smooth(obj):
    if obj.type == 'MESH':
        for poly in obj.data.polygons:
            poly.use_smooth = True

def add_uv_sphere(name, radius, location, scale=(1, 1, 1), rotation=(0, 0, 0), segments=24, rings=16, mat=None, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rotation
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_cone(name, radius1, radius2, depth, location, scale=(1, 1, 1), rotation=(0, 0, 0), vertices=24, mat=None, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rotation
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_cylinder(name, radius, depth, location, scale=(1, 1, 1), rotation=(0, 0, 0), vertices=20, mat=None, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rotation
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_torus(name, major_radius, minor_radius, location, rotation=(0, 0, 0), scale=(1, 1, 1), mat=None, parent=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=28,
        minor_segments=12,
        major_radius=major_radius,
        minor_radius=minor_radius,
        location=location,
        rotation=rotation,
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_star_prism(name, outer_r, inner_r, depth, location, rotation=(0, 0, 0), mat=None, parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    verts = []
    faces = []
    points = 5
    half_d = depth / 2.0
    # Front and back center vertices
    verts.append((0.0, 0.0, half_d))   # idx 0
    verts.append((0.0, 0.0, -half_d))  # idx 1
    ring_count = points * 2
    for i in range(ring_count):
        angle = (i * math.pi / points) + math.pi / 2.0
        r = outer_r if i % 2 == 0 else inner_r
        x = math.cos(angle) * r
        y = math.sin(angle) * r
        verts.append((x, y, half_d * 0.45))   # front ring: 2 + 2*i
        verts.append((x, y, -half_d * 0.45))  # back ring:  3 + 2*i
    for i in range(ring_count):
        nxt = (i + 1) % ring_count
        f0 = 2 + 2 * i
        b0 = 3 + 2 * i
        f1 = 2 + 2 * nxt
        b1 = 3 + 2 * nxt
        faces.append((0, f0, f1))
        faces.append((1, b1, b0))
        faces.append((f0, b0, b1, f1))
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj.location = location
    obj.rotation_euler = rotation
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def build_mascot():
    clear_scene()

    # Materials (glTF 2.0 compatible PBR, matte-clay aesthetic with gentle starlight glow)
    mat_cloak = make_mat("Mat_Cloak_Indigo", (0.11, 0.13, 0.34), roughness=0.78, metallic=0.04)
    mat_cloak_inner = make_mat("Mat_Cloak_Inner", (0.20, 0.22, 0.48), roughness=0.82, metallic=0.02)
    mat_gold = make_mat("Mat_Gold_Trim", (0.95, 0.78, 0.36), roughness=0.35, metallic=0.55, emission_color=(0.95, 0.78, 0.36), emission_strength=0.18)
    mat_robe = make_mat("Mat_Inner_Robe", (0.96, 0.94, 0.89), roughness=0.86, metallic=0.0)
    mat_sash = make_mat("Mat_Sash_Teal", (0.38, 0.66, 0.68), roughness=0.76, metallic=0.0)
    mat_skin = make_mat("Mat_Skin_Cream", (0.98, 0.86, 0.76), roughness=0.82, metallic=0.0)
    mat_hair = make_mat("Mat_Hair_Night", (0.15, 0.19, 0.38), roughness=0.72, metallic=0.0)
    mat_eye = make_mat("Mat_Eye_Dark", (0.06, 0.05, 0.09), roughness=0.22, metallic=0.0)
    mat_sparkle = make_mat("Mat_Eye_Sparkle", (1.0, 1.0, 1.0), roughness=0.1, emission_color=(1.0, 1.0, 1.0), emission_strength=0.9)
    mat_blush = make_mat("Mat_Blush_Peach", (0.96, 0.56, 0.54), roughness=0.85)
    mat_boot = make_mat("Mat_Boots_Dark", (0.17, 0.13, 0.24), roughness=0.78)
    mat_star = make_mat("Mat_Star_Glow", (1.0, 0.90, 0.56), roughness=0.3, metallic=0.2, emission_color=(1.0, 0.86, 0.42), emission_strength=1.45)
    mat_aura = make_mat("Mat_Aura_Cyan", (0.58, 0.90, 1.0), roughness=0.25, emission_color=(0.45, 0.85, 1.0), emission_strength=1.3)
    mat_incense = make_mat("Mat_Incense_Stick", (0.76, 0.56, 0.30), roughness=0.8)
    mat_ember = make_mat("Mat_Incense_Ember", (1.0, 0.45, 0.15), roughness=0.3, emission_color=(1.0, 0.42, 0.12), emission_strength=2.2)

    # Root Container (front faces -Y in Blender so it faces +Z in glTF Y-up)
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
    mascot_root = bpy.context.active_object
    mascot_root.name = "StarlightMascotRoot"

    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0))
    body_root = bpy.context.active_object
    body_root.name = "BodyRoot"
    body_root.parent = mascot_root

    # 1. Rounded Boots (feet aligned cleanly to z = 0.0)
    for side, name in [(-1, "Boot_L"), (1, "Boot_R")]:
        add_uv_sphere(
            name=name,
            radius=0.095,
            location=(side * 0.105, -0.02, 0.062),
            scale=(0.95, 1.32, 0.65),
            mat=mat_boot,
            parent=body_root,
        )

    # 2. Inner Robe & Waist Sash (chibi bell silhouette)
    add_cone(
        name="InnerRobe",
        radius1=0.29,
        radius2=0.17,
        depth=0.58,
        location=(0, 0, 0.40),
        vertices=28,
        mat=mat_robe,
        parent=body_root,
    )
    add_cylinder(
        name="WaistSash",
        radius=0.235,
        depth=0.075,
        location=(0, 0, 0.49),
        vertices=28,
        mat=mat_sash,
        parent=body_root,
    )
    add_star_prism(
        name="WaistStarBuckle",
        outer_r=0.045,
        inner_r=0.020,
        depth=0.025,
        location=(0, -0.24, 0.49),
        rotation=(math.radians(90), 0, 0),
        mat=mat_star,
        parent=body_root,
    )

    # 3. Starlight Cloak (披風斗篷 + 柔和金邊 + 背面星光點綴)
    # Cloak body wraps sides & back, slightly open in front (-Y) so inner robe & praying hands show cleanly
    add_cone(
        name="StarlightCloak",
        radius1=0.365,
        radius2=0.22,
        depth=0.54,
        location=(0, 0.035, 0.43),
        scale=(1.04, 0.96, 1.0),
        vertices=28,
        mat=mat_cloak,
        parent=body_root,
    )
    # Gold hem ring at bottom of cloak
    add_torus(
        name="CloakGoldTrim",
        major_radius=0.355,
        minor_radius=0.016,
        location=(0, 0.035, 0.165),
        scale=(1.04, 0.96, 1.0),
        mat=mat_gold,
        parent=body_root,
    )
    # Draped Hood Collar around shoulders/neck
    add_torus(
        name="CloakHoodCollar",
        major_radius=0.215,
        minor_radius=0.055,
        location=(0, 0.02, 0.69),
        rotation=(math.radians(12), 0, 0),
        scale=(1.05, 1.0, 0.85),
        mat=mat_cloak_inner,
        parent=body_root,
    )
    # Hood drape behind head
    add_uv_sphere(
        name="CloakHoodBack",
        radius=0.21,
        location=(0, 0.18, 0.72),
        scale=(1.05, 0.75, 0.75),
        rotation=(math.radians(-20), 0, 0),
        mat=mat_cloak,
        parent=body_root,
    )

    # Starlight ornaments studded across the cloak (back & sides)
    star_placements = [
        (0.0, 0.34, 0.42, (math.radians(90), 0, math.radians(180)), 0.042),
        (-0.20, 0.27, 0.34, (math.radians(82), math.radians(-10), math.radians(145)), 0.032),
        (0.20, 0.27, 0.34, (math.radians(82), math.radians(10), math.radians(-145)), 0.032),
        (-0.28, 0.12, 0.48, (math.radians(85), 0, math.radians(110)), 0.028),
        (0.28, 0.12, 0.48, (math.radians(85), 0, math.radians(-110)), 0.028),
        (-0.14, 0.31, 0.56, (math.radians(80), 0, math.radians(160)), 0.026),
        (0.14, 0.31, 0.56, (math.radians(80), 0, math.radians(-160)), 0.026),
        (-0.33, -0.02, 0.28, (math.radians(85), 0, math.radians(85)), 0.030),
        (0.33, -0.02, 0.28, (math.radians(85), 0, math.radians(-85)), 0.030),
    ]
    for idx, (sx, sy, sz, srot, sr) in enumerate(star_placements):
        add_star_prism(
            name=f"CloakStar_{idx}",
            outer_r=sr,
            inner_r=sr * 0.44,
            depth=0.018,
            location=(sx, sy, sz),
            rotation=srot,
            mat=mat_star,
            parent=body_root,
        )

    # 4. Arms & Palms-Together Worship Pose holding Incense
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, -0.10, 0.58))
    arms_group = bpy.context.active_object
    arms_group.name = "ArmsWorship"
    arms_group.parent = body_root

    for side, suffix in [(-1, "L"), (1, "R")]:
        # Sleeve curving forward to center chest
        add_cylinder(
            name=f"Sleeve_{suffix}",
            radius=0.075,
            depth=0.22,
            location=(side * 0.14, -0.09, -0.02),
            rotation=(math.radians(55), 0, side * math.radians(-42)),
            mat=mat_cloak,
            parent=arms_group,
        )
        # Cute rounded hand pressed together at center
        add_uv_sphere(
            name=f"Hand_{suffix}",
            radius=0.055,
            location=(side * 0.032, -0.18, 0.01),
            scale=(0.72, 1.15, 0.95),
            mat=mat_skin,
            parent=arms_group,
        )

    # Incense stick held gently between palms
    add_cylinder(
        name="IncenseStick",
        radius=0.008,
        depth=0.22,
        location=(0, -0.22, 0.10),
        rotation=(math.radians(-22), 0, 0),
        vertices=10,
        mat=mat_incense,
        parent=arms_group,
    )
    add_uv_sphere(
        name="IncenseEmber",
        radius=0.016,
        location=(0, -0.26, 0.20),
        segments=12,
        rings=8,
        mat=mat_ember,
        parent=arms_group,
    )

    # 5. Chibi Head Group (二頭身圓潤大頭 + 星月冠飾 + 大眼微笑)
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0.96))
    head_group = bpy.context.active_object
    head_group.name = "HeadGroup"
    head_group.parent = body_root

    # Face sphere
    add_uv_sphere(
        name="HeadFace",
        radius=0.315,
        location=(0, 0, 0),
        scale=(1.03, 0.98, 0.96),
        segments=32,
        rings=22,
        mat=mat_skin,
        parent=head_group,
    )
    # Hair cap covering top & back
    add_uv_sphere(
        name="HairCap",
        radius=0.33,
        location=(0, 0.025, 0.02),
        scale=(1.04, 1.0, 0.98),
        segments=32,
        rings=22,
        mat=mat_hair,
        parent=head_group,
    )
    # Cut out front face area visually by shifting face slightly forward (-Y)
    # Wait: instead of boolean, place HairCap slightly back (+Y) and slightly higher (+Z) so face (-Y) is clean!
    bpy.data.objects["HairCap"].location = (0, 0.055, 0.035)

    # Cute fluffy front bangs
    add_uv_sphere("Bang_C", 0.105, (0, -0.24, 0.18), scale=(1.15, 0.65, 0.68), rotation=(math.radians(28), 0, 0), mat=mat_hair, parent=head_group)
    add_uv_sphere("Bang_L", 0.095, (-0.15, -0.21, 0.16), scale=(1.0, 0.65, 0.72), rotation=(math.radians(24), math.radians(-18), math.radians(15)), mat=mat_hair, parent=head_group)
    add_uv_sphere("Bang_R", 0.095, (0.15, -0.21, 0.16), scale=(1.0, 0.65, 0.72), rotation=(math.radians(24), math.radians(18), math.radians(-15)), mat=mat_hair, parent=head_group)

    # Hair Bun & Starlight Hairpin Crown
    add_uv_sphere("HairBun", 0.125, (0, 0.05, 0.32), scale=(1.05, 1.05, 0.92), mat=mat_hair, parent=head_group)
    add_cylinder("HairPin", 0.013, 0.34, (0, 0.05, 0.32), rotation=(0, math.radians(90), 0), mat=mat_gold, parent=head_group)
    add_star_prism("CrownStar", 0.052, 0.022, 0.022, (0, -0.14, 0.32), rotation=(math.radians(78), 0, 0), mat=mat_star, parent=head_group)

    # Cute Big Eyes, Sparkles & Peach Blush
    for side, s in [(-1, "L"), (1, "R")]:
        add_uv_sphere(
            name=f"Eye_{s}",
            radius=0.044,
            location=(side * 0.105, -0.282, 0.01),
            scale=(0.95, 0.45, 1.32),
            mat=mat_eye,
            parent=head_group,
        )
        add_uv_sphere(
            name=f"EyeSparkle_{s}",
            radius=0.014,
            location=(side * 0.094, -0.300, 0.032),
            segments=12,
            rings=8,
            mat=mat_sparkle,
            parent=head_group,
        )
        add_uv_sphere(
            name=f"Blush_{s}",
            radius=0.050,
            location=(side * 0.175, -0.258, -0.075),
            scale=(1.15, 0.35, 0.72),
            rotation=(0, 0, side * math.radians(-22)),
            mat=mat_blush,
            parent=head_group,
        )

    # Gentle Smile
    add_torus(
        name="GentleSmile",
        major_radius=0.032,
        minor_radius=0.007,
        location=(0, -0.300, -0.085),
        rotation=(math.radians(90), 0, 0),
        scale=(1.0, 0.65, 1.0),
        mat=mat_eye,
        parent=head_group,
    )

    # 6. Gentle Floating Starlight Aura Particles around mascot
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0, 0, 0.65))
    aura_group = bpy.context.active_object
    aura_group.name = "StarAura"
    aura_group.parent = mascot_root

    aura_coords = [
        (0.46, 0.05, 0.15, 0.026, mat_star),
        (-0.44, -0.10, 0.30, 0.022, mat_aura),
        (0.32, 0.32, -0.10, 0.020, mat_aura),
        (-0.34, 0.28, 0.05, 0.024, mat_star),
    ]
    for idx, (ax, ay, az, ar, amat) in enumerate(aura_coords):
        add_uv_sphere(
            name=f"AuraOrb_{idx}",
            radius=ar,
            location=(ax, ay, az),
            segments=12,
            rings=8,
            mat=amat,
            parent=aura_group,
        )

    # Export to GLB (glTF Binary)
    out_path = r"d:\Tianxin-temple\assets\starlight-market-mascot.glb"
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_lights=False,
        export_cameras=False,
    )

    # Print mesh count & triangle count for verification
    mesh_objs = [o for o in bpy.data.objects if o.type == 'MESH']
    total_polys = sum(len(o.data.polygons) for o in mesh_objs)
    print(f"Exported {out_path}: {len(mesh_objs)} meshes, {total_polys} polygons.")

if __name__ == "__main__":
    build_mascot()
