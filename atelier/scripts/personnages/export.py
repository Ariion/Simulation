import bpy, bmesh, math, os, shutil, numpy as np
OUT="/home/claude/homo/export"; os.chdir(OUT); os.makedirs("textures",exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=OUT+"/homo_heidelbergensis.blend")
shutil.copy(OUT+"/homo_heidelbergensis.blend", OUT+"/homo_heidelbergensis_procedural.blend")
sc=bpy.context.scene; sc.render.engine="CYCLES"; sc.cycles.samples=4
def active(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active=o
body=bpy.data.objects["Corps"]; active(body)
import sys, json; sys.path.insert(0, "/home/claude/homo"); import loupe
zh=json.load(open(OUT+"/joints.json"))["head"][0][2]-body.matrix_world.translation.z; LP=(zh-.065,zh-.045,2.6)
loupe.grossir(body.data,*LP)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.002)
bpy.ops.object.mode_set(mode="OBJECT"); loupe.remettre(body.data,*LP)
m=body.data.materials[0]; nt=m.node_tree
def bake(name,kind,srgb):
    img=bpy.data.images.new(name,2048,2048,alpha=False)
    if not srgb: img.colorspace_settings.name="Non-Color"
    n=nt.nodes.new("ShaderNodeTexImage"); n.image=img; nt.nodes.active=n
    kw=dict(type=kind,margin=16,use_clear=True)
    if kind=="DIFFUSE": kw["pass_filter"]={"COLOR"}
    bpy.ops.object.bake(**kw)
    img.filepath_raw=OUT+f"/textures/{name}.png"; img.file_format="PNG"; img.save(); nt.nodes.remove(n); return img
col=bake("peau_couleur","DIFFUSE",True); nor=bake("peau_normale_opengl","NORMAL",False)
pbr=bpy.data.materials.new("Peau_PBR"); pbr.use_nodes=True; t=pbr.node_tree; b=t.nodes["Principled BSDF"]
b.inputs["Roughness"].default_value=.55; b.inputs["Specular IOR Level"].default_value=.32
a=t.nodes.new("ShaderNodeTexImage"); a.image=col; t.links.new(a.outputs[0],b.inputs["Base Color"])
c=t.nodes.new("ShaderNodeTexImage"); c.image=nor; nm=t.nodes.new("ShaderNodeNormalMap")
t.links.new(c.outputs[0],nm.inputs["Color"]); t.links.new(nm.outputs[0],b.inputs["Normal"])
body.data.materials[0]=pbr
for mm in bpy.data.materials:
    if mm==pbr or not mm.use_nodes: continue
    t=mm.node_tree; bs=t.nodes.get("Principled BSDF")
    if not bs or not bs.inputs["Base Color"].is_linked: continue
    v=t.nodes.new("ShaderNodeVertexColor"); v.layer_name="Couleur"; t.links.new(v.outputs[0],bs.inputs["Base Color"])
objs=[o for o in sc.objects if o.type in ("MESH","EMPTY")]
for o in objs:
    if o.type=="MESH" and "Couleur" in o.data.color_attributes:
        o.data.color_attributes.active_color=o.data.color_attributes["Couleur"]
        o.data.color_attributes.render_color_index=o.data.color_attributes.find("Couleur")
for i in (col,nor): i.pack()
bpy.ops.wm.save_as_mainfile(filepath=OUT+"/homo_heidelbergensis.blend",compress=True)
def sel():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
def tris(): return sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in objs if o.type=="MESH")
def glb(n): sel(); bpy.ops.export_scene.gltf(filepath=OUT+"/"+n,export_format="GLB",use_selection=True,export_yup=True)
sel(); glb("homo_HD.glb")
sel(); bpy.ops.export_scene.fbx(filepath=OUT+"/homo_HD.fbx",use_selection=True,path_mode="COPY",embed_textures=True,colors_type="SRGB")
sel(); bpy.ops.wm.obj_export(filepath=OUT+"/homo_HD.obj",export_selected_objects=True,export_colors=True,path_mode="RELATIVE")
sel(); bpy.ops.wm.usd_export(filepath=OUT+"/homo_HD.usdz",selected_objects_only=True)
sel(); bpy.ops.wm.stl_export(filepath=OUT+"/homo_HD.stl",export_selected_objects=True)
print("HD",tris())
# version légère : moins de mèches, plus épaisses
SEG={"Cheveux":(8,4,1.9),"Cheveux_volume":(7,5,2.0),"Barbe":(5,4,1.8),"Moustache":(4,2,1.3),"Sourcils":(4,2,1.4),"Cils_G":(3,2,1.2),"Cils_D":(3,2,1.2),"Poils_corps":(4,12,1.8)}
for n,(s,keep,wid) in SEG.items():
    o=bpy.data.objects[n]; me=o.data; nv=(s+1)*3
    for k in range(len(me.vertices)//nv):
        for r in range(s+1):
            vs=[me.vertices[k*nv+r*3+j] for j in range(3)]; ce=sum((v.co for v in vs),vs[0].co*0)/3
            for v in vs: v.co=ce+(v.co-ce)*wid
    bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if (v.index//nv)%keep],context="VERTS"); bm.to_mesh(me); bm.free()
for n,r in (("Corps",.3),("Pagne",.35),("Lien",.5),("Oeil_G",1),("Oeil_D",1)):
    o=bpy.data.objects[n]; active(o); md=o.modifiers.new("d","DECIMATE"); md.ratio=r; bpy.ops.object.modifier_apply(modifier="d")
for i in (col,nor): i.scale(1024,1024); i.pack()
glb("homo_leger.glb"); print("LEGER",tris())
