(() => {
  const app = document.getElementById('app');
  const storageKey = 'ocean-letters-drafts-v1';
  const icon = {
    wave:'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 9c3-5 6 5 10 0s7 5 10 0M2 15c3-5 6 5 10 0s7 5 10 0"/></svg>',
    lock:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1"/></svg>',
    sound:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 9h4l5-5v16l-5-5H3zM16 8q5 4 0 8M19 5q8 7 0 14"/></svg>'
  };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
  const fresh = () => ({
    id:uid(), title:'จดหมายใต้ทะเลลึก', recipient:'ถึงคนพิเศษ', code:'1234',
    answerDate:'2027-02-14', letter:'ตั้งแต่วันที่เราได้รู้จักกัน ทุกช่วงเวลาค่อย ๆ กลายเป็นความทรงจำที่มีความหมาย\n\nอยากมีเธออยู่ในทุกเรื่องราวต่อจากนี้ มาเป็นแฟนกันไหม', ending:'ขอบคุณนะ',
    music:'', video:'', volume:55, slug:'memory-'+uid().replace(/[^a-z0-9]/gi,'').slice(0,8).toLowerCase(), accent:'#a8d9cc', motion:'normal',
    welcome:'ใส่รหัสที่ได้รับเพื่อเริ่มการเดินทางของคุณ', gateTitle:'เปิดประตูสู่ทะเล',
    timelineTitle:'เส้นทางของเรา', dateTitle:'อยากให้วันไหนเป็นวันของเรา?',
    dateHint:'ลองเลือกวัน เดือน ปี ที่คุณคิดว่าใช่', wrongDate:'ยังไม่ใช่วันนั้น ลองเลือกอีกครั้งนะ',
    letterTitle:'ถึงคนพิเศษ', yesLabel:'เป็น', noLabel:'ไม่เป็น', endText:'ขอบคุณที่เดินทางผ่านทะเลแห่งความทรงจำด้วยกัน', entries:[
      {id:uid(),date:'2025-01-01',title:'วันแรกที่ได้รู้จักกัน',text:'จุดเริ่มต้นของเรื่องราวเล็ก ๆ ของเรา',image:'ocean-poster.webp'},
      {id:uid(),date:'2025-02-14',title:'ความทรงจำที่อยากเก็บไว้',text:'อีกหนึ่งวันที่อยากให้ทะเลแห่งนี้จดจำ',image:'ocean-floor.webp'}
    ], gallery:[]
  });
  let drafts, selected, story, preview=false, current='lock', editor=false, musicOn=false, audio, synth, timer, audioContext, transitioning=false;
  try { drafts=JSON.parse(localStorage.getItem(storageKey)||'[]'); if(!Array.isArray(drafts)) drafts=[]; } catch { drafts=[]; }
  let db, saveQueue=Promise.resolve(), saveVersion=0, saveTimer;
  function openStore(){return new Promise((resolve,reject)=>{
    const r=indexedDB.open('ocean-letters-studio',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('drafts');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });}
  function readStore(){return new Promise((resolve,reject)=>{
    const r=db.transaction('drafts','readonly').objectStore('drafts').get('all');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });}
  function writeStore(value){return new Promise((resolve,reject)=>{
    const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put(value,'all');
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });}
  function persist(){
    if(db){
      const version=++saveVersion;clearTimeout(saveTimer);status('กำลังบันทึก…');
      saveTimer=setTimeout(()=>{
        const snapshot=structuredClone(drafts);
        saveQueue=saveQueue.catch(()=>{}).then(()=>writeStore(snapshot)).then(()=>{if(version===saveVersion)status('บันทึกบนอุปกรณ์นี้แล้ว');}).catch(()=>status('บันทึกไม่ได้ กรุณาสำรองไฟล์'));
      },350);
      return true;
    }
    try { localStorage.setItem(storageKey,JSON.stringify(drafts)); status('บันทึกบนอุปกรณ์นี้แล้ว'); return true; }
    catch { status('พื้นที่จัดเก็บเต็มหรือไม่พร้อมใช้งาน กรุณาส่งออกสำรอง'); return false; }
  }
  let toastTimer;
  function status(msg){
    const el=document.getElementById('status');if(el)el.textContent=msg;
    if(/ไม่ได้|เต็ม|เกิน|กรุณา|กำลังเตรียม/.test(msg)){
      let toast=document.getElementById('studioToast');
      if(!toast){toast=document.createElement('div');toast.id='studioToast';toast.className='studio-toast';toast.setAttribute('role','status');document.body.append(toast);}
      toast.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.remove(),4500);
    }
  }
  function header(studio=false){
    return `<header class="topbar"><div class="brand"><span class="brandmark">${icon.wave}</span><div><div class="brandname">Ocean Letters</div></div></div><div class="tools">${studio?'':`<button class="quiet" id="sound" aria-label="เปิดหรือปิดเสียง">${icon.sound}<span>${musicOn?'ปิดเสียง':'เปิดเสียง'}</span></button>`}${studio?'<button class="quiet" id="home">หน้าหลัก</button>':(!location.hash.startsWith('#story=')&&!new URLSearchParams(location.search).has('story')&&!preview?'<button class="quiet" id="studio">จัดการเรื่อง</button>':'')}${preview?'<button class="quiet" id="backstudio">กลับไปแก้ไข</button>':''}</div></header>`;
  }
  function footer(){return '<footer class="foot"><span>Ocean Letters</span></footer>';}
  function mount(html){app.innerHTML='<div class="shell">'+html+'</div>'; bindCommon();}
  function bindCommon(){
    document.getElementById('sound')?.addEventListener('click',()=>{if(musicOn)stopMusic();else startMusic(); const b=document.getElementById('sound');if(b)b.innerHTML=icon.sound+'<span>'+(musicOn?'ปิดเสียง':'เปิดเสียง')+'</span>';});
    document.getElementById('studio')?.addEventListener('click',enterStudio);
    document.getElementById('home')?.addEventListener('click',()=>{location.href=location.pathname;});
    document.getElementById('backstudio')?.addEventListener('click',()=>{preview=false;openEditor();});
  }
  function stopMusic(){musicOn=false;if(audio){audio.pause();audio=null;}if(timer){clearInterval(timer);timer=null;}if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}}
  function startMusic(){
    try{
      if(story?.music){audio=new Audio(story.music);audio.loop=true;audio.volume=Math.max(0,Math.min(1,(story.volume??55)/100));audio.play().then(()=>musicOn=true).catch(()=>{musicOn=false;const b=document.getElementById('sound');if(b)b.innerHTML=icon.sound+'<span>เปิดเสียง</span>';});musicOn=true;return;}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      audioContext=new AC();audioContext.resume();musicOn=true;
      const master=audioContext.createGain();master.gain.value=Math.max(0,Math.min(1,(story.volume??55)/100))*.48;master.connect(audioContext.destination);
      const chords=[[130.81,196,246.94,329.63],[110,164.81,196,261.63],[87.31,130.81,164.81,220],[98,146.83,196,246.94]];
      let n=0;
      const play=()=>{
        if(!audioContext)return;
        const a=audioContext, now=a.currentTime;
        const chord=chords[n%chords.length];
        chord.forEach((f,i)=>{
          const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;o.detune.value=i%2?2:-2;
          g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(i===0?.035:.012,now+1.1);
          g.gain.exponentialRampToValueAtTime(.0001,now+5.9);o.connect(g);g.connect(master);o.start(now);o.stop(now+6);
        });
        [chord[2]*2,chord[3]*2].forEach((f,i)=>{
          const t=now+.6+i*1.3,o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;
          g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.013,t+.08);g.gain.exponentialRampToValueAtTime(.0001,t+2.7);
          o.connect(g);g.connect(master);o.start(t);o.stop(t+2.8);
        });n++;
      };play();timer=setInterval(play,5200);
    }catch{musicOn=false;}
  }
  const bottle = `<svg viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><linearGradient id="glass" x1="0" x2="1"><stop stop-color="#468997" stop-opacity=".65"/><stop offset=".25" stop-color="#bbf6e8" stop-opacity=".25"/><stop offset=".6" stop-color="#2b7386" stop-opacity=".16"/><stop offset=".9" stop-color="#a9efdf" stop-opacity=".7"/><stop offset="1" stop-color="#246378" stop-opacity=".8"/></linearGradient><linearGradient id="roll"><stop stop-color="#a58a63"/><stop offset=".3" stop-color="#f0d9a4"/><stop offset=".8" stop-color="#d8b67e"/><stop offset="1" stop-color="#8e6947"/></linearGradient>
    <linearGradient id="glassShine" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#dbfff0" stop-opacity=".44"/><stop offset=".42" stop-color="#89cbbb" stop-opacity=".08"/><stop offset="1" stop-color="#0d3848" stop-opacity=".18"/></linearGradient></defs>
    <path d="M79 43h62v45c0 16 9 23 25 37 13 12 17 25 17 48v116q0 20-22 23H59q-22-3-22-23V173c0-23 4-36 17-48 16-14 25-21 25-37z" fill="url(#glass)" stroke="#a1e5dc" stroke-opacity=".7" stroke-width="3"/>
    <g class="cork"><path d="M83 40l-4-24q31-10 62 0l-4 24z" fill="#a68864" stroke="#d3b590" stroke-width="2"/>
    <g fill="#694b34" opacity=".55"><ellipse cx="90" cy="23" rx="3" ry="1"/><ellipse cx="106" cy="31" rx="2" ry="1.5"/><ellipse cx="126" cy="21" rx="3" ry="1"/><ellipse cx="133" cy="33" rx="2" ry="1"/></g></g>
    <rect x="74" y="37" width="72" height="13" rx="5" fill="#659a9c" stroke="#b5e6d9"/>
    <g class="scroll-roll" transform="rotate(13 110 208)"><rect x="81" y="143" width="58" height="133" rx="10" fill="url(#roll)"/><ellipse cx="110" cy="145" rx="29" ry="10" fill="#e6c895"/><ellipse cx="110" cy="145" rx="17" ry="5" fill="#8b6948"/><path d="M82 211q28 9 56 0" fill="none" stroke="#79543a" stroke-width="5"/></g>
    <path d="M53 167q-3-23 19-41M52 180v92q0 15 12 19M91 56v32" fill="none" stroke="#d1fff0" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/>
    <path d="M58 164 Q68 135 88 116 L99 53 L106 53 L96 120 Q76 151 73 196 L65 271 Q60 223 58 164Z" fill="url(#glassShine)"/>
    <path d="M157 143 Q171 156 170 185 L170 269 M64 299 Q105 306 158 298" fill="none" stroke="#b5e9d9" stroke-opacity=".42" stroke-width="2" stroke-linecap="round"/>
    <g fill="#c9f2df" opacity=".48"><circle cx="64" cy="151" r="2"/><circle cx="69" cy="140" r="1.2"/><circle cx="160" cy="220" r="1.6"/><circle cx="57" cy="240" r="1"/></g>
    </svg>`;
  const crab = `<svg viewBox="0 0 220 135" aria-hidden="true">
    <g stroke="#bd7054" stroke-width="7" stroke-linecap="round" fill="none">
      <path d="M75 80 43 75 25 98 M75 91 42 94 30 116 M82 101 58 109 51 125 M145 80 177 75 195 98 M145 91 178 94 190 116 M138 101 162 109 169 125"/>
      <path d="M75 72 46 53 41 38 M145 72 174 53 179 38"/>
    </g>
    <g class="claw" fill="#d88662" stroke="#914d3c" stroke-width="2">
      <path d="M41 47 Q16 43 18 22 L28 8 31 25 39 30 49 10 Q65 29 48 45 Z"/>
      <path d="M179 47 Q204 43 202 22 L192 8 189 25 181 30 171 10 Q155 29 172 45 Z"/>
    </g>
    <path d="M66 88 Q65 59 110 57 Q155 59 154 88 Q151 112 110 113 Q69 112 66 88" fill="#ca7958" stroke="#934b36" stroke-width="3"/>
    <path d="M84 70 82 52 M136 70 138 52" stroke="#c47b59" stroke-width="7" stroke-linecap="round"/>
    <g fill="#15262a"><circle cx="82" cy="51" r="6"/><circle cx="138" cy="51" r="6"/></g>
    <path d="M95 91 Q110 99 125 91" fill="none" stroke="#803f31" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
  function heroTitle(value){
    const i=String(value).indexOf('ใต้ทะเล');
    return i>0 ? esc(value.slice(0,i))+'<br><em>'+esc(value.slice(i))+'</em>' : esc(value);
  }
  function render(){
    document.body.classList.remove('studio-mode');window.oceanScene.setPaused(false);
    document.documentElement.style.setProperty('--accent',/^#[0-9a-f]{6}$/i.test(story.accent||'')?story.accent:'#9de7dc');
    document.body.classList.toggle('gentle',story.motion==='gentle');
    editor=false;window.oceanScene.setVideo(story.video||'');
    window.oceanScene.set(current==='floor'||current==='bottle'||current==='letter'?'floor':current==='end'||current==='quietend'?'end':current==='lock'?'surface':'deep');
    if(current==='lock'){
      mount(header()+`<section class="hero"><div class="hero-copy"><div class="eyebrow">ผิวน้ำ</div><h1>${heroTitle(story.title)}</h1><p class="lead">${esc(story.recipient)}<br>${esc(story.introText||'ดำดิ่งสู่เรื่องราวที่เก็บไว้ในทะเลแห่งความทรงจำ')}</p><div class="depthscale"><span class="depthline"></span> ระดับน้ำ · 0 เมตร</div></div>
      <form class="gate-panel" id="gate"><div class="gate-index"><span>01 / ENTRY</span>${icon.lock}</div><h2>${esc(story.gateTitle||'เปิดประตูสู่ทะเล')}</h2><p>${esc(story.welcome||'ใส่รหัสที่ได้รับเพื่อเริ่มการเดินทางของคุณ')}</p><div class="field"><label for="pass">รหัสเข้าสู่เรื่องราว</label><input id="pass" type="password" autocomplete="off" required placeholder="กรอกรหัส"></div><div id="err" class="error" role="alert"></div><button class="primary wide">เริ่มดำดิ่ง <span>↓</span></button></form></section>`+footer());
      document.getElementById('gate').onsubmit=e=>{e.preventDefault();if(document.getElementById('pass').value!==story.code){document.getElementById('err').textContent='รหัสยังไม่ถูกต้อง ลองอีกครั้งนะ';return;}if(!musicOn)startMusic();tide('timeline');};
    }else if(current==='timeline'){
      mount(header()+`<section class="scene"><div class="scenehead"><div class="eyebrow">ความทรงจำ</div><h1>${esc(story.timelineTitle||'เส้นทางของเรา')}</h1><p class="muted">${esc(story.timelineHint||'เลื่อนลงไปทีละนิด เพื่อพบความทรงจำที่ซ่อนอยู่')}</p></div><div class="timeline">${story.entries.map(m=>`<article class="memory">${m.image?`<img src="${esc(m.image)}" alt="${esc(m.title)}" loading="lazy">`:''}<div class="date">${esc(m.date)}</div><h3>${esc(m.title)}</h3><p class="muted">${esc(m.text)}</p></article>`).join('')}</div><div class="center"><button class="primary" id="toGallery">ดำลงไปอีก ↓</button></div></section>`+footer());
      document.getElementById('toGallery').onclick=()=>tide('gallery');
    }else if(current==='gallery'){
      const imgs=story.gallery.length?story.gallery:story.entries.filter(e=>e.image).map(e=>e.image);
      mount(header()+`<section class="scene center date-scene"><div class="scenehead"><div class="eyebrow">วันที่พิเศษ</div><h1>${esc(story.dateTitle||'อยากให้วันไหนเป็นวันของเรา?')}</h1><p class="muted">${esc(story.dateHint||'ลองเลือกวัน เดือน ปี ที่คุณคิดว่าใช่')}</p></div>
      <form class="card centerbox" id="dateform"><div class="field"><label for="guess">วันที่ของเรา</label><input id="guess" type="date" required></div><div class="error" id="err" role="alert"></div><button class="primary wide">ยืนยันวันที่</button></form><div id="crabScene" class="crab-scene" aria-hidden="true">${crab}</div></section>`+footer());
      document.getElementById('dateform').onsubmit=e=>{e.preventDefault();if(document.getElementById('guess').value!==story.answerDate){
        document.getElementById('err').textContent=story.wrongDate||'ยังไม่ใช่วันนั้น ลองเลือกอีกครั้งนะ';
        const c=document.getElementById('crabScene');c.classList.remove('appear');void c.offsetWidth;c.classList.add('appear');
        document.getElementById('dateform').classList.remove('pinched');void e.target.offsetWidth;e.target.classList.add('pinched');return;
      }tide('floor');};
    }else if(current==='floor'){
      mount(header()+`<section class="scene center floor-scene"><div class="scenehead"><div class="eyebrow">ก้นทะเล</div><h1>${esc(story.floorTitle||'ข้อความจากก้นทะเล')}</h1><p class="muted">${esc(story.floorHint||'มีบางอย่างรอให้คุณเปิดอยู่ตรงนี้')}</p></div><button class="bottle resting" id="openBottle" aria-label="หยิบขวดจดหมาย">${bottle}<span>${esc(story.bottleHint||'แตะที่ขวดเพื่อหยิบขึ้นมา')}</span></button></section>`+footer());
      document.getElementById('openBottle').onclick=e=>{
        go('bottle');
      };
    }else if(current==='bottle'){
      mount(header()+`<section class="scene center"><div class="scenehead"><div class="eyebrow">จดหมายในขวด</div><h1>ขวดจดหมาย</h1><p class="muted">แตะอีกครั้งเพื่อเปิดจดหมาย</p></div><button class="bottle held" id="openBottle" aria-label="เปิดขวดจดหมาย">${bottle}<span>เปิดจดหมาย</span></button></section>`+footer());
      document.getElementById('openBottle').onclick=e=>{e.currentTarget.classList.add('opening');e.currentTarget.disabled=true;setTimeout(()=>go('letter'),1250);};
    }else if(current==='letter'){
      mount(header()+`<section class="scene"><article class="paper reveal"><div class="date" style="color:#725238">OCEAN LETTERS · ${esc(story.answerDate)}</div><h2>${esc(story.letterTitle||'ถึงคนพิเศษ')}</h2><div>${esc(story.letter)}</div><div class="actions" style="margin-top:25px"><button class="primary" id="yes">${esc(story.yesLabel||'เป็น')}</button><button class="outline" style="color:#392c28;border-color:#947b57" id="no">${esc(story.noLabel||'ไม่เป็น')}</button></div><div id="choiceNote" role="status"></div></article></section>`+footer());
      document.getElementById('yes').onclick=()=>tide('end');
      document.getElementById('no').onclick=()=>{
        const b=document.getElementById('no');b.textContent=story.yesLabel||'เป็น';b.onclick=()=>tide('end');
        const note=document.getElementById('choiceNote');note.innerHTML='<p>ถ้าเปลี่ยนใจ ค่อยกดอีกครั้งได้นะ</p><button class="paper-link" id="finishQuiet">ขอจบการเดินทางตรงนี้</button>';
        document.getElementById('finishQuiet').onclick=()=>tide('quietend');
      };
    }else{
      mount(header()+`<section class="hero center" style="display:flex;justify-content:center"><div class="reveal"><div class="eyebrow" style="justify-content:center">กลับสู่ผิวน้ำ</div><h1 class="endtitle">${esc(current==='quietend'?'ขอบคุณที่แวะมานะ':story.ending)}</h1><p class="lead">${esc(current==='quietend'?'ขอให้มีวันที่ดีนะ':story.endText||'ขอบคุณที่เดินทางผ่านทะเลแห่งความทรงจำด้วยกัน')}</p><button class="outline" id="again">เริ่มอีกครั้ง</button></div></section>`+footer());
      document.getElementById('again').onclick=()=>go('lock');
    }
  }
  function go(s){
    current=s;render();window.scrollTo(0,0);
    if(s==='timeline'&&'IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const observer=new IntersectionObserver(items=>items.forEach(item=>{
        if(item.isIntersecting){item.target.classList.add('arrived');observer.unobserve(item.target);}
      }),{threshold:.12});
      document.querySelectorAll('.memory').forEach(el=>{el.classList.add('waiting');observer.observe(el);});
    }
    if(s==='timeline')updateDive();
  }
  function updateDive(){
    const line=document.querySelector('.timeline');if(!line)return;
    const rect=line.getBoundingClientRect();
    const progress=Math.max(0,Math.min(1,(innerHeight*.55-rect.top)/Math.max(rect.height,1)));
    line.style.setProperty('--progress',progress);
    document.body.style.setProperty('--dive',progress);
  }
  addEventListener('scroll',updateDive,{passive:true});addEventListener('resize',updateDive);
  function tide(s){
    if(transitioning)return;
    transitioning=true;
    document.querySelectorAll('.tide-overlay').forEach(el=>{
      const old=el.querySelector('#surgeVideo');
      if(old){old.pause();old.onplaying=null;old.className='';document.body.append(old);}
      el.remove();
    });
    const w=document.createElement('div');w.className='tide-overlay';w.setAttribute('aria-hidden','true');
    const images=story.gallery?.length?story.gallery:story.entries.filter(e=>e.image).map(e=>e.image);
    w.innerHTML=`<svg viewBox="0 0 1000 500" preserveAspectRatio="none"><defs>
      <linearGradient id="waterTint" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="#80b8b5"/><stop offset=".22" stop-color="#3e7c89"/><stop offset=".58" stop-color="#164054"/><stop offset="1" stop-color="#092436"/></linearGradient>
      </defs><path d="M0 160 Q190 20 400 155 T800 145 T1100 120 L1100 500 L0 500Z" fill="url(#waterTint)"/>
      <path d="M0 166 Q190 26 400 161 T800 151 T1100 126" fill="none" stroke="#b1d7c9" stroke-opacity=".45" stroke-width="2"/>
      <path d="M0 210 Q220 85 420 205 T850 180 T1100 160 L1100 500 L0 500Z" fill="#173e53" opacity=".55"/>
      <path d="M0 250 Q220 120 440 245 T850 220 T1100 205" fill="none" stroke="#7aa9ab" stroke-opacity=".28" stroke-width="2"/>
      </svg>`;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const surge=document.getElementById('surgeVideo');
    if(!reduced&&s!=='end'&&s!=='quietend'&&surge){
      surge.className='surge-film';w.prepend(surge);
      surge.currentTime=0;
      surge.onplaying=()=>{if(surge.parentElement===w)w.classList.add('has-surge');};
      surge.play().catch(()=>{});
    }
    if(s==='gallery')images.slice(0,8).forEach((src,i)=>{
      const img=document.createElement('img');img.src=src;img.alt='';img.style.setProperty('--i',i);img.style.setProperty('--row',i%3);w.append(img);
    });
    if(s==='end'||s==='quietend'){
      w.classList.add('surface-rise');
      for(let i=0;i<24;i++){
        const bubble=document.createElement('span');bubble.className='rise-bubble';
        bubble.style.setProperty('--i',i);bubble.style.setProperty('--size',(4+i%5*2)+'px');w.append(bubble);
      }
    }
    document.body.append(w);
    const filmed=surge?.parentElement===w;
    setTimeout(()=>{go(s);transitioning=false;},reduced?0:filmed?1200:850);
    setTimeout(()=>{
      if(surge?.parentElement===w){surge.pause();surge.onplaying=null;surge.className='';document.body.append(surge);}
      w.remove();
    },reduced?30:filmed?2500:1900);
  }
  function field(label,key,value,type='text',scope='story',index=0){
    const attrs=`data-key="${key}" data-scope="${scope}" data-index="${index}"`;
    return `<div class="field"><label>${esc(label)}${type==='area'?`<textarea ${attrs}>${esc(value)}</textarea>`:`<input type="${type}" ${attrs} value="${esc(value)}">`}</label></div>`;
  }
  const expanded=new Map();
  function section(title,body){
    const open=expanded.has(title)?expanded.get(title):['รายละเอียดเรื่อง','ดูตัวอย่างและเผยแพร่'].includes(title);
    return `<details class="section" data-section="${esc(title)}" ${open?'open':''}><summary>${title}</summary><div class="section-body">${body}</div></details>`;
  }
  function chosen(){return drafts.find(d=>d.id===selected);}
  async function enterStudio(){
    if(!db){try{db=await openStore();const saved=await readStore();if(Array.isArray(saved))drafts=saved;}catch{db=null;}}
    openEditor();
  }
  function openEditor(keepScroll=false){
    document.body.classList.add('studio-mode');window.oceanScene.setPaused(true);
    const previousScroll=keepScroll?window.scrollY:0;
    stopMusic();editor=true;preview=false;window.oceanScene.setVideo('');window.oceanScene.set('surface');
    document.body.classList.remove('gentle');
    if(!drafts.length){drafts.push(fresh());persist();}
    if(!chosen())selected=drafts[0].id;
    const d=chosen();
    if(!d.slug){d.slug='memory-'+String(d.id).replace(/[^a-z0-9]/gi,'').slice(0,8).toLowerCase();persist();}
    const entries=d.entries.map((m,i)=>`<div class="entry"><div class="row"><strong>ความทรงจำที่ ${i+1}</strong></div>
      ${field('วันที่','date',m.date,'date','entry',i)}${field('ชื่อเหตุการณ์','title',m.title,'text','entry',i)}
      ${field('คำบรรยาย','text',m.text,'area','entry',i)}
      ${m.image?`<img class="thumb" src="${esc(m.image)}" alt="รูปเหตุการณ์">`:''}
      <div class="field"><label>เลือกรูป<input type="file" accept="image/*" data-upload="entry" data-index="${i}"></label></div>
      <div class="row"><button class="outline" data-action="up" data-index="${i}" ${i===0?'disabled':''}>↑ เลื่อนขึ้น</button><button class="outline" data-action="down" data-index="${i}" ${i===d.entries.length-1?'disabled':''}>↓ เลื่อนลง</button>${m.image?`<button class="outline" data-action="clearimage" data-index="${i}">ลบรูป</button>`:''}<button class="outline danger" data-action="delentry" data-index="${i}">ลบเหตุการณ์</button></div></div>`).join('');
    mount(header(true)+`<div class="editor"><h1>ห้องสร้างจดหมาย</h1><p class="muted">สร้างและปรับเรื่องราวของคุณได้จากมือถือหรือแท็บเล็ต</p>
      <div class="studio-actions"><button class="primary" data-action="preview">ดูตัวอย่าง</button><button class="outline" data-action="share">เตรียมเผยแพร่</button></div>
      <div class="editorgrid"><aside class="card"><h2>เรื่องของฉัน</h2><button class="primary wide" data-action="new">+ สร้างเรื่องใหม่</button>
      ${drafts.map(x=>`<button class="draft ${x.id===selected?'active':''}" data-action="select" data-id="${esc(x.id)}">${esc(x.title||'เรื่องไม่มีชื่อ')}</button>`).join('')}
      <p class="small muted">ฉบับร่างเก็บในเบราว์เซอร์เครื่องนี้ ควรส่งออกสำรองไว้ด้วย</p>
      <label class="outline wide">นำเข้าไฟล์สำรอง<input class="hidden" type="file" accept=".json,application/json" id="import"></label>
      <form id="importPublished" class="published-import"><div class="field"><label>ลิงก์เรื่องที่เผยแพร่แล้ว<input id="publishedUrl" placeholder="?story=ชื่อเรื่อง" required></label></div><button class="outline wide">นำเข้าเรื่องจากเว็บ</button></form></aside>
      <div class="card">
      ${section('รายละเอียดเรื่อง',field('ชื่อเรื่อง','title',d.title)+field('ข้อความถึงผู้รับ','recipient',d.recipient)+field('รหัสเข้าเรื่อง','code',d.code,'text')+field('ชื่อท้ายลิงก์ (อังกฤษหรือตัวเลข)','slug',d.slug||'demo'))}
      ${section('ไทม์ไลน์',entries+'<button class="outline wide" data-action="addentry">+ เพิ่มความทรงจำ</button>')}
      ${section('รูปที่ไหลมาตามคลื่น',d.gallery.map((s,i)=>`<div class="entry"><img class="thumb" src="${esc(s)}" alt="รูปคลื่น ${i+1}"><button class="outline danger" data-action="delgallery" data-index="${i}">ลบรูป</button></div>`).join('')+'<div class="field"><label>เพิ่มรูปจากเครื่อง<input type="file" accept="image/*" multiple data-upload="gallery"></label></div><p class="small muted">หากไม่มีรูปในส่วนนี้ ระบบจะใช้รูปจากไทม์ไลน์</p>')}
      ${section('วันที่และจดหมาย',field('วันที่คำตอบที่ถูกต้อง','answerDate',d.answerDate,'date')+field('ข้อความบนกระดาษ','letter',d.letter,'area')+field('ข้อความฉากจบ','ending',d.ending))}
      ${section('ข้อความในแต่ละฉาก',field('หัวข้อหน้าเข้า','gateTitle',d.gateTitle||'เปิดประตูสู่ทะเล')+field('คำแนะนำหน้าเข้า','welcome',d.welcome||'ใส่รหัสที่ได้รับเพื่อเริ่มการเดินทางของคุณ')+field('หัวข้อไทม์ไลน์','timelineTitle',d.timelineTitle||'เส้นทางของเรา')+field('คำถามวันที่','dateTitle',d.dateTitle||'อยากให้วันไหนเป็นวันของเรา?')+field('คำแนะนำวันที่','dateHint',d.dateHint||'ลองเลือกวัน เดือน ปี ที่คุณคิดว่าใช่')+field('ข้อความเมื่อวันที่ผิด','wrongDate',d.wrongDate||'ยังไม่ใช่วันนั้น ลองอีกครั้งนะ')+field('คำขึ้นต้นจดหมาย','letterTitle',d.letterTitle||'ถึงคนพิเศษ')+field('ปุ่มตอบรับ','yesLabel',d.yesLabel||'เป็น')+field('ปุ่มปฏิเสธ','noLabel',d.noLabel||'ไม่เป็น')+field('คำบรรยายตอนจบ','endText',d.endText||'ขอบคุณที่เดินทางผ่านทะเลแห่งความทรงจำด้วยกัน','area'))}
      ${section('คำบรรยายฉากเพิ่มเติม',field('คำบรรยายหน้าเข้า','introText',d.introText||'ดำดิ่งสู่เรื่องราวที่เก็บไว้ในทะเลแห่งความทรงจำ')+field('คำแนะนำไทม์ไลน์','timelineHint',d.timelineHint||'เลื่อนลงไปทีละนิด เพื่อพบความทรงจำที่ซ่อนอยู่')+field('หัวข้อก้นทะเล','floorTitle',d.floorTitle||'ข้อความจากก้นทะเล')+field('คำบรรยายก้นทะเล','floorHint',d.floorHint||'มีบางอย่างรอให้คุณเปิดอยู่ตรงนี้')+field('คำแนะนำให้หยิบขวด','bottleHint',d.bottleHint||'แตะที่ขวดเพื่อหยิบขึ้นมา'))}
      ${section('บรรยากาศ',field('สีเน้นของปุ่มและข้อความ','accent',d.accent||'#a8d9cc','color')+`<div class="field"><label>การเคลื่อนไหว<select data-key="motion" data-scope="story"><option value="normal" ${d.motion!=='gentle'?'selected':''}>ปกติ</option><option value="gentle" ${d.motion==='gentle'?'selected':''}>เบาลง</option></select></label></div>
      <div class="field"><label>วิดีโอพื้นหลัง MP4<input type="file" accept="video/mp4" data-upload="video"></label></div>${d.video?'<button class="outline" data-action="delvideo">ใช้วิดีโอเริ่มต้น</button>':''}<p class="muted small">ใช้วิดีโอสั้นไม่เกิน 12 MB เพื่อให้เปิดบนมือถือได้คล่อง</p>`)}
      ${section('เพลงประกอบ',`<p class="muted small">เลือก MP3, M4A, WAV หรือไฟล์เสียงที่เบราว์เซอร์รองรับ</p>
      <div class="field"><label>${d.music?'เปลี่ยนไฟล์เสียง':'เลือกไฟล์เสียง'}<input type="file" accept=".mp3,.m4a,.wav,.aac,.ogg,audio/mpeg,audio/mp4,audio/wav,audio/*" data-upload="music"></label></div>
      <div id="musicFeedback" class="upload-feedback" role="status">${d.music?'เพิ่มเพลงแล้ว · '+esc(d.musicName||'ไฟล์เสียงที่บันทึกไว้'):'ยังใช้เพลงบรรเลงเริ่มต้น'}</div>
      ${d.music?`<audio class="audio-preview" controls preload="metadata" src="${esc(d.music)}"></audio><button class="outline" data-action="delmusic">ใช้เพลงเริ่มต้น</button>`:''}
      <p class="muted small">ไฟล์เสียงไม่เกิน 12 MiB และไฟล์เรื่องรวมไม่เกิน 24 MiB</p>`+field('ระดับเสียง 0 ถึง 100','volume',d.volume??55,'number'))}
      ${section('ดูตัวอย่างและเผยแพร่',`<div class="row"><button class="primary" data-action="preview">ดูตัวอย่าง</button><button class="outline" data-action="share">เตรียมเผยแพร่</button><button class="outline" data-action="export">สำรองไฟล์</button></div>
      <p class="notice">เตรียมไฟล์เรื่องราวแล้วอัปโหลดไปยัง GitHub Pages เพื่อใช้ลิงก์สั้น ไฟล์ที่เผยแพร่ในคลังสาธารณะจะมีรูป เพลง และรหัสอยู่ด้วย ผู้ที่เข้าถึงไฟล์ได้สามารถอ่านข้อมูลได้</p>
      <div id="shareout"></div>`)}
      <div class="row"><button class="outline danger" data-action="deletedraft">ลบเรื่องนี้</button></div><div class="status" id="status" role="status">บันทึกบนอุปกรณ์นี้</div>
      </div></div></div>`);
    app.querySelectorAll('[data-key]').forEach(el=>el.addEventListener('input',()=>{
      const target=el.dataset.scope==='entry'?d.entries[+el.dataset.index]:d;
      target[el.dataset.key]=el.value;persist();
      if(el.dataset.key==='title'){const b=app.querySelector('.draft.active');if(b)b.textContent=el.value||'เรื่องไม่มีชื่อ';}
    }));
    app.querySelectorAll('[data-section]').forEach(el=>el.addEventListener('toggle',()=>expanded.set(el.dataset.section,el.open)));
    app.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>action(b.dataset.action,b.dataset));
    app.querySelectorAll('[data-upload]').forEach(el=>el.onchange=()=>upload(el,d));
    app.querySelector('.audio-preview')?.addEventListener('error',()=>{
      const feedback=document.getElementById('musicFeedback');
      if(feedback)feedback.textContent='เบราว์เซอร์เล่นไฟล์นี้ไม่ได้ กรุณาเลือก MP3 หรือ M4A อีกครั้ง';
    });
    document.getElementById('import').onchange=async e=>{
      try{const data=JSON.parse(await e.target.files[0].text());validate(data);data.id=uid();drafts.push(data);selected=data.id;persist();openEditor();}
      catch{status('นำเข้าไม่ได้ กรุณาเลือกไฟล์สำรองจาก Ocean Letters');}
    };
    document.getElementById('importPublished').onsubmit=async e=>{
      e.preventDefault();
      try{
        const value=document.getElementById('publishedUrl').value.trim();
        const slug=value.includes('?')?new URL(value,location.href).searchParams.get('story'):value;
        if(!slug||!/^[a-z0-9][a-z0-9-]{0,47}$/.test(slug))throw Error('name');
        status('กำลังนำเข้าเรื่อง…');
        const response=await fetch('story-'+slug+'.json',{cache:'no-cache'});if(!response.ok)throw Error('missing');
        const data=validate(await response.json());data.id=uid();drafts.push(data);selected=data.id;persist();openEditor();
      }catch{status('นำเข้าไม่ได้ กรุณาตรวจลิงก์และลองอีกครั้ง');}
    };
    window.scrollTo(0,previousScroll);
  }
  function validate(d){
    if(!d||typeof d.title!=='string'||typeof d.code!=='string'||!Array.isArray(d.entries)||!Array.isArray(d.gallery)||typeof d.answerDate!=='string'||typeof d.letter!=='string')throw Error('invalid');
    return d;
  }
  function action(name,data){
    const d=chosen(),i=+data.index;
    if(name==='new'){const n=fresh();n.slug='memory-'+n.id.slice(0,8);drafts.push(n);selected=n.id;}
    else if(name==='select'){selected=data.id;}
    else if(name==='addentry'){d.entries.push({id:uid(),date:'',title:'ความทรงจำใหม่',text:'',image:''});}
    else if(name==='delentry'){d.entries.splice(i,1);}
    else if(name==='up'&&i>0){[d.entries[i-1],d.entries[i]]=[d.entries[i],d.entries[i-1]];}
    else if(name==='down'&&i<d.entries.length-1){[d.entries[i+1],d.entries[i]]=[d.entries[i],d.entries[i+1]];}
    else if(name==='clearimage'){d.entries[i].image='';}
    else if(name==='delgallery'){d.gallery.splice(i,1);}
    else if(name==='delmusic'){d.music='';d.musicName='';}
    else if(name==='delvideo'){d.video='';}
    else if(name==='deletedraft'){if(!confirm('ลบเรื่องนี้ออกจากอุปกรณ์ใช่ไหม?'))return;drafts=drafts.filter(x=>x.id!==selected);selected=drafts[0]?.id;}
    else if(name==='preview'){if(!ready(d))return;story=structuredClone(d);preview=true;current='lock';render();window.scrollTo(0,0);return;}
    else if(name==='share'){if(ready(d))share(d);return;}
    else if(name==='export'){download(d);return;}
    persist();openEditor(true);
  }
  function ready(d){
    if(!d.code.trim()||!d.title.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(d.answerDate)){status('กรุณาระบุชื่อเรื่อง รหัส และวันที่คำตอบให้ครบ');return false;}return true;
  }
  function download(d){
    const url=URL.createObjectURL(new Blob([JSON.stringify(d)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='ocean-letter.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function readFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
  async function imageData(file){
    let bitmap;
    try{bitmap=await createImageBitmap(file);}catch{
      const url=URL.createObjectURL(file);
      try{bitmap=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url;});}
      finally{URL.revokeObjectURL(url);}
    }
    const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    const c=document.createElement('canvas');c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale);
    c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close?.();return c.toDataURL('image/jpeg',.78);
  }
  async function upload(el,d){
    try{
      const files=[...el.files];if(!files.length)return;
      status('กำลังเตรียมไฟล์…');
      if(el.dataset.upload==='music'||el.dataset.upload==='video'){
        const feedback=el.dataset.upload==='music'?document.getElementById('musicFeedback'):null;
        const fail=message=>{if(feedback)feedback.textContent=message;status(message);el.value='';};
        if(files[0].size>12*1024*1024){fail('ไฟล์ใหญ่เกิน 12 MiB กรุณาเลือกไฟล์ที่เล็กลง');return;}
        if(feedback)feedback.textContent='กำลังอ่านไฟล์ '+files[0].name+'…';
        const data=await readFile(files[0]);
        if(el.dataset.upload==='music'){
          // Some mobile file providers supply an empty or generic MIME type.
          const ext=files[0].name.split('.').pop().toLowerCase();
          const types={mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',aac:'audio/aac',ogg:'audio/ogg'};
          d.music=data.replace(/^data:[^;]*;base64,/, 'data:'+(types[ext]||files[0].type||'audio/mpeg')+';base64,');
          d.musicName=files[0].name;
        }else d.video=data;
      }else{
        const imgs=await Promise.all(files.map(imageData));
        if(el.dataset.upload==='entry')d.entries[+el.dataset.index].image=imgs[0];else d.gallery.push(...imgs);
      }
      persist();openEditor(true);
    }catch{
      const message='อ่านไฟล์ไม่ได้ กรุณาดาวน์โหลดไฟล์ลงเครื่องแล้วเลือกอีกครั้ง';
      const feedback=document.getElementById('musicFeedback');if(feedback)feedback.textContent=message;
      status(message);el.value='';
    }
  }
  const to64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const from64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  async function encode(d){
    const raw=new TextEncoder().encode(JSON.stringify(d));
    if(typeof CompressionStream!=='undefined'){
      const stream=new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
      return 'z'+to64(new Uint8Array(await new Response(stream).arrayBuffer()));
    }
    return 'j'+to64(raw);
  }
  async function decode(s){
    let bytes=from64(s.slice(1));
    if(s[0]==='z'){
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    }else if(s[0]!=='j')throw Error('format');
    return validate(JSON.parse(new TextDecoder().decode(bytes)));
  }
  async function share(d){
    const out=document.getElementById('shareout');out.textContent='กำลังสร้างลิงก์…';
    const details=out.closest('details');if(details)details.open=true;
    out.scrollIntoView({behavior:'smooth',block:'start'});
    try{
      const slug=String(d.slug||'').trim().toLowerCase();
      if(!/^[a-z0-9][a-z0-9-]{0,47}$/.test(slug)){out.textContent='กรุณาตั้งชื่อท้ายลิงก์ด้วย a-z, 0-9 หรือขีดกลาง 1 ถึง 48 ตัว';return;}
      const json=JSON.stringify({...d,slug});
      if(new Blob([json]).size>24*1024*1024){out.textContent='ไฟล์เรื่องใหญ่เกิน 24 MB กรุณาลดจำนวนรูปหรือขนาดเพลงและวิดีโอ';return;}
      const base=location.hostname==='vivitt0.github.io'?location.origin+'/ocean-letters-surprise/':'https://vivitt0.github.io/ocean-letters-surprise/';
      const url=new URL(base);url.searchParams.set('story',slug);
      out.innerHTML=`<div class="publish-guide"><h3>เผยแพร่เรื่องราว</h3><ol>
        <li>ดาวน์โหลดไฟล์ <strong>story-${esc(slug)}.json</strong></li>
        <li>เปิด GitHub ลงชื่อเข้าใช้บัญชีเจ้าของเว็บ แล้วอัปโหลดไฟล์นี้ที่หน้าอัปโหลด กด Commit changes</li>
        <li>รอ GitHub Pages อัปเดต จากนั้นเปิดลิงก์ด้านล่างเพื่อตรวจสอบก่อนส่ง</li></ol>
        <div class="row"><button class="primary" id="downloadStory">ดาวน์โหลดไฟล์เรื่อง</button>
        <a class="outline" href="https://github.com/vivitt0/ocean-letters-surprise/upload/main" target="_blank" rel="noopener">เปิดหน้าอัปโหลด GitHub</a></div>
        <div class="field"><label>ลิงก์เรื่อง<input id="sharelink" readonly></label></div>
        <div class="row"><button class="outline" id="verifyPublish">ตรวจว่าเผยแพร่แล้ว</button><button class="outline" id="copy" disabled>คัดลอกลิงก์</button></div>
        <p class="upload-feedback" id="publishStatus" role="status">หลังอัปโหลดและรอเว็บอัปเดต ให้กดตรวจสอบก่อนคัดลอก</p>
        <p class="notice">หากแก้เรื่องเดิม ให้ใช้ชื่อท้ายลิงก์เดิมและอัปโหลดไฟล์ชื่อเดิมเพื่อแทนที่ ข้อมูลในไฟล์บน GitHub เป็นสาธารณะ</p>
        <button class="outline" id="portable">สร้างลิงก์พกพาสำหรับเรื่องขนาดเล็ก</button><p id="portableResult" class="notice" hidden></p></div>`;
      document.getElementById('sharelink').value=url.href;
      document.getElementById('downloadStory').onclick=()=>saveFile(json,'story-'+slug+'.json');
      document.getElementById('verifyPublish').onclick=async e=>{
        const button=e.currentTarget, message=document.getElementById('publishStatus'),copy=document.getElementById('copy');
        button.disabled=true;copy.disabled=true;message.textContent='กำลังตรวจสอบเรื่องบนเว็บ…';
        try{
          const publishedFile=new URL('story-'+slug+'.json',base);
          const response=await fetch(publishedFile.href,{cache:'no-store'});
          if(!response.ok)throw Error('not ready');
          const published=await response.json();
          if(JSON.stringify(published)!==json)throw Error('not current');
          message.textContent='พบเรื่องเวอร์ชันล่าสุดบนเว็บแล้ว คัดลอกลิงก์ส่งได้';copy.disabled=false;
        }catch{message.textContent='ยังไม่พบเวอร์ชันนี้ กรุณาตรวจการอัปโหลดและรอเว็บอัปเดต แล้วลองตรวจอีกครั้ง';}
        finally{button.disabled=false;}
      };
      document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url.href);status('คัดลอกลิงก์แล้ว');}catch{document.getElementById('sharelink').select();status('เลือกลิงก์แล้ว กรุณาคัดลอก');}};
      document.getElementById('portable').onclick=async()=>{
        const result=document.getElementById('portableResult');result.hidden=false;result.textContent='กำลังเตรียมลิงก์…';
        try{
          const payload=await encode(d), portable=new URL(base);portable.hash='story='+payload;
          if(portable.href.length>16000){result.textContent='เรื่องนี้ยาวเกินสำหรับลิงก์พกพา กรุณาใช้วิธีอัปโหลดไฟล์ หรือเอารูปและเพลงบางส่วนออก';return;}
          result.innerHTML='<label>ลิงก์พกพา<textarea class="linkfield" readonly></textarea></label><span>ลิงก์นี้มีข้อมูลเรื่องและรหัสอยู่ด้วย แอปแชตบางตัวอาจตัดลิงก์ยาว</span>';
          const box=result.querySelector('textarea');box.value=portable.href;box.focus();box.select();
        }catch{result.textContent='สร้างลิงก์พกพาไม่ได้ กรุณาใช้ไฟล์เรื่องราว';}
      };
    }catch{out.textContent='สร้างลิงก์ไม่ได้ กรุณาส่งออกสำรองแล้วลองใหม่';}
  }
  function saveFile(content,name){
    const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  async function init(){
    if(location.hash.startsWith('#story=')){
      app.innerHTML='<div class="scene center"><p>กำลังเปิดเรื่องราวใต้ทะเล…</p></div>';
      try{story=await decode(location.hash.slice(7));current='lock';render();}
      catch{app.innerHTML='<div class="scene center"><h1>เปิดเรื่องราวไม่ได้</h1><p>ลิงก์อาจไม่ครบ หรือเบราว์เซอร์ไม่รองรับ กรุณาขอลิงก์อีกครั้ง</p></div>';}
    }else if(new URLSearchParams(location.search).has('story')){
      const slug=new URLSearchParams(location.search).get('story');
      app.innerHTML='<div class="scene center"><p>กำลังเปิดเรื่องราวใต้ทะเล…</p></div>';
      try{
        if(!/^[a-z0-9][a-z0-9-]{0,47}$/.test(slug))throw Error('name');
        const response=await fetch('story-'+slug+'.json',{cache:'no-cache'});if(!response.ok)throw Error('missing');
        story=validate(await response.json());current='lock';render();
      }catch{app.innerHTML='<div class="scene center"><h1>ยังเปิดเรื่องนี้ไม่ได้</h1><p>กรุณาตรวจลิงก์ หรือรอให้เจ้าของเรื่องเผยแพร่ไฟล์แล้วลองอีกครั้ง</p></div>';}
    }else if(new URLSearchParams(location.search).has('studio')){
      await enterStudio();
    }
    else{story=fresh();render();}
  }
  init();
})();
