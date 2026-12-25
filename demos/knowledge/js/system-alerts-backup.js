/**
 * js/system-alerts-backup.js
 * sendSystemLogAlert() (Telegram/backend logging), Excel/JSON export, Smart Restore (server or file), manual cloud backup button, intro video modal.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ================================================================
        // HỆ THỐNG CẢNH BÁO BẢO MẬT (GỬI LOG LÊN CLOUD & TELEGRAM QUA PROXY)
        // ================================================================
        function getLogItemDisplay(item, targetLang = currentLang) {
            if (!item) return '-';
            // 1. Nếu item đã là Object song ngữ { vi: '...', en: '...' }
            if (typeof item === 'object') {
                return item[targetLang] || item.vi || item.en || '-';
            }
            // 2. Nếu item là string (từ log cũ hoặc lưu dạng string) và đang ở tiếng Anh -> tra cứu tự động từ các danh sách
            if (typeof item === 'string' && targetLang === 'en') {
                let allItems = [
                    ...((typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) ? pdfFiles : []),
                    ...((typeof tdsMsdsFiles !== 'undefined' && Array.isArray(tdsMsdsFiles)) ? tdsMsdsFiles : []),
                    ...((typeof allResources !== 'undefined' && Array.isArray(allResources)) ? allResources : []),
                    ...((typeof quizList !== 'undefined' && Array.isArray(quizList)) ? quizList : []),
                    ...((typeof reportList !== 'undefined' && Array.isArray(reportList)) ? reportList : []),
                    ...((typeof employeeList !== 'undefined' && Array.isArray(employeeList)) ? employeeList : []),
                    ...((typeof adminAccounts !== 'undefined' && Array.isArray(adminAccounts)) ? adminAccounts : [])
                ];
                let found = allItems.find(x => x && ((x.vi && x.vi.trim() === item.trim()) || (x.name && x.name.trim() === item.trim())));
                if (found && (found.en || (found.name && found.vi && found.name !== found.vi ? found.name : null))) {
                    return found.en || found.name;
                }
            }
            // 3. Nếu đang ở tiếng Việt mà string là tiếng Anh -> tra ngược lại
            if (typeof item === 'string' && targetLang === 'vi') {
                let allItems = [
                    ...((typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) ? pdfFiles : []),
                    ...((typeof tdsMsdsFiles !== 'undefined' && Array.isArray(tdsMsdsFiles)) ? tdsMsdsFiles : []),
                    ...((typeof allResources !== 'undefined' && Array.isArray(allResources)) ? allResources : []),
                    ...((typeof quizList !== 'undefined' && Array.isArray(quizList)) ? quizList : []),
                    ...((typeof reportList !== 'undefined' && Array.isArray(reportList)) ? reportList : []),
                    ...((typeof employeeList !== 'undefined' && Array.isArray(employeeList)) ? employeeList : [])
                ];
                let found = allItems.find(x => x && x.en && x.en.trim() === item.trim());
                if (found && (found.vi || found.name)) {
                    return found.vi || found.name;
                }
            }
            return typeof item === 'string' ? item : (JSON.stringify(item) || '-');
        }

        function sendSystemLogAlert(logData) {
            // Log được lưu vào backend MSSQL (dbo.system_logs) ở cuối hàm. Không còn SheetDB/Google Script.

            // ... (Đoạn dịch tiếng Anh của bạn giữ nguyên) ...
            const enDetails = typeof logData.details === 'object' ? logData.details.en : (logData.details || '-');
            let alertTitle = "⚙️ SYSTEM NOTIFICATION";
            let actionEn = logData.action;
            let moduleEn = logData.module;
            let itemEn = getLogItemDisplay(logData.item, 'en');
            if (typeof itemEn !== 'string') itemEn = String(itemEn || '-');

            if (logData.action.includes('ĐĂNG NHẬP')) { alertTitle = "🔐 SECURITY: ADMIN LOGIN"; actionEn = "LOGIN SUCCESS"; moduleEn = "SECURITY"; itemEn = itemEn.replace("Tài khoản:", "Admin ID:"); }
            else if (logData.action.includes('ĐĂNG KÝ')) { alertTitle = "📝 SECURITY: NEW ACCOUNT REQUEST"; actionEn = "REGISTER REQUEST"; moduleEn = "SECURITY"; itemEn = itemEn.replace("Tên:", "Name:"); }
            else if (logData.action.includes('CẢNH BÁO')) { alertTitle = "⛔ SECURITY BREACH ALERT"; actionEn = "LOGIN FAILED"; moduleEn = "SECURITY"; itemEn = itemEn.replace("Tài khoản:", "Admin ID:"); }
            else if (logData.action.includes('BACKUP')) { alertTitle = "💾 SYSTEM BACKUP COMPLETED"; actionEn = "DATA BACKUP"; moduleEn = "SYSTEM"; itemEn = "All Database Backup"; }
            else if (logData.action.includes('FEEDBACK')) { alertTitle = "💬 NEW USER FEEDBACK"; actionEn = "NEW FEEDBACK"; moduleEn = "USER SUPPORT"; itemEn = itemEn.replace("Từ:", "From:"); }
            else if (logData.action.includes('THÊM')) { alertTitle = "➕ DATA ENTRY: NEW RECORD"; actionEn = "CREATED"; }
            else if (logData.action.includes('CẬP NHẬT')) { alertTitle = "🔄 DATA UPDATE: MODIFIED"; actionEn = "UPDATED"; }
            else if (logData.action.includes('XÓA')) { alertTitle = "🗑️ DATA DELETION"; actionEn = "DELETED"; }

            if (moduleEn === 'BẢO MẬT') moduleEn = 'SECURITY';
            if (moduleEn === 'HỆ THỐNG') moduleEn = 'SYSTEM';
            if (moduleEn === 'YÊU CẦU') moduleEn = 'SUPPORT';

            // --- 1. LƯU SYSTEM LOG VÀO BACKEND (Postgres riêng, backend, tách khỏi legacy 2026-09-23) ---
            // Đảm bảo item là string để tránh lỗi 500 trên Backend
            const payloadLog = Object.assign({}, logData);
            if (typeof payloadLog.item === 'object' && payloadLog.item !== null) {
                payloadLog.item = payloadLog.item.vi || payloadLog.item.en || payloadLog.item.name || payloadLog.item.id || String(payloadLog.item);
            }
            fetch(window.location.protocol + '//' + window.location.host + "/acme-api/api/system-log", {
                method: 'POST',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify(payloadLog)
            }).catch(e => console.log("Lỗi lưu System Log:", e));

            // --- 2. GỬI CẢNH BÁO QUA TELEGRAM (QUA GOOGLE APP SCRIPT PROXY) ---
            // Đóng gói nội dung tin nhắn Telegram
            let teleMessage = "";
            if (logData.module === 'TOOLBOX TALK' || logData.action === 'CẬP NHẬT THÔNG BÁO CA' || logData.action.includes('THÔNG BÁO') || logData.action.includes('NOTICE')) {
                const editorName = logData.editor || (typeof logData.details === 'object' && logData.details.en ? logData.details.en.split(' | ')[0]?.replace('Editor: ', '') : 'Admin');
                const contentText = logData.noticeContent || (typeof logData.details === 'object' && logData.details.en ? logData.details.en.split(' | ')[1]?.replace('Content: ', '') : (typeof logData.details === 'string' ? logData.details : '-'));
                const timeStrEn = logData.timeEn || new Date().toLocaleString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

                teleMessage = `📢 NOTICE / ANNOUNCEMENT UPDATED\n\n`;
                teleMessage += `⏱ Time: ${timeStrEn}\n`;
                teleMessage += `👤 Editor: ${editorName}\n`;
                teleMessage += `📝 Content:\n"${contentText}"`;
            } else {
                teleMessage = `${alertTitle}\n\n`;
                teleMessage += `⏱ Time: ${logData.time}\n`;
                teleMessage += `🎯 Action: ${actionEn}\n`;
                teleMessage += `📁 Module: ${moduleEn}\n`;
                teleMessage += `👤 Target: ${itemEn}\n`;
                teleMessage += `📝 Details: ${enDetails}`;
            }

            // Ghi rõ TRANG nào đang gửi cảnh báo (cùng một nhóm Telegram nhận từ nhiều trang)
            teleMessage = "🏭 [Acme Knowledge]\n" + teleMessage;

            // Đăng nhập thành công: backend đã tự gửi Telegram (ghi rõ trang, IP, cách đăng nhập) nên bỏ qua ở đây để không báo trùng.
            if (logData.action.includes('ĐĂNG NHẬP')) return;

            // Gửi tín hiệu sang Google App Script (bắt buộc no-cors để không bị chặn bảo mật trình duyệt)
            fetch(GAS_WEB_APP_URL, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({
                    actionType: 'telegram',
                    message: teleMessage
                })
            }).catch(e => console.log("Lỗi gửi cảnh báo Telegram:", e));
        }
        async function submitQuickEntry() {
            if (currentActionMode !== 'add' && currentSelectedIndex === -1) {
                alert(currentLang === 'vi' ? "Vui lòng chọn một mục từ danh sách!" : "Please select an item from the list!");
                return;
            }

            // Kỹ năng "đang chờ" (chỉ mới có LT hoặc chỉ mới có TH) được lưu riêng vào
            // skillPendingAttendance — KHÔNG nằm trong employee.customSkills nên phần so sánh
            // oldItemForLog/newItemObj bên dưới không thấy được. Gom riêng ra đây để log diff
            // không báo nhầm "Không phát hiện thay đổi" khi thực ra vừa nhập điểm LT/TH một phần.
            window._qePendingSkillChangesVi = [];
            window._qePendingSkillChangesEn = [];

            let successMsg = "";
            let newItemObj = {};

            if (currentActionMode !== 'delete') {
                if (currentQuickTab === 'wi') {
                    const vi = document.getElementById('qe-wi-vi').value.trim();
                    const en = document.getElementById('qe-wi-en').value.trim();
                    const link = document.getElementById('qe-wi-link').value.trim();
                    const catVal = document.getElementById('qe-wi-cat') ? document.getElementById('qe-wi-cat').value : 'General';
                    const revisionVal = (document.getElementById('qe-wi-revision')?.value || '').trim();
                    const reasonVal = (document.getElementById('qe-wi-reason')?.value || '').trim();
                    if (!vi || !link) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên tiếng Việt và Link!" : "Please enter Vietnamese Name and Link!"); return; }

                    let newId = pdfFiles.length > 0 ? Math.max(0, ...pdfFiles.map(f => Number(f && f.id) || 0)) + 1 : 1;
                    if (currentActionMode === 'edit' && currentSelectedIndex >= 0 && pdfFiles[currentSelectedIndex]) {
                        // Bắt buộc ghi Phiên bản + Lý do thay đổi mỗi lần sửa 1 quy trình đã có, để kiểm
                        // soát/tra cứu lịch sử về sau (theo yêu cầu quản lý chất lượng) — KHÔNG áp dụng
                        // cho chế độ Thêm Mới vì chưa có phiên bản trước đó để so sánh.
                        if (!revisionVal) { alert(currentLang === 'vi' ? "Vui lòng nhập Phiên bản (Revision)!" : "Please enter the Revision!"); return; }
                        if (!reasonVal) { alert(currentLang === 'vi' ? "Vui lòng nhập Lý do thay đổi!" : "Please enter the Reason for Change!"); return; }

                        const oldItem = pdfFiles[currentSelectedIndex];
                        const currentAdmin = sessionStorage.getItem('sw_current_admin_name') || localStorage.getItem('sw_last_authed_user') || 'Admin';
                        const revisionHistory = Array.isArray(oldItem.revisionHistory) ? [...oldItem.revisionHistory] : [];
                        revisionHistory.unshift({
                            revision: revisionVal,
                            fromRevision: oldItem.revision || '',
                            reason: reasonVal,
                            date: new Date().toLocaleDateString('vi-VN'),
                            editedBy: currentAdmin
                        });
                        newItemObj = { ...oldItem, vi: vi, en: en || vi, path: link, category: catVal, dept: catVal, revision: revisionVal, revisionHistory: revisionHistory };
                    } else {
                        newItemObj = { id: newId, vi: vi, en: en || vi, path: link, category: catVal, dept: catVal, revision: revisionVal || 'Rev 01', revisionHistory: [] };
                    }
                }
                else if (currentQuickTab === 'tds') {
                    const type = document.getElementById('qe-tds-type').value;
                    const cat = document.getElementById('qe-tds-cat').value;
                    const vi = document.getElementById('qe-tds-vi').value.trim();
                    const en = document.getElementById('qe-tds-en').value.trim();
                    const link = document.getElementById('qe-tds-link').value.trim();
                    if (!vi || !link) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên hóa chất và Link!" : "Please enter Chemical Name and Link!"); return; }
                    newItemObj = { vi: vi, en: en || vi, path: link, category: cat, type: type };
                }
                else if (currentQuickTab === 'media') {
                    const type = document.getElementById('qe-media-type').value;
                    const name = document.getElementById('qe-media-name').value.trim();
                    const link = document.getElementById('qe-media-link').value.trim();
                    if (!name || !link) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên hiển thị và Link!" : "Please enter Display Name and Link!"); return; }
                    newItemObj = { type: type, name: name, path: link };
                }
                else if (currentQuickTab === 'col5') {
                    const type = document.getElementById('qe-col5-type').value;
                    if (type === 'quiz') {
                        const vi = document.getElementById('qe-col5-quiz-vi').value.trim();
                        const en = document.getElementById('qe-col5-quiz-en').value.trim();
                        const link = document.getElementById('qe-col5-quiz-link').value.trim();
                        if (!vi || !link) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên và Link Bài Quiz!" : "Please enter Quiz Name and Link!"); return; }
                        newItemObj = { vi: vi, en: en || vi, path: link };
                    } else if (type === 'report') {
                        const name = document.getElementById('qe-col5-rep-name').value.trim();
                        const date = document.getElementById('qe-col5-rep-date').value.trim();
                        const mainImg = document.getElementById('qe-col5-rep-mainImg').value.trim();
                        const quizImg = document.getElementById('qe-col5-rep-quizImg').value.trim();
                        const video = document.getElementById('qe-col5-rep-video').value.trim();

                        if (!name || !mainImg) {
                            alert(currentLang === 'vi' ? "Vui lòng nhập Tên Khóa Đào Tạo và Link Ảnh / PDF Báo Cáo!" : "Please enter Training Session Name and Report Image / PDF Link!");
                            return;
                        }
                        // Tạo Object mới theo cấu trúc Folder
                        newItemObj = { name: name, date: date, mainImage: mainImg, quizImage: quizImg, videoLink: video, path: mainImg }; // path để tương thích hệ thống cũ nếu cần
                    } else if (type === 'employee') {
                        const name = document.getElementById('qe-emp-name').value.trim();
                        const id = document.getElementById('qe-emp-id').value.trim();
                        if (!name || !id) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên và ID Nhân viên!" : "Please enter Employee Name and ID!"); return; }

                        let avatarUrlInput = document.getElementById('qe-emp-avatar').value.trim();
                        if (!avatarUrlInput) {
                            avatarUrlInput = `${__avt(encodeURIComponent(name))}`;
                        }

                        const skillsMap = {
                            lam: { vi: 'Đánh giá Lamination', en: 'Lamination Assessment' },
                            gel: { vi: 'Đánh giá Gelcoat', en: 'Gelcoat Assessment' },
                            bon: { vi: 'Đánh giá Bonding', en: 'Bonding Assessment' },
                            ass: { vi: 'Đánh giá Assembly', en: 'Assembly Assessment' },
                            fit: { vi: 'Đánh giá FitOut', en: 'FitOut Assessment' },
                            tim: { vi: 'Đánh giá Timber', en: 'Timber Assessment' },
                            plu: { vi: 'Đánh giá Plumbing', en: 'Plumbing Assessment' },
                            fab: { vi: 'Đánh giá Fabric', en: 'Fabric Assessment' },
                            mai: { vi: 'Đánh giá Maintenance', en: 'Maintenance Assessment' }
                        };

                        let generatedHistory = [];
                        if (currentActionMode === 'edit' && employeeList[currentSelectedIndex] && Array.isArray(employeeList[currentSelectedIndex].history)) {
                            generatedHistory = JSON.parse(JSON.stringify(employeeList[currentSelectedIndex].history));
                        }
                        let customSkillsData = [];

                        // Đọc tất cả kỹ năng (cả mặc định lṟn tùy biến) từ các custom-skill-row
                        const defaultSkillKeys = {
                            'Lamination': 'lam', 'Gelcoat': 'gel', 'Bonding': 'bon', 'Assembly': 'ass',
                            'FitOut': 'fit', 'Timber': 'tim', 'Plumbing': 'plu', 'Fabric': 'fab', 'Maintenance': 'mai'
                        };

                        const getScoreObj = (id) => 'N/A';
                        Object.keys(skillsMap).forEach(k => {
                            let scoreObj = getScoreObj(k);
                            let dateVal = (document.getElementById(`qe-emp-${k}-date`)?.value || '');

                            if (scoreObj !== 'N/A') {
                                let formattedDate = dateVal ? `${dateVal.split('-')[2]}/${dateVal.split('-')[1]}/${dateVal.split('-')[0]}` : "N/A";
                                let avg = (scoreObj.theory + scoreObj.practice) / 2;

                                let finalResult = 'FAIL';
                                if (avg >= 8) finalResult = 'MASTER';
                                else if (avg >= 5) finalResult = 'ASSISTANT';

                                let shouldLog = true;
                                let isRetrain = false;

                                if (currentActionMode === 'edit' && employeeList[currentSelectedIndex]) {
                                    let oldEmp = employeeList[currentSelectedIndex];
                                    let oldSk = oldEmp[k];
                                    let oldDate = oldEmp[k + 'Date'];
                                    
                                    if (oldSk && oldSk !== 'N/A') {
                                        let oldTheory = typeof oldSk === 'object' ? oldSk.theory : (oldSk === 'PASS' ? 9 : 4);
                                        let oldPractice = typeof oldSk === 'object' ? oldSk.practice : (oldSk === 'PASS' ? 9 : 4);
                                        if (scoreObj.theory == oldTheory && scoreObj.practice == oldPractice && dateVal == oldDate) {
                                            shouldLog = false;
                                        } else {
                                            isRetrain = true;
                                        }
                                    }
                                }

                                if (shouldLog) {
                                    let prefixVi = isRetrain ? "Đào tạo lại: " : "";
                                    let prefixEn = isRetrain ? "Retrain: " : "";
                                    generatedHistory.unshift({
                                        date: formattedDate,
                                        courseVi: prefixVi + skillsMap[k].vi,
                                        courseEn: prefixEn + skillsMap[k].en,
                                        result: finalResult
                                    });
                                }
                            }
                        });

                        // Đọc tất cả kỹ năng từ custom-skill-row (bao gồm cả mặc định đã chuyển sang row)
                        const toDdMmYyyyForRow = (iso) => iso ? `${iso.split('-')[2]}/${iso.split('-')[1]}/${iso.split('-')[0]}` : 'N/A';
                        document.querySelectorAll('.custom-skill-row').forEach(row => {
                            const nameVal = row.querySelector('.custom-skill-name').value.trim();
                            if (!nameVal) return;
                            let tVal = row.querySelector('.custom-skill-theory').value;
                            let pVal = row.querySelector('.custom-skill-practice').value;
                            let dateVal = row.querySelector('.custom-skill-date').value; // Ngày LT
                            let practiceDateVal = (row.querySelector('.custom-skill-practice-date')?.value || ''); // Ngày TH
                            // Kỹ năng chỉ có 1 phần (bỏ tích LT hoặc TH): phần có điểm được dùng cho cả 2 phía để mọi logic
                            // tính điểm/chứng chỉ phía sau (điểm TB, đủ 2 phần mới chấm...) chạy như bình thường; cờ `parts`
                            // lưu riêng để hiển thị đúng ("chỉ TH"/"chỉ LT") và nạp lại form đúng.
                            const _hasPartT = row.querySelector('.custom-skill-has-theory')?.checked !== false;
                            const _hasPartP = row.querySelector('.custom-skill-has-practice')?.checked !== false;
                            const parts = (_hasPartT && !_hasPartP) ? 'theory' : ((!_hasPartT && _hasPartP) ? 'practice' : 'both');
                            if (parts === 'practice') { tVal = pVal; dateVal = practiceDateVal; }
                            else if (parts === 'theory') { pVal = tVal; practiceDateVal = dateVal; }
                            const codeVal = (row.querySelector('.custom-skill-code')?.value || '').trim();
                            const labelViVal = (row.querySelector('.custom-skill-labelVi')?.value || '').trim();
                            const labelEnVal = (row.querySelector('.custom-skill-labelEn')?.value || '').trim();
                            const theoryReasonViVal = (row.querySelector('.custom-skill-absence-reason-vi')?.value || '').trim();
                            const theoryReasonEnVal = (row.querySelector('.custom-skill-absence-reason-en')?.value || '').trim();
                            const practiceReasonViVal = (row.querySelector('.custom-skill-practice-absence-reason-vi')?.value || '').trim();
                            const practiceReasonEnVal = (row.querySelector('.custom-skill-practice-absence-reason-en')?.value || '').trim();

                            // Thiếu labelVi/labelEn (ô ẩn chưa được gắn) -> tra từ quy trình WI (pdfFiles) thay vì
                            // dùng thẳng tên đang gõ, tránh ghi tên Việt vào courseEn (hoặc ngược lại).
                            const _wiMatch = ((!labelViVal || !labelEnVal) && typeof findWiLookupMatch === 'function')
                                ? (findWiLookupMatch(labelViVal || labelEnVal || nameVal) || findWiLookupMatch(nameVal)) : null;
                            const displayLabelVi = labelViVal || (_wiMatch && _wiMatch.labelVi) || nameVal;
                            const displayLabelEn = labelEnVal || (_wiMatch && _wiMatch.labelEn) || nameVal;
                            const skillKey = (typeof getSkillPendingKey === 'function') ? getSkillPendingKey(nameVal, codeVal) : nameVal;
                            const hasTheory = tVal !== '';
                            const hasPractice = pVal !== '';

                            // KHÔNG chấm điểm phần nào cả — nếu có ghi lý do (LT hoặc TH, ưu tiên LT) thì
                            // coi là vắng mặt CẢ BUỔI: ghi nhận vào lịch sử với trạng thái riêng (ABSENT)
                            // để tránh cấp trên hiểu nhầm hệ thống bỏ sót, KHÔNG tạo customSkills/history
                            // đánh giá thật (vì không có bài thi nào diễn ra). Lý do lưu riêng 2 ngôn ngữ
                            // (không tự dịch) — nếu admin chỉ điền 1 thứ tiếng, dùng luôn thứ tiếng đó cho
                            // cả 2 để không hiển thị rỗng khi đổi ngôn ngữ.
                            if (!hasTheory && !hasPractice) {
                                const reasonViVal = theoryReasonViVal || practiceReasonViVal;
                                const reasonEnVal = theoryReasonEnVal || practiceReasonEnVal;
                                if (reasonViVal || reasonEnVal) {
                                    const ltDateStr = dateVal ? toDdMmYyyyForRow(dateVal) : '';
                                    const thDateStr = practiceDateVal ? toDdMmYyyyForRow(practiceDateVal) : '';
                                    const hasBothReasons = (theoryReasonViVal || theoryReasonEnVal) && (practiceReasonViVal || practiceReasonEnVal);
                                    // LT và TH vắng ở 2 NGÀY KHÁC NHAU (VD: buổi lý thuyết 1 ngày, buổi thực
                                    // hành ngày khác) -> BẮT BUỘC tách 2 dòng lịch sử riêng, mỗi dòng đúng
                                    // ngày của mình. Trước đây gộp chung 1 dòng "Vắng mặt" chỉ mang được ĐÚNG
                                    // 1 ngày (luôn lấy ngày LT) -> ngày của TH bị lặng lẽ mất hẳn khỏi lịch sử
                                    // dù lý do "Về sớm" vẫn hiện đúng ở dòng còn lại, trông như vẫn ổn nhưng
                                    // thực ra đã mất 1 sự kiện vắng mặt thật (lỗi thực tế phát hiện 2026-09-25,
                                    // xem employee 5001 Nguyễn Văn A — vắng LT 22/9 + TH 24/9, chỉ còn 1 dòng).
                                    if (hasBothReasons && ltDateStr && thDateStr && ltDateStr !== thDateStr) {
                                        [
                                            { part: 'LT', partEn: 'Theory', dateStr: ltDateStr, rVi: theoryReasonViVal, rEn: theoryReasonEnVal },
                                            { part: 'TH', partEn: 'Practical', dateStr: thDateStr, rVi: practiceReasonViVal, rEn: practiceReasonEnVal },
                                        ].forEach(({ part, partEn, dateStr, rVi, rEn }) => {
                                            const courseVi = `Vắng ${part}: ${displayLabelVi}`;
                                            const courseEn = `Absent ${partEn}: ${displayLabelEn}`;
                                            const finalVi = rVi || rEn;
                                            const finalEn = rEn || rVi;
                                            const idx = generatedHistory.findIndex(h => h.result === 'ABSENT' && h.date === dateStr && h.courseVi === courseVi);
                                            if (idx !== -1) {
                                                generatedHistory[idx].reasonVi = finalVi;
                                                generatedHistory[idx].reasonEn = finalEn;
                                            } else {
                                                generatedHistory.unshift({ date: dateStr, courseVi, courseEn, result: 'ABSENT', reasonVi: finalVi, reasonEn: finalEn });
                                            }
                                        });
                                    } else {
                                        // Đường phổ biến: LT/TH vắng CÙNG 1 ngày (hoặc chỉ 1 trong 2 ô ngày có
                                        // giá trị) -> gộp 1 dòng "Vắng mặt" như cũ, không cần tách.
                                        const formattedDate = ltDateStr || thDateStr || 'N/A';
                                        const courseVi = `Vắng mặt: ${displayLabelVi}`;
                                        const courseEn = `Absent: ${displayLabelEn}`;
                                        const finalReasonVi = reasonViVal || reasonEnVal;
                                        const finalReasonEn = reasonEnVal || reasonViVal;
                                        const existingIdx = generatedHistory.findIndex(h => h.result === 'ABSENT' && h.date === formattedDate && h.courseVi === courseVi);
                                        if (existingIdx !== -1) {
                                            generatedHistory[existingIdx].reasonVi = finalReasonVi;
                                            generatedHistory[existingIdx].reasonEn = finalReasonEn;
                                        } else {
                                            generatedHistory.unshift({ date: formattedDate, courseVi, courseEn, result: 'ABSENT', reasonVi: finalReasonVi, reasonEn: finalReasonEn });
                                        }
                                    }
                                    // KHÔNG xoá trạng thái "đang chờ" ở đây: mỗi lần mở sửa 1 nhân viên, các
                                    // buổi vắng CẢ NGÀY cũ trong lịch sử luôn được dựng lại thành dòng riêng
                                    // (xem loadSelectedItemData) — nếu admin CÙNG LÚC thêm 1 dòng MỚI cho
                                    // đúng tên kỹ năng đó (VD ghi nhận buổi mới: có LT, vắng TH lý do khác),
                                    // 2 dòng trùng tên sẽ cùng được xử lý trong 1 lượt lưu. Xoá pending ở đây
                                    // sẽ xoá mất ngay trạng thái "đang chờ" mà dòng MỚI vừa tạo trong CÙNG
                                    // lượt lưu này — đã xác nhận đúng là lỗi thật gặp phải, không phải giả
                                    // định. Chỉ xoá pending khi CHÍNH kỹ năng đó được chấm đủ cả 2 phần
                                    // (xem nhánh "ĐỦ CẢ LT & TH" bên dưới).
                                }
                                return; // Dòng trống hoàn toàn (không điểm không lý do) -> bỏ qua
                            }

                            if (hasTheory !== hasPractice) {
                                // CHỈ CÓ 1 TRONG 2 (LT hoặc TH) — VD tham gia lý thuyết 1 ngày, vắng thực
                                // hành ngày khác vì lý do riêng. Kỹ năng CHƯA ĐỦ để tính điểm/chứng chỉ —
                                // lưu riêng vào trạng thái "đang chờ" (skillPendingAttendance), KHÔNG đưa
                                // vào customSkillsData để tránh phần còn thiếu bị mặc định tính = 0 (sai
                                // lệch thành "Chưa Đạt" dù thực ra chưa hề được kiểm tra phần đó).
                                const theory = hasTheory ? Math.min(10, Math.max(0, Number(tVal) || 0)) : null;
                                const practice = hasPractice ? Math.min(10, Math.max(0, Number(pVal) || 0)) : null;
                                const pendingData = {
                                    label: nameVal, labelVi: displayLabelVi, labelEn: displayLabelEn, code: codeVal || '',
                                    theory: hasTheory ? { val: theory, date: dateVal ? toDdMmYyyyForRow(dateVal) : 'N/A' } : null,
                                    practice: hasPractice ? { val: practice, date: practiceDateVal ? toDdMmYyyyForRow(practiceDateVal) : 'N/A' } : null,
                                    theoryReasonVi: theoryReasonViVal, theoryReasonEn: theoryReasonEnVal,
                                    practiceReasonVi: practiceReasonViVal, practiceReasonEn: practiceReasonEnVal,
                                    updatedAt: Date.now()
                                };
                                // So với trạng thái "đang chờ" CŨ (nếu có) để biết có thực sự đổi gì không —
                                // bỏ qua field updatedAt (luôn khác vì là Date.now()) khi so sánh.
                                const oldPendingRaw = (typeof skillPendingAttendance !== 'undefined' && skillPendingAttendance[id] && skillPendingAttendance[id][skillKey]) || null;
                                const stripTs = (o) => o ? JSON.stringify({ ...o, updatedAt: undefined }) : null;
                                if (stripTs(oldPendingRaw) !== stripTs(pendingData)) {
                                    const scorePart = hasTheory ? `LT: ${theory}` : `TH: ${practice}`;
                                    window._qePendingSkillChangesVi.push(`Nhập điểm đang chờ (1 phần) ➜ ${displayLabelVi}: ${scorePart}`);
                                    window._qePendingSkillChangesEn.push(`Partial score entered (pending) ➜ ${displayLabelEn}: ${scorePart}`);
                                }
                                if (typeof setSkillPendingState === 'function') setSkillPendingState(id, skillKey, pendingData);

                                // Ghi ngay 1 dòng vào Lịch Sử Đào Tạo cho PHẦN CÒN THIẾU nếu có lý do — để
                                // admin/nhân viên nhìn lại thấy đúng mốc thời gian đã "vắng 1 nửa buổi",
                                // không phải chờ đến lúc hoàn tất mới có dấu vết. Dùng result: 'ABSENT'
                                // (giống vắng cả buổi) để không phá các nơi khác đang lọc theo result này,
                                // nhưng đổi chữ "Vắng LT/TH:" để KHÔNG trùng khớp existingIdx của nhánh vắng
                                // cả buổi (courseVi "Vắng mặt: ...") — 2 loại sự kiện khác nhau, không gộp.
                                const missingReasonVi = hasTheory ? practiceReasonViVal : theoryReasonViVal;
                                const missingReasonEn = hasTheory ? practiceReasonEnVal : theoryReasonEnVal;
                                if (missingReasonVi || missingReasonEn) {
                                    const missingPartVi = hasTheory ? 'Vắng TH' : 'Vắng LT';
                                    const missingPartEn = hasTheory ? 'Absent Practical' : 'Absent Theory';
                                    const missingDateVal = hasTheory ? practiceDateVal : dateVal;
                                    const missingFormattedDate = missingDateVal ? toDdMmYyyyForRow(missingDateVal) : 'N/A';
                                    const missingCourseVi = `${missingPartVi}: ${displayLabelVi}`;
                                    const missingCourseEn = `${missingPartEn}: ${displayLabelEn}`;
                                    const finalMissingReasonVi = missingReasonVi || missingReasonEn;
                                    const finalMissingReasonEn = missingReasonEn || missingReasonVi;
                                    const missingIdx = generatedHistory.findIndex(h => h.result === 'ABSENT' && h.courseVi === missingCourseVi && h.date === missingFormattedDate);
                                    if (missingIdx !== -1) {
                                        generatedHistory[missingIdx].reasonVi = finalMissingReasonVi;
                                        generatedHistory[missingIdx].reasonEn = finalMissingReasonEn;
                                    } else {
                                        generatedHistory.unshift({ date: missingFormattedDate, courseVi: missingCourseVi, courseEn: missingCourseEn, result: 'ABSENT', reasonVi: finalMissingReasonVi, reasonEn: finalMissingReasonEn });
                                    }
                                }
                                return;
                            }

                            // ĐỦ CẢ LT & TH -> tính điểm/chứng chỉ như bình thường. Ngày lưu chính thức ưu
                            // tiên ngày TH (bước hoàn tất sau cùng) nếu có nhập riêng, không thì dùng ngày LT.
                            const skillIdInput = row.querySelector('.custom-skill-id');
                            let dPoints = 0;
                            let dHistory = [];
                            if (skillIdInput) {
                                const skillId = skillIdInput.value;
                                const dpInput = document.getElementById(`qe-emp-${skillId}-demeritPoints`);
                                const dhInput = document.getElementById(`qe-emp-${skillId}-demeritHistory`);
                                if (dpInput) dPoints = parseInt(dpInput.value) || 0;
                                if (dhInput) {
                                    try { dHistory = JSON.parse(dhInput.value); } catch (e) { dHistory = []; }
                                }
                            }

                            const finalDateVal = practiceDateVal || dateVal;
                            let formattedDate = finalDateVal ? toDdMmYyyyForRow(finalDateVal) : "N/A";
                            // Chốt an toàn ở khâu lưu: dù ô nhập có lọt giá trị âm/>10 bằng cách nào
                            // (dán số, gõ tay bỏ qua spinner...), điểm lưu vào hệ thống luôn bị kẹp 0-10.
                            let theory = Math.min(10, Math.max(0, Number(tVal) || 0));
                            let practice = Math.min(10, Math.max(0, Number(pVal) || 0));
                            let avg = (theory + practice) / 2;

                            let finalResult = 'FAIL';
                            if (avg >= 8) finalResult = 'MASTER';
                            else if (avg >= 5) finalResult = 'ASSISTANT';

                            let shouldLog = true;
                            let isRetrain = false;

                            if (currentActionMode === 'edit' && employeeList[currentSelectedIndex]) {
                                let oldEmp = employeeList[currentSelectedIndex];
                                let oldCs = (oldEmp.customSkills || []).find(c => (codeVal && c.code === codeVal) || c.label === nameVal);
                                let oldVal = null;
                                let oldDate = null;

                                if (oldCs) {
                                    oldVal = oldCs.val;
                                    oldDate = oldCs.date;
                                } else {
                                    const defaultSkillKeys = {
                                        'Lamination': 'lam', 'Gelcoat': 'gel', 'Bonding': 'bon', 'Assembly': 'ass',
                                        'FitOut': 'fit', 'Timber': 'tim', 'Plumbing': 'plu', 'Fabric': 'fab', 'Maintenance': 'mai'
                                    };
                                    let defKey = Object.keys(defaultSkillKeys).find(dk => dk === nameVal);
                                    if (defKey) {
                                        let skKey = defaultSkillKeys[defKey];
                                        let oldSk = oldEmp[skKey];
                                        if (oldSk && oldSk !== 'N/A') {
                                            oldVal = typeof oldSk === 'object' ? oldSk : { theory: (oldSk === 'PASS' ? 9 : 4), practice: (oldSk === 'PASS' ? 9 : 4) };
                                            oldDate = oldEmp[skKey + 'Date'];
                                        }
                                    }
                                }

                                if (oldVal) {
                                    if (theory == oldVal.theory && practice == oldVal.practice && finalDateVal == oldDate) {
                                        shouldLog = false;
                                    } else {
                                        isRetrain = true;
                                    }
                                }
                            }

                            if (shouldLog) {
                                let prefixVi = isRetrain ? "Đào tạo lại: " : "Đánh giá ";
                                let prefixEn = isRetrain ? "Retrain: " : "";
                                let suffixEn = isRetrain ? "" : " Assessment";
                                // LT và TH làm khác ngày (VD kỹ năng "đang chờ" trước đó, giờ mới bổ sung
                                // nốt phần còn thiếu) -> ghi rõ ngày LT ngay trong dòng lịch sử, để không
                                // chỉ thấy đúng 1 ngày hoàn tất mà mất dấu buổi lý thuyết đã làm trước đó.
                                // Ghi rõ CẢ 2 ngày LT và TH khi khác nhau — trước đây chỉ ghi mỗi ngày LT,
                                // còn ngày TH thì ẩn trong field "date" của cả dòng (không có nhãn rõ ràng),
                                // khiến người xem tưởng lịch sử chỉ có duy nhất 1 ngày (ngày LT) mà không
                                // biết ngày hiện dưới dòng lịch sử thực chất là ngày TH.
                                let dateNoteVi = '', dateNoteEn = '';
                                if (dateVal && practiceDateVal && dateVal !== practiceDateVal) {
                                    dateNoteVi = ` (LT: ${toDdMmYyyyForRow(dateVal)} - TH: ${toDdMmYyyyForRow(practiceDateVal)})`;
                                    dateNoteEn = ` (Theory: ${toDdMmYyyyForRow(dateVal)} - Practical: ${toDdMmYyyyForRow(practiceDateVal)})`;
                                }
                                // Ghi kèm điểm LT/TH ngay trong dòng lịch sử — history[] chỉ giữ đúng
                                // {date,courseVi,courseEn,result} (không có field điểm riêng, đã kiểm
                                // chứng backend xoá field lạ), nên nếu không nhét điểm vào chính chuỗi
                                // hiển thị thì lần đào tạo lại sau sẽ ĐÈ MẤT điểm của lần trước, khiến
                                // không ai còn biết lần đầu bị bao nhiêu điểm mà phải đào tạo lại.
                                const partsNoteVi = parts === 'theory' ? ' (chỉ lý thuyết)' : (parts === 'practice' ? ' (chỉ thực hành)' : '');
                                const partsNoteEn = parts === 'theory' ? ' (theory only)' : (parts === 'practice' ? ' (practical only)' : '');
                                const scoreNoteVi = ` — Điểm LT/TH: ${theory}/${practice}${partsNoteVi}`;
                                const scoreNoteEn = ` — Score Th/Pr: ${theory}/${practice}${partsNoteEn}`;
                                generatedHistory.unshift({
                                    date: formattedDate,
                                    courseVi: prefixVi + displayLabelVi + scoreNoteVi + dateNoteVi,
                                    courseEn: prefixEn + displayLabelEn + suffixEn + scoreNoteEn + dateNoteEn,
                                    result: finalResult
                                });
                            }

                            customSkillsData.push({
                                label: nameVal,
                                labelVi: displayLabelVi,
                                labelEn: displayLabelEn,
                                code: codeVal || '',
                                val: { theory: theory, practice: practice },
                                date: finalDateVal,
                                demeritPoints: dPoints,
                                demeritHistory: dHistory,
                                ...(parts !== 'both' ? { parts: parts } : {})
                            });

                            // Kỹ năng vừa hoàn tất đủ cả 2 phần -> xoá trạng thái "đang chờ" cũ (nếu có),
                            // tránh còn sót lại record cũ khiến Hồ Sơ Năng Lực hiện dư 1 thẻ "Đang chờ".
                            if (typeof clearSkillPendingState === 'function') {
                                clearSkillPendingState(id, skillKey);
                                // Dòng đã hoàn tất thường không mang mã quy trình nên skillKey tính ra khác
                                // khoá "code:..." của record đang chờ cũ -> xoá thêm theo tên/mã trùng khớp.
                                const pendingMap = (typeof skillPendingAttendance !== 'undefined' && skillPendingAttendance) ? skillPendingAttendance[id] : null;
                                if (pendingMap) {
                                    const names = [nameVal, displayLabelVi, displayLabelEn].map(s => (s || '').trim().toLowerCase()).filter(Boolean);
                                    Object.keys(pendingMap).forEach(k => {
                                        const p = pendingMap[k] || {};
                                        const same = (codeVal && p.code && String(p.code).trim().toUpperCase() === codeVal.toUpperCase())
                                            || [p.label, p.labelVi, p.labelEn].some(s => s && names.includes(String(s).trim().toLowerCase()));
                                        if (same) clearSkillPendingState(id, k);
                                    });
                                }
                            }
                        });

                        // Bậc lương: từ 2026-09-23 backend có cột thật employees.pay_grade (trước đây
                        // phải giấu qua cơ chế "_META_"/employeePayGrades vì backend cũ lặng lẽ xoá field
                        // lạ "payGrade" trên employee entry) — vẫn đặt trên newItemObj.payGrade bên dưới,
                        // và VẪN giữ song song employeePayGrades (biến toàn cục các nơi khác đang đọc).
                        const payGradeSelectVal = (document.getElementById('qe-emp-paygrade') ? document.getElementById('qe-emp-paygrade').value : '');
                        // Lưu lại giá trị CŨ trước khi ghi đè, để Nhật Ký Hệ Thống báo đúng "đổi Bậc lương"
                        // thay vì im lặng bỏ qua (payGrade không nằm trên newItemObj nên phần so sánh
                        // oldItemForLog/newItemObj bên dưới không tự thấy được thay đổi này).
                        window._qePayGradeOld = (typeof employeePayGrades !== 'undefined' && employeePayGrades) ? (employeePayGrades[id] || '') : '';
                        window._qePayGradeNew = payGradeSelectVal;
                        if (typeof employeePayGrades !== 'undefined') {
                            if (payGradeSelectVal) employeePayGrades[id] = payGradeSelectVal;
                            else delete employeePayGrades[id];
                        }

                        newItemObj = {
                            name: name, empId: id, payGrade: payGradeSelectVal, resigned: (document.getElementById('qe-emp-resigned') ? document.getElementById('qe-emp-resigned').checked : false), gender: (document.getElementById('qe-emp-gender') ? document.getElementById('qe-emp-gender').value : 'Nam'), dob: (document.getElementById('qe-emp-dob') ? document.getElementById('qe-emp-dob').value.trim() : ''), year: document.getElementById('qe-emp-year').value.trim(),
                            department: document.getElementById('qe-emp-dept').value.trim(), line: document.getElementById('qe-emp-line').value.trim(),
                            position: document.getElementById('qe-emp-position').value,

                            lamination: getScoreObj('lam'), lamDate: (document.getElementById('qe-emp-lam-date')?.value || ''),
                            laminationDemeritPoints: parseInt(document.getElementById('qe-emp-lam-demeritPoints')?.value) || 0,
                            laminationDemeritHistory: JSON.parse(document.getElementById('qe-emp-lam-demeritHistory')?.value || '[]'),

                            gelcoat: getScoreObj('gel'), gelDate: (document.getElementById('qe-emp-gel-date')?.value || ''),
                            gelcoatDemeritPoints: parseInt(document.getElementById('qe-emp-gel-demeritPoints')?.value) || 0,
                            gelcoatDemeritHistory: JSON.parse(document.getElementById('qe-emp-gel-demeritHistory')?.value || '[]'),

                            bonding: getScoreObj('bon'), bonDate: (document.getElementById('qe-emp-bon-date')?.value || ''),
                            bondingDemeritPoints: parseInt(document.getElementById('qe-emp-bon-demeritPoints')?.value) || 0,
                            bondingDemeritHistory: JSON.parse(document.getElementById('qe-emp-bon-demeritHistory')?.value || '[]'),

                            assembly: getScoreObj('ass'), assDate: (document.getElementById('qe-emp-ass-date')?.value || ''),
                            assemblyDemeritPoints: parseInt(document.getElementById('qe-emp-ass-demeritPoints')?.value) || 0,
                            assemblyDemeritHistory: JSON.parse(document.getElementById('qe-emp-ass-demeritHistory')?.value || '[]'),

                            fitout: getScoreObj('fit'), fitDate: (document.getElementById('qe-emp-fit-date')?.value || ''),
                            fitoutDemeritPoints: parseInt(document.getElementById('qe-emp-fit-demeritPoints')?.value) || 0,
                            fitoutDemeritHistory: JSON.parse(document.getElementById('qe-emp-fit-demeritHistory')?.value || '[]'),

                            timber: getScoreObj('tim'), timDate: (document.getElementById('qe-emp-tim-date')?.value || ''),
                            timberDemeritPoints: parseInt(document.getElementById('qe-emp-tim-demeritPoints')?.value) || 0,
                            timberDemeritHistory: JSON.parse(document.getElementById('qe-emp-tim-demeritHistory')?.value || '[]'),

                            plumbing: getScoreObj('plu'), pluDate: (document.getElementById('qe-emp-plu-date')?.value || ''),
                            plumbingDemeritPoints: parseInt(document.getElementById('qe-emp-plu-demeritPoints')?.value) || 0,
                            plumbingDemeritHistory: JSON.parse(document.getElementById('qe-emp-plu-demeritHistory')?.value || '[]'),

                            fabric: getScoreObj('fab'), fabDate: (document.getElementById('qe-emp-fab-date')?.value || ''),
                            fabricDemeritPoints: parseInt(document.getElementById('qe-emp-fab-demeritPoints')?.value) || 0,
                            fabricDemeritHistory: JSON.parse(document.getElementById('qe-emp-fab-demeritHistory')?.value || '[]'),

                            maintenance: getScoreObj('mai'), maiDate: (document.getElementById('qe-emp-mai-date')?.value || ''),
                            maintenanceDemeritPoints: parseInt(document.getElementById('qe-emp-mai-demeritPoints')?.value) || 0,
                            maintenanceDemeritHistory: JSON.parse(document.getElementById('qe-emp-mai-demeritHistory')?.value || '[]'),

                            customSkills: customSkillsData, avatar: avatarUrlInput, history: generatedHistory,
                            // Giữ lại các trường mặc định ở dạng N/A để tương thích ngược
                            lamination: 'N/A', gelcoat: 'N/A', bonding: 'N/A', assembly: 'N/A',
                            fitout: 'N/A', timber: 'N/A', plumbing: 'N/A', fabric: 'N/A', maintenance: 'N/A',
                            lamDate: '', gelDate: '', bonDate: '', assDate: '', fitDate: '', timDate: '', pluDate: '', fabDate: '', maiDate: ''
                        };

                        // Ghi lại giá trị mặc định nếu có trong customSkillsData
                        const defaultMap = {
                            'Lamination': ['lamination','lamDate'], 'Gelcoat': ['gelcoat','gelDate'],
                            'Bonding': ['bonding','bonDate'], 'Assembly': ['assembly','assDate'],
                            'FitOut': ['fitout','fitDate'], 'Timber': ['timber','timDate'],
                            'Plumbing': ['plumbing','pluDate'], 'Fabric': ['fabric','fabDate'],
                            'Maintenance': ['maintenance','maiDate']
                        };
                        customSkillsData.forEach(cs => {
                            if (defaultMap[cs.label]) {
                                newItemObj[defaultMap[cs.label][0]] = cs.val;
                                newItemObj[defaultMap[cs.label][1]] = cs.date;
                                newItemObj[defaultMap[cs.label][0] + 'DemeritPoints'] = cs.demeritPoints || 0;
                                newItemObj[defaultMap[cs.label][0] + 'DemeritHistory'] = cs.demeritHistory || [];
                                // Xóa khỏi customSkills (không lưu trùng)
                            }
                        });
                        // Lọc bỏ các kỹ năng mặc định khỏi customSkills
                        newItemObj.customSkills = customSkillsData.filter(cs => !defaultMap[cs.label]);
                    }
                } else if (currentQuickTab === 'account') {
                    const name = document.getElementById('qe-acc-name').value.trim();
                    const id = document.getElementById('qe-acc-id').value.trim();
                    const rawPass = document.getElementById('qe-acc-pass').value.trim();
                    const role = document.getElementById('qe-acc-role').value;
                    const dept = document.getElementById('qe-acc-dept').value.trim();

                    if (!name || !id) { alert(currentLang === 'vi' ? "Vui lòng nhập Tên và ID tài khoản!" : "Please enter Name and ID!"); return; }

                    let finalPass = "";
                    if (rawPass) {
                        const isSha256 = rawPass.length === 64 && /^[a-f0-9]+$/i.test(rawPass);
                        finalPass = isSha256 ? rawPass : await hashPassword(rawPass);
                    } else if (currentActionMode === 'edit') {
                        // Để trống khi không đổi mật khẩu — client không còn giữ được mật khẩu cũ
                        // nữa (get-acme-data không trả field "pass" về nữa, xem acme_repository.
                        // py), server sẽ TỰ giữ nguyên mật khẩu hiện có khi thấy "pass" rỗng
                        // (xem save_all_data — existing_passwords fallback).
                        finalPass = "";
                    } else {
                        alert(currentLang === 'vi' ? "Vui lòng nhập mật khẩu cho tài khoản mới!" : "Please enter a password for the new account!");
                        return;
                    }
                    newItemObj = { name: name, id: id, role: role, department: dept };
                    if (finalPass) newItemObj.pass = finalPass;
                }
            } // Đóng khép khối if (currentActionMode !== 'delete')
            // --- KẾT THÚC DÁN THÊM ---
            if (currentQuickTab === 'account' && Array.isArray(adminAccounts)) {
                adminAccounts = adminAccounts.filter(acc => acc && typeof acc === 'object' && (acc.id || acc.name));
            }
            let targetArray;
            if (currentQuickTab === 'wi') targetArray = pdfFiles;
            else if (currentQuickTab === 'tds') targetArray = tdsMsdsFiles;
            else if (currentQuickTab === 'media') targetArray = allResources;
            else if (currentQuickTab === 'col5') {
                const type = document.getElementById('qe-col5-type').value;
                if (type === 'quiz') targetArray = quizList;
                else if (type === 'report') targetArray = reportList;
                else if (type === 'employee') targetArray = employeeList;
            }
            else if (currentQuickTab === 'account') targetArray = adminAccounts; // <-- DÁN THÊM DÒNG NÀY
            // TẠO BIẾN LƯU DỮ LIỆU CŨ TRƯỚC KHI BỊ GHI ĐÈ ĐỂ SO SÁNH LỊCH SỬ
            let oldItemForLog = null;

            // Đồng bộ video của Báo cáo (Cột 5) sang Video Đào Tạo (Cột 4) — để ai đang xem lưới Video
            // ở Cột 4 cũng thấy video này ngay, không phải vào đúng folder báo cáo mới xem được. Khớp
            // theo URL video (path) để sửa lặp lại không tạo trùng bản ghi; dọn link CŨ nếu bị đổi/xoá.
            const isCol5Report = currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'report';
            // Dùng để chọn đúng đường lưu (riêng-nhân-viên vs full-replace) ở điểm gọi sync bên dưới.
            const isEmployeeType = currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'employee';
            let staleReportVideoLink = null;
            // Chụp lại empId/_v của nhân viên TRƯỚC khi splice() — nhánh xoá không có newItemObj
            // nên phải lưu riêng để deleteSingleEmployeeRemote() biết xoá đúng ai, đúng version.
            let deletedEmpInfo = null;

            if (currentActionMode === 'add') {
                targetArray.push(newItemObj);
                successMsg = currentLang === 'vi' ? "Đã thêm dữ liệu mới thành công!" : "New data added successfully!";
            } else if (currentActionMode === 'edit') {
                oldItemForLog = JSON.parse(JSON.stringify(targetArray[currentSelectedIndex]));
                if (isCol5Report && oldItemForLog.videoLink && oldItemForLog.videoLink !== newItemObj.videoLink) {
                    staleReportVideoLink = oldItemForLog.videoLink;
                }
                targetArray[currentSelectedIndex] = { ...targetArray[currentSelectedIndex], ...newItemObj };
                successMsg = currentLang === 'vi' ? "Đã cập nhật (sửa) dữ liệu thành công!" : "Data updated successfully!";
            } else if (currentActionMode === 'delete') {
                const confirmMsg = currentLang === 'vi' ? "Bạn có chắc chắn muốn xóa dữ liệu này?" : "Are you sure you want to delete this data?";
                if (confirm(confirmMsg)) {
                    if (isCol5Report) {
                        const removedItem = targetArray[currentSelectedIndex];
                        if (removedItem && removedItem.videoLink) staleReportVideoLink = removedItem.videoLink;
                    }
                    if (isEmployeeType) {
                        const removedEmp = targetArray[currentSelectedIndex];
                        if (removedEmp) deletedEmpInfo = { empId: removedEmp.empId, _v: removedEmp._v || 0 };
                    }
                    targetArray.splice(currentSelectedIndex, 1);
                    successMsg = currentLang === 'vi' ? "Đã xóa dữ liệu thành công!" : "Data deleted successfully!";
                } else {
                    return;
                }
            }

            if (isCol5Report && typeof allResources !== 'undefined' && Array.isArray(allResources)) {
                if (staleReportVideoLink) {
                    const staleIdx = allResources.findIndex(r => r && r.type === 'video' && r.path === staleReportVideoLink);
                    if (staleIdx !== -1) allResources.splice(staleIdx, 1);
                }
                if (currentActionMode !== 'delete' && newItemObj.videoLink) {
                    const existingRes = allResources.find(r => r && r.type === 'video' && r.path === newItemObj.videoLink);
                    if (existingRes) existingRes.name = newItemObj.name || existingRes.name;
                    else allResources.push({ type: 'video', name: newItemObj.name || 'Video đào tạo', path: newItemObj.videoLink });
                }
            }

            renderList(pdfFiles);
            filterTdsMsds();
            renderMediaUI();
            renderQuizList();
            renderReportList();

            // --- BẮT ĐẦU GHI NHẬN LỊCH SỬ THAO TÁC THÔNG MINH (SONG NGỮ) ---
            const now = new Date();
            const timeStr = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;

            let actionType = currentActionMode === 'add' ? 'THÊM MỚI' : (currentActionMode === 'edit' ? 'CẬP NHẬT' : 'XÓA');
            let moduleName = currentQuickTab.toUpperCase();
            if (currentQuickTab === 'col5') moduleName = document.getElementById('qe-col5-type').value.toUpperCase();

            let itemNameToLog = { vi: "Mục không xác định", en: "Unknown Item" };
            // LƯU Ý: detailsLog bây giờ là một Object chứa cả 2 ngôn ngữ
            let detailsLog = { vi: "", en: "" };

            if (currentActionMode === 'delete') {
                const selectEl = document.getElementById('qe-item-select');
                let delVi = selectEl && selectEl.selectedIndex > 0 ? selectEl.options[selectEl.selectedIndex].text : "Mục đã xóa";
                let delEn = delVi;
                if (typeof oldItemForLog === 'object' && oldItemForLog) {
                    delVi = oldItemForLog.vi || oldItemForLog.name || delVi;
                    delEn = oldItemForLog.en || oldItemForLog.name || oldItemForLog.vi || delVi;
                }
                itemNameToLog = { vi: delVi, en: delEn };
                detailsLog = { vi: "Đã xóa dữ liệu này", en: "Deleted this data" };

            } else if (currentActionMode === 'add') {
                itemNameToLog = {
                    vi: (newItemObj && (newItemObj.vi || newItemObj.name)) || "Dữ liệu mới",
                    en: (newItemObj && (newItemObj.en || (newItemObj.name && newItemObj.vi && newItemObj.name !== newItemObj.vi ? newItemObj.name : null) || newItemObj.vi || newItemObj.name)) || "New Data"
                };
                if (currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'employee') {
                    detailsLog.vi = `Tạo mới Hồ sơ NV: Mã ${newItemObj.empId} | Line: ${newItemObj.line || 'Chưa phân chuyền'}`;
                    detailsLog.en = `New Profile: ID ${newItemObj.empId} | Line: ${newItemObj.line || 'None'}`;
                } else if (currentQuickTab === 'account') {
                    // DÁN THÊM CHO ACCOUNT
                    detailsLog.vi = `Tạo tài khoản ${newItemObj.role === 'admin' ? 'Quản trị viên' : 'Quản lý xưởng'}: ${newItemObj.id}`;
                    detailsLog.en = `Created ${newItemObj.role} account: ${newItemObj.id}`;
                } else {
                    detailsLog.vi = `Tạo mới URL: ${newItemObj.path || 'N/A'}`;
                    detailsLog.en = `New URL: ${newItemObj.path || 'N/A'}`;
                }

            } else if (currentActionMode === 'edit') {
                itemNameToLog = {
                    vi: (newItemObj && (newItemObj.vi || newItemObj.name)) || "Dữ liệu cập nhật",
                    en: (newItemObj && (newItemObj.en || (newItemObj.name && newItemObj.vi && newItemObj.name !== newItemObj.vi ? newItemObj.name : null) || newItemObj.vi || newItemObj.name)) || "Updated Data"
                };
                let changesVi = [];
                let changesEn = [];

                if (currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'employee') {
                    if (oldItemForLog.department !== newItemObj.department) {
                        changesVi.push(`Đổi BP ➜ ${newItemObj.department || 'Trống'}`);
                        changesEn.push(`Dept ➜ ${newItemObj.department || 'None'}`);
                    }
                    if (oldItemForLog.line !== newItemObj.line) {
                        changesVi.push(`Đổi Line ➜ ${newItemObj.line || 'Trống'}`);
                        changesEn.push(`Line ➜ ${newItemObj.line || 'None'}`);
                    }
                    if (!!oldItemForLog.resigned !== !!newItemObj.resigned) {
                        changesVi.push(newItemObj.resigned ? 'Đánh dấu Đã nghỉ việc' : 'Bỏ đánh dấu Đã nghỉ việc');
                        changesEn.push(newItemObj.resigned ? 'Marked as Resigned' : 'Unmarked Resigned');
                    }
                    // Theo dõi thay đổi Họ tên / Giới tính / Ngày sinh / Ngày vào làm — trước đây hoàn
                    // toàn không có, nên sửa các trường này luôn báo "Không phát hiện thay đổi" dù dữ
                    // liệu đã lưu đúng (VD đổi giới tính không hề hiện trong Nhật Ký Hệ Thống).
                    if (oldItemForLog.name !== newItemObj.name) {
                        changesVi.push(`Đổi Họ tên ➜ ${newItemObj.name || 'Trống'}`);
                        changesEn.push(`Name ➜ ${newItemObj.name || 'None'}`);
                    }
                    if ((oldItemForLog.gender || 'Nam') !== (newItemObj.gender || 'Nam')) {
                        const genderEnMap = { 'Nam': 'Male', 'Nữ': 'Female', 'Khác': 'Other' };
                        changesVi.push(`Đổi Giới tính ➜ ${newItemObj.gender || 'Nam'}`);
                        changesEn.push(`Gender ➜ ${genderEnMap[newItemObj.gender] || 'Male'}`);
                    }
                    if ((oldItemForLog.dob || '') !== (newItemObj.dob || '')) {
                        changesVi.push(`Đổi Ngày sinh ➜ ${newItemObj.dob || 'Trống'}`);
                        changesEn.push(`DOB ➜ ${newItemObj.dob || 'None'}`);
                    }
                    if ((oldItemForLog.year || '') !== (newItemObj.year || '')) {
                        changesVi.push(`Đổi Ngày vào làm ➜ ${newItemObj.year || 'Trống'}`);
                        changesEn.push(`Start Date ➜ ${newItemObj.year || 'None'}`);
                    }
                    // BẮT ĐẦU DÁN THÊM: Theo dõi thay đổi Chức vụ (Hỗ trợ song ngữ)
                    let oldPos = oldItemForLog.position || 'Công Nhân'; // Lấy chức vụ cũ (nếu trống mặc định là Công Nhân)
                    let newPos = newItemObj.position || 'Công Nhân';   // Lấy chức vụ mới

                    if (oldPos !== newPos) {
                        // 1. Thêm vào mảng lịch sử Tiếng Việt
                        changesVi.push(`Đổi Chức vụ ➜ ${newPos}`);

                        // 2. Chuyển đổi sang Tiếng Anh để thêm vào mảng lịch sử Tiếng Anh
                        let newPosEn = newPos;
                        if (newPos === 'Công Nhân') newPosEn = 'Worker';
                        else if (newPos === 'Nhóm Trưởng') newPosEn = 'Team Leader';
                        else if (newPos === 'Quản Đốc') newPosEn = 'Foreman';

                        changesEn.push(`Role ➜ ${newPosEn}`);
                    }
                    // KẾT THÚC DÁN THÊM

                    // Theo dõi thay đổi Bậc lương — lưu riêng ngoài newItemObj (xem employeePayGrades ở
                    // trên) nên phải so sánh thủ công ở đây, không nằm trong diff oldItemForLog/newItemObj.
                    if ((window._qePayGradeOld || '') !== (window._qePayGradeNew || '')) {
                        changesVi.push(`Đổi Bậc lương ➜ ${window._qePayGradeNew || 'Trống'}`);
                        changesEn.push(`Pay Grade ➜ ${window._qePayGradeNew || 'None'}`);
                    }

                    // Kỹ năng "đang chờ" (chỉ mới nhập LT hoặc chỉ mới nhập TH) — gom từ
                    // window._qePendingSkillChangesVi/En (xem giải thích ở đầu submitQuickEntry), vì
                    // phần này KHÔNG nằm trong employee.customSkills nên không lọt vào diff phía trên.
                    if (window._qePendingSkillChangesVi && window._qePendingSkillChangesVi.length > 0) {
                        changesVi.push(...window._qePendingSkillChangesVi);
                        changesEn.push(...window._qePendingSkillChangesEn);
                    }

                    // Khi để trống ô Avatar, hệ thống tự sinh link ui-avatars.com với màu nền NGẪU NHIÊN
                    // (background=random) — khác nhau ở MỖI lần lưu dù admin không hề đụng tới avatar. So
                    // trực tiếp 2 link này sẽ báo "đổi ảnh" ở MỌI lần lưu; coi cả 2 dạng tự sinh là "không
                    // có ảnh riêng" trước khi so sánh để chỉ bắt đúng lúc admin thật sự đổi ảnh.
                    const isAutoAvatar = (url) => (url || '').includes('ui-avatars.com');
                    const oldAvatarNorm = isAutoAvatar(oldItemForLog.avatar) ? '' : (oldItemForLog.avatar || '');
                    const newAvatarNorm = isAutoAvatar(newItemObj.avatar) ? '' : (newItemObj.avatar || '');
                    if (oldAvatarNorm !== newAvatarNorm) {
                        changesVi.push(`Đổi Ảnh đại diện`);
                        changesEn.push(`Avatar changed`);
                    }

                    // ĐÃ SỬA: Theo dõi cả điểm số VÀ ngày tháng cấp chứng chỉ
                    const coreSkills = ['lamination', 'gelcoat', 'bonding', 'assembly', 'fitout', 'timber', 'plumbing', 'fabric', 'maintenance'];
                    const dateFields = ['lamDate', 'gelDate', 'bonDate', 'assDate', 'fitDate', 'timDate', 'pluDate', 'fabDate', 'maiDate'];

                    let scoreChanged = false;
                    coreSkills.forEach(sk => {
                        if (JSON.stringify(oldItemForLog[sk]) !== JSON.stringify(newItemObj[sk])) scoreChanged = true;
                    });
                    if (scoreChanged) {
                        changesVi.push("Sửa điểm môn tiêu chuẩn");
                        changesEn.push("Edited core skill scores");
                    }

                    let dateChanged = false;
                    dateFields.forEach(df => {
                        if (oldItemForLog[df] !== newItemObj[df]) dateChanged = true;
                    });
                    if (dateChanged) {
                        changesVi.push("Sửa ngày cấp chứng chỉ");
                        changesEn.push("Edited cert dates");
                    }

                    let oldCustomNames = (oldItemForLog.customSkills || []).map(c => c.label);
                    let newCustomNames = (newItemObj.customSkills || []).map(c => c.label);

                    let addedSkills = newCustomNames.filter(n => !oldCustomNames.includes(n));
                    let removedSkills = oldCustomNames.filter(n => !newCustomNames.includes(n));

                    if (addedSkills.length > 0) {
                        changesVi.push(`+ Thêm môn: ${addedSkills.join(', ')}`);
                        changesEn.push(`+ Added skill: ${addedSkills.join(', ')}`);
                    }
                    if (removedSkills.length > 0) {
                        changesVi.push(`- Xóa môn: ${removedSkills.join(', ')}`);
                        changesEn.push(`- Removed skill: ${removedSkills.join(', ')}`);
                    }

                    // So sánh CHỈ các field thật sự có ý nghĩa (tên/điểm/ngày) — không so JSON.stringify
                    // thô của cả object, vì customSkillsData luôn được dựng lại MỚI HOÀN TOÀN từ form mỗi
                    // lần lưu (kèm labelVi/labelEn/code/demeritPoints/demeritHistory...) trong khi dữ liệu
                    // tải về từ server chỉ giữ đúng {label,val,date} (đã kiểm chứng backend lược bớt MỌI
                    // field khác, kể cả "code") — 2 hình dạng object khác nhau dù giá trị điểm/ngày không
                    // hề đổi, khiến MỌI lần lưu đều bị báo nhầm "Sửa điểm Kỹ năng Tùy biến" kể cả khi chỉ
                    // sửa Bậc lương/Bộ phận... KHÔNG được thêm "code" vào đây vì lý do tương tự: dữ liệu cũ
                    // tải từ server luôn thiếu code (bị lược), còn dữ liệu mới dựng lại từ form luôn tự dò
                    // ra code qua WI lookup — sẽ lệch nhau ở MỌI kỹ năng có liên kết WI dù không đổi gì.
                    const normalizeSkillsForLog = (skills) => (skills || []).map(cs => ({
                        label: cs.label || '',
                        theory: (cs.val && cs.val.theory !== undefined) ? Number(cs.val.theory) : null,
                        practice: (cs.val && cs.val.practice !== undefined) ? Number(cs.val.practice) : null,
                        date: cs.date || ''
                    })).sort((a, b) => a.label.localeCompare(b.label));
                    if (addedSkills.length === 0 && removedSkills.length === 0 &&
                        JSON.stringify(normalizeSkillsForLog(oldItemForLog.customSkills)) !== JSON.stringify(normalizeSkillsForLog(newItemObj.customSkills))) {
                        changesVi.push("Sửa điểm Kỹ năng Tùy biến");
                        changesEn.push("Edited custom skill scores");
                    }

                    // So sánh riêng các entry VẮNG MẶT (ABSENT) trong history — loại entry này KHÔNG
                    // nằm trong customSkills (xem submitQuickEntry) nên hoàn toàn không được bắt bởi phần
                    // so sánh customSkills ở trên. Thiếu đoạn này khiến việc cập nhật lý do vắng mặt luôn
                    // bị báo "Không phát hiện thay đổi" dù dữ liệu đã lưu đúng.
                    const oldAbsences = (oldItemForLog.history || []).filter(h => h && h.result === 'ABSENT');
                    const newAbsences = (newItemObj.history || []).filter(h => h && h.result === 'ABSENT');
                    newAbsences.forEach(newH => {
                        const oldH = oldAbsences.find(h => h.date === newH.date && h.courseVi === newH.courseVi);
                        const oldReason = oldH ? (oldH.reasonVi || oldH.reasonEn || oldH.reason || '') : null;
                        const newReason = newH.reasonVi || newH.reasonEn || newH.reason || '';
                        if (oldH === undefined) {
                            changesVi.push(`+ Ghi nhận vắng mặt: ${newH.courseVi || ''}`);
                            changesEn.push(`+ Absence recorded: ${newH.courseEn || ''}`);
                        } else if (oldReason !== newReason) {
                            changesVi.push(`Cập nhật lý do vắng mặt (${newH.courseVi || ''})`);
                            changesEn.push(`Updated absence reason (${newH.courseEn || ''})`);
                        }
                    });
                } else if (currentQuickTab === 'account') {
                    // DÁN THÊM CHO ACCOUNT
                    if (oldItemForLog.pass !== newItemObj.pass) { changesVi.push("Đổi mật khẩu"); changesEn.push("Changed password"); }
                    if (oldItemForLog.role !== newItemObj.role) { changesVi.push(`Đổi quyền ➜ ${newItemObj.role}`); changesEn.push(`Role ➜ ${newItemObj.role}`); }
                    if (oldItemForLog.department !== newItemObj.department) { changesVi.push("Đổi BP quản lý"); changesEn.push("Changed manage dept"); }
                } else if (currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'report') {
                    // Báo cáo (Cột 5): trước đây rơi vào nhánh else bên dưới, chỉ so path/vi/name — nên
                    // sửa riêng videoLink/quizImage/date (không đụng tới path/mainImage) luôn bị báo
                    // "Không phát hiện thay đổi" dù đã lưu đúng (VD chỉ thêm link YouTube).
                    if ((oldItemForLog.name || '') !== (newItemObj.name || '')) {
                        changesVi.push(`Đổi tên khóa đào tạo ➜ ${newItemObj.name || 'Trống'}`);
                        changesEn.push(`Course name ➜ ${newItemObj.name || 'None'}`);
                    }
                    if ((oldItemForLog.date || '') !== (newItemObj.date || '')) {
                        changesVi.push(`Đổi ngày ➜ ${newItemObj.date || 'Trống'}`);
                        changesEn.push(`Date ➜ ${newItemObj.date || 'None'}`);
                    }
                    if ((oldItemForLog.mainImage || oldItemForLog.path || '') !== (newItemObj.mainImage || newItemObj.path || '')) {
                        changesVi.push("Đã sửa Ảnh/PDF báo cáo"); changesEn.push("Edited report image/PDF");
                    }
                    if ((oldItemForLog.quizImage || '') !== (newItemObj.quizImage || '')) {
                        changesVi.push("Đã sửa Ảnh Quiz"); changesEn.push("Edited quiz image");
                    }
                    if ((oldItemForLog.videoLink || '') !== (newItemObj.videoLink || '')) {
                        changesVi.push("Đã sửa Link Video"); changesEn.push("Edited video link");
                    }
                } else if (currentQuickTab === 'wi') {
                    // Quy trình WI (Cột 1): so sánh riêng để bắt được việc lên Phiên bản/ghi Lý do thay
                    // đổi — trước đây rơi vào nhánh else chung bên dưới, chỉ so path/vi nên trường hợp
                    // đổi Phiên bản mà KHÔNG đụng link/tên (VD file PDF được cập nhật đè lên cùng link
                    // Sharepoint cũ) sẽ luôn báo "Không phát hiện thay đổi" và HỦY LƯU mất luôn lần lên
                    // phiên bản đó — đúng lỗi thật đã gặp với báo cáo/vắng mặt trước đây.
                    if (oldItemForLog.path !== newItemObj.path) {
                        changesVi.push("Đã sửa Link tài liệu"); changesEn.push("Edited document link");
                    }
                    if (oldItemForLog.vi !== newItemObj.vi) {
                        changesVi.push(`Đổi tên (VN) ➜ ${newItemObj.vi || 'Trống'}`); changesEn.push(`Name (VN) ➜ ${newItemObj.vi || 'None'}`);
                    }
                    if (oldItemForLog.en !== newItemObj.en) {
                        changesVi.push(`Đổi tên (EN) ➜ ${newItemObj.en || 'Trống'}`); changesEn.push(`Name (EN) ➜ ${newItemObj.en || 'None'}`);
                    }
                    if ((oldItemForLog.category || oldItemForLog.dept || '') !== (newItemObj.category || newItemObj.dept || '')) {
                        changesVi.push(`Đổi Phân loại/Dây chuyền ➜ ${newItemObj.category || ''}`); changesEn.push(`Classification/Line ➜ ${newItemObj.category || ''}`);
                    }
                    // So sánh theo ĐỘ DÀI lịch sử phiên bản (không phải chuỗi revision) — vì admin có
                    // thể ghi lại lý do mà giữ nguyên số phiên bản cũ (VD chỉ sửa lỗi chính tả nhỏ),
                    // khi đó oldItem.revision === newItem.revision nhưng vẫn có 1 lượt sửa thật sự cần
                    // được ghi nhận (đã ép buộc bắt buộc nhập Lý do ở trên nên lịch sử luôn dài thêm 1).
                    const oldHistLen = (oldItemForLog.revisionHistory || []).length;
                    const newHistLen = (newItemObj.revisionHistory || []).length;
                    if (newHistLen > oldHistLen) {
                        const latestReason = (newItemObj.revisionHistory && newItemObj.revisionHistory[0] && newItemObj.revisionHistory[0].reason) || '';
                        changesVi.push(`Lên phiên bản ${newItemObj.revision || ''}${latestReason ? ` — Lý do: ${latestReason}` : ''}`);
                        changesEn.push(`Revised to ${newItemObj.revision || ''}${latestReason ? ` — Reason: ${latestReason}` : ''}`);
                    }
                } else {
                    if (oldItemForLog.path !== newItemObj.path) {
                        changesVi.push("Đã sửa URL"); changesEn.push("Edited URL");
                    }
                    if (oldItemForLog.vi !== newItemObj.vi || oldItemForLog.name !== newItemObj.name) {
                        changesVi.push("Đã sửa tên hiển thị"); changesEn.push("Edited display name");
                    }
                }

                detailsLog.vi = changesVi.length > 0 ? changesVi.join(' | ') : "Không phát hiện thay đổi";
                detailsLog.en = changesEn.length > 0 ? changesEn.join(' | ') : "No changes detected";

                // KHÔNG có thay đổi thật sự nào -> dừng lại ở đây, không tạo dòng log/đẩy lên server/bắn
                // Telegram. Trước đây cứ mở form Sửa rồi bấm Lưu (kể cả không đụng gì) vẫn tạo 1 dòng
                // "Không phát hiện thay đổi" trong Nhật Ký Hệ Thống + gửi Telegram, gây ngập log vô nghĩa.
                if (changesVi.length === 0 && changesEn.length === 0) {
                    alert(currentLang === 'vi' ? "Không có thay đổi nào để lưu." : "No changes to save.");
                    return;
                }
            }

            // Đảm bảo itemNameToLog là string chuẩn trước khi ghi vào log
            if (typeof itemNameToLog === 'object' && itemNameToLog !== null) {
                itemNameToLog = itemNameToLog.vi || itemNameToLog.en || itemNameToLog.name || itemNameToLog.id || String(itemNameToLog);
            }

            // Đẩy vào mảng lịch sử tổng của hệ thống
            adminActionLogs.unshift({
                time: timeStr,
                timestamp: now.getTime(),
                action: actionType,
                module: moduleName,
                item: itemNameToLog,
                details: detailsLog
            });

            // ===============================================
            // THÊM: ĐẨY DỮ LIỆU LÊN GOOGLE SHEETS
            // ===============================================
            const submitBtn = document.getElementById('submit-qe-btn');
            const originalHtml = submitBtn.innerHTML;
            submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Đang lưu lên Cloud...`;
            submitBtn.disabled = true;
            lucide.createIcons();
            try {
                // Nhân viên (thêm/sửa/xoá) đi qua đường lưu-riêng-1-nhân-viên (granular save,
                // 2026-09-23) — 2 admin sửa 2 nhân viên khác nhau không còn xung đột giả. Mọi tab
                // khác (WI/TDS/media/quiz/report/account) giữ nguyên đường full-replace cũ.
                if (isEmployeeType && currentActionMode === 'delete') {
                    if (deletedEmpInfo) {
                        await deleteSingleEmployeeRemote(deletedEmpInfo.empId, deletedEmpInfo._v, adminActionLogs[0]);
                    }
                } else if (isEmployeeType) {
                    await syncSingleEmployee(newItemObj.empId, { logEntry: adminActionLogs[0] });
                } else {
                    await syncDatabaseToCloud();
                }

                // CHỈ gửi Telegram SAU KHI lưu server thành công — nếu gửi trước (như cũ), lần bị
                // chặn do xung đột (F5 lại rồi nhập lại) vẫn bắn cảnh báo, gây báo trùng 2 lần cho
                // đúng 1 lần lưu thực sự.
                sendSystemLogAlert(adminActionLogs[0]);

                // Render lại toàn bộ giao diện
                renderList(pdfFiles);
                filterTdsMsds();
                renderMediaUI();
                renderQuizList();
                renderReportList();
                renderEmployeeList();
                updateAnnouncement();
                initNotifications();
                updateRetrainAlerts();

                // Ép hệ thống quét lại năng lực và bắn thông báo ngay lập tức
                checkAndSendExpiryAlerts(true);

                if (currentActionMode !== 'add') {
                    populateItemDropdown();
                } else {
                    clearQuickEntryForm();
                }

                alert(successMsg + (currentLang === 'vi' ? " Đã đồng bộ lên máy chủ." : " Synced to cloud."));

            } catch (error) {
                // BỘ CATCH DUY NHẤT (ĐÃ GỘP VÀ XÓA LỖI LẶP)
                console.error("Lỗi lưu dữ liệu:", error);
                if (error && error.isConflict) {
                    // XUNG ĐỘT PHIÊN BẢN: có người/tab khác đã lưu đè sau khi trang này tải dữ liệu.
                    // KHÔNG xóa form / KHÔNG load lại dropdown ở đây — để người dùng còn cơ hội copy
                    // lại nội dung đang nhập trước khi tự tải lại trang (tránh vừa mất dữ liệu người
                    // kia lưu, vừa mất luôn nội dung đang nhập dở của chính mình).
                    // Từ 2026-09-23: nếu là lưu-riêng-1-nhân-viên (error.empId có giá trị), báo rõ là
                    // xung đột ở NHÂN VIÊN đó, không phải toàn hệ thống — vì giờ 2 nhân viên khác nhau
                    // không còn xung đột nhau nữa, chỉ đúng người/nhân viên đó mới có thể xung đột.
                    if (error.empId) {
                        alert(currentLang === 'vi'
                            ? `⚠️ XUNG ĐỘT DỮ LIỆU: Nhân viên "${error.empId}" vừa được người khác lưu thay đổi trong lúc bạn đang chỉnh sửa.\n\nĐể tránh ghi đè mất dữ liệu của họ, thay đổi của bạn CHƯA được lưu. Vui lòng tải lại trang (F5) rồi nhập lại.`
                            : `⚠️ DATA CONFLICT: Employee "${error.empId}" was just saved by someone else while you were editing.\n\nTo avoid overwriting their data, your changes were NOT saved. Please reload the page (F5) and re-enter your changes.`);
                    } else {
                        alert(currentLang === 'vi'
                            ? '⚠️ XUNG ĐỘT DỮ LIỆU: Có người khác vừa lưu thay đổi trên hệ thống trong lúc bạn đang chỉnh sửa.\n\nĐể tránh ghi đè mất dữ liệu của họ, thay đổi của bạn CHƯA được lưu. Vui lòng tải lại trang (F5) rồi nhập lại.'
                            : '⚠️ DATA CONFLICT: Someone else just saved changes while you were editing.\n\nTo avoid overwriting their data, your changes were NOT saved. Please reload the page (F5) and re-enter your changes.');
                    }
                } else {
                    if (currentActionMode !== 'add') {
                        populateItemDropdown();
                    } else {
                        clearQuickEntryForm();
                    }
                    alert(currentLang === 'vi' ? "Lưu máy chủ thất bại, nhưng đã lưu tạm trên máy hiện tại!" : "Cloud sync failed!");
                }

            } finally {
                submitBtn.innerHTML = originalHtml;
                submitBtn.disabled = false;
                lucide.createIcons();
            }
        }


        function openImageModal(imgSrc, actionType = "", label = "") {
            if (imgSrc && (imgSrc.toLowerCase().includes('.pdf') || imgSrc.includes('drive.google.com') || imgSrc.includes('sharepoint.com') || imgSrc.includes('docs.google.com'))) {
                openDocumentModal(imgSrc, actionType || 'VIEW_REPORT', label);
                return;
            }
            // Tạo mã QR động từ link ảnh để công nhân quét xem trên điện thoại cá nhân
            const _imgQR = document.getElementById('imageModalQR');
            if (_imgQR) {
                const _imgQrUrl = buildQrTrackUrl(imgSrc, actionType || 'VIEW_INFOGRAPHIC', label);
                _imgQR.src = 'img/zalo-qr.jpg?d=' + encodeURIComponent(_imgQrUrl) + '&margin=2';
                _imgQR.dataset.copyUrl = _imgQrUrl; // LƯU LINK CHO NÚT COPY DƯỚI MÃ QR
            }

            // Ghi nhận tracking lên Grafana nếu được truyền loại hành động cụ thể
            // (VD: VIEW_REPORT cho ảnh Báo cáo đào tạo, VIEW_QUIZ_RESULT cho ảnh Kết quả Quiz)
            if (actionType) trackAcmeAction(actionType, label || imgSrc);
            const modal = document.getElementById('imageModal');
            if (modal) {
                modal.style.zIndex = '99999';
                modal.style.position = 'fixed';
            }
            const modalImg = document.getElementById('modalImg');
            modalImg.onerror = function () {
                this.onerror = null;
                closeImageModal();
                if (imgSrc && imgSrc !== window.location.href && imgSrc !== '') {
                    openDocumentModal(imgSrc, actionType || 'VIEW_DOCUMENT', label || 'Tài liệu / PDF');
                }
            };
            modalImg.src = imgSrc;
            if (modal) modal.classList.remove('hidden');
            // Luôn bắt đầu với khung QR thu gọn (chỉ hiện nút bấm)
            const _qbox = document.getElementById('imageQrBox');
            if (_qbox) _qbox.classList.add('hidden');
            // Render icon smartphone trong khung QR (hàm này trước đây chưa gọi lucide)
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // ==========================================
        // TÍNH NĂNG TẢI DỮ LIỆU THÀNH FILE EXCEL VỀ MÁY
        // ==========================================
        function exportBackupToExcel() {
            // Kiểm tra xem thư viện đã load thành công chưa
            if (typeof XLSX === 'undefined') {
                alert(currentLang === 'vi' ? "Thư viện Excel chưa được tải. Vui lòng kiểm tra mạng!" : "Excel library not loaded. Check network!");
                return;
            }

            // Đổi giao diện nút thành đang tải
            const btn = document.getElementById('btnExportExcel');
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-3 h-3 animate-spin"></i> <span data-vi="Đang tạo file..." data-en="Generating...">Đang tạo file...</span>`;
            if (typeof lucide !== 'undefined') lucide.createIcons();

            setTimeout(() => {
                try {
                    // Tạo một Workbook (File Excel) mới
                    const wb = XLSX.utils.book_new();

                    // 1. XỬ LÝ SHEET NHÂN SỰ
                    // --- BƯỚC THÊM: Quét tìm tất cả các Kỹ năng tùy biến đang có trong toàn xưởng ---
                    let allCustomSkills = [];
                    employeeList.forEach(emp => {
                        if (emp.customSkills && Array.isArray(emp.customSkills)) {
                            emp.customSkills.forEach(cs => {
                                if (!allCustomSkills.includes(cs.label)) {
                                    allCustomSkills.push(cs.label);
                                }
                            });
                        }
                    });

                    const empData = employeeList.map(emp => {
                        let row = {
                            "Mã NV": emp.empId || "",
                            "Họ Tên": emp.name || "",
                            "Chức vụ": emp.position || "Công Nhân",
                            "Giới tính": emp.gender || "Nam",
                            "Ngày sinh": emp.dob || "",
                            "Bộ phận": emp.department || "",
                            "Line/Chuyền": emp.line || "",
                            "Ngày vào làm": emp.year || "",
                            "Thâm niên": calculateTenureText(emp.year, 'vi')
                        };

                        // Hàm phụ để quy đổi điểm số thành số thập phân trong Excel
                        const getScore = (val) => {
                            if (typeof val === 'object' && val !== null) return (val.theory + val.practice) / 2;
                            if (val === 'PASS') return 9;
                            if (val === 'FAIL') return 4;
                            return 'N/A';
                        };

                        // Ghi điểm các kỹ năng tiêu chuẩn
                        row["Lamination"] = getScore(emp.lamination);
                        row["Gelcoat"] = getScore(emp.gelcoat);
                        row["Bonding"] = getScore(emp.bonding);
                        row["Assembly"] = getScore(emp.assembly);
                        row["FitOut"] = getScore(emp.fitout);
                        row["Timber"] = getScore(emp.timber);
                        row["Plumbing"] = getScore(emp.plumbing);
                        row["Fabric"] = getScore(emp.fabric);
                        row["Maintenance"] = getScore(emp.maintenance);

                        // --- GHI ĐIỂM CÁC KỸ NĂNG TÙY BIẾN ĐÃ QUÉT ĐƯỢC ---
                        allCustomSkills.forEach(skillName => {
                            let foundSkill = null;
                            if (emp.customSkills) {
                                foundSkill = emp.customSkills.find(cs => cs.label === skillName);
                            }
                            // Nếu nhân viên có học môn này thì lấy điểm, nếu không học thì để N/A
                            row[skillName] = foundSkill ? getScore(foundSkill.val) : 'N/A';
                        });

                        return row;
                    });
                    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(empData), "Nhan_Su");

                    // 2. XỬ LÝ SHEET TÀI LIỆU HƯỚNG DẪN (WI)
                    const wiData = pdfFiles.map(file => ({ "Tên (Tiếng Việt)": file.vi, "Tên (Tiếng Anh)": file.en, "Đường Link": file.path }));
                    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wiData), "Huong_Dan_Cong_Viec");

                    // 3. XỬ LÝ SHEET HÓA CHẤT (TDS/MSDS)
                    const tdsData = tdsMsdsFiles.map(file => ({ "Loại": file.type, "Danh mục": file.category, "Tên (Tiếng Việt)": file.vi, "Tên (Tiếng Anh)": file.en, "Đường Link": file.path }));
                    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(tdsData), "Hoa_Chat_TDS_MSDS");

                    // 4. XỬ LÝ SHEET LỊCH SỬ HỆ THỐNG (Rất quan trọng cho việc tra cứu log)
                    const logData = adminActionLogs
                        .filter(log => log && log.id !== '_WTP_META_' && log.id !== '_VISIT_META_' && log.module !== '_SYSTEM_META_' && log.item !== '_WEEKLY_TRAINING_' && log.item !== '_DAILY_VISITS_')
                        .map(log => {
                            let chiTiet = "";
                            if (typeof log.details === 'object' && log.details !== null) {
                                chiTiet = log.details[currentLang] || log.details.vi || log.details.en || "";
                            } else { chiTiet = log.details || ""; }

                            let doiTuong = getLogItemDisplay(log.item, currentLang);
                            if (typeof doiTuong !== 'string') doiTuong = String(doiTuong || '-');

                            return { "Thời gian": log.time, "Thao tác": log.action, "Phân lớp": log.module, "Đối tượng": doiTuong, "Chi tiết": chiTiet };
                        });
                    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(logData), "Lich_Su_He_Thong");

                    // Lấy ngày giờ hiện tại để đặt tên file
                    const dateObj = new Date();
                    const dateStr = `${("0" + dateObj.getDate()).slice(-2)}-${("0" + (dateObj.getMonth() + 1)).slice(-2)}-${dateObj.getFullYear()}`;
                    const timeStr = `${("0" + dateObj.getHours()).slice(-2)}h${("0" + dateObj.getMinutes()).slice(-2)}`;

                    // TẢI FILE XUỐNG MÁY TÍNH
                    XLSX.writeFile(wb, `Acme_Backup_Data_${dateStr}_${timeStr}.xlsx`);

                } catch (error) {
                    console.error("Lỗi xuất Excel:", error);
                    alert("Có lỗi xảy ra khi tạo file Excel!");
                } finally {
                    // Trả lại trạng thái nút
                    btn.innerHTML = originalHtml;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                }
            }, 500); // Đợi 0.5s để hiệu ứng xoay xoay kịp hiển thị
        }

        // =========================================================================
        // XUẤT BÁO CÁO NĂNG LỰC (Tra Cứu Năng Lực > Overflow Menu) RA EXCEL
        // Chỉ hiện với tài khoản demoadmin (xem toggleSkillsMenu trong toolbox-talk-bulletin.js)
        // =========================================================================

        function openExcelExportModal() {
            const modal = document.getElementById('excelExportModal');
            if (!modal) return;
            excelExport_setFilterType('all');
            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeExcelExportModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('excelExportModal').classList.add('hidden');
            }
        }

        function excelExport_setFilterType(type) {
            window._excelExportFilterType = type;
            const tabMap = { all: 'excelExportTabAll', line: 'excelExportTabLine', dept: 'excelExportTabDept' };
            Object.keys(tabMap).forEach(t => {
                const tab = document.getElementById(tabMap[t]);
                if (!tab) return;
                tab.className = 'excel-export-tab py-1.5 rounded-md text-xs font-bold transition-all ' +
                    (t === type ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700');
            });

            const sel = document.getElementById('excelExportFilterValueSelect');
            if (type === 'all') {
                sel.classList.add('hidden');
            } else {
                sel.classList.remove('hidden');
                const values = type === 'line'
                    ? [...new Set((employeeList || []).map(e => e.line).filter(Boolean))].sort()
                    : [...new Set((employeeList || []).map(e => e.department).filter(Boolean))].sort();
                sel.innerHTML = values.map(v => `<option value="${String(v).replace(/"/g, '&quot;')}">${v}</option>`).join('');
            }
            excelExport_updateSummary();
        }

        function excelExport_getFilteredEmployees() {
            const type = window._excelExportFilterType || 'all';
            if (type === 'line') {
                const v = document.getElementById('excelExportFilterValueSelect').value;
                return (employeeList || []).filter(e => e.line === v);
            }
            if (type === 'dept') {
                const v = document.getElementById('excelExportFilterValueSelect').value;
                return (employeeList || []).filter(e => e.department === v);
            }
            return (employeeList || []).slice();
        }

        function excelExport_updateSummary() {
            const isVi = currentLang === 'vi';
            const count = excelExport_getFilteredEmployees().length;
            const el = document.getElementById('excelExportSummaryText');
            if (el) el.textContent = isVi ? `Sẽ xuất ${count} nhân viên.` : `Will export ${count} employees.`;
        }

        // dailySchedules nằm lồng trong weeklyTrainingProgram.schedule.dailySchedules (đã xác minh ở
        // notifications-wi-list.js) — dò cả 2 dạng cấu trúc (phẳng lẫn lồng) để chắc chắn không lặp lại
        // lỗi đọc sai đường dẫn đã gặp trước đó.
        function _excelExport_getFlatDailySchedules() {
            const wtp = (typeof weeklyTrainingProgram !== 'undefined') ? weeklyTrainingProgram : null;
            if (!wtp || typeof wtp !== 'object') return [];
            if (Array.isArray(wtp.dailySchedules)) return wtp.dailySchedules;
            if (wtp.schedule && typeof wtp.schedule === 'object' && Array.isArray(wtp.schedule.dailySchedules)) return wtp.schedule.dailySchedules;
            return [];
        }

        // "16:00 - 17:20" -> 80 (phút). Trả về null nếu không đọc được định dạng giờ.
        function _excelExport_parseSlotDurationMinutes(slotTime) {
            if (!slotTime || typeof slotTime !== 'string') return null;
            const m = slotTime.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
            if (!m) return null;
            const startMin = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
            let endMin = parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
            if (endMin < startMin) endMin += 24 * 60; // buổi học qua nửa đêm (hiếm) — phòng hờ
            return endMin - startMin;
        }

        // Bảng tra "mã quy trình + ngày dạy (DD/MM/YYYY)" -> số phút của buổi học hôm đó — dựng 1 lần cho
        // cả lượt xuất Excel (không dựng lại cho từng dòng nhân viên) vì dailySchedules dùng chung.
        function _excelExport_buildSessionDurationLookup() {
            const map = {};
            _excelExport_getFlatDailySchedules().forEach(s => {
                if (!s || !s.dayId || !Array.isArray(s.codes)) return;
                // Field giờ học thật của dailySchedules là dateTimeVi/dateTimeEn (VD "16:00 - 17:20") —
                // slotTime chỉ là tên field giả định lúc đầu, KHÔNG tồn tại trong dữ liệu thật, khiến cột
                // thời lượng luôn trống. Giữ slotTime làm dự phòng cuối cùng phòng dữ liệu tương lai đổi tên.
                const mins = _excelExport_parseSlotDurationMinutes(s.dateTimeVi || s.dateTimeEn || s.slotTime);
                if (mins === null) return;
                s.codes.forEach(code => {
                    if (!code) return;
                    map[String(code).trim().toUpperCase() + '|' + s.dayId] = mins;
                });
            });
            return map;
        }

        // customSkills/kỹ năng mặc định lưu ngày ISO "YYYY-MM-DD"; emp.history lưu "DD/MM/YYYY" — quy
        // hết về DD/MM/YYYY để khớp với dayId của dailySchedules.
        function _excelExport_toDdMmYyyy(dateStr) {
            if (!dateStr || typeof dateStr !== 'string') return '';
            if (dateStr.includes('/')) return dateStr;
            const parts = dateStr.split('-');
            if (parts.length !== 3) return '';
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }

        // Tra thời lượng buổi học (phút) cho 1 chứng chỉ: cần khớp ĐÚNG mã quy trình WI + ngày cấp với 1
        // buổi cụ thể trong dailySchedules. Trả về '' nếu không dò ra được (chứng chỉ nhập tay không liên
        // kết quy trình nào, hoặc ngày cấp không khớp buổi nào đã lên lịch).
        function _excelExport_getDurationMinutes(durationLookup, skillLabel, skillCode, dateStr) {
            const ddmm = _excelExport_toDdMmYyyy(dateStr);
            if (!ddmm) return '';
            let code = skillCode;
            if (!code && typeof findWiLookupMatch === 'function') {
                const match = findWiLookupMatch(skillLabel);
                if (match) code = match.code;
            }
            if (!code) return '';
            const key = String(code).trim().toUpperCase() + '|' + ddmm;
            return Object.prototype.hasOwnProperty.call(durationLookup, key) ? durationLookup[key] : '';
        }

        // Gom TẤT CẢ các lần học/đào tạo lại của 1 kỹ năng trong emp.history — nếu chỉ lấy ngày cấp/điểm
        // HIỆN TẠI (customSkills[].date hoặc emp[dateKey]) thì với người bị trượt phải học lại (VD: học
        // 06/08 -> THỢ PHỤ -> "Đào tạo lại" ngày 11/08 -> THỢ CHÍNH), báo cáo sẽ chỉ thấy buổi cuối cùng
        // và tính thời lượng y hệt người đạt ngay lần đầu — sai thực tế vì họ đã tốn công 2 buổi, không
        // phải 1. Khớp theo tên môn học (bỏ tiền tố "Đánh giá "/"Đào tạo lại: ", chấp nhận cả tên VI/EN
        // qua WI liên kết) để không phụ thuộc emp.history lưu tên bằng ngôn ngữ nào.
        function _excelExport_getSkillHistoryEntries(emp, skillLabel, skillCode) {
            if (!emp || !Array.isArray(emp.history) || emp.history.length === 0) return [];
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            const acceptedNames = new Set([normFn(skillLabel)]);
            if (typeof findWiLookupMatch === 'function') {
                const m = findWiLookupMatch(skillLabel);
                if (m) {
                    if (m.labelVi) acceptedNames.add(normFn(m.labelVi));
                    if (m.labelEn) acceptedNames.add(normFn(m.labelEn));
                }
            }
            const stripCore = (raw) => (raw || '')
                .replace(/^(Đào tạo lại|Retrain)\s*:\s*/i, '')
                .replace(/^Đánh giá\s+/i, '')
                .replace(/\s+Assessment$/i, '')
                .trim();
            return emp.history
                .filter(h => h && h.date && (acceptedNames.has(normFn(stripCore(h.courseVi))) || acceptedNames.has(normFn(stripCore(h.courseEn)))))
                .map(h => ({ date: h.date, isRetrain: /^(Đào tạo lại|Retrain)\s*:/i.test(h.courseVi || h.courseEn || '') }));
        }

        // Trả về { count, totalMinutes } cho 1 kỹ năng — cộng dồn thời lượng của MỌI buổi (kể cả các lần
        // đào tạo lại), không chỉ buổi gần nhất. count > 1 tự nói lên nhân viên đã phải học lại bao nhiêu
        // lần, không cần thêm cột riêng "Đã đào tạo lại".
        function _excelExport_getSkillStats(durationLookup, emp, skillLabel, skillCode, fallbackDate) {
            let code = skillCode;
            if (!code && typeof findWiLookupMatch === 'function') {
                const m = findWiLookupMatch(skillLabel);
                if (m) code = m.code;
            }
            const entries = _excelExport_getSkillHistoryEntries(emp, skillLabel, skillCode);
            if (entries.length === 0) {
                // Không có nhật ký chi tiết (dữ liệu cũ chưa từng ghi history) — chỉ biết được 1 lần chấm
                // điểm hiện tại, dùng ngày cấp đang lưu làm dự phòng.
                const mins = code && fallbackDate ? _excelExport_getDurationMinutes(durationLookup, skillLabel, code, fallbackDate) : '';
                return { count: fallbackDate ? 1 : 0, totalMinutes: mins };
            }
            let total = 0, foundAny = false;
            entries.forEach(e => {
                const mins = code ? _excelExport_getDurationMinutes(durationLookup, skillLabel, code, e.date) : '';
                if (mins !== '') { total += mins; foundAny = true; }
            });
            return { count: entries.length, totalMinutes: foundAny ? total : '' };
        }

        // Thứ tự chức vụ trong báo cáo: Quản Đốc (FM) -> Nhóm Trưởng (TL) -> Công Nhân (Worker) -> khác.
        function _excelExport_positionRank(position) {
            const p = (position || '').trim();
            if (p === 'Quản Đốc') return 0;
            if (p === 'Nhóm Trưởng') return 1;
            if (p === 'Công Nhân' || !p) return 2;
            return 3;
        }

        async function exportCompetencyProfilesToExcel() {
            // Đã kiểm chứng: SheetJS bản miễn phí (xlsx.full.min.js) KHÔNG ghi được style ô (fill/font) dù
            // gán cell.s — cellXfs xuất ra luôn trống. Dùng ExcelJS (đã kiểm chứng ghi màu/border thành
            // công) để báo cáo có tiêu đề màu, khung kẻ rõ ràng như 1 form báo cáo chuẩn thật sự.
            if (typeof ExcelJS === 'undefined') {
                alert(currentLang === 'vi' ? "Thư viện Excel chưa được tải. Vui lòng kiểm tra mạng!" : "Excel library not loaded. Check network!");
                return;
            }
            const isVi = currentLang === 'vi';
            let filteredEmps = excelExport_getFilteredEmployees();
            if (filteredEmps.length === 0) {
                alert(isVi ? 'Không có nhân viên phù hợp bộ lọc đã chọn.' : 'No employees match the selected filter.');
                return;
            }
            // Sắp xếp: theo Bộ phận (A-Z), trong mỗi bộ phận theo cấp bậc Quản Đốc -> Nhóm Trưởng -> Công
            // Nhân, cùng cấp bậc thì theo tên A-Z — thay vì giữ nguyên thứ tự ngẫu nhiên trong employeeList.
            filteredEmps = filteredEmps.slice().sort((a, b) => {
                const deptA = a.department || '', deptB = b.department || '';
                if (deptA !== deptB) {
                    // Bộ phận trống xếp CUỐI cùng thay vì lên đầu (localeCompare coi chuỗi rỗng < mọi chữ cái).
                    if (!deptA) return 1;
                    if (!deptB) return -1;
                    return deptA.localeCompare(deptB, 'vi');
                }
                const rankDiff = _excelExport_positionRank(a.position) - _excelExport_positionRank(b.position);
                if (rankDiff !== 0) return rankDiff;
                return (a.name || '').localeCompare(b.name || '', 'vi');
            });

            const btn = document.getElementById('excelExportSubmitBtn');
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> <span>${isVi ? 'Đang tạo file...' : 'Generating...'}</span>`;
            btn.disabled = true;
            if (typeof lucide !== 'undefined') lucide.createIcons();

            try {
                const durationLookup = _excelExport_buildSessionDurationLookup();

                const defaultSkillsMeta = [
                    { key: 'lamination', dateKey: 'lamDate', label: 'Lamination' },
                    { key: 'gelcoat', dateKey: 'gelDate', label: 'Gelcoat' },
                    { key: 'bonding', dateKey: 'bonDate', label: 'Bonding' },
                    { key: 'assembly', dateKey: 'assDate', label: 'Assembly' },
                    { key: 'fitout', dateKey: 'fitDate', label: 'FitOut' },
                    { key: 'timber', dateKey: 'timDate', label: 'Timber' },
                    { key: 'plumbing', dateKey: 'pluDate', label: 'Plumbing' },
                    { key: 'fabric', dateKey: 'fabDate', label: 'Fabric' },
                    { key: 'maintenance', dateKey: 'maiDate', label: 'Maintenance' }
                ];
                // Chỉ xuất kỹ năng mặc định THỰC SỰ có ít nhất 1 người trong phạm vi đã chọn được chấm
                // điểm — tránh cột trống hoàn toàn (đồng bộ cách Bảng Xếp Hạng/Bằng Khen đã lọc).
                const activeDefaultSkills = defaultSkillsMeta.filter(sk => filteredEmps.some(e => e[sk.key] && e[sk.key] !== 'N/A'));

                // Gộp kỹ năng tùy biến theo khoá canonical (1 quy trình WI chỉ ra đúng 1 cột dù nhập
                // tên VI hay EN) — cùng cách Bảng Xếp Hạng đã dùng.
                const customSkillGroups = {};
                filteredEmps.forEach(emp => {
                    (emp.customSkills || []).forEach(cs => {
                        const key = (typeof getCustomSkillCanonicalKey === 'function') ? getCustomSkillCanonicalKey(cs) : cs.label;
                        if (key && !customSkillGroups[key]) {
                            customSkillGroups[key] = (typeof getSkillDisplayLabel === 'function') ? getSkillDisplayLabel(cs) : cs.label;
                        }
                    });
                });
                const customSkillKeys = Object.keys(customSkillGroups);

                const getScoreVal = (val) => {
                    if (typeof val === 'object' && val !== null) return Math.round(((Number(val.theory) + Number(val.practice)) / 2) * 10) / 10;
                    if (val === 'PASS') return 9;
                    if (val === 'FAIL') return 4;
                    return isVi ? 'Chưa có' : 'N/A';
                };

                const scoreLbl = isVi ? 'Điểm' : 'Score', dateLbl = isVi ? 'Ngày cấp\ngần nhất' : 'Latest\nCert Date',
                    countLbl = isVi ? 'Số buổi\nhọc' : 'Sessions', durLbl = isVi ? 'Tổng thời lượng\n(phút)' : 'Total Duration\n(min)';
                const baseHeaders = [
                    isVi ? 'STT' : 'No.', isVi ? 'Mã NV' : 'Emp ID', isVi ? 'Họ Tên' : 'Full Name',
                    isVi ? 'Giới tính' : 'Gender', isVi ? 'Ngày sinh' : 'DOB', isVi ? 'Chức vụ' : 'Position',
                    isVi ? 'Bậc lương' : 'Pay Grade',
                    isVi ? 'Bộ phận' : 'Department', isVi ? 'Line/Quản lý' : 'Line',
                    isVi ? 'Ngày vào làm' : 'Start Date', isVi ? 'Thâm niên' : 'Tenure'
                ];
                const skillGroupLabels = activeDefaultSkills.map(sk => sk.label).concat(customSkillKeys.map(k => customSkillGroups[k]));
                // "Số buổi học" > 1 tự nói lên nhân viên đã phải đào tạo lại bao nhiêu lần cho môn đó —
                // "Tổng thời lượng" cộng dồn CẢ các buổi đào tạo lại, không chỉ buổi gần nhất/đạt chứng chỉ.
                const subHeaders = baseHeaders.slice();
                skillGroupLabels.forEach(() => subHeaders.push(scoreLbl, dateLbl, countLbl, durLbl));
                const totalCols = subHeaders.length;
                const COLS_PER_SKILL = 4;

                const dataRows = filteredEmps.map((emp, idx) => {
                    const empPayGrade = (typeof employeePayGrades !== 'undefined' && employeePayGrades) ? employeePayGrades[emp.empId] : null;
                    const row = [
                        idx + 1, emp.empId || '', emp.name || '', emp.gender || '', emp.dob || '',
                        emp.position || (isVi ? 'Công Nhân' : 'Worker'), empPayGrade || (isVi ? 'Chưa cập nhật' : 'Not updated'),
                        emp.department || '', emp.line || '',
                        emp.year || '', (typeof calculateTenureText === 'function') ? calculateTenureText(emp.year, currentLang) : ''
                    ];
                    activeDefaultSkills.forEach(sk => {
                        const val = emp[sk.key];
                        const hasScore = val && val !== 'N/A';
                        const dateVal = emp[sk.dateKey] || '';
                        if (!hasScore) { row.push(isVi ? 'Chưa có' : 'N/A', '', '', ''); return; }
                        const stats = _excelExport_getSkillStats(durationLookup, emp, sk.label, null, dateVal);
                        row.push(getScoreVal(val), dateVal ? _excelExport_toDdMmYyyy(dateVal) : '', stats.count || '', stats.totalMinutes);
                    });
                    customSkillKeys.forEach(key => {
                        const cs = (emp.customSkills || []).find(c => ((typeof getCustomSkillCanonicalKey === 'function') ? getCustomSkillCanonicalKey(c) : c.label) === key);
                        if (cs) {
                            const stats = _excelExport_getSkillStats(durationLookup, emp, cs.label, cs.code, cs.date);
                            row.push(getScoreVal(cs.val), cs.date ? _excelExport_toDdMmYyyy(cs.date) : '', stats.count || '', stats.totalMinutes);
                        } else {
                            row.push(isVi ? 'Chưa học' : 'Not taken', '', '', '');
                        }
                    });
                    return row;
                });

                const now = new Date();
                const exportDateStr = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;
                const filterType = window._excelExportFilterType || 'all';
                let filterLabel = isVi ? 'Tất cả nhân sự' : 'All staff';
                if (filterType !== 'all') {
                    const v = document.getElementById('excelExportFilterValueSelect').value;
                    filterLabel = (filterType === 'line' ? (isVi ? 'Line: ' : 'Line: ') : (isVi ? 'Bộ phận: ' : 'Department: ')) + v;
                }

                // ===== DỰNG WORKBOOK BẰNG EXCELJS (có màu/khung/đóng băng dòng-cột) =====
                const ACME_BLUE = 'FF0055B8', ACME_DARK = 'FF0A192F', ACME_LIGHT = 'FFEEF2F6';
                const ZEBRA = 'FFF6F8FB', BORDER_CLR = 'FFD8DEE6';
                const thinBorder = { style: 'thin', color: { argb: BORDER_CLR } };

                const wb = new ExcelJS.Workbook();
                wb.creator = 'Acme Knowledge Portal';
                wb.created = now;
                const ws = wb.addWorksheet(isVi ? 'Báo Cáo Năng Lực' : 'Competency Report', {
                    views: [{ state: 'frozen', xSplit: 3, ySplit: 5 }] // đóng băng đúng 5 dòng tiêu đề (1-5) — dòng 6 là dòng dữ liệu đầu tiên, phải cuộn được
                });

                // Hàng 1: Tiêu đề (merge toàn bảng)
                ws.mergeCells(1, 1, 1, totalCols);
                const titleCell = ws.getCell(1, 1);
                titleCell.value = isVi ? 'ACME MARINE — BÁO CÁO NĂNG LỰC NHÂN SỰ' : 'ACME MARINE — STAFF COMPETENCY REPORT';
                titleCell.font = { bold: true, size: 15, color: { argb: 'FFFFFFFF' } };
                titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
                titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACME_BLUE } };
                ws.getRow(1).height = 26;

                // Hàng 2: Bộ lọc / tổng số / ngày xuất (merge toàn bảng)
                ws.mergeCells(2, 1, 2, totalCols);
                const subCell = ws.getCell(2, 1);
                subCell.value = `${isVi ? 'Bộ lọc' : 'Filter'}: ${filterLabel}      |      ${isVi ? 'Tổng số' : 'Total'}: ${filteredEmps.length} ${isVi ? 'người' : 'people'}      |      ${isVi ? 'Ngày xuất' : 'Export date'}: ${exportDateStr}`;
                subCell.font = { italic: true, size: 10, color: { argb: ACME_DARK } };
                subCell.alignment = { horizontal: 'center', vertical: 'middle' };
                subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACME_LIGHT } };
                ws.getRow(2).height = 18;

                // Hàng 3: dòng đệm mỏng cho thoáng mắt
                ws.getRow(3).height = 6;

                // Hàng 4: nhóm cột — "THÔNG TIN CÁ NHÂN" (merge 10 cột đầu) + tên từng kỹ năng (merge 3 cột)
                ws.mergeCells(4, 1, 4, baseHeaders.length);
                const groupInfoCell = ws.getCell(4, 1);
                groupInfoCell.value = isVi ? 'THÔNG TIN CÁ NHÂN' : 'PERSONAL INFORMATION';
                let colCursor = baseHeaders.length + 1;
                skillGroupLabels.forEach(label => {
                    ws.mergeCells(4, colCursor, 4, colCursor + COLS_PER_SKILL - 1);
                    ws.getCell(4, colCursor).value = label;
                    colCursor += COLS_PER_SKILL;
                });
                const groupRow = ws.getRow(4);
                groupRow.height = 20;
                groupRow.eachCell({ includeEmpty: true }, cell => {
                    cell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
                    cell.alignment = { horizontal: 'center', vertical: 'middle' };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACME_DARK } };
                });
                // Ô trống ở phần merge (ExcelJS chỉ style được ô góc trên-trái của vùng merge, các ô còn lại
                // trong vùng merge kế thừa style của ô góc — cần tô nốt phần chưa có merge nếu totalCols lẻ)
                for (let c = 1; c <= totalCols; c++) {
                    const cell = ws.getCell(4, c);
                    if (!cell.fill) {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACME_DARK } };
                    }
                }

                // Hàng 5: tên cột thật (STT, Mã NV... + Điểm/Ngày cấp/Thời lượng lặp lại từng kỹ năng)
                const headerRow = ws.getRow(5);
                headerRow.values = subHeaders;
                headerRow.height = 30;
                headerRow.eachCell({ includeEmpty: true }, cell => {
                    cell.font = { bold: true, size: 9.5, color: { argb: 'FFFFFFFF' } };
                    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ACME_BLUE } };
                    cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
                });
                ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: totalCols } };

                // Hàng 6+: dữ liệu — kẻ khung mỏng + tô sọc xen kẽ (zebra) cho dễ dò theo hàng
                dataRows.forEach((rowArr, i) => {
                    const row = ws.addRow(rowArr);
                    const isEven = i % 2 === 1;
                    row.eachCell({ includeEmpty: true }, cell => {
                        cell.border = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
                        cell.alignment = { vertical: 'middle' };
                        if (isEven) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
                    });
                    row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
                    row.getCell(3).font = { bold: true };
                });

                // Độ rộng cột: 11 cột thông tin cá nhân + 4 cột lặp lại cho từng kỹ năng
                const baseColWidths = [6, 10, 22, 9, 12, 15, 10, 16, 20, 12, 16];
                baseColWidths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
                for (let i = 0; i < skillGroupLabels.length; i++) {
                    const startCol = baseHeaders.length + i * COLS_PER_SKILL;
                    ws.getColumn(startCol + 1).width = 10; // Điểm
                    ws.getColumn(startCol + 2).width = 13; // Ngày cấp gần nhất
                    ws.getColumn(startCol + 3).width = 10; // Số buổi học
                    ws.getColumn(startCol + 4).width = 15; // Tổng thời lượng
                }

                const buffer = await wb.xlsx.writeBuffer();
                const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
                const dateStr = `${("0" + now.getDate()).slice(-2)}-${("0" + (now.getMonth() + 1)).slice(-2)}-${now.getFullYear()}`;
                const timeStr = `${("0" + now.getHours()).slice(-2)}h${("0" + now.getMinutes()).slice(-2)}`;
                const dlUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = dlUrl;
                a.download = `Acme_Bao_Cao_Nang_Luc_${dateStr}_${timeStr}.xlsx`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(dlUrl);

                closeExcelExportModal();
            } catch (error) {
                console.error("Lỗi xuất báo cáo năng lực Excel:", error);
                alert(isVi ? "Có lỗi xảy ra khi tạo file Excel!" : "Error generating Excel file!");
            } finally {
                btn.innerHTML = originalHtml;
                btn.disabled = false;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        // ==========================================
        // TÍNH NĂNG TẢI DỮ LIỆU GỐC (JSON) ĐỂ BACKUP
        // ==========================================
        function exportBackupToJSON() {
            let ttData = null;
            try { ttData = JSON.parse(localStorage.getItem('toolboxTalkBulletin')); } catch (e) { }
            if (!ttData) ttData = toolboxTalkBulletin || (typeof getToolboxTalkData === 'function' ? getToolboxTalkData() : null);

            // Gom toàn bộ biến mảng hiện tại thành 1 Object chuẩn cấu trúc
            const dataObj = {
                pdfFiles: pdfFiles,
                allResources: allResources,
                tdsMsdsFiles: tdsMsdsFiles,
                quizList: quizList,
                reportList: reportList,
                employeeList: employeeList,
                adminActionLogs: adminActionLogs,
                adminAccounts: adminAccounts,
                lastAlertDate: globalLastAlertDate,
                toolboxTalkBulletin: ttData
            };

            // Biến thành chuỗi JSON (Định dạng đẹp, thụt đầu dòng 2 space)
            const dataStr = JSON.stringify(dataObj, null, 2);

            // Tạo Blob file
            const blob = new Blob([dataStr], { type: "application/json" });
            const url = URL.createObjectURL(blob);

            // Lấy thời gian để đặt tên file
            const dateObj = new Date();
            const dateStr = `${("0" + dateObj.getDate()).slice(-2)}-${("0" + (dateObj.getMonth() + 1)).slice(-2)}-${dateObj.getFullYear()}_${("0" + dateObj.getHours()).slice(-2)}h${("0" + dateObj.getMinutes()).slice(-2)}`;

            // Kích hoạt tải xuống
            const a = document.createElement('a');
            a.href = url;
            a.download = `Acme_Database_Backup_${dateStr}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

        // =========================================================================
        // HỆ THỐNG SMART RESTORE (TỪ FILE JSON) — đã bỏ nhánh "Restore từ Server IT"
        // (POST/GET backup-db) vì máy chủ giờ tự backup định kỳ lên Google Drive,
        // không cần qua trình duyệt nữa. Chỉ còn cách phục hồi từ file JSON tải lên.
        // =========================================================================

        // Lõi xử lý nạp dữ liệu (chỉ còn 1 cách: file JSON tải lên)
        async function applyRestoredDataToSystem(data) {
            // Đổ dữ liệu vào các biến của hệ thống
            pdfFiles = data.pdfFiles || [];
            allResources = data.allResources || [];
            tdsMsdsFiles = data.tdsMsdsFiles || [];
            quizList = data.quizList || [];
            reportList = data.reportList || [];
            employeeList = data.employeeList || [];
            adminActionLogs = data.adminActionLogs || [];
            adminAccounts = data.adminAccounts || [];
            if (Array.isArray(adminAccounts)) adminAccounts = adminAccounts.filter(acc => acc && typeof acc === 'object' && (acc.id || acc.name));
            globalLastAlertDate = data.lastAlertDate || "";
            toolboxTalkBulletin = data.toolboxTalkBulletin || null;
            if (toolboxTalkBulletin && typeof toolboxTalkBulletin === 'object') {
                localStorage.setItem('toolboxTalkBulletin', JSON.stringify(toolboxTalkBulletin));
            }

            // Vẽ lại giao diện
            renderList(pdfFiles);
            filterTdsMsds();
            renderMediaUI();
            renderQuizList();
            renderReportList();
            renderEmployeeList();
            updateAnnouncement();
            if (typeof renderToolboxTalkBulletin === 'function') renderToolboxTalkBulletin();
            initNotifications();
            updateRetrainAlerts();

            // === THÊM MỚI: TỰ ĐỘNG GHI VÀO MÁY CHỦ NỘI BỘ NHÀ MÁY ===
            try {
                await syncDatabaseToCloud(); // Hàm này đang trỏ tới Server IT (10.0.0.10)
                alert(currentLang === 'vi'
                    ? '✅ Phục hồi dữ liệu thành công!\n\nToàn bộ dữ liệu đã được lưu tự động vào Máy chủ nội bộ (10.0.0.10). Các máy ở xưởng bây giờ có thể F5 để sử dụng.\n\nBạn có thể bấm thêm nút "ĐỒNG BỘ LÊN CLOUD" nếu muốn lưu dự phòng lên Google Sheet.'
                    : '✅ Successfully restored!\n\nData is auto-saved to IT Server. You can click "SYNC TO CLOUD" to backup to Google Sheets.');
            } catch (e) {
                console.error(e);
                alert(currentLang === 'vi'
                    ? '❌ Lỗi: Phục hồi lên màn hình thành công nhưng không thể lưu vào Máy chủ IT! Vui lòng kiểm tra lại mạng.'
                    : '❌ Error: Restored to screen but failed to save to IT Server!');
            }
        }

        // 4. Phục hồi từ File JSON (Thủ công)
        function restoreFromJSON(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = async function (e) {
                try {
                    const data = JSON.parse(e.target.result);

                    if (!data.employeeList || !data.pdfFiles) {
                        alert(currentLang === 'vi' ? 'Lỗi: File JSON không đúng định dạng của hệ thống!' : 'Error: Invalid JSON format!');
                        event.target.value = '';
                        return;
                    }

                    const confirmMsg = currentLang === 'vi'
                        ? '⚠️ CẢNH BÁO NGUY HIỂM:\nHành động này sẽ GHI ĐÈ dữ liệu hiện tại bằng File JSON bạn vừa tải lên.\nBạn có chắc chắn không?'
                        : '⚠️ CRITICAL WARNING:\nThis overwrites current data with the uploaded file.\nProceed?';

                    if (!confirm(confirmMsg)) {
                        event.target.value = '';
                        return;
                    }

                    await applyRestoredDataToSystem(data); // Ép chờ đồng bộ Server

                } catch (err) {
                    console.error(err);
                    alert(currentLang === 'vi' ? 'Lỗi đọc file JSON! File có thể bị hỏng.' : 'Error reading JSON file!');
                }
                event.target.value = '';
            };
            reader.readAsText(file);
        }


        // ==========================================
        // TÍNH NĂNG BƠM DỮ LIỆU LÊN CLOUD (TAB DB - SHEETDB)
        // ==========================================
        async function backupToCloud() {
            // 1. Hiển thị hiệu ứng xoay xoay đang tải
            const btn = document.getElementById('btnBackupCloud');
            const originalHtml = btn.innerHTML;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-3 h-3 animate-spin"></i> <span data-vi="Đang bơm data..." data-en="Syncing...">Đang bơm data...</span>`;
            btn.disabled = true;
            if (typeof lucide !== 'undefined') lucide.createIcons();

            try {
                // 2. ĐÓNG GÓI TOÀN BỘ DỮ LIỆU HIỆN TẠI
                let ttData = null;
                try { ttData = JSON.parse(localStorage.getItem('toolboxTalkBulletin')); } catch (e) { }
                if (!ttData) ttData = toolboxTalkBulletin || (typeof getToolboxTalkData === 'function' ? getToolboxTalkData() : null);

                const payload = {
                    pdfFiles: JSON.stringify(pdfFiles),
                    allResources: JSON.stringify(allResources),
                    tdsMsdsFiles: JSON.stringify(tdsMsdsFiles),
                    quizList: JSON.stringify(quizList),
                    reportList: JSON.stringify(reportList),
                    employeeList: JSON.stringify(employeeList),
                    adminActionLogs: JSON.stringify(adminActionLogs),
                    adminAccounts: JSON.stringify(adminAccounts),
                    lastAlertDate: globalLastAlertDate
                };

                // Thiếu dataVersion khiến server luôn coi là version 0 -> hầu như luôn bị từ chối
                // 412 (xung đột) trên DB đã có dữ liệu thật (version > 0) — bổ sung để khớp đúng
                // bản mà trang này đang giữ, giống hệt syncDatabaseToCloud().
                payload.dataVersion = window._acmeDataVersion || 0;

                // 3. LƯU THẲNG VÀO BACKEND (MSSQL Acme_Knowledge) qua bộ lọc đường dẫn tự động
                // — API ghi dữ liệu giờ bắt buộc token đăng nhập thật (Authorization header).
                const acmeToken = sessionStorage.getItem('sw_acme_token');
                const urls = getBackendApiUrls('save-acme-data');
                let response = null;
                let authFailed = false;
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
                        if (res.status === 401) { authFailed = true; break; }
                        if (res.ok) { response = res; break; }
                    } catch (e) {
                        console.warn(`[Backup] Thử ${url} không phản hồi, đang thử đường dẫn tiếp theo...`);
                    }
                }

                if (authFailed) throw new Error(currentLang === 'vi' ? "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!" : "Session expired, please log in again!");
                if (!response || !response.ok) throw new Error("Lỗi kết nối máy chủ");
                // Cập nhật version cục bộ theo bản server vừa ghi — thiếu bước này thì MỌI lần lưu sau đó
                // bị 412 và hiện nhầm cảnh báo "người khác đã sửa" dù không có ai khác.
                try {
                    const j = await response.json();
                    if (j && typeof j.dataVersion === 'number') window._acmeDataVersion = j.dataVersion;
                } catch (e) { }

                // Thành công
                const now = new Date();
                const timestamp = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;

                alert(currentLang === 'vi' ? 'Đã đồng bộ dữ liệu lên máy chủ công ty (Database) thành công!' : 'Data synced to company server (Database) successfully!');

                // Ghi Log hệ thống
                if (typeof sendSystemLogAlert === 'function') {
                    sendSystemLogAlert({
                        time: timestamp, action: 'DATA BACKUP', module: 'HỆ THỐNG', item: 'Toàn bộ dữ liệu',
                        details: { vi: "Đã đồng bộ dữ liệu lên máy chủ (Database)", en: "System data synced to company server (Database)" }
                    });
                }
            } catch (error) {
                console.error('Lỗi khi đồng bộ lên máy chủ:', error);
                const knownMsg = error && error.message && error.message !== 'Lỗi kết nối máy chủ' ? error.message : null;
                alert(knownMsg || (currentLang === 'vi' ? 'Lỗi mạng! Không thể đồng bộ dữ liệu lên máy chủ công ty.' : 'Network error! Cannot sync to company server.'));
            } finally {
                // Trả lại trạng thái nút ban đầu
                btn.innerHTML = originalHtml;
                btn.disabled = false;
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function closeImageModal() {
            document.getElementById('imageModal').classList.add('hidden');
            const modalImg = document.getElementById('modalImg');
            if (modalImg) {
                modalImg.onerror = null;
                modalImg.removeAttribute('src');
            }
            // Ẩn lại khung QR để lần mở sau bắt đầu ở trạng thái thu gọn
            const _b = document.getElementById('imageQrBox');
            if (_b) _b.classList.add('hidden');
        }

        // Bấm nút "Xem trên ĐT" để hiện/ẩn khung QR (giống mở popup nhỏ)
        function toggleImageQR(e) {
            if (e) e.stopPropagation();
            const box = document.getElementById('imageQrBox');
            if (box) box.classList.toggle('hidden');
        }

        function openAllContentModal() {
            document.getElementById('allContentModal').classList.remove('hidden');
            renderAllContent(allResources);
            lucide.createIcons();
        }

        function closeAllContentModal() { document.getElementById('allContentModal').classList.add('hidden'); }
        // ==================== HÀM MỞ VIDEO GIỚI THIỆU ====================
        function openIntroVideo() {
            trackAcmeAction("WATCH_VIDEO", "Video Hướng Dẫn Mở Đầu"); // <--- THÊM DÒNG NÀY
            document.getElementById('introVideoModal').classList.remove('hidden');
            document.getElementById('introVideoModal').classList.remove('hidden');
            // Tự động nạp lại icon nếu cần
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // ==================== HÀM ĐÓNG VIDEO GIỚI THIỆU ====================
        function closeIntroVideo() {
            const modal = document.getElementById('introVideoModal');
            modal.classList.add('hidden');

            // MẸO KỸ THUẬT: Load lại iframe để bắt Youtube ngừng phát tiếng khi ẩn Modal
            const iframe = document.getElementById('introIframe');
            if (iframe) {
                let currentSrc = iframe.src;
                iframe.src = currentSrc;
            }
        }

        function renderAllContent(data) {
            const list = document.getElementById('allContentList');
            // BỌC BẢO VỆ DATA RÁC
            const validData = data.filter(i => i && typeof i === 'object' && i.path);

            list.innerHTML = validData.map(item => {
                let videoId = "";
                if (item.path && item.path.includes('youtu')) {
                    const ytMatch = item.path.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                    if (ytMatch && ytMatch[1]) videoId = ytMatch[1];
                }

                const thumbUrl = item.thumb ? item.thumb : (videoId ? `img/reports/report-1.jpg` : item.path);

                let clickAction = "";
                if (item.type === 'image') {
                    clickAction = `openImageModal('${item.path}', 'VIEW_INFOGRAPHIC', '${(item.name || 'Hình ảnh').replace(/'/g, "\\'")}')`;
                } else {
                    const embedUrl = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : item.path;
                    clickAction = `closeAllContentModal(); openDocumentModal('${embedUrl}', 'Video: ${(item.name || 'Video').replace(/'/g, "\\'")}', 'VIEW_VIDEO')`;
                }

                return `
                <div class="relative border rounded-lg p-2 hover:shadow-md transition cursor-pointer bg-slate-50 group" onclick="${clickAction}">
                    <div class="relative h-24 w-full mb-2 overflow-hidden rounded">
                        <img src="${thumbUrl}" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-amber-400 p-2 text-center\\'><div class=\\'w-8 h-8 rounded-lg bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1 shadow-inner\\'><i data-lucide=\\'${item.type === 'video' ? 'video' : 'file-text'}\\' class=\\'w-4 h-4 text-amber-400\\'></i></div><span class=\\'text-[9px] font-bold uppercase text-slate-200\\'>${item.type === 'video' ? 'Video' : 'Tài liệu'}</span></div>'; if(typeof lucide !== 'undefined') lucide.createIcons();" class="h-full w-full object-cover shadow-inner group-hover:scale-105 transition-transform">
                        <div class="absolute top-1 right-1 bg-black/60 text-white rounded p-1">
                            <i data-lucide="${item.type === 'video' ? 'play' : 'image'}" class="w-3 h-3"></i>
                        </div>
                    </div>
                    <p class="text-xs font-bold truncate text-slate-700">${item.name || 'Chưa có tên'}</p>
                </div>
            `}).join('');
        }

        function filterAllContent() {
            const rawVal = (document.getElementById('allSearchInput')?.value || '').trim();
            const normVal = (typeof _normVN === 'function') ? _normVN(rawVal) : rawVal.toLowerCase();
            const queryTokens = normVal ? normVal.split(/\s+/).filter(Boolean) : [];
            const filtered = (allResources || []).filter(i => {
                if (!i || !i.name) return false;
                if (queryTokens.length === 0) return true;
                const nameTarget = (typeof _normVN === 'function') ? _normVN(i.name) : i.name.toLowerCase();
                return queryTokens.every(t => nameTarget.includes(t));
            });
            renderAllContent(filtered);
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

