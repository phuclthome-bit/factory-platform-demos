/* THỦY TRIỀU hằng ngày cho cảnh Cảng Demo (27/11/2026).
   Mô hình điều hòa 5 phân triều (M2, S2, N2, K1, O1) khớp bằng bình phương tối thiểu với bảng dự báo Ngoài khơi (tide-forecast.com, 27/11–25/12/2026, mốc MLLW, giờ +07): sai số RMS ≈ 0,10 m (tools/fit_tide.py).
   Đây là ƯỚC TÍNH gần đúng cho ngày bất kỳ — không phải số đo thực tại Cảng Demo: (1) dùng dự báo Ngoài khơi, (2) cộng độ trễ ước 1,5 giờ vì cảng nằm sâu trong sông Demo, (3) thu biên độ 0,8 cho đoạn sông. */
(function(){
'use strict';
const EPOCH_H=490896.0,Z0=2.6236,C=[[12.4206012,-0.5269,0.5548],[12.0,-0.1576,-0.2113],[12.6583475,-0.0964,0.1307],[23.9344697,-0.8449,-0.1845],[25.8193417,-0.2463,0.4277]];
const LAG_H=1.5,MSL=2.0,SCALE=0.8;
const mllw=ms=>{const T=ms/3600000-LAG_H-EPOCH_H;let h=Z0;for(const [p,a,b] of C){const w=2*Math.PI/p;h+=a*Math.cos(w*T)+b*Math.sin(w*T)}return h};
window.TIDE={
  mllw,                                              /* m so với mực nước thấp nhất (đã trễ) */
  z:ms=>Math.max(-1.7,Math.min(1.7,(mllw(ms)-MSL)*SCALE)),   /* mực nước trong cảnh (m, 0 = mực trung bình) */
  rate:ms=>(window.TIDE.z(ms+600000)-window.TIDE.z(ms-600000))*3             /* m/giờ, dương = triều lên */
};
})();
