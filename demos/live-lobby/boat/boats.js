/* Five showcase tanks with generated "future foiler" boats (original design, see tools/gen_future_boat.py).
   Replaces the former model-based module: same public surface (makeBoats, BOATWORLD, BOATLIB) so the lobby UI keeps working. */
(function(){
'use strict';
const WLY=2.6,Z0=-34,Z1=-64.4,Z2=-94.8,SCB=1.5;
const TANKS=[{id:'sw',cx:-22.5,cz:Z0,hx:20.5,hz:12.2,h:3.5},{id:'c880',cx:22.5,cz:Z0,hx:20.5,hz:12.2,h:3.5},{id:'am1160',cx:-22.5,cz:Z1,hx:20.5,hz:12.2,h:3.5},{id:'am1270',cx:22.5,cz:Z1,hx:20.5,hz:12.2,h:3.5},{id:'am1600',cx:0,cz:Z2,hx:20.5,hz:12.2,h:3.5}];
const DOCK={x0:-48,x1:48,z0:-112.4,z1:-20.2};
window.BOATWORLD={Z:Z0,Z1,DOCK,TANKS,SCB,WLY};
async function loadGLB(url){
  const buf=await (await fetch(url)).arrayBuffer(),dv=new DataView(buf);if(dv.getUint32(0,true)!==0x46546C67)throw new Error('GLB');
  const jl=dv.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),bo=20+jl+8;
  const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const acc=i=>{const a=json.accessors[i],bv=json.bufferViews[a.bufferView],C=CT[a.componentType],n=NC[a.type],off=bo+(bv.byteOffset||0)+(a.byteOffset||0);return {arr:new C(buf.slice(off,off+a.count*n*C.BYTES_PER_ELEMENT)),n}};
  return {json,acc}}
window.BOATLIB={loadGLB,SCB,WLY};
const TWO=Math.PI*2;
const MODELS=[
 {id:'sw',file:'aeon12',tab:'AEON 12',title:'AEON 12',len:12,sub:['trimaran foiler 12 m','12 m foiling trimaran'],len20:1.75},
 {id:'c880',file:'nova13',tab:'NOVA 13',title:'NOVA 13',len:13,sub:['catamaran foiler 13 m','13 m foiling catamaran'],len20:1.6},
 {id:'am1160',file:'aeon9',tab:'AEON 9',title:'AEON 9',len:9.5,sub:['trimaran foiler 9,5 m','9.5 m foiling trimaran'],len20:2.1},
 {id:'am1270',file:'nova10',tab:'NOVA 10',title:'NOVA 10',len:10,sub:['catamaran foiler 10 m','10 m foiling catamaran'],len20:2.0},
 {id:'am1600',file:'orca15',tab:'ORCA 15',title:'ORCA 15',len:15,sub:['trimaran 2 cánh buồm 15 m','15 m twin-wing trimaran'],len20:1.35}];
function groupOf(n){if(/^(Wing_|Name_Wing)/.test(n))return 'Sails';if(/^(Foil|Stern)/.test(n))return 'Rigging';if(/^(Canopy|Solar|Pod_|Lights|Name_Hull)/.test(n))return 'Deck';return 'Hull'}
function makeFuture(T,std,mesh,ctex,B,renderer){
  const root=new T.Group();
  const l1=new T.PointLight(0xfff1d0,.9,90);l1.position.set(0,34,(Z0+Z1)/2+6);root.add(l1);
  const label=(TK,m)=>{const c=document.createElement('canvas');c.width=1024;c.height=256;const g=c.getContext('2d');g.fillStyle='#0b1b33';g.fillRect(0,0,1024,256);g.strokeStyle='#b59a5b';g.lineWidth=8;g.strokeRect(6,6,1012,244);
    g.fillStyle='#f4e7c0';g.font='700 96px Georgia,serif';g.textAlign='center';g.fillText(m.title,512,120);g.fillStyle='#bcd3ee';g.font='500 46px system-ui,Arial';g.fillText(B(m.sub[0],m.sub[1]),512,200);
    const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const p=new T.Mesh(new T.PlaneGeometry(9,2.25),new T.MeshBasicMaterial({map:t,toneMapped:false}));p.position.set(TK.cx,1.5,TK.cz+TK.hz+.45);p.rotation.x=-.12;p.userData.board='boat';return p};
  function makeBoat(m,TK){
    const G=new T.Group();G.position.set(TK.cx,0,TK.cz);G.userData.boatId=m.id;
    const floor=new T.Mesh(new T.BoxGeometry(TK.hx*2,.3,TK.hz*2),new T.MeshStandardMaterial({color:0x0c3a52,roughness:.9}));floor.position.y=-.15;G.add(floor);
    const waterM=new T.MeshStandardMaterial({color:0x2aa4cf,transparent:true,opacity:.34,roughness:.08,metalness:.1,depthWrite:false});
    const water=new T.Mesh(new T.BoxGeometry(TK.hx*2-.6,WLY+.2,TK.hz*2-.6),waterM);water.position.y=(WLY+.2)/2;G.add(water);
    const surf=new T.Mesh(new T.PlaneGeometry(TK.hx*2-.6,TK.hz*2-.6),new T.MeshStandardMaterial({color:0x7fe6ff,transparent:true,opacity:.22,roughness:.1,depthWrite:false}));surf.rotation.x=-Math.PI/2;surf.position.y=WLY+.2;G.add(surf);
    const glassM=new T.MeshStandardMaterial({color:0xcfefff,transparent:true,opacity:.14,roughness:.05,depthWrite:false}),goldM=new T.MeshStandardMaterial({color:0xb59a5b,roughness:.4,metalness:.6});
    for(const [w,d,x,z] of [[TK.hx*2,.12,0,TK.hz],[TK.hx*2,.12,0,-TK.hz],[.12,TK.hz*2,TK.hx,0],[.12,TK.hz*2,-TK.hx,0]]){const wl=new T.Mesh(new T.BoxGeometry(w,TK.h,d),glassM);wl.position.set(x,TK.h/2,z);G.add(wl);const rl=new T.Mesh(new T.BoxGeometry(w+(d>1?0:.2),.14,d+(w>1?0:.2)),goldM);rl.position.set(x,TK.h,z);G.add(rl)}
    const boat=new T.Group();boat.position.set(0,WLY,0);G.add(boat);const sc=m.len20;boat.scale.setScalar(sc);
    const ST={wing:12,wingAuto:true,foils:0,fly:false,night:false,expl:0,t:0,lift:0};const mats=[],parts={};let loaded=false,loadP=null;
    const origin={};
    const api={id:m.id,def:null,group:G,boat,ST,state:ST,TK,meshes:[],inLights:[],get loaded(){return loaded},get ready(){return loadP||Promise.resolve()},
      load(){if(!loadP)loadP=FUTURE.load('boat/'+m.file+'.glb',T).then(g=>{boat.add(g);Object.assign(parts,g.userData.parts);mats.push(...g.userData.mats);api.meshes=Object.values(parts);g.traverse(o=>{o.userData.board='boat';o.userData.boatId=m.id});loaded=true;boat.userData.ready=true;apply()});return loadP},
      names:()=>Object.keys(parts)};
    const apply=()=>{const e=ST.expl;for(const n in parts){const o=parts[n],h=o.userData.home;let f=[0,0,0];
        if(/^(Wing_|Name_Wing)/.test(n))f=[0,1.6,0];else if(/^(Foil|Stern)/.test(n))f=[0,-1.4,0];else if(/^(Canopy|Solar|Pod_|Name_Hull|Lights)/.test(n))f=[0,1.1,0];else if(/^(Ama|Beam)/.test(n)){f=[0,.3,0];if(/Port|_P$/.test(n))f[2]=1.4;if(/Stbd|_S$/.test(n))f[2]=-1.4}
        let fy=0;if(/^Foil/.test(n))fy=ST.foils*1.1;
        o.position.set(h.x+f[0]*e,h.y+f[1]*e+fy,h.z+f[2]*e);if(/^Foil/.test(n))o.visible=ST.foils<.97;
        if(/^(Wing_|Name_Wing)/.test(n))o.rotation.y=(ST.wing+(ST.wingAuto?Math.sin(ST.t*.6)*5:0))*Math.PI/180*(/Flap/.test(n)?1.9:1)}
      const k=ST.night?2.6:.5;for(const mm of mats)if(mm.emissive&&mm.emissiveIntensity!==undefined)mm.emissiveIntensity=k};
    api.update=(t,dt)=>{ST.t=t;ST.lift+=((ST.fly?1:0)-ST.lift)*Math.min(1,dt*2.5);boat.position.y=WLY+ST.lift*1.1*sc+Math.sin(t*1.1+TK.cx)*.04*sc;boat.rotation.z=Math.sin(t*.8+TK.cz)*.012+(ST.fly?-.03*ST.lift:0);boat.rotation.x=Math.sin(t*.6)*.01;
      waterM.color.setHex(ST.night?0x061f33:0x2aa4cf);waterM.opacity=ST.night?.62:.34;if(loaded)apply()};
    api.set=(k,v)=>{if(k==='night'){ST.night=!!v;return}if(k==='fly'){ST.fly=!!v;return}if(k==='wingAuto'){ST.wingAuto=!!v;return}if(k==='wing'){ST.wing=v*(1);return}if(k==='foils'){ST.foils=Number(v);return}if(k==='expl'){ST.expl=Number(v);return}};
    const hid=new Set();api.setGroup=(g,on)=>{on?hid.delete(g):hid.add(g);for(const n in parts)if(groupOf(n)===g)parts[n].visible=on&&!(/^Foil/.test(n)&&ST.foils>.97)};
    api.dim=()=>{};api.nightApply=()=>{};api.highlight=()=>{};api.furn=()=>[];api.pick=()=>null;api.hwAt=()=>null;api.hwList=[];api.hwCenter=()=>null;api.feat=()=>null;
    const ui={tab:m.tab,title:m.title,sub:B(m.sub[0],m.sub[1]),
      views:[['ov',B('Toàn cảnh','Overview'),0,.32,14,1.55],['s1',B('Mạn gần','Near side'),0,.16,9,1.2],['s2',B('Mạn xa','Far side'),Math.PI,.16,9,1.2],['bow',B('Mũi','Bow'),Math.PI/2,.18,9,1.25],['stern',B('Đuôi','Stern'),-Math.PI/2,.18,9,1.25],['top',B('Trên cao','Top'),-.3,1.3,10,1.3],['uw',B('Dưới nước','Underwater'),.5,-.1,9,.6]],
      groups:[[B('Cánh buồm cứng & foil','Wing sail & foils'),[['c','wingAuto','Cánh buồm tự lắc theo gió','Wing sail trims itself in the wind',1],['r','wing','Góc cánh buồm','Wing sail angle',-45,45,12,'°'],['c','fly','Bay trên foil (nâng thân khỏi nước)','Fly on the foils (lift the hull out of the water)'],['r','foils','Thu foil lên','Retract the foils',0,100,0]]],
              [B('Xem cấu tạo','Structure'),[['r','expl','Tách các bộ phận (exploded view)','Exploded view',0,100,0]]],
              [B('Ban đêm','Night'),[['c','night','Đêm: dải đèn viền thân phát sáng','Night: glowing hull light strips']]]],
      layers:[['Hull','Thân & phao','Hulls & floats'],['Deck','Boong & mái','Deck & canopy'],['Rigging','Foil','Foils'],['Sails','Cánh buồm','Wing sail']],
      norm:{foils:1,expl:1},acts:[['fly','Bay trên foil','Fly on foils',{fly:1,foils:0}],['dock','Đỗ cầu: thu foil','Dock: retract foils',{fly:0,foils:100}],['reset','Đặt lại','Reset',{fly:0,foils:0,expl:0,wing:12}]],
      cut:{hide:['Deck','Sails'],show:['Hull','Rigging']},hasFurn:false,reef:[]};
    api.def={ui,id:m.id,title:m.title,focus:null,mech:m.id};
    return api}
  const boats=MODELS.map((m,i)=>{const TK=TANKS[i];root.add(label(TK,m));const b=makeBoat(m,TK);root.add(b.group);return b});
  root.traverse(o=>{o.userData.board='boat'});
  const LAZY=new Set(['am1160','am1270','am1600']);boats.forEach(b=>{if(!LAZY.has(b.id))b.load()});
  const M={group:root,boats,byId:Object.fromEntries(boats.map(b=>[b.id,b])),act:boats[0],last:0,world:window.BOATWORLD};
  M.select=id=>{const b=M.byId[id];if(b)M.act=b;return M.act};
  M.update=t=>{const dt=Math.min(.1,Math.max(0,t-M.last));M.last=t;for(const b of boats)b.update(t,dt)};
  M.ready=Promise.all(boats.map(b=>b.ready));M.loadAll=()=>{let n=0;for(const b of boats)if(LAZY.has(b.id)&&!b.loading){b.loading=true;n++;setTimeout(()=>b.load(),n*400)}};
  Object.defineProperty(M,'loaded',{get(){return M.act.loaded}});
  M.set=(k,v)=>M.act.set(k,v);M.setGroup=(g,on)=>M.act.setGroup(g,on);M.furn=()=>M.act.furn();M.highlight=n=>M.act.highlight(n);M.setInside=()=>{};
  return M}
window.makeBoats=makeFuture;
})();
