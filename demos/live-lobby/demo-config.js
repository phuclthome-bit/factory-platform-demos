(function(){
var seq=0,id=1000,t0=Date.now();
var P=[["9101", "Alex Morgan", "Production Manager", "Production", "m"], ["9102", "Sam Rivera", "Team Leader", "Assembly", "m"], ["9103", "Jamie Lee", "QC Inspector", "QC", "f"], ["9104", "Taylor Kim", "Designer", "Design", "f"], ["9105", "Chris Park", "Foreman", "Lamination", "m"], ["9106", "Robin Cho", "HR Officer", "HR", "f"], ["9107", "Dana Wu", "Storekeeper", "Warehouse", "f"], ["9108", "Jordan Bell", "Technician", "Maintenance", "m"], ["9109", "Pat Singh", "Engineer", "Design", "m"], ["9110", "Casey Tran", "Worker", "Assembly", "f"]],R=0;
function ev(){var p=P[Math.floor(Math.random()*P.length)],i=id++,labels=['message','/leave','/part','/cid','photo','/schedule'];
  var a={id:i,at:Date.now(),phase:'ask',name:p[1].split(' ')[0],real:p[1],empId:p[0],room:p[3],dept:p[3],title:p[2],att:'work',g:p[4],mods:['acme'],verified:true,key:'k'+i,label:labels[Math.floor(Math.random()*labels.length)]};
  var ms=1500+Math.floor(Math.random()*5000);
  return [a,{id:i+0.5,at:Date.now()+ms,phase:'done',ref:i,ms:ms,ok:true}];}

function rng(seed){var s=0,i;for(i=0;i<seed.length;i++)s=(s*31+seed.charCodeAt(i))>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
var FN=['Ava','Noah','Mia','Liam','Zoe','Ethan','Ivy','Owen','Nina','Leo','Maya','Finn','Ruby','Theron','Iris','Jonas','Lena','Milo','Sara','Hugo','Elsa','Remy','Nora','Axel'],LN=['Hartley','Voss','Mercer','Quinn','Ashby','Lindqvist','Okafor','Brandt','Sterling','Calloway','Reyes','Novak','Ferrante','Holm','Ibarra','Kessler','Lowell','Marsh','Pryce','Rowan'];
var ROLES=[['exec','Director'],['manager','Department Manager'],['supervisor','Supervisor'],['office','Engineer'],['office','Planner'],['foreman','Foreman'],['leader','Team Leader'],['worker','Technician'],['worker','Operator'],['worker','Operator'],['worker','Technician'],['worker','Assistant']];
function roomOf(name){var r=rng(name),n=16+Math.floor(r()*22),mem=[],c={total:n,work:0,trip:0,left:0,leave:0,absent:0},k,i,
  W=[['work',.62],['trip',.08],['left',.14],['leave',.08],['absent',.04],['remote',.03],['unknown',.01]];
  for(i=0;i<n;i++){var x=r(),st='work',a=0;for(k=0;k<W.length;k++){a+=W[k][1];if(x<a){st=W[k][0];break;}}
    var role=i===0?ROLES[1]:i<3?ROLES[2+i%2]:ROLES[3+Math.floor(r()*(ROLES.length-3))];
    if(c[st]!==undefined)c[st]++;
    mem.push({id:'8'+(100+Math.floor(r()*899))+i,name:FN[Math.floor(r()*FN.length)].replace(/\\d/,'')+' '+LN[Math.floor(r()*LN.length)].replace(/\\d/,''),title:role[1],role:role[0],position:role[1],status:st,coarse:false,n:Math.floor(r()*30)});}
  var top=mem.slice().sort(function(a,b){return b.n-a.n;}).slice(0,3).map(function(m){return {name:m.name,n:m.n+4};});
  return {found:true,name:name,day:new Date().toISOString().slice(0,10),counts:c,asked:{today:10+Math.floor(r()*40),month:300+Math.floor(r()*500),people:5+Math.floor(r()*14)},top:top,topMonth:top.map(function(x){return {name:x.name,n:x.n*6+3};}),members:mem};}
window.DEMO={api:'/hr-api/api/hr/lobby',dataUrl:'assets/demo-data.json',route:function(d,path,qs){
 if(path==='/live'){
   if(qs.get('day')) return {shipDay:{events:[]}};
   var e=[];if(seq===0){for(var k=0;k<3;k++)e=e.concat(ev());}else if(Math.random()<.8){e=ev();}
   seq+=e.length||0; var now=Date.now();
   return {seq:seq,events:e,queue:0,outq:null,now:now,shotSeq:0,shots:[],ship:{aboard:[{code:'9102',name:'Sam Rivera',dept:'Assembly',boat:'AM1370',at:now-3600e3},{code:'9105',name:'Chris Park',dept:'Lamination',boat:'AM1370',at:now-5400e3}],gone:[{code:'9108',name:'Jordan Bell',dept:'Maintenance',boat:'AM1370',at:now-900e3}],boat:{present:true,away:false},guard:{onDuty:true,name:'Demo Guard',ca:'ngay',at:now-7200e3},prevGuard:null,reports:[],days:[]}};}
 if(path==='/lobby-room') return roomOf(qs.get('name')||'Assembly');
 if(path==='/lobby-profile'){var p=P.filter(function(x){return x[0]===qs.get('code')})[0]||P[0];return {found:true,id:p[0],name:p[1],title:p[2],dept:p[3],room:p[3],att:'work',coarse:true,requests:[],today:{}};}
 if(path==='/lobby-part') return null;
 if(path==='/lobby-anomalies'||path==='/anomalies') return {items:[]};
 if(path==='/avatars') return {items:{}};
},write:function(){return {ok:true,demo:true}}};
})();