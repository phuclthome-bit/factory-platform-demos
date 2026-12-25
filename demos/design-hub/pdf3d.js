/* Design Hub — "Xem bản vẽ 3D" từ file PDF bản vẽ kỹ thuật.
 * KHÔNG dựng lại hình học 3D thật (PDF 2D không có dữ liệu đó) mà dựng cảnh 3D phân lớp từ chính PDF: mỗi trang là một tấm nổi trong không gian, nét vẽ màu (ống / dây)
 * nổi lên phía trên và chạy hiệu ứng dòng chảy, số hiệu part trên hình (bong bóng) thành ghim bấm được → mã part, mô tả, số lượng trên bản vẽ, tồn kho / đã xuất tàu nào (ERP, qua bot),
 * quy trình liên quan trên Knowledge. File PDF xử lý hoàn toàn trên trình duyệt (chỉ mã part được gửi đi tra ERP).
 * API: Pdf3D.open({ lang, api: (path) => Promise<json>, track, onClose }) */
(function (root) {
  'use strict';
  const _base = (() => { try { const s = document.currentScript && document.currentScript.src; return s ? s.replace(/[^/]*$/, '') : ''; } catch (e) { return ''; } })();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Không tải được ' + src)); document.head.appendChild(s); });
  let _libs = null;
  function ensure() {
    if (!_libs) _libs = (root.THREE ? Promise.resolve() : loadScript(_base + 'vendor/three.min.js')).then(() => (root.THREE.OrbitControls ? 0 : loadScript(_base + 'vendor/OrbitControls.js')))
      .then(() => (root.pdfjsLib ? 0 : loadScript(_base + 'vendor/pdf.min.js'))).then(() => (root.Pdf3DParse ? 0 : loadScript(_base + 'pdf3d-parse.js')))
      .then(() => { root.pdfjsLib.GlobalWorkerOptions.workerSrc = _base + 'vendor/pdf.worker.min.js'; }).catch((e) => { _libs = null; throw e; });
    return _libs;
  }

  const L = {
    vi: {
      title: 'Xem bản vẽ 3D', pick: '📄 Chọn file PDF', close: 'Đóng', drop: 'Chọn hoặc kéo thả file PDF bản vẽ kỹ thuật vào đây',
      dropSub: 'Hệ thống đọc bảng vật tư (BOM), số hiệu part trên hình và các nét vẽ màu (đường ống / dây) rồi dựng cảnh 3D phân lớp có hiệu ứng dòng chảy. File chỉ xử lý trên máy bạn; chỉ mã part được gửi đi để tra ERP.',
      honest: 'Lưu ý: bản vẽ PDF là hình 2D nên đây là bản dựng 3D phân lớp từ chính PDF (không phải mô hình CAD 3D thật). Hướng dòng chảy chỉ minh hoạ theo nét vẽ.',
      loading: 'Đang đọc PDF…', ocrWarnSrv: 'PDF này không có lớp chữ (chữ đã chuyển thành nét vẽ/ảnh) nên đang nhận dạng chữ bằng OCR trên máy chủ công ty (dữ liệu không ra ngoài).', ocrWarn: 'PDF này không có lớp chữ (chữ đã chuyển thành nét vẽ/ảnh) nên đang nhận dạng chữ bằng OCR trên máy bạn — mỗi trang mất khoảng 10–30 giây, lần đầu có thêm thời gian nạp bộ OCR.', ocrPage: 'OCR trang', ocrNote: 'Chữ trong bản vẽ này được nhận dạng bằng OCR nên có thể sai vài ký tự; hãy đối chiếu với bản vẽ.', page: 'Trang', parsing: 'Đang phân tích trang', rendering: 'Đang dựng hình trang', building: 'Đang dựng cảnh 3D…', failed: 'Không mở được file: ', notPdf: 'Chỉ nhận file PDF', tooBig: 'File lớn hơn 300 MB',
      all: 'Tất cả', spread: 'Giãn trang', flow: 'Dòng chảy', speed: 'Tốc độ', reverse: 'Đảo chiều', pins: 'Ghim part', lift: 'Độ nổi', view3d: '3D', flat: 'Phẳng', side: 'Cạnh', reset: 'Căn lại',
      stackTitle: 'Mô phỏng 3D cắt lớp — các lớp vật liệu tính đến bước này', stackNote: 'Hình minh họa tuần tự các lớp theo nội dung văn bản của các bước (độ dày, bề rộng chỉ mang tính tượng trưng — không phải hình học thật của chi tiết). Lớp của bước đang chọn sáng rõ, các lớp trước mờ hơn. Kéo chuột để xoay.', stackPlay: '▶ Dựng từng lớp từ bước 1', stackLayers: 'Các lớp (từ trên xuống)', stackBase: 'Khuôn / chi tiết nền', stackNone: 'Bước này không thêm lớp vật liệu (hiện dạng tượng trưng).', ocrViet: 'Đang đọc lại tiếng Việt trên bản vẽ', ocrTable: 'đọc lại bảng vật tư', ocrDigits: 'Đang đọc số trong các vòng tròn',
      navUp: 'Di chuyển lên', navDown: 'Di chuyển xuống', navLeft: 'Sang trái', navRight: 'Sang phải', navFit: 'Căn lại toàn bản vẽ', navZin: 'Phóng to', navZout: 'Thu nhỏ', navHand: 'Kéo chuột trái để di chuyển bản vẽ (bật) / xoay (tắt)',
      glLost: 'Màn hình đồ hoạ vừa bị trình duyệt ngắt (thiếu bộ nhớ đồ hoạ) — đang dựng lại…', glFail: 'Không dựng lại được hình. Hãy đóng cửa sổ này và mở lại (hoặc đóng bớt tab / cửa sổ đang dùng đồ hoạ).',
      edit: 'Sửa', save: 'Lưu', cancel: 'Hủy', verify: 'Đã đối chiếu', unverify: 'Bỏ đối chiếu', verified: 'Đã đối chiếu', edited: 'Đã sửa tay', linkPart: 'Link', linkDoc: 'Chia sẻ', copied: 'Đã chép link — dán vào Zalo / Teams', copyManual: 'Chép link này:', noLib: 'Thư viện 3D chưa dùng được (cần mở bằng https và đăng nhập).', saveLibAsk: 'Để người khác mở được bằng link, bản vẽ cần được lưu vào thư viện 3D trên server công ty (không ra ngoài). Lưu ngay bây giờ?', libSaving: 'Đang lưu bản vẽ vào thư viện', libFail: 'Không lưu được vào thư viện, thử lại sau.', libOpening: 'Đang mở bản vẽ từ thư viện…', libMissing: 'Bản vẽ này chưa có (hoặc đã bị xóa) trong thư viện 3D.', fromCache: 'Đã có kết quả đọc lưu sẵn — mở ngay', verAll: 'Đối chiếu tất cả', cmpBtn: '⇄ So sánh Rev', reportBtn: '⚑ Báo sai', reportTitle: 'Báo sai cho người phụ trách', rkBom: 'BOM / ERP sai hoặc thiếu (mã part, mô tả) → gửi người quản lý BOM (quản lý BOM)', rkQty: 'Số lượng trên bản vẽ sai → gửi người phụ trách bản vẽ (phụ trách bản vẽ)', rkDraw: 'Bản vẽ ghi sai mã part / mô tả → gửi người phụ trách bản vẽ (phụ trách bản vẽ)', rightIs: 'Đúng phải là (nếu biết)', whyNote: 'Ghi rõ chỗ sai', sendReport: 'Gửi báo', reportNote: 'Không sửa dữ liệu tại đây — tin nhắn Zalo kèm link tới part này được gửi cho người phụ trách để họ sửa ở nguồn.', reportSent: 'Đã gửi tin báo cho người phụ trách.', saveLibAsk2: 'Để người phụ trách mở đúng bản vẽ này qua link, cần lưu bản vẽ lên thư viện 3D. Lưu ngay? (Hủy = vẫn gửi nhưng không kèm link)', bomName: 'Bản vẽ / BOM đang xem', cmpUp: '📤 Thêm file Rev khác', cmpUpBusy: 'Đang đọc & lưu file Rev…', cmpSameFile: 'Đây chính là file đang mở.', legendT: 'Chú thích chấm màu (tồn kho ERP)', erpBtn: '⚖ Đối chiếu BOM ERP', erpTitle: 'Đối chiếu bản vẽ với BOM trên ERP', erpWait: 'Đang tìm assembly chứa các part này trên ERP…', erpNone: 'Không tìm thấy assembly nào trên ERP chứa các part này.', erpPick: 'Assembly (đoán từ where-used — hãy chọn đúng cái bạn muốn đối chiếu)', erpHits: 'part trùng', erpOk: 'Khớp', erpQty: 'Lệch số lượng', erpMiss: 'Không có trong BOM ERP', erpExtra: 'Có trong BOM ERP nhưng thiếu trên bản vẽ', erpDraw: 'BV', erpBom: 'ERP', erpFail: 'Không đối chiếu được (ERP chưa trả lời).', erpManual: 'hoặc gõ mã assembly ERP', erpGo: 'Đối chiếu', erpNote: 'Chỉ so cấu trúc và số lượng; không có giá. Dòng nhân công bị bỏ qua.', cmpTitle: 'So sánh với bản khác', cmpPick: '— chọn bản vẽ trong thư viện —', cmpGo: 'So sánh', cmpNone: 'Thư viện chưa có bản nào khác — mở bản kia trong trình xem 3D một lần để lưu kết quả đọc.', cmpAdded: 'Thêm mới', cmpRemoved: 'Bỏ đi', cmpChanged: 'Đổi số lượng / mô tả', cmpSame: 'giống nhau', cmpBase: 'Bản gốc', cmpNew: 'Bản này', cmpFail: 'Không so sánh được', cmpClose: 'Đóng so sánh', verAllAsk: 'Đánh dấu TẤT CẢ các dòng là đã đối chiếu với bản vẽ?', verCount: 'đã đối chiếu', badCode: 'Mã part chỉ gồm chữ, số, dấu . - / (tối đa 25 ký tự)', editNote: 'Sửa tay được lưu trên server, mọi người đều thấy; lịch sử sửa được ghi lại.',
      tabSteps: 'Các bước', stepsTitle: 'Bản vẽ quy trình thi công', stepsIntro: 'Bản vẽ này là các BƯỚC thi công (không phải mã part): mỗi số trên hình là số thứ tự bước. Bấm vào số trên hình hoặc một bước trong danh sách để xem nội dung bước và vị trí của nó trên bản vẽ.', stepN: 'Bước', stage: 'Giai đoạn', nSteps: 'bước', nStages: 'giai đoạn', materials: 'Vật liệu dùng trong các bước', matHint: 'Bấm vật liệu để lọc các bước dùng nó (các ghim tương ứng nhấp nháy trên hình)', matClear: 'Bỏ lọc', usedIn: 'Dùng ở các bước', fibre: 'hướng sợi', noPin: 'Không thấy số bước này trên hình (có thể chỉ nằm ở trang khác / chưa đọc được).', stepsNone: 'Không đọc được các bước thi công trong PDF này.', stepKnow: 'Quy trình / tài liệu liên quan đến bước này', inEn: 'Tiếng Anh', inVi: 'Tiếng Việt', dotOk: 'Đủ cho 1 tàu', dotLow: 'Tồn ít hơn số lượng 1 tàu', dotOut: 'Hết tồn kho', dotNone: 'Chưa tra được / không có trong ERP', dotTitle: 'Chấm màu = tình trạng tồn kho ERP so với số lượng trên bản vẽ',
      tabPart: 'Part', tabBom: 'BOM', tabKnow: 'Knowledge', hint: 'Kéo để xoay · cuộn để phóng to · chuột giữa / chuột phải hoặc nút ▲▼◀▶ để di chuyển · bấm vào ghim số hoặc ô mã part (khung vàng nhấp nháy) để xem part',
      noBom: 'Không đọc được bảng vật tư / số hiệu part trong PDF này (có thể chữ đã chuyển thành nét vẽ). Vẫn xem được hình 3D và dòng chảy; có thể nhập mã part để tra ERP.',
      lookup: 'Tra mã part…', lookupGo: 'Tra', bomCount: 'dòng vật tư', pinCount: 'ghim', search: 'Lọc theo mã / mô tả…', none: 'Chưa chọn part nào — bấm vào một ghim số trên hình hoặc một dòng trong BOM.',
      no: 'Số', partNo: 'Mã part', desc: 'Mô tả', qty: 'SL trên bản vẽ', onPages: 'Có ở trang', blinkNote: 'Các ghim của part này đang nhấp nháy (xanh lục ↔ vàng) trên bản vẽ.', erp: 'ERP — tồn kho & sử dụng', erpLoading: 'Đang tra ERP…', erpNone: 'Không thấy mã này trong ERP', erpFail: 'Chưa tra được ERP (thử lại sau)',
      onHand: 'Tồn kho', onOrder: 'Đang đặt (PO/WO)', need: 'Nhu cầu', alloc: 'Đã phân bổ', net: 'Khả dụng', bin: 'Vị trí kho', lastUsed: 'Dùng gần nhất', last12: '12 tháng qua', lead: 'Lead time', days: 'ngày', inspect: 'Đang kiểm',
      issued: 'Đã xuất cho tàu', boats: 'tàu', issuedNone: 'Chưa có lần xuất nào cho tàu (theo lịch sử kho).', lastReceipt: 'Nhập gần nhất', asOf: 'Số liệu lúc', stale: '(bản cũ, đang cập nhật)',
      okStock: 'Đủ cho 1 tàu', lowStock: 'Tồn kho ít hơn số lượng 1 tàu', zeroStock: 'Hết tồn kho', knowTitle: 'Quy trình / tài liệu liên quan trên Knowledge', knowNone: 'Không có quy trình / tài liệu nào trên Knowledge liên quan.', knowOpen: 'Mở trang Knowledge', knowFor: 'Gợi ý cho part này',
      knowProc: 'Quy trình', knowTds: 'TDS / MSDS', legend: 'Nhóm màu nét vẽ', legendHint: 'bấm để bật / tắt', erpProgress: 'Đã tra ERP', retry: 'Thử lại', webgl: 'Trình duyệt không bật được WebGL.', segCap: 'Bản vẽ quá nhiều nét — chỉ hiện một phần dòng chảy.', photo: 'Ảnh trong ERP', preview3d: 'Hình 3D minh hoạ', previewNote: 'Dựng tự động từ mô tả part — chỉ để hình dung, không phải mô hình CAD thật.', flowNote: 'Nét sáng chạy theo mũi tên trên bản vẽ (nét mờ: chưa xác định chiều, chạy minh hoạ)', bomCol: 'Màu theo vật tư', strokes: 'nét', flowNoArrow: 'Bản vẽ không có mũi tên nhận diện được — chiều chạy chỉ minh hoạ.', drag: 'Kéo để xoay',
    },
    en: {
      title: '3D drawing viewer', pick: '📄 Choose PDF', close: 'Close', drop: 'Choose or drop a technical drawing PDF here',
      dropSub: 'The system reads the bill of materials (BOM), part numbers on the drawing and the coloured lines (pipes / wires), then builds a layered 3D scene with flow animation. The file is processed on your computer only; just part numbers are sent out for the ERP lookup.',
      honest: 'Note: a PDF drawing is 2D, so this is a layered 3D scene built from the PDF itself (not a real 3D CAD model). Flow direction is illustrative, following the drawn lines.',
      loading: 'Reading PDF…', ocrWarnSrv: 'This PDF has no text layer (text was converted to outlines/images), so text is being recognised by OCR on the company server (nothing leaves the company).', ocrWarn: 'This PDF has no text layer (text was converted to outlines/images), so text is being recognised by OCR on your computer — about 10–30 s per page, plus a one-off load of the OCR engine.', ocrPage: 'OCR page', ocrNote: 'Text on this drawing was recognised by OCR and may contain a few errors; please check against the drawing.', page: 'Page', parsing: 'Analysing page', rendering: 'Rendering page', building: 'Building 3D scene…', failed: 'Could not open the file: ', notPdf: 'PDF files only', tooBig: 'File is larger than 300 MB',
      all: 'All', spread: 'Spread', flow: 'Flow', speed: 'Speed', reverse: 'Reverse', pins: 'Part pins', lift: 'Lift', view3d: '3D', flat: 'Flat', side: 'Side', reset: 'Reset',
      stackTitle: '3D cut-away — material layers up to this step', stackNote: 'Illustrative build-up of the layers from the step texts (thickness and width are symbolic — not the real part geometry). The selected step\'s layers are bright, earlier layers are faded. Drag to rotate.', stackPlay: '▶ Build layer by layer from step 1', stackLayers: 'Layers (top to bottom)', stackBase: 'Mould / base part', stackNone: 'This step adds no material layer (symbolic object shown).', ocrViet: 'Re-reading the Vietnamese text on the drawing', ocrTable: 're-reading the parts table', ocrDigits: 'Reading numbers inside the circles',
      navUp: 'Move up', navDown: 'Move down', navLeft: 'Move left', navRight: 'Move right', navFit: 'Fit the whole drawing', navZin: 'Zoom in', navZout: 'Zoom out', navHand: 'Left-drag pans the drawing (on) / rotates (off)',
      glLost: 'The browser dropped the graphics context (out of GPU memory) — rebuilding…', glFail: 'Could not rebuild the view. Close this window and reopen it (or close other tabs using graphics).',
      edit: 'Edit', save: 'Save', cancel: 'Cancel', verify: 'Mark as checked', unverify: 'Un-check', verified: 'Checked', edited: 'Edited by hand', linkPart: 'Link', linkDoc: 'Share', copied: 'Link copied — paste into Zalo / Teams', copyManual: 'Copy this link:', noLib: 'The 3D library is not available (needs https and sign-in).', saveLibAsk: 'So others can open it by link, the drawing must be saved to the 3D library on the company server (it never leaves the company). Save now?', libSaving: 'Saving the drawing to the library', libFail: 'Could not save to the library, try again later.', libOpening: 'Opening the drawing from the library…', libMissing: 'This drawing is not (or no longer) in the 3D library.', fromCache: 'Saved reading found — opening instantly', verAll: 'Check all', cmpBtn: '⇄ Compare revisions', reportBtn: '⚑ Report an error', reportTitle: 'Report to the person in charge', rkBom: 'BOM / ERP wrong or missing (part no., description) → sent to Huy (BOM owner)', rkQty: 'Quantity on the drawing is wrong → sent to Viet (drawing owner)', rkDraw: 'Drawing shows a wrong part no. / description → sent to Viet (drawing owner)', rightIs: 'Should be (if known)', whyNote: 'Describe the error', sendReport: 'Send report', reportNote: 'Nothing is edited here — a Zalo message with a link to this part goes to the person in charge so they fix it at the source.', reportSent: 'Report sent to the person in charge.', saveLibAsk2: 'So the owner can open exactly this drawing from the link, it has to be saved to the 3D library. Save now? (Cancel = send without a link)', bomName: 'Drawing / BOM being viewed', cmpUp: '📤 Add another revision file', cmpUpBusy: 'Reading & saving the revision file…', cmpSameFile: 'That is the file already open.', legendT: 'Colour dots (ERP stock)', erpBtn: '⚖ Check vs ERP BOM', erpTitle: 'Check the drawing against the ERP BOM', erpWait: 'Looking for the ERP assembly that contains these parts…', erpNone: 'No ERP assembly found that contains these parts.', erpPick: 'Assembly (guessed from where-used — pick the one you want to check against)', erpHits: 'parts matched', erpOk: 'Match', erpQty: 'Quantity differs', erpMiss: 'Not in the ERP BOM', erpExtra: 'In the ERP BOM but missing from the drawing', erpDraw: 'DWG', erpBom: 'ERP', erpFail: 'Could not check (ERP did not answer).', erpManual: 'or type the ERP assembly code', erpGo: 'Check', erpNote: 'Structure and quantities only; no prices. Labour lines are ignored.', cmpTitle: 'Compare with another file', cmpPick: '— pick a drawing from the library —', cmpGo: 'Compare', cmpNone: 'No other drawing in the library yet — open the other file in the 3D viewer once so its reading is saved.', cmpAdded: 'Added', cmpRemoved: 'Removed', cmpChanged: 'Qty / description changed', cmpSame: 'unchanged', cmpBase: 'Base', cmpNew: 'This file', cmpFail: 'Could not compare', cmpClose: 'Close comparison', verAllAsk: 'Mark ALL rows as checked against the drawing?', verCount: 'checked', badCode: 'Part number: letters, digits and . - / only (max 25 characters)', editNote: 'Hand edits are saved on the server and visible to everyone; edit history is recorded.',
      tabSteps: 'Steps', stepsTitle: 'Build-procedure drawing', stepsIntro: 'This drawing shows build STEPS (not part numbers): each number on the drawing is a step number. Click a number on the drawing or a step in the list to read that step and see where it sits on the drawing.', stepN: 'Step', stage: 'Stage', nSteps: 'steps', nStages: 'stages', materials: 'Materials used in the steps', matHint: 'Click a material to filter the steps that use it (matching pins blink on the drawing)', matClear: 'Clear filter', usedIn: 'Used in steps', fibre: 'fibre direction', noPin: 'This step number was not found on the drawing (it may be on another page / unreadable).', stepsNone: 'No build steps could be read from this PDF.', stepKnow: 'Procedures / documents related to this step', inEn: 'English', inVi: 'Vietnamese', dotOk: 'Enough for one boat', dotLow: 'Stock below one boat\'s quantity', dotOut: 'Out of stock', dotNone: 'Not looked up / not in ERP', dotTitle: 'Coloured dot = ERP stock status versus the quantity on the drawing',
      tabPart: 'Part', tabBom: 'BOM', tabKnow: 'Knowledge', hint: 'Drag to rotate · scroll to zoom · middle/right-drag or the ▲▼◀▶ buttons to pan · click a numbered pin or a part-number cell (pulsing gold frame) to see the part',
      noBom: 'No bill of materials / part numbers could be read from this PDF (text may be converted to outlines). You can still view the 3D scene and flow; type a part number to look it up in ERP.',
      lookup: 'Look up part…', lookupGo: 'Look up', bomCount: 'BOM lines', pinCount: 'pins', search: 'Filter by number / description…', none: 'No part selected — click a numbered pin on the drawing or a BOM row.',
      no: 'No.', partNo: 'Part no.', desc: 'Description', qty: 'Qty on drawing', onPages: 'On pages', blinkNote: 'This part\'s pins are blinking (teal ↔ gold) on the drawing.', erp: 'ERP — stock & usage', erpLoading: 'Looking up ERP…', erpNone: 'This part number is not in ERP', erpFail: 'ERP lookup not available yet (try again later)',
      onHand: 'On hand', onOrder: 'On order (PO/WO)', need: 'Requirements', alloc: 'Allocated', net: 'Available', bin: 'Bin', lastUsed: 'Last used', last12: 'Last 12 months', lead: 'Lead time', days: 'days', inspect: 'In inspection',
      issued: 'Issued to boats', boats: 'boats', issuedNone: 'No issue to any boat yet (per inventory history).', lastReceipt: 'Last received', asOf: 'As of', stale: '(older data, refreshing)',
      okStock: 'Enough for one boat', lowStock: 'Stock is below one boat\'s quantity', zeroStock: 'Out of stock', knowTitle: 'Related procedures / documents on Knowledge', knowNone: 'No related procedure / document on Knowledge.', knowOpen: 'Open Knowledge', knowFor: 'Suggestions for this part',
      knowProc: 'Procedure', knowTds: 'TDS / MSDS', legend: 'Line colour groups', legendHint: 'click to toggle', erpProgress: 'ERP looked up', retry: 'Retry', webgl: 'WebGL is not available in this browser.', segCap: 'Too many strokes — only part of the flow is shown.', photo: 'ERP photo', preview3d: 'Illustrative 3D shape', previewNote: 'Generated from the part description — only to help visualise, not a real CAD model.', flowNote: 'Bright strokes follow the drawing arrows (dim: direction unknown, illustrative)', bomCol: 'BOM colours', strokes: 'strokes', flowNoArrow: 'No arrows could be recognised on this drawing — flow direction is illustrative.', drag: 'Drag to rotate',
    },
  };

  const CSS = `
  .p3w{position:fixed;inset:0;z-index:300;background:var(--bg,#0f1420);color:var(--text,#e8ecf4);display:flex;flex-direction:column;font:14px/1.45 var(--sans,system-ui,sans-serif)}
  .p3w *{box-sizing:border-box}
  .p3w .ph{display:flex;align-items:center;gap:8px;padding:8px 14px;border-bottom:1px solid var(--line,#2a3142);flex-wrap:wrap}
  .p3w .ph h2{margin:0;font-size:16px;font-weight:600;white-space:nowrap}.p3w .fn{color:var(--muted,#8b95a8);font-size:12.5px;max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .p3w .pb{border:1px solid var(--line2,#3a4256);background:transparent;color:inherit;border-radius:999px;padding:5px 12px;font:inherit;font-size:12.5px;cursor:pointer;white-space:nowrap}
  .p3w .pb:hover{background:rgba(127,127,127,.15)}.p3w .pb.on{background:var(--accent,#c9a227);color:#1a1405;border-color:transparent}
  .p3w .pm{flex:1;display:flex;min-height:0}.p3w .cv{position:relative;flex:1;min-width:0;overflow:hidden;background:#0c1018}
  .p3w canvas{display:block;outline:none}
  .p3w .tools{position:absolute;left:12px;top:10px;display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;max-width:calc(100% - 24px);padding:6px 10px;background:rgba(14,19,30,.78);border:1px solid rgba(255,255,255,.12);border-radius:12px;color:#e8ecf4;backdrop-filter:blur(6px);font-size:12.5px}
  .p3w .tools label{display:inline-flex;align-items:center;gap:6px;color:#cfd6e4}.p3w .tools input[type=range]{width:90px}
  .p3w .tools .pb{color:#e8ecf4;border-color:rgba(255,255,255,.25);padding:3px 10px}
  .p3w .legend{position:absolute;left:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100% - 24px);padding:6px 10px;background:rgba(14,19,30,.78);border:1px solid rgba(255,255,255,.12);border-radius:12px;font-size:12px;color:#cfd6e4}
  .p3w .legend button{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.2);background:transparent;color:#e8ecf4;border-radius:999px;padding:2px 9px;cursor:pointer;font:inherit}.p3w .legend button.off{opacity:.38}
  .p3w .legend i{width:12px;height:12px;border-radius:50%;display:inline-block}
  .p3w .dpad{position:absolute;right:14px;bottom:44px;display:grid;grid-template-columns:repeat(3,40px);grid-auto-rows:40px;gap:4px;z-index:3}.p3w .dpad button{border:1px solid rgba(255,255,255,.28);background:rgba(14,19,30,.82);color:#e8ecf4;border-radius:10px;font-size:16px;cursor:pointer;backdrop-filter:blur(6px)}.p3w .dpad button:hover{background:rgba(60,70,95,.95)}.p3w .dpad button.on{background:var(--accent,#c9a227);color:#1a1405;border-color:transparent}.p3w .dpad [data-d=up]{grid-column:2;grid-row:1}.p3w .dpad [data-d=left]{grid-column:1;grid-row:2}.p3w .dpad [data-d=fit]{grid-column:2;grid-row:2}.p3w .dpad [data-d=right]{grid-column:3;grid-row:2}.p3w .dpad [data-d=down]{grid-column:2;grid-row:3}.p3w .dpad [data-d=zin]{grid-column:1;grid-row:3}.p3w .dpad [data-d=zout]{grid-column:3;grid-row:3}.p3w .dpad [data-d=hand]{grid-column:1;grid-row:1}
  .p3w .ov{position:absolute;right:12px;bottom:10px;font-size:11.5px;color:#8b95a8;max-width:55%;text-align:right;pointer-events:none}
  .p3w .tip{position:absolute;pointer-events:none;background:rgba(10,14,22,.92);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:4px 9px;font-size:12px;max-width:320px;z-index:3;display:none}
  .p3w .drop{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:24px;color:#cfd6e4;z-index:2}
  .p3w .drop .big{font-size:20px;font-weight:600}.p3w .drop .sub{max-width:560px;font-size:13px;color:#8b95a8}.p3w .drop .btn{margin-top:6px;border:0;background:var(--accent,#c9a227);color:#1a1405;border-radius:999px;padding:10px 22px;font:inherit;font-weight:600;cursor:pointer}
  .p3w .cv.dragging{outline:2px dashed var(--accent,#c9a227);outline-offset:-8px}
  .p3w .msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;background:rgba(10,14,22,.72);color:#fff;z-index:4;padding:24px}.p3w .msg .bar{margin:10px auto 0;width:240px;height:6px;border-radius:3px;background:rgba(255,255,255,.18);overflow:hidden}.p3w .msg .bar i{display:block;height:100%;width:0;background:var(--accent,#c9a227);transition:width .2s}
  .p3w .side{width:380px;max-width:44vw;border-left:1px solid var(--line,#2a3142);display:flex;flex-direction:column;min-height:0;background:var(--panel,#141a28)}
  .p3w .tabs{display:flex;gap:4px;padding:8px 10px;border-bottom:1px solid var(--line,#2a3142)}.p3w .tabs button{flex:1;border:1px solid transparent;background:transparent;color:inherit;border-radius:8px;padding:6px 8px;cursor:pointer;font:inherit;font-size:13px}.p3w .tabs button.on{background:rgba(127,127,127,.18);border-color:var(--line2,#3a4256);font-weight:600}
  .p3w .body{flex:1;overflow:auto;padding:12px 14px}.p3w .note{color:var(--muted,#8b95a8);font-size:12.5px}
  .p3w h3{margin:14px 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#8b95a8);font-weight:600}.p3w h3:first-child{margin-top:0}
  .p3w .pn{font-size:22px;font-weight:600;letter-spacing:-.01em}.p3w .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:8px 0;font-size:13px}.p3w .kv dt{color:var(--muted,#8b95a8)}.p3w .kv dd{margin:0;text-align:right}
  .p3w .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0}.p3w .st{border:1px solid var(--line,#2a3142);border-radius:10px;padding:8px 10px}.p3w .st .l{font-size:11px;color:var(--muted,#8b95a8);text-transform:uppercase;letter-spacing:.05em}.p3w .st .v{font-size:20px;font-weight:300;line-height:1.2}
  .p3w .pill{display:inline-block;border:1px solid var(--line2,#3a4256);border-radius:999px;padding:1px 9px;font-size:11.5px}.p3w .good{color:#38c28a;border-color:#38c28a}.p3w .warn{color:#e0a43a;border-color:#e0a43a}.p3w .bad{color:#e2605a;border-color:#e2605a}
  .p3w table{width:100%;border-collapse:collapse;font-size:12.5px}.p3w td,.p3w th{padding:5px 4px;border-top:1px solid var(--line,#2a3142);text-align:left;vertical-align:top}.p3w th{font-size:11px;color:var(--muted,#8b95a8);text-transform:uppercase;border-top:0}.p3w td.n,.p3w th.n{text-align:right;white-space:nowrap}
  .p3w tr.row{cursor:pointer}.p3w tr.row:hover{background:rgba(127,127,127,.12)}.p3w tr.row.sel{background:rgba(201,162,39,.18)}
  .p3w input[type=search],.p3w input[type=text]{width:100%;background:transparent;color:inherit;border:1px solid var(--line2,#3a4256);border-radius:8px;padding:7px 10px;font:inherit;font-size:13px}
  .p3w a.kn{display:block;border:1px solid var(--line,#2a3142);border-radius:10px;padding:8px 10px;margin:6px 0;color:inherit;text-decoration:none}.p3w a.kn:hover{border-color:var(--accent,#c9a227)}.p3w a.kn small{color:var(--muted,#8b95a8)}
  .p3w .pv{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 2px}.p3w .pvb{border:1px solid var(--line,#2a3142);border-radius:10px;overflow:hidden;background:rgba(127,127,127,.08);min-width:0}.p3w .pvb:only-child{grid-column:1/-1}.p3w .p3d,.p3w .pvb .pph{height:190px;display:flex;align-items:center;justify-content:center}.p3w .p3d{background:radial-gradient(circle at 50% 38%,#eef1f6,#a3acba)}.p3w .p3d canvas{width:100%;height:100%}.p3w .pvb img{max-width:100%;max-height:190px;object-fit:contain;display:block}.p3w .pvb .cap{font-size:11px;color:var(--muted,#8b95a8);text-align:center;padding:3px 6px;border-top:1px solid var(--line,#2a3142)}
  .p3w .dotleg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;color:var(--muted,#8b95a8);margin:0 0 8px}.p3w .dotleg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
  .p3w .chip{display:inline-block;border:1px solid var(--line2,#3a4256);background:transparent;color:inherit;border-radius:999px;padding:1px 9px;margin:2px 4px 2px 0;font:inherit;font-size:11.5px;cursor:pointer}.p3w .chip.on{background:var(--accent,#c9a227);color:#1a1405;border-color:transparent}.p3w .chip small{color:var(--muted,#8b95a8);margin-left:4px}.p3w .chip.on small{color:#4a3a05}
  .p3w .stg{margin:14px 0 4px;font-size:12px;font-weight:600;color:var(--accent,#c9a227)}.p3w .stp{display:grid;grid-template-columns:34px 1fr;gap:8px;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid var(--line,#2a3142);padding:8px 2px;color:inherit;cursor:pointer;font:inherit}.p3w .stp:hover{background:rgba(127,127,127,.12)}.p3w .stp.sel{background:rgba(201,162,39,.18)}.p3w .stp .bn{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;border-radius:50%;background:#e5484d;color:#fff;font-weight:700;font-size:12px}.p3w .stp .sec{color:var(--muted,#8b95a8);font-size:12px;margin-top:2px}
  .p3w .bhead{background:rgba(255,255,255,.04);border:1px solid var(--line,#2a3142);border-radius:10px;padding:10px 12px;margin-bottom:10px}.p3w .bhead .bk{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#8b95a8)}.p3w .bhead .bt{font-weight:700;font-size:15.5px;margin-top:2px}.p3w .bhead .bs{font-size:12.5px;margin-top:2px}.p3w .bhead .bf{font-size:11px;color:var(--muted,#8b95a8);word-break:break-all;margin-top:2px}.p3w .bchips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.p3w .bchip{padding:2px 9px;border-radius:999px;font-size:11.5px;background:rgba(255,255,255,.08)}.p3w .bchip.ok{background:rgba(56,194,138,.2);color:#38c28a}
  .p3w .btools{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.p3w .btools .pb{padding:5px 12px}.p3w .btab td.no{color:var(--muted,#8b95a8);width:28px}.p3w .btab tr.row.flash td{animation:p3fl 1.6s ease-out}@keyframes p3fl{0%,40%{background:rgba(255,210,74,.45)}100%{background:transparent}}.p3w .btab tr.row{cursor:pointer}.p3w .btab tr.row:hover{background:rgba(255,255,255,.05)}.p3w .btab tr.row.sel{background:rgba(224,164,58,.16)}.p3w details.dotleg{margin-top:10px}.p3w details.dotleg summary{cursor:pointer;font-size:11.5px}.p3w .vform .rk{display:block;font-size:12.5px;margin:6px 0;text-transform:none}.p3w .cmpbox .cmpup{margin:6px 0}
  .p3w .cmpbox{border:1px solid var(--line,#394055);border-radius:8px;padding:8px;margin:0 0 10px;background:rgba(255,255,255,.03)}.p3w .cmpbox select{max-width:100%;margin-right:4px}.p3w .cmprow{cursor:pointer}.p3w .cmpbox s{opacity:.6}
  .p3w .vtools{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 8px}.p3w .vtools .pb{padding:3px 10px}.p3w .vform{border:1px solid var(--line2,#3a4256);border-radius:10px;padding:10px;margin:6px 0 10px}.p3w .vform label{display:block;font-size:11px;color:var(--muted,#8b95a8);text-transform:uppercase;margin:6px 0 2px}.p3w .vform textarea{width:100%;background:transparent;color:inherit;border:1px solid var(--line2,#3a4256);border-radius:8px;padding:6px 8px;font:inherit;font-size:13px}.p3w .vform .vb{display:flex;gap:8px;margin-top:8px}.p3w .vmark{color:#38c28a;font-weight:700;margin-right:3px}.p3w .vmark.e{color:#e0a43a}
  .p3w .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
  @media(max-width:820px){.p3w .pm{flex-direction:column}.p3w .side{width:auto;max-width:none;height:42vh;border-left:0;border-top:1px solid var(--line,#2a3142)}.p3w .fn{display:none}}`;

  function stripRules(cv, minRun) { // xoá các đường kẻ ô dài (ngang / dọc) để chữ sát vạch không bị OCR bỏ sót
        const g = cv.getContext('2d'), W = cv.width, H = cv.height, im = g.getImageData(0, 0, W, H), d = im.data, kill = new Uint8Array(W * H), dk = (i) => d[i] < 170 && d[i + 1] < 170 && d[i + 2] < 170;
        for (let y = 0; y < H; y++) { let x = 0; while (x < W) { if (dk((y * W + x) * 4)) { const s0 = x; while (x < W && dk((y * W + x) * 4)) x++; if (x - s0 >= minRun) for (let k = s0; k < x; k++) for (let dy = -1; dy <= 1; dy++) if (y + dy >= 0 && y + dy < H) kill[(y + dy) * W + k] = 1; } else x++; } }
        for (let x = 0; x < W; x++) { let y = 0; while (y < H) { if (dk((y * W + x) * 4)) { const s0 = y; while (y < H && dk((y * W + x) * 4)) y++; if (y - s0 >= minRun) for (let k = s0; k < y; k++) for (let dx = -1; dx <= 1; dx++) if (x + dx >= 0 && x + dx < W) kill[k * W + x + dx] = 1; } else y++; } }
        for (let i = 0; i < W * H; i++) if (kill[i]) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 255; }
        g.putImageData(im, 0, 0);
  }
      /* Bảng có lưới kẻ ô: tìm đường kẻ dọc (cùng khoảng cao) và ngang trong vùng, rồi OCR riêng từng ô → luôn đủ dòng / cột */
  function gridCells(cv, sc0) {
        const g = cv.getContext('2d'), W = cv.width, H = cv.height, d = g.getImageData(0, 0, W, H).data, dk = (x, y) => { const o = (y * W + x) * 4; return d[o] < 200 && d[o + 1] < 200 && d[o + 2] < 200; };
        const vl = []; // [x, y0, y1]
        for (let x = 0; x < W; x++) { let best = 0, bs = 0, y = 0; while (y < H) { if (dk(x, y)) { const s0 = y; let gap = 0, e = y; while (y < H && gap <= 3) { if (dk(x, y)) { e = y; gap = 0; } else gap++; y++; } if (e - s0 > best) { best = e - s0; bs = s0; } } else y++; } if (best >= 50 * sc0) vl.push([x, bs, bs + best]); }
        gridCells.dbg = { vl: vl.length };
        const vm = []; for (const v of vl) { const L = vm[vm.length - 1]; if (L && v[0] - L.x1 <= 4) { L.x1 = v[0]; L.ys.push(v); } else vm.push({ x0: v[0], x1: v[0], ys: [v] }); }
        const vc = vm.map((L) => ({ x: (L.x0 + L.x1) / 2, y0: Math.min(...L.ys.map((q) => q[1])), y1: Math.max(...L.ys.map((q) => q[2])) }));
        let grp = []; for (const c0 of vc) { const gg = vc.filter((q) => Math.abs(q.y0 - c0.y0) < 30 * sc0 / 5 + 20 && Math.abs(q.y1 - c0.y1) < 30 * sc0 / 5 + 20); if (gg.length > grp.length) grp = gg; }
        gridCells.dbg.grp = grp.length; if (grp.length < 3) return null; grp.sort((p0, q0) => p0.x - q0.x); const xs = grp.map((q) => q.x), yT = Math.min(...grp.map((q) => q.y0)), yB = Math.max(...grp.map((q) => q.y1)), xmin = xs[0], xmax = xs[xs.length - 1];
        const hl = []; for (let y = Math.max(0, yT - 6); y <= Math.min(H - 1, yB + 6); y++) { let run = 0, best = 0; for (let x = Math.max(0, xmin - 3); x <= Math.min(W - 1, xmax + 3); x++) { if (dk(x, y)) { run++; if (run > best) best = run; } else run = 0; } if (best >= 0.8 * (xmax - xmin)) hl.push(y); }
        const ys = []; for (const y of hl) { if (ys.length && y - ys[ys.length - 1].y1 <= 4) ys[ys.length - 1].y1 = y; else ys.push({ y0: y, y1: y }); }
        const yc = ys.map((q) => (q.y0 + q.y1) / 2); gridCells.dbg.h = yc.length; if (yc.length < 3) return null;
        const cells = []; for (let r = 0; r < yc.length - 1; r++) for (let c0 = 0; c0 < xs.length - 1; c0++) cells.push({ r, c: c0, x0: xs[c0] + 4, x1: xs[c0 + 1] - 4, y0: yc[r] + 4, y1: yc[r + 1] - 4 });
        return { cells: cells.filter((q) => q.x1 - q.x0 > 20 && q.y1 - q.y0 > 20), rows: yc.length - 1, cols: xs.length - 1 };
  }

  /* ───────── tiện ích xử lý ảnh quét (hàm thuần — kiểm thử được qua Pdf3D._t) ───────── */
  const isInk = (d, o) => { const R = d[o], G = d[o + 1], B = d[o + 2]; return (R < 140 && G < 140 && B < 140) || (R > 150 && R - G > 70 && R - B > 70); };
  /** Ảnh nhị phân của cụm nét trong khung (px) → chuẩn hoá cao 32 px, giữ tỉ lệ. Dùng để so khớp chữ số. */
  function tokenBitmap(cv, x0, y0, x1, y1) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(cv.width, Math.ceil(x1)); y1 = Math.min(cv.height, Math.ceil(y1)); const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return null;
    const d = cv.getContext('2d').getImageData(x0, y0, w, h).data; let bx0 = w, bx1 = -1, by0 = h, by1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (isInk(d, (y * w + x) * 4)) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    if (bx1 < 0) return null; const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1; if (bh < 4) return null;
    const NH = 32, NW = Math.max(3, Math.round(bw * NH / bh)), out = new Uint8Array(NW * NH); let n = 0;
    for (let yy = 0; yy < NH; yy++) for (let xx = 0; xx < NW; xx++) { const sx = Math.min(w - 1, bx0 + Math.floor((xx + 0.5) * bw / NW)), sy = Math.min(h - 1, by0 + Math.floor((yy + 0.5) * bh / NH)); if (isInk(d, (sy * w + sx) * 4)) { out[yy * NW + xx] = 1; n++; } }
    return { w: NW, h: NH, data: out, n, ar: bw / bh };
  }
  /** Cụm nét đầu tiên (từ trái) trong một ô bảng: dừng khi gặp khoảng trống ngang ≥ gapPx → [x0, x1] (px) hoặc null. Dùng lấy chữ số thứ tự làm mẫu. */
  function leftInkRun(cv, x0, y0, x1, y1, gapPx) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(cv.width, Math.ceil(x1)); y1 = Math.min(cv.height, Math.ceil(y1)); const w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return null;
    const d = cv.getContext('2d').getImageData(x0, y0, w, h).data; let s0 = -1, last = -1;
    for (let x = 0; x < w; x++) { let any = false; for (let y = 0; y < h; y++) if (isInk(d, (y * w + x) * 4)) { any = true; break; } if (any) { if (s0 < 0) s0 = x; last = x; } else if (s0 >= 0 && x - last >= gapPx) break; }
    return s0 < 0 ? null : [x0 + s0, x0 + last + 1];
  }
  /** Độ giống nhau (Dice 0…1) của hai ảnh chữ số đã chuẩn hoá; lệch bề rộng nhiều → 0. */
  function matchBitmap(A, B) {
    if (!A || !B) return 0; const mw = Math.max(A.w, B.w); if (Math.abs(A.w - B.w) > 0.28 * mw + 2) return 0;
    const oa = (mw - A.w) >> 1, ob = (mw - B.w) >> 1; let best = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -1; dy <= 1; dy++) { let inter = 0; for (let y = 0; y < 32; y++) { const yb = y + dy; if (yb < 0 || yb >= 32) continue; for (let x = 0; x < A.w; x++) { if (!A.data[y * A.w + x]) continue; const xb = x + oa - ob + dx; if (xb >= 0 && xb < B.w && B.data[yb * B.w + xb]) inter++; } } const sc0 = 2 * inter / (A.n + B.n); if (sc0 > best) best = sc0; }
    return best;
  }
  /** Số trong vòng tròn trên ảnh quét: cụm nét nhỏ (cao 5–15 điểm) mà các tia từ nó ra ngoài đều chạm một đường tròn đen.
   *  Trả [{cx, cy (tâm vòng), d, tx0, ty0, tx1, ty1 (khung chữ số, điểm), bars (số nét sổ thẳng = chữ số 1)}]. */
  function findRingedDigits(c, sc) {
    const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, lab = new Uint8Array(W * H), comps = [];
    const dark = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const o = (y * W + x) * 4; return d[o] < 175 && d[o + 1] < 175 && d[o + 2] < 175; };
    const stack = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (lab[i] || !isInk(d, i * 4)) continue;
      let x0 = x, x1 = x, y0 = y, y1 = y, n = 0; stack.length = 0; stack.push(i); lab[i] = 1;
      while (stack.length) { const j = stack.pop(), jx = j % W, jy = (j / W) | 0; n++; if (jx < x0) x0 = jx; if (jx > x1) x1 = jx; if (jy < y0) y0 = jy; if (jy > y1) y1 = jy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = jx + dx, ny = jy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = ny * W + nx; if (!lab[k] && isInk(d, k * 4)) { lab[k] = 1; stack.push(k); } } }
      const w = (x1 - x0 + 1) / sc, h = (y1 - y0 + 1) / sc; if (h >= 5 && h <= 15 && w <= 13 && n > 6) comps.push({ x0: x0 / sc, x1: (x1 + 1) / sc, y0: y0 / sc, y1: (y1 + 1) / sc }); }
    comps.sort((a, b) => a.x0 - b.x0); const used = new Set(), toks = [];
    comps.forEach((a, i) => { if (used.has(i)) return; const t0 = { x0: a.x0, x1: a.x1, y0: a.y0, y1: a.y1, cs: [a] }; used.add(i);
      for (let k = i + 1; k < comps.length; k++) { const b = comps[k]; if (used.has(k)) continue; const hh = t0.y1 - t0.y0, gap = b.x0 - t0.x1; if (gap > Math.max(2.4, 0.55 * hh)) { if (gap > 12) break; else continue; } if (Math.abs((b.y0 + b.y1) / 2 - (t0.y0 + t0.y1) / 2) > 0.5 * hh) continue; t0.x1 = Math.max(t0.x1, b.x1); t0.y0 = Math.min(t0.y0, b.y0); t0.y1 = Math.max(t0.y1, b.y1); t0.cs.push(b); used.add(k); }
      toks.push(t0); });
    const out = [];
    for (const t0 of toks) {
      const w = t0.x1 - t0.x0, h = t0.y1 - t0.y0, cx = (t0.x0 + t0.x1) / 2, cy = (t0.y0 + t0.y1) / 2; if (w > 24 || h < 5.5) continue;
      const hits = [];
      for (let a = 0; a < 36; a++) { const ang = a * Math.PI / 18, ca = Math.cos(ang), sa = Math.sin(ang), rb = Math.min(Math.abs(ca) > 1e-6 ? (w / 2) / Math.abs(ca) : 1e9, Math.abs(sa) > 1e-6 ? (h / 2) / Math.abs(sa) : 1e9) + 0.9;
        for (let r = rb; r <= 24; r += 0.2) { const px = Math.round((cx + r * ca) * sc), py = Math.round((cy + r * sa) * sc); if (dark(px, py)) { hits.push([cx + r * ca, cy + r * sa]); break; } } }
      if (hits.length < 31) continue;
      const hx = hits.reduce((q, p0) => q + p0[0], 0) / hits.length, hy = hits.reduce((q, p0) => q + p0[1], 0) / hits.length, rr = hits.map((p0) => Math.hypot(p0[0] - hx, p0[1] - hy)), mean = rr.reduce((q, v) => q + v, 0) / rr.length, sd = Math.sqrt(rr.reduce((q, v) => q + (v - mean) * (v - mean), 0) / rr.length);
      if (mean < 6 || mean > 22 || sd / mean > 0.085 || Math.hypot(hx - cx, hy - cy) > 0.55 * mean) continue;
      out.push({ cx: hx, cy: hy, d: 2 * mean, tx0: t0.x0, ty0: t0.y0, tx1: t0.x1, ty1: t0.y1, bw: w + 4, bh: h + 4, tcx: cx, tcy: cy, bars: t0.cs.every((q) => (q.x1 - q.x0) <= 0.3 * (q.y1 - q.y0)) ? t0.cs.length : 0 });
    }
    return out.slice(0, 400);
  }

  let current = null;
  const GROUP_NAMES = {
    vi: (h) => (h < 15 || h >= 345 ? 'Đỏ' : h < 45 ? 'Cam' : h < 70 ? 'Vàng' : h < 165 ? 'Xanh lá' : h < 200 ? 'Lục lam' : h < 255 ? 'Xanh dương' : h < 300 ? 'Tím' : 'Hồng'),
    en: (h) => (h < 15 || h >= 345 ? 'Red' : h < 45 ? 'Orange' : h < 70 ? 'Yellow' : h < 165 ? 'Green' : h < 200 ? 'Cyan' : h < 255 ? 'Blue' : h < 300 ? 'Purple' : 'Pink'),
  };
  const hueOf = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; };

  async function open(opts) {
    if (current) current.close();
    opts = opts || {}; const lg = opts.lang === 'en' ? 'en' : 'vi', t = L[lg], track = opts.track || (() => {});
    if (!document.getElementById('p3w-css')) { const st = document.createElement('style'); st.id = 'p3w-css'; st.textContent = CSS; document.head.appendChild(st); }
    const wrap = el(`<div class="p3w" role="dialog" aria-modal="true" aria-label="${esc(t.title)}">
      <div class="ph"><h2>🧊 ${esc(t.title)}</h2><span class="fn" id="p3Name"></span><span style="flex:1"></span>
        <button class="pb" id="p3Share" type="button" hidden>🔗 ${esc(t.linkDoc)}</button><button class="pb" id="p3Pick" type="button">${esc(t.pick)}</button><button class="pb" id="p3Close" type="button">${esc(t.close)} ✕</button><input type="file" id="p3File" accept="application/pdf,.pdf" hidden></div>
      <div class="pm"><div class="cv" id="p3Cv">
        <div class="drop" id="p3Drop"><div class="big">${esc(t.drop)}</div><div class="sub">${esc(t.dropSub)}</div><div class="sub">${esc(t.honest)}</div><button class="btn" id="p3Pick2" type="button">${esc(t.pick)}</button></div>
        <div class="tip" id="p3Tip"></div><div class="ov" id="p3Ov"></div>
        <div class="dpad" id="p3Dpad" hidden><button data-d="up" title="${esc(t.navUp)}" type="button">▲</button><button data-d="left" title="${esc(t.navLeft)}" type="button">◀</button><button data-d="fit" title="${esc(t.navFit)}" type="button">⌂</button><button data-d="right" title="${esc(t.navRight)}" type="button">▶</button><button data-d="down" title="${esc(t.navDown)}" type="button">▼</button><button data-d="zin" title="${esc(t.navZin)}" type="button">+</button><button data-d="zout" title="${esc(t.navZout)}" type="button">−</button><button data-d="hand" id="p3Hand" title="${esc(t.navHand)}" type="button">✋</button></div></div>
        <aside class="side"><div class="tabs"><button data-t="part" class="on" type="button">${esc(t.tabPart)}</button><button data-t="steps" type="button" hidden>${esc(t.tabSteps)}</button><button data-t="bom" type="button">${esc(t.tabBom)}</button><button data-t="know" type="button">${esc(t.tabKnow)}</button></div><div class="body" id="p3Body"></div></aside></div></div>`);
    document.body.appendChild(wrap);
    const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const $ = (id) => wrap.querySelector('#' + id), cv = $('p3Cv'), body = $('p3Body'), tip = $('p3Tip');

    const S = { photos: new Map(), tints: new Map(), dead: false, data: null, name: '', pageSel: 0, sel: null, tab: 'part', flow: true, speed: 1, dir: 1, pinsOn: true, spread: 1.4, lift: 0.18, info: new Map(), infoReq: new Set(), know: null, partKnow: new Map(), groups: [], pages: [], pins: [], hots: [], filter: '', raf: 0, t0: performance.now(), anim: null, hover: null, down: null, bomCol: true };
    let renderer, scene, camera, controls, T, ray, rootG, drawn = false;

    const api = { dbgLib() { return JSON.stringify({ buf: S.buf && S.buf.length, sha: (S.sha || '').slice(0, 8), hasPdf: S.hasPdf, lib: !!opts.lib }); }, cam() { return JSON.stringify({ p: camera.position.toArray().map((v) => +v.toFixed(2)), t: controls.target.toArray().map((v) => +v.toFixed(2)), hand: !!S.hand, mb: controls.mouseButtons }); }, dbg() { return JSON.stringify({ r: S.dbg || null, t: S.dbgT || null }); }, dumpItems(n) { const pg = S.data && S.data.pages[n || 0]; return pg ? JSON.stringify({ w: pg.w, h: pg.h, items: pg.items }) : ''; }, hotScreen(i) { const vis = S.hots.filter((m) => m.parent && m.parent.parent && m.parent.parent.visible); const m = vis[i]; if (!m) return null; const v = new T.Vector3(); m.getWorldPosition(v); v.project(camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, m.userData.hot.row.part]; }, pinScreen(i) { const vis = S.pins.filter((s) => s.parent && s.parent.parent && s.parent.parent.visible); const sp = vis[i]; if (!sp) return null; const v = new T.Vector3(); sp.getWorldPosition(v); v.project(camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height, sp.userData.no]; }, close() { if (S.dead) return; S.dead = true; cancelAnimationFrame(S.raf); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize); disposeScene(); wrap.remove(); document.body.style.overflow = prevOverflow; if (current === api) current = null; if (opts.onClose) try { opts.onClose(); } catch (e) { /* bỏ qua */ } } };
    current = api;

    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); api.close(); return; } if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || !S.pages.length) return; const m = { ArrowUp: () => panBy(0, 1), ArrowDown: () => panBy(0, -1), ArrowLeft: () => panBy(-1, 0), ArrowRight: () => panBy(1, 0), '+': () => zoomBy(0.8), '=': () => zoomBy(0.8), '-': () => zoomBy(1.25), '0': () => fitView(S.pageSel ? 'flat' : '3d') }[e.key]; if (m) { e.preventDefault(); e.stopPropagation(); m(); } }
    document.addEventListener('keydown', onKey, true);
    const onResize = () => { if (renderer) size(); }; window.addEventListener('resize', onResize);
    $('p3Close').onclick = () => api.close();
    const pick = () => $('p3File').click(); $('p3Pick').onclick = pick; $('p3Pick2').onclick = pick;
    $('p3File').onchange = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) loadFile(f); };
    ['dragover', 'dragenter'].forEach((ev) => cv.addEventListener(ev, (e) => { e.preventDefault(); cv.classList.add('dragging'); }));
    ['dragleave', 'drop'].forEach((ev) => cv.addEventListener(ev, (e) => { e.preventDefault(); cv.classList.remove('dragging'); }));
    cv.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) loadFile(f); });
    function panBy(dx, dy) { if (!camera || !controls) return; const dist = camera.position.distanceTo(controls.target), k = dist * 0.16, right = new T.Vector3().setFromMatrixColumn(camera.matrix, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrix, 1), v = right.multiplyScalar(dx * k).add(up.multiplyScalar(dy * k)); S.anim = null; camera.position.add(v); controls.target.add(v); }
    function zoomBy(f) { if (!camera || !controls) return; S.anim = null; const dir = camera.position.clone().sub(controls.target); camera.position.copy(controls.target.clone().add(dir.multiplyScalar(f))); }
    function setHand(on) { S.hand = on; if (controls) controls.mouseButtons.LEFT = on ? T.MOUSE.PAN : T.MOUSE.ROTATE; const hb = wrap.querySelector('#p3Hand'); if (hb) hb.classList.toggle('on', !!on); if (renderer) renderer.domElement.style.cursor = on ? 'move' : ''; }
    wrap.querySelectorAll('#p3Dpad [data-d]').forEach((b) => (b.onclick = () => { const d = b.dataset.d; if (d === 'up') panBy(0, 1); else if (d === 'down') panBy(0, -1); else if (d === 'left') panBy(-1, 0); else if (d === 'right') panBy(1, 0); else if (d === 'zin') zoomBy(0.8); else if (d === 'zout') zoomBy(1.25); else if (d === 'fit') fitView(S.pageSel ? 'flat' : '3d'); else if (d === 'hand') setHand(!S.hand); }));
    wrap.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { S.tab = b.dataset.t; renderSide(); }));

    function overlayMsg(h, pct) { let m = cv.querySelector('.msg'); if (!h) { if (m) m.remove(); return; } if (!m) { m = el('<div class="msg"><div></div></div>'); cv.appendChild(m); } m.firstChild.innerHTML = h + (pct != null ? `<div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>` : ''); }
    function disposeScene() { try { if (rootG) rootG.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } }); if (renderer) { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } if (SK.renderer) { cancelAnimationFrame(SK.raf); SK.renderer.dispose(); if (SK.renderer.forceContextLoss) SK.renderer.forceContextLoss(); } if (PV.renderer) { cancelAnimationFrame(PV.raf); PV.renderer.dispose(); if (PV.renderer.forceContextLoss) PV.renderer.forceContextLoss(); } S.photos.forEach((u) => { if (u) URL.revokeObjectURL(u); }); } catch (e) { /* bỏ qua */ } }

    /* ═════ OCR dự phòng (PDF không có lớp chữ): tesseract.js tự host ở vendor/ocr, chạy trong trình duyệt, không gọi ra ngoài ═════ */
    const ocrWs = {};
    async function ocrWorker(lang) {
      lang = lang || 'eng'; if (ocrWs[lang]) return ocrWs[lang];
      if (!root.Tesseract) await loadScript(_base + 'vendor/ocr/tesseract.min.js');
      const dir = _base + 'vendor/ocr/';
      const w = await root.Tesseract.createWorker(lang, 1, { workerPath: dir + 'worker.min.js', corePath: dir, langPath: dir, workerBlobURL: false, gzip: true });
      await w.setParameters({ tessedit_pageseg_mode: lang === 'vie' ? '7' : '11', preserve_interword_spaces: '1' });
      return (ocrWs[lang] = w);
    }
    /* Số trong vòng tròn trên ảnh quét: chữ số ĐỎ, vòng bao quanh ĐEN → tách riêng điểm ảnh đỏ thành ảnh đen/trắng (bỏ vòng, nét, chữ đen) rồi OCR, chỉ giữ chuỗi số */
    async function readRedDigits(c, sc) {
      const W = c.width, H = c.height, g = c.getContext('2d'), src = g.getImageData(0, 0, W, H), m = document.createElement('canvas'); m.width = W; m.height = H;
      const mg = m.getContext('2d'), dst = mg.createImageData(W, H), a = src.data, o = dst.data; let nRed = 0;
      for (let i = 0; i < a.length; i += 4) { const isRed = a[i] > 140 && a[i] - a[i + 1] > 60 && a[i] - a[i + 2] > 60; const v = isRed ? 0 : 255; if (isRed) nRed++; o[i] = o[i + 1] = o[i + 2] = v; o[i + 3] = 255; }
      if (nRed < 200) return []; mg.putImageData(dst, 0, 0);
      const w = await ocrWorker('eng'); const r = await w.recognize(m, {}, { blocks: true }), words = [];
      const walk = (x) => { if (!x) return; if (Array.isArray(x)) { x.forEach(walk); return; } if (x.words) x.words.forEach((q) => words.push(q)); ['blocks', 'paragraphs', 'lines'].forEach((k) => x[k] && walk(x[k])); };
      if (r.data.words && r.data.words.length) r.data.words.forEach((q) => words.push(q)); else walk(r.data.blocks);
      m.width = m.height = 0; const out = [];
      for (const wd of words) { const tx = String(wd.text || '').trim().replace(/^[^0-9]+|[^0-9]+$/g, ''); if (!/^\d{1,2}(\.\d{1,2})?$/.test(tx)) continue; const b = wd.bbox, hh = (b.y1 - b.y0) / sc / 0.72; if (hh < 11.5) continue; const cx = (b.x0 + b.x1) / 2 / sc, cy = (b.y0 + b.y1) / 2 / sc; out.push({ s: tx, x: cx - 7, y: cy + 7, w: 14, h: 14, cx, cy, ocr: true, ring: true }); }
      return out;
    }
    /* Đọc số trong từng vòng tròn: (1) so khớp với các chữ số thứ tự của bảng vật tư trên cùng bản vẽ (chính xác nhất), (2) nét sổ thẳng = "1", (3) OCR riêng từng cụm */
    async function readRingDigits(c, sc, rings) {
      const exs = S.exemplars || [], out = [], pend = [];
      const emit = (q, s0) => out.push({ s: s0, x: q.cx - 7, y: q.cy + 7, w: 14, h: 14, cx: q.cx, cy: q.cy, ocr: true, ring: true });
      for (const q of rings) {
        if (exs.length) { const bm = tokenBitmap(c, q.tx0 * sc - 1, q.ty0 * sc - 1, q.tx1 * sc + 1, q.ty1 * sc + 1), scs = exs.map((e) => [e.label, matchBitmap(bm, e.bm)]).sort((a, b) => b[1] - a[1]); const second = scs.find((x) => x[0] !== scs[0][0]);
          if (scs[0][1] >= 0.72 && (!second || scs[0][1] - second[1] >= 0.05)) { emit(q, scs[0][0]); continue; } if (scs[0][1] >= 0.5) continue; /* giống mẫu nhưng không chắc: bỏ, không đoán */ }
        if (q.bars) { emit(q, '1'.repeat(q.bars)); continue; }
        pend.push(q);
      }
      if (pend.length) { const w = await ocrWorker('eng');
        for (const psm of ['8', '10']) { const left = pend.filter((q) => !q.done); if (!left.length) break; await w.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: psm });
          for (const q of left) { const bw = (q.tx1 - q.tx0 + 3) * sc, bh = (q.ty1 - q.ty0 + 3) * sc, k = 64 / bh, cc = document.createElement('canvas'); cc.width = Math.ceil(bw * k) + 40; cc.height = 64 + 40; const cg = cc.getContext('2d'); cg.fillStyle = '#fff'; cg.fillRect(0, 0, cc.width, cc.height); cg.imageSmoothingQuality = 'high'; cg.drawImage(c, (q.tx0 - 1.5) * sc, (q.ty0 - 1.5) * sc, bw, bh, 20, 20, bw * k, 64);
            try { const r = await w.recognize(cc); const tx = String(r.data.text || '').replace(/[^0-9.]/g, '').replace(/^\.+|\.+$/g, ''); if (/^\d{1,2}(\.\d{1,2})?$/.test(tx)) { q.done = true; emit(q, tx); } } catch (e) { /* bỏ */ } cc.width = cc.height = 0; } }
        await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '11' }); }
      return out;
    }
    async function readCircleDigits(c, sc, circles) {
      const w = await ocrWorker('eng'), CW = 110, CH = 70, cols = 10, rows = Math.ceil(circles.length / cols), sheet = document.createElement('canvas'); sheet.width = cols * CW; sheet.height = rows * CH;
      const g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height);
      circles.forEach((q, i) => { const bw = (q.bw || 0.8 * q.d) * sc, bh = (q.bh || 0.52 * q.d) * sc, k = Math.min((CW - 14) / bw, (CH - 14) / bh, 4), cw = bw * k, ch = bh * k; g.drawImage(c, q.cx * sc - bw / 2, q.cy * sc - bh / 2, bw, bh, (i % cols) * CW + (CW - cw) / 2, ((i / cols) | 0) * CH + (CH - ch) / 2, cw, ch); });
      await w.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '11' });
      const r = await w.recognize(sheet, {}, { blocks: true }); const words = [];
      const walk = (o) => { if (!o) return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.words) o.words.forEach((x) => words.push(x)); ['blocks', 'paragraphs', 'lines'].forEach((k) => o[k] && walk(o[k])); };
      if (r.data.words && r.data.words.length) r.data.words.forEach((x) => words.push(x)); else walk(r.data.blocks);
      await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '11' });
      const cell = new Map(); for (const wd of words) { const b = wd.bbox, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, idx = ((cy / CH) | 0) * cols + ((cx / CW) | 0); const tx = String(wd.text || '').replace(/[^0-9.]/g, '').replace(/^\.+|\.+$/g, ''); if (tx) cell.set(idx, (cell.get(idx) || '') + tx); }
      const out = []; circles.forEach((q, i) => { let tx = cell.get(i); if (!tx || !/^\d{1,2}(\.\d{1,2})?$/.test(tx)) return; out.push({ s: tx, x: q.cx - 7, y: q.cy + 7, w: 14, h: 14, cx: q.cx, cy: q.cy, ocr: true, ring: true }); }); return out;
    }
    async function ocrPage(page, vp, n) {
      overlayMsg(`<b>${esc(t.ocrWarn)}</b><br>${esc(t.ocrPage)} ${n}…`, 0.1);
      const sc = Math.min(3, 3600 / vp.width), v2 = page.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = Math.ceil(v2.width); c.height = Math.ceil(v2.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: g, viewport: v2 }).promise;
      // OCR trên server công ty (PaddleOCR, chính xác hơn nhiều với bảng / số / mã part); lỗi hoặc chưa cài → dùng OCR trong trình duyệt
      let srv = null, out = [];
      if (opts.ocrApi && !S.srvOff) { try { overlayMsg(`<b>${esc(t.ocrWarnSrv)}</b><br>${esc(t.ocrPage)} ${n}…`, 0.1); const blob = await new Promise((res) => c.toBlob(res, 'image/png')); const j = await opts.ocrApi(blob);
        srv = (j.lines || []).filter((l) => l && l.c >= 0.45 && String(l.t || '').trim()).map((l) => { const x = l.b[0] / sc, y = l.b[3] / sc, ww = (l.b[2] - l.b[0]) / sc, hh = (l.b[3] - l.b[1]) / sc / 0.72; return { s: String(l.t).trim(), x, y, w: ww, h: hh, cx: x + ww / 2, cy: y - hh * 0.36, ocr: true }; });
        if (!srv.length) srv = null; else { out = srv; S.ocrBy = 'server'; } } catch (e) { S.srvOff = true; console.warn('server OCR không dùng được → OCR trong trình duyệt', e); } }
      if (!srv) { const w = await ocrWorker('eng');
      const r = await w.recognize(c, {}, { blocks: true }), words = [];
      const walk = (o) => { if (!o) return; if (Array.isArray(o)) { o.forEach(walk); return; } if (o.words) o.words.forEach((x) => words.push(x)); ['blocks', 'paragraphs', 'lines'].forEach((k) => o[k] && walk(o[k])); };
      if (r.data.words && r.data.words.length) r.data.words.forEach((x) => words.push(x)); else walk(r.data.blocks);
      const wordsToItems = (words, sc0, ox, oy) => {
        const ws = [];
        for (const wd of words) { const s0 = String(wd.text || '').trim().replace(/^[|\[\]!\\_]+|[|\[\]!\\_]+$/g, ''); if (!s0 || (wd.confidence != null && wd.confidence < 45)) continue; const b0 = wd.bbox; ws.push({ s: s0, x0: b0.x0, x1: b0.x1, y0: b0.y0, y1: b0.y1 }); }
        // ghép các từ liền nhau cùng dòng thành cụm (như đoạn chữ của PDF có lớp chữ): "PART" + "NUMBER" → "PART NUMBER"
        ws.sort((p0, q0) => (p0.y1 + p0.y0) / 2 - (q0.y1 + q0.y0) / 2 || p0.x0 - q0.x0); const lines = [];
        for (const x of ws) { const cy = (x.y0 + x.y1) / 2, hh = x.y1 - x.y0; const L = lines.find((l) => Math.abs(l.cy - cy) < 0.45 * Math.max(hh, l.h)); if (L) { L.w.push(x); L.cy = (L.cy * (L.w.length - 1) + cy) / L.w.length; L.h = Math.max(L.h, hh); } else lines.push({ cy, h: hh, w: [x] }); }
        const res = [];
        for (const L of lines) { L.w.sort((p0, q0) => p0.x0 - q0.x0); let cur = null; const flush = () => { if (!cur) return; const x = ox + cur.x0 / sc0, y = oy + cur.y1 / sc0, ww = (cur.x1 - cur.x0) / sc0, hh = (cur.y1 - cur.y0) / sc0 / 0.72; res.push({ s: cur.s, x, y, w: ww, h: hh, cx: x + ww / 2, cy: y - hh / 2, ocr: true }); cur = null; };
          for (const x of L.w) { if (cur && x.x0 - cur.x1 <= 0.7 * Math.max(cur.y1 - cur.y0, x.y1 - x.y0) && !(/^\d+$/.test(x.s) && /^\d+$/.test(cur.s) && x.x0 - cur.x1 > 3)) { cur.s += ' ' + x.s; cur.x1 = x.x1; cur.y0 = Math.min(cur.y0, x.y0); cur.y1 = Math.max(cur.y1, x.y1); } else { flush(); cur = { s: x.s, x0: x.x0, x1: x.x1, y0: x.y0, y1: x.y1 }; } }
          flush(); }
        return res;
      };
      const readWords = async (cnv, psm) => { const wk = await ocrWorker('eng'); if (psm) await wk.setParameters({ tessedit_pageseg_mode: psm }); const rr = await wk.recognize(cnv, {}, { blocks: true }), ww = []; const wl = (o) => { if (!o) return; if (Array.isArray(o)) { o.forEach(wl); return; } if (o.words) o.words.forEach((x) => ww.push(x)); ['blocks', 'paragraphs', 'lines'].forEach((k) => o[k] && wl(o[k])); }; if (rr.data.words && rr.data.words.length) rr.data.words.forEach((x) => ww.push(x)); else wl(rr.data.blocks); if (psm) await wk.setParameters({ tessedit_pageseg_mode: '11' }); return ww; };
      out = wordsToItems(words, sc, 0, 0);
      // bảng vật tư (có dòng tiêu đề PART NUMBER): đọc lại vùng bảng ở độ phân giải cao theo từng dòng (PSM 6) — chữ số lẻ trong ô không bị rơi mất như khi quét thưa
      let hdr = out.find((i) => /^(part\s*(no\.?|number)|p\/n)$/i.test(i.s)), tb = null;
      if (hdr) tb = { x: hdr.x, y0: hdr.y - 26, y1: hdr.y + 0.55 * vp.height };
      else { // không đọc được dòng tiêu đề: nhận cột mã part (≥ 3 mã xếp thẳng hàng) rồi đọc lại vùng quanh nó
        const codes = out.filter((i) => /^\d{4,6}(?:[.\-]\d{1,3})?$/.test(i.s) && i.cy > 40 && i.x < vp.width * 0.6); let bestG = null;
        for (const c0 of codes) { const g = codes.filter((q) => Math.abs(q.x - c0.x) < 28 && q.y >= c0.y - 30 && q.y <= c0.y + 520); if (g.length >= 3 && (!bestG || g.length > bestG.length)) bestG = g; }
        if (bestG) { const minX = Math.min(...bestG.map((q) => q.x)), ys = bestG.map((q) => q.y); tb = { x: minX, y0: Math.min(...ys) - 80, y1: Math.max(...ys) + 80 }; hdr = { x: minX, y: tb.y0 + 26 }; } }
      if (tb) { try {
        overlayMsg(`<b>${esc(t.ocrPage)} ${n}: ${esc(t.ocrTable)}</b>`, 0.14);
        const x0 = Math.max(0, tb.x - 75), x1 = Math.min(vp.width, tb.x + 500), y0 = Math.max(0, tb.y0), y1 = Math.min(vp.height, tb.y1), sc2 = Math.min(5, 3600 / (x1 - x0)), v3 = page.getViewport({ scale: sc2, offsetX: -x0 * sc2, offsetY: -y0 * sc2 });
        const c3 = document.createElement('canvas'); c3.width = Math.ceil((x1 - x0) * sc2); c3.height = Math.ceil((y1 - y0) * sc2); const g3 = c3.getContext('2d'); g3.fillStyle = '#fff'; g3.fillRect(0, 0, c3.width, c3.height); await page.render({ canvasContext: g3, viewport: v3 }).promise;
        let ex = [], gridUsed = false; const gc = gridCells(c3, sc2);
        if (gc && gc.rows >= 3 && gc.rows <= 80 && gc.cols >= 3 && gc.cols <= 8) { gridUsed = true;
          for (const q of gc.cells) { const cw = q.x1 - q.x0, ch = q.y1 - q.y0, cc = document.createElement('canvas'); cc.width = cw + 24; cc.height = ch + 24; const cg = cc.getContext('2d'); cg.fillStyle = '#fff'; cg.fillRect(0, 0, cc.width, cc.height); cg.drawImage(c3, q.x0, q.y0, cw, ch, 12, 12, cw, ch);
            try { const ox = x0 + (q.x0 - 12) / sc2, oy = y0 + (q.y0 - 12) / sc2; let its = wordsToItems(await readWords(cc, '6'), sc2, ox, oy); if (!its.length) its = wordsToItems(await readWords(cc, '7'), sc2, ox, oy); if (!its.length) its = wordsToItems(await readWords(cc, '10'), sc2, ox, oy); for (const it of its) ex.push(it); } catch (e) { /* ô hỏng: bỏ */ } cc.width = cc.height = 0; } }
        if (gridUsed) { // mẫu chữ số: ô số thứ tự của từng dòng (bên trái cột mã part, hoặc cụm đầu của ô đầu) — dùng để nhận số trong vòng tròn trên hình (cùng phông chữ)
          const row0 = gc.cells.filter((q) => q.r === 0), hasHdr = ex.some((it) => /PART|ITEM|DESC|QTY/i.test(it.s) && row0.some((q) => it.cy >= y0 + q.y0 / sc2 - 2 && it.cy <= y0 + q.y1 / sc2 + 2)), exs = [];
          for (const q of gc.cells) { if (q.c !== 0 || (hasHdr && q.r === 0)) continue; const in0 = Math.min(12, (q.y1 - q.y0) * 0.15); let run = leftInkRun(c3, Math.max(0, q.x0 - 75 * sc2), q.y0 + in0, q.x0 - 10, q.y1 - in0, 8 * sc2); if (!run) run = leftInkRun(c3, q.x0 + 6, q.y0 + in0, q.x1, q.y1 - in0, 8 * sc2); const bm = run && tokenBitmap(c3, run[0], q.y0 + in0, run[1], q.y1 - in0); if (bm) exs.push({ label: String(hasHdr ? q.r : q.r + 1), bm }); }
          if (exs.length >= 2) S.exemplars = exs; }
        if (!ex.length) { stripRules(c3, Math.round(22 * sc2)); ex = wordsToItems(await readWords(c3, '6'), sc2, x0, y0); }
        const c3w = [c3.width, c3.height, gridUsed]; c3.width = c3.height = 0;
        S.dbgT = { g: gridCells.dbg, tb, x0, y0, x1, y1, sc2, w: c3w, ex: ex.length, sample: ex.slice(0, 12).map((q) => q.s) };
        if (ex.length > 6) out = out.filter((i) => !(i.cx >= x0 && i.cx <= x1 && i.cy >= y0 && i.cy <= y1)).concat(ex);
      } catch (e) { console.error('pdf3d table ocr', e); } }
      }
      try { // số trong vòng tròn: nét vector (nếu có) hoặc vòng đỏ trên ảnh quét
        let circles = []; try { const cp = await root.Pdf3DParse.coloredPaths(root.pdfjsLib, page, vp, 60000); circles = root.Pdf3DParse.findCircles(cp.paths); } catch (e) { /* bỏ qua */ }
        if (circles.length) { overlayMsg(`<b>${esc(t.ocrDigits)} (${esc(t.page)} ${n}: ${circles.length})</b>`, 0.12); const nums = await readCircleDigits(c, sc, circles); for (const q of nums) out.push(q); }
        else { overlayMsg(`<b>${esc(t.ocrDigits)} (${esc(t.page)} ${n})</b>`, 0.12); for (const q of (srv ? [] : await readRedDigits(c, sc))) if (!out.some((o) => Math.hypot(o.cx - q.cx, o.cy - q.cy) < 8)) out.push(q);
          const rings = findRingedDigits(c, sc); S.dbg = { rings: rings.length, ex: (S.exemplars || []).length };
          let rest = rings; if (srv && rings.length) { rest = []; for (const rg of rings) { let bi = -1, bd = 1e9; out.forEach((it, k) => { if (!/^\d{1,2}(\.\d{1,2})?$/.test(it.s) || it.ring) return; const d0 = Math.hypot(it.cx - rg.cx, it.cy - rg.cy); if (d0 < bd) { bd = d0; bi = k; } }); if (bi >= 0 && bd < rg.d * 0.5) { const it = out[bi]; out[bi] = { s: it.s, x: rg.cx - 7, y: rg.cy + 7, w: 14, h: 14, cx: rg.cx, cy: rg.cy, ocr: true, ring: true }; } else rest.push(rg); } }
          if (rest.length) for (const q of await readRingDigits(c, sc, rest)) { out = out.filter((o) => !(o.ring && Math.hypot(o.cx - q.cx, o.cy - q.cy) < 8)); out.push(q); } }
      } catch (e) { console.error('pdf3d circles', e); }
      c.width = c.height = 0; return out;
    }

    /* Dòng tiếng Việt nhỏ trên bản vẽ: cắt từng dòng ở độ phân giải cao rồi OCR bằng bộ nhận tiếng Việt (có dấu) */
    async function refineVietnamese(doc, data) {
      const byPage = new Map(); data.steps.forEach((st) => { if (st.viBox && st.row) (byPage.get(st.viBox.page) || byPage.set(st.viBox.page, []).get(st.viBox.page)).push(st); });
      let done = 0, total = [...byPage.values()].reduce((a, l) => a + l.length, 0); if (!total) return;
      const w = await ocrWorker('vie');
      for (const [pn, list] of byPage) {
        const page = await doc.getPage(pn), vp1 = page.getViewport({ scale: 1 }), sc = Math.min(4, 5200 / vp1.width), vp = page.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: g, viewport: vp }).promise;
        for (const st of list) {
          overlayMsg(`<b>${esc(t.ocrViet)} ${++done}/${total}</b>`, 0.3 + 0.2 * done / total);
          const b = st.viBox, x0 = Math.max(0, (b.x0 - 4) * sc), y0 = Math.max(0, (b.y0 - 3) * sc), x1 = Math.min(c.width, (b.x1 + 8) * sc), y1 = Math.min(c.height, (b.y1 + 4) * sc);
          if (x1 - x0 < 20 || y1 - y0 < 8) continue;
          const cr = document.createElement('canvas'); cr.width = Math.ceil(x1 - x0) + 24; cr.height = Math.ceil(y1 - y0) + 24; const cg = cr.getContext('2d'); cg.fillStyle = '#fff'; cg.fillRect(0, 0, cr.width, cr.height); cg.drawImage(c, x0, y0, x1 - x0, y1 - y0, 12, 12, x1 - x0, y1 - y0);
          try { const r = await w.recognize(cr); let tx = String(r.data.text || '').replace(/\s+/g, ' ').trim().replace(/^\d{1,2}(\.\d{1,2})?\s*[.)]?\s*/, '').trim(); const nums = (z) => (String(z).match(/\d+/g) || []), n0 = nums(st.vi), n1 = new Set(nums(tx)), keep = n0.filter((z) => n1.has(z)).length, junk = /(.)\1{3,}/u.test(tx) || /[ãẽ]{2,}/i.test(tx);
            // chỉ nhận bản đọc lại khi đáng tin: đủ dài, không có chuỗi rác, giữ được phần lớn các con số (mã vật liệu, kích thước) của bản đọc đầu
            if (!junk && (r.data.confidence == null || r.data.confidence >= 55) && tx.length >= Math.max(6, 0.6 * (st.vi || '').length) && (!n0.length || keep >= 0.6 * n0.length)) { st.vi = tx; st.row.vi = tx; } } catch (e) { console.error('refineVi step', st.no, e); }
        }
        c.width = c.height = 0;
      }
    }

    /* ═════ thư viện bản vẽ 3D trên server: nhớ kết quả đọc, sửa tay + đã đối chiếu, link chia sẻ ═════ */
    const ANA_V = 4;
    const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
    async function sha256(u8) { try { if (!root.crypto || !root.crypto.subtle) return ''; return hex(await root.crypto.subtle.digest('SHA-256', u8)); } catch (e) { return ''; } }
    const fileMeta = (name, size, pages) => { const code = (/([A-Za-z]{2}\d{3,4}[A-Za-z]*-\d{3}-\d{3}[A-Za-z]?)/.exec(name) || [])[1] || (/^(\d{4,6})\b/.exec(name) || [])[1] || '', rv = /rev[\s._-]*([0-9]+|[A-Za-z])\b/i.exec(name); return { name, code: code.toUpperCase(), rev: rv ? 'Rev' + rv[1].toUpperCase() : '', size, pages }; };
    const rowKey = (r) => (r.step ? 'S' + r.id : 'B' + r.no);
    function serializeData(d) {
      return { mode: d.mode, title: d.title, ocr: !!d.ocr, scope: d.scope, bom: d.bom, steps: d.steps, stages: d.stages, legend: d.legend,
        pages: d.pages.map((pg) => ({ n: pg.n, w: pg.w, h: pg.h, title: pg.title, balloons: pg.balloons.map((b) => ({ no: b.no, key: b.key, x: b.x, y: b.y, anchor: !!b.anchor, ref: rowKey(b.row) })) })) };
    }
    function deserializeData(sd) {
      const map = new Map(); (sd.bom || []).forEach((r) => map.set('B' + r.no, r)); (sd.steps || []).forEach((st) => { if (st.row) map.set('S' + st.id, st.row); });
      return { mode: sd.mode, title: sd.title || '', ocr: !!sd.ocr, scope: sd.scope, bom: sd.bom || [], steps: sd.steps || [], stages: sd.stages || [], legend: sd.legend || [],
        pages: (sd.pages || []).map((pg) => ({ n: pg.n, w: pg.w, h: pg.h, title: pg.title || '', items: [], tables: [], paths: [], arrows: 0, orientedPaths: 0, titleBox: null, balloons: (pg.balloons || []).map((b) => ({ no: b.no, key: b.key, x: b.x, y: b.y, anchor: b.anchor, row: map.get(b.ref) })).filter((b) => b.row) })) };
    }
    /* Áp bản sửa tay đã lưu trên server (chỉ khi giá trị đọc được hiện nay còn trùng bản gốc lúc sửa — parser đã đổi thì không áp bừa) */
    function applyEdits(d, edits) {
      for (const [k, e] of Object.entries((edits && edits.items) || {})) {
        let row = null;
        if (k[0] === 'B') row = d.bom.find((r) => 'B' + r.no === k); else { const st = d.steps.find((s0) => 'S' + s0.id === k); row = st && st.row; }
        if (!row) continue; row.verified = !!e.verified; row.by = e.by; row.vat = e.at;
      }
    }
    async function saveRowEdit(row, patch) { // chỉ lưu cờ "đã đối chiếu"; sửa mã/mô tả/SL phải báo người phụ trách (reportError)
      if (!S.sha || !opts.lib) return;
      const k = rowKey(row), r = await opts.lib.putEdits(S.sha, { items: { [k]: { verified: patch.verified !== undefined ? patch.verified : !!row.verified } } }); S.edits = r.edits || S.edits; applyEditsForce(row, k);
    }
    function applyEditsForce(row, k) { const e = (S.edits.items || {})[k]; if (!e) return; row.verified = !!e.verified; row.by = e.by; row.vat = e.at; }
    async function uploadFile(f, sha, meta) {
      if (!f || !sha || !opts.lib) return false; const CH = 8 * 1048576, n = Math.max(1, Math.ceil(f.size / CH)); let done = false;
      for (let i = 0; i < n; i++) { overlayMsg(`<b>${esc(t.libSaving)} ${i + 1}/${n}</b>`, i / n); const part = new Uint8Array(await f.slice(i * CH, Math.min(f.size, (i + 1) * CH)).arrayBuffer()); const r = await opts.lib.chunk(sha, i, n, part, meta); if (r.done) done = true; }
      overlayMsg(''); return done;
    }
    async function uploadPdf() { const ok = await uploadFile(S.file, S.sha, S.meta); if (ok) S.hasPdf = true; return ok; }
    const linkFor = (part) => location.origin + location.pathname.replace(/[^/]*$/, '') + '#3d=' + S.sha + (part ? '&p=' + encodeURIComponent(part) : '');
    async function copyLink(part) {
      if (!S.sha || !opts.lib) { alert(t.noLib); return; }
      try { if (!S.hasPdf) { if (!confirm(t.saveLibAsk)) return; if (!(await uploadPdf())) { alert(t.libFail); return; } }
        const url = linkFor(part); try { await navigator.clipboard.writeText(url); toast(t.copied); } catch (e) { prompt(t.copyManual, url); } } catch (e) { overlayMsg(''); alert((e && e.message) || t.libFail); }
    }
    function toast(msg) { const el = document.createElement('div'); el.textContent = msg; el.style.cssText = 'position:absolute;left:50%;bottom:70px;transform:translateX(-50%);background:rgba(10,14,22,.92);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:999px;padding:7px 16px;font-size:13px;z-index:9'; cv.appendChild(el); setTimeout(() => el.remove(), 2200); }
    async function openFromLibrary(sha, focus) {
      try { overlayMsg(`<b>${esc(t.libOpening)}</b>`, 0.05); const g = await opts.lib.get(sha); if (!g.exists && !g.hasPdf) { overlayMsg(`<b>${esc(t.failed)}</b>${esc(t.libMissing)}`); return; }
        const blob = await opts.lib.pdf(sha); const name = (g.meta && g.meta.name) || 'bản vẽ.pdf'; S.focusAfter = focus || ''; $('p3Drop').style.display = 'none'; await loadFile(new File([blob], name, { type: 'application/pdf' })); }
      catch (e) { overlayMsg(`<b>${esc(t.failed)}</b>${esc((e && e.message) || t.libMissing)}`); }
    }

    /* ═════ nạp file ═════ */
    async function loadFile(f) {
      if (!/pdf$/i.test(f.name) && f.type !== 'application/pdf') { overlayMsg(`<b>${esc(t.failed)}</b>${esc(t.notPdf)}`); setTimeout(() => overlayMsg(''), 2500); return; }
      if (f.size > 300 * 1048576) { overlayMsg(`<b>${esc(t.failed)}</b>${esc(t.tooBig)}`); setTimeout(() => overlayMsg(''), 2500); return; }
      try {
        S.exemplars = null; S.sel = null; freeScene(); overlayMsg(`<b>${esc(t.loading)}</b>${f.size > 20 * 1048576 ? ` (${Math.round(f.size / 1048576)} MB)` : ''}`, 0.02); await ensure(); T = root.THREE;
        const buf = new Uint8Array(await f.arrayBuffer()); S.buf = buf; S.file = f; S.sha = await sha256(buf); S.meta = fileMeta(f.name, f.size, 0); S.hasPdf = false; S.edits = { items: {} }; S.fromCache = false; S.cmp = null; S.erp = null;
        let cached = null;
        if (S.sha && opts.lib) { try { const g = await opts.lib.get(S.sha); S.hasPdf = !!g.hasPdf; if (g.exists) { S.edits = g.edits || { items: {} }; if (g.analysis && g.analysis.v === ANA_V && g.analysis.data && g.analysis.data.ocr) cached = g.analysis.data; } } catch (e) { console.warn('thư viện 3D không dùng được', e); } }
        const doc = await root.pdfjsLib.getDocument({ data: buf.slice(), useSystemFonts: true }).promise; S.meta.pages = doc.numPages;
        let data;
        if (cached) { data = deserializeData(cached); S.fromCache = true; overlayMsg(`<b>${esc(t.fromCache)}</b>`, 0.4); }
        else data = await root.Pdf3DParse.analyze(root.pdfjsLib, doc, { maxPages: 24, onlyPages: root.__p3OnlyPages || null, ocr: ocrPage, onProgress: (n, N) => overlayMsg(`<b>${esc(t.parsing)} ${n}/${N}</b>`, 0.05 + 0.4 * n / N) });
        if (S.dead) return;
        data.name = f.name; data.doc = doc; S.data = data; SK.key = ''; S.name = f.name; S.sel = null; S.info.clear(); S.infoReq.clear(); S.know = null; S.partKnow.clear();
        if (data.ocr && data.mode === 'steps' && !S.fromCache) { try { await refineVietnamese(doc, data); } catch (e) { console.error('refineVi', e); } }
        if (!S.fromCache && S.sha && opts.lib) { try { opts.lib.putAnalysis(S.sha, { v: ANA_V, meta: S.meta, data: serializeData(data) }).catch((e) => console.warn('lưu kết quả đọc lỗi', e)); } catch (e) { /* bỏ qua */ } }
        applyEdits(data, S.edits);
        S.ocr = !!data.ocr; $('p3Name').textContent = f.name; $('p3Drop').style.display = 'none'; S.matSel = ''; S.tab = data.mode === 'steps' ? 'steps' : 'part';
        wrap.querySelector('[data-t=steps]').hidden = data.mode !== 'steps'; wrap.querySelector('[data-t=bom]').hidden = data.mode === 'steps' && !data.bom.length;
        await buildScene(doc, data);
        overlayMsg(''); track('design_pdf3d_open', f.name, data.mode + ':' + (data.mode === 'steps' ? data.steps.length : data.bom.length));
        renderSide(); fetchErp(); fetchKnow();
        if (S.focusAfter) { const fc = String(S.focusAfter).toUpperCase(); S.focusAfter = ''; const r0 = data.bom.find((x) => String(x.part).toUpperCase() === fc) || (data.steps.find((x) => ('S' + x.id).toUpperCase() === fc) || {}).row; if (r0) { const pin = S.pins.find((x) => x.userData.pin.row === r0); selectRow(r0, pin ? pin.userData.pin.page : 0, pin || null); } }
      } catch (e) { console.error('pdf3d', e); overlayMsg(`<b>${esc(t.failed)}</b>${esc(e && e.message || e)}`); setTimeout(() => overlayMsg(''), 4000); }
    }

    /* ═════ dựng cảnh ═════ */
    const K = 0.01; // 1 điểm PDF = 0,01 đơn vị thế giới
    function initGL() {
      if (renderer) return true;
      try { renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); } catch (e) { overlayMsg(`<b>${esc(t.webgl)}</b>`); return false; }
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); cv.insertBefore(renderer.domElement, cv.firstChild);
      scene = new T.Scene(); scene.background = new T.Color(0x0c1018);
      camera = new T.PerspectiveCamera(38, 1, 0.05, 500); camera.up.set(0, 1, 0);
      controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN }; controls.panSpeed = 1.2; controls.zoomSpeed = 1.1; controls.dampingFactor = 0.12; controls.screenSpacePanning = true;
      ray = new T.Raycaster();
      const dom = renderer.domElement;
      dom.addEventListener('pointerdown', (e) => { S.down = [e.clientX, e.clientY, Date.now()]; S.anim = null; });
      dom.addEventListener('pointerup', (e) => { const d = S.down; S.down = null; if (d && Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 5 && Date.now() - d[2] < 700) clickAt(e); });
      dom.addEventListener('pointermove', onMove); dom.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
      dom.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S.glLost = true; overlayMsg(`<b>${esc(t.glLost)}</b>`); clearTimeout(S.glT); S.glT = setTimeout(recoverGL, 1800); });
      dom.addEventListener('webglcontextrestored', () => { clearTimeout(S.glT); recoverGL(); });
      size(); cancelAnimationFrame(S.raf); loop(); return true;
    }
    /* Trình duyệt ngắt ngữ cảnh WebGL (thiếu bộ nhớ đồ hoạ khi mở nhiều bản vẽ liên tiếp) → màn hình đen. Dựng lại bộ vẽ + cảnh từ dữ liệu đã đọc, không cần chọn lại file. */
    async function recoverGL() {
      if (S.dead || !S.data || S.recovering) return; S.recovering = true;
      try { freeScene(); try { if (renderer) { renderer.domElement.remove(); renderer.dispose(); } } catch (e) { /* bỏ qua */ } renderer = null; rootG = null;
        await buildScene(S.data.doc, S.data); overlayMsg(''); renderSide(); renderTools(); } catch (e) { console.error('recoverGL', e); overlayMsg(`<b>${esc(t.glFail)}</b>`); } finally { S.recovering = false; S.glLost = false; }
    }
    /* Giải phóng bộ nhớ đồ hoạ của cảnh hiện tại (kết cấu trang, hình học, vật liệu, ghim) */
    function freeScene() {
      if (rootG) { try { if (scene) scene.remove(rootG); rootG.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map && !m.map._pin) { if (m.map.image && m.map.image.width) { m.map.image.width = m.map.image.height = 0; } m.map.dispose(); } m.dispose(); }); }); } catch (e) { /* bỏ qua */ } }
      rootG = null; S.pages = []; S.pins = []; S.hots = [];
      for (const k of Object.keys(pinTex.c)) { try { pinTex.c[k].dispose(); } catch (e) { /* bỏ qua */ } delete pinTex.c[k]; }
    }
    function size() { const r = cv.getBoundingClientRect(), w = Math.max(60, Math.floor(r.width)), h = Math.max(60, Math.floor(r.height)); renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }

    async function renderPageTexture(page, W, maxW) {
      const sc = Math.min(3, maxW / W), vp = page.getViewport({ scale: sc }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      const tex = new T.CanvasTexture(c), few = (S.data && S.data.pages.length <= 3); tex.anisotropy = few ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1; if (few) tex.minFilter = T.LinearMipmapLinearFilter; else { tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; } tex.needsUpdate = true; return tex;
    }

    const flowVert = `attribute float along; varying float vA; void main(){ vA = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
    const flowFrag = `uniform vec3 uColor; uniform float uTime; uniform float uDir; uniform float uOn; uniform float uAlpha; uniform float uSp; uniform float uAmp; varying float vA;
      void main(){ float ph = fract((vA * uDir - uTime * uSp) / 0.55); float dash = smoothstep(0.0,0.12,ph) * (1.0 - smoothstep(0.30,0.55,ph));
        float k = mix(0.62, 0.62 + 0.55 * dash, uOn); gl_FragColor = vec4(uColor * (0.85 + 0.9 * dash * uOn * uAmp) , uAlpha * (0.78 + 0.22 * k)); }`;

    function groupColours(pages) {
      const m = new Map();
      for (const pg of pages) for (const p of pg.paths) { const k = p.rgb.map((v) => Math.round(v / 40)).join(','); const g = m.get(k) || { rgb: [0, 0, 0], n: 0 }; const c = p.pts.length - 1; g.rgb = g.rgb.map((v, i) => v + p.rgb[i] * c); g.n += c; m.set(k, g); }
      const tot = [...m.values()].reduce((a, g) => a + g.n, 0) || 1;
      const arr = [...m.entries()].map(([k, g]) => ({ k, rgb: g.rgb.map((v) => Math.round(v / g.n)), n: g.n })).filter((g) => g.n / tot >= 0.02).sort((a, b) => b.n - a.n).slice(0, 8);
      arr.forEach((g, i) => { const h = hueOf(...g.rgb); g.id = i; g.name = GROUP_NAMES[lg](h); g.visible = true; g.hex = '#' + g.rgb.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); g.hue = h; });
      return arr;
    }
    const nearestGroup = (groups, rgb) => { let best = null, bd = 1e9; for (const g of groups) { const d = Math.hypot(g.rgb[0] - rgb[0], g.rgb[1] - rgb[1], g.rgb[2] - rgb[2]); if (d < bd) { bd = d; best = g; } } return bd < 140 ? best : null; };

    function pinTex(no, state) {
      const key = no + '|' + state; if (pinTex.c[key]) return pinTex.c[key];
      const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
      const col = state === 'sel' ? '#ffd24a' : state === 'blink' ? '#19d3c5' : state === 'hov' ? '#6ec1ff' : state === 'dim' ? '#4a5568' : '#e5484d';
      g.beginPath(); g.arc(48, 48, 40, 0, 7); g.fillStyle = col; g.globalAlpha = state === 'dim' ? 0.55 : 0.94; g.fill(); g.globalAlpha = 1; g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
      g.fillStyle = state === 'sel' ? '#2a2000' : state === 'blink' ? '#032b28' : '#fff'; g.font = 'bold ' + (no.length > 2 ? 34 : 42) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no.replace(/^0+(?=\d)/, ''), 48, 51);
      const tx = new T.CanvasTexture(c); tx.minFilter = T.LinearFilter; return (pinTex.c[key] = tx);
    }
    pinTex.c = {};
    function haloTex() { if (haloTex.t) return haloTex.t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.lineWidth = 9; g.strokeStyle = '#19d3c5'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(64, 64, 40, 0, 7); g.stroke(); return (haloTex.t = new T.CanvasTexture(c)); }

    async function buildScene(doc, data) {
      if (!initGL()) throw new Error(t.webgl);
      freeScene();
      rootG = new T.Group(); scene.add(rootG); S.pages = []; S.pins = []; S.hots = []; S.groups = groupColours(data.pages);
      const N = data.pages.length, maxW = N <= 3 ? 2600 : N <= 7 ? 1900 : N <= 14 ? 1400 : 1100;
      const group = (g) => g; void group;
      for (let i = 0; i < N; i++) {
        const pd = data.pages[i]; overlayMsg(`<b>${esc(t.rendering)} ${i + 1}/${N}</b>`, 0.5 + 0.45 * i / N);
        const page = await doc.getPage(pd.n), tex = await renderPageTexture(page, pd.w, maxW), Wd = pd.w * K, Hd = pd.h * K;
        const g = new T.Group(); rootG.add(g);
        const sheet = new T.Mesh(new T.PlaneGeometry(Wd, Hd), new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide })); g.add(sheet);
        const shadow = new T.Mesh(new T.PlaneGeometry(Wd * 1.015, Hd * 1.015), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, side: T.DoubleSide })); shadow.position.z = -0.03; g.add(shadow);
        const edge = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(Wd, Hd)), new T.LineBasicMaterial({ color: 0xc9a227 })); edge.position.z = 0.004; g.add(edge);
        const lab = labelSprite(`${t.page} ${pd.n}` + (pd.title ? ' · ' + pd.title : '')); lab.position.set(-Wd / 2 + 1.2, Hd / 2 + 0.28, 0.02); g.add(lab);
        const X = (x) => (x - pd.w / 2) * K, Y = (y) => (pd.h / 2 - y) * K;
        // dòng chảy
        const flowG = new T.Group(); g.add(flowG); const meshes = [];
        const buckets = new Map(); let capped = false;
        const noArrow = !pd.arrows; // bản vẽ không có mũi tên nhận diện được: chạy minh hoạ cho mọi nét
        for (const p of pd.paths) { const gr = nearestGroup(S.groups, p.rgb); if (!gr) continue; const fl = noArrow || p.flow ? 1 : 0, k = gr.id + '|' + fl; (buckets.get(k) || buckets.set(k, []).get(k)).push(p); }
        for (const [bk, list] of buckets) {
          const gid = +bk.split('|')[0], flowing = bk.endsWith('|1');
          let nSeg = 0; for (const p of list) nSeg += p.pts.length - 1; if (!nSeg) continue;
          const pos = new Float32Array(nSeg * 12), alo = new Float32Array(nSeg * 4), idx = new Uint32Array(nSeg * 6); let s = 0;
          for (const p of list) {
            const hw = Math.max(0.9, Math.min(2.6, p.w * 0.9)) * K; let along = 0;
            for (let j = 0; j < p.pts.length - 1; j++) {
              const a = p.pts[j], b = p.pts[j + 1], ax = X(a[0]), ay = Y(a[1]), bx = X(b[0]), by = Y(b[1]), dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy); if (len < 1e-6) continue;
              const nx = -dy / len * hw, ny = dx / len * hw, o = s * 12, q = s * 4;
              pos.set([ax + nx, ay + ny, 0, ax - nx, ay - ny, 0, bx + nx, by + ny, 0, bx - nx, by - ny, 0], o); alo.set([along, along, along + len, along + len], q);
              idx.set([q, q + 1, q + 2, q + 1, q + 3, q + 2], s * 6); along += len; s++;
            }
          }
          const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos.subarray(0, s * 12), 3)); geo.setAttribute('along', new T.BufferAttribute(alo.subarray(0, s * 4), 1)); geo.setIndex(new T.BufferAttribute(idx.subarray(0, s * 6), 1));
          const gr = S.groups[gid], mat = new T.ShaderMaterial({ vertexShader: flowVert, fragmentShader: flowFrag, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uColor: { value: new T.Color(gr.hex) }, uTime: { value: 0 }, uDir: { value: 1 }, uOn: { value: 1 }, uAlpha: { value: flowing ? 1 : 0.5 }, uSp: { value: flowing ? 1 : 0.6 }, uAmp: { value: flowing ? 1 : 0.35 } } });
          const m = new T.Mesh(geo, mat); m.position.z = S.lift; m.userData.gid = gid; m.userData.flowing = flowing; m.renderOrder = flowing ? 5 : 4; flowG.add(m); meshes.push(m);
        }
        if (pd.paths.length && pd.paths.reduce((a, p) => a + p.pts.length, 0) > (data.cap || 85000)) capped = true;
        // ghim số hiệu part
        const pinG = new T.Group(); g.add(pinG); const stems = []; const pins = [];
        for (const b of pd.balloons) {
          const sp = new T.Sprite(new T.SpriteMaterial({ map: pinTex(b.no, 'n'), transparent: true, depthTest: false })); sp.scale.set(0.24, 0.24, 1); sp.position.set(X(b.x), Y(b.y), 0.55); sp.renderOrder = 20;
          sp.userData = { pin: { row: b.row, key: b.key, no: b.no, page: i }, no: b.no }; pinG.add(sp); pins.push(sp); S.pins.push(sp); stems.push(X(b.x), Y(b.y), 0.01, X(b.x), Y(b.y), 0.5);
        }
        if (stems.length) { const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(new Float32Array(stems), 3)); const sl = new T.LineSegments(sg, new T.LineBasicMaterial({ color: 0xe5484d, transparent: true, opacity: 0.6 })); pinG.add(sl); }
        const hotG = new T.Group(); g.add(hotG);
        const hotList = []; for (const r of data.bom) { if (r.ats) { for (const q of r.ats) if (q.page === pd.n) hotList.push([r, q.at]); } else if (r.page === pd.n && r.at) hotList.push([r, r.at]); }
        for (const [r, at0] of hotList) { const [hx, hy, hw, hh] = at0; const m = new T.Mesh(new T.PlaneGeometry((hw + 8) * K, (hh + 4) * K), new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0, depthTest: false, side: T.DoubleSide })); m.position.set(X(hx + hw / 2), Y(hy + hh / 2), 0.03); m.renderOrder = 10; m.userData = { hot: { row: r, page: i } }; const ed = new T.LineSegments(new T.EdgesGeometry(m.geometry), new T.LineBasicMaterial({ color: 0xe0a43a, transparent: true, opacity: 0.9, depthTest: false })); ed.renderOrder = 11; m.add(ed); m.userData.ed = ed; hotG.add(m); S.hots.push(m); }
        S.pages.push({ g, meshes, pinG, pins, hotG, Wd, Hd, i, capped, arrows: pd.arrows, oriented: pd.orientedPaths, nPaths: pd.paths.length });
      }
      wrap.querySelector('#p3Dpad').hidden = false; $('p3Share').hidden = !(S.sha && opts.lib);
      S.spread = N > 1 ? Math.min(1.4, 5 / (N - 1)) : 0; try { mapGroupParts(data); } catch (e) { console.warn('mapGroupParts', e); } layout(); fitView('3d'); updateFlow();
    }
    function labelSprite(text) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d'); g.font = 'bold 44px system-ui,sans-serif'; g.fillStyle = '#e8ecf4'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 48), 6, 48);
      const tx = new T.CanvasTexture(c), sp = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthTest: false })); sp.scale.set(5.12, 0.48, 1); sp.center.set(0, 0.5); sp.renderOrder = 30; return sp;
    }
    function layout() {
      const N = S.pages.length; S.pages.forEach((p, i) => {
        const showAll = S.pageSel === 0, vis = showAll || S.pageSel === i + 1; p.g.visible = vis;
        p.g.position.set(0, 0, showAll ? -i * S.spread * 1.0 : 0);
        p.meshes.forEach((m) => { m.position.z = S.lift; }); p.pinG.visible = S.pinsOn;
      });
      void N;
    }
    /* Màu ống theo vật tư: nhóm màu nét vẽ nào nằm cạnh ghim của ống / dây (HOSE, TUBING, PIPE, CABLE) thì lấy màu ghi trong mô tả vật tư (RED, BLUE, CLEAR…) */
    const PART_COL = [[/\bRED\b/, '#e5484d', 'Đỏ', 'Red'], [/\bBLUE\b/, '#3b82f6', 'Xanh dương', 'Blue'], [/\bGREEN\b/, '#38c28a', 'Xanh lá', 'Green'], [/\bYELLOW\b/, '#f2c94c', 'Vàng', 'Yellow'], [/\bORANGE\b/, '#f2994a', 'Cam', 'Orange'], [/\bCLEAR|TRANSPARENT\b/, '#bfe3f5', 'Trong', 'Clear'], [/\bWHITE\b/, '#f4f4f4', 'Trắng', 'White'], [/\bBLACK\b/, '#8a909c', 'Đen', 'Black'], [/\bGR[AE]Y\b/, '#aab2bf', 'Xám', 'Grey']];
    function mapGroupParts(data) {
      for (const g of S.groups) { g.part = null; g.partCol = null; }
      const hoses = []; data.pages.forEach((pd) => pd.balloons.forEach((b) => { if (b.row && /HOSE|TUBING|PIPE|CABLE|WIRE|TUBE/i.test(b.row.desc)) hoses.push({ page: pd.n, x: b.x, y: b.y, row: b.row }); }));
      if (!hoses.length) return;
      for (const g of S.groups) {
        const tally = new Map();
        data.pages.forEach((pd) => { const hs = hoses.filter((h) => h.page === pd.n); if (!hs.length) return;
          for (const p of pd.paths) { const gr = nearestGroup(S.groups, p.rgb); if (!gr || gr.id !== g.id) continue; for (let i = 0; i < p.pts.length; i += 6) { const q = p.pts[i]; for (const h of hs) { const d = Math.hypot(q[0] - h.x, q[1] - h.y); if (d < 45) tally.set(h.row, (tally.get(h.row) || 0) + 1 / (d + 8)); } } } });
        let best = null, bv = 0; for (const [row, v] of tally) if (v > bv) { bv = v; best = row; }
        if (best) { g.part = best; const hit = PART_COL.find((c) => c[0].test(best.desc.toUpperCase())); if (hit) { g.partCol = hit[1]; g.partColName = lg === 'en' ? hit[3] : hit[2]; } }
      }
    }
    function applyColors() { S.pages.forEach((p) => p.meshes.forEach((m) => { const g = S.groups[m.userData.gid]; if (!g) return; m.material.uniforms.uColor.value.set(S.bomCol && g.partCol ? g.partCol : g.hex); })); }
    function updateFlow() {
      applyColors(); S.pages.forEach((p) => p.meshes.forEach((m) => { const gr = S.groups[m.userData.gid]; m.visible = !!gr && gr.visible; m.material.uniforms.uOn.value = S.flow ? 1 : 0; m.material.uniforms.uDir.value = S.dir; }));
    }
    function fitView(mode) {
      if (!S.pages.length) return; const p0 = S.pages[Math.max(0, S.pageSel - 1)] || S.pages[0], W = Math.max(...S.pages.map((p) => p.Wd)), H = Math.max(...S.pages.map((p) => p.Hd)), all = S.pageSel === 0, depth = all ? (S.pages.length - 1) * S.spread : 0;
      const tgt = new T.Vector3(0, 0, -depth / 2), dist = Math.max(W / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect), H / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))) * 1.22 + depth * 0.45; const d3 = dist * (mode === '3d' ? 1.3 : 1);
      let pos;
      if (mode === 'flat') pos = new T.Vector3(0, 0, dist + (all ? 0 : 0)); else if (mode === 'side') pos = new T.Vector3(dist * 0.95, H * 0.05, -depth / 2 + dist * 0.15); else pos = new T.Vector3(-d3 * 0.42, -d3 * 0.62, d3 * 0.78 - depth * 0.1);
      void p0; setHand(mode === 'flat'); animateTo(pos, tgt);
    }
    function animateTo(pos, tgt) { S.anim = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, s: performance.now(), d: 600 }; }

    /* ═════ vòng lặp vẽ ═════ */
    function loop() {
      S.raf = requestAnimationFrame(loop); if (S.dead || !renderer) return; if (document.hidden) return;
      const now = performance.now(), tt = (now - S.t0) / 1000;
      if (S.anim) { const k = Math.min(1, (now - S.anim.s) / S.anim.d), e = k * k * (3 - 2 * k); camera.position.lerpVectors(S.anim.p0, S.anim.p1, e); controls.target.lerpVectors(S.anim.t0, S.anim.t1, e); if (k >= 1) S.anim = null; }
      controls.update();
      for (const p of S.pages) for (const m of p.meshes) m.material.uniforms.uTime.value = tt * 0.55 * S.speed;
      S.hots.forEach((m, k) => { if (!m.parent || !m.parent.parent || !m.parent.parent.visible) return; const hv = m === S.hover, on = S.sel && S.sel.row === m.userData.hot.row; m.material.opacity = hv ? 0.5 : on ? 0.35 : 0.1 + 0.09 * (0.5 + 0.5 * Math.sin(tt * 2.6 + k * 0.55)); m.userData.ed.material.opacity = hv || on ? 1 : 0.55 + 0.3 * Math.sin(tt * 2.6 + k * 0.55); });
      const selPart = S.sel && S.sel.part ? String(S.sel.part).toUpperCase() : '', phase = Math.floor(tt * 2.6) % 2, pul = 0.5 + 0.5 * Math.sin(tt * 6);
      for (const sp of S.pins) {
        const r = sp.userData.pin.row, match = (!!selPart && !!r && String(r.part).toUpperCase() === selPart) || (!!S.matSel && !!r && !!r.mats && r.mats.includes(S.matSel)), st = match ? (phase ? 'sel' : 'blink') : 'n';
        if (sp.userData.st !== st) { sp.userData.st = st; sp.material.map = pinTex(sp.userData.no, st); sp.material.needsUpdate = true; }
        sp.scale.setScalar(match ? 0.34 + 0.12 * pul : sp === S.hover ? 0.3 : 0.24);
        let h = sp.userData.halo;
        if (match && !h) { h = new T.Sprite(new T.SpriteMaterial({ map: haloTex(), transparent: true, depthTest: false })); h.renderOrder = 19; h.position.copy(sp.position); sp.parent.add(h); sp.userData.halo = h; }
        if (h) { h.visible = match && sp.visible; if (match) { h.scale.setScalar(0.55 + 0.35 * pul); h.material.opacity = 0.35 + 0.65 * (1 - pul); } }
      }
      renderer.render(scene, camera);
    }

    /* ═════ chọn / di chuột ═════ */
    function rayAt(e) { const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera); }
    function pickPin(e) { // ghim số trên hình trước, rồi ô mã part trong bảng vật tư
      rayAt(e);
      const vis = S.pins.filter((s) => s.parent && s.parent.parent && s.parent.parent.visible && s.parent.visible);
      let hits = ray.intersectObjects(vis, false); if (hits.length) return hits[0].object;
      const hv = S.hots.filter((m) => m.parent && m.parent.parent && m.parent.parent.visible); hits = ray.intersectObjects(hv, false); return hits.length ? hits[0].object : null;
    }
    function onMove(e) {
      if (S.down) return; const sp = pickPin(e);
      if (sp !== S.hover) { S.hover = sp; renderer.domElement.style.cursor = sp ? 'pointer' : ''; }
      if (sp) { const r = sp.userData.hot ? sp.userData.hot.row : sp.userData.pin.row, no = sp.userData.hot ? r.no : sp.userData.no; const R = cv.getBoundingClientRect(); tip.style.display = 'block'; tip.style.left = Math.min(R.width - 330, e.clientX - R.left + 14) + 'px'; tip.style.top = (e.clientY - R.top + 14) + 'px'; tip.innerHTML = `<b>#${esc(no)}</b> · ${esc(r ? r.part : '')}<br><span style="color:#aeb7c8">${esc(r ? r.desc : '')}</span>`; } else tip.style.display = 'none';
    }
    function clickAt(e) { const sp = pickPin(e); if (!sp) return; if (sp.userData.hot) { const h = sp.userData.hot, pin = S.pins.find((x) => x.userData.pin.row && x.userData.pin.row.part === h.row.part); selectRow(h.row, h.page, pin || null, S.tab === 'bom'); } else selectRow(sp.userData.pin.row, sp.userData.pin.page, sp, S.tab === 'bom'); }
    function selectRow(row, page, sp, stay) { // stay: bấm ghim/ô mã part trên hình khi đang xem tab BOM → giữ tab BOM, tô sáng + cuộn tới dòng đó (để rà soát từng dòng)
      if (!row) return; S.sel = { row, key: String(parseInt(row.no, 10)), part: row.part, page };
      if (stay && !row.step && S.data && S.data.bom.includes(row)) {
        const f = S.filter.toLowerCase(); if (f && !(row.no + ' ' + row.part + ' ' + row.desc).toLowerCase().includes(f)) S.filter = ''; // dòng đang bị bộ lọc ẩn → bỏ lọc để thấy
        S.tab = 'bom'; renderSide(); fetchErp([row.part], true);
        S.bomFocus = row; clearTimeout(S.bomFocusT); S.bomFocusT = setTimeout(() => { S.bomFocus = null; }, 2500);
      } else { S.tab = row.step ? 'steps' : 'part'; renderSide(); if (!row.step) fetchErp([row.part], true); }
      const target = sp || S.pins.find((x) => x.userData.pin.row === row && (!S.pageSel || x.userData.pin.page + 1 === S.pageSel)) || S.pins.find((x) => x.userData.pin.row === row) || S.pins.find((x) => x.userData.pin.row && x.userData.pin.row.part === row.part); if (row.step && !target) { const pn = row.page; if (S.pageSel && pn && S.pageSel !== pn && S.pages[pn - 1]) { S.pageSel = pn; layout(); fitView('flat'); renderTools(); } }
      if (target && S.pageSel && target.userData.pin && target.userData.pin.page + 1 !== S.pageSel) { S.pageSel = target.userData.pin.page + 1; layout(); fitView('flat'); renderTools(); }
      if (target && target.parent && target.parent.parent && target.parent.parent.visible && target.parent.visible) focusPin(target); fetchPartKnow(row);
    }
    function focusPin(sp) {
      const g = sp.parent.parent; const wp = new T.Vector3(); sp.getWorldPosition(wp); const dist = Math.max(2.2, camera.position.distanceTo(controls.target) * 0.55);
      const dir = camera.position.clone().sub(controls.target).normalize(); animateTo(wp.clone().add(dir.multiplyScalar(dist)), wp); void g;
    }

    /* ═════ ERP + Knowledge ═════ */
    const codesOf = () => [...new Set((S.data ? S.data.bom : []).map((r) => r.part).filter((c) => /^[A-Za-z0-9][A-Za-z0-9._\-/]{0,24}$/.test(c)))];
    async function fetchErp(only, prio) {
      if (!opts.api || !S.data) return; const all = only || codesOf(); const want = all.filter((c) => !(S.info.get(c.toUpperCase()) && !S.info.get(c.toUpperCase()).stale)).slice(0, 80); if (!want.length) return;
      const key = want.join(','); if (S.infoReq.has(key) && !only) return; S.infoReq.add(key);
      const my = S.data;
      for (let tries = 0; tries < 24 && !S.dead && S.data === my; tries++) {
        let r; try { r = await opts.api('/design/part-info?codes=' + encodeURIComponent(want.join(',')) + (prio ? '&prio=1' : '')); } catch (e) { break; }
        for (const [c, d] of Object.entries(r.parts || {})) S.info.set(c.toUpperCase(), d);
        renderSide(true);
        if (!(r.pending || []).length) break; await new Promise((res) => setTimeout(res, tries < 4 ? 2500 : 4000));
      }
      S.infoReq.delete(key);
    }
    async function fetchKnow() {
      if (!opts.api || !S.data) return; const q = S.data.mode === 'steps' ? [S.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' '), ...(S.data.stages || []).map((g) => g.en), ...[...new Set(S.data.steps.flatMap((x) => x.mats))].slice(0, 12)].join(' ') : [S.data.title, S.name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ')].join(' ');
      try { const r = await opts.api('/design/knowledge-related?q=' + encodeURIComponent(q)); S.know = r; } catch (e) { S.know = { items: [] }; } renderSide(true);
    }
    async function fetchPartKnow(row) {
      const k = row.part; if (!opts.api || S.partKnow.has(k)) return; S.partKnow.set(k, null);
      try { const r = await opts.api('/design/knowledge-related?q=' + encodeURIComponent(row.desc + ' ' + (row.mats || []).join(' '))); S.partKnow.set(k, r.items || []); } catch (e) { S.partKnow.set(k, []); } renderSide(true);
    }


    /* ═════ hình 3D minh hoạ của part, dựng tự động từ mô tả (không phải mô hình CAD thật) ═════ */
    const SHAPE_NAME = { vi: { hose: 'Ống mềm', valve: 'Van', elbow: 'Cút 90°', tee: 'Tê', tank: 'Bình / két', pump: 'Bơm', heater: 'Máy sưởi / nồi hơi', exchanger: 'Dàn trao đổi nhiệt + quạt', filter: 'Lọc', panel: 'Bảng điều khiển', clamp: 'Đai siết', fitting: 'Đầu nối / khớp', box: 'Chi tiết khác' }, en: { hose: 'Hose', valve: 'Valve', elbow: '90° elbow', tee: 'Tee', tank: 'Tank / vessel', pump: 'Pump', heater: 'Heater / boiler', exchanger: 'Heat exchanger + fan', filter: 'Filter', panel: 'Control panel', clamp: 'Clamp', fitting: 'Fitting', box: 'Other part' } };
    function shapeKind(u) {
      if (/^\s*(HOSE|TUBING|PIPE|CABLE|WIRE|CORD|\(?WATER (PIPE|HOSE)|PU HOSE|INSULATION|ỐNG)/.test(u)) return 'hose';
      if (/VALVE/.test(u)) return 'valve'; if (/ELBOW|\bEBW\b|\bELB\b/.test(u)) return 'elbow'; if (/\bTEE\b|T FEMALE|T MALE/.test(u)) return 'tee';
      if (/TANK|ACCUMULATOR|VESSEL|CYLINDER/.test(u)) return 'tank'; if (/PUMP/.test(u)) return 'pump'; if (/EXCHANGER|RADIATOR|BLOWER|\bFAN\b/.test(u)) return 'exchanger'; if (/HEATER|BOILER/.test(u)) return 'heater';
      if (/STRAINER|FILTER/.test(u)) return 'filter'; if (/PANEL|CONTROL|THERMO|SWITCH|REMOTE|DISPLAY/.test(u)) return 'panel'; if (/CLAMP|CLIP/.test(u)) return 'clamp';
      if (/NIPPLE|ADAPT|\bADPT\b|CONNECT|\bCONN\b|COUPLING|\bCPLG\b|TAIL|M\/HT|F\/HT|FITTING|THRU|SOCKET|BUSH|REDUC|UNION|KHỚP|ĐẦU NỐI/.test(u)) return 'fitting'; return 'box';
    }
    function buildShape(text, tint) {
      const u = String(text || '').toUpperCase(), kind = shapeKind(u), G = new T.Group();
      const metal = /BRASS|S\/S|STEEL|SS316|STAINLESS|BRONZE|CHROME/.test(u);
      const col = /BRASS|BRONZE/.test(u) ? 0xc9a227 : /S\/S|STEEL|SS316|STAINLESS|CHROME/.test(u) ? 0xd0d6de : /RED/.test(u) ? 0xd9423a : /BLUE/.test(u) ? 0x2f6fdb : /BLACK/.test(u) ? 0x2b2e34 : /WHITE|NYLON|PVC|PLASTIC/.test(u) ? 0xf0f0f0 : /CLEAR/.test(u) ? 0xbfd6e6 : /GREEN/.test(u) ? 0x38c28a : tint != null ? tint : 0x9aa4b4;
      const M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, metalness: metal ? 0.75 : 0.12, roughness: metal ? 0.32 : 0.55 }, o || {}));
      let mm = 15; const a = /(\d+)\s*-\s*(\d+)\s*\/\s*(\d+)\s*(?:"|NPS|BSP)/.exec(u), b = /(\d+)\s*\/\s*(\d+)\s*(?:"|NPS|BSP)/.exec(u), c = /(\d+(?:\.\d+)?)\s*MM/.exec(u);
      if (a) mm = (+a[1] + a[2] / a[3]) * 25.4; else if (b) mm = (b[1] / b[2]) * 25.4; else if (c) mm = +c[1];
      const r = Math.max(0.22, Math.min(0.95, mm / 40)); // bán kính tương đối (1 đơn vị ≈ 40 mm)
      const cyl = (rad, len, mat, axis) => { const m = new T.Mesh(new T.CylinderGeometry(rad, rad, len, 28), mat); if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2; return m; };
      const hex = (rad, len, axis) => { const m = new T.Mesh(new T.CylinderGeometry(rad, rad, len, 6), M(col)); if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2; return m; };
      const tube = (pts, rad, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 72, rad, 16, false), mat);
      const ridges = (x0, dir, rad) => { for (let i = 0; i < 3; i++) { const rg = new T.Mesh(new T.CylinderGeometry(rad * 1.18, rad * 0.9, 0.12, 24), M(col)); rg.rotation.z = Math.PI / 2; rg.position.x = x0 + dir * i * 0.2; G.add(rg); } };
      const tails = /HOSE TAIL|TAIL/.test(u);
      if (kind === 'hose') { const pts = []; for (let i = 0; i <= 24; i++) { const x = -1.7 + i * 3.4 / 24; pts.push([x, 0.38 * Math.sin(x * 2.1), 0.22 * Math.cos(x * 1.6)]); } const hr = Math.max(0.16, r * 0.6); G.add(tube(pts, hr, M(col, { transparent: /CLEAR/.test(u), opacity: /CLEAR/.test(u) ? 0.7 : 1, metalness: 0.05 }))); [pts[0], pts[pts.length - 1]].forEach((q, i) => { const fr = new T.Mesh(new T.CylinderGeometry(hr * 1.35, hr * 1.35, 0.22, 20), M(0xcfd5dd, { metalness: 0.7 })); fr.rotation.z = Math.PI / 2; fr.position.set(q[0] + (i ? -0.1 : 0.1), q[1], q[2]); G.add(fr); }); }
      else if (kind === 'elbow') { const pts = [[-1.7, 0, 0], [-1, 0, 0]]; for (let i = 1; i < 12; i++) { const t = (i / 12) * Math.PI / 2; pts.push([-1 + Math.sin(t), 1 - Math.cos(t), 0]); } pts.push([0, 1, 0], [0, 1.7, 0]); G.add(tube(pts, r * 0.75, M(col))); const h1 = hex(r * 1.1, 0.34, 'x'); h1.position.set(-1.25, 0, 0); G.add(h1); const h2 = hex(r * 1.1, 0.34, 'y'); h2.position.set(0, 1.25, 0); G.add(h2); G.position.set(0.6, -0.8, 0); const wrap = new T.Group(); wrap.add(G); return { group: wrap, kind }; }
      else if (kind === 'tee') { G.add(cyl(r * 0.75, 3.0, M(col), 'x')); const br = cyl(r * 0.75, 1.5, M(col)); br.position.y = 0.75; G.add(br); const h = hex(r * 1.1, 0.3, 'x'); G.add(h); [-1.3, 1.3].forEach((x) => { const e = hex(r * 1.1, 0.3, 'x'); e.position.x = x; G.add(e); }); const hb = hex(r * 1.1, 0.3); hb.position.y = 1.4; G.add(hb); G.position.y = -0.4; }
      else if (kind === 'valve') { G.add(cyl(r * 0.7, 3.0, M(col), 'x')); const body = new T.Mesh(new T.SphereGeometry(r * 1.9, 28, 20), M(col)); G.add(body); const stem = cyl(r * 0.35, 1.0, M(0x888f99)); stem.position.y = r * 2 + 0.1; G.add(stem); const hd = new T.Mesh(new T.BoxGeometry(1.8, 0.14, 0.34), M(0xd9423a, { metalness: 0.1 })); hd.position.y = r * 2 + 0.55; G.add(hd); [-1.35, 1.35].forEach((x) => { const e = hex(r * 1.1, 0.34, 'x'); e.position.x = x; G.add(e); }); }
      else if (kind === 'tank') { const body = cyl(0.95, 1.9, M(col, { metalness: 0.2 }), 'x'); G.add(body); [-0.95, 0.95].forEach((x) => { const cap = new T.Mesh(new T.SphereGeometry(0.95, 28, 16), M(col, { metalness: 0.2 })); cap.scale.x = 0.45; cap.position.x = x; G.add(cap); }); [[-0.55, 1], [0.55, 1]].forEach(([x, y]) => { const pt = cyl(0.12, 0.35, M(0xc9a227, { metalness: 0.7 })); pt.position.set(x, 1.0 * y, 0); G.add(pt); }); }
      else if (kind === 'pump') { const motor = cyl(0.62, 1.3, M(0x2f6fdb, { metalness: 0.2 }), 'x'); motor.position.x = -0.55; G.add(motor); const head = new T.Mesh(new T.BoxGeometry(0.95, 0.95, 0.95), M(0xd0d6de, { metalness: 0.5 })); head.position.x = 0.55; G.add(head); const p1 = cyl(0.14, 0.5, M(0xc9a227, { metalness: 0.7 })); p1.position.set(0.55, 0.62, 0); G.add(p1); const p2 = cyl(0.14, 0.5, M(0xc9a227, { metalness: 0.7 }), 'z'); p2.position.set(0.55, 0, 0.62); G.add(p2); }
      else if (kind === 'heater') { const body = cyl(0.8, 2.1, M(0xcfd5dd, { metalness: 0.45 }), 'x'); G.add(body); [-1.05, 1.05].forEach((x) => { const cp = cyl(0.88, 0.14, M(0x4a5566, { metalness: 0.5 }), 'x'); cp.position.x = x; G.add(cp); }); [[-0.5, 0.85], [0.5, 0.85]].forEach(([x, y]) => { const pt = cyl(0.13, 0.4, M(0xc9a227, { metalness: 0.7 })); pt.position.set(x, y + 0.1, 0); G.add(pt); }); const bx = new T.Mesh(new T.BoxGeometry(0.7, 0.5, 0.9), M(0x2b2e34)); bx.position.set(0, -0.9, 0); G.add(bx); }
      else if (kind === 'exchanger') { const core = new T.Mesh(new T.BoxGeometry(1.9, 1.5, 0.7), M(0x23272e, { metalness: 0.3 })); G.add(core); for (let i = 0; i < 9; i++) { const fin = new T.Mesh(new T.BoxGeometry(0.03, 1.46, 0.72), M(0xb9c0cc, { metalness: 0.8 })); fin.position.x = -0.8 + i * 0.2; G.add(fin); }
        const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.07, 12, 40), M(0x15181d)); ring.position.z = 0.46; G.add(ring); const hub = cyl(0.14, 0.12, M(0x15181d), 'z'); hub.position.z = 0.48; G.add(hub);
        for (let i = 0; i < 7; i++) { const bl = new T.Mesh(new T.BoxGeometry(0.28, 0.5, 0.03), M(0x15181d)); const a = i * Math.PI * 2 / 7; bl.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.48); bl.rotation.z = a + 1.1; G.add(bl); }
        [-0.55, -0.1, 0.35].forEach((x) => { const cp = cyl(0.09, 0.45, M(0xb87333, { metalness: 0.85 })); cp.position.set(x, -0.95, 0); G.add(cp); }); G.position.y = 0.1; }
      else if (kind === 'filter') { G.add(cyl(r * 0.7, 3.0, M(col), 'x')); const body = cyl(0.62, 1.3, M(col)); body.position.y = -0.2; G.add(body); const bowl = cyl(0.55, 0.8, M(0xbfd6e6, { transparent: true, opacity: 0.6, metalness: 0.05 })); bowl.position.y = -1.15; G.add(bowl); [-1.35, 1.35].forEach((x) => { const e = hex(r * 1.1, 0.34, 'x'); e.position.x = x; G.add(e); }); G.position.y = 0.5; }
      else if (kind === 'panel') { const bx = new T.Mesh(new T.BoxGeometry(2.0, 1.2, 0.3), M(0xe9edf2, { metalness: 0.1 })); G.add(bx); const scr = new T.Mesh(new T.BoxGeometry(1.0, 0.45, 0.04), M(0x141a28)); scr.position.set(-0.3, 0.2, 0.17); G.add(scr); [[0.55, 0.2], [0.55, -0.2], [-0.4, -0.3], [0, -0.3]].forEach(([x, y]) => { const kn = cyl(0.11, 0.1, M(0x2b2e34), 'z'); kn.position.set(x, y, 0.19); G.add(kn); }); }
      else if (kind === 'clamp') { const ring = new T.Mesh(new T.TorusGeometry(0.85, 0.11, 14, 48), M(0xd0d6de, { metalness: 0.8 })); G.add(ring); const bolt = new T.Mesh(new T.BoxGeometry(0.4, 0.22, 0.28), M(0xd0d6de, { metalness: 0.8 })); bolt.position.set(0, 0.9, 0); G.add(bolt); }
      else if (kind === 'fitting') { G.add(cyl(r * 0.75, 2.6, M(col), 'x')); G.add(hex(r * 1.35, 0.5, 'x')); if (tails) { ridges(0.7, 1, r * 0.78); ridges(-0.7, -1, r * 0.78); } else { const th = cyl(r * 0.8, 0.5, M(col), 'x'); th.position.x = 0.95; G.add(th); const th2 = cyl(r * 0.8, 0.5, M(col), 'x'); th2.position.x = -0.95; G.add(th2); } }
      else { G.add(new T.Mesh(new T.BoxGeometry(1.8, 1.1, 1.1), M(0xaab2bf, { metalness: 0.2 }))); const eg = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.8, 1.1, 1.1)), new T.LineBasicMaterial({ color: 0x6b7385 })); G.add(eg); }
      const wrap = new T.Group(); wrap.add(G); return { group: wrap, kind };
    }
    const PV = { renderer: null, scene: null, camera: null, group: null, key: '', box: null, raf: 0, kind: '' };
    function mountPreview(sel, info) {
      const box = body.querySelector('#p3Pv3d'); if (!box || !sel) { PV.box = null; return; }
      const text = (info && info.found ? (info.desc || '') + ' ' : '') + (sel.row.desc || ''), key = sel.part + '|' + text;
      if (!PV.renderer) {
        try { PV.renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { box.style.display = 'none'; return; }
        PV.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); PV.scene = new T.Scene(); PV.camera = new T.PerspectiveCamera(32, 1, 0.1, 50); PV.camera.position.set(0, 0.9, 5.4); PV.camera.lookAt(0, 0, 0);
        PV.scene.add(new T.AmbientLight(0xffffff, 0.75)); const dl = new T.DirectionalLight(0xffffff, 1.0); dl.position.set(3, 5, 4); PV.scene.add(dl); const dl2 = new T.DirectionalLight(0x88aaff, 0.5); dl2.position.set(-4, -2, -3); PV.scene.add(dl2);
      }
      if (PV.key !== key) { if (PV.group) PV.scene.remove(PV.group); const sh = buildShape(text, S.tints.get(String(sel.part).toUpperCase())); PV.group = sh.group; PV.kind = sh.kind; PV.group.rotation.set(0.25, -0.6, 0); PV.scene.add(PV.group); PV.key = key; }
      box.appendChild(PV.renderer.domElement); PV.box = box; const w = Math.max(80, box.clientWidth), h = Math.max(80, box.clientHeight); PV.renderer.setSize(w, h, false); PV.renderer.domElement.style.width = '100%'; PV.renderer.domElement.style.height = '100%'; PV.camera.aspect = w / h; PV.camera.updateProjectionMatrix();
      const cap = box.parentNode && box.parentNode.querySelector('.cap'); if (cap) cap.textContent = SHAPE_NAME[lg][PV.kind] || '';
      cancelAnimationFrame(PV.raf); const spin = () => { if (S.dead || !PV.box || !PV.box.isConnected) return; PV.group.rotation.y += 0.012; PV.renderer.render(PV.scene, PV.camera); PV.raf = requestAnimationFrame(spin); }; spin();
    }
    function dominantColour(img) { // màu chủ đạo của ảnh (bỏ nền trắng / xám) → tô cho hình 3D minh hoạ
      try { const c = document.createElement('canvas'); c.width = c.height = 40; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 40, 40); const d = g.getImageData(0, 0, 40, 40).data; let r = 0, gg = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (mx > 235 && mn > 215) continue; if (mx < 25) continue; if (mx - mn < 28) continue; r += R; gg += G; b += B; n++; }
        if (n < 25) return null; return (Math.round(r / n) << 16) | (Math.round(gg / n) << 8) | Math.round(b / n); } catch (e) { return null; }
    }
    async function mountPhoto(sel, info) {
      const code = String(sel.part).toUpperCase(); let box = body.querySelector('#p3PvPhoto'); if (!box) return;
      if (!info || !info.found || !info.hasPhoto || !opts.blob) return;
      let pr = S.photos.get(code);
      if (!pr) { pr = (async () => { try { const url = URL.createObjectURL(await opts.blob('/design/part-photo/' + encodeURIComponent(code))); const img = new Image(); await new Promise((res) => { img.onload = res; img.onerror = res; img.src = url; }); const tint = dominantColour(img); if (tint != null) S.tints.set(code, tint); return url; } catch (e) { return null; } })(); S.photos.set(code, pr); }
      const url = await pr; if (S.dead) return; box = body.querySelector('#p3PvPhoto'); if (!box || !S.sel || String(S.sel.part).toUpperCase() !== code) return;
      if (url) box.querySelector('.pph').innerHTML = `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="${esc(code)}"></a>`; else box.querySelector('.pph').innerHTML = `<span class="note">${esc(t.erpNone)}</span>`;
    }

    /* ═════ bảng bên phải ═════ */
    const fmt = (n) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString(lg === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 2 }) : '—');
    const dmy = (iso) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '');
    function stockState(info, row) { if (!info || !info.found) return ''; const need = parseFloat(String(row && row.qty || '').replace(',', '.')) || 1; return info.onHand <= 0 ? 'bad' : info.onHand < need ? 'warn' : 'good'; }
    function knowHtml(items) {
      if (!items || !items.length) return `<div class="note">${esc(t.knowNone)}</div>`;
      return items.map((k) => `<a class="kn" ${k.url ? `href="${esc(k.url)}" target="_blank" rel="noopener noreferrer"` : ''}><span class="pill">${esc(k.kind === 'tds' ? t.knowTds : t.knowProc)}</span> <b>${esc(lg === 'en' ? k.en || k.vi : k.vi || k.en)}</b><br><small>${esc(lg === 'en' ? k.vi : k.en)}${k.why && k.why.length ? ' · ' + esc(k.why.join(', ')) : ''}</small></a>`).join('');
    }
    function vtoolsHtml(row) {
      if (!S.sha || !opts.lib) return '';
      const k = rowKey(row);
      if (S.editKey === k) {
        const kinds = row.step ? [['draw', t.rkDraw]] : [['bom', t.rkBom], ['qty', t.rkQty], ['draw', t.rkDraw]];
        return `<div class="vform"><b>${esc(t.reportTitle)}</b>${kinds.map(([v, l], n) => `<label class="rk"><input type="radio" name="p3Rk" value="${v}"${n === 0 ? ' checked' : ''}> ${esc(l)}</label>`).join('')}<label>${esc(t.rightIs)}</label><input type="text" id="p3RpRight" maxlength="160"><label>${esc(t.whyNote)}</label><textarea id="p3RpNote" rows="3" maxlength="400"></textarea><div class="note" style="margin-top:6px">${esc(t.reportNote)}</div><div class="vb"><button class="pb on" id="p3RpSend" type="button">${esc(t.sendReport)}</button><button class="pb" id="p3EdCancel" type="button">${esc(t.cancel)}</button></div></div>`;
      }
      const st = row.verified ? `<span class="pill good">✓ ${esc(t.verified)}${row.by ? ' — ' + esc(row.by) : ''} ${esc(dmy(String(row.vat || '').slice(0, 10)))}</span>` : '';
      return `<div class="vtools">${st}<button class="pb" id="p3Edit" type="button">${esc(t.reportBtn)}</button><button class="pb${row.verified ? ' on' : ''}" id="p3Ver" type="button">✓ ${esc(row.verified ? t.unverify : t.verify)}</button><button class="pb" id="p3Link" type="button">🔗 ${esc(t.linkPart)}</button></div>`;
    }
    function bindVtools() {
      const row = S.sel && S.sel.row, byId = (id) => body.querySelector('#' + id); if (!row) return;
      const run = (fn) => async () => { try { await fn(); } catch (e) { alert((e && (e.detail || e.message)) || t.libFail); } };
      let b = byId('p3Edit'); if (b) b.onclick = () => { S.editKey = rowKey(row); renderSide(); };
      b = byId('p3EdCancel'); if (b) b.onclick = () => { S.editKey = ''; renderSide(); };
      b = byId('p3Ver'); if (b) b.onclick = run(async () => { await saveRowEdit(row, { verified: !row.verified }); renderSide(); });
      b = byId('p3Link'); if (b) b.onclick = () => copyLink(row.step ? 'S' + row.id : row.part);
      b = byId('p3RpSend'); if (b) b.onclick = run(async () => {
        const kind = (body.querySelector('input[name=p3Rk]:checked') || {}).value || 'draw', right = byId('p3RpRight').value.trim(), note = byId('p3RpNote').value.trim();
        if (note.length < 3 && !right) { alert(t.whyNote); return; }
        if (!S.hasPdf && confirm(t.saveLibAsk2)) await uploadPdf();
        await opts.lib.report(S.sha, { kind, part: row.step ? 'S' + row.id : row.part, desc: row.desc || '', qty: row.qty || '', right, note, name: S.name });
        S.editKey = ''; renderSide(); alert(t.reportSent); });
    }
    function partHtml() {
      const sel = S.sel, lookupBox = `<h3>${esc(t.lookup)}</h3><div style="display:flex;gap:6px"><input type="text" id="p3Q" placeholder="25080"><button class="pb" id="p3QGo" type="button">${esc(t.lookupGo)}</button></div>`;
      if (!sel) return `<div class="note">${esc(S.data && !S.data.bom.length ? t.noBom : t.none)}</div>${lookupBox}`;
      const row = sel.row, info = S.info.get(String(sel.part).toUpperCase());
      const same = (S.data ? S.data.bom : []).filter((r) => r.part === row.part), pgs = [...new Set(S.pages.flatMap((p, i) => p.pins.filter((x) => x.userData.pin.row && x.userData.pin.row.part === row.part).map(() => i + 1)))];
      // Hình minh hoạ: part có ảnh trong ERP → chỉ hiện ảnh thật; chưa có ảnh (hoặc không có trong ERP) → dựng 3D minh hoạ từ mô tả; đang tra ERP → chờ
      const hasPhoto = !!(info && info.found && info.hasPhoto && opts.blob), waiting = !!opts.api && !info;
      const visual = hasPhoto ? `<div class="pv"><div class="pvb" id="p3PvPhoto"><div class="pph"><span class="note">…</span></div><div class="cap">${esc(t.photo)}</div></div></div>`
        : waiting ? `<div class="pv"><div class="pvb"><div class="pph"><span class="note">${esc(t.erpLoading)}</span></div></div></div>`
        : `<div class="pv"><div class="pvb"><div class="p3d" id="p3Pv3d"></div><div class="cap"></div></div></div><div class="note" style="margin:2px 0 4px">${esc(t.previewNote)}</div>`;
      const cnt = new Map(); S.pins.forEach((x) => { if (x.userData.pin.row && x.userData.pin.row.part === row.part) cnt.set(x.userData.pin.page + 1, (cnt.get(x.userData.pin.page + 1) || 0) + 1); });
      const where = cnt.size ? [...cnt].map(([pg, n]) => `${pg} (×${n})`).join(', ') : '';
      let erp;
      if (!opts.api) erp = '';
      else if (!info) erp = `<div class="note">${esc(t.erpLoading)}</div>`;
      else if (info.found === false) erp = `<div class="note">${esc(info.error ? t.erpFail : t.erpNone)}</div>`;
      else {
        const st = stockState(info, row), lab = st === 'good' ? t.okStock : st === 'warn' ? t.lowStock : t.zeroStock;
        erp = `<div class="stats"><div class="st"><div class="l">${esc(t.onHand)}</div><div class="v">${fmt(info.onHand)}<small> ${esc(info.uom)}</small></div></div><div class="st"><div class="l">${esc(t.onOrder)}</div><div class="v">${fmt(info.onOrder)}</div></div><div class="st"><div class="l">${esc(t.net)}</div><div class="v">${fmt(info.net)}</div></div></div>
          <span class="pill ${st}">${esc(lab)}</span>${info.stale ? ` <span class="note">${esc(t.stale)}</span>` : ''}
          <dl class="kv"><dt>${esc(t.need)}</dt><dd>${fmt(info.requirements)}</dd><dt>${esc(t.alloc)}</dt><dd>${fmt(info.allocated)}</dd>${info.inInspection ? `<dt>${esc(t.inspect)}</dt><dd>${fmt(info.inInspection)}</dd>` : ''}<dt>${esc(t.bin)}</dt><dd>${esc(info.bin || '—')}</dd><dt>${esc(t.lastUsed)}</dt><dd>${esc(dmy(info.lastUsed) || '—')}</dd><dt>${esc(t.lastReceipt)}</dt><dd>${esc(dmy(info.lastReceipt) || '—')}</dd><dt>${esc(t.last12)}</dt><dd>${fmt(info.last12Months)}</dd>${info.leadTimeDays ? `<dt>${esc(t.lead)}</dt><dd>${fmt(info.leadTimeDays)} ${esc(t.days)}</dd>` : ''}</dl>
          <h3>${esc(t.issued)}: ${fmt(info.boatCount)} ${esc(t.boats)}</h3>${info.issues && info.issues.length ? `<table><tbody>${info.issues.map((b) => `<tr><td>${esc(b.boat)}</td><td class="n">×${fmt(b.qty)}</td><td class="n">${esc(dmy(b.last))}</td></tr>`).join('')}</tbody></table>` : `<div class="note">${esc(t.issuedNone)}</div>`}
          <div class="note" style="margin-top:6px">${esc(t.asOf)} ${esc(dmy((info.asOf || '').slice(0, 10)))}</div>`;
      }
      const pk = S.partKnow.get(row.part);
      return `<div class="note">#${esc(row.no)} · ${esc(t.page)} ${esc(pgs.join(', ') || (sel.page + 1))}</div><div class="pn">${esc(row.part)}</div><div style="margin:2px 0 6px">${esc(row.desc)}</div>${vtoolsHtml(row)}
        ${info && info.found ? `<div class="note">${esc(lg === 'en' ? info.desc : info.descVi || info.desc)}</div>` : ''}
        ${visual}
        <dl class="kv"><dt>${esc(t.qty)}</dt><dd>${esc(same.length > 1 ? same.map((r) => r.qty || (S.ocr ? '?' : '1')).join(' + ') : row.qty || (S.ocr ? '?' : '1'))}</dd>${where ? `<dt>${esc(t.onPages)}</dt><dd>${esc(where)}</dd>` : ''}</dl>${where ? `<div class="note" style="margin:-2px 0 6px">${esc(t.blinkNote)}</div>` : ''}
        ${opts.api ? `<h3>${esc(t.erp)}</h3>${erp}<h3>${esc(t.knowFor)}</h3>${pk === null ? `<div class="note">…</div>` : knowHtml(pk || [])}` : ''}${lookupBox}`;
    }
    function bomHtml() {
      const rows = (S.data ? S.data.bom : []), f = S.filter.toLowerCase(), lib = !!(S.sha && opts.lib);
      const list = rows.filter((r) => !f || (r.no + ' ' + r.part + ' ' + r.desc).toLowerCase().includes(f));
      if (!rows.length) return `<div class="note">${esc(t.noBom)}</div>`;
      const m = S.meta || {}, nver = rows.filter((r) => r.verified).length, sub = [m.code, m.rev, m.pages ? m.pages + ' ' + t.page : ''].filter(Boolean).join(' · ');
      const head = `<div class="bhead"><div class="bk">${esc(t.bomName)}</div><div class="bt">${esc(S.data.title || S.name)}</div>${sub ? `<div class="bs">${esc(sub)}</div>` : ''}<div class="bf">${esc(S.name)}</div>
        <div class="bchips"><span class="bchip">${rows.length} ${esc(t.bomCount)}</span><span class="bchip">${S.pins.length} ${esc(t.pinCount)}</span>${lib ? `<span class="bchip${nver === rows.length ? ' ok' : ''}">✓ ${nver}/${rows.length} ${esc(t.verCount)}</span>` : ''}</div></div>`;
      const tools = `<div class="btools">${lib ? `<button class="pb" id="p3VerAll" type="button">✓ ${esc(t.verAll)}</button>` : ''}${lib && opts.lib.compare ? `<button class="pb${S.cmp ? ' on' : ''}" id="p3Cmp" type="button">${esc(t.cmpBtn)}</button>` : ''}${opts.api && S.data.mode === 'bom' ? `<button class="pb${S.erp ? ' on' : ''}" id="p3Erp" type="button">${esc(t.erpBtn)}</button>` : ''}</div>`;
      const dot = (st) => st === 'good' ? '#38c28a' : st === 'warn' ? '#e0a43a' : st === 'bad' ? '#e2605a' : '#6b7385';
      return `${head}${tools}${erpHtml()}${cmpHtml()}<input type="search" id="p3F" placeholder="${esc(t.search)}" value="${esc(S.filter)}" style="margin-bottom:8px">
        <table class="btab"><thead><tr><th>${esc(t.no)}</th><th>${esc(t.partNo)}</th><th>${esc(t.desc)}</th><th class="n">${esc(t.qty.split(' ')[0])}</th></tr></thead><tbody>${list.map((r) => { const inf = S.info.get(String(r.part).toUpperCase()), st = stockState(inf, r), on = S.sel && S.sel.row === r;
          return `<tr class="row${on ? ' sel' : ''}" data-i="${rows.indexOf(r)}"><td class="no">${esc(r.no)}</td><td><span class="dot" style="background:${dot(st)}"></span><b>${esc(r.part)}</b>${r.verified ? ' <span class="vmark">✓</span>' : ''}</td><td>${esc(r.desc)}</td><td class="n">${esc(r.qty || (S.ocr ? '?' : '1'))}</td></tr>`; }).join('')}</tbody></table>
        <details class="dotleg"><summary>${esc(t.legendT)}</summary><div title="${esc(t.dotTitle)}"><span><i style="background:#38c28a"></i>${esc(t.dotOk)}</span> <span><i style="background:#e0a43a"></i>${esc(t.dotLow)}</span> <span><i style="background:#e2605a"></i>${esc(t.dotOut)}</span> <span><i style="background:#6b7385"></i>${esc(t.dotNone)}</span></div></details>`;
    }
    function erpCompare(c) {
      const num = (v) => { const m = /^\s*([0-9]+(?:[.,][0-9]+)?)/.exec(String(v == null ? '' : v)); return m ? parseFloat(m[1].replace(',', '.')) : null; };
      const bom = new Map(); for (const r of c.rows) { if (r.labor) continue; const k = r.part.toUpperCase(); const o = bom.get(k) || { part: r.part, desc: r.desc, qty: 0 }; o.qty += r.qty; bom.set(k, o); }
      const dw = new Map(); for (const r of S.data.bom) { const k = String(r.part).toUpperCase(); const q = num(r.qty); const o = dw.get(k) || { part: r.part, desc: r.desc, qty: 0, unk: false }; if (q == null) o.unk = !r.qty ? false : true; o.qty += q == null ? 1 : q; dw.set(k, o); }
      const ok = [], qty = [], miss = [], extra = [];
      for (const [k, d] of dw) { const b = bom.get(k); if (!b) miss.push(d); else if (Math.abs(b.qty - d.qty) > 1e-6 && !d.unk) qty.push({ ...d, bq: b.qty }); else ok.push(d); }
      for (const [k, b] of bom) if (!dw.has(k)) extra.push(b);
      return { ok, qty, miss, extra };
    }
    function erpHtml() {
      const e = S.erp; if (!e) return '';
      let h = `<div class="cmpbox"><b>${esc(t.erpTitle)}</b> <button class="pb" id="p3ErpX" type="button" style="padding:0 8px;float:right">${esc(t.cmpClose)}</button>`;
      if (!e.busy) h += `<div style="margin:6px 0"><span class="note">${esc(t.erpManual)}</span> <input class="fld" id="p3ErpAssy" value="${esc(e.assy || '')}" placeholder="1370-BOOM" style="width:130px"> <button class="pb" id="p3ErpGo" type="button">${esc(t.erpGo)}</button></div>`;
      if (e.busy) h += `<div class="note">${esc(t.erpWait)}</div>`;
      if (e.err) h += `<div class="note" style="color:#e2605a">${esc(e.err)}</div>`;
      const r = e.res;
      if (r && !r.candidates.length) h += `<div class="note">${esc(t.erpNone)}</div>`;
      if (r && r.candidates.length) {
        const c = r.candidates[e.sel || 0], cm = erpCompare(c);
        h += `<div class="note" style="margin-top:6px">${esc(t.erpPick)}</div><select id="p3ErpSel">${r.candidates.map((x, i) => `<option value="${i}"${i === (e.sel || 0) ? ' selected' : ''}>${esc(x.assy)} · ${esc(x.desc)} (${x.hits.length}/${r.total} ${esc(t.erpHits)})</option>`).join('')}</select>`;
        h += `<div class="note" style="margin:6px 0">✓ ${cm.ok.length} ${esc(t.erpOk)} · ⚠ ${cm.qty.length} ${esc(t.erpQty)} · ✗ ${cm.miss.length} ${esc(t.erpMiss)} · + ${cm.extra.length} ${esc(t.erpExtra)}</div>`;
        const sec = (title, col, rows, f) => rows.length ? `<h4 style="color:${col};margin:8px 0 3px">${esc(title)} (${rows.length})</h4><table><tbody>${rows.map(f).join('')}</tbody></table>` : '';
        h += sec(t.erpQty, '#e0a43a', cm.qty, (x) => `<tr class="cmprow" data-part="${esc(x.part)}"><td>${esc(x.part)}</td><td>${esc(x.desc)}</td><td class="n">${esc(t.erpDraw)} <b>${x.qty}</b> / ${esc(t.erpBom)} <b>${x.bq}</b></td></tr>`);
        h += sec(t.erpMiss, '#e2605a', cm.miss, (x) => `<tr class="cmprow" data-part="${esc(x.part)}"><td>${esc(x.part)}</td><td>${esc(x.desc)}</td><td class="n">${x.qty}</td></tr>`);
        h += sec(t.erpExtra, '#4c8dff', cm.extra, (x) => `<tr><td>${esc(x.part)}</td><td>${esc(x.desc)}</td><td class="n">${x.qty}</td></tr>`);
        h += `<div class="note" style="margin-top:6px">${esc(t.erpNote)}</div>`;
      }
      return h + '</div>';
    }
    async function runErp(assy) {
      const codes = codesOf(); S.erp = { busy: true, res: null, sel: 0, assy: assy || '' }; renderSide();
      const my = S.data;
      try {
        for (let i = 0; i < 45 && !S.dead && S.data === my && S.erp; i++) {
          const r = await opts.api('/design/bom-check?codes=' + encodeURIComponent(codes.join(',')) + (assy ? '&assy=' + encodeURIComponent(assy) : ''));
          if (r.done) { S.erp.res = r.result; S.erp.busy = false; if (r.result.error) S.erp.err = t.erpFail; break; }
          await new Promise((res) => setTimeout(res, i < 3 ? 2500 : 4000));
        }
        if (S.erp && S.erp.busy) { S.erp.busy = false; S.erp.err = t.erpFail; }
      } catch (e) { if (S.erp) { S.erp.busy = false; S.erp.err = (e && e.detail) || t.erpFail; } }
      renderSide();
    }
    function cmpHtml() {
      const c = S.cmp; if (!c) return '';
      const cell = (r) => `<td>${esc(r.part)}</td><td>${esc(r.desc)}</td>`;
      let h = `<div class="cmpbox"><b>${esc(t.cmpTitle)}</b> <button class="pb" id="p3CmpX" type="button" style="padding:0 8px;float:right">${esc(t.cmpClose)}</button>`;
      if (!c.list) h += `<div class="note">…</div>`;
      else if (!c.list.length) h += `<div class="note">${esc(t.cmpNone)}</div>`;
      else h += `<div style="margin:6px 0"><select id="p3CmpSel"><option value="">${esc(t.cmpPick)}</option>${c.list.map((x) => `<option value="${esc(x.sha)}"${c.sel === x.sha ? ' selected' : ''}>${esc((x.code || '') + ' ' + (x.rev || '') + ' · ' + x.name)}</option>`).join('')}</select> <button class="pb" id="p3CmpGo" type="button">${esc(t.cmpGo)}</button></div>`;
      if (c.list) h += `<div class="cmpup"><button class="pb" id="p3CmpUp" type="button"${c.busy ? ' disabled' : ''}>${esc(t.cmpUp)}</button><input type="file" id="p3CmpFile" accept="application/pdf,.pdf" hidden></div>`;
      if (c.busy) h += `<div class="note">…</div>`;
      if (c.err) h += `<div class="note" style="color:#e2605a">${esc(c.err)}</div>`;
      const r = c.res;
      if (r) {
        const nm = (x) => esc(x.rev || x.name || '') + (x.sha === S.sha ? ' ★' : '');
        h += `<div class="note">${esc(t.cmpBase)}: <b>${nm(r.a)}</b> → <b>${nm(r.b)}</b> · ${r.same} ${esc(t.cmpSame)}</div>`;
        const sec = (title, col, rows, f) => rows.length ? `<h4 style="color:${col};margin:8px 0 3px">${esc(title)} (${rows.length})</h4><table><tbody>${rows.map(f).join('')}</tbody></table>` : '';
        h += sec(t.cmpAdded, '#38c28a', r.added, (x) => `<tr class="cmprow" data-part="${esc(x.part)}">${cell(x)}<td class="n">${esc(x.qty)}</td></tr>`);
        h += sec(t.cmpRemoved, '#e2605a', r.removed, (x) => `<tr>${cell(x)}<td class="n">${esc(x.qty)}</td></tr>`);
        h += sec(t.cmpChanged, '#e0a43a', r.changed, (x) => `<tr class="cmprow" data-part="${esc(x.part)}">${cell(x)}<td class="n">${x.qtyChanged ? `<s>${esc(x.qtyOld)}</s> → <b>${esc(x.qty)}</b>` : esc(x.qty)}</td></tr>${x.descOld ? `<tr><td></td><td colspan="2" class="note">${esc(x.descOld)} →</td></tr>` : ''}`);
        if (!r.added.length && !r.removed.length && !r.changed.length) h += `<div class="note">✓ ${esc(t.cmpSame)}</div>`;
      }
      return h + '</div>';
    }
    const revNo = (m) => { const x = /(\d+)/.exec((m && m.rev) || ''); return x ? +x[1] : null; };
    async function runCompare(other) { // bản có Rev lớn hơn đứng bên phải (mới); không đọc được Rev → bản đang mở là "mới"
      const c = S.cmp; if (!c || !other) return; c.busy = true; c.err = ''; c.res = null; renderSide();
      try { const o = (c.list || []).find((x) => x.sha === other) || {}, ro = revNo(o), rc = revNo(S.meta); const newer = ro != null && rc != null && ro > rc; const r = await opts.lib.compare(newer ? S.sha : other, newer ? other : S.sha); if (!r.ok) c.err = r.error || t.cmpFail; else c.res = r; } catch (e) { c.err = t.cmpFail; }
      c.busy = false; renderSide();
    }
    async function addRevFile(f) {
      const c = S.cmp; if (!c) return;
      if (!/pdf$/i.test(f.name) && f.type !== 'application/pdf') { c.err = t.notPdf; renderSide(); return; }
      c.busy = true; c.err = ''; renderSide();
      try {
        const buf = new Uint8Array(await f.arrayBuffer()), sha = await sha256(buf); if (sha === S.sha) throw new Error(t.cmpSameFile);
        const meta = fileMeta(f.name, f.size, 0), g = await opts.lib.get(sha);
        if (!(g.exists && g.analysis && g.analysis.v === ANA_V && g.analysis.data && g.analysis.data.ocr)) {
          overlayMsg(`<b>${esc(t.cmpUpBusy)}</b>`, 0.05);
          const doc = await root.pdfjsLib.getDocument({ data: buf.slice(), useSystemFonts: true }).promise; meta.pages = doc.numPages;
          const data = await root.Pdf3DParse.analyze(root.pdfjsLib, doc, { maxPages: 24, ocr: ocrPage, onProgress: (n, N) => overlayMsg(`<b>${esc(t.cmpUpBusy)} ${n}/${N}</b>`, 0.05 + 0.6 * n / N) });
          await opts.lib.putAnalysis(sha, { v: ANA_V, meta, data: serializeData(data) }); try { doc.destroy(); } catch (e) { /* bỏ qua */ }
        }
        if (!g.hasPdf) await uploadFile(f, sha, meta);
        overlayMsg('');
        const d = await opts.lib.list(); c.list = (d.items || []).filter((i) => i.sha !== S.sha && i.ocr !== false); c.sel = sha;
        c.busy = false; await runCompare(sha); return;
      } catch (e) { overlayMsg(''); c.err = (e && (e.detail || e.message)) || t.cmpFail; }
      c.busy = false; renderSide();
    }
    function knowTab() {
      const k = S.know; return `<h3>${esc(t.knowTitle)}</h3>${!opts.api ? '' : k == null ? '<div class="note">…</div>' : knowHtml(k.items)}${k && k.portal ? `<p><a class="pb" style="display:inline-block;text-decoration:none;color:inherit" href="${esc(k.portal)}" target="_blank" rel="noopener noreferrer">${esc(t.knowOpen)} ↗</a></p>` : ''}`;
    }


    /* ═════ 3D cắt lớp các lớp vật liệu (lamination): dựng tuần tự theo văn bản các bước ═════ */
    const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, 'một': 1, hai: 2, ba: 3, 'bốn': 4, 'năm': 5, 'sáu': 6, mot: 1, bon: 4, nam: 5, sau: 6 };
    const MAT_STYLE = (m) => { m = String(m).toUpperCase();
      if (/GELCOAT/.test(m)) return { c: 0xe6e9ee, t: 0.10 }; if (/^(CSM|CHOP|CFM)/.test(m)) return { c: 0xe8dca0, t: 0.12 }; if (/^UNI/.test(m)) return { c: 0xe08a3c, t: 0.13 }; if (/^QX|^EQM/.test(m)) return { c: 0x6fa3d8, t: 0.17 };
      if (/^(EDB|EBX|CDB|CBX|DBM)/.test(m)) return { c: 0xc9a867, t: 0.15 }; if (/^(CU|EU)/.test(m)) return { c: 0xe05a5a, t: 0.12 }; if (/^TF/.test(m)) return { c: 0x6ca36a, t: 0.12 }; if (/SORIC/.test(m)) return { c: 0x9bd37b, t: 0.22 };
      if (/FOAM/.test(m)) return { c: 0xf2e07a, t: 0.55 }; if (/COREMAT/.test(m)) return { c: 0xcfa0e0, t: 0.25 }; if (/PLYWOOD/.test(m)) return { c: 0xb98a54, t: 0.5 }; if (/PEELPLY|SHADECLOTH/.test(m)) return { c: 0x5ec4c8, t: 0.05 };
      if (/ALLOY|ALU/.test(m)) return { c: 0xcfd5dd, t: 0.2 }; return { c: 0xaab2bf, t: 0.14 }; };
    function layersOf(st) { // → [{no, kind, mat, n, cover, style}]
      const txt = String(st.en || st.vi || ''), U = txt.toUpperCase().replace(/\s+/g, ''), out = [];
      let mats = (st.mats || []).filter((m) => !st.en || U.includes(m)); if (!mats.length) mats = (st.mats || []).slice(0, 1);
      const cm = /\b(one|two|three|four|five|six|seven|eight|một|hai|ba|bốn|năm|sáu|mot|bon|nam|sau|\d)\s+(?:layers?|lớp|lop)\b/i.exec(txt); let n = cm ? (NUMW[cm[1].toLowerCase()] || +cm[1] || 1) : 1; n = Math.max(1, Math.min(6, n));
      let cover = /FULL\s*COVER|PHỦ\s*TOÀN|PHU\s*TOAN/i.test(txt) ? 1 : 0.62; const wm = /(?:WIDE|RỘNG|RONG)\s*(\d+)\s*MM/i.exec(txt); if (wm && !/FULL\s*COVER/i.test(txt)) cover = Math.max(0.16, Math.min(0.85, +wm[1] / 420));
      if (/TEMPLATE|RẬP|RAP /i.test(txt) && !mats.length) return [{ id: st.id, no: st.no, kind: 'template', n: 1, cover: 0.55 }];
      if (/ALLOY|NHÔM/i.test(txt)) return [{ id: st.id, no: st.no, kind: 'alloy', n: 3, cover: 0.3 }];
      mats.filter((m) => !/^ALLOY$/.test(m)).forEach((m, i) => out.push({ id: st.id, no: st.no, kind: 'layer', mat: m, n: i ? 1 : n, cover, style: MAT_STYLE(m) }));
      return out.length ? out : [{ id: st.id, no: st.no, kind: 'other', n: 0, cover: 0 }];
    }
    const SK = { renderer: null, scene: null, camera: null, group: null, box: null, raf: 0, key: '', rotY: -0.55, drag: null, play: null, meshes: [] };
    function buildStack(sel) {
      const steps = S.data.steps.filter((x) => x.key <= parseFloat(sel.no) + 1e-9 && x.page === sel.page), items = [];
      steps.forEach((x) => layersOf(x).forEach((l) => items.push(l)));
      const layerItems = items.filter((l) => l.kind === 'layer'); let sum = 0; layerItems.forEach((l) => { sum += l.style.t * l.n; });
      const ky = Math.min(1, 2.0 / Math.max(sum, 0.01)), W = 4, D = 2.0, N = 80, G = new T.Group(), heights = new Float32Array(N + 1), meshes = [];
      const mould = new T.Mesh(new T.BoxGeometry(W * 1.06, 0.3, D * 1.04), new T.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.9 })); mould.position.y = -0.15; G.add(mould);
      const me = new T.LineSegments(new T.EdgesGeometry(mould.geometry), new T.LineBasicMaterial({ color: 0x6b7385 })); me.position.copy(mould.position); G.add(me);
      const xAt = (i) => -W / 2 + (W * i) / N;
      for (const l of items) {
        const cur = l.id === sel.id;
        if (l.kind === 'layer') {
          const center = l.cover >= 1 ? 0 : (((Math.round(parseFloat(l.no) * 7) % 5) - 2) * 0.07) * W, half = (l.cover * W) / 2, a = Math.max(0, Math.round((center - half + W / 2) / W * N)), b = Math.min(N, Math.round((center + half + W / 2) / W * N));
          for (let r = 0; r < l.n; r++) {
            const before = Float32Array.from(heights), th = l.style.t * ky; for (let i = a; i <= b; i++) heights[i] += th;
            const shp = new T.Shape(); shp.moveTo(xAt(a), before[a]); for (let i = a; i <= b; i++) shp.lineTo(xAt(i), heights[i]); for (let i = b; i >= a; i--) shp.lineTo(xAt(i), before[i]); shp.closePath();
            const geo = new T.ExtrudeGeometry(shp, { depth: D, bevelEnabled: false }); geo.translate(0, 0, -D / 2);
            const mat = new T.MeshStandardMaterial({ color: l.style.c, roughness: 0.6, metalness: 0.05, transparent: true, opacity: cur ? 1 : 0.42, emissive: cur ? l.style.c : 0x000000, emissiveIntensity: cur ? 0.22 : 0 });
            const m = new T.Mesh(geo, mat); m.userData = { cur, no: l.no }; G.add(m); meshes.push(m);
            const ed = new T.LineSegments(new T.EdgesGeometry(geo, 20), new T.LineBasicMaterial({ color: cur ? 0xffffff : 0x59627a, transparent: true, opacity: cur ? 0.9 : 0.35 })); m.add(ed);
          }
        } else if (l.kind === 'template') {
          const topY = Math.max(...heights) + 0.03, m = new T.Mesh(new T.BoxGeometry(W * 0.55, 0.03, D * 0.8), new T.MeshStandardMaterial({ color: 0x5aa0ff, transparent: true, opacity: cur ? 0.75 : 0.3 })); m.position.set(0.2, topY, 0); m.userData = { cur, no: l.no }; G.add(m); meshes.push(m);
        } else if (l.kind === 'alloy') {
          const topY = Math.max(...heights); for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.BoxGeometry(0.9, 0.14, 0.22), new T.MeshStandardMaterial({ color: 0xcfd5dd, metalness: 0.8, roughness: 0.3, transparent: true, opacity: cur ? 1 : 0.45 })); m.position.set(-0.9 + k * 0.9, topY + 0.07, -0.5 + k * 0.5); m.userData = { cur, no: l.no }; G.add(m); meshes.push(m); }
        }
      }
      SK.meshes = meshes; return { group: G, items, height: Math.max(...heights, 0.3) };
    }
    function stackLegend(items, sel) {
      const rows = []; for (const l of items.slice().reverse()) { if (l.kind !== 'layer') continue; const last = rows[rows.length - 1]; if (last && last.mat === l.mat && last.id === l.id) last.n += l.n; else rows.push({ mat: l.mat, n: l.n, no: l.no, id: l.id, c: l.style.c }); }
      return `<div class="note" style="margin:6px 0 2px">${esc(t.stackLayers)}</div>` + (rows.length ? rows.slice(0, 18).map((r) => `<div style="display:flex;align-items:center;gap:7px;font-size:12px;${r.id === sel.id ? 'font-weight:700' : 'opacity:.75'}"><i style="width:12px;height:12px;border-radius:3px;background:#${r.c.toString(16).padStart(6, '0')}"></i>${esc(r.mat)} ×${r.n}<span class="note"> · ${esc(t.stepN)} ${esc(r.no)}</span></div>`).join('') + (rows.length > 18 ? `<div class="note">… +${rows.length - 18}</div>` : '') : `<div class="note">${esc(t.stackNone)}</div>`)
        + `<div style="display:flex;align-items:center;gap:7px;font-size:12px;opacity:.6"><i style="width:12px;height:12px;border-radius:3px;background:#3a4250"></i>${esc(t.stackBase)}</div>`;
    }
    function mountStack(sel) {
      const box = body.querySelector('#p3Stack'); if (!box || !sel) { SK.box = null; return; }
      if (!SK.renderer) {
        try { SK.renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { box.style.display = 'none'; return; }
        SK.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); SK.scene = new T.Scene(); SK.camera = new T.PerspectiveCamera(32, 1, 0.1, 60);
        SK.scene.add(new T.AmbientLight(0xffffff, 0.8)); const dl = new T.DirectionalLight(0xffffff, 0.9); dl.position.set(3, 6, 5); SK.scene.add(dl); const dl2 = new T.DirectionalLight(0x99bbff, 0.35); dl2.position.set(-4, 2, -3); SK.scene.add(dl2);
        const dom = SK.renderer.domElement; dom.style.cursor = 'grab';
        dom.addEventListener('pointerdown', (e) => { SK.drag = [e.clientX, SK.rotY]; dom.setPointerCapture(e.pointerId); }); dom.addEventListener('pointermove', (e) => { if (SK.drag) SK.rotY = SK.drag[1] + (e.clientX - SK.drag[0]) * 0.01; }); dom.addEventListener('pointerup', () => { SK.drag = null; });
      }
      const key = sel.id + '|' + (S.data.steps.length);
      if (SK.key !== key || !SK.group) { if (SK.group) { SK.scene.remove(SK.group); SK.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } const b = buildStack(sel); SK.group = b.group; SK.items = b.items; SK.h = b.height; SK.scene.add(SK.group); SK.key = key; SK.play = null; }
      box.appendChild(SK.renderer.domElement); SK.box = box; const w = Math.max(100, box.clientWidth), h = Math.max(100, box.clientHeight); SK.renderer.setSize(w, h, false); SK.renderer.domElement.style.width = '100%'; SK.renderer.domElement.style.height = '100%'; SK.camera.aspect = w / h; SK.camera.updateProjectionMatrix();
      const leg = body.querySelector('#p3StackLeg'); if (leg) leg.innerHTML = stackLegend(SK.items, sel);
      const pb = body.querySelector('#p3StackPlay'); if (pb) pb.onclick = () => { SK.play = { t0: performance.now() }; SK.meshes.forEach((m) => { m.visible = false; }); };
      cancelAnimationFrame(SK.raf);
      const loopS = () => { if (S.dead || !SK.box || !SK.box.isConnected) return; const now = performance.now(), cy = SK.h * 0.45;
        if (!SK.drag) SK.rotY += (-0.55 + 0.3 * Math.sin(now / 1800) - SK.rotY) * 0.02; SK.group.rotation.y = SK.rotY;
        SK.camera.position.set(0, cy + 2.6, 6.2 + SK.h * 0.3); SK.camera.lookAt(0, cy, 0);
        if (SK.play) { const el = now - SK.play.t0, step = 260; SK.meshes.forEach((m, i) => { const st = i * step, k = Math.max(0, Math.min(1, (el - st) / 380)); m.visible = k > 0; m.position.y = m.userData.baseY !== undefined ? m.userData.baseY + (1 - k) * 1.4 : (m.userData.baseY = m.position.y) + (1 - k) * 1.4; }); if (el > SK.meshes.length * step + 420) { SK.meshes.forEach((m) => { m.position.y = m.userData.baseY || 0; m.visible = true; }); SK.play = null; } }
        SK.renderer.render(SK.scene, SK.camera); SK.raf = requestAnimationFrame(loopS); };
      loopS();
    }

    /* ═════ bản vẽ quy trình / lamination: danh sách bước, vật liệu, chi tiết một bước ═════ */
    const stepRowOf = (id) => { const x = S.data.steps.find((q) => q.id === id); return (x && x.row) || { id, no: id, part: 'STEP ' + id, desc: '', step: true, mats: [], en: '', vi: '' }; };
    const stepTxt = (r) => (lg === 'en' ? [r.en, r.vi] : [r.vi, r.en]);
    const stepPins = (row) => S.pins.filter((x) => x.userData.pin.row === row);
    function matChips(mats, cls) { return (mats || []).map((m) => `<button class="chip${S.matSel === m ? ' on' : ''}" type="button" data-mat="${esc(m)}">${esc(m)}</button>`).join(''); }
    function stepsHtml() {
      const d = S.data; if (!d || !d.steps.length) return `<div class="note">${esc(t.stepsNone)}</div>`;
      const matCount = new Map(); d.steps.forEach((x) => x.mats.forEach((m) => matCount.set(m, (matCount.get(m) || 0) + 1)));
      const legendBy = new Map((d.legend || []).map((L) => [L.name.toUpperCase().replace(/\s+/g, ''), L]));
      const chips = [...matCount].sort((a, b) => b[1] - a[1]).map(([m, n]) => { const L = legendBy.get(m); return `<button class="chip${S.matSel === m ? ' on' : ''}" type="button" data-mat="${esc(m)}" title="${esc(L && L.orient ? t.fibre + ': ' + L.orient : '')}">${esc(m)}<small>${L && L.orient ? esc(L.orient) + ' · ' : ''}${n}</small></button>`; }).join('');
      let html = `${S.ocr ? `<div class="note" style="color:#e0a43a">${esc(t.ocrNote)}</div>` : ''}<div class="note">${esc(t.stepsIntro)}</div><p style="margin:8px 0"><b>${d.steps.length}</b> ${esc(t.nSteps)}${d.stages.length ? ` · <b>${d.stages.length}</b> ${esc(t.nStages)}` : ''} · ${S.pages.length} ${esc(t.page.toLowerCase())}</p>`;
      if (chips) html += `<h3>${esc(t.materials)}</h3><div>${chips}</div><div class="note" style="margin-top:4px">${esc(t.matHint)}${S.matSel ? ` · <a href="#" id="p3MatClr">${esc(t.matClear)}</a>` : ''}</div>`;
      const sel = S.sel && S.sel.row && S.sel.row.step ? S.sel.row : null;
      if (sel) {
        const [a, b] = stepTxt(sel), pins = stepPins(sel), cnt = new Map(); pins.forEach((x) => cnt.set(x.userData.pin.page + 1, (cnt.get(x.userData.pin.page + 1) || 0) + 1));
        const st = d.stages.find((g) => g.n === sel.stage && g.page === sel.page), sk = S.partKnow.get(sel.part);
        html += `<h3>${esc(t.stepN)} ${esc(sel.no)}${d.scope === 'page' ? ' · ' + esc(t.page) + ' ' + sel.page : ''}${st ? ' · ' + esc(t.stage) + ' ' + st.n : ''}</h3><div class="pv"><div class="pvb"><div class="p3d" id="p3Stack" style="height:230px;background:radial-gradient(circle at 50% 35%,#2b3446,#12161f)"></div><div class="cap">${esc(t.stackTitle)}</div></div></div><div style="display:flex;gap:8px;align-items:center;margin:4px 0"><button class="pb" id="p3StackPlay" type="button">${esc(t.stackPlay)}</button></div><div id="p3StackLeg"></div><div class="note" style="margin:4px 0 8px">${esc(t.stackNote)}</div><div style="font-size:15px;font-weight:600;line-height:1.35">${esc(a || b)}</div>${a && b ? `<div style="margin-top:4px;color:var(--muted,#8b95a8)">${esc(b)}</div>` : ''}${vtoolsHtml(sel)}
          ${sel.mats.length ? `<div style="margin-top:8px">${matChips(sel.mats)}</div>` : ''}
          <div class="note" style="margin-top:6px">${cnt.size ? esc(t.onPages) + ': ' + [...cnt].map(([pg, n]) => `${pg} (×${n})`).join(', ') + ' — ' + esc(t.blinkNote) : esc(t.noPin)}</div>
          <h3>${esc(t.stepKnow)}</h3>${sk === undefined || sk === null ? '<div class="note">…</div>' : knowHtml(sk)}`;
      }
      html += `<h3>${esc(t.stepsTitle)}</h3>`;
      let lastStage = -1, lastPage = -1; const f = S.matSel;
      for (const x of d.steps) {
        if (f && !x.mats.includes(f)) continue;
        if (d.scope === 'page' && x.page !== lastPage) { lastPage = x.page; lastStage = -1; html += `<div class="stg" style="color:var(--text,#e8ecf4);border-top:1px solid var(--line2,#3a4256);padding-top:8px">${esc(t.page)} ${x.page}</div>`; }
        if (x.stage !== lastStage) { lastStage = x.stage; const g = d.stages.find((q) => q.n === x.stage && q.page === x.page); if (g || x.stage) html += `<div class="stg">${esc(t.stage)} ${x.stage}${g && ((lg === 'en' ? g.en : g.vi) || g.en || g.vi) ? ' — ' + esc((lg === 'en' ? g.en : g.vi) || g.en || g.vi) : ''}</div>`; }
        const [a, b] = stepTxt(x), n = stepPins(x.row).length;
        html += `<button class="stp${sel === x.row ? ' sel' : ''}" type="button" data-step="${esc(x.id)}"><span><span class="bn">${esc(x.no)}</span></span><span>${esc(a || b)}<span class="sec">${esc(b && a ? b : '')}</span>${x.mats.length ? `<div>${x.mats.map((m) => `<span class="pill" style="margin-right:4px">${esc(m)}</span>`).join('')}</div>` : ''}<span class="sec">${n ? n + ' ' + esc(t.pinCount) : ''}</span></span></button>`;
      }
      return html;
    }
    function bindCmp() {
      const eb = body.querySelector('#p3Erp'), ex = body.querySelector('#p3ErpX'), es = body.querySelector('#p3ErpSel');
      if (eb) eb.onclick = () => runErp(); const eg = body.querySelector('#p3ErpGo'); if (eg) eg.onclick = () => { const v = body.querySelector('#p3ErpAssy').value.trim(); if (v) runErp(v); }; if (ex) ex.onclick = () => { S.erp = null; renderSide(); }; if (es) es.onchange = () => { S.erp.sel = +es.value; renderSide(); };
      const open = body.querySelector('#p3Cmp'), x = body.querySelector('#p3CmpX'), go = body.querySelector('#p3CmpGo'), sel = body.querySelector('#p3CmpSel');
      if (open) open.onclick = async () => { S.cmp = { list: null, sel: '', res: null }; renderSide(); try { const d = await opts.lib.list(); const cur = S.meta || {}; S.cmp.list = (d.items || []).filter((i) => i.sha !== S.sha && i.ocr !== false).sort((a, b) => (b.code === cur.code) - (a.code === cur.code) || String(a.name).localeCompare(String(b.name))); } catch (e) { S.cmp.list = []; S.cmp.err = t.cmpFail; } renderSide(); };
      if (x) x.onclick = () => { S.cmp = null; renderSide(); };
      if (sel) sel.onchange = () => { S.cmp.sel = sel.value; };
      if (go) go.onclick = () => { if (S.cmp.sel) runCompare(S.cmp.sel); };
      const up = body.querySelector('#p3CmpUp'), uf = body.querySelector('#p3CmpFile'); if (up && uf) { up.onclick = () => uf.click(); uf.onchange = () => { if (uf.files[0]) addRevFile(uf.files[0]); }; }
      body.querySelectorAll('.cmprow').forEach((tr) => (tr.onclick = () => { const r = S.data.bom.find((q) => String(q.part).toUpperCase() === String(tr.dataset.part).toUpperCase()); if (!r) return; const pin = S.pins.find((q) => q.userData.pin.row === r); selectRow(r, pin ? pin.userData.pin.page : (r.page || 1) - 1, pin || null); }));
    }
    function renderSide(soft) {
      if (S.dead) return; const keep = body.scrollTop, active = document.activeElement && document.activeElement.id;
      wrap.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === S.tab));
      if (soft && (active === 'p3F' || active === 'p3Q')) return; // không vẽ lại khi đang gõ
      body.innerHTML = S.tab === 'part' ? partHtml() : S.tab === 'steps' ? stepsHtml() : S.tab === 'bom' ? bomHtml() : knowTab(); body.scrollTop = keep;
      if (S.tab === 'bom' && S.bomFocus && S.data) { try { const tr = body.querySelector('tr.row[data-i="' + S.data.bom.indexOf(S.bomFocus) + '"]'); if (tr) { tr.scrollIntoView({ block: 'center' }); if (!S.bomFlashed || S.bomFlashed !== S.bomFocus) { S.bomFlashed = S.bomFocus; tr.classList.add('flash'); } } } catch (e) { /* bỏ qua */ } }
      body.querySelectorAll('[data-mat]').forEach((b) => (b.onclick = () => { S.matSel = S.matSel === b.dataset.mat ? '' : b.dataset.mat; renderSide(); }));
      const mc = body.querySelector('#p3MatClr'); if (mc) mc.onclick = (e) => { e.preventDefault(); S.matSel = ''; renderSide(); };
      body.querySelectorAll('.stp').forEach((b) => (b.onclick = () => { const r = S.data.steps.find((x) => x.id === b.dataset.step); if (!r) return; const row = stepRowOf(r.id); const pin = stepPins(row)[0]; selectRow(row, pin ? pin.userData.pin.page : r.page - 1, pin || null); }));
      const f = body.querySelector('#p3F'); if (f) f.oninput = () => { S.filter = f.value; renderSide(); const nf = body.querySelector('#p3F'); if (nf) { nf.focus(); nf.setSelectionRange(nf.value.length, nf.value.length); } };
      body.querySelectorAll('tr.row').forEach((tr) => (tr.onclick = () => { const r = S.data.bom[+tr.dataset.i]; const pin = S.pins.find((x) => x.userData.pin.row === r) || S.pins.find((x) => x.userData.pin.row && x.userData.pin.row.part === r.part); selectRow(r, pin ? pin.userData.pin.page : r.page - 1, pin); }));
      if (S.tab === 'steps' && S.sel && S.sel.row && S.sel.row.step && T) mountStack(S.sel.row); else if (S.tab !== 'part') { SK.box = null; }
      if (S.tab === 'part' && S.sel && T) { const inf = S.info.get(String(S.sel.part).toUpperCase()); mountPreview(S.sel, inf); mountPhoto(S.sel, inf); } else PV.box = null;
      const q = body.querySelector('#p3Q'), go = body.querySelector('#p3QGo');
      if (q && go) { const run = () => { const c = q.value.trim(); if (!/^[A-Za-z0-9][A-Za-z0-9._\-/]{0,24}$/.test(c)) return; S.sel = { row: { no: '—', part: c, desc: '', qty: '' }, key: '', part: c, page: 0 }; S.tab = 'part'; renderSide(); fetchErp([c], true); }; go.onclick = run; q.onkeydown = (e) => { if (e.key === 'Enter') run(); }; }
      bindCmp(); bindVtools(); const vall = body.querySelector('#p3VerAll'); if (vall) vall.onclick = async () => { if (!confirm(t.verAllAsk)) return; try { const items = {}; for (const r of S.data.bom) items[rowKey(r)] = { verified: true }; const res = await opts.lib.putEdits(S.sha, { items }); S.edits = res.edits || S.edits; S.data.bom.forEach((r) => applyEditsForce(r, rowKey(r))); renderSide(); } catch (e) { alert((e && (e.detail || e.message)) || t.libFail); } };
      renderTools();
    }
    /* ═════ thanh công cụ nổi ═════ */
    function renderTools() {
      if (!S.pages.length) return; let tools = cv.querySelector('.tools'), lg2 = cv.querySelector('.legend');
      if (!tools) { tools = el('<div class="tools"></div>'); cv.appendChild(tools); }
      if (!lg2) { lg2 = el('<div class="legend"></div>'); cv.appendChild(lg2); }
      if (tools.dataset.built !== String(S.pages.length)) {
        tools.dataset.built = String(S.pages.length);
        tools.innerHTML = `<span id="p3Pages"></span><label><input type="checkbox" id="p3Flow" checked> ${esc(t.flow)}</label><label>${esc(t.speed)} <input type="range" id="p3Spd" min="0.2" max="3" step="0.1" value="1"></label><button class="pb" id="p3Rev" type="button">${esc(t.reverse)}</button><label><input type="checkbox" id="p3BomCol" checked> ${esc(t.bomCol)}</label>
          <label>${esc(t.spread)} <input type="range" id="p3Spr" min="0.4" max="4" step="0.1" value="${S.spread}"></label><label>${esc(t.lift)} <input type="range" id="p3Lift" min="0" max="0.8" step="0.02" value="${S.lift}"></label><label><input type="checkbox" id="p3Pins" checked> ${esc(t.pins)}</label>
          <button class="pb" data-v="3d" type="button">${esc(t.view3d)}</button><button class="pb" data-v="flat" type="button">${esc(t.flat)}</button><button class="pb" data-v="side" type="button">${esc(t.side)}</button>`;
        tools.querySelector('#p3Flow').onchange = (e) => { S.flow = e.target.checked; updateFlow(); };
        tools.querySelector('#p3Spd').oninput = (e) => { S.speed = +e.target.value; };
        tools.querySelector('#p3BomCol').onchange = (e) => { S.bomCol = e.target.checked; updateFlow(); renderTools(); };
        tools.querySelector('#p3Rev').onclick = () => { S.dir = -S.dir; updateFlow(); };
        tools.querySelector('#p3Spr').oninput = (e) => { S.spread = +e.target.value; layout(); };
        tools.querySelector('#p3Lift').oninput = (e) => { S.lift = +e.target.value; layout(); };
        tools.querySelector('#p3Pins').onchange = (e) => { S.pinsOn = e.target.checked; layout(); };
        tools.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => fitView(b.dataset.v)));
      }
      const pg = tools.querySelector('#p3Pages'); const N = S.pages.length;
      pg.innerHTML = [`<button class="pb${S.pageSel === 0 ? ' on' : ''}" data-p="0" type="button">${esc(t.all)}</button>`].concat(S.pages.map((p, i) => `<button class="pb${S.pageSel === i + 1 ? ' on' : ''}" data-p="${i + 1}" type="button">${i + 1}</button>`)).join(' ');
      if (N < 2) pg.style.display = 'none'; pg.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { S.pageSel = +b.dataset.p; layout(); fitView(S.pageSel ? 'flat' : '3d'); renderTools(); }));
      lg2.innerHTML = S.groups.length ? `<span>${esc(t.legend)}:</span>` + S.groups.map((g) => { const c = S.bomCol && g.partCol ? g.partCol : g.hex; return `<button type="button" data-g="${g.id}" class="${g.visible ? '' : 'off'}" title="${esc(t.legendHint)}${g.part ? ' · ' + esc(g.part.part + ' ' + g.part.desc) : ''}"><i style="background:${c}"></i>${esc(S.bomCol && g.partColName ? g.partColName : g.name)}${g.part ? ' · ' + esc(g.part.part) : ''}</button>`; }).join('') : '';
      lg2.style.display = S.groups.length ? '' : 'none'; lg2.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { const g = S.groups[+b.dataset.g]; g.visible = !g.visible; updateFlow(); renderTools(); }));
      const ov = $('p3Ov'), ocrN = S.ocr ? ' · ' + t.ocrNote : '', tot = S.pages.reduce((a, p) => a + p.nPaths, 0), ori = S.pages.reduce((a, p) => a + (p.oriented || 0), 0), arr = S.pages.reduce((a, p) => a + (p.arrows || 0), 0);
      ov.textContent = t.hint + ocrN + (tot ? ' · ' + (arr ? `${t.flowNote}: ${ori}/${tot} ${t.strokes}` : t.flowNoArrow) : '') + (S.pages.some((p) => p.capped) ? ' · ' + t.segCap : '');
    }
    renderSide();
    $('p3Share').onclick = () => copyLink('');
    if (opts.file) loadFile(opts.file);
    if (opts.openSha) openFromLibrary(opts.openSha, opts.focus);
    return api;
  }

  root.Pdf3D = { open, current: () => current, _t: { leftInkRun, findRingedDigits, tokenBitmap, matchBitmap, gridCells, stripRules } };
})(window);
