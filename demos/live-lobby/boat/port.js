/* ═══════ CẢNG DEMO (26/11/2026) — mô hình cảng của team 3D (boat/demo-port.glb, 244 Example St, Q.7) đặt BÊN TRÁI sảnh, tàu AM1270 neo ở cầu tàu chữ T.
   Tab Live dùng để xem THEO THỜI GIAN THỰC ai đang ở tàu / đã xuống tàu (từ ảnh nhóm Zalo "TRỰC TÀU") và bảo vệ lên ca / xuống ca. Tệp này chỉ dựng CẢNH TĨNH + các điểm mốc;
   hoạt ảnh nhân vật nằm trong index.html (dùng chung nhân vật 3D với sảnh). Khung cảng: m (glTF: x ra phía sông, y lên, z về phía nam); nhóm cảng xoay −90° quanh Y + thu nhỏ PS. ═══════ */
(function(){
'use strict';
const PS=.8,POS={x:-112,z:-8},ROT=-Math.PI/2;let TIDE=0;   /* TIDE: mực nước hiện tại (m), đổi theo thủy triều thật (boat/tide.js) */
window.PORTWORLD={PS,POS,ROT};
window.makePort=function(env){
  const {T,ctex}=env,L=window.BOATLIB;
  const G=new T.Group();G.position.set(POS.x,0,POS.z);G.rotation.y=ROT;G.scale.setScalar(PS);G.userData.board='port';
  const api={group:G,ready:null,boat:null,PS,POS,ROT,loaded:false,spots:[],lastBoat:'SC777'};
  /* ── đổi toạ độ cảng (m) → thế giới ── */
  api.world=(x,y,z)=>{const v=new T.Vector3(x,y,z);G.updateMatrixWorld(true);return G.localToWorld(v)};
  const stdMat=(m)=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[.7,.7,.7,1],mm=new T.MeshStandardMaterial({color:new T.Color(c[0],c[1],c[2]),roughness:Math.max(.2,p.roughnessFactor??.7),metalness:Math.min(.6,p.metallicFactor??0),side:T.DoubleSide});
    if(c[3]<1||m.alphaMode==='BLEND'){mm.transparent=true;mm.opacity=c[3]}if(/Glass|Window/i.test(m.name||'')){mm.transparent=true;mm.opacity=.55;mm.depthWrite=false;mm.polygonOffset=true;mm.polygonOffsetFactor=-2;mm.polygonOffsetUnits=-2}
    if(/Lamp_Glow/.test(m.name||'')){mm.emissive=new T.Color(1,.91,.68);mm.emissiveIntensity=.35}return mm};
  const geom=(json,acc,p)=>{const g=new T.BufferGeometry(),P=acc(p.attributes.POSITION),I=acc(p.indices);g.setAttribute('position',new T.BufferAttribute(P.arr,3));if(p.attributes.NORMAL){const N=acc(p.attributes.NORMAL);g.setAttribute('normal',new T.BufferAttribute(N.arr,3))}else{}
    g.setIndex(new T.BufferAttribute(I.arr,1));if(!p.attributes.NORMAL)g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g};
  /* gộp các mảnh cùng vật liệu thành 1 mesh (giảm số lượt vẽ: tàu 226 chi tiết → vài chục) */
  const mergeByMat=(parts)=>{const by=new Map();for(const q of parts){if(!by.has(q.key))by.set(q.key,[]);by.get(q.key).push(q)}const out=[];
    for(const [k,arr] of by){let nv=0,ni=0;for(const q of arr){nv+=q.g.attributes.position.count;ni+=q.g.index.count}
      const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),idx=new Uint32Array(ni);let vo=0,io=0;
      for(const q of arr){const P=q.g.attributes.position.array,N=q.g.attributes.normal.array,I=q.g.index.array;pos.set(P,vo*3);nor.set(N,vo*3);for(let i=0;i<I.length;i++)idx[io+i]=I[i]+vo;vo+=P.length/3;io+=I.length}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeBoundingSphere();
      out.push({g,mat:arr[0].mat,name:arr[0].name})}return out};
  /* biển (28/11/2026 làm lại): sóng nhiều tầng (5 sóng sin lệch quanh hướng gió; biên độ + bọt tăng theo tốc độ gió thật), pháp tuyến giải tích, gợn nhỏ trôi theo gió, bọt trắng ở đỉnh sóng khi gió ≥ 3 m/s */
  const SEAU={uT:{value:0},uWD:{value:new T.Vector2(1,0)},uAmp:{value:.035},uSp:{value:1.5}};
  const seaMat=new T.MeshStandardMaterial({color:0x2b86a8,roughness:.16,metalness:.12,transparent:true,opacity:.93});
  seaMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,SEAU);
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
uniform float uT;uniform vec2 uWD;uniform float uAmp;varying float vH;varying vec2 vXY;
float seaWave(vec2 p,out vec2 g){
  g=vec2(0.0);float h=0.0;
  for(int i=0;i<5;i++){float fi=float(i);
    float an=(fi==0.0?0.0:fi==1.0?0.45:fi==2.0?-0.6:fi==3.0?1.05:-1.25);
    float wl=(fi==0.0?9.0:fi==1.0?5.2:fi==2.0?3.1:fi==3.0?1.8:1.0);
    float am=uAmp*(fi==0.0?1.0:fi==1.0?0.62:fi==2.0?0.38:fi==3.0?0.22:0.13);
    float ca=cos(an),sa=sin(an);vec2 d=vec2(uWD.x*ca-uWD.y*sa,uWD.x*sa+uWD.y*ca);
    float k=6.2832/wl,w=sqrt(9.8*k)*0.55,f=k*dot(d,p)-w*uT+fi*1.7;
    h+=am*sin(f);g+=d*(am*k*cos(f));}
  return h;}`).replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
  vec2 sg_;float sh_=seaWave(position.xy,sg_);vH=sh_;vXY=position.xy;
  objectNormal=normalize(vec3(-sg_.x,-sg_.y,1.0));`).replace('#include <begin_vertex>',`#include <begin_vertex>
  transformed.z+=sh_;`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
uniform float uT;uniform float uAmp;uniform float uSp;varying float vH;varying vec2 vXY;`).replace('#include <color_fragment>',`#include <color_fragment>
  float rel_=vH/(2.35*uAmp);
  diffuseColor.rgb*=0.86+0.22*clamp(rel_,-1.0,1.0);
  float fm_=smoothstep(0.55,0.95,rel_)*smoothstep(2.5,6.5,uSp);
  float nz_=0.5+0.5*sin(vXY.x*3.1+uT*1.7)*sin(vXY.y*2.7-uT*1.3);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.93,0.97,1.0),fm_*(0.35+0.65*nz_));`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec2 q=vXY*2.3;vec3 rp=vec3(sin(q.x*2.1+uT*1.5+sin(q.y*1.7)),0.0,cos(q.y*2.4-uT*1.2+sin(q.x*1.3)))*0.035*(0.4+uSp*0.12);
   normal=normalize(normal+(viewMatrix*vec4(rp,0.0)).xyz);}`)};
  const sea=new T.Mesh(new T.PlaneGeometry(150,325,150,232),seaMat);
  sea.rotation.x=-Math.PI/2;sea.position.set(3+75,TIDE-.05,102.5);G.add(sea);api.sea=sea;api.seaU=SEAU;
  const caus=ctex(512,512,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);g.lineCap='round';for(let i=0;i<340;i++){const x=Math.random()*w,y=Math.random()*h,L=16+Math.random()*58,bend=(Math.random()-.5)*10;g.lineWidth=.9+Math.random()*1.6;g.strokeStyle=`rgba(205,238,255,${.07+Math.random()*.28})`;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+L/2,y+bend,x+L,y);g.stroke()}});   /* gợn dài mảnh (thay các vòng elip hoạt hình), xoay theo hướng gió */
  caus.wrapS=caus.wrapT=T.RepeatWrapping;caus.repeat.set(9,11);caus.center.set(.5,.5);
  const sh=new T.Mesh(new T.PlaneGeometry(150,325),new T.MeshBasicMaterial({map:caus,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));sh.rotation.x=-Math.PI/2;sh.position.set(78,TIDE+.02,102.5);G.add(sh);api.shimmer=caus;
  /* nền đất phía sau (thay cho mảng đất 2 km của file gốc) */
  /* ═══ KHU VỰC CẢNG THEO BẢN ĐỒ VỆ TINH THẬT (01/12/2026) ═══
     Vị trí / kích thước tòa nhà đo trên ảnh vệ tinh (244 Example St, 0.7490N 0.7422E; 0,2935 m/điểm ảnh ở mức zoom 19), đổi sang khung cảng:
     x = 34 + (px − 968)·0,2935 ; z = (py − 775)·0,2935 + 2  (đầu cầu tàu chữ T = px 968, py 775). Chỉ là mô hình đơn giản (hộp + màu mái), không phải ảnh vệ tinh. */
  const RX=px=>34+(px-968)*.2935,RZ=py=>(py-775)*.2935+2,SURF=2.35;
  const LZ0=-72,PY0=(LZ0-2)/.2935+775;   /* 02/12: đất/biển/nhà chỉ dựng phía TÂY x=−54 (thế giới) — trước đó kéo dài qua sảnh (x −35…35) + dãy bể tàu (x −48…48) */
  const gnd=new T.Mesh(new T.PlaneGeometry(239,315-LZ0),new T.MeshStandardMaterial({color:0x4f4939,roughness:.97}));gnd.rotation.x=-Math.PI/2;gnd.position.set(-6-115+4.5,2.1,(315+LZ0)/2);G.add(gnd);
  {const sw=new T.Mesh(new T.BoxGeometry(1.4,5,315-LZ0),new T.MeshStandardMaterial({color:0x6b6a64,roughness:.95}));sw.position.set(2.7,-.55,(315+LZ0)/2);sw.userData.board='port';G.add(sw)}   /* kè bờ: lấp khe hở giữa nền đất và mặt biển */
  const rs=new T.Group();rs.userData.board='port';G.add(rs);api.surround=rs;
  const rm=(c,o={})=>new T.MeshStandardMaterial({color:new T.Color(c).multiplyScalar(.66),roughness:.9,metalness:.02,...o});   /* ánh sáng cảnh rất sáng → hạ màu cho khỏi bạc trắng */
  const WALL=rm(0xb9b3a6),M={rust:rm(0x8a4a3a),dark:rm(0x65382e),grey:rm(0x9b9a95),white:rm(0xe8e8e3),teal:rm(0x7db3ab),red:rm(0xb5483a),orange:rm(0xc77a35),green:rm(0x3f7656),blue:rm(0x3a64a8),conc:rm(0xb9b6ae),asph:rm(0x3e4147)};
  /* ── nhà xưởng có hình khối thật (02/12/2026): tường tôn gân + dải cửa sổ + chân móng, mái dốc hai mái (nhà lớn) / mái bằng có gờ + máy lạnh (nhà nhỏ), cửa cuốn, quạt thông gió nóc ── */
  const WCACHE={},tx=(key,w,h,draw,rx,ry)=>{let t=WCACHE[key];if(!t){t=ctex(w,h,draw);t.wrapS=t.wrapT=T.RepeatWrapping;WCACHE[key]=t}const c=t.clone();c.needsUpdate=true;c.repeat.set(rx,ry);return c};
  const hexs=c=>'#'+new T.Color(c).getHexString();
  const wallTex=(col,low,rx)=>tx('w'+col+(low?'L':'H'),128,256,(g,w,h)=>{g.fillStyle=hexs(col);g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=8){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(x,0,2,h);g.fillStyle='rgba(255,255,255,.10)';g.fillRect(x+2,0,1,h)}
    g.fillStyle='#8f8c84';g.fillRect(0,h*.86,w,h*.14);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,h*.86,w,3);   /* chân móng bê tông */
    g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,0,w,h*.05);   /* gờ mái */
    const y0=low?h*.30:h*.50,y1=low?h*.58:h*.64;g.fillStyle='#24384a';g.fillRect(12,y0,w-24,y1-y0);g.fillStyle='rgba(180,220,255,.28)';g.fillRect(12,y0,w-24,(y1-y0)*.35);g.fillStyle='#cfcac0';for(const x of [12,w/2-1,w-14])g.fillRect(x,y0,2,y1-y0);g.fillRect(12,y0,w-24,2);g.fillRect(12,y1-2,w-24,2)},rx,1);
  const roofTex=(len)=>tx('roof',64,64,(g,w,h)=>{g.fillStyle='#d8d8d8';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=16){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x,0,3,h);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x+3,0,2,h)}},1,1);
  const doorTex=()=>tx('door',64,64,(g,w,h)=>{g.fillStyle='#4c5560';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=6){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y,w,2)}},1,1);
  const ROOFC={rust:0x9a5444,dark:0x6f3d34,orange:0xc98a45,teal:0x78aaa3,white:0xe6e6e1,red:0xb5483a,grey:0x9a9a96},WALLC={rust:0xd2cbbb,dark:0xc4bdae,orange:0xd8d0bd,teal:0xcfd6cf,white:0xe4e2da,red:0xd3c2b4,grey:0xcfcdc6};
  const gableGeo=(S,L,ph,ov)=>{const hs=S/2+ov,hl=L/2+ov,P=[],U=[],gP=[],A=(x,y,z)=>[x,y,z];
    const quad=(a,b,c,d,ua,ub,uc,ud)=>{P.push(...a,...b,...c,...a,...c,...d);U.push(...ua,...ub,...uc,...ua,...uc,...ud)};
    const sl=Math.hypot(hs,ph)/3;
    quad(A(-hs,-.12,-hl),A(-hs,-.12,hl),A(0,ph,hl),A(0,ph,-hl),[-hl/2,0],[hl/2,0],[hl/2,sl],[-hl/2,sl]);
    quad(A(hs,-.12,hl),A(hs,-.12,-hl),A(0,ph,-hl),A(0,ph,hl),[hl/2,0],[-hl/2,0],[-hl/2,sl],[hl/2,sl]);
    gP.push(...A(-S/2,0,-L/2),...A(0,ph,-L/2),...A(S/2,0,-L/2),...A(S/2,0,L/2),...A(0,ph,L/2),...A(-S/2,0,L/2));
    const g=new T.BufferGeometry();const all=P.concat(gP);g.setAttribute('position',new T.Float32BufferAttribute(all,3));g.setAttribute('uv',new T.Float32BufferAttribute(U.concat(new Array(gP.length/3*2).fill(0)),2));g.addGroup(0,P.length/3,0);g.addGroup(P.length/3,gP.length/3,1);g.computeVertexNormals();return g};
  let BN=0;
  const box=(r0,h,c)=>{const r=clipR(r0);if(!r)return;const h0=h;h+=(BN++)*.0173;   /* mỗi nhà một độ cao lệch nhỏ → mái/gờ của nhà liền kề không bao giờ trùng mặt phẳng (nhấp nháy) */const [x0,y0p,x1,y1]=r,w=(x1-x0)*.2935,d=(y1-y0p)*.2935,cx=RX((x0+x1)/2),cz=RZ((y0p+y1)/2),low=h0<=5,wc=WALLC[c]||WALLC.grey,rc=ROOFC[c]||ROOFC.grey;
    const mk=(rep)=>new T.MeshStandardMaterial({map:wallTex(wc,low,Math.max(1,Math.round(rep/6))),color:0xa8a8a4,roughness:.9,metalness:.02});
    const mw=mk(w),md=mk(d),mTop=new T.MeshStandardMaterial({color:0x777771,roughness:.95});
    const b=new T.Mesh(new T.BoxGeometry(w,h,d),[md,md,mTop,mTop,mw,mw]);b.position.set(cx,SURF+h/2,cz);b.userData.board='port';rs.add(b);
    const rm_=new T.MeshStandardMaterial({map:roofTex(),color:new T.Color(rc).multiplyScalar(.66),roughness:.8,metalness:.1,side:T.DoubleSide});
    if(!low){const ridgeX=w>=d,S=ridgeX?d:w,L=ridgeX?w:d,ph=Math.max(1,Math.min(2.8,S*.1)),m=new T.Mesh(gableGeo(S,L,ph,.5),[rm_,new T.MeshStandardMaterial({color:new T.Color(wc).multiplyScalar(.66),roughness:.9,side:T.DoubleSide})]);
      m.position.set(cx,SURF+h,cz);if(ridgeX)m.rotation.y=Math.PI/2;m.userData.board='port';rs.add(m);
      const v=new T.Mesh(new T.BoxGeometry(ridgeX?L*.7:1.3,.7,ridgeX?1.3:L*.7),new T.MeshStandardMaterial({color:new T.Color(rc).multiplyScalar(.55),roughness:.7}));v.position.set(cx,SURF+h+ph+.35,cz);v.userData.board='port';rs.add(v);   /* quạt thông gió nóc */
    }else{const pw=w+.4,pd=d+.4;const par=new T.MeshStandardMaterial({color:new T.Color(wc).multiplyScalar(.6),roughness:.9});
      for(const [sx,sz,px_,pz_] of [[pw,.35,0,pd/2],[pw,.35,0,-pd/2],[.35,pd,pw/2,0],[.35,pd,-pw/2,0]]){const q=new T.Mesh(new T.BoxGeometry(sx,.55,sz),par);q.position.set(cx+px_,SURF+h+.27,cz+pz_);q.userData.board='port';rs.add(q)}
      const sl=new T.Mesh(new T.BoxGeometry(w-.2,.12,d-.2),new T.MeshStandardMaterial({color:new T.Color(rc).multiplyScalar(.6),roughness:.9}));sl.position.set(cx,SURF+h+.06,cz);sl.userData.board='port';rs.add(sl);
      for(let i=0;i<Math.min(3,Math.floor(w/8));i++){const ac=new T.Mesh(new T.BoxGeometry(1.4,.9,1),new T.MeshStandardMaterial({color:0xb9bdc0,roughness:.6,metalness:.3}));ac.position.set(cx-w/2+3+i*Math.min(6,w/3),SURF+h+.6,cz+(i%2?d*.2:-d*.2));ac.userData.board='port';rs.add(ac)}}
    /* cửa cuốn + cửa người trên mặt hướng ra biển (+x) */
    const dh=low?2.6:4.6,dw=low?2.2:4.4,n=Math.max(1,Math.min(5,Math.floor(d/(low?10:13)))),dm=new T.MeshStandardMaterial({map:doorTex(),color:0xaaaaaa,roughness:.7,metalness:.3});
    for(let i=0;i<n;i++){const dz=cz-d/2+d*(i+.5)/n,q=new T.Mesh(new T.PlaneGeometry(dw,dh),dm);q.rotation.y=Math.PI/2;q.position.set(cx+w/2+.04,SURF+dh/2,dz);q.userData.board='port';rs.add(q)}
    return b};
  const clipR=r=>{const y0p=Math.max(r[1],PY0);return (r[3]-y0p)*.2935<4?null:[r[0],y0p,r[2],r[3]]};
  const flat=(r0,c,y=SURF+.04,hh=.08)=>{const r=clipR(r0);if(!r)return null;const [x0,y0p,x1,y1]=r,m=new T.Mesh(new T.BoxGeometry((x1-x0)*.2935,hh,(y1-y0p)*.2935),M[c]);m.position.set(RX((x0+x1)/2),y,RZ((y0p+y1)/2));m.userData.board='port';rs.add(m);return m};
  /* đường Example St (px 150–215) chạy dọc phía sau, vạch giữa đường */
  flat([150,-600,215,2300],'asph',2.14,.1);flat([180,-600,184,2300],'conc',2.2,.04);
  /* nhà xưởng / kho (px gx0,gy0,gx1,gy1) — màu mái đọc từ ảnh */
  for(const [r,h,c] of [[[515,108,920,250],9,'rust'],[[455,275,675,425],9,'dark'],[[650,0,990,100],3,'orange'],[[750,430,795,480],4,'dark'],[[800,345,885,435],2,'orange'],
      [[450,605,555,695],8,'white'],[[440,695,650,835],8,'rust'],[[650,755,705,850],5,'teal'],[[600,470,700,525],4,'grey'],[[420,455,500,480],3,'teal'],
      [[285,590,400,670],5,'grey'],[[280,670,330,745],5,'red'],[[330,670,400,745],5,'rust'],[[320,745,400,830],5,'white'],
      [[315,890,700,970],8,'rust'],[[335,1030,400,1075],4,'red'],[[450,1030,470,1075],4,'red'],[[470,1030,640,1070],4,'white'],[[300,1115,350,1150],4,'grey'],[[355,1115,400,1160],4,'white'],[[470,1110,550,1150],4,'rust'],[[570,1110,610,1160],4,'rust'],
      [[315,1385,665,1610],14,'rust'],[[275,1395,325,1600],8,'white'],[[505,1715,705,1792],8,'rust'],[[390,1715,450,1792],6,'white'],[[250,1700,330,1780],5,'white']])box(r,h,c);
  flat([605,555,695,585],'green');flat([605,600,695,635],'green');   /* 2 sân bóng rổ */
  flat([660,1255,750,1290],'green',SURF+.04);flat([760,1370,820,1470],'green',SURF+.04);
  /* bãi / sân xưởng đóng tàu Site B Yard bên cạnh: đường ray + cần trục xanh */
  flat([300,1175,700,1185],'dark');flat([300,1195,700,1205],'dark');
  /* cần trục cổng (gantry) chạy trên 2 ray của xưởng Site B Yard */
  {const cm=new T.MeshStandardMaterial({color:new T.Color(0x2f62b8).multiplyScalar(.7),roughness:.6,metalness:.3}),ym=new T.MeshStandardMaterial({color:new T.Color(0xe0b020).multiplyScalar(.7),roughness:.6}),cg=new T.Group(),zc=RZ(1190),zs=(1205-1175)*.2935/2+.4,H=17;
    cg.position.set(RX(470),SURF,zc);cg.userData.board='port';rs.add(cg);
    const add=(g,x,y,z,m)=>{const q=new T.Mesh(g,m);q.position.set(x,y,z);q.userData.board='port';cg.add(q);return q};
    for(const sz of [-zs,zs])for(const sx of [-4,4]){add(new T.BoxGeometry(.7,H,.7),sx,H/2,sz,cm);add(new T.BoxGeometry(.5,.5,.5),sx,.25,sz,ym)}
    for(const sz of [-zs,zs])add(new T.BoxGeometry(9,.8,.7),0,H,sz,cm);
    add(new T.BoxGeometry(1.1,1.1,zs*2+14),0,H+.7,0,cm);add(new T.BoxGeometry(1.8,1.2,2),0,H+.1,1,ym);add(new T.BoxGeometry(.12,H*.55,.12),0,H*.45,1,new T.MeshStandardMaterial({color:0x222222}));add(new T.BoxGeometry(.9,.5,.5),0,H*.18,1,ym)}

  /* cầu tàu chữ T lân cận (phía bắc) + đường dẫn */
  flat([760,285,1010,325],'conc',SURF-.15,.3);flat([1010,230,1150,420],'conc',SURF-.15,.3);
  /* sà lan / tàu đang neo bên cạnh cầu tàu bắc và ở xưởng phía nam */
  const hull=(r0,c,cab)=>{const r=clipR(r0);if(!r)return;const [x0,y0p,x1,y1]=r,w=(x1-x0)*.2935,d=(y1-y0p)*.2935,m=new T.Mesh(new T.BoxGeometry(w,2.1,d),M[c]);m.position.set(RX((x0+x1)/2),TIDE0+.4,RZ((y0p+y1)/2));m.userData.board='port';rs.add(m);if(cab){const k=new T.Mesh(new T.BoxGeometry(w*.7,2.4,d*.22),M.white);k.position.set(m.position.x,TIDE0+2.5,RZ(y0p+(y1-y0p)*.85));k.userData.board='port';rs.add(k)}};
  const TIDE0=0;
  hull([1100,280,1150,420],'blue',false);hull([1150,250,1235,440],'grey',true);hull([830,1460,920,1720],'orange',true);hull([900,1490,970,1670],'blue',true);
  /* ── cảng ── */
  const portP=Promise.resolve({json:{materials:[],nodes:[],meshes:[]},acc:()=>null}).then(({json,acc})=>{
    const mats=json.materials.map(stdMat),parts=[];api._fender=[];
    for(const nd of json.nodes){if(nd.mesh==null)continue;const nm=nd.name||'';if(/^Mat_|Port_Mobile_Crane|Hinterland|Warehouse_Walls_Ind|Warehouse_Roof_|Hangar_SageGreen|Office_Sign_Blue|Warehouse_NightGlow|Slipway_Rails|DryDocked_Barges/.test(nm))continue;const p=json.meshes[nd.mesh].primitives[0];   /* nhà xưởng cách điệu của file gốc → thay bằng khu vực dựng theo bản đồ vệ tinh thật (realSurroundings) */
      if(/PortFenders/.test(nm)){api._fender.push({g:geom(json,acc,p),mat:mats[p.material]});continue}   /* phao bóng cam + nắp xanh: đặt theo mạn tàu (viewer của team) */
      let gg=geom(json,acc,p);
      if(nm==='Port_Mobile_Crane_Yellow'){const I=gg.index.array,Pp=gg.attributes.position.array,keep=[];for(let t=0;t<I.length;t+=3)if(Pp[I[t]*3]>=10&&Pp[I[t+1]*3]>=10&&Pp[I[t+2]*3]>=10)keep.push(I[t],I[t+1],I[t+2]);gg.setIndex(keep)}   /* mảnh vàng treo lơ lửng cao 7–8 m phía bờ (x −18…−9) của file gốc → bỏ, chỉ giữ cần trục trên đầu cầu */
      parts.push({g:gg,key:p.material,mat:mats[p.material],name:nm})}
    for(const o of mergeByMat(parts)){const m=new T.Mesh(o.g,o.mat);m.userData.board='port';m.frustumCulled=false;G.add(m)}});
  /* ── tàu neo cầu tàu (AM1270, hướng mũi về phía nam) ── */
  const BP={x:38.23,z:3.4};   /* gốc mô hình tàu (đuôi) trong khung cảng; thân tàu dài 13,7 m dọc theo z; mạn Trái-mô hình (z_m +) sát cầu */
  const bg=new T.Group();bg.position.set(BP.x,TIDE,BP.z);bg.rotation.y=-Math.PI/2;G.add(bg);api.boat=bg;
  /* ── mô hình tàu neo cầu: AM1270 (mặc định) hoặc AM1370 theo SC trong báo cáo bảo vệ + model của lịch sản xuất (05/12/2026) ── */
  const SPN={fenders:[],cleats:[],Y:1.0,SP:[[3.0,2.3],[5.0,2.3],[7.0,2.3],[9.0,2.3],[10.2,.8],[10.2,-.8],[10.2,-2.3],[4.0,-2.3,1],[6.5,-2.3,1],[9.0,-2.3,1]],via:[[10.2,.8],[10.2,-2.3]],ladder:[7.4,2.3],sideAft:[3.3,2.3]};
  const MODELS={AM1270:Object.assign({glb:'boat/nova13.glb',len:13,bpx:38.23},SPN),AM1370:Object.assign({glb:'boat/nova13.glb',len:13,bpx:38.5},SPN)};
  let curModel='AM1270',modelObjs=[];
  const loadModel=(name)=>{const M=MODELS[name];
    return FUTURE.load(M.glb,T).then(g=>{
    for(const o of modelObjs){bg.remove(o)}modelObjs=[];
    g.position.x=M.len/2;g.traverse(o=>{if(o.isMesh){o.userData.board='port';o.frustumCulled=false}});bg.add(g);modelObjs.push(g);
    const sg=new T.Group();sg.visible=false;bg.add(sg);modelObjs.push(sg);api.sails=sg;
    api._deck=[];for(const n of ['Hull_Port','Hull_Stbd']){const o=g.userData.parts[n];if(o)api._deck.push(o)}
    curModel=name;BP.x=M.bpx;bg.position.x=BP.x;})};
  const boatP=loadModel('AM1270');
  /* chiều cao boong tại (x_m, z_m) của mô hình tàu: bắn tia từ trên xuống các tấm boong */
  api.deckY=(xm,zm)=>{const fb=xm<=3.9?1.1:1.75;if(!api._deck||!api._deck.length)return fb;G.updateMatrixWorld(true);const o=bg.localToWorld(new T.Vector3(xm,2.2,zm)),rc=new T.Raycaster(o,new T.Vector3(0,-1,0),0,4*PS),h=rc.intersectObjects(api._deck,false);
    if(!h.length)return fb;const y=bg.worldToLocal(h[0].point.clone()).y;return Math.max(.6,Math.min(2.1,y))};
  /* điểm đứng trên boong (x_m, z_m trong khung mô hình tàu) → toạ độ cảng (x,y,z): x_c = BP.x − z_m, z_c = BP.z + x_m */
  api.boatPt=(xm,zm,y)=>({x:BP.x-zm,y:(y??api.deckY(xm,zm))+TIDE,z:BP.z+xm});
  api.boatLocal=(xm,zm,y)=>({xm,zm,y});   /* toạ độ trong hệ mô hình tàu (nhân vật đã lên tàu là con của nhóm tàu nên đi theo tàu / thủy triều) */
  /* phao + dây neo buộc tàu vào cầu tàu (theo viewer của team: 3 phao bóng cam kèm dây buộc lan can, 4 dây neo trắng từ cọc tàu tới cọc bờ) */
  const moor=new T.Group();G.add(moor);api.moor=moor;
  const SPEC={fenders:[{bx:2.35,sy:-3.471,z:1.34,tie:[2.27,-3.367,2.31]},{bx:6.00,sy:-3.491,z:1.40,tie:[5.95,-3.378,2.55]},{bx:9.55,sy:-3.353,z:1.36,tie:[9.00,-3.295,2.52]}],cleats:[[11.45,-3.15,1.72],[1.36,-3.36,1.48],[8.85,-3.32,1.84],[5.10,-3.44,1.92]],bollardZ:[17,1,9,17]};
  const rope=(pts,r,col)=>{const m=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p.x,p.y,p.z))),Math.max(6,pts.length*4),r,6,false),new T.MeshStandardMaterial({color:col,roughness:.85}));moor.add(m);return m};
  function clearMoor(){while(moor.children.length){const m=moor.children.pop();if(m.geometry&&m.geometry.type==='TubeGeometry')m.geometry.dispose()}}
  let tideBuilt=null;
  function buildMoor(){tideBuilt=TIDE;
    for(const f of SPEC.fenders){const H=api.boatPt(f.bx,-f.sy,f.z),gap=Math.max(.6,H.x-34),rx=gap/2,sx=rx/.4,syz=Math.max(.95,Math.min(1.16,1+(.43-rx)*.55));
      for(const fp of api._fender){const m=new T.Mesh(fp.g,fp.mat);m.position.set(34+rx,H.y,H.z);m.scale.set(sx,syz,syz);m.userData.board='port';moor.add(m)}
      const eye={x:34+rx,y:H.y+.47*syz,z:H.z},rail=api.boatPt(f.tie[0],-f.tie[1],f.tie[2]);rope([eye,{x:(eye.x+rail.x)/2,y:(eye.y+rail.y)/2-.04,z:(eye.z+rail.z)/2},rail],.035,0xe6d9b8)}
    SPEC.cleats.forEach((c,i)=>{const a=api.boatPt(c[0],-c[1],c[2]),b={x:33.55,y:2.98,z:SPEC.bollardZ[i]},mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2-.16,z:(a.z+b.z)/2};rope([a,{x:a.x+(mid.x-a.x)*.5,y:a.y+(mid.y-a.y)*.5-.06,z:a.z+(mid.z-a.z)*.5},mid,{x:mid.x+(b.x-mid.x)*.5,y:mid.y+(b.y-mid.y)*.5-.05,z:mid.z+(b.z-mid.z)*.5},b],.085,0xe6d9b8)})}
  const applyModelSpec=()=>{const M=MODELS[curModel];SPEC.fenders=M.fenders;SPEC.cleats=M.cleats;
    api.spots=M.SP.map(([xm,zm,far])=>({...api.boatPt(xm,zm,M.Y),xm,zm,y0:M.Y,via:far?M.via:[],side:1}));
    api.ladder=api.boatPt(M.ladder[0],M.ladder[1],M.Y);api.ladderTop={x:33.0,y:2.35,z:api.ladder.z};api.sideAft=api.boatPt(M.sideAft[0],M.sideAft[1],M.Y)};
  api.model=()=>curModel;
  api.setModel=(name)=>{if(!MODELS[name]||name===curModel||api._swapping)return Promise.resolve(false);api._swapping=true;
    return loadModel(name).then(()=>{applyModelSpec();clearMoor();buildMoor();api.setBoat(BS.present,BS.away,true);api._swapping=false;return true}).catch(e=>{api._swapping=false;console.warn('port model',e);return false})};
  api.ready=Promise.all([portP,boatP]).then(()=>{
    /* chỗ đứng trên boong (x_m, z_m, y cục bộ) lấy từ bản đồ độ cao thật của mô hình: mạn sát cầu (zm 2,9) + mũi + mạn xa, đều có khoảng trống phía trên */
    applyModelSpec();api.loaded=true;
    const Y=MODELS.AM1270.Y;
    /* đường đi THẬT trên cầu tàu chữ T (xác định từ mặt boong của mô hình cảng): bờ → cầu dẫn z≈−1 (rộng 6 m, x −6…34) → đầu cầu (x 24…34, z −34…27) */
    api.gate={x:-3,y:2.35,z:-1};api.lane={x:30.5,y:2.35};
    api.pier=(z)=>[api.gate,{x:api.lane.x,y:2.35,z:-1},{x:api.lane.x,y:2.35,z}];   /* bờ → dọc cầu dẫn → rẽ lên đầu cầu tới độ sâu z */
    api.post={x:26,y:2.35,z:16};   /* chòi bảo vệ trên đầu cầu, sát tàu (x 24,5…27,5) */
    buildMoor();
  });

  /* ═══════ CHẾ ĐỘ THỬ BIỂN (bản rút gọn của viewer "Cảng Demo → Biển Ngoài khơi" của team 3D) ═══════
     Tuyến 28 điểm TỰ SINH (Demo → sông Demo → cửa sông → ngoài khơi, ~63 km) vẽ thu nhỏ; tàu đứng yên ở gốc "đấu trường", bờ sông / mốc / cầu trượt về phía sau
     (mọi vị trí tính tương đối so với tàu nên không mất độ chính xác số). Tua nhanh thời gian (×60…×600) — số km / hải lý / giờ trên bảng là số MÔ PHỎNG, không phải đo thật. */
  const RT=[[35.0,-40.0,185,'Cảng Demo','Demo Harbor'],[34.99719,-39.99004,195,'Rời cầu cảng ra luồng chính','Leaving the pier'],[34.99303,-39.98006,210,'Sông Demo','Demo River'],[34.9877,-39.97013,220,'Cầu Demo 1','Demo Bridge 1','bridge'],[34.98151,-39.96013,240,'Khúc sông 2','River bend 2'],[34.97484,-39.94976,380,'Khúc sông 3','River bend 3'],[34.96812,-39.93861,420,'Khúc sông 4','River bend 4'],[34.96186,-39.92628,460,'Khúc sông 5','River bend 5'],[34.9566,-39.91255,480,'Khúc sông 6','River bend 6'],[34.95288,-39.89742,410,'Khúc sông 7','River bend 7'],[34.95108,-39.88112,340,'Cầu Demo 2','Demo Bridge 2','bridge'],[34.95134,-39.86401,270,'Khúc sông 9','River bend 9'],[34.95355,-39.84645,250,'Khúc sông 10','River bend 10'],[34.9573,-39.8286,240,'Khúc sông 11','River bend 11'],[34.96202,-39.8104,255,'Khúc sông 12','River bend 12'],[34.96699,-39.7916,240,'Khúc sông 13','River bend 13'],[34.97141,-39.77192,260,'Khúc sông 14','River bend 14'],[34.97444,-39.75119,275,'Khúc sông 15','River bend 15'],[34.97533,-39.7295,290,'Khúc sông 16','River bend 16'],[34.97736,-39.70727,440,'Cửa sông','River mouth'],[34.97549,-39.65907,520,'Vùng nước mở 1','Open water 1'],[34.96766,-39.61109,950,'Vùng nước mở 2','Open water 2'],[34.95479,-39.56404,2200,'Vùng nước mở 3','Open water 3'],[34.93835,-39.51795,3200,'Vùng nước mở 4','Open water 4'],[34.92007,-39.47214,4000,'Vùng nước mở 5','Open water 5'],[34.90186,-39.42558,4200,'Vùng nước mở 6','Open water 6'],[34.88566,-39.37722,4500,'Vùng nước mở 7','Open water 7'],[34.87339,-39.3265,5000,'Ngoài khơi','Offshore']];
  const K=.036,WID=2.4,STEP=20,AP={x:-330,z:130};   /* K: đơn vị cảnh / m dọc tuyến; WID: phóng to bề rộng sông; AP: vị trí đấu trường trong sảnh */
  const MLAT=110610,MLON=111320*Math.cos(35*Math.PI/180);
  const R0=RT.map(r=>({x:(r[1]-RT[0][1])*MLON,y:(r[0]-RT[0][0])*MLAT,hw:r[2],lat:r[0],lon:r[1],vi:r[3],en:r[4],bridge:r[5]==='bridge'}));
  const DN=[];{let cum=0,prev=null;const kn=[];   /* Catmull-Rom qua 28 điểm → lấy mẫu 8 m rồi lấy lại mẫu đều 20 m theo độ dài cung */
    const cr=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
    const dense=[];for(let i=0;i<R0.length-1;i++){const p0=R0[Math.max(0,i-1)],p1=R0[i],p2=R0[i+1],p3=R0[Math.min(R0.length-1,i+2)];
      for(let k=0;k<(i===R0.length-2?21:20);k++){const t=k/20;dense.push({x:cr(p0.x,p1.x,p2.x,p3.x,t),y:cr(p0.y,p1.y,p2.y,p3.y,t),hw:p1.hw+(p2.hw-p1.hw)*t,knot:k===0?i:(i===R0.length-2&&k===20?i+1:-1)})}}
    const cumA=[0];for(let i=1;i<dense.length;i++)cumA.push(cumA[i-1]+Math.hypot(dense[i].x-dense[i-1].x,dense[i].y-dense[i-1].y));
    const L=cumA[cumA.length-1];R0.forEach((w,i)=>{const di=dense.findIndex(d=>d.knot===i);w.s=di>=0?cumA[di]:L});
    let j=0;for(let s=0;s<=L;s+=STEP){while(j<dense.length-2&&cumA[j+1]<s)j++;const f=(s-cumA[j])/Math.max(1e-6,cumA[j+1]-cumA[j]),a=dense[j],b=dense[j+1];DN.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,hw:a.hw+(b.hw-a.hw)*f})}}
  const LEN=R0[R0.length-1].s;
  const at=s=>{s=Math.max(0,Math.min(LEN-1,s));const i=Math.min(DN.length-2,Math.floor(s/STEP)),f=s/STEP-i,a=DN[i],b=DN[i+1],c=DN[Math.min(DN.length-1,i+2)],d=DN[Math.max(0,i-1)];
    let tx=c.x-d.x,ty=c.y-d.y;const l=Math.hypot(tx,ty)||1;return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,hw:a.hw+(b.hw-a.hw)*f,tx:tx/l,ty:ty/l}};
  const V={active:false,paused:false,done:false,s:0,kn:0,accel:250,cam:'chase',tws:12,simSec:0,route:R0,len:LEN,K,AP,hdg:0,phi:0,next:0,mode:'idle'};
  const AR=new T.Group();AR.position.set(AP.x,0,AP.z);AR.visible=false;const BH=new T.Group();BH.scale.setScalar(PS);AR.add(BH);
  const sea2=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshStandardMaterial({color:0x2b86a8,roughness:.6,metalness:0}));sea2.rotation.x=-Math.PI/2;sea2.position.y=-.02;AR.add(sea2);
  const caus2=caus.clone();caus2.needsUpdate=true;caus2.repeat.set(55,55);const REP=55,TILE=1500/REP;
  const sh2=new T.Mesh(new T.PlaneGeometry(1500,1500),new T.MeshBasicMaterial({map:caus2,transparent:true,opacity:.12,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));sh2.rotation.x=-Math.PI/2;sh2.position.y=.03;AR.add(sh2);
  const NB=110,BSTEP=190;   /* mẫu bờ: 190 m một điểm, lùi ~1.600 m, tới ~19.000 m */
  const mkBank=()=>{const g=new T.BufferGeometry(),pos=new Float32Array(NB*2*3),idx=[];for(let i=0;i<NB-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}const nr=new Float32Array(NB*2*3);for(let i=0;i<NB*2;i++)nr[i*3+1]=1;g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nr,3));g.setIndex(idx);
    const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0x35603a,roughness:.95,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.frustumCulled=false;AR.add(m);return m};
  const bankL=mkBank(),bankR=mkBank();
  const lbl=(txt)=>{const c=document.createElement('canvas');c.width=640;c.height=120;const g=c.getContext('2d');g.fillStyle='rgba(8,16,34,.78)';g.fillRect(0,0,640,120);g.strokeStyle='#7dd3fc';g.lineWidth=5;g.strokeRect(3,3,634,114);g.fillStyle='#e0f2fe';g.font='700 46px Inter,system-ui,sans-serif';g.textAlign='center';g.fillText(txt.length>26?txt.slice(0,25)+'…':txt,320,76);
    const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const sp=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false}));sp.scale.set(15,2.8,1);sp.renderOrder=11;sp.visible=false;AR.add(sp);return sp};
  V.labels=R0.map((w,i)=>({sp:lbl(w.vi),i}));
  const bridgeMat=new T.MeshStandardMaterial({color:0xcfd6df,roughness:.6}),bridges=[];
  for(const w of R0)if(w.bridge){const g=new T.Group(),deck=new T.Mesh(new T.BoxGeometry(1,.7,3),bridgeMat),pa=new T.Mesh(new T.BoxGeometry(1,16,1.2),bridgeMat),pb=pa.clone();g.add(deck,pa,pb);g.userData={w,deck,pa,pb};g.visible=false;AR.add(g);bridges.push(g)}
  const wakeTex=ctex(256,64,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,0);gr.addColorStop(0,'rgba(255,255,255,.9)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
  const wakeMat=new T.MeshBasicMaterial({map:wakeTex,transparent:true,opacity:.6,depthWrite:false,toneMapped:false,side:T.DoubleSide}),WK=new T.Group();
  for(const [z0,rot,wd] of [[0,0,3.4],[1.7,-.2,1.2],[-1.7,.2,1.2]]){const m=new T.Mesh(new T.PlaneGeometry(26,wd),wakeMat);m.rotation.x=-Math.PI/2;m.rotation.z=rot;m.position.set(-6.8-13,.06,z0+.3);WK.add(m)}
  BH.add(WK);
  const tmp=new T.Color();let tAcc=0;
  api.voyageGroup=AR;
  V.start=()=>{if(!api.loaded||V.active)return false;moor.visible=false;bg.visible=true;V.active=true;V.done=false;V.paused=false;V.s=0;V.simSec=0;V.mode='sail';AR.visible=true;
    BH.add(bg);bg.position.set(-6.8,TIDE,.3);bg.rotation.set(0,0,0);if(api.sails)api.sails.visible=true;return true};
  V.stop=()=>{if(!V.active)return;moor.visible=true;V.active=false;V.mode='idle';AR.visible=false;if(api.sails)api.sails.visible=false;G.add(bg);bg.rotation.set(0,-Math.PI/2,0);applyBoat()};
  V.jump=i=>{if(!V.active)V.start();V.s=Math.max(0,Math.min(LEN-60,R0[i].s));V.done=false};
  V.update=(dt,t)=>{if(!V.active)return;
    const p=at(V.s);V.hdg=((Math.atan2(p.tx,p.ty)*180/Math.PI)+360)%360;V.phi=Math.atan2(p.ty,p.tx);
    if(!V.paused&&!V.done){const base=V.s<400?2.5+V.s/400*5.5:(V.s>R0[21].s?9.6:8.6);V.kn=base+.5*Math.sin(t*.35);V.s+=V.kn*.5144*V.accel*dt;V.simSec+=V.accel*dt;if(V.s>=LEN-30){V.s=LEN-30;V.done=true;V.kn=0}}
    else if(V.done)V.kn=0;
    V.tws=WX.has?Math.max(0,WX.spd*1.944+.6*Math.sin(t*.11)):12+2*Math.sin(t*.11)+Math.sin(t*.37);   /* có gió thật HCM thì dùng, không thì mô phỏng */V.next=R0.findIndex(w=>w.s>V.s+5);if(V.next<0)V.next=R0.length-1;
    const P=at(V.s),Pn={x:P.x*K,z:-P.y*K};
    BH.rotation.y=V.phi;BH.rotation.z=0;bg.rotation.x=.045*Math.sin(t*.9)+(V.kn>1?.05:0);bg.position.y=TIDE+Math.sin(t*1.3)*.03;
    wakeMat.opacity=Math.min(.65,V.kn/9*.65);
    /* biển / sông đổi màu theo bề rộng luồng */
    tmp.setHex(0x1b4a42).lerp(new T.Color(0x0a3f60),Math.max(0,Math.min(1,(P.hw-400)/1800)));sea2.material.color.copy(tmp);
    caus2.offset.x=(P.x*K)/TILE;caus2.offset.y=(P.y*K)/TILE;
    /* bờ trái / phải: dải đất dọc luồng (tương đối so với tàu) */
    for(const side of [1,-1]){const m=side>0?bankL:bankR,pos=m.geometry.attributes.position.array;
      for(let i=0;i<NB;i++){const sj=V.s-1600+i*BSTEP,q=at(sj),nx=-q.ty*side,ny=q.tx*side,inW=q.hw*K*WID,ox=(q.x*K-Pn.x),oz=(-q.y*K-Pn.z),dx=nx,dz=-ny;
        pos[i*6]=ox+dx*inW;pos[i*6+1]=.02;pos[i*6+2]=oz+dz*inW;pos[i*6+3]=ox+dx*(inW+420);pos[i*6+4]=.02;pos[i*6+5]=oz+dz*(inW+420)}
      m.geometry.attributes.position.needsUpdate=true}
    for(const L of V.labels){const w=R0[L.i],d=(w.s-V.s)*K,vis=d>-60&&d<330&&w.s>0;L.sp.visible=vis;if(vis){const q=at(w.s),nx=-q.ty,ny=q.tx,off=q.hw*K*WID+9;L.sp.position.set(q.x*K-Pn.x+nx*off,7,-q.y*K-Pn.z-ny*off)}}
    for(const g of bridges){const w=g.userData.w,d=(w.s-V.s)*K;g.visible=d>-80&&d<380;if(!g.visible)continue;const q=at(w.s),nx=-q.ty,ny=q.tx,wd=q.hw*K*WID+4;g.position.set(q.x*K-Pn.x,0,-q.y*K-Pn.z);g.rotation.y=Math.atan2(ny,nx);   /* trục x của cầu = hướng ngang sông */
      g.userData.deck.scale.set(wd*2,1,1);g.userData.deck.position.set(0,15.5,0);g.userData.pa.position.set(-wd,7.5,0);g.userData.pb.position.set(wd,7.5,0)}
  };
  V.pos=()=>{const p=at(V.s);return {lat:R0[0].lat+p.y/MLAT,lon:R0[0].lon+p.x/MLON}};
  api.voyage=V;
    /* ── thủy triều + trạng thái tàu (có mặt / ra khơi / vắng) ── */
  const BS={present:true,away:false,loc:0,vis:true,dir:1};   /* dir: +1 đang ra khơi, −1 đang quay về (tàu quay về phải chạy TIẾN, quay mũi vào cảng — không chạy lùi) */   /* loc: 0 = đậu cầu tàu → 1 = đã đi xa khuất tầm nhìn */
  const dep=new T.CatmullRomCurve3([new T.Vector3(BP.x,0,BP.z),new T.Vector3(39,0,22),new T.Vector3(46,0,48),new T.Vector3(70,0,70),new T.Vector3(125,0,86)]);
  /* ĐƯỜNG VỀ (sửa 08/12/2026): các điểm là vị trí ĐUÔI tàu, còn thân tàu dài ~14–15 m nằm PHÍA TRƯỚC đuôi → đường cũ rẽ chữ U sát đầu cầu (x 45, z −24) làm mũi tàu quét xuyên cầu tàu (đã tính: lấn ~2,8 m).
     Đường mới: vào từ ngoài sông, chạy lên phía bắc VƯỢT QUA đầu cầu chữ T (z < −34), quay vòng ngoài đó, rồi thẳng xuống phía nam song song cầu, lệch ra ~3 m và ép dần vào chỗ neo (mạn tàu luôn ≥ ~0,3 m cách mặt cầu).
     Kiểm bằng mô phỏng hình học thân tàu (AM1270 13,9×7,0 m; AM1370 15×7,5 m) — chưa xem trên trình duyệt. */
  const retC={};const retFor=bx=>retC[bx]||(retC[bx]=(()=>{const lin=[];for(let i=0;i<=7;i++)lin.push(new T.Vector3(bx+3.0*Math.pow(1-i/7,1.5),0,-50+46*i/7));
    return new T.CatmullRomCurve3([new T.Vector3(125,0,86),new T.Vector3(86,0,78),new T.Vector3(66,0,52),new T.Vector3(62,0,16),new T.Vector3(60,0,-14),new T.Vector3(58,0,-36),new T.Vector3(53,0,-56),new T.Vector3(45,0,-62),new T.Vector3(43,0,-57),...lin,new T.Vector3(bx,0,.5),new T.Vector3(bx,0,BP.z)])})());
  api.setTide=z=>{TIDE=z;sea.position.y=z-.05;sh.position.y=z+.02;if(api.loaded&&BS.loc===0&&tideBuilt!==null&&Math.abs(z-tideBuilt)>.1){clearMoor();buildMoor()}};
  api.tide=()=>TIDE;
  api.setBoat=(present,away,instant)=>{BS.present=!!present;BS.away=!!away;if(instant||!present){BS.loc=(present&&!away)?0:1;if(!present||instant)applyBoat()}};
  api.boatState=()=>BS;
  function applyBoat(){if(V.active)return;const u=BS.loc,e=u*u*(3-2*u),back=BS.dir<0&&u>0,rc=back?retFor(BP.x):null,pt=back?rc.getPoint(1-e):dep.getPoint(e),tg=back?rc.getTangent(1-e):dep.getTangent(e);
    bg.visible=BS.present&&u<.999;bg.position.set(pt.x,TIDE,pt.z);bg.rotation.y=Math.atan2(-tg.z,tg.x);if(u===0){bg.position.set(BP.x,TIDE,BP.z);bg.rotation.y=-Math.PI/2}
    moor.visible=u<.004&&BS.present;if(api.sails)api.sails.visible=u>.02}
  /* ── thời tiết thật (gió HCM) + thước đo thủy triều (28/11/2026) ──
     Quy ước khung: Đông = +x thế giới, Bắc = −z thế giới (cùng khung với tuyến thử biển); hướng thật của cầu tàu CHƯA hiệu chỉnh → chiều gió trên cảnh là tương đối. */
  const WX={ox:0,oz:0,spd:0,gust:0,toX:0,toZ:1,yaw:0,has:false,lvl:null};
  api.setWind=(fromDeg,spd,gust)=>{const to=(fromDeg+180)*Math.PI/180,v=new T.Vector3(Math.sin(to),0,-Math.cos(to)),q=new T.Quaternion();G.updateMatrixWorld(true);G.getWorldQuaternion(q).invert();v.applyQuaternion(q);
    WX.toX=v.x;WX.toZ=v.z;WX.spd=spd;WX.gust=gust||spd;WX.has=true;WX.yawT=Math.atan2(v.x,v.z);
    SEAU.uWD.value.set(v.x,-v.z);SEAU.uAmp.value=Math.min(.16,.025+.022*spd);SEAU.uSp.value=spd;caus.rotation=-Math.atan2(-v.z,v.x)};   /* sóng chạy theo chiều gió THỔI TỚI; biên độ ~ tốc độ gió */
  api.initWx=()=>{if(WX.built||!api.ladderTop)return;WX.built=true;const lt=api.ladderTop,g=new T.Group();g.userData.board='port';G.add(g);
    /* cột cờ gió (windsock) ở đầu cầu tàu */
    const pole=new T.Mesh(new T.CylinderGeometry(.05,.07,3.8,8),new T.MeshStandardMaterial({color:0xd9dee6,roughness:.5,metalness:.4}));pole.position.set(32.8,2.35+1.9,lt.z-5.2);g.add(pole);
    const hub=new T.Group();hub.position.set(32.8,2.35+3.8,lt.z-5.2);g.add(hub);const sock=new T.Group();hub.add(sock);WX.hub=hub;WX.sock=sock;
    const rm=new T.Mesh(new T.TorusGeometry(.25,.02,6,16),new T.MeshStandardMaterial({color:0xd9dee6}));sock.add(rm);
    WX.segs=[];for(let i=0;i<5;i++){const r0=.25-i*.032,r1=.25-(i+1)*.032,s_=new T.Group();const m=new T.Mesh(new T.CylinderGeometry(r1,r0,.46,12,1,true),new T.MeshStandardMaterial({color:i%2?0xf5f5f5:0xff6a1a,roughness:.8,side:T.DoubleSide}));m.rotation.x=Math.PI/2;m.position.z=.23;s_.add(m);s_.position.z=i*.46;sock.add(s_);WX.segs.push(s_)}
    /* thước thủy triều gắn mặt cầu tàu (nhìn từ phía nước): vạch 0,5 m, số theo mực nước trong cảnh (0 = mực trung bình) */
    const cv=document.createElement('canvas');cv.width=96;cv.height=640;const c=cv.getContext('2d');c.fillStyle='#f4f1e6';c.fillRect(0,0,96,640);const Y0=2.4,Y1=-2.2,PXM=640/(Y0-Y1);
    for(let lv=-2.0;lv<=2.01;lv+=.1){const y=(Y0-lv)*PXM,big=Math.abs(lv*10%5)<.01,whole=Math.abs(lv%1)<.01;c.fillStyle=lv<0?'#b3261e':'#0b3d91';c.fillRect(0,y-2,big?44:22,4);if(big){c.font='700 22px Inter,Arial';c.textAlign='left';c.fillText((lv>0?'+':'')+lv.toFixed(1),48,y+7)}if(whole){c.fillRect(0,y-4,60,8)}}
    c.fillStyle='#1a1a1a';c.fillRect(0,0,6,640);
    const tx=new T.CanvasTexture(cv);tx.encoding=T.sRGBEncoding;const gm=new T.Mesh(new T.PlaneGeometry(.55,(Y0-Y1)),new T.MeshBasicMaterial({map:tx,toneMapped:false,side:T.DoubleSide}));gm.position.set(34.03,(Y0+Y1)/2,lt.z+2.6);gm.rotation.y=Math.PI/2;g.add(gm);
    const mk=document.createElement('canvas');mk.width=256;mk.height=64;WX.mkc=mk;const mt=new T.CanvasTexture(mk);mt.encoding=T.sRGBEncoding;const ms=new T.Sprite(new T.SpriteMaterial({map:mt,transparent:true,depthTest:false,toneMapped:false}));ms.scale.set(2.4,.6,1);ms.position.set(34.6,0,lt.z+2.6);ms.renderOrder=12;g.add(ms);WX.mk=ms;WX.mkt=mt;WX.lvl=null;
    WX.gauge=gm};
  api.updateWx=(t,dt)=>{SEAU.uT.value=t;if(!WX.built)return;
    const k=Math.min(1,dt*2);let dy=(WX.yawT??0)-(WX.yaw??0);while(dy>Math.PI)dy-=2*Math.PI;while(dy<-Math.PI)dy+=2*Math.PI;WX.yaw+=dy*k;
    const sp=WX.has?WX.spd:0,gust=Math.max(0,(WX.gust||sp)-sp),flap=Math.sin(t*(3+sp))*.05*Math.min(1,sp/3),pw=Math.min(1,sp/6);   /* gió ≥ 6 m/s: túi gió thẳng ngang */
    WX.hub.rotation.y=WX.yaw+flap;WX.sock.rotation.x=(1-pw)*1.25+Math.sin(t*2.3)*.03*Math.min(1,gust);
    WX.segs.forEach((s_,i)=>{s_.rotation.x=-(1-pw)*.35+Math.sin(t*(4+sp)-i*.9)*.05*(i+1)*Math.min(1,.3+sp/5)});
    const lv=Math.round(TIDE*50)/50;if(lv!==WX.lvl){WX.lvl=lv;const c=WX.mkc.getContext('2d');c.clearRect(0,0,256,64);c.fillStyle='rgba(8,16,34,.88)';c.fillRect(0,6,200,52);c.strokeStyle='#7dd3fc';c.lineWidth=3;c.strokeRect(2,8,196,48);c.fillStyle='#e0f2fe';c.font='700 34px Inter,Arial';c.textAlign='left';c.fillText('◀ '+(lv>=0?'+':'')+lv.toFixed(2)+' m',12,45);WX.mkt.needsUpdate=true}
    WX.mk.position.y=TIDE+.02;
    const sk=WX.has?.0016*(.4+WX.spd):.0004;WX.ox-=dt*sk*WX.toX*6;WX.oz+=dt*sk*WX.toZ*6};   /* hoa nước trôi theo chiều gió */
  api.update=(t)=>{caus.offset.x=(t*.002+WX.ox)%1;caus.offset.y=(t*.0012+WX.oz)%1;const dtw=Math.min(.1,Math.max(0,t-(api._wt??t)));api._wt=t;api.updateWx(t,dtw);const dt=Math.min(.1,Math.max(0,t-(api._vt??t)));if(V.active)V.update(dt,t);else if(api.boat){const tg=(BS.present&&!BS.away)?0:1;if(BS.loc!==tg){BS.dir=tg>BS.loc?1:-1;const st=dt/16;BS.loc=tg>BS.loc?Math.min(1,BS.loc+st):Math.max(0,BS.loc-st);}applyBoat();bg.position.y=TIDE+Math.sin(t*1.05)*.025;bg.rotation.x=Math.sin(t*.7)*.005}api._vt=t};
  /* ═══ BẦU TRỜI CẢNG DEMO (02/12/2026) — chỉ hiện trong chế độ xem cảng / thử biển ═══
     Mặt trời: vị trí THẬT theo giờ hiện tại (Example City 10,75°N 106,74°E, UTC+7) → mọc hướng Đông, lặn hướng Tây.
     Hướng la bàn trong cảnh: bản đồ vệ tinh quay bắc lên → +x cục bộ cảng = ĐÔNG, +z = NAM ⇒ trong thế giới: Bắc = +X, Đông = +Z. (Hướng thật của cầu tàu vẫn chưa hiệu chỉnh tới từng độ.)
     Mây / mưa / sương theo thời tiết thật (Open-Meteo: weather_code + cloud_cover). Vòm trời chạy shader, đi theo camera, không ghi độ sâu. */
  const SKY=new T.Group();SKY.visible=false;SKY.renderOrder=-100;
  const skyU={uSun:{value:new T.Vector3(0,1,0)},uZen:{value:new T.Color(0x2a6fd0)},uHor:{value:new T.Color(0xa6c8ee)},uGlow:{value:new T.Color(0xfff2d0)},uCloud:{value:.2},uRain:{value:0},uNight:{value:0},uTw:{value:0},uT:{value:0}};
  const skyMat=new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`uniform vec3 uSun,uZen,uHor,uGlow;uniform float uCloud,uRain,uNight,uTw,uT;varying vec3 vD;
    float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(7.3,1.9);a*=.5;}return s;}
    void main(){vec3 d=normalize(vD);float h=d.y;
      float t=pow(clamp(1.-max(h,0.),0.,1.),3.2);vec3 col=mix(uZen,uHor,t);
      float sd=max(dot(d,normalize(uSun)),0.);
      vec2 sxz=normalize(uSun.xz+1e-4),dxz=normalize(d.xz+1e-4);float az=max(dot(sxz,dxz),0.);
      col+=uGlow*uTw*pow(az,3.)*exp(-max(h,0.)*5.5)*.85;                       /* ráng bình minh / hoàng hôn về phía mặt trời */
      col+=uGlow*(pow(sd,7.)*.28+pow(sd,90.)*.55)*(1.-uCloud*.7);                /* quầng sáng */
      float disc=smoothstep(.99965,.9999,sd);col=mix(col,vec3(1.,.97,.86)*1.6,disc*step(0.,uSun.y+.02)*(1.-uCloud*.85));
      /* sao ban đêm */
      vec3 sp=d*70.;vec3 g=floor(sp);float r=h21(g.xy+g.z*1.7);float st=step(.9965,r)*smoothstep(.04,.25,h)*uNight*(1.-uCloud*.9)*(.6+.4*sin(uT*2.+r*50.));col+=vec3(st);
      /* mây: chiếu lên mặt phẳng, chạy theo gió */
      if(h>-.02){vec2 uv=d.xz/(max(h,0.)+.18)*.9+vec2(uT*.004,uT*.0016);float n=fbm(uv*1.4);float cov=mix(.78,.28,clamp(uCloud,0.,1.));float c=smoothstep(cov,cov+.28,n)*smoothstep(-.02,.16,h);
        vec3 cc=mix(vec3(1.),vec3(.52,.55,.6),uRain);cc=mix(cc,uHor*1.1+uGlow*.35*uTw,uTw*.65);cc*=mix(1.,.18,uNight);cc*=1.-.18*smoothstep(.45,.8,fbm(uv*3.1+4.))*(1.+uRain);col=mix(col,cc,c*.93);}
      if(h<0.)col=mix(col,uHor*.8,smoothstep(0.,-.12,h));
      gl_FragColor=vec4(col,1.);}`});
  const skyMesh=new T.Mesh(new T.SphereGeometry(90,40,24),skyMat);skyMesh.frustumCulled=false;skyMesh.renderOrder=-100;SKY.add(skyMesh);api.sky=SKY;
  const MIX=(a,b,k)=>a.clone().lerp(b,k);
  /* vị trí mặt trời (thuật toán NOAA rút gọn): trả về độ cao + phương vị (từ Bắc theo chiều kim đồng hồ), radian */
  api.sunPos=(ms)=>{const d=ms/86400000+2440587.5-2451545,g=(357.529+.98560028*d)*Math.PI/180,q=(280.459+.98564736*d)%360,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*Math.PI/180,
      e=(23.439-.00000036*d)*Math.PI/180,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L)),
      gmst=(18.697374558+24.06570982441908*d)%24,lst=(gmst*15+0.74)*Math.PI/180,H=lst-ra,la=0.75*Math.PI/180;
    const el=Math.asin(Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(H)),az=Math.atan2(-Math.sin(H)*Math.cos(dec),Math.cos(la)*Math.sin(dec)-Math.sin(la)*Math.cos(dec)*Math.cos(H));
    return {el,az:(az+Math.PI*2)%(Math.PI*2)}};
  const cDay=[new T.Color(0x1f63c9),new T.Color(0xa9cdf0)],cDawn=[new T.Color(0x34457f),new T.Color(0xf29a62)],cNight=[new T.Color(0x01030a),new T.Color(0x0a1530)],cGrey=[new T.Color(0x77818f),new T.Color(0xaab3bd)];
  api.skyState={};
  /* wx: {code,cloud} từ Open-Meteo (có thể null → trời quang ít mây). Trả về {dir (vector hướng tới mặt trời, khung thế giới), hor (màu chân trời), day (0..1)} */
  api.updateSky=(camPos,ms,wx,t)=>{
    const sp=api.sunPos(ms),el=sp.el,ca=Math.cos(el);
    const dir=new T.Vector3(Math.cos(sp.az)*ca,Math.sin(el),Math.sin(sp.az)*ca);   /* Bắc = +X, Đông = +Z */
    const code=wx&&wx.code!=null?wx.code:0;let cloud=wx&&wx.cloud!=null?wx.cloud/100:(code>=3?.85:code===2?.45:.15),rain=0;
    if(code>=51&&code<=57){rain=.25;cloud=Math.max(cloud,.85)}else if((code>=61&&code<=67)||(code>=80&&code<=82)){rain=.6;cloud=Math.max(cloud,.9)}else if(code>=95){rain=.85;cloud=1}else if(code===45||code===48){rain=.1;cloud=Math.max(cloud,.9)}
    const day=Math.min(1,Math.max(0,(Math.sin(el)+.04)/.3)),tw=Math.max(0,1-Math.abs(Math.sin(el)+.02)/.22)*(1-.6*cloud),night=Math.min(1,Math.max(0,(-Math.sin(el)-.02)/.16));
    let zen=MIX(cNight[0],MIX(cDawn[0],cDay[0],day),Math.min(1,day*2+tw*0)),hor=MIX(cNight[1],MIX(cDawn[1],cDay[1],Math.pow(day,.8)),Math.min(1,Math.sin(el)>-.06?1:0));
    {const k=Math.min(1,Math.max(0,(Math.sin(el)+.14)/.2));zen=MIX(cNight[0],MIX(cDawn[0],cDay[0],day),k);hor=MIX(cNight[1],MIX(cDawn[1],cDay[1],day),k)}
    const gr=MIX(cGrey[0],cGrey[1],.5).multiplyScalar(.15+.85*day);const gk=Math.min(1,cloud*.8+rain*.4);zen.lerp(MIX(cGrey[0].clone().multiplyScalar(.15+.85*day),cGrey[0],0),gk*.85);hor.lerp(gr.clone().lerp(cGrey[1].clone().multiplyScalar(.2+.8*day),.6),gk*.85);
    skyU.uSun.value.copy(dir);skyU.uZen.value.copy(zen);skyU.uHor.value.copy(hor);skyU.uGlow.value.set(el<.25?0xffb070:0xfff2d0);skyU.uCloud.value=cloud;skyU.uRain.value=rain;skyU.uNight.value=night;skyU.uTw.value=tw;skyU.uT.value=t;
    SKY.position.copy(camPos);
    api.skyState={dir,hor,day,night,cloud,rain,el,az:sp.az};return api.skyState};
  return api;
};
})();
