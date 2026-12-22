"""Pack what tools/critters.py rendered: python tools/pack_critters.py OUT
The frames are read back by src/dogart.js and src/pests.js."""
import sys, os
from PIL import Image
OUT=sys.argv[1]; ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art')
for name,n,cols,q in(('dog',11,4,78),('roach',8,8,82)):
    ims=[Image.open(f'{OUT}/{name}-{i:02d}.png').convert('RGBA') for i in range(n)]; w,h=ims[0].size
    s=Image.new('RGBA',(w*cols,h*-(-n//cols)))
    for i,m in enumerate(ims): s.paste(m,(i%cols*w,i//cols*h))
    p=f'{ART}/wc-{name}.webp'; s.save(p,quality=q,alpha_quality=80,method=6); print(p,(w,h),os.path.getsize(p)//1024,'KiB')
