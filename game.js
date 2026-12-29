(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const clockEl = document.getElementById('clock');
  const phaseEl = document.getElementById('phaseText');
  const phaseIcon = document.getElementById('phaseIcon');
  const toast = document.getElementById('toast');
  let W=0,H=0,DPR=1;
  let selected='grass', lastTime=0, dayTime=.22, toastTimer=0;
  let joy={x:0,y:0}, aiming={x:0,y:0};
  const player={x:-3,y:4,z:0,moveX:0,moveY:0};
  const SIZE=31, CX=SIZE/2, CY=SIZE/2;
  const extra = new Map();

  const colors={
    grass:'#76ad4c', grassTop:'#87bd55', dirt:'#7b5537', dirtDark:'#61412b',
    stone:'#8a928a', stoneDark:'#6f7873', sand:'#dccb91', sandDark:'#bba875',
    wood:'#936337', woodDark:'#68472a', leaf:'#4f963f', leafLight:'#65aa4d',
    roof:'#a6653e', roofDark:'#74452f', water:'#57a8c1', waterLight:'#82c5d3'
  };

  function hash(x,y){let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
  function terrain(x,y){
    const dx=x-CX, dy=y-CY, r=Math.sqrt(dx*dx+dy*dy);
    if(r>14.2+hash(x,y)*1.2)return -1;
    let h=Math.floor(1+Math.max(0,1-r/13)*2+hash(x,y)*1.15);
    if(r<3.8)h=Math.max(h,3);
    if(x>21&&x<27&&y>9&&y<15)h=3;
    return h;
  }
  const heights=[];
  for(let y=0;y<SIZE;y++){heights[y]=[];for(let x=0;x<SIZE;x++)heights[y][x]=terrain(x,y)}

  function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*DPR;canvas.height=H*DPR;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(DPR,0,0,DPR,0,0)}
  addEventListener('resize',resize);resize();

  function tileSize(){return Math.max(15,Math.min(24,W/55,H/31))}
  function iso(x,y,z){
    const s=tileSize(), cy=H*.43;
    return {x:W*.5+(x-y)*s*.98, y:cy+(x+y)*s*.49-z*s*.9};
  }

  function cube(x,y,z,w,h,type,alpha=1){
    const s=tileSize();
    const p=iso(x,y,z), pw=s*w*.98, ph=s*h*.49;
    const topY=p.y;
    ctx.globalAlpha=alpha;
    ctx.fillStyle=colors[type+'Top']||colors[type]||'#999';
    ctx.beginPath();ctx.moveTo(p.x,topY-s*.49);ctx.lineTo(p.x+pw,topY);ctx.lineTo(p.x,topY+s*.49);ctx.lineTo(p.x-pw,topY);ctx.closePath();ctx.fill();
    ctx.fillStyle=colors[type+'Dark']||shade(colors[type]||'#999',-.16);
    ctx.beginPath();ctx.moveTo(p.x-pw,topY);ctx.lineTo(p.x,topY+s*.49);ctx.lineTo(p.x,topY+s*.49+s*.9*h);ctx.lineTo(p.x-pw,topY+s*.9*h);ctx.closePath();ctx.fill();
    ctx.fillStyle=colors[type]||'#999';
    ctx.beginPath();ctx.moveTo(p.x,topY+s*.49);ctx.lineTo(p.x+pw,topY);ctx.lineTo(p.x+pw,topY+s*.9*h);ctx.lineTo(p.x,topY+s*.49+s*.9*h);ctx.closePath();ctx.fill();
    ctx.globalAlpha=1;
  }

  function shade(hex,amt){const n=parseInt(hex.slice(1),16),r=Math.max(0,Math.min(255,(n>>16)+255*amt)),g=Math.max(0,Math.min(255,((n>>8)&255)+255*amt)),b=Math.max(0,Math.min(255,(n&255)+255*amt));return `rgb(${r},${g},${b})`}

  function drawSky(){
    const night=dayTime<.18||dayTime>.82, dawn=dayTime>.72&&dayTime<.82, dusk=dayTime>.18&&dayTime<.28;
    let top=night?'#111d3b':dawn?'#e5a47e':'#63afd1', bot=night?'#1e2d50':dawn?'#f2c58f':'#b6d8d6';
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,top);sky.addColorStop(1,bot);ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    if(night){ctx.fillStyle='rgba(255,255,220,.8)';for(let i=0;i<75;i++){const x=(hash(i,3)*W),y=(hash(i,7)*H*.48);ctx.globalAlpha=.35+hash(i,9)*.65;ctx.fillRect(x,y,hash(i,11)>.8?2:1,1)}ctx.globalAlpha=1}
    const ang=(dayTime-.25)*Math.PI*2;
    const sx=W*.5+Math.cos(ang)*W*.58, sy=H*.28-Math.sin(ang)*H*.24;
    if(!night){ctx.fillStyle='#fff2ae';ctx.beginPath();ctx.arc(sx,sy,24,0,Math.PI*2);ctx.fill()}
    else{ctx.fillStyle='#dfe5c8';ctx.beginPath();ctx.arc(sx,sy,18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#111d3b';ctx.beginPath();ctx.arc(sx+7,sy-4,17,0,Math.PI*2);ctx.fill()}
  }

  function drawOcean(){
    const y=iso(CX+16,CY+16,0).y+45;ctx.fillStyle=nightAmount()<.45?'#4a91a8':'#65b2c4';ctx.fillRect(0,y,W,H-y);
    ctx.globalAlpha=.25;ctx.fillStyle='#d0ebdf';
    for(let i=0;i<18;i++){const yy=y+((i*31+performance.now()*.012)%Math.max(30,H-y));ctx.fillRect((i*137)%W,yy,70+(i%4)*18,2)}ctx.globalAlpha=1;
  }
  function nightAmount(){return dayTime<.22?.8:dayTime>.78?.8:0}

  function drawCloud(x,y,z,scale=1){ctx.save();ctx.globalAlpha=.58;ctx.fillStyle='#fff';const p=iso(x,y,z);ctx.beginPath();ctx.ellipse(p.x,p.y,28*scale,9*scale,0,0,Math.PI*2);ctx.ellipse(p.x+24*scale,p.y-5*scale,20*scale,10*scale,0,0,Math.PI*2);ctx.ellipse(p.x-25*scale,p.y-2*scale,19*scale,8*scale,0,0,Math.PI*2);ctx.fill();ctx.restore()}

  function drawTree(x,y,z){const s=tileSize();const p=iso(x,y,z);ctx.save();ctx.translate(p.x,p.y);cube(x,y,z,'grass','grass','wood');ctx.restore();}

  function keyFor(x,y){return x+','+y}

  function render(){
    drawSky();
    const items=[];
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const h=heights[y][x];if(h<0)continue;
      items.push({type:'tile',x,y,z:h,order:x+y});
    }
    for(let i=0;i<21;i++){const x=3+(i*7)%25,y=3+(i*11)%25,h=heights[y]?.[x];if(h&&h>0&&hash(i,2)>.62&&!(x>21&&x<28&&y>9&&y<16))items.push({type:'tree',x,y,z:h,order:x+y+.2})}
    items.push({type:'player',x:player.x,y:player.y,z:player.z,order:player.x+player.y+.5});
    items.push({type:'cabin',x:24,y:12,z:4,order:36});
    items.push({type:'lamp',x:20,y:12,z:4,order:33});
    items.sort((a,b)=>a.order-b.order);

    drawOcean();

    for(const it of items){
      if(it.type==='tile'){
        const r=Math.sqrt((it.x-CX)**2+(it.y-CY)**2);
        const type=r>12.8?'sand':it.z===1?'dirt':'grass';
        cube(it.x,it.y,it.z,1,1,type);
      }else if(it.type==='tree'){
        cube(it.x,it.y,it.z+1,1,1,'wood');cube(it.x,it.y,it.z+2,1,1,'wood');
        cube(it.x,it.y,it.z+3,1,.8,'leaf');cube(it.x-.7,it.y,it.z+3,1,.7,'leaf');cube(it.x+.7,it.y,it.z+3,1,.7,'leaf');cube(it.x,it.y-.7,it.z+3,1,.7,'leaf');cube(it.x,it.y+.7,it.z+3,1,.7,'leaf');
        cube(it.x,it.y,it.z+4,1,.5,'leafLight');
      }else if(it.type==='player'){
        const h=surfaceHeight(it.x,it.y);const p=iso(it.x,it.y,h+1.1);
        ctx.fillStyle='rgba(20,35,28,.25)';ctx.beginPath();ctx.ellipse(p.x,p.y+14,17,7,0,0,Math.PI*2);ctx.fill();
        cube(it.x,it.y,h+.3,1,1.15,'wood');
        cube(it.x,it.y,h+1.15,1,.85,'wood');
      }else if(it.type==='cabin')drawCabin(it.x,it.y,it.z);else if(it.type==='lamp')drawLamp(it.x,it.y,it.z);
    }

    const cloudX=5+(performance.now()*.0015)%24;
    drawCloud(cloudX,8,12,.8);
    drawCloud((cloudX+18)%31,18,15,.55);
  }

  function sMax(){return tileSize()*.98}

  function surfaceHeight(x,y){x=Math.round(x);y=Math.round(y);return heights[y]?.[x]??1}

  function drawCabin(x,y,z){
    for(let dx=-2;dx<=2;dx++)for(let dy=-1;dy<=2;dy++){
      if(dx===-2||dx===2||dy===-1||dy===2)cube(x+dx,y+dy,z,1,1,'wood');
    }
    // opening front
    cube(x,y+3,z,1,2,'wood');
    // roof pyramid-like slabs
    cube(x,y,z+2.2,4.2,.35,'roof');
    cube(x,y+1,z+2.65,3.4,.35,'roof');
    cube(x,y,z+3.05,2.4,.35,'roof');
  }

  function drawLamp(x,y,z){cube(x,y,z,1,.18,'wood');cube(x,y,z+.3,1,2,'wood');const p=iso(x,y,z+2.2);ctx.fillStyle=nightAmount()>.2?'#ffd68a':'#7eaa67';ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fill();}

  function update(dt){
    dayTime=(dayTime+dt/180)%1;
    const hours=Math.floor(dayTime*24), mins=Math.floor((dayTime*24-hours)*60);clockEl.textContent=`${String(hours).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
    const isNight=dayTime<.22||dayTime>.82;phaseEl.textContent=isNight?'NIGHTFALL':dayTime>.68?'SUNSET':'DAYLIGHT';phaseIcon.textContent=isNight?'☾':'☀';

    let mx=(joy.x||0)+(keys.d?1:0)-(keys.a?1:0), my=(joy.y||0)+(keys.s?1:0)-(keys.w?1:0);
    const len=Math.hypot(mx,my);if(len>1){mx/=len;my/=len}
    if(Math.abs(mx)+Math.abs(my)>.05){
      const nx=player.x+mx*dt*2.5, ny=player.y+my*dt*2.5;
      if(heights[Math.round(ny)]?.[Math.round(nx)]>=0){player.x=nx;player.y=ny}
      player.z=surfaceHeight(player.x,player.y);
    }
  }

  const keys={};addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true});
  addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false});

  function showToast(s){toast.textContent=s;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),1600)}

  document.querySelectorAll('.slot').forEach(btn=>btn.addEventListener('click',()=>{document.querySelector('.slot.active')?.classList.remove('active');btn.classList.add('active');selected=btn.dataset.block;showToast(btn.querySelector('.block').className.includes(selected)?`Selected ${selected} block`:'Block selected')}));
  document.querySelectorAll('.slot').forEach((b,i)=>addEventListener('keydown',e=>{if(e.key===String(i+1))b.click()}));

  canvas.addEventListener('pointermove',e=>{aiming.x=e.clientX;aiming.y=e.clientY});
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')placeOrBreak(e.clientX,e.clientY,false)});
  document.getElementById('placeBtn').addEventListener('pointerdown',()=>placeOrBreak(W*.5,H*.5,false));
  document.getElementById('breakBtn').addEventListener('pointerdown',()=>placeOrBreak(W*.5,H*.5,true));

  function placeOrBreak(px,py,breaking){
    let best=null,bestD=1e9;
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const h=surfaceHeight(x,y);if(h<0)continue;const p=iso(x,y,h+1);
      const d=Math.hypot(px-p.x,(py-p.y));if(d<bestD&&d<55){best={x,y,h};bestD=d}
    }
    if(!best)return;
    if(breaking){if(heights[best.y][best.x]>1&&!(best.x>21&&best.x<27&&best.y>9&&best.y<15))heights[best.y][best.x]--;showToast('Block removed')}else{heights[best.y][best.x]++;showToast(`${selected} block placed`)}
  }

  const joyEl=document.getElementById('joystick'),stick=document.getElementById('stick');let joyId=null;
  joyEl.addEventListener('pointerdown',e=>{joyId=e.pointerId;joyEl.setPointerCapture(e.pointerId);moveStick(e)});
  joyEl.addEventListener('pointermove',e=>{if(e.pointerId===joyId)moveStick(e)});
  joyEl.addEventListener('pointerup',e=>{if(e.pointerId===joyId){joyId=null;joy={x:0,y:0};stick.style.left='34px';stick.style.top='34px'}});
  function moveStick(e){const r=joyEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const l=Math.hypot(dx,dy);if(l>34){dx=dx/l*34;dy=dy/l*34}stick.style.left=(34+dx)+'px';stick.style.top=(34+dy)+'px';joy.x=dx/34;joy.y=dy/34}

  function loop(t){const dt=Math.min(.033,(t-lastTime)/1000||0);lastTime=t;update(dt);ctx.setTransform(DPR,0,0,DPR,0,0);render();requestAnimationFrame(loop)}
  requestAnimationFrame(loop);
})();
