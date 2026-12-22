"""Pack what tools/restroom.py rendered into the sheets the game reads: python tools/pack_restroom.py OUT
The places of the pictures on each sheet are repeated in src/restroomart.js."""
import sys, os
from PIL import Image
OUT=sys.argv[1]; ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art')
def sheet(name,size,places,quality,alpha=85):
    s=Image.new('RGBA',size)
    for f,at in places: s.paste(Image.open(f'{OUT}/{f}.png').convert('RGBA'),at)
    p=f'{ART}/wc-{name}.webp'; s.save(p,quality=quality,alpha_quality=alpha,method=6); print(p,os.path.getsize(p)//1024,'KiB')
for n in range(3): sheet(f'room{n}',(2284,1244),[(f'wall-{n}',(0,0)),(f'pier-{n}',(1804,0)),(f'floor-{n}',(0,751)),(f'ceil-{n}',(0,980))],72)
IDS='floor egg slim box ball river latrine'.split()
sheet('fixtures',(1725,609),[(f'urinal-{u}',(i*225,0)) for i,u in enumerate(IDS)]+[('divider-0',(1575,0))],78)
for n in range(3): sheet(f'boss{n}',(2016,660),[(f'body{n}-{i:02d}',(i%8*252,i//8*330)) for i in range(16)],78)
sheet('heads',(1560,141),[(f'head-{i:02d}',(i*120,0)) for i in range(13)],84)
