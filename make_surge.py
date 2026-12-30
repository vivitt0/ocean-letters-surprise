"""Render an original ocean-surge transition, with moving ripples and foam."""
import sys
import subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent / '.art-tools'))
import numpy as np
import imageio_ffmpeg
from PIL import Image

W, H, FPS, SECONDS = 1120, 630, 24, 2.4
N = round(FPS * SECONDS)
rng = np.random.default_rng(148)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
x, y = X / W, Y / H
tau = np.float32(np.pi * 2)

def noise_grid(w, h):
    return rng.uniform(-1, 1, (h, w)).astype(np.float32)

grids = [noise_grid(w,h) for w,h in [(9,7),(21,16),(48,35),(105,78),(230,170),(480,320)]]

def sample(grid, u, v):
    h,w = grid.shape
    a=u*w; b=v*h
    ix=np.floor(a).astype(np.int32); iy=np.floor(b).astype(np.int32)
    fx=a-ix; fy=b-iy
    fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy)
    return ((1-fx)*(1-fy)*grid[iy%h,ix%w] + fx*(1-fy)*grid[iy%h,(ix+1)%w]
            +(1-fx)*fy*grid[(iy+1)%h,ix%w] + fx*fy*grid[(iy+1)%h,(ix+1)%w]).astype(np.float32)

def smooth(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)

def render(i):
    t=i/(N-1)
    # The leading edge travels upward. Small eddies advect more slowly behind it.
    u=x+.045*t; v=y+.18*t
    broad=sample(grids[0],u,v)
    mid=sample(grids[1],u+.025*broad,v+.018*broad)
    fine=sample(grids[2],u+.024*mid,v+.018*broad)
    detail=sample(grids[3],u+.012*fine,v+.012*mid)
    grain=sample(grids[4],u+.006*detail,v+.008*fine)
    micro=sample(grids[5],u+.004*grain,v+.004*detail)
    front=1.24-1.48*t + .070*sample(grids[0],x*.85+t*.025, x*0+.31) \
          + .027*sample(grids[2],x*.8+t*.035,x*0+.53) + .012*fine
    d=y-front
    # Surface slopes at multiple scales create moving, broken sky reflections.
    warp=.045*broad+.018*mid+.009*fine
    height=(.52*np.sin(tau*(2.6*x+5.1*y+warp*4+t*.46))
          + .31*np.sin(tau*(-4.3*x+9.6*y+warp*7-t*.65))
          + .20*np.sin(tau*(8.7*x+17.5*y+warp*10+t*.83))
          + .12*np.sin(tau*(-15*x+31*y+warp*14-t*1.1))
          + .10*fine+.065*detail+.032*grain+.015*micro)
    dy,dx=np.gradient(height)
    nx=-dx*24; ny=-dy*30
    norm=np.sqrt(nx*nx+ny*ny+1)
    nx/=norm; ny/=norm; nz=1/norm
    diffuse=np.clip(nx*(-.24)+ny*(-.55)+nz*.72,0,1)
    # A broad sky reflection and a narrow sun glint.
    spec=np.clip(nx*(-.19)+ny*(-.40)+nz*.895,0,1)
    sheen=spec**12
    glint=spec**95
    depth=np.clip(.45+.32*broad+.12*mid,0,1)
    rgb=np.stack([5+10*diffuse+15*sheen+46*glint+depth*3,
                  27+27*diffuse+32*sheen+52*glint+depth*8,
                  38+31*diffuse+34*sheen+50*glint+depth*8],axis=-1)
    # The raised crest catches light, with lacy foam breaking into patches.
    ridge=np.exp(-((d-.015)/.047)**2)
    shoulder=np.exp(-np.maximum(d,0)*6.5)*smooth(-.035,.015,d)
    turbulence=.44*mid+.28*fine+.18*detail+.10*grain
    foam_field=turbulence + .54*ridge + .18*shoulder + .08*micro
    foam=smooth(.20,.51,foam_field)*np.clip(ridge*1.2+shoulder*.8,0,1)
    lace=(1-smooth(.025,.085,np.abs(turbulence-.02))) * shoulder * .34
    foam=np.clip(foam+lace,0,1)
    foam_rgb=np.stack([145+35*grain+22*micro,186+27*grain+18*micro,183+25*grain+18*micro],axis=-1)
    rgb=rgb*(1-foam[...,None])+foam_rgb*foam[...,None]
    lip=np.exp(-((d+.018)/.013)**2)*(.32+.18*grain)
    rgb=rgb*(1-lip[...,None])+np.array([154,198,193])*lip[...,None]
    # Dark water just ahead of the crest remains visible in the sweep.
    shade=1-.18*np.exp(-((d+.065)/.055)**2)
    rgb*=shade[...,None]
    return Image.fromarray(np.uint8(np.clip(rgb,0,255)),'RGB')

root=Path(__file__).parent
render(N//2).save(root/'ocean-surge-still.webp','WEBP',quality=88)
cmd=[imageio_ffmpeg.get_ffmpeg_exe(),'-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}',
     '-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','medium','-crf','22',
     '-pix_fmt','yuv420p','-movflags','+faststart',str(root/'ocean-surge.mp4')]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
for i in range(N):
    p.stdin.write(render(i).tobytes())
p.stdin.close()
if p.wait(): raise RuntimeError('Video encoding failed')
print('Rendered',N,'frames')
