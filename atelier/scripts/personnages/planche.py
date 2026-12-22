import sys
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
PFX=sys.argv[3] if len(sys.argv)>3 else 'f'
from PIL import Image
ims=[Image.open(f'{PFX}_{n}.png') for n in sys.argv[2].split(',')]
H=720; ims=[i.resize((int(i.width*H/i.height),H)) for i in ims]
s=Image.new('RGB',(sum(i.width for i in ims),H)); x=0
for i in ims: s.paste(i,(x,0)); x+=i.width
s.save(sys.argv[1])
