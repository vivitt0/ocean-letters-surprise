(() => {
  const canvas = document.getElementById('ocean');
  const ctx = canvas.getContext('2d');
  const video = document.getElementById('oceanVideo');
  if(video){video.muted=true;video.defaultMuted=true;video.playsInline=true;}
  let videoReady = false, currentVideo = '', paused = false;
  if(video){
    video.addEventListener('loadeddata',()=>{videoReady=true;document.body.classList.add('film-ready');});
    video.addEventListener('error',()=>{videoReady=false;document.body.classList.remove('film-ready');});
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)video.play().catch(()=>{});
  }
  let w = 0, h = 0, depth = 0, mode = 'surface', last = 0, modeStarted = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let seed = 284;
  function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  const fish = Array.from({length: 29}, (_, i) => ({
    x: random(), y: .13 + random() * .66, size: i < 4 ? 44 + random()*34 : 8 + random()*25,
    speed: .007 + random()*.014, dir: random() > .25 ? 1 : -1, phase: random()*6.28
  }));
  const motes = Array.from({length: 125}, () => ({x:random(), y:random(), r:.4+random()*1.8, p:random()*6.28}));
  const sand = Array.from({length: 430}, () => ({x:random(), y:random(), r:random()*1.8}));
  function resize() {
    w = innerWidth; h = innerHeight;
    const d = Math.min(devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(w*d); canvas.height = Math.round(h*d);
    ctx.setTransform(d,0,0,d,0,0);
  }
  addEventListener('resize', resize); resize();
  window.oceanScene = {
    setPaused(value){
      paused=value;
      if(!video)return;
      if(value)video.pause();
      else if(!reduced.matches)video.play().catch(()=>{});
    },
    set(value) {
      if(mode!==value){mode=value;modeStarted=performance.now();}
      document.body.dataset.oceanMode=value;
      if(reduced.matches)requestAnimationFrame(frame);
    },
    setVideo(src){
      if(!video)return;
      const next=src||'ocean-loop.mp4';
      if(currentVideo===next)return;
      currentVideo=next;
      video.removeAttribute('src');
      video.querySelectorAll('source').forEach(s=>s.remove());
      video.src=next;video.load();
      if(!reduced.matches&&!paused)video.play().catch(()=>{});
    },
    get mode() { return mode; }
  };
  function drawFish(x,y,s,dir,t,p) {
    ctx.save(); ctx.translate(x,y); ctx.scale(dir*s,s);
    const wag = Math.sin(t*2+p)*.16;
    ctx.fillStyle = 'rgba(126,205,208,.56)';
    ctx.beginPath(); ctx.moveTo(-.65,0); ctx.quadraticCurveTo(-1.05,-.28+wag,-1.32,-.4+wag);
    ctx.quadraticCurveTo(-1.12,0,-1.32,.4+wag); ctx.quadraticCurveTo(-.98,.22,-.65,0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-.42,-.16); ctx.quadraticCurveTo(-.2,-.6,.15,-.26); ctx.lineTo(.3,-.12); ctx.fill();
    const g = ctx.createLinearGradient(0,-.3,0,.3);
    g.addColorStop(0,'#39798a'); g.addColorStop(.42,'#9bd7d5'); g.addColorStop(.7,'#64a5b2'); g.addColorStop(1,'#276778');
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(-.76,0);
    ctx.bezierCurveTo(-.25,-.43,.53,-.34,.82,-.01);
    ctx.bezierCurveTo(.52,.33,-.18,.39,-.76,0); ctx.fill();
    ctx.strokeStyle='rgba(15,66,78,.5)'; ctx.lineWidth=.025;
    ctx.beginPath(); ctx.arc(.39,0,.18,2.05,4.1); ctx.stroke();
    ctx.fillStyle='#123849'; ctx.beginPath(); ctx.arc(.61,-.07,.047,0,6.29); ctx.fill();
    ctx.fillStyle='rgba(195,235,226,.7)'; ctx.beginPath(); ctx.ellipse(-.08,.08,.21,.045,.35,0,6.29); ctx.fill();
    ctx.restore();
  }
  function frame(ms) {
    if(paused){ctx.clearRect(0,0,w,h);requestAnimationFrame(frame);return;}
    if (ms-last < 32 && !reduced.matches) { requestAnimationFrame(frame); return; }
    last=ms; const t = reduced.matches ? 0 : ms/1000*(document.body.classList.contains('gentle')?.35:1);
    const target = mode === 'floor' ? 1 : mode === 'deep' ? .72 : mode === 'end' ? .05 :
      Math.min(.72, .18 + scrollY / Math.max(innerHeight*5,1));
    depth += (target-depth)*.045;
    ctx.clearRect(0,0,w,h);
    if(videoReady){
      if(mode==='end'){
        const elapsed=reduced.matches?3:Math.max(0,(ms-modeStarted)/1000);
        for(let i=0;i<36;i++){
          const p=i*.618, x=w*(.5+Math.sin(p*8)*.36), y=((p*.19+elapsed*(.12+(i%4)*.018))%1.35-.15)*h;
          ctx.globalAlpha=.55;drawFish(x,y,(12+i%5*4)*Math.min(1,w/650),i%5===0?-1:1,t,p);
        }
        ctx.globalAlpha=1;
      }
      if(!reduced.matches)requestAnimationFrame(frame);
      return;
    }
    const bg=ctx.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,depth>.6?'#092c42':'#267d92');
    bg.addColorStop(.28,depth>.6?'#082338':'#135169');
    bg.addColorStop(.72,'#082638'); bg.addColorStop(1,'#041521');
    ctx.fillStyle=bg; ctx.fillRect(0,0,w,h);
    const glow=ctx.createRadialGradient(w*.42,0,0,w*.42,0,h*.8);
    glow.addColorStop(0,'rgba(174,243,224,'+(0.44-depth*.34)+')'); glow.addColorStop(1,'rgba(48,166,179,0)');
    ctx.fillStyle=glow; ctx.fillRect(0,0,w,h);
    ctx.save(); ctx.globalCompositeOperation='screen';
    for(let i=0;i<9;i++){
      const x=w*(.03+i*.105)+Math.sin(t*.12+i)*w*.014;
      const ray=ctx.createLinearGradient(x,0,x+w*.18,h*.78);
      ray.addColorStop(0,'rgba(144,236,220,'+(0.13-depth*.1)+')'); ray.addColorStop(1,'rgba(100,207,215,0)');
      ctx.fillStyle=ray; ctx.beginPath(); ctx.moveTo(x,0);ctx.lineTo(x+w*.026,0);
      ctx.lineTo(x+w*.33,h*.82);ctx.lineTo(x+w*.19,h*.82);ctx.fill();
    }
    ctx.restore();
    for (const f of fish) {
      const surge=mode==='end'&&!reduced.matches?Math.max(0,1-(ms-modeStarted)/2600):0;
      const x=(((f.x+t*f.speed*f.dir)%1.35+1.35)%1.35-.17)*w;
      const y=(f.y+Math.sin(t*.6+f.phase)*.015+surge*Math.sin(f.phase)*.3)*h;
      ctx.globalAlpha=.32+(f.size/100)*.48;
      drawFish(x,y,f.size*Math.min(1,w/700),f.dir,t,f.phase);
    }
    if(mode==='end'){
      const elapsed=reduced.matches?3:Math.max(0,(ms-modeStarted)/1000);
      for(let i=0;i<36;i++){
        const p=i*.618, x=w*(.5+Math.sin(p*8)*.34)+Math.sin(t*.6+i)*12;
        const y=((p*.19+elapsed*(.12+(i%4)*.018))%1.35-.15)*h;
        ctx.globalAlpha=.48;drawFish(x,y,(10+i%5*3)*Math.min(1,w/650),i%5===0?-1:1,t,p);
      }
      ctx.globalAlpha=1;
    }
    ctx.globalAlpha=1;
    for(const p of motes){
      const x=p.x*w+Math.sin(t*.3+p.p)*9, y=((p.y*h-t*(2+p.r*2))%h+h)%h;
      ctx.fillStyle='rgba(172,231,224,'+(.12+p.r*.1)+')';
      ctx.beginPath();ctx.arc(x,y,p.r,0,6.29);ctx.fill();
    }
    const floorAlpha=mode==='floor'?1:mode==='end'?0:Math.max(0,(depth-.48)*1.6);
    if(floorAlpha>0){
      ctx.globalAlpha=floorAlpha;
      const g=ctx.createLinearGradient(0,h*.76,0,h);
      g.addColorStop(0,'#607b78');g.addColorStop(.3,'#596d68');g.addColorStop(1,'#283f40');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,h*.83);
      for(let x=0;x<=w+12;x+=12)ctx.lineTo(x,h*.82+Math.sin(x*.009)*h*.025);
      ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
      for(const s of sand){const y=h*(.86+s.y*.14);ctx.fillStyle='rgba(190,202,170,.22)';ctx.fillRect(s.x*w,y,s.r*2,s.r*.6);}
      ctx.globalAlpha=1;
    }
    if(!reduced.matches) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  reduced.addEventListener('change',()=>requestAnimationFrame(frame));
})();
