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
    music:'', accent:'#9de7dc', motion:'normal', entries:[
      {id:uid(),date:'2025-01-01',title:'วันแรกที่ได้รู้จักกัน',text:'จุดเริ่มต้นของเรื่องราวเล็ก ๆ ของเรา',image:''},
      {id:uid(),date:'2025-02-14',title:'ความทรงจำที่อยากเก็บไว้',text:'อีกหนึ่งวันที่อยากให้ทะเลแห่งนี้จดจำ',image:''}
    ], gallery:[]
  });
  let drafts, selected, story, preview=false, current='lock', editor=false, musicOn=false, audio, synth, timer, audioContext;
  try { drafts=JSON.parse(localStorage.getItem(storageKey)||'[]'); if(!Array.isArray(drafts)) drafts=[]; } catch { drafts=[]; }
  function persist(){
    try { localStorage.setItem(storageKey,JSON.stringify(drafts)); status('บันทึกบนอุปกรณ์นี้แล้ว'); return true; }
    catch { status('พื้นที่จัดเก็บเต็มหรือไม่พร้อมใช้งาน กรุณาส่งออกสำรอง'); return false; }
  }
  function status(msg){ const el=document.getElementById('status'); if(el)el.textContent=msg; }
  function header(studio=false){
    return `<header class="topbar"><div class="brand"><span class="brandmark">${icon.wave}</span><div><div class="brandname">Ocean Letters</div><small>UNDERWATER STORIES</small></div></div><div class="tools">${studio?'':`<button class="quiet" id="sound" aria-label="เปิดหรือปิดเสียง">${icon.sound}<span>${musicOn?'ปิดเสียง':'เปิดเสียง'}</span></button>`}${studio?'<button class="quiet" id="home">หน้าหลัก</button>':(!location.hash.startsWith('#story=')&&!preview?'<button class="quiet" id="studio">จัดการเรื่อง</button>':'')}${preview?'<button class="quiet" id="backstudio">กลับไปแก้ไข</button>':''}</div></header>`;
  }
  function footer(){return '<footer class="foot"><span>OCEAN LETTERS</span><span>เรื่องราวที่ซ่อนอยู่ใต้ผิวน้ำ</span></footer>';}
  function mount(html){app.innerHTML='<div class="shell">'+html+'</div>'; bindCommon();}
  function bindCommon(){
    document.getElementById('sound')?.addEventListener('click',()=>{if(musicOn)stopMusic();else startMusic(); const b=document.getElementById('sound');if(b)b.innerHTML=icon.sound+'<span>'+(musicOn?'ปิดเสียง':'เปิดเสียง')+'</span>';});
    document.getElementById('studio')?.addEventListener('click',openEditor);
    document.getElementById('home')?.addEventListener('click',()=>{editor=false;preview=false;story=fresh();current='lock';render();});
    document.getElementById('backstudio')?.addEventListener('click',()=>{preview=false;openEditor();});
  }
  function stopMusic(){musicOn=false;if(audio){audio.pause();audio=null;}if(timer){clearInterval(timer);timer=null;}if(audioContext){audioContext.close().catch(()=>{});audioContext=null;}}
  function startMusic(){
    try{
      if(story?.music){audio=new Audio(story.music);audio.loop=true;audio.volume=.55;audio.play().then(()=>musicOn=true).catch(()=>{musicOn=false;});musicOn=true;return;}
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      audioContext=new AC();audioContext.resume();musicOn=true;
      const notes=[130.81,196,261.63,164.81,146.83,220,293.66,196];
      let n=0;
      const play=()=>{
        if(!audioContext)return;
        const a=audioContext, now=a.currentTime;
        [notes[n%notes.length],notes[(n+2)%notes.length]*2].forEach((f,i)=>{
          const o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.value=f;
          g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(i?.012:.028,now+.9);
          g.gain.exponentialRampToValueAtTime(.0001,now+3.8);o.connect(g);g.connect(a.destination);o.start(now);o.stop(now+4);
        });n++;
      };play();timer=setInterval(play,2200);
    }catch{musicOn=false;}
  }
  const bottle = `<svg viewBox="0 0 220 340" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs><linearGradient id="glass" x1="0" x2="1"><stop stop-color="#468997" stop-opacity=".65"/><stop offset=".25" stop-color="#bbf6e8" stop-opacity=".35"/><stop offset=".6" stop-color="#2b7386" stop-opacity=".25"/><stop offset=".9" stop-color="#a9efdf" stop-opacity=".7"/><stop offset="1" stop-color="#246378" stop-opacity=".8"/></linearGradient><linearGradient id="roll"><stop stop-color="#a58a63"/><stop offset=".3" stop-color="#f0d9a4"/><stop offset=".8" stop-color="#d8b67e"/><stop offset="1" stop-color="#8e6947"/></linearGradient></defs>
    <path d="M79 43h62v45c0 16 9 23 25 37 13 12 17 25 17 48v116q0 20-22 23H59q-22-3-22-23V173c0-23 4-36 17-48 16-14 25-21 25-37z" fill="url(#glass)" stroke="#a1e5dc" stroke-opacity=".7" stroke-width="3"/>
    <path d="M83 40l-4-24q31-10 62 0l-4 24z" fill="#a68864" stroke="#d3b590" stroke-width="2"/><rect x="74" y="37" width="72" height="13" rx="5" fill="#659a9c" stroke="#b5e6d9"/>
    <g transform="rotate(13 110 208)"><rect x="81" y="143" width="58" height="133" rx="10" fill="url(#roll)"/><ellipse cx="110" cy="145" rx="29" ry="10" fill="#e6c895"/><ellipse cx="110" cy="145" rx="17" ry="5" fill="#8b6948"/><path d="M82 211q28 9 56 0" fill="none" stroke="#79543a" stroke-width="5"/></g>
    <path d="M53 167q-3-23 19-41M52 180v92q0 15 12 19M91 56v32" fill="none" stroke="#d1fff0" stroke-opacity=".6" stroke-width="5" stroke-linecap="round"/>
    </svg>`;
  function render(){
    document.documentElement.style.setProperty('--accent',/^#[0-9a-f]{6}$/i.test(story.accent||'')?story.accent:'#9de7dc');
    document.body.classList.toggle('gentle',story.motion==='gentle');
    editor=false;window.oceanScene.set(current==='floor'||current==='letter'?'floor':current==='end'?'end':current==='lock'?'surface':'deep');
    if(current==='lock'){
      mount(header()+`<section class="hero"><div><div class="eyebrow">An underwater journey</div><h1>${esc(story.title).replace('ใต้ทะเล','<br><em>ใต้ทะเล').replace(/(ใต้ทะเล)(?!.*ใต้ทะเล)/,'$1</em>')}</h1><p class="lead">${esc(story.recipient)}<br>ดำดิ่งสู่เรื่องราวที่เก็บไว้ในทะเลแห่งความทรงจำ</p><div class="depthscale"><span class="depthline"></span> SURFACE · 00 M</div></div>
      <form class="card" id="gate"><div class="seal">${icon.lock}</div><h2>เปิดประตูสู่ทะเล</h2><p>ใส่รหัสที่ได้รับเพื่อเริ่มการเดินทางของคุณ</p><div class="field"><label for="pass">รหัสเข้าสู่เรื่องราว</label><input id="pass" type="password" autocomplete="off" required placeholder="กรอกรหัส"></div><div id="err" class="error" role="alert"></div><button class="primary wide">เริ่มดำดิ่ง <span>↓</span></button></form></section>`+footer());
      document.getElementById('gate').onsubmit=e=>{e.preventDefault();if(document.getElementById('pass').value!==story.code){document.getElementById('err').textContent='รหัสยังไม่ถูกต้อง ลองอีกครั้งนะ';return;}if(!musicOn)startMusic();go('timeline');};
    }else if(current==='timeline'){
      mount(header()+`<section class="scene"><div class="scenehead"><div class="eyebrow">01 / Memory dive</div><h1>เส้นทางของเรา</h1><p class="muted">เลื่อนลงไปทีละนิด เพื่อพบความทรงจำที่ซ่อนอยู่</p></div><div class="timeline">${story.entries.map(m=>`<article class="memory">${m.image?`<img src="${esc(m.image)}" alt="${esc(m.title)}" loading="lazy">`:''}<div class="date">${esc(m.date)}</div><h3>${esc(m.title)}</h3><p class="muted">${esc(m.text)}</p></article>`).join('')}</div><div class="center"><button class="primary" id="toGallery">ดำลงไปอีก ↓</button></div></section>`+footer());
      document.getElementById('toGallery').onclick=()=>go('gallery');
    }else if(current==='gallery'){
      const imgs=story.gallery.length?story.gallery:story.entries.filter(e=>e.image).map(e=>e.image);
      mount(header()+`<section class="scene"><div class="scenehead"><div class="eyebrow">02 / Tidal memories</div><h1>คลื่นแห่งความทรงจำ</h1><p class="muted">ภาพที่ค่อย ๆ ลอยกลับมาหาเรา</p></div><div class="gallery">${imgs.map((s,i)=>`<img src="${esc(s)}" alt="ความทรงจำที่ ${i+1}" loading="lazy">`).join('')}</div>
      <form class="card centerbox" id="dateform"><div class="eyebrow">A moment in time</div><h2>อยากให้วันไหนเป็นวันของเรา?</h2><p>ลองเลือกวัน เดือน ปี ที่คุณคิดว่าใช่</p><div class="field"><label for="guess">วันที่ของเรา</label><input id="guess" type="date" required></div><div class="error" id="err" role="alert"></div><button class="primary wide">ยืนยันวันที่</button></form></section>`+footer());
      document.getElementById('dateform').onsubmit=e=>{e.preventDefault();if(document.getElementById('guess').value!==story.answerDate){document.getElementById('err').textContent='ยังไม่ใช่วันนั้น ลองเลือกอีกครั้งนะ';return;}transition('floor');};
    }else if(current==='floor'){
      mount(header()+`<section class="scene center"><div class="scenehead"><div class="eyebrow">03 / Ocean floor</div><h1>ข้อความจากก้นทะเล</h1><p class="muted">มีบางอย่างรอให้คุณเปิดอยู่ตรงนี้</p></div><button class="bottle" id="openBottle" aria-label="เปิดขวดจดหมาย">${bottle}<span>แตะขวดเพื่อเปิดจดหมาย</span></button></section>`+footer());
      document.getElementById('openBottle').onclick=e=>{
        const b=e.currentTarget;b.classList.add('opening');b.disabled=true;
        setTimeout(()=>go('letter'),850);
      };
    }else if(current==='letter'){
      mount(header()+`<section class="scene"><article class="paper reveal"><div class="date" style="color:#725238">OCEAN LETTERS · ${esc(story.answerDate)}</div><h2>ถึงคนพิเศษ</h2><div>${esc(story.letter)}</div><div class="actions" style="margin-top:25px"><button class="primary" id="yes">เป็น</button><button class="outline" style="color:#392c28;border-color:#947b57" id="no">ไม่เป็น</button></div></article></section>`+footer());
      document.getElementById('yes').onclick=()=>transition('end');
      document.getElementById('no').onclick=()=>{document.getElementById('no').textContent='เป็น';setTimeout(()=>transition('end'),350);};
    }else{
      mount(header()+`<section class="hero center" style="display:flex;justify-content:center"><div class="reveal"><div class="eyebrow" style="justify-content:center">Back to the surface</div><h1 class="endtitle">${esc(story.ending)}</h1><p class="lead">ขอบคุณที่เดินทางผ่านทะเลแห่งความทรงจำด้วยกัน</p><button class="outline" id="again">เริ่มอีกครั้ง</button></div></section>`+footer());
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
  }
  function transition(s){const w=document.createElement('div');w.className='wave';document.body.append(w);setTimeout(()=>go(s),700);setTimeout(()=>w.remove(),1550);}
  function field(label,key,value,type='text',scope='story',index=0){
    const attrs=`data-key="${key}" data-scope="${scope}" data-index="${index}"`;
    return `<div class="field"><label>${esc(label)}${type==='area'?`<textarea ${attrs}>${esc(value)}</textarea>`:`<input type="${type}" ${attrs} value="${esc(value)}">`}</label></div>`;
  }
  function section(title,body){return `<section class="section"><h2>${title}</h2>${body}</section>`;}
  function chosen(){return drafts.find(d=>d.id===selected);}
  function openEditor(){
    stopMusic();editor=true;preview=false;window.oceanScene.set('surface');
    document.body.classList.remove('gentle');
    if(!drafts.length){drafts.push(fresh());persist();}
    if(!chosen())selected=drafts[0].id;
    const d=chosen();
    const entries=d.entries.map((m,i)=>`<div class="entry"><div class="row"><strong>ความทรงจำที่ ${i+1}</strong></div>
      ${field('วันที่','date',m.date,'date','entry',i)}${field('ชื่อเหตุการณ์','title',m.title,'text','entry',i)}
      ${field('คำบรรยาย','text',m.text,'area','entry',i)}
      ${m.image?`<img class="thumb" src="${esc(m.image)}" alt="รูปเหตุการณ์">`:''}
      <div class="field"><label>เลือกรูป<input type="file" accept="image/*" data-upload="entry" data-index="${i}"></label></div>
      <div class="row"><button class="outline" data-action="up" data-index="${i}" ${i===0?'disabled':''}>↑ เลื่อนขึ้น</button><button class="outline" data-action="down" data-index="${i}" ${i===d.entries.length-1?'disabled':''}>↓ เลื่อนลง</button>${m.image?`<button class="outline" data-action="clearimage" data-index="${i}">ลบรูป</button>`:''}<button class="outline danger" data-action="delentry" data-index="${i}">ลบเหตุการณ์</button></div></div>`).join('');
    mount(header(true)+`<div class="editor"><div class="eyebrow">Creator studio</div><h1>ห้องสร้างจดหมาย</h1><p class="muted">สร้างและปรับเรื่องราวของคุณได้จากมือถือหรือแท็บเล็ต</p>
      <div class="editorgrid"><aside class="card"><h2>เรื่องของฉัน</h2><button class="primary wide" data-action="new">+ สร้างเรื่องใหม่</button>
      ${drafts.map(x=>`<button class="draft ${x.id===selected?'active':''}" data-action="select" data-id="${esc(x.id)}">${esc(x.title||'เรื่องไม่มีชื่อ')}</button>`).join('')}
      <p class="small muted">ฉบับร่างเก็บในเบราว์เซอร์เครื่องนี้ ควรส่งออกสำรองไว้ด้วย</p>
      <label class="outline wide">นำเข้าไฟล์สำรอง<input class="hidden" type="file" accept=".json,application/json" id="import"></label></aside>
      <div class="card">
      ${section('รายละเอียดเรื่อง',field('ชื่อเรื่อง','title',d.title)+field('ข้อความถึงผู้รับ','recipient',d.recipient)+field('รหัสเข้าเรื่อง','code',d.code,'text'))}
      ${section('ไทม์ไลน์',entries+'<button class="outline wide" data-action="addentry">+ เพิ่มความทรงจำ</button>')}
      ${section('รูปที่ไหลมาตามคลื่น',d.gallery.map((s,i)=>`<div class="entry"><img class="thumb" src="${esc(s)}" alt="รูปคลื่น ${i+1}"><button class="outline danger" data-action="delgallery" data-index="${i}">ลบรูป</button></div>`).join('')+'<div class="field"><label>เพิ่มรูปจากเครื่อง<input type="file" accept="image/*" multiple data-upload="gallery"></label></div><p class="small muted">หากไม่มีรูปในส่วนนี้ ระบบจะใช้รูปจากไทม์ไลน์</p>')}
      ${section('วันที่และจดหมาย',field('วันที่คำตอบที่ถูกต้อง','answerDate',d.answerDate,'date')+field('ข้อความบนกระดาษ','letter',d.letter,'area')+field('ข้อความฉากจบ','ending',d.ending))}
      ${section('บรรยากาศ',field('สีเน้นของปุ่มและข้อความ','accent',d.accent||'#9de7dc','color')+`<div class="field"><label>การเคลื่อนไหว<select data-key="motion" data-scope="story"><option value="normal" ${d.motion!=='gentle'?'selected':''}>ปกติ</option><option value="gentle" ${d.motion==='gentle'?'selected':''}>เบาลง</option></select></label></div>`)}
      ${section('เพลงประกอบ','<p class="muted small">ค่าเริ่มต้นเป็นเสียงดนตรีบรรเลงที่สร้างในเบราว์เซอร์ หรือเลือกไฟล์เพลงที่คุณมีสิทธิ์ใช้</p><div class="field"><label>เลือกไฟล์เสียง<input type="file" accept="audio/*" data-upload="music"></label></div>'+(d.music?'<button class="outline" data-action="delmusic">ใช้เพลงเริ่มต้น</button>':''))}
      ${section('ดูตัวอย่างและแชร์',`<div class="row"><button class="primary" data-action="preview">ดูตัวอย่าง</button><button class="outline" data-action="share">สร้างลิงก์</button><button class="outline" data-action="export">สำรองไฟล์</button></div>
      <p class="notice">ลิงก์แบบพกพาจะบรรจุเนื้อหาและรหัสไว้ในลิงก์ ผู้ที่ได้ลิงก์อาจอ่านข้อมูลได้ ควรใช้กับข้อมูลที่ยอมรับความเสี่ยงนี้ได้ และหลีกเลี่ยงรูปจำนวนมากเพราะลิงก์จะยาวขึ้น</p>
      <div id="shareout"></div>`)}
      <div class="row"><button class="outline danger" data-action="deletedraft">ลบเรื่องนี้</button></div><div class="status" id="status" role="status">บันทึกบนอุปกรณ์นี้</div>
      </div></div></div>`);
    app.querySelectorAll('[data-key]').forEach(el=>el.addEventListener('input',()=>{
      const target=el.dataset.scope==='entry'?d.entries[+el.dataset.index]:d;
      target[el.dataset.key]=el.value;persist();
      if(el.dataset.key==='title'){const b=app.querySelector('.draft.active');if(b)b.textContent=el.value||'เรื่องไม่มีชื่อ';}
    }));
    app.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>action(b.dataset.action,b.dataset));
    app.querySelectorAll('[data-upload]').forEach(el=>el.onchange=()=>upload(el,d));
    document.getElementById('import').onchange=async e=>{
      try{const data=JSON.parse(await e.target.files[0].text());validate(data);data.id=uid();drafts.push(data);selected=data.id;persist();openEditor();}
      catch{status('นำเข้าไม่ได้ กรุณาเลือกไฟล์สำรองจาก Ocean Letters');}
    };
    window.scrollTo(0,0);
  }
  function validate(d){
    if(!d||typeof d.title!=='string'||typeof d.code!=='string'||!Array.isArray(d.entries)||!Array.isArray(d.gallery)||typeof d.answerDate!=='string'||typeof d.letter!=='string')throw Error('invalid');
    return d;
  }
  function action(name,data){
    const d=chosen(),i=+data.index;
    if(name==='new'){const n=fresh();drafts.push(n);selected=n.id;}
    else if(name==='select'){selected=data.id;}
    else if(name==='addentry'){d.entries.push({id:uid(),date:'',title:'ความทรงจำใหม่',text:'',image:''});}
    else if(name==='delentry'){d.entries.splice(i,1);}
    else if(name==='up'&&i>0){[d.entries[i-1],d.entries[i]]=[d.entries[i],d.entries[i-1]];}
    else if(name==='down'&&i<d.entries.length-1){[d.entries[i+1],d.entries[i]]=[d.entries[i],d.entries[i+1]];}
    else if(name==='clearimage'){d.entries[i].image='';}
    else if(name==='delgallery'){d.gallery.splice(i,1);}
    else if(name==='delmusic'){d.music='';}
    else if(name==='deletedraft'){if(!confirm('ลบเรื่องนี้ออกจากอุปกรณ์ใช่ไหม?'))return;drafts=drafts.filter(x=>x.id!==selected);selected=drafts[0]?.id;}
    else if(name==='preview'){if(!ready(d))return;story=structuredClone(d);preview=true;current='lock';render();window.scrollTo(0,0);return;}
    else if(name==='share'){if(ready(d))share(d);return;}
    else if(name==='export'){download(d);return;}
    persist();openEditor();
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
    const bitmap=await createImageBitmap(file);
    const scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    const c=document.createElement('canvas');c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale);
    c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();return c.toDataURL('image/jpeg',.74);
  }
  async function upload(el,d){
    try{
      const files=[...el.files];if(!files.length)return;
      status('กำลังเตรียมไฟล์…');
      if(el.dataset.upload==='music'){
        if(files[0].size>800000){status('ไฟล์เสียงเกิน 800 KB กรุณาเลือกไฟล์เล็กลงสำหรับลิงก์แบบพกพา');return;}
        d.music=await readFile(files[0]);
      }else{
        const imgs=await Promise.all(files.map(imageData));
        if(el.dataset.upload==='entry')d.entries[+el.dataset.index].image=imgs[0];else d.gallery.push(...imgs);
      }
      persist();openEditor();
    }catch{status('เปิดไฟล์นี้ไม่ได้ กรุณาลองไฟล์อื่น');}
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
    try{
      const payload=await encode(d);
      const url=new URL(location.href);url.search='';url.hash='story='+payload;
      out.innerHTML='<div class="field"><label>ลิงก์เรื่องราว<textarea class="linkfield" id="sharelink" readonly></textarea></label></div><button class="outline" id="copy">คัดลอกลิงก์</button><p class="notice" id="sharehint"></p>';
      document.getElementById('sharelink').value=url.href;
      document.getElementById('sharehint').textContent=(location.protocol==='file:'||['localhost','127.0.0.1'].includes(location.hostname)?'ลิงก์นี้ยังเป็นที่อยู่ในเครื่อง ต้องเผยแพร่ไฟล์เว็บบนโฮสต์ก่อนจึงจะส่งให้ผู้อื่นเปิดได้ ': '')+'ความยาว '+url.href.length.toLocaleString()+' ตัวอักษร ลิงก์ยาวมากอาจถูกแอปแชตตัด กรุณาทดลองเปิดจากอีกอุปกรณ์';
      document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url.href);status('คัดลอกลิงก์แล้ว');}catch{document.getElementById('sharelink').select();status('เลือกลิงก์แล้ว กรุณาคัดลอก');}};
    }catch{out.textContent='สร้างลิงก์ไม่ได้ กรุณาส่งออกสำรองแล้วลองใหม่';}
  }
  async function init(){
    if(location.hash.startsWith('#story=')){
      app.innerHTML='<div class="scene center"><p>กำลังเปิดเรื่องราวใต้ทะเล…</p></div>';
      try{story=await decode(location.hash.slice(7));current='lock';render();}
      catch{app.innerHTML='<div class="scene center"><h1>เปิดเรื่องราวไม่ได้</h1><p>ลิงก์อาจไม่ครบ หรือเบราว์เซอร์ไม่รองรับ กรุณาขอลิงก์อีกครั้ง</p></div>';}
    }else if(new URLSearchParams(location.search).has('studio'))openEditor();
    else{story=fresh();render();}
  }
  init();
})();
