"""Bibliothèque de décors de base (Blender en code). Mètres, Z en haut. Couleurs de sommets, aucun fichier texture."""
import bpy, bmesh, math, random, json
import numpy as np
from mathutils import Vector, noise, Matrix, Quaternion
OUT="/home/claude/decor/export"
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return Vector([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c])
def lerp(a,b,t): return a.lerp(b,max(0,min(1,t)))
def fb(p,s,o=0): return noise.fractal(Vector((p[0]*s+o,p[1]*s,p[2]*s)),1.0,2.0,4)
mat=bpy.data.materials.new("Decor"); mat.use_nodes=True
nt=mat.node_tree; bs=nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value=.85; bs.inputs["Specular IOR Level"].default_value=.2
vc=nt.nodes.new("ShaderNodeVertexColor"); vc.layer_name="Couleur"; nt.links.new(vc.outputs[0],bs.inputs["Base Color"])
class M:
    def __init__(s): s.V=[]; s.F=[]; s.C=[]
    def add(s,verts,faces,cols):
        n=len(s.V); s.V+=verts; s.F+=[tuple(i+n for i in f) for f in faces]; s.C+=cols
    def obj(s,name,smooth=True):
        me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in s.V],[],s.F); me.update()
        ca=me.color_attributes.new("Couleur","FLOAT_COLOR","POINT")
        for i,c in enumerate(s.C): ca.data[i].color=(c[0],c[1],c[2],1)
        for p in me.polygons: p.use_smooth=smooth
        me.materials.append(mat); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def rv(k=1): return Vector((random.uniform(-k,k),random.uniform(-k,k),random.uniform(-k,k)))
def tube(m,pts,radii,sides,colfn,rough=.12,cap=True):
    V=[];C=[];F=[]; up=Vector((0,0,1)); prev=None
    for i,(p,r) in enumerate(zip(pts,radii)):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        if prev is None: prev=d.orthogonal().normalized()
        a=(prev-d*prev.dot(d)).normalized(); prev=a; b=d.cross(a)
        for k in range(sides):
            t=k/sides*2*math.pi; q=p+(a*math.cos(t)+b*math.sin(t))*r
            q+= (a*math.cos(t)+b*math.sin(t))*r*rough*fb(q,7)*2
            V.append(q); C.append(colfn(q,r))
    for i in range(len(pts)-1):
        for k in range(sides):
            x=i*sides+k; y=i*sides+(k+1)%sides; F.append((x,y,y+sides,x+sides))
    if cap:
        n=len(V); V.append(pts[-1]+(pts[-1]-pts[-2]).normalized()*radii[-1]*.4); C.append(colfn(pts[-1],radii[-1]))
        b=(len(pts)-1)*sides
        for k in range(sides): F.append((b+k,b+(k+1)%sides,n))
    m.add(V,F,C)
def branch(m,start,d,length,r,segs,sides,colfn,droop=0,wig=.25):
    pts=[start.copy()]; rad=[r]; d=d.normalized()
    for i in range(segs):
        d=(d+rv(wig)*(1/segs)*2+Vector((0,0,-droop/segs))).normalized()
        pts.append(pts[-1]+d*(length/segs)); rad.append(r*(1-.72*(i+1)/segs))
    tube(m,pts,rad,sides,colfn); return pts,rad,d
def bark(base,light,moss=True):
    def f(p,r):
        c=lerp(lin(base),lin(light),fb((p[0]*3,p[1]*3,p[2]*.6),4)*1.3+.4)
        if moss and p[2]<1.4: c=lerp(c,lin("46521F"),(fb(p,2.5,7)*1.6)*(1-p[2]/1.4))
        return c*(1+fb(p,23,3)*.35)
    return f
def birch(p,r):
    c=lerp(lin("C9C4B8"),lin("9D998E"),fb(p,5)+.4)
    if noise.noise(Vector((p[0]*3,p[1]*3,p[2]*11)))>.28 or p[2]<.45+fb(p,6)*.3: c=lin("2C2823")*(1+fb(p,30)*.4)
    if r<.04: c=lin("4A372A")
    return c
ANCRES={}
def gl(v): return [round(v.x,3),round(v.z,3),round(-v.y,3)]
# ---------- arbres ----------
def chene():
    random.seed(3); m=M(); col=bark("3B2C20","6E5942"); an=[]
    pts,rad,d=branch(m,Vector((0,0,-.2)),Vector((0,0,1)),3.6,.36,10,14,col,0,.22)
    for k in range(9):
        a=k*2.4+random.uniform(-.3,.3); i=random.randint(5,10); s=pts[i]
        dd=Vector((math.cos(a),math.sin(a),random.uniform(.35,1.25)))
        p2,r2,d2=branch(m,s,dd,random.uniform(1.7,2.9),rad[i]*.62+.02,7,8,col,.1,.55); an.append(p2[-1])
        for j in (3,5):
            p3,_,_=branch(m,p2[j],d2+rv(.9)+Vector((0,0,.4)),random.uniform(.7,1.3),r2[j]*.6,4,5,col,0,.6); an.append(p3[-1])
    p,_,_=branch(m,pts[-1],Vector((.1,0,1)),2.0,rad[-1],6,8,col,0,.4); an.append(p[-1])
    for k in range(6):
        a=k*1.05; branch(m,Vector((math.cos(a)*.22,math.sin(a)*.22,.35)),Vector((math.cos(a),math.sin(a),-.55)),.75,.15,5,7,col,.4,.3)
    m.obj("chene_bois"); ANCRES["chene"]=[{"p":gl(v),"s":round(random.uniform(.85,1.2),2)} for v in an]
def pin():
    random.seed(11); m=M(); col=bark("42291D","8A5A3C",False); an=[]
    pts,rad,_=branch(m,Vector((0,0,-.2)),Vector((0,0,1)),8.6,.23,16,10,col,0,.06)
    for i in range(4,16):
        n=4 if i<13 else 3
        for k in range(n):
            a=k/n*6.283+i*1.7+random.uniform(-.25,.25); L=(1-(i-4)/14)*2.1+.35
            dd=Vector((math.cos(a),math.sin(a),.12))
            p2,_,_=branch(m,pts[i],dd,L*.75,rad[i]*.35+.008,4,5,col,.25,.2)
            an.append({"p":gl(p2[1]),"s":round(L*.62+.1,2),"a":round(a,3)}); an.append({"p":gl(p2[3]),"s":round(L*.42+.1,2),"a":round(a+random.uniform(-.5,.5),3)})
    an.append({"p":gl(pts[-1]),"s":.45,"a":0}); an.append({"p":gl(pts[-1]),"s":.45,"a":3.14})
    m.obj("pin_bois"); ANCRES["pin"]=an
def bouleau():
    random.seed(21); m=M(); an=[]
    pts,rad,_=branch(m,Vector((0,0,-.2)),Vector((.05,0,1)),6.2,.17,14,10,birch,0,.16)
    for i in range(6,15):
        a=i*2.4; p2,_,_=branch(m,pts[i],Vector((math.cos(a),math.sin(a),.9)),random.uniform(.8,1.7)*(1-(i-6)/16),rad[i]*.5+.006,5,5,birch,.45,.35)
        an.append(p2[-1])
        if i%2: an.append(p2[3])
    an.append(pts[-1])
    m.obj("bouleau_bois"); ANCRES["bouleau"]=[{"p":gl(v),"s":round(random.uniform(.7,1.05),2)} for v in an]
def noisetier():
    random.seed(31); m=M(); col=bark("4A3B28","7C6A4C"); an=[]
    for k in range(9):
        a=k*.75+random.uniform(-.3,.3); p,_,_=branch(m,Vector((math.cos(a)*.14,math.sin(a)*.14,-.1)),Vector((math.cos(a)*.45,math.sin(a)*.45,1)),random.uniform(1.5,2.5),.045,7,6,col,.3,.35)
        an+= [p[-1],p[4]]
    m.obj("noisetier_bois"); ANCRES["noisetier"]=[{"p":gl(v),"s":round(random.uniform(.75,1.1),2)} for v in an]
def buisson():
    random.seed(41); m=M(); col=bark("35281C","5A4833",False); an=[]
    for k in range(11):
        a=k*2.4; p,_,_=branch(m,Vector((0,0,0)),Vector((math.cos(a),math.sin(a),random.uniform(.5,1.6))),random.uniform(.45,.85),.022,4,5,col,.2,.5); an.append(p[-1])
    an.append(Vector((0,0,.6)))
    m.obj("buisson_bois"); ANCRES["buisson"]=[{"p":gl(v),"s":round(random.uniform(.8,1.15),2)} for v in an]
# ---------- feuillages ----------
def leaf(m,c,n,L,W,col,fold=.25):
    n=n.normalized(); a=n.orthogonal().normalized(); a=Quaternion(n,random.uniform(0,6.28))@a; b=n.cross(a)
    V=[c-a*L*.5, c+b*W*.5+n*W*fold, c+a*L*.5, c-b*W*.5+n*W*fold]
    m.add(V,[(0,1,2),(0,2,3)],[col*.8,col,col*1.15,col])
def touffe(name,n,rx,rz,L,W,c1,c2,seed,droop=0):
    random.seed(seed); m=M()
    centres=[Vector((random.gauss(0,.45)*rx,random.gauss(0,.45)*rx,random.gauss(0,.4)*rz)) for _ in range(11)]
    for i in range(n):
        c=random.choice(centres)+Vector((random.gauss(0,.2)*rx,random.gauss(0,.2)*rx,random.gauss(0,.18)*rz-droop*random.random()))
        nn=(c.normalized()*.7+Vector((0,0,1))+rv(.8))
        col=lerp(lin(c1),lin(c2),random.random()*.8+c.z/max(rz,.1)*.4)*random.uniform(.85,1.15)
        leaf(m,c,nn,L*random.uniform(.75,1.25),W*random.uniform(.75,1.25),col)
    m.obj(name,False)
def aiguilles():
    random.seed(51); m=M()
    for i in range(150):
        t=random.random(); side=random.choice((-1,1))
        w=(1-t*.75)*.42
        c=Vector((t*1.15-.1,side*random.random()*w,random.gauss(0,.045)-t*t*.12+.02))
        d=Vector((.8,side*.7,random.uniform(-.25,.35))).normalized(); b=d.cross(Vector((0,0,1))).normalized()
        col=lerp(lin("1E3524"),lin("4E6B38"),random.random()*.7+t*.3)
        L=.22; m.add([c-b*.036,c+d*L,c+b*.036],[(0,1,2)],[col*.75,col*1.2,col*.75])
    m.obj("pin_touffe",False)
def billes(name,n,r,rad,c1,c2,seed):
    random.seed(seed); m=M()
    for i in range(n):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=rad*random.uniform(.8,1.2)); bm.verts.ensure_lookup_table()
        o=Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized()*r*random.uniform(.6,1.0)
        col=lerp(lin(c1),lin(c2),random.random())
        m.add([o+v.co for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],[col]*len(bm.verts)); bm.free()
    m.obj(name,True)
# ---------- minéral ----------
def roc(m,center,size,seed,c1,c2,mousse=.8,sub=4,cuts=9,rough=.22):
    random.seed(seed); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1); bm.verts.ensure_lookup_table()
    planes=[(Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,.8))).normalized(),random.uniform(.68,.92)) for _ in range(cuts)]
    V=[]
    for v in bm.verts:
        p=v.co.copy()
        for n,d in planes:
            e=p.dot(n)-d
            if e>0: p-=n*e*.93
        p*=1+fb(p,1.15,seed)*rough*1.5+fb(p,4.5,seed+9)*rough*.28
        V.append(Vector((p.x*size[0],p.y*size[1],p.z*size[2])))
    F=[[v.index for v in f.verts] for f in bm.faces]
    bm.normal_update(); C=[]
    for i,v in enumerate(bm.verts):
        q=V[i]+Vector(center); c=lerp(lin(c1),lin(c2),fb(q,1.4,seed)*1.2+.45)
        c=c*(1+fb(q,9,3)*.3)
        c=lerp(c,lin("9A9682"),(fb(q,3.2,31)-.28)*3)
        if mousse: c=lerp(c,lin("4D5A22"),(v.normal.z-.55+fb(q,2.1,17)*.7)*2.6*mousse)
        c=c*(.55+.45*min(1,max(0,(V[i].z/size[2]+.9)/1.0)))
        C.append(c)
    bm.free(); m.add([v+Vector(center) for v in V],F,C)
def rochers():
    for name,size,seed,cuts in (("rocher_rond",(.8,.75,.6),5,7),("rocher_dalle",(1.3,.9,.34),8,10),("rocher_bloc",(.75,.7,.95),13,13)):
        m=M(); roc(m,(0,0,size[2]*.55),size,seed,"56524B","7D776B",.8,4,cuts); m.obj(name,False)
def silex():
    m=M(); random.seed(61)
    for i in range(14):
        random.seed(61+i); a=random.uniform(0,6.28); r=random.uniform(0,.5)**.8
        s=random.uniform(.05,.14) if i else .2
        roc(m,(math.cos(a)*r,math.sin(a)*r,s*.35),(s*1.3,s,s*.65),70+i,"1C1B1D","4A4440",0,2,14,.2)
        if i%3==0: roc(m,(math.cos(a)*r+s*.7,math.sin(a)*r,s*.2),(s*.6,s*.5,s*.4),90+i,"B7AD99","8D8272",0,2,10,.2)
    m.obj("silex",False)
def abri():
    m=M(); c1,c2="5D564A","8B8170"
    for ctr,size,seed in (((0,2.3,1.5),(3.6,1.4,2.2),101),((-3.1,1.2,1.0),(1.6,1.7,1.6),102),((3.2,1.3,.9),(1.5,1.6,1.4),103),
                          ((-.3,1.0,3.55),(3.9,2.3,.75),104),((2.2,.5,3.3),(1.6,1.5,.6),105),((-4.2,.1,.35),(.8,.9,.6),106),((4.4,.2,.25),(.7,.7,.45),107),((1.5,2.9,3.9),(2.2,1.2,.8),108)):
        roc(m,ctr,size,seed,c1,c2,.75,5 if size[0]>2 else 4,13,.2)
    m.obj("abri",False)
# ---------- bois mort ----------
def tronc_couche():
    random.seed(71); m=M(); col=bark("453425","77634A")
    def mc(p,r):
        c=col((p[0],p[1],p[2]+1.5),r); return lerp(c,lin("4F5E24"),(p[2]-.3+fb(p,3,4)*.5)*3)
    pts=[Vector((-1.9+i*.38,math.sin(i*.5)*.12,.25+fb((i,0,0),.7)*.05)) for i in range(11)]
    tube(m,pts,[.29,.28,.27,.265,.255,.25,.24,.23,.22,.215,.2],14,mc,.2)
    tube(m,[pts[0],pts[0]-Vector((.14,0,0))],[.28,.2],14,lambda p,r:lin("8B6B45")*(1+fb(p,20)*.5),.4)
    for i,a in ((3,1.0),(6,2.3),(8,.4)):
        branch(m,pts[i],Vector((.3,math.cos(a),math.sin(a))),random.uniform(.35,.8),.09,4,7,mc,0,.5)
    m.obj("tronc_couche")
def arbre_mort():
    random.seed(81); m=M(); col=bark("55483A","9A8C78",False)
    pts,rad,_=branch(m,Vector((0,0,-.2)),Vector((.08,0,1)),4.4,.27,11,11,col,0,.3)
    for i in (4,6,7,9,10):
        a=i*2.2; p,r,d=branch(m,pts[i],Vector((math.cos(a),math.sin(a),.7)),random.uniform(.8,1.8),rad[i]*.55,6,6,col,0,.9)
        branch(m,p[3],d+rv(1),random.uniform(.3,.8),r[3]*.55,4,4,col,0,.9)
    m.obj("arbre_mort")
# ---------- herbes ----------
def brins(m,n,R,h,w,c1,c2,bend,seg=3):
    for i in range(n):
        a=random.uniform(0,6.28); r=random.random()**.7*R; base=Vector((math.cos(a)*r,math.sin(a)*r,-.03))
        out=Vector((math.cos(a+random.uniform(-.8,.8)),math.sin(a+random.uniform(-.8,.8)),0))
        H=h*random.uniform(.55,1.2); side=out.cross(Vector((0,0,1))).normalized(); V=[];C=[];F=[]
        tone=random.uniform(.8,1.2)
        for s in range(seg+1):
            t=s/seg; p=base+Vector((0,0,H*t*(1-bend*.35*t)))+out*H*bend*t*t; ww=w*(1-t*.92)
            c=lerp(lin(c1),lin(c2),t)*tone; V+=[p-side*ww,p+side*ww]; C+=[c,c]
        for s in range(seg): F.append((s*2,s*2+1,s*2+3,s*2+2))
        m.add(V,F,C)
def herbes():
    random.seed(91); m=M(); brins(m,24,.2,.36,.012,"33441C","A3A653",.55); m.obj("herbe",False)
    random.seed(93); m=M(); brins(m,26,.28,1.35,.013,"4C5A2A","B49D5E",.22,4)
    for i in range(9):
        p=Vector((random.gauss(0,.12),random.gauss(0,.12),0)); H=random.uniform(1.0,1.55); col=lin("8A8250")
        tube(m,[p,p+Vector((.02,0,H))],[.008,.006],4,lambda q,r:col,0)
        tube(m,[p+Vector((.02,0,H-.06)),p+Vector((.025,0,H+.06)),p+Vector((.028,0,H+.17))],[.022,.028,.008],6,lambda q,r:lin("4E2F18"),.1)
    m.obj("roseau",False)
    random.seed(95); m=M()
    for k in range(11):
        a=k*2.4; L=random.uniform(.55,.85); out=Vector((math.cos(a),math.sin(a),0)); side=out.cross(Vector((0,0,1)))
        prev=Vector((0,0,0))
        for s in range(1,13):
            t=s/12; p=out*L*t+Vector((0,0,L*(1.5*t-1.15*t*t)))
            tube(m,[prev,p],[.009*(1-t)+.002]*2,3,lambda q,r:lin("3C4F1E"),0,False)
            ww=.15*math.sin(math.pi*min(t*.9+.08,1))
            for sg in (-1,1):
                c=lerp(lin("2F4A1C"),lin("739038"),t+random.uniform(-.2,.2))
                m.add([prev,p+side*sg*ww+out*.05-Vector((0,0,ww*.25)),p],[(0,1,2)],[c*.8,c*1.15,c])
            prev=p
    m.obj("fougere",False)

def concretion(name,profil,seed,H):
    random.seed(seed); m=M()
    def col(p,r):
        c=lerp(lin("8A7660"),lin("C2B096"),fb((p[0],p[1],p[2]*4),3,seed)+.5)
        return c*(1+fb(p,17,2)*.3)
    pts=[];rad=[]
    for i in range(22):
        t=i/21; r=profil(t)*(1+noise.noise(Vector((t*9,seed,0)))*.28)
        pts.append(Vector((fb((t,0,0),2,seed)*.12,fb((0,t,0),2,seed)*.12,t*H))); rad.append(max(r,.012))
    tube(m,pts,rad,14,col,.22); m.obj(name)
def grottes():
    concretion("stalagmite",lambda t:.34*(1-t)**1.25+.035+(.22*max(0,1-t*8)),201,1.3)
    concretion("colonne",lambda t:.2+.34*(abs(t-.5)*2)**2.6,203,3.0)
    concretion("stalactite",lambda t:.24*t**1.8+.012+.12*max(0,(t-.85)/.15),205,1.2)
grottes()
chene(); pin(); bouleau(); noisetier(); buisson()
touffe("chene_touffe",190,1.05,.7,.21,.13,"223812","6F8A2A",5)
touffe("bouleau_touffe",150,.75,.75,.13,.095,"3E5A1B","A5B84A",6,.5)
touffe("noisetier_touffe",80,.5,.36,.17,.14,"2C4416","7E962F",7)
touffe("buisson_touffe",85,.3,.23,.09,.065,"1D3116","557032",8)
aiguilles()
billes("noisettes",7,.34,.032,"8C6228","B98B45",4)
billes("baies",26,.3,.021,"5E0D16","B0212C",9)
rochers(); silex(); abri(); tronc_couche(); arbre_mort(); herbes()
json.dump(ANCRES,open(OUT+"/ancres.json","w"))
tri={o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in sc.objects}
print(tri)
def sel(): bpy.ops.object.select_all(action="SELECT")
sel(); bpy.ops.export_scene.gltf(filepath=OUT+"/decors_base.glb",export_format="GLB",export_yup=True)
sel(); bpy.ops.export_scene.fbx(filepath=OUT+"/decors_base.fbx",colors_type="SRGB")
sel(); bpy.ops.wm.obj_export(filepath=OUT+"/decors_base.obj",export_colors=True)
# --- fichier Blender : modèles de base rangés, arbres assemblés avec leurs touffes
def col(n):
    c=bpy.data.collections.new(n); sc.collection.children.link(c); return c
base=col("Modules"); ex=col("Exemples_assembles")
for o in list(sc.collection.objects):
    base.objects.link(o); sc.collection.objects.unlink(o)
def dup(n,loc,s=1,rz=0):
    src=bpy.data.objects[n]; o=src.copy(); ex.objects.link(o); o.location=loc; o.scale=(s,s,s); o.rotation_euler=(0,0,rz); return o
def arbre(esp,leafname,x,y,seed,extra=None):
    random.seed(seed); dup(esp+"_bois",(x,y,0))
    for a in ANCRES[esp]:
        p=Vector((a["p"][0],-a["p"][2],a["p"][1]))+Vector((x,y,0))
        rz=a.get("a",random.uniform(0,6.28))
        dup(leafname,p,a["s"],rz)
        if extra and random.random()<.55: dup(extra,p-Vector((0,0,.08)),1,rz)
arbre("chene","chene_touffe",-11,2,1); arbre("pin","pin_touffe",-4.5,4,2); arbre("bouleau","bouleau_touffe",.5,3,3)
arbre("noisetier","noisetier_touffe",4.5,0,4,"noisettes"); arbre("buisson","buisson_touffe",7,-1,5,"baies")
for n,x,y in (("rocher_rond",-9,-4),("rocher_dalle",-6,-4.5),("rocher_bloc",-3,-4),("silex",-.5,-4.5),("tronc_couche",3,-4.5),("herbe",6,-4.5),("fougere",7.3,-4.5),("roseau",8.7,-4.5),("arbre_mort",11,2),("abri",17,3),("stalagmite",22,0),("colonne",23.6,0),("stalactite",25.2,0)): dup(n,(x,y,0))
for o in base.objects: o.location.y+=30
bpy.ops.wm.save_as_mainfile(filepath=OUT+"/decors_bibliotheque.blend",compress=True)
