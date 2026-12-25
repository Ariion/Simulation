"""Version légère des personnages, vue au-delà d'une vingtaine de mètres : même squelette, mêmes matières, sans les formes clés.  python3 loin.py homme"""
import bpy, sys
w = sys.argv[1]; bpy.ops.wm.open_mainfile(filepath=f"/home/claude/homo/anim/{w}/{w}_jeu.blend")
print([(o.name, o.type, len(o.data.polygons) if o.type == "MESH" else 0) for o in bpy.data.objects])
o = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.lower().endswith("_jeu")); bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True)
if o.data.shape_keys: o.shape_key_clear()
for x in list(bpy.data.objects):
    if x.type == "MESH" and x is not o: bpy.data.objects.remove(x)
m = o.modifiers.new("d", "DECIMATE"); m.ratio = 2600 / sum(len(p.vertices) - 2 for p in o.data.polygons); bpy.ops.object.modifier_move_to_index(modifier="d", index=0); bpy.ops.object.modifier_apply(modifier="d"); o.name = "Loin"
for mt in o.data.materials:                                                  # les images restent dans le modèle complet
    for n in [n for n in mt.node_tree.nodes if n.type in ("TEX_IMAGE", "NORMAL_MAP")]: mt.node_tree.nodes.remove(n)
print("triangles", sum(len(p.vertices) - 2 for p in o.data.polygons), [m.name for m in o.data.materials])
bpy.ops.export_scene.gltf(filepath=f"/home/claude/homo/anim/{w}/{w}_loin.glb", export_format="GLB", export_animations=False, export_vertex_color="ACTIVE", export_texcoords=True)
