(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const hero=$('.hero'), stage=$('.stage'), origin=$('.portrait-origin');
  const cover=$('.cover'), intro=$('.intro'), a=$('.first'), b=$('.last'), front=$('.front'), meta=$('.meta');
  const header=$('.header'), brand=$('.brand'), progress=$('#progress'), motion=$('.motion');
  const portrait=$('.portrait'),reference=$('.source');
  let canvas=$('.bust');
  const sky=$('.sky').getContext('2d'), orbit=$('.orbit').getContext('2d'), trail=$('.trail').getContext('2d');
  if(!sky||!orbit||!trail)return;
  const sections=[...document.querySelectorAll('.project,#skills,#about,#contact')];
  // Keep the art tied to its section when projects are inserted or reordered.
  const symbolIds={toolbox:0,wazuh:1,'sign-in':2,skills:3,about:4,contact:5,'project-test':6};
  const symbols=sections.map(section=>symbolIds[section.id]??-1);
  const mobile=matchMedia('(max-width:760px)'), reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const TAU=Math.PI*2, sin=Math.sin, cos=Math.cos, clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
  const mix=(a,b,p)=>a+(b-a)*p, range=(v,start,end)=>clamp((v-start)/(end-start));
  const smooth=t=>t*t*(3-2*t), ramp=(v,b,e)=>smooth(range(v,b,e)), out=t=>1-(1-clamp(t))**3;
  const ease=(x,y,f,dt)=>mix(x,y,1-Math.exp(-f*dt));
  let seed=731;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let W=0,H=0,ratio=1,geom,stars=[],wave,shapes,docMax=0;
  let running=0,paused=reduce.matches,layoutDirty=true,positionsDirty=true,rows=[],lastScroll=-1,lastUpdate=0,clock=0;
  let y=0,track=0,wind=0,swirl=0,cx=0,cy=0,size=0,dx=0,dy=0;
  let hovered=-1,current=-1,previous=-1,changed=0,sectionPhase=0,entry=-5;
  let spin=0,drag=null,released=-3;
  const cursor={x:0,y:0,lastX:0,lastY:0,at:-10,live:false,visible:false,press:0,active:0};
  const head={x:0,y:0,vx:0,vy:0};
  const bursts=[],sparks=[];
  function surface(g,w,h,dpr){
    const c=g.canvas;
    c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
    g.setTransform(c.width/w,0,0,c.height/h,0,0);
  }
  function fit(){
    layoutDirty=false;positionsDirty=true;
    document.body.classList.add('measured');
    W=document.documentElement.clientWidth;H=window.innerHeight;
    if(!W||!H){geom=null;return}
    const small=mobile.matches, bar=header.offsetHeight;
    const home=origin.offsetWidth, startY=bar+origin.offsetTop;
    portrait.style.width=home+'px';
    const col=$('.chapters').getBoundingClientRect(), mark=brand.getBoundingClientRect();
    const end=small?bar+6:Math.min(808,col.left*1.025,(H-bar)*.91);
    const ey=small?bar/2:bar+(H-bar)*.475;
    geom={small,bar,home,startY,end,ex:small?mark.left+mark.width/2:col.left*.5,ey,
      distance:small?home*.74:Math.max(1,hero.offsetHeight-stage.offsetHeight)};
    const res=Math.min(1.55,devicePixelRatio||1);
    ratio=Math.min(res,Math.max(1,1510/W),1.25);
    surface(sky,W,H,Math.min(1,1620/W));surface(trail,W,H,ratio);surface(orbit,small?1:W,small?1:H,ratio);
    const count=Math.min(545,Math.floor(W*H/1850));
    stars=Array.from({length:count},()=>({x:W*random(),y:H*random(),z:.2+random()*.8,phase:random()*TAU,size:.4+random()**4*1.5}));
    wave=makeRibbon();lastScroll=-1;
    // Screen-space resolution is bounded independently of the scroll scale.
    resolution=Math.round(clamp(home*Math.min(1.30,res),360,small?600:975));
    if(!small&&!shapes)buildSymbols();
    if(small){
      for(const el of [a,b,cover,meta,front,intro]){
        el.style.removeProperty('transform');el.style.removeProperty('opacity');el.style.removeProperty('visibility');
      }
      cover.inert=false;
    }
  }
  function measureSections(){
    positionsDirty=false;
    rows=sections.map(el=>{
      const r=el.getBoundingClientRect();
      return {top:r.top+scrollY,bottom:r.bottom+scrollY};
    });
    docMax=Math.max(1,document.documentElement.scrollHeight-H);
  }
  function position(scrollTop){
    const g=geom;
    if(!g)return;
    y=Math.max(0,scrollTop);
    if(lastScroll===y&&!positionsDirty)return;
    const layoutChanged=lastScroll<0;
    lastScroll=y;
    const beforeTrack=track;
    const t=clamp(y/g.distance);
    track=paused ? +(t>=.48) : t;
    const p=smooth(track);
    progress.style.transform='scaleX('+clamp(y/docMax)+')';
    header.classList.toggle('scrolled',y>18);
    if(g.small){
      const arc=paused?track:ramp(track,.13,1);
      const close=paused?track:1-(1-track)**1.58;
      cx=mix(W*.5,g.ex,ramp(track,0,.96));
      size=mix(g.home,g.end,close);
      cy=paused&&!track ? g.startY-y : mix(g.startY-g.home*.5,g.ey-g.end*.5,arc)+size*.5;
      brand.firstElementChild.style.opacity=1-ramp(arc,.42,.8);
      portrait.classList.toggle('in-header',arc>.17);
    }else{
      brand.firstElementChild.style.opacity='1';
      portrait.classList.remove('in-header');
      // The type parts first. The camera pushes in, banks left, then eases into the rail.
      const depart=ramp(track,0,.49), bank=ramp(track,.03,.84), enter=ramp(track,.425,.93);
      const onward=paused?0:Math.max(0,y-g.distance)/H;
      size=mix(g.home,g.end,p)*(1+.018*sin(TAU*track)+.016*sin(onward*2.4));
      cx=mix(W*.48,g.ex,bank);
      cy=mix(g.startY,g.ey,p)-sin(track*Math.PI)*H*.016-sin(onward*2.6)*Math.min(19,H*.025);
      if(track!==1||beforeTrack!==1||layoutChanged){
        a.style.transform='translate3d('+(-depart*115)+'%,'+(-50-depart*32)+'%,0)';
        b.style.transform='translate3d('+(depart*90)+'%,'+(-50+depart*32)+'%,0)';
        a.style.opacity=b.style.opacity=1-ramp(track,.06,.39);
        front.style.transform='translate3d(-50%,'+(depart*55)+'px,0)';
        front.style.opacity=meta.style.opacity=1-ramp(track,.06,.38);
        meta.style.transform='translateY('+(depart*28)+'px)';
        cover.inert=track>.38;cover.style.visibility=track>.42?'hidden':'visible';
        intro.style.visibility=enter>.002?'visible':'hidden';
        intro.style.opacity=enter;
        intro.style.transform='translate3d('+(1-enter)*Math.min(56,W*.04)+'px,calc(-50% + '+(1-enter)*38+'px),0)';
        intro.inert=enter<.35;
      }
    }

    portrait.style.transform='translate3d('+(cx-size*.5)+'px,'+(cy-size*.5)+'px,0) scale('+size/g.home+')';
    const focal=y+g.bar+(H-g.bar)*.5;
    let which=-1;
    for(let i=0;i<rows.length;i++)if(focal>=rows[i].top-34)which=i;
    if(y>=docMax-6)which=rows.length-1;
    if(hovered>=0 && y+g.bar<rows[hovered].bottom && y+H>rows[hovered].top)which=hovered;
    if(which!==current){
      previous=current;current=which;changed=clock;
      sections.forEach((el,i)=>el.classList.toggle('active',which===i));
    }
    sectionPhase=which<0?0:clamp((focal-rows[which].top)/Math.max(1,rows[which].bottom-rows[which].top));
  }

  // Build once off the UI thread. Only the latest cursor sample is queued
  // if a software frame is still being drawn on an older device.
  let renderer=null,worker=null,readyToDraw=false,inFlight=false,pending=false;
  let resolution=640,transferred=false,quality=1;
  function revealed(){if(!portrait.classList.contains('ready'))portrait.classList.add('ready')}
  function rendererReady(){
    readyToDraw=true;
    entry=paused||portrait.classList.contains('ready')?clock-2:clock;
    wake();
  }
  function freshCanvas(){
    const fresh=canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas=fresh;transferred=false;
  }
  function fallback(model){
    worker?.terminate();worker=null;
    inFlight=pending=false;
    if(transferred)freshCanvas();
    renderer=ParticlePortrait.software(canvas,model?.points?.length?model:sculptPortrait(reference.naturalWidth?reference:null));
    rendererReady();
  }
  function software(model){
    if(!canvas.transferControlToOffscreen||!window.Worker){fallback(model);return}
    try{
      worker=worker||new Worker('avatar.js?v=9');
      worker.onerror=()=>fallback(model);
      worker.onmessage=({data})=>{
        if(data.ready){rendererReady();return}
        inFlight=false;
        revealed();
        if(pending&&!document.hidden){pending=false;renderCloud()}
      };
      const target=canvas.transferControlToOffscreen();
      transferred=true;
      worker.postMessage({init:true,canvas:target,model},[target,model.points.buffer,model.mesh.buffer,model.index.buffer]);
    }catch{fallback(model)}
  }
  function startRenderer(model){
    try{
      renderer=ParticlePortrait.accelerated(canvas,model,()=>{
        readyToDraw=false;renderer=null;
        freshCanvas();software(model);
      });
    }catch{freshCanvas()}
    if(renderer){
      worker?.terminate();worker=null;
      rendererReady();
    }else software(model);
  }
  async function buildModel(){
    try{
      if(!window.Worker||!window.OffscreenCanvas||!window.createImageBitmap){
        startRenderer(sculptPortrait(reference.naturalWidth?reference:null));return;
      }
      const image=reference.naturalWidth?await createImageBitmap(reference):null;
      worker=new Worker('avatar.js?v=9');
      worker.onmessage=({data})=>startRenderer(data.model);
      worker.onerror=()=>{
        worker.terminate();worker=null;
        startRenderer(sculptPortrait(reference.naturalWidth?reference:null));
      };
      worker.postMessage({build:true,image},image?[image]:[]);
    }catch{worker?.terminate();worker=null;startRenderer(sculptPortrait(reference.naturalWidth?reference:null))}
  }
  function renderCloud(){
    if(!readyToDraw||!size)return;
    if(inFlight){pending=true;return}
    const frame={resolution,quality,cursor,head,torso,focus,pulse:bursts.at(-1),
      small:geom.small,size,cx,cy,dx,dy,breath,lean,swirl,wind,track,clock,entry,released,paused};
    if(worker){
      inFlight=true;
      worker.postMessage(frame);
    }else{
      renderer(frame);
      revealed();
    }
  }

  // Two fine, layered streams of lit points. The sheet is sampled once per viewport.
  function makeRibbon(){
    const c=document.createElement('canvas'), g=c.getContext('2d');
    const width=W+200,height=H*.53;
    surface(g,width,height,ratio);
    seed=8452;
    for(let k=0;k<3;k++){
      const steps=k===0?51:30;
      for(let j=0;j<steps;j++){
        const r=j/(steps-1);
        const distance=k===0?3.5:4.6;
        const hue=k===1?'#8afef5':k===2?'#24cbd6':'#39efdb';
        g.fillStyle=hue;
        for(let x=0;x<width;x+=distance){
          const u=x/width;
          const f=26*u+1.85*r;
          const y=(.51+.165*sin(u*12.5+.35+r*.88+k*.28)+.117*cos(15*u+2.6*r-.43*k)+.055*cos(f+1.1*k)+(.21+.08*sin(f))*(r-.5))*height;
          const edge=1-ramp(Math.abs(u-.5),.18,.51);
          const light=(.12+.67*(1-r)**1.65)*(.27+.65*random())*(k===0?1:.58);
          const sz=(.54+random()**3*1.08)*(k===1?1.12:1);
          g.globalAlpha=light*(1-.49*edge);
          g.fillRect(x,y,sz,sz);
          if(random()<.17){g.globalAlpha=light*.7;g.fillRect(x+5,y+48*(random()-.5),sz*.8,sz*.8)}
        }
      }
    }
    return c;
  }
  // Reuse the same soft light as the portrait changes size and position.
  const halo=document.createElement('canvas');
  halo.width=halo.height=512;
  {
    const g=halo.getContext('2d'),fog=g.createRadialGradient(256,256,0,256,256,256);
    fog.addColorStop(0,'rgba(8,94,102,.26)');
    fog.addColorStop(.52,'rgba(5,93,99,.145)');
    fog.addColorStop(1,'rgba(1,36,48,0)');
    g.fillStyle=fog;g.fillRect(0,0,512,512);
  }
  function drawSky(){
    const g=sky, p=smooth(track), mode=geom.small;
    g.clearRect(0,0,W,H);
    if(mode&&p===1)return;
    const x=cx+(dx+head.x*.028)*size,eye=cy+size*(-.073+head.y*.035);
    const glowSize=size*.79;
    g.drawImage(halo,x-glowSize,eye-glowSize,glowSize*2,glowSize*2);
    if(p<1){
      const sheetW=W+200,sheetH=H*.53,base=mode?cy+size*.154:geom.bar+(H-geom.bar)*.598;
      g.globalAlpha=(1-p)*.97;
      const sx=-100+25*sin(clock*.24)+head.x*31;
      // Short vertical slices let the wave bend towards the mouse.
      for(let i=0;i<sheetW;i+=20){
        const pulled=cursor.active*48*(1-ramp(Math.abs(cursor.x-i-sx),0,220))*clamp((cursor.y-base)/190,-1,1);
        const y0=base-sheetH*.5+13*cos(i/110+clock*.56)+12*sin(i/260-clock*.77)+head.y*16+wind*32+pulled;
        g.drawImage(wave,i/sheetW*wave.width,0,20/sheetW*wave.width,wave.height,Math.round(sx+i),y0,20,sheetH);
      }
    }
    g.globalAlpha=1;
    for(const s of stars){
      const z=s.z;
      let xx=s.x+cos(clock*.36+s.phase)*7-head.x*z*30;
      let yy=(s.y-y*(.035+z*.128))%H;
      if(yy<0)yy+=H;
      yy+=sin(clock*.37+s.phase)*12-(head.y*21+wind*25)*z;
      const a=xx-cursor.x,b=yy-cursor.y;
      const force=cursor.active*(1-ramp(a*a+b*b,0,27000));
      xx+=a*force*(.26-cursor.press); yy+=b*force*(.26-cursor.press);
      const fade=1-p*(mode?.86:ramp(xx/W,.25,.51)*.89);
      g.globalAlpha=clamp(.65*(.22+.78*z)*(.68+.32*cos(s.phase+clock*.67))+force*.54)*fade;
      g.fillStyle=z>.85?'#cdfffc':'#51e8de';
      g.fillRect(xx,yy,s.size+force*1.25,s.size+force*1.25);
    }
    // Quiet dial behind the subject with illuminated points that orbit in depth.
    g.globalAlpha=1;
    if(!mode||p<.98){
      const R=size*(.397+.028*p), baseAlpha=mode?.59*(1-p):1;
      const pitch=head.y*.115, tilt=head.x*.13;
      g.save();g.translate(x,eye);g.rotate(tilt);
      g.scale(1-.055*Math.abs(head.x),1-pitch*.54);
      g.lineWidth=.8;g.strokeStyle='#64d1cd';
      g.globalAlpha=.2*baseAlpha;
      g.beginPath();g.arc(0,0,R,0,TAU);g.stroke();
      g.globalAlpha=.37*baseAlpha;
      g.beginPath();
      const offset=spin+head.x*.13;
      for(let i=0;i<180;i++){
        const q=i*TAU/180+offset;
        const length=i%15===0?9:i%5===0?5:2;
        g.moveTo(cos(q)*(R+5),sin(q)*(R+5));g.lineTo(cos(q)*(R+5+length),sin(q)*(R+5+length));
      }
      g.stroke();
      for(let j=0;j<3;j++){
        const start=j*TAU/3-.62+offset+clock*.033;
        g.globalAlpha=.61*baseAlpha;g.strokeStyle='#5afbe8';g.lineWidth=1.4;
        g.beginPath();g.arc(0,0,R,start-.34,start);g.stroke();
        g.globalAlpha=.97*baseAlpha;g.fillStyle='#62fbe8';
        g.shadowColor='#43fff2';g.shadowBlur=10;
        g.beginPath();g.arc(R*cos(start),R*sin(start),2.8,0,TAU);g.fill();
        g.shadowBlur=0;
      }
      g.restore();
    }
    // Keep dark negative space under the luminous outline, including when it turns.
    const dark=g.createRadialGradient(x+dx*size*.41,eye,0,x+dx*size*.41,eye,size*.407);
    dark.addColorStop(0,'#030a0e');dark.addColorStop(.57,'#030a0ffa');dark.addColorStop(1,'#030a0f00');
    g.fillStyle=dark;g.fillRect(x-size,eye-size,size*2,size*2);
    if(!mode&&p<1){
      const base=g.createLinearGradient(0,H*.68,0,H*.87);
      base.addColorStop(0,'#04090c00');base.addColorStop(1,'#04090cc2');
      g.fillStyle=base;g.globalAlpha=1-p;g.fillRect(0,H*.68,W,H*.32);g.globalAlpha=1;
    }
  }

  // One set of particles flows between the full halo and section-specific forms.
  function buildSymbols(){
    const count=1050;
    shapes=Array.from({length:Object.keys(symbolIds).length+1},()=>new Float32Array(count*3));
    seed=7113;
    for(let i=0;i<count;i++){
      const t=i/count,u=random(),v=random(),w=random(),q=t*TAU;
      const set=(id,x,y,z=0)=>shapes[id+1].set([x,y,z],i*3);
      const rr=.397+.09*u**4;
      set(-1,cos(q)*rr,sin(q)*rr,(w-.5)*.46);
      // Wireframe cube with three translucent faces.
      const e=i%12,az=(e&1)?1:-1,bz=(e&2)?1:-1;
      let x=az*.54,y=bz*.54,z=(u-.5)*1.08;
      if(i%5===0)x=v-.5;
      if(e<4)[x,z]=[z,x];else if(e<8)[y,z]=[z,y];
      set(0,x,y,z);
      // SIEM trace.
      const tx=t*2-1;
      set(1,tx,sin(tx*15+.28*v)*Math.exp(-tx*tx*5)*.72+(w-.5)*.14,(u-.5)*.5);
      // Fingerprint ridges.
      const r=(i%11+1)/12,angle=u*5.36+1.79+r*.5;
      set(2,r*cos(angle)*.72+.12*sin(angle*2),r*sin(angle)*.91,r*.24);
      // Project Test microphone and its U-shaped cradle.
      if(i%10<6){
        const a=TAU*u;
        set(6,.30*cos(a),-.28+.56*(2*v-1)*Math.sqrt(1-.35*cos(a)**2),.20*sin(a));
      }else if(i%10<8){
        set(6,.46*cos(Math.PI*u),.46*sin(Math.PI*u),.04*w);
      }else if(i%10===8){
        set(6,i%20===8?-.46:.46,-.30*u,.04*w);
      }else if(i%20===9){
        set(6,0,.46+.32*u,0);
      }else set(6,(u-.5)*.70,.78,0);
      // Network sphere.
      const lat=Math.acos(1-2*t),lng=TAU*((i%14)/14+.08*u**7);
      set(3,.84*sin(lat)*cos(lng),.84*cos(lat),.84*sin(lat)*sin(lng));
      // Two pages of an open book.
      const arm=i%2===0?-1:1,xx=i%4<2?u:Math.round(u),yy=i%4<2?Math.round(v):v;
      set(4,arm*xx*.85,yy-.4-.17*sin(xx*2.6),.23*xx);
      // Envelope.
      const path=[[-.9,-.57],[.9,-.57],[.9,.57],[-.9,.57],[-.9,-.57],[0,.13],[.9,-.57]];
      const j=i%6;
      set(5,mix(path[j][0],path[j+1][0],u),mix(path[j][1],path[j+1][1],u),.1*w);
    }
  }
  const sourcePoint=new Float32Array(3),targetPoint=new Float32Array(3);
  function symbolPoint(sectionIndex,i,result){
    const id=symbols[sectionIndex]??-1;
    const form=shapes[id+1];let x=form[i],y=form[i+1],z=form[i+2];
    if(id<0){
      const ang=clock*.037+spin*.43+head.x*.07;
      const r=1+.046*sin(clock*.65+z*28);
      result[0]=(x*cos(ang)-y*sin(ang)+z*head.x*.22)*r;
      result[1]=(y*cos(ang)+x*sin(ang)+z*head.y*.25)*r-.07;
      result[2]=z;
      return result;
    }
    if(id===0||id===3){
      const u=.66+head.x*.56+clock*.24+sectionPhase*.4,v=.425+head.y*.174;
      const m=x*cos(u)+z*sin(u),n=z*cos(u)-x*sin(u);
      x=m;z=y*sin(v)+n*cos(v);y=y*cos(v)-n*sin(v);
    }else if(id===1){
      y*=.73+.12*sin(clock*3+x*4);z+=.12*sin(clock*.9);
    }else{x+=.25*head.x*z;y+=.3*head.y*z}
    const scale=(id===1?.214:.124)*(1+.044*cos(clock*1.35)+wind*.06);
    result[0]=x*scale;result[1]=y*scale+.394;result[2]=z;
    return result;
  }
  function drawSymbols(){
    if(geom.small)return;
    const g=orbit;
    g.clearRect(0,0,W,H);
    const t=paused?1:out((clock-changed)/.74);
    const intro=paused?1:ramp(clock-entry,.1,1.4);
    if(intro===0)return;
    g.fillStyle='#67ffee';
    const d=t===1?0:sin(t*Math.PI);
    for(let i=0;i<shapes[0].length;i+=3){
      const to=symbolPoint(current,i,targetPoint);
      const from=t<1?symbolPoint(previous,i,sourcePoint):to;
      const x=d?mix(from[0],to[0],t)+d*.09*sin(i*5.7):to[0];
      const y=d?mix(from[1],to[1],t)+d*.07*cos(i*1.21):to[1];
      const z=mix(from[2],to[2],t);
      const sx=cx+x*size,sy=cy+y*size;
      const ax=sx-cursor.x,ay=sy-cursor.y;
      const power=cursor.active*(1-ramp(ax*ax+ay*ay,0,10000));
      const multiplier=.45*power-1.18*power*cursor.press;
      const sz=Math.max(.46,.88+z*.68+power*.8+((i%5)/5)*.6);
      g.globalAlpha=clamp(.43+.29*sin(i*4+clock*1.1)+z*.32+power*.64)*intro*(current<0?.72:1);
      g.fillRect(sx+ax*multiplier,sy+ay*multiplier,sz,sz);
    }
    g.globalAlpha=1;
  }

  function spark(x,y,vx,vy,life,r){
    sparks.push({x,y,vx,vy,life,r,full:life});
    if(sparks.length>220)sparks.shift();
  }
  function impulse(x,y){
    bursts.push({x,y,time:clock});if(bursts.length>4)bursts.shift();
    for(let i=0;i<72;i++){
      const angle=TAU*random(),v=70+random()*310;
      spark(x,y,cos(angle)*v,sin(angle)*v,.4+random()*.62,random()*1.6+.6);
    }
  }
  let stained=false;
  function drawTrail(dt){
    const g=trail;
    if(stained)g.clearRect(0,0,W,H);
    stained=false;
    if(paused)return;
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i];s.life-=dt;
      if(s.life<=0){sparks.splice(i,1);continue}
      s.x+=s.vx*dt;s.y+=s.vy*dt;
      s.vx*=Math.exp(-dt*2.4);s.vy=s.vy*Math.exp(-dt*2.4)-dt*43;
      g.globalAlpha=s.life/s.full;g.fillStyle=i%3?'#69ffeb':'white';
      g.fillRect(s.x,s.y,s.r,s.r);stained=true;
    }
    for(let i=bursts.length-1;i>=0;i--){
      const ring=bursts[i],age=(clock-ring.time)/1.38;
      if(age>=1){bursts.splice(i,1);continue}
      const reach=out(age*.86)*Math.min(size*.83,540);
      g.globalAlpha=(1-age)**3*.67;g.strokeStyle='#7cffee';g.lineWidth=1;
      g.beginPath();g.arc(ring.x,ring.y,reach,0,TAU);g.stroke();
      g.setLineDash([1,7]);g.beginPath();g.arc(ring.x,ring.y,reach*.85,0,TAU);g.stroke();g.setLineDash([]);stained=true;
    }
    // A few independent particles trace curved paths towards the pointer.
    if(readyToDraw&&size>120&&cursor.active>.01&&(cursor.visible||drag)){
      const px=cursor.x,py=cursor.y;
      const depth=Math.hypot(px-cx,py-cy)/size;
      const hover=cursor.active*(1-ramp(depth,.28,.49));
      if(hover>.005){
        const pull=cursor.press;
        g.fillStyle='#8cfff2';
        for(let j=0;j<65;j++){
          const angle=j*2.4;
          const x0=cx+(cos(angle)*.2+dx)*size, y0=cy+(sin(angle)*.32-.09+dy)*size;
          const ax=x0-px,ay=y0-py;
          const phase=(j*.61803399+clock*(.39+j%7*.065))%1;
          const reach=phase*(.82+.17*pull);
          const arc=(.13+.34*pull)*sin(phase*Math.PI);
          const x=x0-ax*reach+ay*arc,y=y0-ay*reach-ax*arc;
          const s=.54+(j%5)*.23+.48*pull;
          g.globalAlpha=(.54+.46*pull)*hover*sin(phase*Math.PI);
          g.fillRect(x,y,s,s);
        }
        stained=true;
      }
    }
    if(cursor.visible&&cursor.active>.01){
      const over=Math.hypot(cursor.x-cx,cursor.y-cy)<size*.43;
      const x=cursor.lastX,y=cursor.lastY,r=(over?15:9)+cursor.press*11;
      g.globalAlpha=cursor.active*.85;g.strokeStyle='#75ffeb';g.lineWidth=1;
      g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();
      if(over){
        g.fillStyle='#a8fff6';
        for(let j=0;j<4;j++){
          const t=j*TAU*.25+clock*.78+cursor.press*3.6;
          g.fillRect(x+cos(t)*(r+4)-1.25,y+sin(t)*(r+4)-1.25,2.5,2.5);
        }
        if(clock-cursor.at>.55&&clock-cursor.at<1.2&&!drag&&Math.abs(x-cx)>size*.23){
          g.font='12px Code, monospace';g.textAlign='center';
          g.fillStyle='#061316df';g.beginPath();g.roundRect(x-66,y+r+10,132,28,14);g.fill();
          g.fillStyle='#b2fff3';g.fillText('Hold to attract',x,y+r+28);
        }
      }
      stained=true;
    }
    g.globalAlpha=1;
  }
  function onMove(e){
    if(!e.isPrimary||paused)return;
    const x=e.clientX,y=e.clientY;
    const touch=e.pointerType==='touch';
    const before=cursor.live;
    const vx=x-cursor.x,vy=y-cursor.y,d=Math.hypot(vx,vy);
    if(!before){cursor.lastX=x;cursor.lastY=y}
    if(before&&d>1&&!touch){
      const steps=Math.min(13,Math.ceil(d/9));
      for(let i=1;i<=steps;i++){
        const v=i/steps;
        spark(cursor.x+vx*v,cursor.y+vy*v,random()*46-23,random()*46-23,.16+random()*.34,.52+random()*1.47);
      }
    }
    if(!before||d>.05)cursor.at=clock;
    cursor.x=x;cursor.y=y;cursor.live=true;
    cursor.visible=!touch&&!e.target.closest('a,button,summary,.chapters,.footer,.header');
    wake();
  }
  function pointerDown(e){
    if(paused||!e.isPrimary||e.button!==0||e.target.closest('a,button,summary,.chapters,.footer,.header'))return;
    onMove(e);
    if(Math.hypot(cursor.x-cx,cursor.y-cy)<size*.59){
      drag={id:e.pointerId,time:clock};
    }else if(e.pointerType!=='touch')impulse(cursor.x,cursor.y);
  }
  function pointerUp(e){
    if(!e.isPrimary)return;
    if(drag&&e.pointerId===drag.id){
      if(cursor.press>.18)released=clock;
      if(!paused)impulse(e.clientX,e.clientY);
      drag=null;
    }
    if(e.pointerType==='touch')release();
  }
  function release(){
    cursor.visible=false;cursor.live=false;drag=null;
  }
  const focus={x:0,y:0},torso={x:0,y:0};
  let breath=0,lean=0,rest=1;
  // Closed-form damped motion is independent of the display refresh rate.
  // Light responds immediately, followed by the head, then the shoulders.
  function spring(axis,velocity,target,hz,dt){
    const d=head[axis]-target,k=head[velocity]+hz*d,decay=Math.exp(-hz*dt);
    head[axis]=target+(d+k*dt)*decay;
    head[velocity]=(head[velocity]-hz*k*dt)*decay;
  }
  function integrate(dt){
    const active=cursor.live||!!drag;
    cursor.active=ease(cursor.active,active&&(clock-cursor.at<1.15||drag)?1:0,14,dt);
    cursor.press=ease(cursor.press,drag&&clock-drag.time>.06?1:0,drag?8:12,dt);
    cursor.lastX=ease(cursor.lastX,cursor.x,49,dt);
    cursor.lastY=ease(cursor.lastY,cursor.y,49,dt);
    // Maintain gaze at a parked cursor. A small delay lets slow postural
    // drift emerge without interfering with pointer tracking or dragging.
    const still=drag?0:active?ramp(clock-cursor.at,.72,2.15):1;
    rest=ease(rest,still,still>rest?3.8:9,dt);
    const ph=clock*TAU/4.95+.115*sin(clock*.43)+.092*sin(clock*.212);
    breath=sin(ph)+.103*sin(2*ph+.4);
    const neckLift=sin(ph-.22)+.096*sin(2*ph-.04);
    const driftX=.057*sin(clock*.643)+.027*sin(clock*1.073+.49);
    const driftY=.043*sin(clock*.8+.3)+.023*sin(clock*.39)+.014*neckLift;
    lean=rest*(.014*sin(clock*.713+.47)+.006*sin(clock*.324))+.003*neckLift;
    const tx=cursor.x-cx,ty=cursor.y-(cy-.077*size);
    const nx=tx/Math.max(126,Math.min(W*.283,size*.57));
    const ny=ty/Math.max(118,Math.min(H*.34,size*.48));
    const gazeX=active?Math.tanh(nx)/Math.sqrt(1+ny*ny*.022):.115*track;
    const gazeY=active?Math.tanh(ny)/Math.sqrt(1+nx*nx*.054):0;
    const targetX=gazeX*(1-.087*rest)+rest*driftX;
    const targetY=gazeY*(1-.09*rest)+rest*driftY;
    const follow=active?1-rest:0;
    focus.x=ease(focus.x,targetX,5.5+59*follow,dt);
    focus.y=ease(focus.y,targetY,5.5+59*follow,dt);
    spring('x','vx',targetX,7.5+19.5*follow,dt);
    spring('y','vy',targetY,7+17*follow,dt);
    torso.x=ease(torso.x,head.x,8.6,dt);
    torso.y=ease(torso.y,head.y,7.4,dt);
    dx=.008*torso.x+.006*head.x+.0017*rest*sin(clock*.844);
    dy=head.y*.007-.0039*neckLift;
    spin=y*.00079+wind*.109;
  }
  // Dynamic point density under sustained frame pressure. Ignore background
  // tab throttling and isolated long frames. Never delay the next refresh.
  let windowTime=0,windowFrames=0,late=0,desired=1;
  function adjustQuality(elapsed,dt){
    if(elapsed>0&&elapsed<90){
      windowTime+=elapsed;
      windowFrames++;
      if(elapsed>20.5)late++;
      if(windowTime>=660){
        if(late/windowFrames>.23)desired=Math.max(.52,desired-.12);
        else if(late/windowFrames<.045)desired=Math.min(1,desired+.045);
        windowTime=windowFrames=late=0;
      }
    }
    quality=ease(quality,desired,4,dt);
    if(Math.abs(desired-quality)<.001)quality=desired;
  }
  let prevY=scrollY,skyAt=-2,wasDocked=false,camera=scrollY;
  function paint(ts){
    running=0;
    if(document.hidden)return;
    const anim=!paused,elapsed=ts-lastUpdate;
    const dt=anim?clamp(elapsed/1000,.001,.19):0;
    lastUpdate=ts;clock+=dt;
    const scroll=Math.max(0,scrollY),distance=scroll-camera;
    const moving=Math.abs(distance)>.1;
    camera=paused||layoutDirty||!moving||Math.abs(distance)>H*.85?scroll:
      ease(camera,scroll,geom?.small?31:26,dt);
    const changedY=camera!==lastScroll,needsLayout=layoutDirty;
    if(needsLayout)fit();
    if(!geom||!geom.home)return;
    if(positionsDirty){measureSections();lastScroll=-1}
    position(camera);
    const speed=anim?clamp((y-prevY)/(dt*1730),-1,1):0;
    prevY=y;
    if(anim){
      wind=ease(wind,speed,14,dt);swirl=ease(swirl,wind,8,dt);
      integrate(dt);
      adjustQuality(elapsed,dt);
    }
    const docked=geom.small&&track===1;
    // The background is separate from the silhouette. Only the distant
    // stars and the ribbon can reuse a frame when the pointer is at rest.
    const live=clock-cursor.at<.55||moving||Math.abs(wind)>.01;
    if((!docked||!wasDocked||needsLayout)&&(!anim||changedY||needsLayout||clock-skyAt>(live?.014:.032))){
      drawSky();skyAt=clock;
    }
    renderCloud();
    drawSymbols();
    drawTrail(dt);
    wasDocked=docked;
    if(anim)wake();
  }
  function wake(){if(!running&&!document.hidden)running=requestAnimationFrame(paint)}
  function setMotion(value){
    paused=value;release();lastScroll=-1;cursor.active=cursor.press=0;
    head.x=head.y=head.vx=head.vy=0;dx=dy=wind=swirl=spin=0;
    focus.x=focus.y=torso.x=torso.y=breath=lean=0;rest=1;released=-3;
    bursts.length=sparks.length=0;
    const label=paused?'Play animation':'Pause animation';
    motion.setAttribute('aria-label',label);motion.title=label;
    document.body.classList.toggle('paused',paused);layoutDirty=true;
    wake();
  }
  function resize(){layoutDirty=true;wake()}
  sections.forEach((el,i)=>{
    if(!el.matches('.project'))return;
    el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hovered=i;lastScroll=-1;wake()}});
    el.addEventListener('pointerleave',()=>{hovered=-1;lastScroll=-1;wake()});
  });
  window.addEventListener('pointermove',onMove,{passive:true});
  window.addEventListener('pointerdown',pointerDown,{passive:true});
  window.addEventListener('pointerup',pointerUp,{passive:true});
  window.addEventListener('pointercancel',release);
  window.addEventListener('blur',release);
  document.documentElement.addEventListener('pointerleave',release);
  window.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='r'&&!paused&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches('input,textarea,[contenteditable]')){
      entry=clock;wake();
    }
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(running);running=0;release()}
    else{lastUpdate=performance.now();wake()}
  });
  const observer=new ResizeObserver(()=>{positionsDirty=true;wake()});
  observer.observe($('.chapters'));observer.observe(document.body);
  window.addEventListener('resize',resize);
  window.addEventListener('scroll',wake,{passive:true});
  mobile.addEventListener('change',resize);
  reduce.addEventListener('change',()=>setMotion(reduce.matches));
  motion.addEventListener('click',()=>setMotion(!paused));
  motion.hidden=false;
  if(reference.complete)buildModel();
  else{
    reference.addEventListener('load',buildModel,{once:true});
    reference.addEventListener('error',buildModel,{once:true});
  }
  document.fonts.ready.then(resize);setMotion(paused);
})();
