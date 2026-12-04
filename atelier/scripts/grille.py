# La Terre en 180 x 90 cases de 2 degrés, pour l'Histoire du jour (lue par le moteur, identique partout)
import numpy as np
from PIL import Image
W,H,k=180,90,8
col=np.asarray(Image.open('terre_couleur.png').convert('RGB').resize((W*k,H*k),Image.BOX),float)
eau=np.asarray(Image.open('terre_eau.png').resize((W*k,H*k),Image.BOX),float)/255
alt=np.asarray(Image.open('terre_hauteur.png').resize((W*k,H*k),Image.BOX),float)/255
if eau[:k*4, :].mean()<.2 and eau[H*k//2, :].mean()<.4: eau=1-eau
out=[]
for j in range(H):
    la=90-(j+.5)*2
    for i in range(W):
        e=eau[j*k:(j+1)*k,i*k:(i+1)*k]; terre=e<.5
        if terre.mean()<.38: out.append('0'); continue
        r,g,b=col[j*k:(j+1)*k,i*k:(i+1)*k][terre].mean(0); h=alt[j*k:(j+1)*k,i*k:(i+1)*k][terre].mean(); L=(r+g+b)/3; a=abs(la)
        if L>185 or la<-60: c=1
        elif h>.5: c=8
        elif r>135 and r>g*1.12 and L>105: c=3
        elif a>60: c=2
        elif a<18 and g>r*1.05 and L<75: c=6
        elif a>48 or L<62: c=5
        elif r>g*.98: c=4
        else: c=7
        out.append(str(c))
s=''.join(out)
open('/home/claude/monde2/web/terre_grille.js','w').write('/* La Terre en 180 x 90 cases (script : grille.py). 0 mer, 1 glace, 2 toundra, 3 désert, 4 steppe et savane, 5 forêt, 6 jungle, 7 plaine fertile, 8 montagne */\nexport const LARG = 180, HAUT = 90;\nexport const GRILLE = "'+s+'";\n')
from collections import Counter; print(Counter(s), eau.mean())
col_=np.array([(14,34,66),(222,230,236),(128,122,104),(190,160,108),(142,132,74),(52,86,48),(30,70,34),(104,124,60),(122,108,92)],np.uint8)
Image.fromarray(col_[np.array([int(c) for c in s]).reshape(H,W)]).resize((W*5,H*5),Image.NEAREST).save('grille.png')
