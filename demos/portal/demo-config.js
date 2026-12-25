(function(){
var now=Date.now(),items=[
 {id:1,message_vi:'Tuần này: bảo trì hệ thống lúc 18:00 thứ Sáu (khoảng 15 phút).',message_en:'This week: platform maintenance Friday 18:00 (about 15 minutes).',message_tr:'Bu hafta: Cuma 18:00 sistem bakımı (yaklaşık 15 dakika).',type:'info',active:true,sort_order:0},
 {id:2,message_vi:'Đã có mẫu yêu cầu cấp dụng cụ mới trong HR Hub.',message_en:'A new tools-request form is now available in the HR Hub.',message_tr:'İK Merkezi\'nde yeni alet talebi formu yayında.',type:'success',active:true,sort_order:1},
 {id:3,message_vi:'Nhắc: cập nhật chứng chỉ an toàn trước ngày 31.',message_en:'Reminder: renew safety certificates before the 31st.',message_tr:'Hatırlatma: iş güvenliği belgelerini 31\'inden önce yenileyin.',type:'warning',active:true,sort_order:2}];
var nid=10;
function pub(){return items.filter(function(x){return x.active}).sort(function(a,b){return a.sort_order-b.sort_order}).map(function(x){return{vi:x.message_vi,en:x.message_en,tr:x.message_tr,type:x.type}})}
var CARDS={2:/sop|wi|tds|train|dao tao|quy trinh|procedure|document|tai lieu|knowledge|kien thuc|egitim|belge/,6:/san xuat|production|mes|qc|material|vat lieu|uretim|tien do/,7:/change|cid|thay doi|kpi|audit|degisiklik/,8:/leave|nghi|gate|ra cong|hr|nhan su|izin|attendance|cham cong/,9:/drawing|ban ve|design|cad|revision|cizim|tasarim/};
var TXT={vi:{2:'Kho SOP / WI / đào tạo nằm ở cổng Tri thức.',6:'Theo dõi sản xuất và vật tư ở Production Hub.',7:'Yêu cầu thay đổi kỹ thuật được xử lý trong CID.',8:'Xin nghỉ phép và ra cổng ở HR Hub.',9:'Tìm bản vẽ và gửi yêu cầu bản vẽ ở Design Hub.',n:'Tôi chưa chắc ý bạn. Thử hỏi về tài liệu, sản xuất, thay đổi kỹ thuật, nghỉ phép hoặc bản vẽ nhé.'},
 en:{2:'The SOP / WI / training library lives in the Knowledge portal.',6:'Track production and materials in the Production Hub.',7:'Engineering change requests run through CID.',8:'Leave and gate passes are in the HR Hub.',9:'Search drawings and raise drawing requests in the Design Hub.',n:'I am not sure what you need. Try asking about documents, production, change requests, leave or drawings.'},
 tr:{2:'SOP / WI / eğitim kütüphanesi Bilgi portalındadır.',6:'Üretim ve malzemeyi Üretim Merkezi\'nden izleyin.',7:'Mühendislik değişiklik talepleri CID\'de yürür.',8:'İzin ve kapı çıkış İK Merkezi\'ndedir.',9:'Çizim arayın veya çizim talebi açın: Tasarım Merkezi.',n:'Ne istediğinizi anlayamadım. Belgeler, üretim, değişiklik, izin veya çizimler hakkında sorun.'}};
function norm(s){return String(s||'').toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
window.DEMO={api:'/api',
 route:function(d,path){
  if(path==='/portal-announcements')return pub();
  if(path==='/portal-visits')return{views:1842};
  if(path==='/portal-admin/announcements')return items.slice().sort(function(a,b){return a.sort_order-b.sort_order});
  if(path==='/portal-admin/whoami')return{id:'demo.admin@example.com',name:'Demo Admin'};
 },
 write:function(method,path,body){
  var b={};try{b=typeof body==='string'?JSON.parse(body):{}}catch(e){}
  if(path==='/portal-status'){var m={};(b.links||[]).forEach(function(l){m[l]=true});return m}
  if(path==='/portal-chat/message'){var q=norm(b.message),L=TXT[b.lang]?b.lang:'en',ids=[];Object.keys(CARDS).forEach(function(k){if(CARDS[k].test(q))ids.push(parseInt(k))});
    var soc=/facebook|instagram|linkedin|youtube|social|mang xa hoi/.test(q);
    var reply=ids.length?ids.slice(0,2).map(function(i){return TXT[L][i]}).join(' '):(soc?(L==='vi'?'Đây là các kênh mạng xã hội (demo).':L==='tr'?'Sosyal medya kanalları (demo).':'Here are the social channels (demo).'):TXT[L].n);
    return{ok:true,reply:reply,cards:ids.slice(0,3),links:soc?[{key:'facebook'},{key:'linkedin'}]:[]}}
  if(path==='/portal-admin/translate'||path==='/translate'){var t=b.text||'';return{vi:t,en:t,tr:t}}
  var mm=path.match(/^\/portal-admin\/announcements(?:\/(\d+))?$/);
  if(mm){ if(method==='POST'){var n=Object.assign({id:nid++,sort_order:items.length},b);items.push(n);return n}
    var it=items.filter(function(x){return String(x.id)===mm[1]})[0];
    if(method==='PUT'&&it){Object.assign(it,b);return it}
    if(method==='DELETE'){items=items.filter(function(x){return String(x.id)!==mm[1]});return{ok:true}} }
  return{ok:true,demo:true}}
};
})();