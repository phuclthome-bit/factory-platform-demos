/**
 * js/core-state-sync.js
 * Global app state (pdfFiles, employeeList, weeklyTrainingProgram...), visit/Grafana tracking, backend sync (fetch/save to company server), Toolbox Talk + weekly training read/write via PostgreSQL endpoints, factory-mode toggle, daily 05:00 auto-backup scheduler, factory touch keyboard.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ============================================================
        // BÀN PHÍM CẢM ỨNG XƯỞNG (FACTORY TOUCH KEYBOARD) - LOGIC
        // ============================================================
        let _vkTargetInput = null;   // ô input đang được focus
        let _vkCapsOn = false;       // trạng thái Caps Lock

        // Mở / Đóng bàn phím khi bấm nút "Bàn Phím Xưởng"
        function toggleFactoryKeyboardManual(e) {
            if (e) e.stopPropagation();
            const kb = document.getElementById('factoryTouchKeyboard');
            if (!kb) return;
            if (kb.classList.contains('hidden')) {
                openFactoryKeyboard();
            } else {
                closeFactoryKeyboard();
            }
        }

        function openFactoryKeyboard() {
            const kb = document.getElementById('factoryTouchKeyboard');
            if (!kb) return;
            kb.classList.remove('hidden');
            resetFactoryKeyboardPosition();
            initVkDrag();
            // Nếu có ô input đang focus thì gắn target luôn
            const active = document.activeElement;
            if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && active.id !== 'floatingFactoryVkBtn') {
                _vkTargetInput = active;
                updateVkPreview();
            }
        }

        function closeFactoryKeyboard() {
            const kb = document.getElementById('factoryTouchKeyboard');
            if (kb) kb.classList.add('hidden');
            _vkTargetInput = null;
            const prev = document.getElementById('vkPreviewText');
            if (prev) prev.textContent = '';
        }

        function resetFactoryKeyboardPosition() {
            const kb = document.getElementById('factoryTouchKeyboard');
            if (!kb) return;
            kb.style.bottom = '8px';
            kb.style.left = '50%';
            kb.style.top = '';
            kb.style.right = '';
            kb.style.transform = 'translateX(-50%)';
        }

        function toggleVkCaps() {
            _vkCapsOn = !_vkCapsOn;
            const btn = document.getElementById('vkCapsBtn');
            if (_vkCapsOn) {
                if (btn) btn.innerHTML = '<span class="text-base">⬆️</span> <span>Chữ HOA (A)</span>';
                document.querySelectorAll('.vk-letter').forEach(b => b.textContent = b.textContent.toUpperCase());
            } else {
                if (btn) btn.innerHTML = '<span class="text-base">⬇️</span> <span>Chữ thường (a)</span>';
                document.querySelectorAll('.vk-letter').forEach(b => b.textContent = b.textContent.toLowerCase());
            }
        }

        function vkPressKey(key) {
            // Tìm ô input đang focus (cập nhật mỗi lần bấm nếu chưa có)
            if (!_vkTargetInput || !document.body.contains(_vkTargetInput)) {
                const active = document.activeElement;
                if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
                    _vkTargetInput = active;
                } else {
                    // Thử lấy ô search mặc định của cột 1
                    _vkTargetInput = document.getElementById('searchInput') || null;
                }
            }

            if (!_vkTargetInput) return;

            const el = _vkTargetInput;
            const start = el.selectionStart ?? el.value.length;
            const end = el.selectionEnd ?? el.value.length;
            let val = el.value;

            if (key === 'BACKSPACE') {
                if (start !== end) {
                    val = val.slice(0, start) + val.slice(end);
                    el.value = val;
                    el.setSelectionRange(start, start);
                } else if (start > 0) {
                    val = val.slice(0, start - 1) + val.slice(start);
                    el.value = val;
                    el.setSelectionRange(start - 1, start - 1);
                }
            } else if (key === 'CLEAR') {
                el.value = '';
            } else {
                const ch = (_vkCapsOn && key.length === 1) ? key.toUpperCase() : key.toLowerCase();
                val = val.slice(0, start) + ch + val.slice(end);
                el.value = val;
                el.setSelectionRange(start + ch.length, start + ch.length);
            }

            // Kích hoạt sự kiện input, change, và keyup để search/filter phản ứng ngay
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: key }));
            updateVkPreview();
            el.focus();
        }

        function updateVkPreview() {
            const prev = document.getElementById('vkPreviewText');
            if (prev && _vkTargetInput) {
                prev.textContent = _vkTargetInput.value || '';
            }
        }

        // Máy cảm ứng kiosk (không có chuột/trackpad thật) báo "pointer: coarse"; máy tính thường (có
        // bàn phím + chuột/trackpad) báo "pointer: fine" dù đang bật Chế độ Xưởng hay không — Chế độ
        // Xưởng mặc định BẬT cho MỌI người dùng (xem isFactoryMode ở trên), không riêng gì máy kiosk
        // dưới xưởng, nên trước đây bàn phím ảo tự bật cho cả người dùng máy tính bàn phím thật, che
        // mất nội dung và phải tự tắt đi mỗi lần gõ. Dùng "pointer: coarse" để chỉ tự bật cho đúng máy
        // cảm ứng — nút "Bàn Phím Xưởng" nổi vẫn còn đó để bật tay nếu máy nào đó không nhận đúng.
        function _isTouchKioskDevice() {
            return window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        }

        // Gắn sự kiện focus cho mọi input trên trang → tự động nhận target & tự động bật ở máy cảm ứng
        document.addEventListener('focusin', function (e) {
            const t = e.target;
            // Bỏ qua nếu không phải input/textarea, hoặc là thành phần của chính bàn phím
            if (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA') return;
            if (t.id === 'floatingFactoryVkBtn' || t.closest('#factoryTouchKeyboard') || t.type === 'file') return;

            _vkTargetInput = t;

            // Chỉ TỰ ĐỘNG BẬT bàn phím ảo trên máy cảm ứng kiosk (không có bàn phím thật) — máy tính
            // bàn phím/chuột thường không tự bật nữa, dù đang ở Chế độ Xưởng hay không.
            if (document.body.classList.contains('factory-mode') && _isTouchKioskDevice()) {
                const kb = document.getElementById('factoryTouchKeyboard');
                if (kb && kb.classList.contains('hidden')) {
                    openFactoryKeyboard();
                }
            }

            updateVkPreview();
        });
        function initVkDrag() {
            const kb = document.getElementById('factoryTouchKeyboard');
            const header = document.getElementById('vk-drag-header');
            if (!kb || !header) return;
            // Tránh gắn nhiều listener
            if (header._vkDragInited) return;
            header._vkDragInited = true;

            let isDragging = false, startX, startY, origLeft, origTop;

            function onStart(cx, cy) {
                isDragging = true;
                startX = cx; startY = cy;
                const rect = kb.getBoundingClientRect();
                origLeft = rect.left; origTop = rect.top;
                kb.style.transform = 'none';
                kb.style.left = origLeft + 'px';
                kb.style.top = origTop + 'px';
                kb.style.bottom = '';
                kb.style.right = '';
            }
            function onMove(cx, cy) {
                if (!isDragging) return;
                const dx = cx - startX, dy = cy - startY;
                kb.style.left = (origLeft + dx) + 'px';
                kb.style.top = (origTop + dy) + 'px';
            }
            function onEnd() { isDragging = false; }

            header.addEventListener('mousedown', e => { if (e.button === 0) { e.preventDefault(); onStart(e.clientX, e.clientY); } });
            document.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
            document.addEventListener('mouseup', onEnd);
            header.addEventListener('touchstart', e => { const t = e.touches[0]; onStart(t.clientX, t.clientY); }, { passive: true });
            document.addEventListener('touchmove', e => { const t = e.touches[0]; onMove(t.clientX, t.clientY); }, { passive: true });
            document.addEventListener('touchend', onEnd);
        }
        // Khởi tạo drag ngay khi trang load (phòng trường hợp keyboard đã visible)
        document.addEventListener('DOMContentLoaded', () => { initVkDrag(); });

        // Nhân viên chức vụ "Quản Đốc" (Foreman) quản lý TẤT CẢ bộ phận/dây chuyền chứ không thuộc
        // riêng 1 bộ phận nào — field emp.department bỏ trống là ĐÚNG với chức vụ này, không phải thiếu
        // dữ liệu. Trước đây mọi nơi hiển thị Bộ phận đều dùng chung fallback "Chưa cập nhật"/"N/A" cho
        // cả 2 trường hợp (thật sự thiếu dữ liệu VS Quản Đốc quản lý hết), khiến người xem hồ sơ/bảng xếp
        // hạng của Quản Đốc tưởng nhầm là dữ liệu bị sót. Dùng hàm dùng chung này ở mọi nơi hiển thị Bộ
        // phận để phân biệt đúng 2 trường hợp. compact=true trả về nhãn ngắn (thẻ BXH, danh sách hẹp chỗ),
        // compact=false trả về câu đầy đủ (hồ sơ chi tiết).
        function getEmployeeDeptDisplay(emp, compact) {
            if (emp && emp.department && String(emp.department).trim() !== '') return emp.department;
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            if (emp && emp.position === 'Quản Đốc') {
                // Ở chỗ hẹp (BXH, danh sách...) ghi rõ "Line XXXX - Quản Đốc" thay vì chỉ nói chung chung
                // "Tất cả BP" — chỗ này thường không có ô Line/Quản lý riêng hiển thị kế bên như ở Hồ Sơ
                // Chi Tiết, nên gộp thẳng tên Line (bỏ phần "- tên quản lý" cho gọn) vào đây sẽ hữu ích
                // hơn hẳn cho người xem biết ngay Quản Đốc này phụ trách Line nào.
                if (compact && emp.line && String(emp.line).trim() !== '') {
                    const lineShort = String(emp.line).split(' - ')[0].trim();
                    return `${lineShort} - ${isVi ? 'Quản Đốc' : 'Foreman'}`;
                }
                return compact ? (isVi ? 'Tất cả BP' : 'All Depts') : (isVi ? 'Tất cả bộ phận' : 'All Departments');
            }
            return compact ? 'N/A' : (isVi ? 'Chưa cập nhật' : 'Not updated');
        }

        // =========================================================
        // HỆ THỐNG TRACKING DỮ LIỆU ĐỂ HIỂN THỊ LÊN GRAFANA (CHUẨN LOKI)
        // =========================================================
        // THAY ĐƯỜNG LINK DƯỚI ĐÂY BẰNG ĐƯỜNG LINK BẠN TÌM ĐƯỢC Ở BƯỚC 1
        // Đường dẫn TƯƠNG ĐỐI (không cứng http://IP) — tự khớp đúng giao thức (http/https) và host
        // trang đang chạy, đi qua nginx (location /tracking) thay vì gọi thẳng IP:8000. Trước đây cứng
        // http:// khiến tracking bị trình duyệt âm thầm chặn nếu trang mở qua https (2026-09-25, xem
        // thêm phần bật HTTPS cho Acme Knowledge cùng đợt sửa).
        const GRAFANA_API_URL = "/tracking";
        // URL Google Apps Script dùng chung (proxy gửi Telegram / lưu dữ liệu)
        const GAS_WEB_APP_URL = "acme-api/api/gas-disabled";

        // 1. Tạo hoặc lấy ID thiết bị (Để đếm Unique Devices giống trang cũ)
        let swDeviceId = localStorage.getItem('sw_device_id');
        if (!swDeviceId) {
            swDeviceId = 'dev-' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('sw_device_id', swDeviceId);
        }

        // 2. Lấy thông tin trình duyệt và thiết bị (Để vẽ biểu đồ Device / Browser)
        const ua = navigator.userAgent;
        let swBrowser = "Unknown";
        if (ua.includes("Firefox")) swBrowser = "Firefox";
        else if (ua.includes("Edg")) swBrowser = "Edge";
        else if (ua.includes("Chrome")) swBrowser = "Chrome";
        else if (ua.includes("Safari")) swBrowser = "Safari";

        let swDeviceType = "Desktop";
        if (/Mobi|Android/i.test(ua)) swDeviceType = "Mobile";
        if (/Tablet|iPad/i.test(ua)) swDeviceType = "Tablet";

        // 3. Hàm gửi dữ liệu Tracking
        function trackAcmeAction(actionName, details = "") {
            try {
                // Tên hiển thị trên biểu đồ Grafana
                const label = details ? `${actionName}: ${details}` : actionName;

                // CẤU TRÚC JSON KHỚP 100% VỚI DASHBOARD CŨ ĐỂ TỰ ĐỘNG LÊN BIỂU ĐỒ
                const payload = {
                    message: "sop_card_click",  // Bắt buộc để query Grafana nhận diện
                    card_id: actionName,        // ID thao tác
                    card_label: label,          // Tên hiển thị trên biểu đồ Pie/Bar
                    device_id: swDeviceId,      // Đếm số người dùng độc lập
                    device_type: swDeviceType,  // Phân loại thiết bị
                    browser: swBrowser,         // Trình duyệt
                    appName: "AcmePortal",   // Chìa khóa lọc dữ liệu mới
                    userLang: typeof currentLang !== 'undefined' ? currentLang : 'vi'
                };

                fetch(GRAFANA_API_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                        // Thường API ghi log nội bộ không cần Auth, nếu cần bạn tự bổ sung 'Authorization' vào đây
                    },
                    body: JSON.stringify(payload)
                }).catch(e => console.log("Tracking log hide error"));
            } catch (err) { }
        }

        // Tạo URL cho mã QR: trỏ về chính trang portal kèm tham số tracking.
        // Khi điện thoại quét -> trang ghi nhận 1 lượt QR_SCAN rồi tự chuyển sang nội dung thật (qurl).
        function buildQrTrackUrl(contentUrl, actionType, name) {
            try {
                // --- THÊM MỚI: TẮT TRACKING MÃ QR CHO CỘT 4 (INFOGRAPHIC & VIDEO) ---
                // Nếu là Hình ảnh, Video đào tạo, hoặc Video báo cáo -> Trả về link gốc luôn.
                // Điện thoại quét sẽ vào thẳng server Global (Youtube/Postimg) siêu tốc, không bị lag.
                if (actionType === 'VIEW_INFOGRAPHIC' || actionType === 'VIEW_VIDEO' || actionType === 'VIEW_REPORT_VIDEO') {
                    return contentUrl || '';
                }
                // -------------------------------------------------------------------

                // LUÔN cố định http://...:8088 — mã QR dành cho người khác quét (đa số điện thoại cá
                // nhân, chưa cài chứng chỉ công ty), không theo giao thức trang admin đang xem lúc in
                // mã (cùng lý do đã sửa ở employee-profile.js, 2026-09-25).
                let base = "http://hub.example.com:8088/Acme_Knowledge/";
                return base + '?qr=1'
                    + '&qid=' + encodeURIComponent(actionType || 'VIEW_DOC')
                    + '&qn=' + encodeURIComponent(name || '')
                    + '&qurl=' + encodeURIComponent(contentUrl || '');
            } catch (e) {
                return contentUrl || ''; // Lỗi gì thì QR vẫn trỏ thẳng nội dung để không hỏng trải nghiệm
            }
        }

        // DỮ LIỆU CŨ ĐÃ ĐƯỢC KHÔI PHỤC HOÀN TOÀN (Full Mock Data)
        const wiMapData = {
            "AM1160XL": { vi: "assets/sample-wi.pdf", en: "assets/sample-wi.pdf" },
            "AM1270": { vi: "assets/sample-wi.pdf", en: "assets/sample-wi.pdf" },
            "AM1370": { vi: "assets/sample-wi.pdf", en: "assets/sample-wi.pdf" },
            "AM1600": { vi: "assets/sample-wi.pdf", en: "assets/sample-wi.pdf" },
            "MAST": { vi: "assets/sample-wi.pdf", en: "assets/sample-wi.pdf" },
            "REPAIR WI LIST": { vi: "assets/sample-wi.pdf" }
        };

        // TRẠNG THÁI "ĐANG CHỜ" CỦA KỸ NĂNG CHỈ MỚI CÓ LT HOẶC CHỈ MỚI CÓ TH (chưa đủ cả 2 để tính điểm)
        // { [empId]: { [skillCanonicalKey]: { label, labelVi, labelEn, code,
        //     theory: { done:bool, val, date } | null, practice: { done:bool, val, date } | null,
        //     theoryReasonVi, theoryReasonEn, practiceReasonVi, practiceReasonEn } } }
        // KHÔNG lưu trong employee.customSkills[] vì đã kiểm chứng backend chỉ giữ đúng {label,val,date}
        // trên mỗi customSkills entry (kể cả field lồng trong val cũng bị xoá) — lưu theo cơ chế "_META_"
        // giống wiMapData ở trên.
        let skillPendingAttendance = {};

        // BẬC LƯƠNG (PAY GRADE) CỦA TỪNG NHÂN VIÊN: { [empId]: 'GI'|'SI'|...|'F' }
        // KHÔNG lưu trực tiếp field employee.payGrade vì đã kiểm chứng backend chỉ giữ đúng bộ field cũ
        // đã biết trên mỗi employee entry (field mới lạ như payGrade bị lặng lẽ xoá mất sau khi lưu, dù
        // POST trả về 200 OK) — lưu theo cơ chế "_META_" giống wiMapData/skillPendingAttendance ở trên.
        let employeePayGrades = {};
        // Khởi tạo mảng rỗng, dữ liệu sẽ được nạp từ máy chủ
        // BẠN HÃY COPY TOÀN BỘ ĐOẠN MÃ NÀY VÀ DÁN ĐÈ LÊN MÃ CŨ (Thay thế các mảng dữ liệu)

        let pdfFiles = [];
        let allResources = [];
        let tdsMsdsFiles = [];
        let quizList = [];
        let reportList = [];
        let employeeList = [];
        // Nhân viên còn làm việc (loại người đã đánh dấu nghỉ việc) — dùng cho xếp hạng, heatmap, thống kê quân số,
        // chọn người nhận bằng khen... Tra cứu theo mã NV / lịch sử cũ vẫn dùng employeeList đầy đủ.
        function getActiveEmployees() { return (Array.isArray(employeeList) ? employeeList : []).filter(e => e && !e.resigned); }
        let adminActionLogs = [];
        let adminAccounts = [];

        // THÊM BIẾN NÀY ĐỂ LƯU NGÀY GỬI CẢNH BÁO CUỐI CÙNG (CHỐNG SPAM TOÀN CẦU)
        let globalLastAlertDate = "";
        let toolboxTalkBulletin = null;
        let weeklyTrainingProgram = { codes: [] };

        // =========================================================================
        // KẾT NỐI VỚI SERVER CÔNG TY (DATABASE CHÍNH: 10.0.0.10)
        // =========================================================================

        // CÁC ĐƯỜNG LINK API DO IT CUNG CẤP & HÀM LẤY ĐƯỜNG DẪN DỰ PHÒNG THÔNG MINH
        const COMPANY_API_GET = "http://10.0.0.10:8000/api/get-acme-data"; // Lấy Data Live
        const COMPANY_API_POST = "http://10.0.0.10:8000/api/save-acme-data"; // Lưu Data Live
        // (Đã bỏ SHEETDB_API — toàn bộ đồng bộ/backup giờ đi qua backend MSSQL)

        // Escape ký tự đặc biệt HTML trước khi chèn dữ liệu (nhất là dữ liệu người dùng nhập tự
        // do — tên, lý do, yêu cầu đăng ký...) vào innerHTML — chặn XSS lưu trữ. Rà bảo mật
        // 2026-09-23 phát hiện nhiều chỗ chèn thẳng log.item/log.details/tên đăng ký vào
        // innerHTML không escape, khai thác được qua form đăng ký công khai (qr-print-
        // registration.js) rồi kích hoạt trong phiên của BẤT KỲ admin nào mở "Nhật Ký Hệ Thống".
        // Dùng textContent của 1 node tạm để trình duyệt tự escape đúng chuẩn (an toàn hơn tự
        // viết regex thay thế tay, dễ sót ký tự).
        function escapeHtml(str) {
            if (str === null || str === undefined) return '';
            const div = document.createElement('div');
            div.textContent = String(str);
            return div.innerHTML;
        }

        // =========================================================================
        // "CODEC" LÝ DO VẮNG MẶT — VÁ TẠM LỖI BACKEND (server IT 10.0.0.10)
        // =========================================================================
        // Đã xác minh trực tiếp bằng cách gọi thẳng /api/save-acme-data: backend áp 1 schema
        // cứng cho mỗi dòng employee.history{date, courseVi, courseEn, result} — BẤT KỲ field nào
        // khác (kể cả reasonVi/reasonEn) đều bị server ÂM THẦM XÓA khi lưu, dù API vẫn trả về "ok".
        // Đây là lỗi phía server IT, ngoài phạm vi sửa được của repo này.
        //
        // Vá tạm: nhúng lý do vào NGAY TRONG courseVi/courseEn (2 field server đã chấp nhận) bằng
        // 1 dấu phân cách riêng, CHỈ ngay trước khi gửi lên server (encode) và tách lại NGAY sau khi
        // nhận dữ liệu về từ server (decode) — để phần còn lại của app (hiển thị, đối chiếu thay đổi,
        // dựng lại form sửa...) vẫn thao tác trên model dữ liệu y hệt như cũ (courseVi sạch + field
        // reasonVi/reasonEn riêng), hoàn toàn không cần sửa ở nơi khác.
        const ABSENCE_REASON_DELIM = '§LYDO§';

        function _encodeAbsenceReasonsForWire(empList) {
            if (!Array.isArray(empList)) return empList;
            return empList.map(emp => {
                if (!emp || !Array.isArray(emp.history)) return emp;
                const newHistory = emp.history.map(h => {
                    if (!h || h.result !== 'ABSENT') return h;
                    const reasonVi = h.reasonVi || h.reason || '';
                    const reasonEn = h.reasonEn || h.reason || '';
                    const clone = Object.assign({}, h);
                    delete clone.reasonVi; delete clone.reasonEn; delete clone.reason;
                    if (reasonVi) clone.courseVi = (h.courseVi || '') + ABSENCE_REASON_DELIM + reasonVi;
                    if (reasonEn) clone.courseEn = (h.courseEn || '') + ABSENCE_REASON_DELIM + reasonEn;
                    return clone;
                });
                return Object.assign({}, emp, { history: newHistory });
            });
        }

        function _decodeAbsenceReasonsFromWire(empList) {
            if (!Array.isArray(empList)) return empList;
            empList.forEach(emp => {
                if (!emp || !Array.isArray(emp.history)) return;
                emp.history.forEach(h => {
                    if (!h || h.result !== 'ABSENT') return;
                    ['courseVi', 'courseEn'].forEach(field => {
                        const reasonField = field === 'courseVi' ? 'reasonVi' : 'reasonEn';
                        if (typeof h[field] !== 'string') return;
                        const idx = h[field].indexOf(ABSENCE_REASON_DELIM);
                        if (idx === -1) return;
                        const reason = h[field].slice(idx + ABSENCE_REASON_DELIM.length);
                        h[field] = h[field].slice(0, idx);
                        if (reason) h[reasonField] = reason;
                    });
                });
            });
            return empList;
        }

        function getBackendApiUrls(endpoint) {
            return ['acme-api/api/' + endpoint];
        }

        // 1. Hàm ĐỌC dữ liệu từ Server Công ty
        async function fetchDatabaseFromCloud() { // (Giữ nguyên tên hàm để không cần sửa chỗ khác)
            try {
                const urls = getBackendApiUrls('get-acme-data');
                let response = null;
                for (const url of urls) {
                    try {
                        // Có token đăng nhập → server trả dữ liệu đầy đủ; không có → bản ẩn danh (bỏ ngày sinh, bậc lương, nhật ký…) — xem backend get_acme_data.
                        const _tk = sessionStorage.getItem('sw_acme_token');
                        const res = await fetch(`${url}?t=${Date.now()}`, _tk ? { headers: { 'Authorization': `Bearer ${_tk}` } } : undefined);
                        if (res.ok) { response = res; break; }
                    } catch (e) {
                        console.warn(`[Sync-GET] Thử ${url} không phản hồi, đang thử đường dẫn tiếp theo...`);
                    }
                }

                if (!response || !response.ok) {
                    console.warn("Lần đầu chạy hệ thống hoặc Server trống, sẽ dùng dữ liệu mặc định.");
                    return;
                }

                const data = await response.json();

                // Nếu IT trả về dữ liệu chuẩn
                if (data) {
                    // Ghi nhớ version dữ liệu tại thời điểm tải trang — gửi kèm lúc lưu để
                    // server phát hiện xung đột (nếu nơi khác đã lưu đè sau khi tab này tải).
                    window._acmeDataVersion = parseInt(data.dataVersion, 10) || 0;
                    // Dữ liệu ẩn danh KHÔNG được lưu ngược lên server (sẽ xoá mất ngày sinh/bậc lương/nhật ký). Sau khi đăng nhập sẽ nạp lại đầy đủ.
                    window._acmeRedacted = !!data._redacted;

                    const safeParse = (jsonStr, fallbackData) => {
                        if (typeof jsonStr === 'object') return jsonStr; // Nếu đã là Object
                        try {
                            const parsed = jsonStr ? JSON.parse(jsonStr) : null;
                            return (parsed && Object.keys(parsed).length > 0) ? parsed : fallbackData;
                        }
                        catch (e) { return fallbackData; }
                    };

                    // Đổ dữ liệu vào các biến
                    pdfFiles = safeParse(data.pdfFiles, pdfFiles);
                    // Build global code map for bilingual lookup (accessible from any script block)
                    window._pdfCodeMap = {};
                    if (Array.isArray(pdfFiles)) {
                        pdfFiles.forEach(p => {
                            if (!p) return;
                            // Extract code from vi or en field (e.g. "GWI-000 ..." or "GWI-000-...")
                            const codeMatch = (p.vi || p.en || '').match(/^([A-Za-z0-9\-]+)/);
                            if (codeMatch) {
                                const code = codeMatch[1].toUpperCase();
                                window._pdfCodeMap[code] = { vi: p.vi || '', en: p.en || '' };
                            }
                        });
                    }
                    allResources = safeParse(data.allResources, allResources);
                    tdsMsdsFiles = safeParse(data.tdsMsdsFiles, tdsMsdsFiles);
                    quizList = safeParse(data.quizList, quizList);
                    reportList = safeParse(data.reportList, reportList);
                    employeeList = safeParse(data.employeeList, employeeList);
                    _decodeAbsenceReasonsFromWire(employeeList);
                    adminActionLogs = safeParse(data.adminActionLogs, adminActionLogs);
                    adminAccounts = safeParse(data.adminAccounts, adminAccounts);
                    if (Array.isArray(adminAccounts)) adminAccounts = adminAccounts.filter(acc => acc && typeof acc === 'object' && (acc.id || acc.name));

                    if (data.weeklyTrainingProgram !== undefined && data.weeklyTrainingProgram !== null) {
                        weeklyTrainingProgram = safeParse(data.weeklyTrainingProgram, weeklyTrainingProgram);
                    } else if (Array.isArray(adminActionLogs)) {
                        const foundWtpMeta = adminActionLogs.find(l => l && (l.id === '_WTP_META_' || l.item === '_WEEKLY_TRAINING_'));
                        if (foundWtpMeta && foundWtpMeta.details) {
                            let rawWtp = foundWtpMeta.details;
                            if (typeof rawWtp === 'object' && !Array.isArray(rawWtp)) rawWtp = rawWtp.vi || rawWtp.en || rawWtp;
                            if (typeof rawWtp === 'string' && rawWtp.startsWith('{')) {
                                try {
                                    const pWtp = JSON.parse(rawWtp);
                                    if (pWtp && Array.isArray(pWtp.codes)) weeklyTrainingProgram = pWtp;
                                } catch (e) { }
                            } else if (rawWtp && Array.isArray(rawWtp.codes)) {
                                weeklyTrainingProgram = rawWtp;
                            }
                        }
                    }

                    // Khôi phục link WI MAP đã lưu (nếu admin từng dùng nút "Sửa Link") — cùng cơ chế
                    // "_META_" như weeklyTrainingProgram ở trên. Nếu chưa từng lưu, giữ nguyên wiMapData
                    // mặc định (hardcode) đã khai báo ở đầu file.
                    if (Array.isArray(adminActionLogs)) {
                        const foundWiMapMeta = adminActionLogs.find(l => l && (l.id === '_WIMAP_META_' || l.item === '_WI_MAP_DATA_'));
                        if (foundWiMapMeta && foundWiMapMeta.details) {
                            let rawWiMap = foundWiMapMeta.details;
                            if (typeof rawWiMap === 'object' && !Array.isArray(rawWiMap)) rawWiMap = rawWiMap.vi || rawWiMap.en || rawWiMap;
                            if (typeof rawWiMap === 'string' && rawWiMap.startsWith('{')) {
                                try {
                                    const pWiMap = JSON.parse(rawWiMap);
                                    if (pWiMap && typeof pWiMap === 'object') {
                                        Object.keys(wiMapData).forEach(k => delete wiMapData[k]);
                                        Object.keys(pWiMap).forEach(model => { wiMapData[model] = pWiMap[model]; });
                                    }
                                } catch (e) { }
                            }
                        }
                    }

                    // Kỹ năng "đang chờ" — từ 2026-09-23 backend trả thẳng ở key skillPendingAttendance
                    // (bảng thật employee_skill_pending, không còn "_META_" giấu trong adminActionLogs).
                    if (data.skillPendingAttendance && typeof data.skillPendingAttendance === 'object') {
                        skillPendingAttendance = data.skillPendingAttendance;
                    } else if (Array.isArray(adminActionLogs)) {
                        // Dự phòng 1 chu kỳ deploy: tab nào đó còn giữ JS cũ lưu qua "_META_" trước khi
                        // migrate_paygrade_pending.py chạy — không nên còn xảy ra sau khi mọi tab đã F5.
                        const foundPendingMeta = adminActionLogs.find(l => l && (l.id === '_SKILLPENDING_META_' || l.item === '_SKILL_PENDING_DATA_'));
                        if (foundPendingMeta && foundPendingMeta.details) {
                            let rawPending = foundPendingMeta.details;
                            if (typeof rawPending === 'object' && !Array.isArray(rawPending)) rawPending = rawPending.vi || rawPending.en || rawPending;
                            if (typeof rawPending === 'string' && rawPending.startsWith('{')) {
                                try {
                                    const pPending = JSON.parse(rawPending);
                                    if (pPending && typeof pPending === 'object') skillPendingAttendance = pPending;
                                } catch (e) { }
                            }
                        }
                    }

                    // Bậc Lương — từ 2026-09-23 nằm thẳng trên mỗi nhân viên (employee.payGrade, cột
                    // thật employees.pay_grade) — dựng lại đúng shape cũ {empId: code} để mọi nơi đang
                    // đọc biến toàn cục employeePayGrades (employee-profile.js, skills-quickentry-admin.js)
                    // không cần sửa gì.
                    employeePayGrades = {};
                    if (Array.isArray(employeeList)) {
                        employeeList.forEach(e => { if (e && e.empId && e.payGrade) employeePayGrades[e.empId] = e.payGrade; });
                    }
                    if (Object.keys(employeePayGrades).length === 0 && Array.isArray(adminActionLogs)) {
                        // Dự phòng 1 chu kỳ deploy, cùng lý do với skillPendingAttendance ở trên.
                        const foundPayGradeMeta = adminActionLogs.find(l => l && l.item === '_EMPLOYEE_PAYGRADE_DATA_');
                        if (foundPayGradeMeta && foundPayGradeMeta.details) {
                            let rawPayGrade = foundPayGradeMeta.details;
                            if (typeof rawPayGrade === 'object' && !Array.isArray(rawPayGrade)) rawPayGrade = rawPayGrade.vi || rawPayGrade.en || rawPayGrade;
                            if (typeof rawPayGrade === 'string' && rawPayGrade.startsWith('{')) {
                                try {
                                    const pPayGrade = JSON.parse(rawPayGrade);
                                    if (pPayGrade && typeof pPayGrade === 'object') employeePayGrades = pPayGrade;
                                } catch (e) { }
                            }
                        }
                    }

                    if (weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes) && weeklyTrainingProgram.codes.length > 0) {
                        localStorage.setItem('weeklyTrainingProgram', JSON.stringify(weeklyTrainingProgram));
                    } else if (!weeklyTrainingProgram || !Array.isArray(weeklyTrainingProgram.codes) || weeklyTrainingProgram.codes.length === 0) {
                        const savedWtp = localStorage.getItem('weeklyTrainingProgram');
                        if (savedWtp) {
                            try { weeklyTrainingProgram = JSON.parse(savedWtp); } catch (e) { }
                        }
                    }

                    globalLastAlertDate = data.lastAlertDate || "";
                    if (Array.isArray(adminActionLogs)) {
                        const foundVisitMeta = adminActionLogs.find(l => l && (l.id === '_VISIT_META_' || l.item === '_DAILY_VISITS_'));
                        if (foundVisitMeta && foundVisitMeta.details) {
                            try {
                                let serverVisits = {};
                                let rawVisits = foundVisitMeta.details;
                                if (typeof rawVisits === 'string' && rawVisits.startsWith('{')) {
                                    try { serverVisits = JSON.parse(rawVisits); } catch (e) { }
                                } else if (typeof rawVisits === 'object' && rawVisits !== null) {
                                    let str = rawVisits.vi || rawVisits.en;
                                    if (typeof str === 'string' && str.startsWith('{')) {
                                        try { serverVisits = JSON.parse(str); } catch (e) { }
                                    } else if (rawVisits['2026-07-21'] || Object.keys(rawVisits).some(k => typeof k === 'string' && k.includes('-'))) {
                                        serverVisits = rawVisits;
                                    }
                                }
                                let localVisits = {};
                                try { localVisits = JSON.parse(localStorage.getItem('sw_daily_visits')) || {}; } catch (e) { }
                                const mergedVisits = { ...localVisits };
                                let needsSync = false;
                                Object.keys(serverVisits).forEach(k => {
                                    if (k === 'vi' || k === 'en') return;
                                    const mVal = Math.max(Number(mergedVisits[k] || 0), Number(serverVisits[k] || 0));
                                    if (mVal > Number(serverVisits[k] || 0)) needsSync = true;
                                    mergedVisits[k] = mVal;
                                });
                                Object.keys(localVisits).forEach(k => {
                                    if (k === 'vi' || k === 'en') return;
                                    const mVal = Math.max(Number(mergedVisits[k] || 0), Number(localVisits[k] || 0));
                                    if (mVal > Number(serverVisits[k] || 0)) needsSync = true;
                                    mergedVisits[k] = mVal;
                                });
                                delete mergedVisits.vi;
                                delete mergedVisits.en;

                                if (window._pendingVisitIncrement === true) {
                                    const now = new Date();
                                    const todayKey = now.getFullYear() + '-' + ("0" + (now.getMonth() + 1)).slice(-2) + '-' + ("0" + now.getDate()).slice(-2);
                                    mergedVisits[todayKey] = (Number(mergedVisits[todayKey]) || 0) + 1;
                                    window._pendingVisitIncrement = false;
                                    needsSync = true;
                                }

                                foundVisitMeta.details = {
                                    vi: JSON.stringify(mergedVisits),
                                    en: JSON.stringify(mergedVisits)
                                };
                                localStorage.setItem('sw_daily_visits', JSON.stringify(mergedVisits));
                                window._isServerDataLoaded = true;
                                if (needsSync && typeof syncDatabaseToCloud === 'function') {
                                    setTimeout(() => { try { syncDatabaseToCloud(true); } catch (e) { } }, 500);
                                }
                                try { new BroadcastChannel('acme_portal_sync').postMessage({ type: 'VISIT_COUNT_UPDATE', data: mergedVisits }); } catch (err) { }
                            } catch (e) { }
                        }
                    }
                    window._isServerDataLoaded = true;
                    if (typeof updateSevenDaysVisitCount === 'function') updateSevenDaysVisitCount();

                    // Toolbox Talk + Lịch huấn luyện tuần tải riêng qua /api/toolbox-talk và /api/weekly-training
                    // (fetchToolboxTalkFromServer / fetchWeeklyTrainingFromServer), không đi theo dữ liệu tổng.
                    console.log("✅ Đã tải dữ liệu từ MÁY CHỦ CÔNG TY thành công!");
                }
            } catch (error) {
                // Chỉ log, không alert
                console.warn("⚠️ Backend 10.0.0.10 không kết nối được (có thể mất mạng LAN):", error.message || error);
            }
        }

        // 2. Hàm GHI/CẬP NHẬT dữ liệu lên Server Công ty
        // Các lần lưu xếp hàng tuần tự: nếu 2 lần lưu chạy ĐỒNG THỜI (VD thao tác nhập liệu + silent sync),
        // cả hai cùng đọc 1 dataVersion -> lần sau bị server từ chối 412 và hiện nhầm cảnh báo
        // "người khác đã sửa" dù không có ai khác. Chạy lần lượt thì lần sau luôn dùng version mới nhất.
        let _syncDbQueue = Promise.resolve();
        function syncDatabaseToCloud(isSilentSync = false) {
            const run = () => _syncDatabaseToCloudImpl(isSilentSync);
            const p = _syncDbQueue.then(run, run);
            _syncDbQueue = p.catch(() => { });
            return p;
        }

        async function _syncDatabaseToCloudImpl(isSilentSync = false) {
            if (window._acmeRedacted) {
                console.warn('[Sync] Bỏ qua lưu: dữ liệu trang đang ở chế độ ẩn danh (chưa đăng nhập lúc tải).');
                if (!isSilentSync) alert(currentLang === 'vi' ? 'Dữ liệu chưa được nạp đầy đủ (chưa đăng nhập lúc tải trang). Vui lòng tải lại trang (F5) sau khi đăng nhập rồi thao tác lại.' : 'Data was loaded without sign-in. Please reload the page (F5) after signing in and try again.');
                return false;
            }
            // Chuẩn hóa & bổ sung thuộc tính bắt buộc (ID, category, dept) nếu thiếu để tránh lỗi từ chối lưu trên Server DB
            if (Array.isArray(pdfFiles)) {
                let maxId = Math.max(0, ...pdfFiles.map(f => Number(f && f.id) || 0));
                pdfFiles.forEach(f => {
                    if (f && typeof f === 'object') {
                        if (!f.id) f.id = ++maxId;
                        const tStr = `${f.vi || ''} ${f.en || ''}`.toLowerCase();
                        if (!f.category && !f.dept) {
                            if (tStr.includes('1160') || tStr.includes('1260')) f.category = "AM1160XL";
                            else if (tStr.includes('1270')) f.category = "AM1270";
                            else if (tStr.includes('1370')) f.category = "AM1370";
                            else if (tStr.includes('1600')) f.category = "AM1600";
                            else if (tStr.includes('c880') || tStr.includes('c760') || tStr.includes('c370') || tStr.includes('trimaran') || tStr.includes('acme')) f.category = "Trimaran";
                            else f.category = "General";
                        }
                        if (!f.category && f.dept) f.category = f.dept;
                        if (!f.dept && f.category) f.dept = f.category;
                        if (!f.vi) f.vi = f.en || "Tài liệu";
                        if (!f.en) f.en = f.vi;
                    }
                });
            }
            if (Array.isArray(tdsMsdsFiles)) {
                let maxTdsId = Math.max(0, ...tdsMsdsFiles.map(t => Number(t && t.id) || 0));
                tdsMsdsFiles.forEach(t => {
                    if (t && typeof t === 'object') {
                        if (!t.id) t.id = ++maxTdsId;
                        if (!t.category) t.category = "resin";
                        if (!t.type) t.type = "TDS";
                    }
                });
            }
            if (Array.isArray(allResources)) {
                let maxResId = Math.max(0, ...allResources.map(r => Number(r && r.id) || 0));
                allResources.forEach(r => {
                    if (r && typeof r === 'object') {
                        if (!r.id) r.id = ++maxResId;
                        if (!r.type) r.type = "image";
                    }
                });
            }
            if (Array.isArray(quizList)) {
                let maxQuizId = Math.max(0, ...quizList.map(q => Number(q && (q.id || q.quizId)) || 0));
                quizList.forEach(q => {
                    if (q && typeof q === 'object') {
                        if (!q.id && !q.quizId) { q.id = ++maxQuizId; q.quizId = `Q_${q.id}`; }
                    }
                });
            }
            if (Array.isArray(reportList)) {
                let maxRepId = Math.max(0, ...reportList.map(r => Number(r && (r.id || r.reportId)) || 0));
                reportList.forEach(r => {
                    if (r && typeof r === 'object') {
                        if (!r.id && !r.reportId) { r.id = ++maxRepId; r.reportId = `REP_${r.id}`; }
                    }
                });
            }
            if (Array.isArray(adminAccounts)) {
                adminAccounts = adminAccounts.filter(acc => acc && typeof acc === 'object' && (acc.id || acc.name));
            }

            let ttData = null;
            try { ttData = JSON.parse(localStorage.getItem('toolboxTalkBulletin')); } catch (e) { }
            if (!ttData) ttData = toolboxTalkBulletin || (typeof getToolboxTalkData === 'function' ? getToolboxTalkData() : null);

            if (Array.isArray(adminActionLogs)) {
                const wtpIdx = adminActionLogs.findIndex(l => l && (l.id === '_WTP_META_' || l.item === '_WEEKLY_TRAINING_'));
                const wtpDetailsStr = JSON.stringify(weeklyTrainingProgram || { codes: [] });
                const wtpMetaObj = {
                    id: '_WTP_META_',
                    time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                    timestamp: Date.now(),
                    action: 'CẬP NHẬT',
                    module: '_SYSTEM_META_',
                    item: '_WEEKLY_TRAINING_',
                    details: { vi: wtpDetailsStr, en: wtpDetailsStr }
                };
                if (wtpIdx >= 0) adminActionLogs[wtpIdx] = wtpMetaObj;
                else adminActionLogs.unshift(wtpMetaObj);

                // Đồng bộ link WI MAP (xem giải thích ở fetchDatabaseFromCloud) — lưu cùng cơ chế
                // "_META_" như weeklyTrainingProgram/daily visits ở trên, vì wiMapData không nằm trong
                // 9 cột chuẩn mà Backend IT hỗ trợ.
                const wiMapIdx = adminActionLogs.findIndex(l => l && (l.id === '_WIMAP_META_' || l.item === '_WI_MAP_DATA_'));
                const wiMapDetailsStr = JSON.stringify(wiMapData || {});
                const wiMapMetaObj = {
                    id: '_WIMAP_META_',
                    time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                    timestamp: Date.now(),
                    action: 'CẬP NHẬT',
                    module: '_SYSTEM_META_',
                    item: '_WI_MAP_DATA_',
                    details: { vi: wiMapDetailsStr, en: wiMapDetailsStr }
                };
                if (wiMapIdx >= 0) adminActionLogs[wiMapIdx] = wiMapMetaObj;
                else adminActionLogs.unshift(wiMapMetaObj);

                // Đồng bộ trạng thái kỹ năng "đang chờ" (chỉ mới có LT hoặc chỉ mới có TH) — cùng lý do
                // với wiMapData: không thể lưu trực tiếp trong customSkills[] vì backend chỉ giữ đúng
                // {label,val,date} trên mỗi entry (đã kiểm chứng, kể cả field lồng trong val cũng mất).
                const pendingIdx = adminActionLogs.findIndex(l => l && (l.id === '_SKILLPENDING_META_' || l.item === '_SKILL_PENDING_DATA_'));
                const pendingDetailsStr = JSON.stringify(skillPendingAttendance || {});
                const pendingMetaObj = {
                    id: '_SKILLPENDING_META_',
                    time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                    timestamp: Date.now(),
                    action: 'CẬP NHẬT',
                    module: '_SYSTEM_META_',
                    item: '_SKILL_PENDING_DATA_',
                    details: { vi: pendingDetailsStr, en: pendingDetailsStr }
                };
                if (pendingIdx >= 0) adminActionLogs[pendingIdx] = pendingMetaObj;
                else adminActionLogs.unshift(pendingMetaObj);

                // Đồng bộ Bậc Lương của từng nhân viên — cùng lý do với wiMapData/skillPendingAttendance:
                // đã kiểm chứng backend lặng lẽ xoá field lạ "payGrade" trên employee entry sau khi lưu.
                const payGradeIdx = adminActionLogs.findIndex(l => l && l.item === '_EMPLOYEE_PAYGRADE_DATA_');
                const payGradeDetailsStr = JSON.stringify(employeePayGrades || {});
                const payGradeMetaObj = {
                    id: '_EMPLOYEE_PAYGRADE_META_',
                    time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                    timestamp: Date.now(),
                    action: 'CẬP NHẬT',
                    module: '_SYSTEM_META_',
                    item: '_EMPLOYEE_PAYGRADE_DATA_',
                    details: { vi: payGradeDetailsStr, en: payGradeDetailsStr }
                };
                if (payGradeIdx >= 0) adminActionLogs[payGradeIdx] = payGradeMetaObj;
                else adminActionLogs.unshift(payGradeMetaObj);

                let vData = null;
                try { vData = JSON.parse(localStorage.getItem('sw_daily_visits')); } catch (e) { }
                if (vData && typeof vData === 'object') {
                    delete vData.vi; delete vData.en;
                    const visitIdx = adminActionLogs.findIndex(l => l && (l.id === '_VISIT_META_' || l.item === '_DAILY_VISITS_'));
                    const vDetailsStr = JSON.stringify(vData);
                    const visitMetaObj = {
                        id: '_VISIT_META_',
                        time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                        timestamp: Date.now(),
                        action: 'CẬP NHẬT',
                        module: '_SYSTEM_META_',
                        item: '_DAILY_VISITS_',
                        details: { vi: vDetailsStr, en: vDetailsStr }
                    };
                    if (visitIdx >= 0) adminActionLogs[visitIdx] = visitMetaObj;
                    else adminActionLogs.unshift(visitMetaObj);
                }
            }

            // Đảm bảo trường item trong tất cả log luôn là string (để tránh MSSQL Backend báo lỗi 500 khi gặp object)
            if (Array.isArray(adminActionLogs)) {
                adminActionLogs.forEach(l => {
                    if (l && typeof l === 'object' && typeof l.item === 'object' && l.item !== null) {
                        l.item = l.item.vi || l.item.en || l.item.name || l.item.id || String(l.item);
                    }
                });
            }

            // Đóng gói toàn bộ data (chỉ gửi đúng 9 cột chuẩn mà Backend IT hỗ trợ để tránh lỗi crash API)
            const payload = {
                pdfFiles: JSON.stringify(pdfFiles),
                allResources: JSON.stringify(allResources),
                tdsMsdsFiles: JSON.stringify(tdsMsdsFiles),
                quizList: JSON.stringify(quizList),
                reportList: JSON.stringify(reportList),
                employeeList: JSON.stringify(_encodeAbsenceReasonsForWire(employeeList)),
                adminActionLogs: JSON.stringify(adminActionLogs),
                adminAccounts: JSON.stringify(adminAccounts),
                lastAlertDate: globalLastAlertDate,
                // Version dữ liệu lúc tab này tải trang lần cuối — server so với version mới
                // nhất để phát hiện xung đột (ai đó đã lưu đè sau khi tab này tải dữ liệu).
                dataVersion: window._acmeDataVersion || 0,
                ...(window._acmeRedacted ? { _redacted: true } : {})
            };

            // Gửi cục JSON lên Server IT (Tự động thử theo Hostname/Domain thực tế trước, sau đó mới thử IP LAN)
            try {
                const urls = getBackendApiUrls('save-acme-data');
                // QUAN TRỌNG: gửi lên TẤT CẢ url dự phòng (không dừng ở url đầu tiên thành công).
                // Lý do: fetchDatabaseFromCloud() (đọc dữ liệu lúc F5) cũng thử các url theo cùng thứ tự
                // ưu tiên và DỪNG NGAY ở url đầu tiên phản hồi OK — nếu SAVE trước đó chỉ ghi vào 1 url
                // (do url ưu tiên #1 tạm chập chờn/timeout lúc lưu, request rơi xuống url #2), lần F5 kế
                // tiếp mà url #1 lại phản hồi bình thường sẽ đọc trúng bản dữ liệu CŨ ở url #1 — dữ liệu
                // "biến mất" dù trước đó đã báo lưu thành công. Ghi đồng thời vào mọi url dự phòng để mọi
                // đường đọc sau này đều thấy cùng 1 bản dữ liệu mới nhất.
                let anySuccess = false;
                let lastErr = null;
                let conflictInfo = null;
                let authFailed = false;
                // Bắt buộc phải đăng nhập thật (POST /api/acme-login) trước đó mới có token
                // này — server giờ từ chối lưu nếu thiếu/hết hạn (xem require_acme_auth ở
                // backend). Token lấy từ sessionStorage vì verifyAdmin() lưu vào đó lúc đăng nhập.
                const acmeToken = sessionStorage.getItem('sw_acme_token');
                for (const url of urls) {
                    try {
                        const res = await fetch(url, {
                            method: 'POST',
                            headers: {
                                'Accept': 'application/json',
                                'Content-Type': 'application/json',
                                ...(acmeToken ? { 'Authorization': `Bearer ${acmeToken}` } : {})
                            },
                            body: JSON.stringify(payload)
                        });
                        if (res.status === 401) {
                            authFailed = true;
                            break; // Chưa đăng nhập/hết phiên — thử url dự phòng khác cũng vô ích
                        }
                        if (res.status === 412) {
                            // XUNG ĐỘT: server đang giữ 1 bản mới hơn version mà tab này gửi lên —
                            // nghĩa là có nơi khác đã lưu đè sau khi tab này tải dữ liệu. Dừng ngay,
                            // không thử tiếp các url dự phòng khác (chúng trỏ về cùng 1 DB nên chắc
                            // chắn cũng bị từ chối) để không rơi vào vòng lặp vô ích.
                            let serverVersion = null;
                            try {
                                const j = await res.json();
                                serverVersion = j && j.detail && j.detail.serverVersion;
                            } catch (e) { }
                            conflictInfo = { serverVersion };
                            break;
                        }
                        if (res.ok) {
                            anySuccess = true;
                            // Cập nhật version cục bộ ngay từ response — để các url dự phòng còn lại
                            // trong CHÍNH vòng lặp này (cùng 1 lần lưu) không tự xung đột với chính nó.
                            try {
                                const j = await res.json();
                                if (j && typeof j.dataVersion === 'number') {
                                    window._acmeDataVersion = j.dataVersion;
                                    payload.dataVersion = j.dataVersion;
                                }
                            } catch (e) { }
                            console.log(`✅ Đã đồng bộ dữ liệu vào MÁY CHỦ CÔNG TY (${url}) thành công!`);
                        } else {
                            const errBody = await res.text().catch(() => "");
                            console.error(`❌ Server DB (${url}) từ chối POST status:`, res.status, errBody);
                            lastErr = new Error(`Server (${url}) status ${res.status}`);
                        }
                    } catch (err) {
                        console.warn(`⚠️ Fetch tới ${url} thất bại:`, err.message || err);
                        lastErr = err;
                    }
                }
                if (authFailed) {
                    if (isSilentSync) {
                        console.warn("⚠️ Silent sync bị bỏ qua: chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.");
                        return false;
                    }
                    alert(currentLang === 'vi'
                        ? '⚠️ Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập lại (Quản trị Dữ liệu) rồi thử lưu lại.'
                        : '⚠️ Your session has expired or you are not logged in. Please log in again (Data Admin) and try saving again.');
                    const authErr = new Error('AUTH_REQUIRED');
                    authErr.isAuthFailure = true;
                    throw authErr;
                }
                if (conflictInfo) {
                    if (isSilentSync) {
                        console.warn("⚠️ Silent sync bị bỏ qua: server đã có bản dữ liệu mới hơn (version xung đột).");
                        return false;
                    }
                    const conflictErr = new Error('VERSION_CONFLICT');
                    conflictErr.isConflict = true;
                    conflictErr.serverVersion = conflictInfo.serverVersion;
                    throw conflictErr;
                }
                if (anySuccess) {
                    return true;
                }
                if (isSilentSync) {
                    return false;
                }
                if (lastErr && lastErr.message && lastErr.message.includes('status')) {
                    alert(currentLang === 'vi'
                        ? `❌ LỖI ĐỒNG BỘ: Máy chủ từ chối lưu dữ liệu (${lastErr.message})! Vui lòng báo IT kiểm tra lại quyền POST.`
                        : `❌ SYNC ERROR: Server refused to save data (${lastErr.message})!`);
                } else {
                    console.error("Không thể kết nối đến máy chủ lưu trữ (cổng 8000):", lastErr);
                }
                throw (lastErr || new Error("Server Database từ chối hoặc không kết nối được!"));
            } catch (err) {
                if (isSilentSync) {
                    console.warn("⚠️ Background silent sync failed:", err.message || err);
                    return false;
                }
                throw err;
            }
        }

        // ============================================================
        // LƯU RIÊNG 1 NHÂN VIÊN (granular save, 2026-09-23) — khác syncDatabaseToCloud() ở trên
        // (gửi TOÀN BỘ state, khóa version DÙNG CHUNG toàn hệ thống): đây chỉ gửi đúng 1 nhân
        // viên, khóa version RIÊNG của người đó (employee._v) — 2 admin sửa 2 nhân viên khác
        // nhau không còn bị báo xung đột giả. Dùng cho submitQuickEntry() (tab nhân viên) và
        // saveDemeritDirectly(). Tái dùng đúng getBackendApiUrls()/Bearer-token/401 như trên,
        // chỉ khác: dừng ở URL đầu tiên thành công (cả 3 URL cùng trỏ 1 backend/DB qua đường
        // mạng khác nhau, không phải nhiều bản sao độc lập cần ghi đủ mọi nơi).
        // ============================================================
        async function syncSingleEmployee(empId, opts) {
            opts = opts || {};
            const emp = employeeList.find(e => e.empId === empId);
            if (!emp) throw new Error('syncSingleEmployee: không tìm thấy nhân viên cục bộ: ' + empId);

            const encoded = _encodeAbsenceReasonsForWire([emp])[0];
            const payload = {
                empId: String(empId),
                expectedVersion: (opts.expectedVersion !== undefined) ? opts.expectedVersion : (emp._v || 0),
                employee: encoded,
                skillPending: (skillPendingAttendance && skillPendingAttendance[empId]) || {},
                logEntry: opts.logEntry || null,
            };

            const urls = getBackendApiUrls('save-employee');
            const acmeToken = sessionStorage.getItem('sw_acme_token');
            let lastErr = null;
            for (const url of urls) {
                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json', 'Content-Type': 'application/json',
                            ...(acmeToken ? { 'Authorization': `Bearer ${acmeToken}` } : {})
                        },
                        body: JSON.stringify(payload)
                    });
                    if (res.status === 401) {
                        const authErr = new Error('AUTH_REQUIRED');
                        authErr.isAuthFailure = true;
                        alert(currentLang === 'vi'
                            ? '⚠️ Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập lại (Quản trị Dữ liệu) rồi thử lưu lại.'
                            : '⚠️ Your session has expired or you are not logged in. Please log in again (Data Admin) and try saving again.');
                        throw authErr;
                    }
                    if (res.status === 412) {
                        let serverVersion = null;
                        try { const j = await res.json(); serverVersion = j && j.detail && j.detail.serverVersion; } catch (e) { }
                        const conflictErr = new Error('EMPLOYEE_VERSION_CONFLICT');
                        conflictErr.isConflict = true;
                        conflictErr.serverVersion = serverVersion;
                        conflictErr.empId = empId;
                        throw conflictErr;
                    }
                    if (res.ok) {
                        const j = await res.json();
                        emp._v = j.version; // cập nhật version cục bộ cho lần lưu kế tiếp
                        return true;
                    }
                    lastErr = new Error(`Server (${url}) status ${res.status}`);
                } catch (err) {
                    if (err.isAuthFailure || err.isConflict) throw err;
                    lastErr = err;
                }
            }
            throw (lastErr || new Error('syncSingleEmployee: mọi URL đều thất bại'));
        }

        async function deleteSingleEmployeeRemote(empId, expectedVersion, logEntry) {
            const urls = getBackendApiUrls('delete-employee');
            const acmeToken = sessionStorage.getItem('sw_acme_token');
            let lastErr = null;
            for (const url of urls) {
                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json', 'Content-Type': 'application/json',
                            ...(acmeToken ? { 'Authorization': `Bearer ${acmeToken}` } : {})
                        },
                        body: JSON.stringify({ empId: String(empId), expectedVersion: expectedVersion || 0, logEntry: logEntry || null })
                    });
                    if (res.status === 401) {
                        const authErr = new Error('AUTH_REQUIRED');
                        authErr.isAuthFailure = true;
                        alert(currentLang === 'vi'
                            ? '⚠️ Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập. Vui lòng đăng nhập lại (Quản trị Dữ liệu) rồi thử lưu lại.'
                            : '⚠️ Your session has expired or you are not logged in. Please log in again (Data Admin) and try saving again.');
                        throw authErr;
                    }
                    if (res.status === 412) {
                        let serverVersion = null;
                        try { const j = await res.json(); serverVersion = j && j.detail && j.detail.serverVersion; } catch (e) { }
                        const conflictErr = new Error('EMPLOYEE_VERSION_CONFLICT');
                        conflictErr.isConflict = true;
                        conflictErr.serverVersion = serverVersion;
                        conflictErr.empId = empId;
                        throw conflictErr;
                    }
                    if (res.ok) return true;
                    lastErr = new Error(`Server (${url}) status ${res.status}`);
                } catch (err) {
                    if (err.isAuthFailure || err.isConflict) throw err;
                    lastErr = err;
                }
            }
            throw (lastErr || new Error('deleteSingleEmployeeRemote: mọi URL đều thất bại'));
        }

        // TOOLBOX TALK + LỊCH HUẤN LUYỆN TUẦN — lưu trong PostgreSQL (app_state) qua backend:
        //   GET/POST /api/toolbox-talk , GET/POST /api/weekly-training
        // (Trước đây dùng Google Sheets qua Google Apps Script — đã bỏ hoàn toàn 2026-10-12.)
        // Đọc: công khai. Ghi: bắt buộc đăng nhập (Bearer token).
        // ============================================================
        async function _swGetJson(endpoint) {
            const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls(endpoint) : [];
            for (const url of urls) {
                try {
                    const ctrl = new AbortController();
                    const t = setTimeout(() => ctrl.abort(), 8000);
                    const resp = await fetch(`${url}?t=${Date.now()}`, { signal: ctrl.signal, cache: 'no-store' });
                    clearTimeout(t);
                    if (resp.ok) return await resp.json();
                } catch (e) {
                    console.warn(`[${endpoint}] Thử ${url} không phản hồi, đang thử đường dẫn tiếp theo...`);
                }
            }
            return null;
        }

        // Token đăng nhập (sessionStorage 'sw_acme_token') còn hạn không? Cờ "đã là Super Admin" nằm trong localStorage nên
        // sống lâu hơn token (token mất khi đóng tab/trình duyệt hoặc hết hạn 12 giờ) — nếu chỉ dựa vào cờ thì nút Sửa vẫn
        // hiện nhưng lúc Lưu server trả 401 "phiên hết hạn". Dùng hàm này để kiểm tra TRƯỚC khi cho sửa/lưu.
        function swTokenValid() {
            try {
                const t = sessionStorage.getItem('sw_acme_token');
                if (!t) return false;
                const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
                return !p.exp || (p.exp * 1000) > (Date.now() + 60000);
            } catch (e) { return false; }
        }

        // Yêu cầu đăng nhập lại rồi tự chạy tiếp fn (VD lưu lại) — giữ nguyên nội dung đang nhập trong form.
        function swEnsureLogin(resumeFn) {
            window._swResumeFn = resumeFn;
            loginTarget = 'resume';
            alert(currentLang === 'vi'
                ? 'Phiên đăng nhập đã hết hạn (hoặc bạn chưa đăng nhập trên tab này). Vui lòng đăng nhập lại — nội dung đang nhập được giữ nguyên và sẽ tự lưu sau khi đăng nhập.'
                : 'Your login session has expired (or you are not logged in on this tab). Please log in again — what you typed is kept and will be saved automatically after login.');
            const idEl = document.getElementById('adminId'), pwEl = document.getElementById('adminPass');
            if (idEl) idEl.value = ''; if (pwEl) pwEl.value = '';
            document.getElementById('loginError')?.classList.add('hidden');
            document.getElementById('btnOpenRegister')?.classList.add('hidden');
            document.getElementById('adminLoginModal')?.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // Ghi lên server. Trả về true nếu thành công; ném lỗi nếu hết phiên đăng nhập; trả về false nếu không kết nối được.
        async function _swPostJson(endpoint, payload) {
            const acmeToken = sessionStorage.getItem('sw_acme_token');
            const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls(endpoint) : [];
            for (const url of urls) {
                try {
                    const resp = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            ...(acmeToken ? { 'Authorization': `Bearer ${acmeToken}` } : {})
                        },
                        body: JSON.stringify(payload)
                    });
                    if (resp.status === 401) {
                        throw new Error(currentLang === 'vi' ? 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!' : 'Session expired, please log in again!');
                    }
                    if (resp.ok) {
                        const result = await resp.json();
                        if (result && result.ok) return true;
                    }
                    if (resp.status >= 400 && resp.status < 500) return false; // lỗi dữ liệu — thử url khác cũng vô ích
                } catch (e) {
                    if (e && /đăng nhập|log in/i.test(e.message || '')) throw e;
                    console.warn(`[${endpoint}] Thử ${url} không phản hồi, đang thử đường dẫn tiếp theo...`);
                }
            }
            return false;
        }

        // Đọc Toolbox Talk từ máy chủ
        async function fetchToolboxTalkFromServer() {
            const result = await _swGetJson('toolbox-talk');
            if (result && result.ok && result.vi) {
                const newTT = {
                    vi: result.vi,
                    en: result.en || result.vi,
                    date: typeof formatTTDate === 'function' ? formatTTDate(result.date) : (result.date || new Date().toLocaleDateString('vi-VN')),
                    updatedBy: result.updatedBy || 'Admin',
                    updatedAt: result.updatedAt || '',
                    source: 'Database'
                };
                toolboxTalkBulletin = newTT;
                localStorage.setItem('toolboxTalkBulletin', JSON.stringify(newTT));
                if (typeof renderToolboxTalkBulletin === 'function') renderToolboxTalkBulletin();
                return true;
            }
            return false;
        }

        // Lưu Toolbox Talk lên máy chủ (cần đăng nhập). Ném lỗi nếu không lưu được.
        async function syncToolboxTalkOnly(newData) {
            const ok = await _swPostJson('toolbox-talk', newData);
            if (!ok) {
                throw new Error(currentLang === 'vi' ? 'Không lưu được lên máy chủ. Kiểm tra kết nối mạng rồi thử lại.' : 'Could not save to the server. Check your connection and try again.');
            }
        }

        // Đọc Lịch huấn luyện tuần từ máy chủ
        async function fetchWeeklyTrainingFromServer() {
            const result = await _swGetJson('weekly-training');
            if (!(result && result.ok && Array.isArray(result.codes))) return false;
            const sched = result.schedule || (typeof getTrainingScheduleInfo === 'function' ? getTrainingScheduleInfo() : {});
            weeklyTrainingProgram = {
                codes: result.codes,
                schedule: sched,
                targetAudienceIds: Array.isArray(sched.targetAudienceIds) ? sched.targetAudienceIds : [],
                updatedBy: sched.updatedBy || result.updatedBy || 'Admin',
                updatedAt: sched.updatedAt || result.updatedAt || new Date().toLocaleDateString('vi-VN')
            };
            if (result.schedule && typeof result.schedule === 'object') {
                localStorage.setItem('sw_training_schedule_info', JSON.stringify(result.schedule));
            }
            localStorage.setItem('weeklyTrainingProgram', JSON.stringify(weeklyTrainingProgram));
            if (typeof filterAndRenderWi === 'function') filterAndRenderWi();
            if (typeof renderMediaUI === 'function') renderMediaUI();
            if (typeof filterTdsMsds === 'function') filterTdsMsds();
            // Nếu modal "Thông Báo & Lịch Huấn Luyện Tuần" ĐANG MỞ lúc dữ liệu mới vừa tải xong thì vẽ lại ngay,
            // KHÔNG tự bật modal lên nếu người dùng chưa mở.
            try {
                const tsModal = document.getElementById('trainingScheduleModal');
                if (tsModal && !tsModal.classList.contains('hidden') && typeof openTrainingScheduleModal === 'function') {
                    openTrainingScheduleModal();
                }
            } catch (e) { }
            return true;
        }

        // Lưu Lịch huấn luyện tuần lên máy chủ (cần đăng nhập). Trả về true/false; ném lỗi nếu hết phiên đăng nhập.
        async function syncWeeklyTrainingToServer(codesArray, updatedByStr, scheduleInfoObj) {
            return _swPostJson('weekly-training', {
                codes: codesArray || [],
                schedule: scheduleInfoObj || null,
                updatedBy: updatedByStr || 'Admin',
                updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + new Date().toLocaleDateString('vi-VN')
            });
        }
        // Đã bỏ tính năng tự động bắn backup lên server qua trình duyệt (executeServerBackup /
        // setupDailyServerBackup, POST /api/backup-db) — máy chủ đã tự backup định kỳ hằng
        // ngày lên Google Drive, không cần đường vòng qua trình duyệt của bất kỳ ai đang mở
        // trang lúc 17:00 nữa. Endpoint backup-db/get-backup-db đã bị gỡ khỏi backend.
        let currentLang = 'vi';
        let selectedTdsCategory = 'all';
        let notifications = [];
        let radarChartInstance = null; // Của AI Analysis
        let isFactoryMode = true; // Đổi thành true để mặc định là bật
        let loginTarget = ''; // Biến để biết đang đăng nhập để làm gì (Nhập liệu hay Tắt Xưởng)
        // Biến lưu trữ danh sách kỹ năng đang được tick chọn
        let selectedHeatmapSkills = [];

        // Hàm mở/đóng Dropdown checklist
        function toggleSkillDropdown(event) {
            event.stopPropagation();
            document.getElementById('skillChecklistDropdown').classList.toggle('hidden');
        }

        // Lắng nghe click ra ngoài để tự đóng Dropdown
        document.addEventListener('click', function (event) {
            const dropdown = document.getElementById('skillChecklistDropdown');
            if (dropdown && !dropdown.classList.contains('hidden')) {
                dropdown.classList.add('hidden');
            }
        });

        // HÀM XỬ LÝ IN ẤN ĐỘC LẬP TỪNG MODAL KÈM NGÀY THÁNG VÀ LỌC THỜI GIAN
        function printSpecificModal(modalId) {
            // Lấy ngày xuất báo cáo
            const today = new Date();
            const dateStr = `${("0" + today.getDate()).slice(-2)}/${("0" + (today.getMonth() + 1)).slice(-2)}/${today.getFullYear()}`;

            // Gán ngày tháng tự động vào các khu vực in
            document.querySelectorAll('.print-date-auto').forEach(el => el.innerText = dateStr);

            // Xử lý riêng text cho Dashboard
            if (modalId === 'trainingDashboardModal') {
                const timeFilterEl = document.getElementById('dashTimeFilter');
                const lineFilterEl = document.getElementById('dashLineFilter');

                let printText = "";

                // Nối text Thời gian — dùng nhãn mô tả CỤ THỂ (VD "Tháng 8/2026") thay vì chỉ đọc chữ
                // chung chung trên dropdown ("Theo Tháng"), để bản in ghi rõ đúng khoảng thời gian đã lọc.
                if (timeFilterEl) {
                    printText += (typeof getDashPeriodLabel === 'function') ? getDashPeriodLabel() : timeFilterEl.options[timeFilterEl.selectedIndex].text;
                }

                // Nối text Chuyền (Nếu khác "all")
                if (lineFilterEl && lineFilterEl.value !== 'all') {
                    printText += " | " + lineFilterEl.options[lineFilterEl.selectedIndex].text;
                }

                const printFilterTarget = document.getElementById('dashPrintFilterValue');
                if (printFilterTarget) printFilterTarget.innerText = printText;
            }

            // Gỡ bỏ trạng thái in ở tất cả Modal
            document.getElementById('heatmapModal').classList.remove('print-active');
            document.getElementById('trainingDashboardModal').classList.remove('print-active');
            document.getElementById('aiAnalysisModal').classList.remove('print-active');

            // CHỈ kích hoạt in cho Modal được bấm
            document.getElementById(modalId).classList.add('print-active');

            // Gọi lệnh in của trình duyệt
            setTimeout(() => { window.print(); }, 300);
        }

        // ==========================================
        // THÊM MỚI: BỘ LỌC DỌN DẸP SAU KHI IN (VÁ LỖI TRẮNG TRANG)
        // ==========================================
        window.addEventListener('afterprint', () => {
            // Ngay khi cửa sổ In tắt đi, gỡ bỏ toàn bộ trạng thái in ấn
            document.getElementById('heatmapModal').classList.remove('print-active');
            document.getElementById('trainingDashboardModal').classList.remove('print-active');
            document.getElementById('aiAnalysisModal').classList.remove('print-active');
        });

