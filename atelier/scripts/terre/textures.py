# Textures de la Terre à partir des vraies côtes (Natural Earth, domaine public) ; climat et relief peints en code.
import json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
def masque(fich, W, H, lon0, lon1, lat0, lat1, ss=2):
    d=json.load(open(fich)); im=Image.new('L',(W*ss,H*ss),0); dr=ImageDraw.Draw(im)
    feats=d['features'] if 'features' in d else [d]
    px=lambda lo,la:((lo-lon0)/(lon1-lon0)*W*ss,(lat1-la)/(lat1-lat0)*H*ss)
    for f in feats:
        g=f['geometry']; polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        for poly in polys:
            for k,ring in enumerate(poly):
                a=np.array(ring,float); lo=np.degrees(np.unwrap(np.radians(a[:,0]))); la=a[:,1]
                if abs(lo[-1]-lo[0])>180:   # l'Antarctique fait le tour du globe
                    lo=np.append(lo,[lo[-1],lo[0]]); la=np.append(la,[-90,-90])
                for dec in (-360,0,360):
                    if lo.max()+dec<lon0 or lo.min()+dec>lon1: continue
                    dr.polygon([px(x+dec,y) for x,y in zip(lo,la)],fill=255 if k==0 else 0)
    return np.asarray(im.resize((W,H),Image.LANCZOS),float)/255
rng=np.random.default_rng(7)
TAB=rng.random((64,64,64))
def bruit(x,y,z):
    xi,yi,zi=(np.floor(v).astype(int) for v in (x,y,z)); u,v,w=(t-np.floor(t) for t in (x,y,z))
    u,v,w=(t*t*(3-2*t) for t in (u,v,w))
    c=lambda i,j,k:TAB[(xi+i)&63,(yi+j)&63,(zi+k)&63]
    l=lambda a,b,t:a+(b-a)*t
    return l(l(l(c(0,0,0),c(1,0,0),u),l(c(0,1,0),c(1,1,0),u),v),l(l(c(0,0,1),c(1,0,1),u),l(c(0,1,1),c(1,1,1),u),v),w)
def fbm(p,f,o=6):
    s=0;a=1;t=0
    for i in range(o): s=s+a*bruit(*(c*f+i*17.3 for c in p)); t+=a; a*=.55; f*=2.03
    return s/t
def sphere(W,H,lon0,lon1,lat0,lat1):
    lo=np.radians(lon0+(np.arange(W)+.5)/W*(lon1-lon0)); la=np.radians(lat1-(np.arange(H)+.5)/H*(lat1-lat0))
    lo,la=np.meshgrid(lo,la); return (np.cos(la)*np.cos(lo)+8,np.cos(la)*np.sin(lo)+8,np.sin(la)+8),np.degrees(lo),np.degrees(la)
ss=lambda a,b,t:np.clip((t-a)/(b-a),0,1)**2*(3-2*np.clip((t-a)/(b-a),0,1))
def mix(c,col,m): return c+(np.array(col,float)-c)*m[...,None]
# chaînes de montagnes (lon,lat) , largeur en degrés, hauteur
CHAINES=[([(73,35),(80,31),(88,28),(96,28),(100,30)],2.6,1.),([(78,37),(90,36),(100,35)],4.5,.75),([(44,37),(52,32),(58,28)],2,.55),([(40,43),(48,41)],1.2,.7),
 ([(6,45),(10,46.5),(15,47)],1.2,.75),([(-1,43),(2,42.5)],.7,.55),([(19,49),(26,45),(23,42)],1,.45),([(-8,31),(2,35),(9,36)],1.3,.5),([(37,13),(39,7),(35,-4),(34,-14),(29,-29)],2.4,.5),
 ([(-72,10),(-78,0),(-76,-10),(-68,-18),(-70,-32),(-73,-45),(-72,-53)],2.2,.95),([(-150,63),(-135,60),(-122,50),(-112,43),(-106,35),(-104,24),(-98,18)],3.5,.7),
 ([(-84,35),(-74,43),(-66,48)],1.6,.3),([(58,52),(60,66)],1.3,.3),([(85,50),(100,53),(118,50),(135,62),(160,66)],4,.4),([(7,61),(15,67),(22,69)],1.6,.45),([(146,-17),(150,-30),(147,-37)],1.6,.3)]
DESERTS=[(13,23,32,9),(47,22,12,8),(61,32,10,5),(66,42,13,5),(103,42,15,5),(84,39,9,4),(132,-25,15,8),(20,-24,8,8),(-70,-23,3,9),(-114,33,8,8),(72,27,4,4),(45,6,6,5),(-68,-44,4,8),(55,33,9,5)]
def peindre(nom,W,H,lon0,lon1,lat0,lat1,fich):
    terre=masque(fich,W,H,lon0,lon1,lat0,lat1); P,lo,la=sphere(W,H,lon0,lon1,lat0,lat1)
    dlon=lambda a,b:(a-b+180)%360-180
    wlo=lo+(fbm(P,9)-.5)*7; wla=la+(fbm(tuple(c+3.1 for c in P),9)-.5)*7
    alt=np.zeros_like(lo)
    for pts,l,h in CHAINES:
        d=np.full(lo.shape,1e9)
        for (a,b),(c,e) in zip(pts,pts[1:]):
            k=np.cos(np.radians((b+e)/2)); ax=dlon(wlo,a)*k; ay=wla-b; bx=dlon(c,a)*k; by=e-b
            t=np.clip((ax*bx+ay*by)/(bx*bx+by*by),0,1); d=np.minimum(d,np.hypot(ax-t*bx,ay-t*by))
        alt=np.maximum(alt,h*np.exp(-(d/(l*1.15))**2))
    crete=1-np.abs(fbm(P,38,5)*2-1); alt=alt*(.45+1.1*crete**3)+ss(.45,.85,fbm(P,5))*.12+(fbm(P,26,5)-.5)*.1
    alt=np.clip(alt,0,1.2)*ss(.3,.7,terre)
    sec=np.zeros_like(lo)
    for x,y,rx,ry in DESERTS:
        d=np.hypot(dlon(wlo,x)/rx,(wla-y)/ry); sec=np.maximum(sec,1-ss(.55,1.35,d))
    n1=fbm(P,7); n2=fbm(P,22); n3=fbm(P,70,4); al=np.abs(wla)
    c=np.zeros(lo.shape+(3,))+np.array((66,96,42.))
    c=mix(c,(98,112,52),ss(.4,.65,n2)); c=mix(c,(34,70,32),ss(.46,.62,n1))                        # prairies et forêts tempérées
    trop=1-ss(8,22,al+(n1-.5)*14); c=mix(c,(24,64,28),trop*ss(.3,.55,n2+.1))                      # forêt équatoriale
    sav=ss(7,13,al+(n2-.5)*10)*(1-ss(20,30,al)); c=mix(c,(133,122,66),sav*ss(.35,.6,n1))
    medit=ss(28,33,al)*(1-ss(40,45,al+(n2-.5)*6)); c=mix(c,(128,118,74),medit*ss(.4,.65,n2)*.8)
    boreal=ss(50,56,al+(n1-.5)*10); c=mix(c,(40,62,45),boreal*.9)
    toundra=ss(62,69,al+(n2-.5)*10); c=mix(c,(112,106,86),toundra)
    c=mix(c,(188,152,100),np.clip(sec*(1.15+(n2-.5)),0,1)); c=mix(c,(160,112,72),sec*ss(.52,.66,n1)); c=mix(c,(214,190,142),sec*ss(.55,.7,fbm(P,34)))
    c=mix(c,(112,92,70),ss(.28,.6,alt)*.85); c=mix(c,(146,136,122),ss(.6,.85,alt))
    neige=np.maximum(ss(.78,1.0,alt+(n3-.5)*.3)*(1-sec*.5), ss(71,77,al+(n1-.5)*12))
    gro=(np.abs(dlon(lo,-41)*.45)**2+(la-73)**2); neige=np.maximum(neige,(1-ss(70,150,gro+(n2-.5)*60))*(la>59))
    neige=np.maximum(neige,(la<-62)*1.)
    c=mix(c,(234,238,244),np.clip(neige,0,1))
    c*=(.84+.34*n3)[...,None]
    # relief ombré
    gy,gx=np.gradient(ndimage.gaussian_filter(alt,1.0)); k=W/(lon1-lon0)*360/4096
    omb=np.clip(1+(gx*.9+gy*.7)*7*k,.62,1.34); c*=omb[...,None]
    # mers : plateau clair près des côtes, abysses sombres
    lab,_=ndimage.label(terre>=.5); tailles=np.bincount(lab.ravel()); gros=(lab>0)&(tailles[lab]>(60 if W>3000 and lon1-lon0>100 else 15))
    dist=ndimage.distance_transform_edt(~gros)*(lon1-lon0)/W
    mer=mix(np.zeros_like(c)+np.array((7,26,58.)),(12,44,82),ss(.45,.65,fbm(P,4)))
    mer=mix(mer,(24,86,112),np.exp(-dist/1.1)); mer=mix(mer,(58,128,134),np.exp(-dist/.22))
    mer=mix(mer,(222,230,238),np.clip(ss(73,80,la+(n2-.5)*14)+ss(61,68,-la+(n2-.5)*10),0,1))
    out=mer+(c-mer)*terre[...,None]
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(nom+'.png')
    return terre,alt,out,P,lo,la
terre,alt,out,P,lo,la=peindre('terre_couleur',4096,2048,-180,180,-90,90,'land_50m.json')
# relief (normales) et masque d'eau pour le reflet du soleil
a=ndimage.gaussian_filter(alt,1.2); gy,gx=np.gradient(a); n=np.dstack([-gx*14,gy*14,np.ones_like(a)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(((n*.5+.5)*255).astype(np.uint8)).resize((2048,1024)).save('terre_normales.png')
Image.fromarray(((1-terre)*255).astype(np.uint8)).resize((2048,1024)).save('terre_eau.png')
Image.fromarray((np.clip(alt,0,1)*255).astype(np.uint8)).resize((2048,1024)).save('terre_hauteur.png')
# nuages : tourbillons et bandes selon la latitude
W,H=2048,1024; P,lo,la=sphere(W,H,-180,180,-90,90)
q=tuple(c+(fbm(tuple(v+i*5.7 for v in P),3.2,5)-.5)*.75 for i,c in enumerate(P))
n=fbm((q[0],q[1],(q[2]-8)*1.9+8),5.5,7); m=fbm(q,17,5)
bande=.07*np.exp(-((la-6)/7)**2)+.09*np.exp(-((np.abs(la)-52)/13)**2)-.09*np.exp(-((np.abs(la)-24)/10)**2)
nu=ss(.5,.72,n+bande+(m-.5)*.32)*(.55+.45*ss(.35,.65,m))
Image.fromarray((nu*255).astype(np.uint8)).save('terre_nuages.png')
# loupe sur la région : Europe de l'ouest, côtes au 1/10 000 000
peindre('region_couleur',2048,1792,-9,11,41,58.5,'land_10m.json')
print('ok')
