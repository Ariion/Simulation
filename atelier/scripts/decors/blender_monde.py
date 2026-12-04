"""Reconstruit dans Blender la vallée et la grotte générées par le moteur (fichiers modifiables)."""
import bpy, json, math
from mathutils import Vector, Matrix
OUT="/home/claude/decor/export"
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))     # Y en haut (web) -> Z en haut (Blender)
def depart():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def matiere(nom,rough=.9,couleur=None,alpha=1):
    m=bpy.data.materials.new(nom); m.use_nodes=True; nt=m.node_tree; b=nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value=rough
    if couleur: b.inputs["Base Color"].default_value=(*couleur,1); b.inputs["Alpha"].default_value=alpha
    else: n=nt.nodes.new("ShaderNodeVertexColor"); n.layer_name="Couleur"; nt.links.new(n.outputs[0],b.inputs["Base Color"])
    return m
def maille(nom,d,mat,lisse=True):
    p=d["p"]; V=[(p[k],-p[k+2],p[k+1]) for k in range(0,len(p),3)]
    i=d.get("i") or list(range(len(V))); F=[tuple(i[k:k+3]) for k in range(0,len(i),3)]
    me=bpy.data.meshes.new(nom); me.from_pydata(V,[],F); me.update()
    if d.get("c"):
        a=me.color_attributes.new("Couleur","FLOAT_COLOR","POINT"); c=d["c"]
        for k in range(len(V)): a.data[k].color=(c[3*k],c[3*k+1],c[3*k+2],1)
    if lisse:
        for f in me.polygons: f.use_smooth=True
    me.materials.append(mat); return me
def poser(col,nom,me,M=None):
    o=bpy.data.objects.new(nom,me); col.objects.link(o)
    if M is not None: o.matrix_world=M
    return o
def collection(sc,n):
    c=bpy.data.collections.new(n); sc.collection.children.link(c); return c
def instances(sc,lots,mat):
    col=collection(sc,"Decors")
    for n,l in enumerate(lots):
        me=maille(f"modele_{n:03d}",l,mat,False)
        for j,m in enumerate(l["m"]):
            M=Matrix([[m[c*4+r] for c in range(4)] for r in range(4)])
            poser(col,f"d{n:03d}_{j:04d}",me,C@M@C.inverted())
def lumiere(sc,nom,type,energie,couleur,pos=(0,0,10),rot=None):
    l=bpy.data.lights.new(nom,type); l.energy=energie; l.color=couleur; o=bpy.data.objects.new(nom,l); sc.collection.objects.link(o); o.location=pos
    if rot: o.rotation_euler=rot
    return o
def camera(sc,pos,cible,lens):
    c=bpy.data.cameras.new("cam"); c.lens=lens; o=bpy.data.objects.new("cam",c); sc.collection.objects.link(o); sc.camera=o
    o.location=pos; o.rotation_euler=(Vector(cible)-Vector(pos)).to_track_quat("-Z","Y").to_euler()
def ciel(sc,c,f):
    w=bpy.data.worlds.new("ciel"); sc.world=w; w.use_nodes=True; b=w.node_tree.nodes["Background"]; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=f
def coupe(m):   # dans le .blend : paroi vue de dehors = transparente, on voit dedans
    nt=m.node_tree; b=nt.nodes["Principled BSDF"]; out=nt.nodes["Material Output"]
    g=nt.nodes.new("ShaderNodeNewGeometry"); t=nt.nodes.new("ShaderNodeBsdfTransparent"); mx=nt.nodes.new("ShaderNodeMixShader")
    lp=nt.nodes.new("ShaderNodeLightPath"); mu=nt.nodes.new("ShaderNodeMath"); mu.operation="MULTIPLY"
    nt.links.new(g.outputs["Backfacing"],mu.inputs[0]); nt.links.new(lp.outputs["Is Camera Ray"],mu.inputs[1])
    nt.links.new(mu.outputs[0],mx.inputs[0]); nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(t.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],out.inputs[0])
def finir(sc,nom,avant_blend=None):
    sc.render.engine="CYCLES"; sc.cycles.samples=32; sc.cycles.use_denoising=True; sc.view_settings.view_transform="AgX"
    sc.render.resolution_x=1280; sc.render.resolution_y=720
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{nom}.glb",export_format="GLB")
    if avant_blend: avant_blend()
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/{nom}.blend",compress=True)
    sc.render.filepath=f"{OUT}/{nom}.png"; bpy.ops.render.render(write_still=True)
# vallée
d=json.load(open("/tmp/gen/vallee.json")); sc=depart(); mat=matiere("Couleurs")
base=collection(sc,"Terrain"); poser(base,"Sol",maille("Sol",d["sol"],mat)); poser(base,"Eau",maille("Eau",d["eau"],matiere("Eau",.08,(.015,.075,.08),.85)))
instances(sc,d["lots"],mat)
c=d["camp"]; cx,cy,cz=c["x"],-c["z"],c["y"]
lumiere(sc,"Soleil","SUN",3.6,(1,.93,.82),rot=(math.radians(48),0,math.radians(-35))); ciel(sc,(.45,.6,.82),.75)
camera(sc,(cx+16,cy+30,cz+16),(cx-3,cy+7,cz),32); finir(sc,"vallee_4127")
# grotte
d=json.load(open("/tmp/gen/grotte.json")); sc=depart(); mat=matiere("Couleurs")
paroi_mat=matiere("Paroi"); paroi_mat.use_backface_culling=True
base=collection(sc,"Grotte"); poser(base,"Paroi",maille("Paroi",d["paroi"],paroi_mat))
instances(sc,d["lots"],mat)
b=d["bassin"]; bpy.ops.mesh.primitive_circle_add(vertices=48,radius=b["R"]*1.15,fill_type="NGON",location=(b["x"],-b["z"],b["niveau"])); o=bpy.context.object; o.name="Mare"; o.data.materials.append(matiere("Mare",.05,(.01,.05,.06)))
f=d["foyer"]; lumiere(sc,"Feu","POINT",650,(1,.5,.2),(f["x"],-f["z"],f["y"]+.8)); lumiere(sc,"Dehors","POINT",350,(.65,.78,1),(0,-2.4,2)); lumiere(sc,"Fond","POINT",90,(.3,.55,.75),(b["x"],-b["z"],2)); ciel(sc,(.02,.02,.03),1)
camera(sc,(f["x"]+.9,-f["z"]-4.3,f["y"]+2.1),(f["x"]-.5,-f["z"]+1,f["y"]+.8),20); finir(sc,"grotte_4127",lambda: coupe(paroi_mat))
