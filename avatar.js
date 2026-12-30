'use strict';

// Local coordinates use positive z toward the viewer. The skin and its
// occlusion mesh share one pose and lens in the GPU and canvas renderers.
const ParticlePortrait=(()=>{
  const {min,max,sin,cos,abs,sqrt}=Math,padding=1.2;
  const clamp=x=>max(0,min(1,x));
  function ramp(x,a,b){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}

  function rotation(yaw,pitch,roll,px,py,pz,x,y){
    const c=cos(yaw),s=sin(yaw),t=cos(pitch),u=sin(pitch),r=cos(roll),v=sin(roll);
    const a=c*r,b=-s*u*r-t*v,d=s*t*r-u*v;
    const e=c*v,f=t*r-s*u*v,g=s*t*v+u*r;
    const h=-s,i=-c*u,j=c*t;
    return new Float32Array([a,b,d,x+px-a*px-b*py-d*pz,
            e,f,g,y+py-e*px-f*py-g*pz,
            h,i,j,  pz-h*px-i*py-j*pz]);
  }
  function pose(f){
    const {head,torso,focus,cursor,clock,track,wind,swirl,size,cx,cy,pulse}=f;
    // Pivot between the ears. The shoulder girdle makes a smaller,
    // slower rotation, blended through the cervical rings.
    const yaw=.73*head.x+.033*swirl+.027*track;
    const pitch=.33*head.y+.023*wind;
    const roll=.24-.116*head.x*head.x+.021*head.x+.013*head.y+
      .0018*head.vx+.017*sin(track*Math.PI)+(f.lean||0);
    const skull=rotation(yaw,pitch,roll,0,-.017,-.026,f.dx-.022,f.dy-.009);
    const base=rotation(.132*torso.x,.043*torso.y,.018*torso.x,0,.202,-.044,
      .012*torso.x,.004*torso.y-.008*f.breath);
    // The chest lifts and expands around the spine. Neck weights
    // taper this change to zero at the skull.
    const expansion=.012*f.breath;
    base[0]*=1+expansion;
    base[5]*=1-expansion*.48;
    base[10]*=1+expansion*1.25;
    const age=pulse?clamp((clock-pulse.time)/1.22):1;
    const form=f.paused?0:(1-clamp((clock-f.entry)/.94))**3;
    const release=clamp(1-(clock-f.released)/.55);
    const pull=cursor.press-.29*release*release*sin((clock-f.released)*14);
    const px=(cursor.x-cx)/size,py=(cursor.y-cy)/size;
    const hot=abs(px)<.82&&abs(py)<.82?cursor.active:0;
    return {
      skull,base,fx:focus.x,fy:focus.y,px,py,hot,pull,form,wind,
      rx:pulse?(pulse.x-cx)/size:0,ry:pulse?(pulse.y-cy)/size:0,
      power:(1-age)**1.7,radius:1.07*(1-(1-age*.88)**3),
      wave:f.paused?0:.0017*sin(clock*1.45),
      spark:f.paused?0:.085*sin(clock*2.17)
    };
  }

  // Draw a solid, colorless depth surface first. It hides the back of the
  // head, the far side of the hair and the neck behind the lower jaw.
  const vertex=`#version 300 es
    precision highp float;
    layout(location=0) in vec4 point;
    layout(location=1) in vec4 normal;
    layout(location=2) in vec4 grain;
    uniform vec4 hx,hy,hz,bx,by,bz;
    uniform vec4 mouse,shock,air;
    uniform vec2 focus;
    uniform vec3 screen;
    uniform bool solid;
    out float energy;
    void main(){
      vec4 rx=mix(bx,hx,point.w),ry=mix(by,hy,point.w),rz=mix(bz,hz,point.w);
      vec4 local=vec4(point.xyz,1.);
      vec3 pos=vec3(dot(local,rx),dot(local,ry),dot(local,rz));
      vec2 q=(pos.xy+vec2(0.,.09))*(.965/(1.-.39*pos.z))-vec2(0.,.077);
      if(solid){
        gl_Position=vec4(q*vec2(screen.x,-screen.x),-pos.z,1.);
        energy=0.;return;
      }
      vec3 n=vec3(dot(normal.xyz,rx.xyz),dot(normal.xyz,ry.xyz),dot(normal.xyz,rz.xyz));
      float facing=n.z-.39*(dot(n,pos)+n.y*.09);
      float rim=1.-clamp(facing,0.,1.);
      float key=.91+n.x*(.2+focus.x*.43)+n.y*(-.28+focus.y*.34);
      float light;
      if(normal.w<.5){
        float edge=smoothstep(.55,.94,abs(normal.x));
        light=(.00005+.83*rim*rim*rim+.0025*edge)*smoothstep(-.22,.08,facing);
      }else if(normal.w<1.5){
        light=(.22+.67*rim*rim)*smoothstep(-.48,.3,facing);
      }else if(normal.w<2.5){
        light=(.032+.73*rim*rim)*smoothstep(-.23,.09,facing);
      }else{
        light=(.71+.25*rim)*smoothstep(-.47,.12,facing);
      }
      float r=grain.z,loose=(.16+.84*r)*(1.-.45*min(1.,grain.w));
      float glow=light*max(.18,key+air.w*grain.x);
      float spread=loose*(.033*abs(air.y)+air.z);
      float bias=.014;
      q.y-=air.y*.026*loose;
      if(air.x>.00001){
        float k=air.x*(.16+.58*r);
        q+=k*(grain.xy*.39+vec2(q.y*.34,-q.x*.22));
        glow*=1.-.51*air.x;
        bias+=air.x*.4;
      }
      if(mouse.z>.001||abs(mouse.w)>.001){
        vec2 d=q-mouse.xy;
        float dist=length(d);
        float push=mouse.z*(1.-smoothstep(0.,.159,dist))*(1.-mouse.w);
        float pull=mouse.w*(.23+.77*r)*(1.-smoothstep(.14,.63,dist));
        q+=d*(push*.43-pull)+vec2(d.y,-d.x)*(.39*pull-.19*push);
        spread+=.018*push;
        bias+=abs(pull)*.49+.07*push;
        glow*=1.+.62*push+.92*pull;
      }
      if(shock.z>0.){
        vec2 d=q-shock.xy;
        float hit=shock.z*(1.-smoothstep(0.,.207,abs(length(d)-shock.w)));
        q+=d*(.46*hit);
        spread+=hit*.159*r;
        glow*=1.+hit*.94;
        bias+=hit*.38;
      }
      q+=grain.xy*spread;
      energy=grain.w*screen.y*glow;
      gl_Position=vec4(q*vec2(screen.x,-screen.x),max(-.99,-pos.z-bias),1.);
      gl_PointSize=screen.z;
    }`;
  const fragment=`#version 300 es
    precision highp float;
    in float energy;
    uniform vec3 screen;
    uniform bool solid;
    out vec4 color;
    void main(){
      if(solid){color=vec4(0.);return;}
      vec2 f=max(vec2(0.),1.-abs(gl_PointCoord-.5)*screen.z);
      color=vec4(.29,1.,.935,1.)*(energy*f.x*f.y);
    }`;

  function accelerated(canvas,model,onLost){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:true,stencil:false});
    if(!gl)return null;
    const program=gl.createProgram();
    function add(type,src){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    add(gl.VERTEX_SHADER,vertex);add(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u={};
    for(const name of ['hx','hy','hz','bx','by','bz','focus','mouse','shock','air','screen','solid'])
      u[name]=gl.getUniformLocation(program,name);
    function geometry(data,slots){
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      for(let i=0;i<slots;i++){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,16*slots,i*16);
      }
      return vao;
    }
    const cloud=geometry(model.points,3),skin=geometry(model.mesh,1);
    const count=model.points.length/12,triangleCount=model.index.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.index,gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.clearColor(0,0,0,0);
    canvas.addEventListener('webglcontextlost',onLost,{once:true});
    let last=0;
    function row(loc,m,i){gl.uniform4f(loc,m[i],m[i+1],m[i+2],m[i+3])}
    return f=>{
      const p=pose(f),n=f.small&&f.size<108?144:f.resolution;
      const width=Math.round(n*padding);
      if(width!==last){
        canvas.width=canvas.height=last=width;
        gl.viewport(0,0,width,width);
      }
      const active=min(count,Math.round(max(13500,n*n*.31)*f.quality));
      row(u.hx,p.skull,0);row(u.hy,p.skull,4);row(u.hz,p.skull,8);
      row(u.bx,p.base,0);row(u.by,p.base,4);row(u.bz,p.base,8);
      gl.uniform2f(u.focus,p.fx,p.fy);
      gl.uniform4f(u.mouse,p.px,p.py,p.hot,p.pull);
      gl.uniform4f(u.shock,p.rx,p.ry,p.power,p.radius);
      gl.uniform4f(u.air,p.form,p.wind,p.wave,p.spark);
      gl.uniform3f(u.screen,2/padding,1.20*n*n/active,3);
      gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(u.solid,1);gl.bindVertexArray(skin);
      gl.colorMask(false,false,false,false);
      gl.drawElements(gl.TRIANGLES,triangleCount,gl.UNSIGNED_SHORT,0);
      gl.colorMask(true,true,true,true);gl.depthMask(false);
      gl.uniform1i(u.solid,0);gl.bindVertexArray(cloud);
      gl.drawArrays(gl.POINTS,0,active);
    };
  }

  // A coarse z buffer in the fallback worker allows the same self-occlusion
  // without reading back a full-resolution canvas.
  const grid=144;
  function depthPass({mesh,index}){
    const xyz=new Float32Array(mesh.length),depth=new Float32Array(grid*grid);
    return (h,b)=>{
      depth.fill(-1);
      for(let i=0;i<mesh.length;i+=4){
        const x=mesh[i],y=mesh[i+1],z=mesh[i+2],j=mesh[i+3],k=1-j;
        const X=(h[0]*x+h[1]*y+h[2]*z+h[3])*j+(b[0]*x+b[1]*y+b[2]*z+b[3])*k;
        const Y=(h[4]*x+h[5]*y+h[6]*z+h[7])*j+(b[4]*x+b[5]*y+b[6]*z+b[7])*k;
        const Z=(h[8]*x+h[9]*y+h[10]*z+h[11])*j+(b[8]*x+b[9]*y+b[10]*z+b[11])*k;
        const scale=.965/(1-.39*Z)*grid/padding;
        xyz[i]=X*scale+grid*.5-.5;
        xyz[i+1]=(Y+.09)*scale+grid*(.5-.077/padding)-.5;
        xyz[i+2]=Z;
      }
      for(let i=0;i<index.length;i+=3){
        const a=index[i]*4,b=index[i+1]*4,c=index[i+2]*4;
        const x=xyz[a],y=xyz[a+1],z=xyz[a+2];
        const u=xyz[b]-x,v=xyz[b+1]-y,s=xyz[c]-x,t=xyz[c+1]-y;
        const det=u*t-v*s;
        if(det<=.0001)continue;
        const l=max(0,Math.ceil(x+min(0,u,s))),r=min(grid-1,x+max(0,u,s))|0;
        const top=max(0,Math.ceil(y+min(0,v,t))),bot=min(grid-1,y+max(0,v,t))|0;
        const e=(xyz[b+2]-z)/det,f=(xyz[c+2]-z)/det;
        for(let iy=top;iy<=bot;iy++){
          let q=(l-x)*t-(iy-y)*s,w=u*(iy-y)-v*(l-x);
          for(let ix=l;ix<=r;ix++,q+=t,w-=v){
            if(q>=0&&w>=0&&q+w<=det){
              const slot=iy*grid+ix;
              depth[slot]=max(depth[slot],z+q*e+w*f);
            }
          }
        }
      }
      return depth;
    };
  }
  function software(canvas,model){
    const ctx=canvas.getContext('2d'),data=model.points,depth=depthPass(model);
    const count=data.length/12,colors=new Uint32Array(2048);
    for(let i=1;i<colors.length;i++){
      const a=min(255,i),blue=min(255,i*.935),red=min(255,i<=255?i*.27:69+(i-255)*.11);
      colors[i]=(a<<24)|((blue*255/a|0)<<16)|(255<<8)|(red*255/a|0);
    }
    let width=0,light,buffer,pixels,level=1,target=1,avg=0,samples=0;
    const bone=new Float32Array(12);
    return f=>{
      const start=performance.now(),mini=f.small&&f.size<108;
      const n=mini?144:min(f.resolution,f.small?450:650),dim=Math.round(n*padding);
      if(dim!==width){
        canvas.width=canvas.height=width=dim;
        buffer=ctx.createImageData(width,width);
        pixels=new Uint32Array(buffer.data.buffer);
        light=new Float32Array(pixels.length);
      }else light.fill(0);
      // Adapt to worker draw cost alone. Applying the main thread's GPU
      // budget as well would thin the portrait twice on a slow display.
      level+=(target-level)*.14;
      const active=min(count,Math.round(max(10400,n*n*.132)*level));
      const gain=1.20*255*n*n/active,half=width*.5;
      const {skull,base,fx,fy,px,py,hot,pull,form,wind,rx,ry,power,radius,wave,spark}=pose(f);
      const drift=.033*abs(wind)+wave,interact=hot>.001||abs(pull)>.001;
      const zbuffer=depth(skull,base);
      const keyX=.2+fx*.43,keyY=-.28+fy*.34;
      for(let i=0;i<active*12;i+=12){
        const x=data[i],y=data[i+1],z=data[i+2],joint=data[i+3];
        const u=data[i+8],v=data[i+9],r=data[i+10],l=data[i+11];
        if(l<=0)continue;
        let m=skull;
        if(joint===0)m=base;
        else if(joint!==1){
          m=bone;
          for(let j=0;j<12;j++)m[j]=base[j]+(skull[j]-base[j])*joint;
        }
        const X=m[0]*x+m[1]*y+m[2]*z+m[3],Y=m[4]*x+m[5]*y+m[6]*z+m[7];
        const Z=m[8]*x+m[9]*y+m[10]*z+m[11],scale=.965/(1-.39*Z);
        const a=data[i+4],b=data[i+5],c=data[i+6],kind=data[i+7];
        const nx=m[0]*a+m[1]*b+m[2]*c,ny=m[4]*a+m[5]*b+m[6]*c,nz=m[8]*a+m[9]*b+m[10]*c;
        const facing=nz-.39*(nx*X+ny*(Y+.09)+nz*Z);
        if(facing<-.48)continue;
        const rim=1-clamp(facing);
        let emission;
        if(kind===0)emission=(.00005+.83*rim*rim*rim+.0025*ramp(abs(a),.55,.94))*ramp(facing,-.22,.08);
        else if(kind===1)emission=(.22+.67*rim*rim)*ramp(facing,-.48,.3);
        else if(kind===2)emission=(.032+.73*rim*rim)*ramp(facing,-.23,.09);
        else emission=(.71+.25*rim)*ramp(facing,-.47,.12);
        if(emission<=0)continue;
        let tx=X*scale,ty=(Y+.09)*scale-.077,bias=.021;
        const loose=(.16+.84*r)*(1-.45*min(1,l));
        let glow=emission*max(.18,.91+nx*keyX+ny*keyY+spark*u),spread=loose*drift;
        ty-=wind*.026*loose;
        if(form>.00001){
          const k=form*(.16+.58*r),old=tx;
          tx+=k*(u*.39+ty*.34);ty+=k*(v*.39-old*.22);glow*=1-.51*form;bias+=form*.4;
        }
        if(interact){
          const dx=tx-px,dy=ty-py,d2=dx*dx+dy*dy;
          if(d2<.026||abs(pull)>.001){
            const d=sqrt(d2),repel=hot*(1-ramp(d,0,.159))*(1-pull);
            const attract=pull*(.23+.77*r)*(1-ramp(d,.14,.63));
            const twist=.39*attract-.19*repel,force=repel*.43-attract;
            tx+=dx*force+dy*twist;ty+=dy*force-dx*twist;
            spread+=repel*.018;glow*=1+.62*repel+.92*attract;
            bias+=abs(attract)*.49+.07*repel;
          }
        }
        if(power>0){
          const dx=tx-rx,dy=ty-ry,hit=power*(1-ramp(abs(sqrt(dx*dx+dy*dy)-radius),0,.207));
          tx+=dx*hit*.46;ty+=dy*hit*.46;
          spread+=hit*.159*r;glow*=1+hit*.94;bias+=hit*.38;
        }
        tx+=u*spread;ty+=v*spread;
        const sx=half+n*tx-.5,sy=half+n*ty-.5;
        if(sx<0||sy<0||sx>=width-1||sy>=width-1)continue;
        const cell=(grid*(.5+tx/padding)|0)+grid*(grid*(.5+ty/padding)|0);
        if(Z+bias<zbuffer[cell])continue;
        const ix=sx|0,iy=sy|0,o=ix+iy*width,dx=sx-ix,dy=sy-iy;
        const energy=gain*l*glow,high=energy*(1-dy),low=energy*dy;
        light[o]+=high*(1-dx);light[o+1]+=high*dx;
        light[o+width]+=low*(1-dx);light[o+width+1]+=low*dx;
      }
      for(let i=0;i<pixels.length;i++)pixels[i]=colors[min(2047,light[i]|0)];
      ctx.putImageData(buffer,0,0);
      if(!mini&&!f.paused){
        avg+=.1*(min(32,performance.now()-start)-avg);
        if(++samples>=25){
          if(avg>8)target=max(.63,target-.09);
          else if(avg<5.5)target=min(1,target+.035);
          samples=0;
        }
      }
    };
  }
  return {accelerated,software,pose};
})();

if(typeof document==='undefined'){
  importScripts('sculpt.js?v=9');
  let draw;
  self.onmessage=({data})=>{
    if(data.build){
      const model=sculptPortrait(data.image);
      data.image?.close();
      postMessage({model},[model.points.buffer,model.mesh.buffer,model.index.buffer]);
    }else if(data.init){
      draw=ParticlePortrait.software(data.canvas,data.model);
      postMessage({ready:true});
    }else{
      draw(data);
      postMessage({done:true});
    }
  };
}
