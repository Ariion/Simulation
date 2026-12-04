cd /home/claude/homo
python3 vue.py homme anime Manger 1,25,80,115 -55 >/dev/null 2>&1
python3 vue.py homme anime Boire 1,60,80,110 -75 >/dev/null 2>&1
python3 vue.py homme anime Cueillette 12,36,57,110 -55 >/dev/null 2>&1
python3 vue.py homme anime Dormir 1,45,90,135 -10 >/dev/null 2>&1
python3 vue.py homme anime Affut 1,15,28,42 -75 >/dev/null 2>&1
python3 vue.py homme anime Lancer 1,25,41,52 -80 >/dev/null 2>&1
python3 vue.py homme anime Besoin 1,45,90,135 -45 >/dev/null 2>&1
python3 -c "
from PIL import Image, ImageDraw
n=['Manger','Boire','Cueillette','Dormir','Affut','Lancer','Besoin']
s=Image.new('RGB',(2880,1680),'white')
for i,a in enumerate(n):
    im=Image.open(f'v_homme_anime_{a}.png'); s.paste(im,((i%2)*1440,(i//2)*420)); ImageDraw.Draw(s).text(((i%2)*1440+8,(i//2)*420+8),a,fill='black')
s.resize((1920,1120)).save('v.png')"
