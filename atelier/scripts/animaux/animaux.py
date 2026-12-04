"""Faune du Pléistocène moyen : un seul squelette de quadrupède, trois espèces. Avant = -Y, haut = Z, mètres."""
import bpy, bmesh, math, random, sys
import numpy as np
from mathutils import Vector, Quaternion, noise
from skimage import measure
OUT="/home/claude/animaux/export"
V=lambda *a: Vector(a)
def lin(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return np.array([x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c])

def espece(nom):
    """renvoie : os {nom:(parent, tête, queue)}, capsules [(os,a,b,ra,rb,k)], extras"""
    B={}; C=[]; X=[]
    def os_(n,p,a,b): B[n]=(p,V(*a),V(*b))
    def cap(o,a,b,ra,rb,k=None): C.append((o,np.array(a,float),np.array(b,float),ra,rb,k))
    def pattes(av, ar, rav, rar, sabot):
        for s,sx in (("L",1),("R",-1)):
            for pre,pts,r,par in (("av",av,rav,"torse"),("ar",ar,rar,"bassin")):
                P=[(sx*p[0],p[1],p[2]) for p in pts]
                os_(f"{pre}1.{s}",par,P[0],P[1]); os_(f"{pre}2.{s}",f"{pre}1.{s}",P[1],P[2]); os_(f"{pre}3.{s}",f"{pre}2.{s}",P[2],P[3])
                cap(f"{pre}1.{s}",P[0],P[1],r[0],r[1]); cap(f"{pre}2.{s}",P[1],P[2],r[1]*.9,r[2],.02); cap(f"{pre}3.{s}",P[2],(P[3][0],P[3][1],sabot*.6),r[2],r[3],.015)
                cap(f"{pre}3.{s}",(P[3][0],P[3][1]-sabot*.15,sabot*.75),(P[3][0],P[3][1]-sabot*.3,sabot*.25),r[3]*1.05,r[3]*1.25,.012)
    if nom=="cheval":
        os_("bassin",None,(0,.15,1.15),(0,.55,1.17)); os_("torse","bassin",(0,.15,1.15),(0,-.42,1.17))
        os_("cou","torse",(0,-.50,1.22),(0,-.82,1.56)); os_("tete","cou",(0,-.82,1.56),(0,-1.17,1.30)); os_("queue","bassin",(0,.66,1.30),(0,.88,.72))
        cap("torse",(0,-.38,1.10),(0,.05,1.07),.28,.27); cap("bassin",(0,.05,1.07),(0,.46,1.16),.27,.29); cap("bassin",(0,.42,1.24),(0,.60,1.18),.21,.15)
        cap("torse",(0,-.45,1.12),(0,-.55,1.10),.23,.19)
        cap("cou",(0,-.46,1.20),(0,-.80,1.53),.20,.105,.09); cap("cou",(0,-.40,1.37),(0,-.80,1.64),.045,.04,.03)
        cap("tete",(0,-.82,1.55),(0,-.94,1.47),.12,.11,.05); cap("tete",(0,-.94,1.47),(0,-1.16,1.28),.095,.058,.04)
        for sx in (1,-1): cap("tete",(sx*.065,-.82,1.64),(sx*.09,-.80,1.79),.032,.006,.012)
        cap("queue",(0,.66,1.30),(0,.80,1.08),.055,.075,.03); cap("queue",(0,.80,1.08),(0,.86,.62),.085,.025,.04)
        pattes([(.17,-.38,1.06),(.18,-.40,.66),(.17,-.42,.34),(.17,-.43,.02)], [(.18,.42,1.10),(.20,.30,.74),(.18,.55,.45),(.18,.50,.02)], (.13,.068,.042,.045),(.19,.085,.045,.047), .09)
        X=[("oeil",(.098,-.92,1.545),.017),("criniere",None,None)]
        def peau(p,os):
            c=lin("9C7248")*(1-.0)
            if p[2]<.95: c=c+(lin("CBB08A")-c)*max(0,min(1,(.95-p[2])*3))*(1 if abs(p[0])<.12 else .35)
            if p[2]<.62 and os[:2] in("av","ar"): c=c+(lin("241810")-c)*min(1,(.62-p[2])*5)
            if os=="tete" and p[1]<-1.06: c=c+(lin("D8C3A0")-c)*min(1,(-1.06-p[1])*14)
            if os=="queue" or (os in("cou","tete") and p[2]>1.40+(-p[1]-.40)*.72) : c=lin("20150E")
            if os in("torse","bassin") and p[2]>1.33 and abs(p[0])<.035: c=lin("4A3220")
            return c
        return B,C,X,peau,.016,5200
    if nom=="cerf":
        os_("bassin",None,(0,.12,1.00),(0,.46,1.02)); os_("torse","bassin",(0,.12,1.00),(0,-.34,1.02))
        os_("cou","torse",(0,-.40,1.08),(0,-.64,1.52)); os_("tete","cou",(0,-.64,1.52),(0,-.94,1.38)); os_("queue","bassin",(0,.56,1.10),(0,.66,.94))
        cap("torse",(0,-.30,.99),(0,.05,.96),.21,.19); cap("bassin",(0,.05,.96),(0,.40,1.03),.19,.215); cap("torse",(0,-.38,1.0),(0,-.45,.98),.17,.13)
        cap("cou",(0,-.38,1.08),(0,-.63,1.49),.135,.07,.07); cap("tete",(0,-.64,1.52),(0,-.73,1.49),.092,.085,.035); cap("tete",(0,-.73,1.49),(0,-.93,1.37),.068,.032,.03)
        for sx in (1,-1): cap("tete",(sx*.06,-.62,1.57),(sx*.17,-.58,1.69),.032,.008,.012)
        cap("queue",(0,.56,1.10),(0,.64,.95),.05,.022,.025)
        pattes([(.12,-.30,.94),(.13,-.31,.60),(.12,-.33,.32),(.12,-.34,.02)], [(.13,.38,.98),(.15,.26,.68),(.13,.50,.42),(.13,.45,.02)], (.09,.045,.027,.029),(.15,.062,.030,.031), .065)
        X=[("oeil",(.076,-.715,1.515),.015),("bois",None,None)]
        def peau(p,os):
            c=lin("8A5230")
            if os in("cou",) : c=lin("6E452C")
            if p[2]<.80 and abs(p[0])<.10 and os in("torse","bassin"): c=lin("B89A76")
            if os in("bassin","queue") and p[1]>.46 and p[2]>.86: c=lin("E0CBA4")
            if os[:2] in("av","ar") and p[2]<.55: c=c+(lin("4A2F1E")-c)*min(1,(.55-p[2])*4)
            if os=="tete" and p[1]<-.89: c=lin("221610")
            return c
        return B,C,X,peau,.012,4600
    # éléphant antique (Palaeoloxodon antiquus)
    os_("bassin",None,(0,.2,2.55),(0,1.15,2.5)); os_("torse","bassin",(0,.2,2.55),(0,-.85,2.75))
    os_("cou","torse",(0,-.95,2.85),(0,-1.45,3.05)); os_("tete","cou",(0,-1.45,3.05),(0,-1.85,2.75)); os_("queue","bassin",(0,1.5,2.65),(0,1.72,1.4))
    os_("trompe1","tete",(0,-1.92,2.68),(0,-2.14,1.98)); os_("trompe2","trompe1",(0,-2.14,1.98),(0,-2.14,1.25)); os_("trompe3","trompe2",(0,-2.14,1.25),(0,-2.04,.62))
    cap("torse",(0,-.80,2.45),(0,.05,2.28),.82,.84); cap("bassin",(0,.05,2.28),(0,1.0,2.36),.84,.74); cap("bassin",(0,1.0,2.62),(0,1.35,2.45),.46,.30)
    cap("torse",(0,-.55,3.02),(0,.1,2.82),.36,.30,.2); cap("cou",(0,-.95,2.80),(0,-1.45,3.0),.62,.50,.16)
    cap("tete",(0,-1.50,3.08),(0,-1.80,2.80),.47,.34,.12)
    for sx in (1,-1):
        cap("tete",(sx*.17,-1.43,3.42),(sx*.20,-1.62,3.28),.23,.19,.1)
    cap("tete",(0,-1.80,2.80),(0,-1.92,2.62),.30,.23,.08)
    cap("trompe1",(0,-1.92,2.68),(0,-2.14,1.98),.21,.145,.06); cap("trompe2",(0,-2.14,1.98),(0,-2.14,1.25),.145,.10,.025); cap("trompe3",(0,-2.14,1.25),(0,-2.04,.62),.10,.062,.02)
    cap("queue",(0,1.5,2.62),(0,1.70,1.75),.11,.05,.05); cap("queue",(0,1.70,1.75),(0,1.72,1.35),.075,.03,.03)
    pattes([(.52,-.70,2.2),(.54,-.62,1.35),(.52,-.70,.55),(.52,-.72,.02)], [(.50,.95,2.2),(.52,.86,1.30),(.50,1.02,.55),(.50,.98,.02)], (.40,.255,.20,.215),(.46,.28,.19,.205), .20)
    X=[("oeil",(.37,-1.83,2.86),.035),("defense",None,None),("oreille",None,None)]
    def peau(p,os):
        c=lin("6D6258")
        if p[2]<.8: c=c+(lin("6B5642")-c)*min(1,(.8-p[2])*1.6)
        if os=="queue" and p[2]<1.75: c=lin("1E1914")
        return c
    return B,C,X,peau,.036,6500

def capsule(P,a,b,ra,rb):
    ab=b-a; t=np.clip(((P-a)@ab)/max(ab@ab,1e-9),0,1); return np.linalg.norm(P-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)

def construire(nom):
    random.seed(len(nom)*17)
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    B,C,X,peau,vox,budget=espece(nom)
    lo=np.min([np.minimum(a-ra,b-rb) for _,a,b,ra,rb,_ in C],axis=0)-3*vox; hi=np.max([np.maximum(a+ra,b+rb) for _,a,b,ra,rb,_ in C],axis=0)+3*vox
    ax=[np.arange(lo[i],hi[i],vox) for i in range(3)]; P=np.stack(np.meshgrid(*ax,indexing="ij"),-1)
    F=None
    for o,a,b,ra,rb,k in C:
        d=capsule(P,a,b,ra,rb); k=k if k is not None else min(ra,rb)*.55
        if F is None: F=d
        else:
            h=np.clip(.5+.5*(F-d)/k,0,1); F=F*(1-h)+d*h-k*h*(1-h)
    vs,fs,_,_=measure.marching_cubes(F,0,spacing=(vox,)*3); vs+=lo
    me=bpy.data.meshes.new("Corps"); me.from_pydata(vs.tolist(),[],fs[:,::-1].tolist()); me.update()
    o=bpy.data.objects.new("Corps",me); sc.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    m=o.modifiers.new("d","DECIMATE"); m.ratio=budget/len(fs); bpy.ops.object.modifier_apply(modifier="d")
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
    me=o.data; Q=np.array([v.co for v in me.vertices])
    noms=list(B); D=np.full((len(Q),len(noms)),9.)
    for oo,a,b,ra,rb,_ in C: i=noms.index(oo); D[:,i]=np.minimum(D[:,i],capsule(Q,a,b,ra,rb))
    tau=vox*2.2; W=np.exp(-(D-D.min(1,keepdims=True))/tau)
    for i,n in enumerate(noms):                    # une patte ne tire jamais la patte d'en face
        if n[-2:] in(".L",".R"): W[(Q[:,0]*(1 if n[-1]=="L" else -1))<0,i]=0
    idx=np.argsort(-W,1)[:,:4]; K=np.zeros_like(W); np.put_along_axis(K,idx,np.take_along_axis(W,idx,1),1); K/=K.sum(1,keepdims=True)
    dom=[noms[i] for i in K.argmax(1)]
    col=me.color_attributes.new("Couleur","FLOAT_COLOR","POINT")
    for i,p in enumerate(Q):
        n=noise.fractal(Vector(p*7),1,2,4); n2=noise.noise(Vector(p*38))
        c=peau(p,dom[i])*(1+.22*n+.12*n2)
        col.data[i].color=(*np.clip(c,0,1),1)
    for p in me.polygons: p.use_smooth=True
    mat=bpy.data.materials.new("Pelage"); mat.use_nodes=True; nt=mat.node_tree; bs=nt.nodes["Principled BSDF"]; bs.inputs["Roughness"].default_value=.9; bs.inputs["Specular IOR Level"].default_value=.15
    vn=nt.nodes.new("ShaderNodeVertexColor"); vn.layer_name="Couleur"; nt.links.new(vn.outputs[0],bs.inputs["Base Color"]); me.materials.append(mat)
    # armature
    arm=bpy.data.armatures.new(nom); ar=bpy.data.objects.new(nom,arm); sc.collection.objects.link(ar); bpy.context.view_layer.objects.active=ar
    bpy.ops.object.mode_set(mode="EDIT")
    for n,(par,a,b) in B.items():
        e=arm.edit_bones.new(n); e.head=a; e.tail=b
        if par: e.parent=arm.edit_bones[par]
    bpy.ops.object.mode_set(mode="OBJECT")
    def lier(obj,poids):
        for n in noms: obj.vertex_groups.new(name=n)
        for i,w in enumerate(poids):
            for n,v in w: obj.vertex_groups[n].add([i],float(v),"REPLACE")
        md=obj.modifiers.new("a","ARMATURE"); md.object=ar; obj.parent=ar
    lier(o,[[(noms[j],K[i,j]) for j in idx[i] if K[i,j]>.001] for i in range(len(Q))])
    def extra(nomo,verts,faces,os,couleur):
        m2=bpy.data.meshes.new(nomo); m2.from_pydata(verts,[],faces); m2.update()
        ca=m2.color_attributes.new("Couleur","FLOAT_COLOR","POINT")
        for i,v in enumerate(verts): ca.data[i].color=(*couleur(v),1)
        for p in m2.polygons: p.use_smooth=True
        m2.materials.append(mat); ob=bpy.data.objects.new(nomo,m2); sc.collection.objects.link(ob); lier(ob,[[(os,1)]]*len(verts))
    def tube(pts,r0,r1,sides=7):
        Vt=[];Ft=[]
        for i,p in enumerate(pts):
            d=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); a=d.orthogonal().normalized()
            if i: a=(prev-d*prev.dot(d)).normalized()
            prev=a; b=d.cross(a); r=r0+(r1-r0)*i/(len(pts)-1)
            Vt+=[p+(a*math.cos(k/sides*6.283)+b*math.sin(k/sides*6.283))*r for k in range(sides)]
        for i in range(len(pts)-1):
            for k in range(sides): x=i*sides+k; y=i*sides+(k+1)%sides; Ft.append((x,y,y+sides,x+sides))
        Ft.append(tuple((len(pts)-1)*sides+k for k in range(sides)))
        return Vt,Ft
    def courbe(ctrl,n=14):
        P0=[Vector(c) for c in ctrl]
        def bez(t):
            q=P0[:]
            while len(q)>1: q=[q[i].lerp(q[i+1],t) for i in range(len(q)-1)]
            return q[0]
        return [bez(i/(n-1)) for i in range(n)]
    for nomx,pos,r in X:
        if nomx=="oeil":
            for sx in (1,-1):
                bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r); bm.verts.ensure_lookup_table()
                vv=[Vector((pos[0]*sx,pos[1],pos[2]))+v.co for v in bm.verts]; ff=[[v.index for v in f.verts] for f in bm.faces]; bm.free()
                extra(f"Oeil{sx}",vv,ff,"tete",lambda v:(.006,.004,.003))
        if nomx=="criniere":
            Vt=[];Ft=[]
            for i in range(90):
                t=i/89; p=Vector((random.uniform(-.025,.025),-.36-.50*t,1.40+.26*t**.8+(.02 if t>.95 else 0)))
                d=Vector((random.uniform(-.05,.05),random.uniform(-.02,.05),random.uniform(.045,.075)))
                vv,ff=tube([p-Vector((0,0,.035)),p+d*.55,p+d+Vector((0,.025,-.015))],.017,.002,4); n=len(Vt); Vt+=vv; Ft+=[tuple(k+n for k in f) for f in ff]
            extra("Criniere",Vt,Ft,"cou",lambda v:tuple(lin("1C120C")*(1+.4*noise.noise(v*70))))
        if nomx=="oreille":
            contour=[(0,0,0),(.20,.05,.17),(.46,.20,.10),(.52,.27,-.22),(.40,.24,-.56),(.25,.13,-.78),(.12,.04,-.55),(.01,.01,-.38)]
            for sx in (1,-1):
                base=Vector((.40*sx,-1.40,3.14)); vv=[base+Vector((x*sx,y,z)) for x,y,z in contour]; c=sum(vv,Vector())/len(vv)+Vector((0,.055,0))
                n=len(vv); vv=vv+[c]+[v+Vector((0,.035,0)) for v in vv]+[c+Vector((0,.035,0))]
                ff=[]
                for i in range(n):
                    j=(i+1)%n; a=i; b=j; ff+= [(a,b,n),(b+n+1,a+n+1,2*n+1),(a,a+n+1,b+n+1,b)]
                if sx<0: ff=[f[::-1] for f in ff]
                extra(f"Oreille{'G' if sx>0 else 'D'}",vv,ff,"tete",lambda v:tuple(lin("5E544B")*(1+.2*noise.noise(v*9))))
        if nomx=="bois":
            for sx in (1,-1):
                Vt=[];Ft=[]
                def add(c,r0,r1):
                    vv,ff=tube(courbe([(p[0]*sx,p[1],p[2]) for p in c]),r0,r1,6); n=len(Vt); Vt.extend(vv); Ft.extend(tuple(i+n for i in f) for f in ff)
                add([(.045,-.65,1.58),(.20,-.52,1.86),(.38,-.42,2.05),(.30,-.50,2.34)],.028,.007)
                add([(.07,-.64,1.64),(.12,-.80,1.70),(.13,-.86,1.82)],.019,.004)
                add([(.20,-.53,1.84),(.30,-.68,1.94),(.31,-.70,2.08)],.018,.004)
                add([(.32,-.45,2.00),(.50,-.36,2.12),(.54,-.37,2.28)],.016,.004)
                extra(f"Bois{'G' if sx>0 else 'D'}",Vt,Ft,"tete",lambda v:tuple(lin("8E765A" if v.z<2.15 else "CDBB9A")*(1+.25*noise.noise(v*60))))
        if nomx=="defense":
            for sx in (1,-1):
                vv,ff=tube(courbe([(.27*sx,-1.86,2.42),(.40*sx,-2.25,1.30),(.44*sx,-2.85,1.02),(.40*sx,-3.40,1.28)],26),.092,.014,10)
                extra(f"Defense{'G' if sx>0 else 'D'}",vv,ff,"tete",lambda v:tuple(lin("D9CBA8")*(1+.2*noise.noise(v*14))))
    animer(nom,ar,B)
    bpy.context.view_layer.update()
    tri=sum(len(p.vertices)-2 for ob in sc.objects if ob.type=="MESH" for p in ob.data.polygons); print(nom,"triangles",tri)
    bpy.ops.wm.save_as_mainfile(filepath=f"{OUT}/{nom}.blend",compress=True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{nom}.glb",export_format="GLB",export_animation_mode="NLA_TRACKS")
    bpy.ops.export_scene.fbx(filepath=f"{OUT}/{nom}.fbx",colors_type="SRGB",add_leaf_bones=False)

X_=V(1,0,0)
def animer(nom,ar,B):
    lourd=nom=="elephant"; ar.animation_data_create(); sc=bpy.context.scene; sc.render.fps=24
    def qx(a): return Quaternion(X_,math.radians(a))       # + = l'extrémité basse part vers l'avant (-Y) est négatif
    def action(n,frames,fn):
        act=bpy.data.actions.new(n); ar.animation_data.action=act
        prev={}
        for f in range(frames+1):
            G,dz=fn(f/frames)
            for pb in ar.pose.bones:
                par=B[pb.name][0]; g=G.get(pb.name,Quaternion()); gp=G.get(par,Quaternion()) if par else Quaternion()
                R=pb.bone.matrix_local.to_quaternion(); q=R.inverted()@(gp.inverted()@g)@R
                if pb.name in prev: q.make_compatible(prev[pb.name])
                prev[pb.name]=q; pb.rotation_mode="QUATERNION"; pb.rotation_quaternion=q; pb.keyframe_insert("rotation_quaternion",frame=f+1)
                if pb.name=="bassin": pb.location=R.inverted()@V(0,0,dz); pb.keyframe_insert("location",frame=f+1)
        ar.animation_data.action=None
        tr=ar.animation_data.nla_tracks.new(); tr.name=n; s=tr.strips.new(n,1,act); s.name=n; tr.mute=True
        for pb in ar.pose.bones: pb.rotation_quaternion=Quaternion(); pb.location=(0,0,0)
    def monde(rel):           # angles relatifs au parent -> rotations dans le repère de l'animal
        G={}
        for n,(par,_,_) in B.items(): G[n]=(G[par] if par else Quaternion())@rel.get(n,Quaternion())
        return G
    def pas(t,off,amp,pli,duty):
        """angle de la patte : avant->arrière au sol, puis retour plié"""
        u=(t+off)%1
        if u<duty: return -amp+2*amp*(u/duty), 0.
        s=(u-duty)/(1-duty); e=s*s*(3-2*s); return amp-2*amp*e, math.sin(math.pi*s)*pli
    def allure(t,offs,amp,pli,duty,rebond,tang,cou):
        R={}
        for k,off in offs.items():
            pre,s=k.split("."); a,f=pas(t,off,amp*(1 if pre=="av" else .9),pli,duty)
            if pre=="av": R[f"av1.{s}"]=qx(a+f*.25); R[f"av2.{s}"]=qx(f*(.55 if lourd else 1)); R[f"av3.{s}"]=qx(f*(.35 if lourd else .7))
            else: R[f"ar1.{s}"]=qx(a-f*.35); R[f"ar2.{s}"]=qx(f*(.6 if lourd else .85)); R[f"ar3.{s}"]=qx(-f*(.25 if lourd else .45))
        tg=math.sin(t*4*math.pi)*tang
        R["bassin"]=qx(tg); R["torse"]=qx(-tg*.6); R["cou"]=qx(cou+math.sin(t*4*math.pi+1)*2.5); R["tete"]=qx(-cou*.5)
        R["queue"]=qx(8*math.sin(t*2*math.pi))
        if lourd: R["trompe1"]=qx(5*math.sin(t*2*math.pi)); R["trompe2"]=qx(7*math.sin(t*2*math.pi-.8)); R["trompe3"]=qx(9*math.sin(t*2*math.pi-1.6))
        return monde(R),abs(math.sin(t*2*math.pi))*rebond-rebond*.5
    marche={"ar.L":0,"av.L":.75,"ar.R":.5,"av.R":.25}
    action("Marche",56 if lourd else 30,lambda t:allure(t,marche,15 if lourd else 21,34 if lourd else 55,.64,.03 if lourd else .025,.8,0))
    if lourd: action("Fuite",34,lambda t:allure(t,marche,21,45,.52,.06,1.4,-6))
    else: action("Fuite",15,lambda t:allure(t,{"ar.L":0,"ar.R":.12,"av.L":.55,"av.R":.68},38,85,.38,.16,6.5,10))
    def repos(t):
        s=math.sin(t*2*math.pi)
        R={"cou":qx(2*s),"tete":Quaternion(V(0,0,1),math.radians(16*math.sin(t*2*math.pi)))@qx(-2*s),"queue":Quaternion(V(0,1,0),math.radians(14*math.sin(t*6*math.pi))),"torse":qx(.5*math.sin(t*8*math.pi))}
        if lourd: R.update({"trompe1":qx(6*s),"trompe2":qx(9*math.sin(t*4*math.pi)),"trompe3":qx(16*math.sin(t*4*math.pi-1))})
        return monde(R),0.
    action("Attente",120,repos)
    def broute(t):
        d=min(1,min(t,1-t)/.16); d=d*d*(3-2*d); m=math.sin(t*2*math.pi*9)*d
        R={"queue":Quaternion(V(0,1,0),math.radians(12*math.sin(t*10*math.pi)))}
        if lourd:           # la trompe arrache l'herbe puis la porte à la bouche
            h=max(0,math.sin(t*2*math.pi*2-1.2))*d
            R.update({"cou":qx(9*d),"tete":qx(8*d),"trompe1":qx(-6*d+30*h),"trompe2":qx(6*d+62*h),"trompe3":qx(-30*d*(1-h)+80*h)})
        else:
            R.update({"torse":qx(3*d),"cou":qx((122 if nom=="cheval" else 136)*d+2*m),"tete":qx((-64 if nom=="cheval" else -72)*d+4*m),"av1.L":qx(10*d),"av1.R":qx(-8*d)})
        return monde(R),0.
    action("Broute",168,broute)

for n in (sys.argv[1:] or ["cheval","cerf","elephant"]): construire(n)
