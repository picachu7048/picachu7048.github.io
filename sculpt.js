'use strict';

// Model coordinates are in portrait widths, with +z toward the camera.
// The surface mesh and the particle skin come from the same cross sections.
function sculptPortrait(image){
  const {min,max,cos,sin,abs,sqrt,PI}=Math,TAU=PI*2;
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  let seed=174913;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const noise=()=>rand()+rand()+rand()-1.5;
  const points=new Float32Array(337000*12),mesh=[],indices=[];
  let n=0;
  function add(x,y,z,joint,nx,ny,nz,kind,light){
    const a=TAU*rand(),r=rand(),i=n*12;
    // Leave the project column clear, even when the torso has turned.
    if(kind===2)light*=1-smooth((abs(x)-.334)/.126);
    if(light<.013)return;
    // Omit surfaces facing away at every allowed combination of yaw and pitch.
    if(nz<0){
      const reach=(.17+.57*joint)*abs(nx)+(.07+.31*joint)*abs(ny);
      if(nz*(.95-.31*joint)+reach<(kind===1?-.48:-.32))return;
    }
    points[i]=x;points[i+1]=y;points[i+2]=z;points[i+3]=joint;
    points[i+4]=nx;points[i+5]=ny;points[i+6]=nz;points[i+7]=kind;
    points[i+8]=cos(a);points[i+9]=sin(a);points[i+10]=r;points[i+11]=light;
    ++n;
  }
  // Each ring specifies height, half width, front and back depth, and
  // how much of the head motion reaches this part of the neck.
  const skull=[
    [-.391,.001,-.058,-.060,1],[-.371,.084,.049,-.166,1],
    [-.318,.153,.129,-.232,1],[-.250,.184,.185,-.267,1],
    [-.180,.195,.219,-.279,1],[-.117,.193,.232,-.272,1],
    [-.054,.186,.238,-.245,1],[-.005,.177,.243,-.207,1],
    [ .052,.164,.241,-.154,1],[ .088,.154,.234,-.091,1],
    [ .117,.137,.229,-.031,1],[ .146,.107,.226, .044,1],
    [ .180,.069,.219,.102,1],[ .200,.043,.210,.135,1],
    [ .211,.020,.199,.157,1],[ .214,.001,.178,.175,1]
  ];
  const body=[
    [-.073,.099,.035,-.138,.84],[.015,.135,.086,-.172,.67],
    [ .082,.131,.096,-.165,.45],[.141,.126,.093,-.152,.27],
    [ .179,.137,.101,-.161,.13],[.214,.174,.118,-.176,.065],
    [ .248,.251,.136,-.203,.02],[.278,.336,.152,-.219,0],
    [ .304,.414,.164,-.231,0],[.346,.473,.172,-.243,0],
    [ .406,.521,.183,-.249,0],[.448,.540,.19,-.256,0]
  ];
  function section(rows,t,i){
    const l=rows.length-1,k=min(l-1,t|0),f=t-k;
    const a=rows[max(0,k-1)][i],b=rows[k][i],c=rows[k+1][i],d=rows[min(l,k+2)][i];
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
  }
  function surface(rows,type,count){
    const start=mesh.length/4,cols=56,total=(rows.length-1)*2;
    const side=new Float32Array((total+1)*cols*8);
    for(let j=0;j<=total;j++){
      const t=j*.5,h=section(rows,t,0),width=section(rows,t,1);
      const front=section(rows,t,2),back=section(rows,t,3),weight=section(rows,t,4);
      for(let i=0;i<cols;i++){
        const a=i*TAU/cols,c=cos(a),s=sin(a);
        const u=(j*cols+i)*8;
        // The temples flatten at the sides. The jaw advances toward the chin.
        const jaw=type===0?smooth((h+.04)/.16)*(1-smooth((h-.134)/.07)):0;
        const x=width*s*(1+.134*jaw*c);
        const y=h;
        const z=back+(front-back)*(.5+.5*c+.074*c*(1-c*c));
        side[u]=x;side[u+1]=y;side[u+2]=z;side[u+3]=weight;
        mesh.push(x,y,z,weight);
        if(j<total){
          const a1=start+j*cols+i,b=start+j*cols+(i+1)%cols;
          indices.push(a1,b,a1+cols,b,b+cols,a1+cols);
        }
      }
    }
    for(let j=0;j<=total;j++){
      for(let i=0;i<cols;i++){
        const u=(j*cols+i)*8,l=(j*cols+(i+cols-1)%cols)*8,r=(j*cols+(i+1)%cols)*8;
        const up=max(0,j-1)*cols*8+i*8,down=min(total,j+1)*cols*8+i*8;
        const a=side[r]-side[l],b=side[r+1]-side[l+1],c=side[r+2]-side[l+2];
        const d=side[down]-side[up],e=side[down+1]-side[up+1],f=side[down+2]-side[up+2];
        const nx=b*f-c*e,ny=c*d-a*f,nz=a*e-b*d;
        const len=1/sqrt(nx*nx+ny*ny+nz*nz+1e-22);
        side[u+4]=nx*len;side[u+5]=ny*len;side[u+6]=nz*len;
      }
    }
    const P=new Float64Array(7);
    for(let k=0;k<count;k++){
      const a=rand()*cols,i=a|0,t=(type===2?rand()**.75:rand())*total,j=t|0;
      const l=(j*cols+i)*8,r=(j*cols+(i+1)%cols)*8,dt=t-j,du=a-i,stride=cols*8;
      for(let h=0;h<7;h++){
        const mid=l+h,end=r+h;
        P[h]=(side[mid]*(1-du)+side[end]*du)*(1-dt)+(side[mid+stride]*(1-du)+side[end+stride]*du)*dt;
      }
      const outward=rand()**7;
      const shell=.0009+outward*(type===0?.031:.082);
      const offset=shell*(.32+rand());
      const x=P[0]+P[4]*offset,y=P[1]+P[5]*offset,z=P[2]+P[6]*offset;
      const level=type===2?(1-smooth((y-.266)/.149))*(.45-.32*smooth((y-.1)/.13)):
        (.025+1.68*smooth((.205-y)/.152))*smooth((y+.348)/.19);
      add(x,y,z,P[3],P[4],P[5],P[6],type,(.34+rand()**2*1.21)*level*(1-outward*.43));
    }
  }
  surface(skull,0,84000);
  surface(body,2,29000);

  // A curved cap completes the hair behind the ears and at the back.
  for(let i=0;i<41000;i++){
    const a=rand()*TAU,c=cos(a),s=sin(a),t=rand();
    const cut=1.05+.79*smooth((.96-c)/1.05)+.18*(1-c)+.044*sin(9*a+.8);
    const phi=cut*(1-t**1.21),b=sin(phi),d=cos(phi);
    const rough=.005*sin(46*a+phi*3)+.007*sin(22*a+phi*6)+.01*noise()+.024*rand()**6;
    const x=(.232+rough)*s*b-.018*d,y=-.146-(.283+rough)*d;
    const z=-.038+(.302+rough)*c*b;
    const fill=image ? .095+.98*smooth((.32-c)/.67) : 1;
    add(x,y,z,1,s*b,-d,c*b,1,fill*(.23+rand()**2*.89)*(.68+.29*sin(31*a+7*phi)));
  }
  for(const sign of [-1,1]){
    for(let i=0;i<3900;i++){
      const a=TAU*rand(),u=cos(a),v=sin(a);
      const t=rand(),x=sign*(.183+.036*u-.012*v+.01*noise());
      const z=-.009-.047*u+.027*noise()+.012*v;
      const y=-.035+.074*v+.004*noise();
      const opacity=(.44+.7*rand())*(.2+.8*smooth((u+.68)/1.35));
      add(x,y,z,1,sign*u*.78,v*.72,.54,3,opacity*(.065+.26*t));
    }
  }
  if(image){
    // Inverse-project the original silhouette onto the swept hair volume
    // and collar. Each strand returns to the original curve at rest.
    const side=1254;
    const src=typeof OffscreenCanvas==='function'?new OffscreenCanvas(side,side):document.createElement('canvas');
    src.width=src.height=side;
    const g=src.getContext('2d',{willReadFrequently:true});
    g.drawImage(image,0,0,side,side);
    const pix=g.getImageData(0,0,side,side).data;
    const ca=cos(.055),sa=sin(.055),cr=cos(.24),sr=sin(.24);
    for(let j=0;j<side;j++){
      const v=j/side,fade=smooth(v/.056)*(1-smooth((v-.73)/.18));
      if(!fade)continue;
      for(let i=0;i<side;i++){
        const green=pix[4*(j*side+i)+1];
        if(green<13)continue;
        const u=i/side,p=green/255*fade*smooth(min(u,1-u)/.102);
        const prob=.079+.62*p;
        if(p<.031||rand()>prob)continue;
        const tx=(u-.5)*.928+.034,ty=v-.612;
        const sx=tx*ca+ty*sa-.034,sy=ty*ca-tx*sa+.112;
        const ax=sx/.965+.022,ay=(sy+.077)/.965-.064;
        const hx=ax*cr+ay*sr,hy=-ax*sr+ay*cr-.017;
        const light=p/prob;
        if(hy<-.07){
          const nx=(hx+.02)/.256,ny=(hy+.147)/.303;
          const radius=nx*nx+ny*ny;
          const nz=sqrt(max(.001,1-radius));
          // The longer locks curl out beyond the right temple.
          const tip=smooth((hx-.13)/.09);
          const gloss=.036*sin(hx*29+hy*15)*tip;
          // Keep short strands rooted by the temples during a side turn.
          const temple=smooth((abs(hx)-.153)/.062)*smooth((hy+.264)/.143);
          const z=.006+(nz*.311+tip*.074+gloss)*(1-.79*temple)
            +.025*temple+noise()*(.018+.052*(1-nz));
          const k=(1-.39*z)/.965;
          const X=sx*k+.022,Y=(sy+.077)*k-.064;
          const level=light*(.208+.047*tip)*smooth((-.07-hy)/.078);
          add(X*cr+Y*sr,-X*sr+Y*cr-.017,z,1,
            nx*.68,ny*.66,.4+nz*.5,3,level);
        }else if(v>.531){
          const edge=smooth((v-.528)/.091)*smooth((abs(sx)-.102)/.066);
          const z=.188-.145*smooth((abs(sx)-.20)/.31)+.055*noise();
          const k=(1-.39*z)/.965;
          const x=sx*k,y=(sy+.077)*k-.09;
          const fadeOut=1-smooth((abs(x)-.37)/.11);
          add(x,y,z,0,x*1.65,-.42,.7,3,.223*light*edge*fadeOut);
        }
      }
    }
  }
  // Equal probability of sampling every part at all device quality levels.
  if(n*12>points.length)throw Error('Portrait point buffer is too small');
  for(let i=n-1;i>0;i--){
    const j=(rand()*(i+1)|0)*12;
    for(let a=0;a<12;a++){
      const idx=i*12+a,v=points[idx];points[idx]=points[j+a];points[j+a]=v;
    }
  }
  return {points:points.subarray(0,n*12),mesh:new Float32Array(mesh),index:new Uint16Array(indices)};
}
