(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 960, H = 540, WORLD = 2940;
  const $ = (id) => document.getElementById(id);
  const intro = $('intro'), message = $('message-overlay'), toastEl = $('toast');
  const platforms = [
    {x:0,y:450,w:390,h:120}, {x:470,y:450,w:350,h:120}, {x:900,y:450,w:300,h:120},
    {x:1320,y:450,w:310,h:120}, {x:1760,y:450,w:290,h:120}, {x:2180,y:450,w:290,h:120}, {x:2600,y:450,w:340,h:120},
    {x:350,y:377,w:115,h:13,ghost:true}, {x:438,y:325,w:112,h:13,ghost:true}, {x:555,y:379,w:120,h:13,ghost:true},
    {x:745,y:341,w:116,h:13,ghost:true}, {x:838,y:383,w:96,h:13,ghost:true}, {x:1110,y:380,w:118,h:13,ghost:true},
    {x:1210,y:326,w:112,h:13,ghost:true}, {x:1430,y:378,w:112,h:13,ghost:true}, {x:1600,y:337,w:114,h:13,ghost:true},
    {x:1710,y:382,w:112,h:13,ghost:true}, {x:1970,y:377,w:112,h:13,ghost:true}, {x:2072,y:324,w:115,h:13,ghost:true},
    {x:2370,y:379,w:112,h:13,ghost:true}, {x:2465,y:331,w:125,h:13,ghost:true},
  ];
  const shards = [
    {x:278,y:407,got:false}, {x:1118,y:337,got:false}, {x:1924,y:334,got:false}
  ];
  const wells = [{x:620,y:450},{x:1480,y:450},{x:2260,y:450}];
  const checkpoints = [{x:1030,active:false},{x:1810,active:false}];
  const hazards = [{x:683,w:45},{x:1495,w:42},{x:2295,w:42}];
  const sentries = [
    {x:1015,y:423,a:950,b:1150,speed:45,phase:0},
    {x:1885,y:423,a:1790,b:2005,speed:58,phase:2},
    {x:2670,y:423,a:2620,b:2845,speed:52,phase:1},
  ];
  const player = {x:70,y:404,vx:0,vy:0,w:25,h:46,grounded:false,facing:1,invul:0,health:3};
  const controls = {left:false,right:false,lantern:false,jump:false};
  let camera=0, charge=100, memory=0, running=false, finished=false, dead=false, time=0, toastTimer=0;
  let spawnX=70, worldLight=0, soundOn=false, audio=null;
  const stars = Array.from({length:95},(_,i)=>({x:(i*197+33)%WORLD,y:24+(i*83)%280,r:.5+((i*19)%12)/10,a:.2+((i*7)%7)/10,phase:i*1.7}));

  function tone(freq=440,duration=.16,type='sine',volume=.035){
    if(!soundOn)return;
    try{audio ||= new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch(_){/* audio is optional */}
  }
  function showToast(text){toastEl.textContent=text;toastEl.classList.add('show');toastTimer=2.3;}
  function setMessage(kicker,title,copy,button,icon,action){
    $('message-kicker').textContent=kicker;$('message-title').textContent=title;$('message-copy').textContent=copy;$('message-button').innerHTML=button+' <span>→</span>';$('message-icon').textContent=icon;
    $('message-button').onclick=action;message.classList.remove('hidden');running=false;
  }
  function begin(){intro.classList.add('hidden');message.classList.add('hidden');running=true;finished=false;dead=false;requestAnimationFrame(frame);}
  $('start-button').addEventListener('click',begin);
  $('sound-toggle').addEventListener('click',()=>{soundOn=!soundOn;$('sound-toggle').textContent=soundOn?'♫':'♩';if(soundOn)tone(660,.1);});
  $('message-button').addEventListener('click',begin);

  const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyE:'lantern',Space:'jump',ArrowUp:'jump',KeyW:'jump'};
  addEventListener('keydown',e=>{const c=keyMap[e.code];if(c){e.preventDefault();if(c==='jump'&&!controls.jump)controls.jump=true;else if(c!=='jump')controls[c]=true;}if(e.code==='KeyR'&&dead)restart();});
  addEventListener('keyup',e=>{const c=keyMap[e.code];if(c){if(c==='jump')controls.jump=false;else controls[c]=false;}});
  addEventListener('blur',()=>{controls.left=controls.right=controls.lantern=controls.jump=false;});
  document.querySelectorAll('.touch-button').forEach(button=>{
    const control=button.dataset.control;
    const press=e=>{e.preventDefault();button.classList.add('pressed');if(control==='jump')controls.jump=true;else controls[control]=true;try{button.setPointerCapture(e.pointerId)}catch(_){}};
    const release=e=>{e.preventDefault();button.classList.remove('pressed');if(control==='jump')controls.jump=false;else controls[control]=false;};
    button.addEventListener('pointerdown',press);button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
  });

  function restart(){player.x=70;player.y=404;player.vx=player.vy=0;player.health=3;player.invul=0;memory=0;charge=100;spawnX=70;shards.forEach(s=>s.got=false);checkpoints.forEach(c=>c.active=false);camera=0;dead=false;finished=false;message.classList.add('hidden');running=true;requestAnimationFrame(frame);}
  function hurt(){if(player.invul>0)return;player.health--;player.invul=1.5;tone(150,.3,'sawtooth',.045);$('hearts').textContent='♥ '.repeat(player.health).trim()+' · '.repeat(Math.max(0,3-player.health)).trim();if(player.health<=0){dead=true;setMessage('THE DARK TAKES YOU','Not the end of the sky.','The memories you found will be waiting. Take a breath, then try again.','TRY AGAIN','↺',restart);return;}player.x=spawnX;player.y=404;player.vx=player.vy=0;charge=Math.max(charge,48);showToast('THE LAST LIGHT HELD. KEEP GOING.');}
  function update(dt){time+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)toastEl.classList.remove('show');}
    const active=controls.lantern&&charge>0;
    if(active)charge=Math.max(0,charge-28*dt);else charge=Math.min(100,charge+15*dt);
    if(charge===0&&controls.lantern)showToast('LANTERN EMPTY · LET IT BREATHE');
    const accel=controls.left?-1:controls.right?1:0;
    if(accel){player.vx+=accel*1750*dt;player.vx=Math.max(-260,Math.min(260,player.vx));player.facing=accel;}
    else player.vx*=Math.pow(.001,dt);
    if(controls.jump&&player.grounded){player.vy=-590;player.grounded=false;tone(275,.09,'triangle',.018);}controls.jump=false;
    const oldBottom=player.y+player.h;player.vy=Math.min(850,player.vy+1420*dt);player.x+=player.vx*dt;player.x=Math.max(0,Math.min(WORLD-player.w,player.x));player.y+=player.vy*dt;player.grounded=false;
    for(const p of platforms){if(p.ghost&&!active)continue;if(player.vy>=0&&oldBottom<=p.y+3&&player.y+player.h>=p.y&&player.x+player.w>p.x&&player.x<p.x+p.w){player.y=p.y-player.h;player.vy=0;player.grounded=true;}}
    if(player.y>610)hurt();
    for(const h of hazards){if(player.x+player.w>h.x&&player.x<h.x+h.w&&player.y+player.h>448&&player.y+player.h<500)hurt();}
    for(const s of sentries){s.x=s.a+(s.b-s.a)*(0.5+0.5*Math.sin(time*s.speed/75+s.phase));if(player.invul<=0&&Math.abs((player.x+player.w/2)-s.x)<23&&Math.abs((player.y+player.h/2)-s.y)<32)hurt();}
    if(player.invul>0)player.invul-=dt;
    for(const shard of shards){if(!shard.got&&Math.hypot(player.x+player.w/2-shard.x,player.y+player.h/2-shard.y)<42){shard.got=true;memory++;tone(740,.2,'sine',.04);tone(990,.32,'sine',.025);showToast('STAR MEMORY RECOVERED');}}
    for(const well of wells){if(Math.abs(player.x+player.w/2-well.x)<48&&player.grounded&&charge<98){charge=Math.min(100,charge+38*dt);if(Math.floor(time*2)%4===0){} }}
    for(const cp of checkpoints){if(!cp.active&&player.x>cp.x){cp.active=true;spawnX=cp.x;showToast('WAYSTONE LIT · CHECKPOINT SET');tone(490,.25);}}
    if(player.x>2772){if(memory===3){finished=true;tone(680,.2);setTimeout(()=>{if(finished)setMessage('CHAPTER COMPLETE','The sky remembers.','Three lost stars have found their way home. The observatory wakes, and somewhere above, dawn begins.','PLAY AGAIN','✧',restart);},320);}else{player.x=2770;showToast(`THE GATE NEEDS ${3-memory} MORE STAR ${3-memory===1?'MEMORY':'MEMORIES'}`);}}
    camera=Math.max(0,Math.min(WORLD-W,camera+(player.x-315-camera)*Math.min(1,dt*4.2)));
    $('memory-count').textContent=memory;$('charge-fill').style.width=charge+'%';$('lantern-state').textContent=active?'REVEALING':charge<15?'LOW':'DORMANT';$('lantern-state').classList.toggle('active',active);
  }

  function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  function drawBackground(){
    const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#101d2c');g.addColorStop(.52,'#172d3a');g.addColorStop(1,'#0b1722');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // Soft distant moon and drowned skyline.
    let moon=ctx.createRadialGradient(690,145,3,690,145,150);moon.addColorStop(0,'#d7e1d080');moon.addColorStop(.12,'#c6d6d333');moon.addColorStop(1,'#c5d6d300');ctx.fillStyle=moon;ctx.fillRect(510,0,360,330);
    ctx.fillStyle='#192e3a';for(let i=0;i<17;i++){const wx=((i*181-camera*.2)%1350+1350)%1350;const h=95+(i*53)%155;ctx.fillRect(wx-20,330-h,38,h+90);ctx.fillRect(wx-27,330-h,52,5);if(i%3===0){ctx.beginPath();ctx.arc(wx,330-h,11,Math.PI,0);ctx.fill();}}
    ctx.fillStyle='#24404a55';ctx.beginPath();ctx.moveTo(0,370);for(let x=0;x<=W;x+=40)ctx.lineTo(x,350+Math.sin(x*.018+time*.24)*15);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.fill();
    for(const st of stars){const sx=((st.x-camera*.35)%WORLD+WORLD)%WORLD;const x=sx%W;if(x<0||x>W)continue;const tw=.6+.4*Math.sin(time*1.5+st.phase);ctx.globalAlpha=st.a*tw;ctx.fillStyle='#d9efdf';ctx.beginPath();ctx.arc(x,st.y,st.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
    // Subtle drifting motes.
    for(let i=0;i<17;i++){const x=((i*71-time*8-camera*.08)%W+W)%W;const y=180+(i*97)%260+Math.sin(time+i)*6;ctx.globalAlpha=.16;ctx.fillStyle='#b9e3dd';ctx.fillRect(x,y,2,2);}ctx.globalAlpha=1;
  }
  function drawArchitecture(){
    ctx.save();ctx.translate(-camera,0);
    // distant broken colonnades and arch ribs
    for(let i=0;i<7;i++){const x=120+i*430;ctx.fillStyle='#1d3943';ctx.fillRect(x,280,18,170);ctx.fillRect(x-9,275,37,8);ctx.fillStyle='#223d47';ctx.beginPath();ctx.arc(x+8,280,61,Math.PI,Math.PI*2);ctx.lineWidth=7;ctx.strokeStyle='#294752';ctx.stroke();ctx.fillRect(x-52,278,9,65);ctx.fillRect(x+58,278,9,65);}
    // Waterline, distant floating architecture.
    ctx.strokeStyle='#89b8b359';ctx.lineWidth=1;for(let i=0;i<4;i++){const yy=391+i*9;ctx.beginPath();ctx.moveTo(0,yy+Math.sin(time+i)*2);ctx.lineTo(WORLD,yy+Math.sin(time*.7+i)*2);ctx.stroke();}
    ctx.restore();
  }
  function drawWorld(active){
    ctx.save();ctx.translate(-camera,0);
    for(const p of platforms){if(p.ghost){if(active){ctx.save();ctx.shadowColor='#9ce8dc';ctx.shadowBlur=22;ctx.fillStyle='#8fe2d890';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle='#e2fff0';ctx.fillRect(p.x+4,p.y,p.w-8,2);ctx.restore();}else{ctx.fillStyle='#a5d9d51a';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle='#b2e8df39';ctx.setLineDash([5,8]);ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.setLineDash([]);}continue;}
      const fg=ctx.createLinearGradient(0,p.y,0,p.y+100);fg.addColorStop(0,'#3b5d60');fg.addColorStop(.1,'#28464e');fg.addColorStop(1,'#10232d');ctx.fillStyle=fg;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle='#97b9a886';ctx.fillRect(p.x,p.y,p.w,3);ctx.fillStyle='#07141c77';for(let i=0;i<p.w;i+=34)ctx.fillRect(p.x+i,p.y+15+(i%3)*6,18,2);
    }
    // Spike beds.
    for(const h of hazards){ctx.fillStyle='#d0837d';for(let x=h.x;x<h.x+h.w;x+=11){ctx.beginPath();ctx.moveTo(x,450);ctx.lineTo(x+5.5,435);ctx.lineTo(x+11,450);ctx.fill();}ctx.fillStyle='#a24d5b';ctx.fillRect(h.x,449,h.w,4);}
    // Recharge wells and their reflected rings.
    for(const well of wells){const pulse=.5+.5*Math.sin(time*2.7+well.x);ctx.save();ctx.globalAlpha=.45+.3*pulse;ctx.strokeStyle='#9de0ce';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(well.x,449,25+4*pulse,5,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#b5e8ce';ctx.shadowColor='#a9e7ce';ctx.shadowBlur=15;ctx.beginPath();ctx.arc(well.x,441,3+1.5*pulse,0,Math.PI*2);ctx.fill();ctx.restore();}
    // Waystones.
    for(const cp of checkpoints){const x=cp.x;ctx.fillStyle=cp.active?'#f0d39d':'#526c70';ctx.fillRect(x-8,406,16,44);ctx.fillRect(x-13,407,26,4);ctx.save();ctx.shadowColor=cp.active?'#ffd88a':'#a2bab4';ctx.shadowBlur=cp.active?22:8;ctx.fillStyle=cp.active?'#ffe9b7':'#9ab5ad';ctx.beginPath();ctx.arc(x,403,4,0,Math.PI*2);ctx.fill();ctx.restore();}
    // Sentry wisps.
    for(const s of sentries){ctx.save();const glow=ctx.createRadialGradient(s.x,s.y,2,s.x,s.y,26);glow.addColorStop(0,'#f7bba4aa');glow.addColorStop(1,'#f0788b00');ctx.fillStyle=glow;ctx.beginPath();ctx.arc(s.x,s.y,26,0,Math.PI*2);ctx.fill();ctx.fillStyle='#df9e9a';ctx.globalAlpha=.82;ctx.beginPath();ctx.ellipse(s.x,s.y,9,14+Math.sin(time*6+s.phase)*3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff0c8';ctx.fillRect(s.x-3,s.y-4,2,2);ctx.fillRect(s.x+2,s.y-4,2,2);ctx.restore();}
    // Star memories.
    for(const sh of shards){if(sh.got)continue;const bob=Math.sin(time*2.8+sh.x)*5;ctx.save();ctx.translate(sh.x,sh.y+bob);ctx.rotate(time*.45);ctx.shadowColor='#ffe4a3';ctx.shadowBlur=20;ctx.fillStyle='#ffdf9a';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(3,-3);ctx.lineTo(10,0);ctx.lineTo(3,3);ctx.lineTo(0,10);ctx.lineTo(-3,3);ctx.lineTo(-10,0);ctx.lineTo(-3,-3);ctx.closePath();ctx.fill();ctx.restore();ctx.beginPath();ctx.strokeStyle='#ffe2a044';ctx.arc(sh.x,sh.y+bob,16+Math.sin(time*2)*2,0,Math.PI*2);ctx.stroke();}
    // Observatory gate.
    const gx=2815;ctx.save();ctx.fillStyle='#132a35';ctx.fillRect(gx-34,320,68,130);ctx.strokeStyle=memory===3?'#ffe2a1':'#68818a';ctx.lineWidth=5;ctx.beginPath();ctx.arc(gx,344,39,Math.PI,Math.PI*2);ctx.stroke();ctx.fillRect(gx-40,342,8,108);ctx.fillRect(gx+32,342,8,108);ctx.save();ctx.shadowColor=memory===3?'#ffe0a2':'#9db3ae';ctx.shadowBlur=memory===3?28:10;ctx.fillStyle=memory===3?'#ffe6ad':'#819b9c';ctx.beginPath();ctx.arc(gx,374,11,0,Math.PI*2);ctx.fill();ctx.restore();for(let i=0;i<3;i++){ctx.fillStyle=i<memory?'#ffde98':'#536b70';ctx.beginPath();ctx.arc(gx-18+i*18,415,4,0,Math.PI*2);ctx.fill();}ctx.restore();
    // Player shadow and character.
    ctx.save();if(player.invul>0&&Math.floor(time*18)%2===0)ctx.globalAlpha=.35;
    const px=player.x,py=player.y;ctx.fillStyle='#06111799';ctx.beginPath();ctx.ellipse(px+player.w/2,450,18,4,0,0,Math.PI*2);ctx.fill();
    // trailing cloak
    ctx.fillStyle='#132c38';ctx.beginPath();ctx.moveTo(px+9,py+13);ctx.quadraticCurveTo(px-9-player.vx*.025,py+26,px+2,py+42);ctx.lineTo(px+20,py+38);ctx.lineTo(px+19,py+13);ctx.fill();
    ctx.fillStyle='#d7e0d2';ctx.beginPath();ctx.ellipse(px+14,py+10,7,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#263a3f';ctx.fillRect(px+8,py+17,12,16);ctx.fillStyle='#c2cdc1';ctx.fillRect(px+8,py+30,5,14);ctx.fillRect(px+16,py+30,5,14);
    ctx.fillStyle='#f9d793';ctx.shadowColor='#ffcf75';ctx.shadowBlur=active?28:13;ctx.beginPath();ctx.arc(px+(player.facing>0?24:4),py+19,active?5:3.5,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    if(active){const lg=ctx.createRadialGradient(px+player.w/2,py+23,4,px+player.w/2,py+23,145);lg.addColorStop(0,'#ffd98a27');lg.addColorStop(1,'#ffd98a00');ctx.fillStyle=lg;ctx.beginPath();ctx.arc(px+player.w/2,py+23,145,0,Math.PI*2);ctx.fill();}
    ctx.restore();ctx.restore();
  }
  function render(){drawBackground();drawArchitecture();const lit=controls.lantern&&charge>0;drawWorld(lit);}
  let last=0;
  function frame(ts){if(!running)return;const dt=Math.min(.033,(ts-last)/1000||.016);last=ts;update(dt);render();if(running)requestAnimationFrame(frame);}
  // Initial frame beneath the title card.
  render();
})();
