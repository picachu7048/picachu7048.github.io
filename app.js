const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
function setMenu(open) {
  navigation.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open ? 'Close navigation' : 'Open navigation');
}
menu.addEventListener('click',e=>{
  const open=!navigation.classList.contains('open');
  setMenu(open);
  if(open&&e.detail===0)navigation.querySelector('a').focus();
});
document.addEventListener('click',event=>{if(!menu.contains(event.target)) setMenu(false)});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && navigation.classList.contains('open')){setMenu(false);menu.focus()}
});
document.querySelector('.topbar').addEventListener('focusout',e=>{
  if(!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
});
matchMedia('(max-width:760px)').addEventListener('change',()=>setMenu(false));
const tabs = Array.from(document.querySelectorAll('nav a, .connect'));
const positions = tabs.map(a=>document.querySelector(a.hash));
let active;
function track() {
  const bottom=window.innerHeight+window.scrollY >= document.documentElement.scrollHeight-2;
  const next=bottom ? tabs.length-1 : Math.max(0,positions.findLastIndex(s=>s.getBoundingClientRect().top<innerHeight*.35));
  if (active===next) return;
  tabs.forEach((a,i)=>i===next?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
  active=next;
}
addEventListener('scroll',track,{passive:true});
addEventListener('resize',track);
track();
document.getElementById('copy').addEventListener('click',async()=>{
  const status=document.getElementById('copy-status');
  const address=document.querySelector('a[href^="mailto:"]').getAttribute('href').slice(7);
  try{
    await navigator.clipboard.writeText(address);
    status.textContent='Email address copied.';
  } catch { status.textContent=address; }
});

// Draw the project motifs in the same point style as the portrait.
function illustrate(canvas) {
  const w=canvas.clientWidth, h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
  const g=canvas.getContext('2d');
  if(!g)return;
  const scale=Math.min(h/200,w/290), tau=Math.PI*2;
  g.scale(ratio,ratio);g.translate(w/2,h/2);g.scale(scale,scale);
  let seed=29;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  function dot(x,y,r,alpha,bright=false) {
    g.fillStyle=bright?'#b0fff6':'#37edda'; g.globalAlpha=alpha;
    g.beginPath();g.arc(x,y,r,0,tau);g.fill();
  }
  for(let i=0;i<350;i++)dot((rnd()-.5)*w/scale,(rnd()-.5)*h/scale,.2+.7*rnd(),.06+rnd()*.3);
  switch(canvas.dataset.art){
    case 'cube':
      for(let face=0;face<3;face++) for(let j=0;j<=23;j++)for(let i=0;i<=23;i++){
        const a=i/23-.5,b=j/23-.5;
        const x=face===1 ? .5 : a;
        const y=face===0?b:face===1?a:.5;
        const z=face===0?.5:-b;
        const edge=i*j===0||i===23||j===23;
        dot((x-y)*58,(x+y)*30-z*75,edge?1.27:.5+rnd()*.52,(edge?.97:[.73,.34,.52][face])*(.78+.22*rnd()),edge||rnd()<.15);
      }
      break;
    case 'signal':
      for(let row=-13;row<=13;row++){
        for(let n=-68;n<=68;n++) {
          const x=n*2.65;
          const y=1.3*row+Math.cos(x*.036+row*.18)*11+Math.sin(x*.096+row*.075)*54*Math.exp(-.00043*x*x);
          dot(x,y,.65+rnd()*.64,(.85-Math.abs(row)/22)*Math.exp(-.000052*x*x),Math.abs(row)<4);
        }
      }
      break;
    case 'mic': {
      // Capsule grille, cradle and base, drawn in the portrait's point style.
      for(let y=-76;y<=26;y+=3.7){
        const r=Math.sqrt(Math.max(0,26**2-Math.max(0,Math.abs(y+25)-25)**2));
        for(let x=-r;x<=r;x+=3.7)dot(x,y,1.25,.45+.46*rnd(),Math.abs(x)>r-4);
      }
      for(let k=0;k<=60;k++){
        const d=k/60, a=d*Math.PI;
        dot(40*Math.cos(a),40*Math.sin(a),1.45,.94,true);
        if(k%5===0){
          dot(-40,-d*28,1.2,.9);dot(40,-d*28,1.2,.9);
          dot(0,40+30*d,1.5,.93,true);
        }
        if(k%3===0)dot(60*d-30,70,1.4,.95,true);
      }
      for(const side of [-1,1])for(let j=0;j<9;j++){
        const height=6+24*Math.sin(j*1.21)**2*(1-j/10);
        for(let y=-height;y<=height;y+=4)dot(side*(58+9*j),y-14,1.2,.85-.065*j);
      }
      break;
    }
    case 'fingerprint':
      for(let l=1;l<13;l++){
        const r=5.35*l, a0=l%3===1?1.87:2.05, sweep=l%3===0?5.33:5.85;
        for(let a=a0;a<a0+sweep;a+=3.8/r){
          const v=a+.14*Math.sin(a*3+l*.09);
          const x=Math.cos(v)*r*.86,y=Math.sin(v)*r*1.07+3*Math.cos(2*v);
          if((x< -14&&x> -20&&y>10&&l%2===0)||(y< -38 && x>17 && x<23 && l%2))continue;
          dot(x*.97+y*.23,y*.97-x*.23,1.14,.52+rnd()*.48,rnd()<.24);
        }
      }
  }
}
const redraw = new ResizeObserver(entries=>entries.forEach(({target})=>illustrate(target)));
document.querySelectorAll('.project-art').forEach(art=>redraw.observe(art));

const localTime=document.getElementById('ist');
const formatter=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Kolkata',hourCycle:'h23'});
function updateClock(){
  if(!document.hidden) localTime.textContent=formatter.format(new Date())+' IST';
}
updateClock();
setInterval(updateClock,1000);
for(const element of document.querySelectorAll('.button,.project')){
  element.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||document.body.classList.contains('paused')) return;
    const rect=element.getBoundingClientRect();
    element.style.setProperty('--mx',(e.clientX-rect.left)+'px');
    element.style.setProperty('--my',(e.clientY-rect.top)+'px');
  },{passive:true});
}
if('IntersectionObserver' in window){
  const enter=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      entry.target.classList.remove('pending');
      enter.unobserve(entry.target);
    }
  },{rootMargin:'0px 0px -3% 0px'});
  for(const el of document.querySelectorAll('.chapters h2,.chapters article,.credentials')){
    if(el.getBoundingClientRect().top>innerHeight)el.classList.add('pending');
    enter.observe(el);
  }
}
