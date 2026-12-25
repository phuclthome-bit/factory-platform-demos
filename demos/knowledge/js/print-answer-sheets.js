/**
 * js/print-answer-sheets.js
 * Print Answer Sheet modal: date/topic/employee selectors, quiz/practical/report score-sheet HTML generation (openPrintAnswerSheetModal, printAnswerSheetAction), auto-save draft, pending manager-registration approval.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */

        // Nhận bản nháp từ tab In Báo Cáo
        function updateDraftInReportList(draftKey, data) {
            if (!Array.isArray(adminActionLogs)) adminActionLogs = [];
            const draftId = `_DRAFT_${draftKey}_`;
            const existingIdx = adminActionLogs.findIndex(l => l && l.id === draftId);
            const dataStr = typeof data === 'string' ? data : JSON.stringify(data);
            const draftMetaObj = {
                id: draftId,
                time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                timestamp: Date.now(),
                action: 'DRAFT_SAVE',
                module: '_SYSTEM_META_',
                item: '_DRAFTS_',
                details: { vi: dataStr, en: draftKey }
            };
            if (existingIdx !== -1) {
                adminActionLogs[existingIdx] = draftMetaObj;
            } else {
                adminActionLogs.push(draftMetaObj);
            }
        }

        window._printAs_currentEmpList = [];
        window._printAs_selectedEmpIds = new Set();

        // Ngưỡng "đủ thời gian để đánh giá tác động sau đào tạo" (Quản lý/Nhóm trưởng) — dùng chung
        // cho cả bộ lọc khi in riêng phần Quản lý ở đây VÀ cảnh báo chuông ở leaderboard-retrain-ai.js
        // (updateRetrainAlerts). Đặt ở đây (không phải file kia) vì phần lọc in cần nó; script này load
        // SAU leaderboard-retrain-ai.js nhưng không sao — updateRetrainAlerts() chỉ thực sự chạy (đọc
        // biến này) lúc có dữ liệu/làm mới, tức là sau khi mọi file .js đã load xong.
        const SW_IMPACT_SURVEY_ALERT_DAYS = 90;

        function printAs_updateSelectedCount() {
            const count = window._printAs_selectedEmpIds.size;
            const el = document.getElementById('printAs_selectedCount');
            if (el) el.textContent = `(${count} đã chọn)`;
            const allBtn = document.getElementById('printAs_selectAllBtn');
            if (allBtn) {
                const total = (window._printAs_currentEmpList || []).length;
                allBtn.textContent = (count >= total && total > 0) ? 'Bỏ chọn tất cả' : 'Chọn tất cả';
            }
        }

        function printAs_toggleSelectAll() {
            const list = window._printAs_currentEmpList || [];
            const sel = window._printAs_selectedEmpIds;
            if (sel.size >= list.length && list.length > 0) {
                sel.clear();
            } else {
                list.forEach(e => sel.add(e.empId));
            }
            printAs_renderEmpCheckboxList(document.getElementById('printAs_empSearch')?.value || '');
        }

        function printAs_renderEmpCheckboxList(searchQuery = '') {
            let list = window._printAs_currentEmpList || [];
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                list = list.filter(e =>
                    (e.name && e.name.toLowerCase().includes(q)) ||
                    (e.empId && String(e.empId).toLowerCase().includes(q))
                );
            }
            const container = document.getElementById('printAs_empCheckboxList');
            if (!container) return;
            if (list.length === 0) {
                container.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Không tìm thấy nhân viên</p>';
                printAs_updateSelectedCount();
                return;
            }
            const sel = window._printAs_selectedEmpIds;
            container.innerHTML = list.map(e => {
                let dep = '';
                if (e.line && e.department && e.line !== e.department) {
                    dep = `${e.line} - ${e.department}`;
                } else {
                    dep = e.department || e.line || 'Workshop';
                }
                const checked = sel.has(e.empId) ? 'checked' : '';
                const posVi = String(e.position || e.role || 'Công Nhân');
                return `<label class="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-amber-50 border-b border-slate-100 last:border-0 select-none" onclick="event.preventDefault(); printAs_toggleEmp('${e.empId}')">
                    <span class="w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${checked ? 'bg-amber-500 border-amber-500' : 'bg-white border-slate-300'}" id="printAs_cb_${e.empId}">
                        ${checked ? '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : ''}
                    </span>
                    <span class="flex flex-col min-w-0">
                        <span class="text-[11px] font-bold text-slate-800 truncate">${e.name}</span>
                        <span class="text-[10px] text-slate-500 truncate">${e.empId} · ${dep}</span>
                    </span>
                </label>`;
            }).join('');
            printAs_updateSelectedCount();
        }

        function printAs_toggleEmp(empId) {
            const sel = window._printAs_selectedEmpIds;
            if (sel.has(empId)) {
                sel.delete(empId);
            } else {
                sel.add(empId);
            }
            // Update just that checkbox visually
            const cb = document.getElementById('printAs_cb_' + empId);
            if (cb) {
                if (sel.has(empId)) {
                    cb.className = 'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all bg-amber-500 border-amber-500';
                    cb.innerHTML = '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
                } else {
                    cb.className = 'w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all bg-white border-slate-300';
                    cb.innerHTML = '';
                }
            }
            printAs_updateSelectedCount();
        }

        function printAs_onDateChange() {
            const dateVal = document.getElementById('printAs_examDate').value;
            const formattedDate = dateVal ? `${dateVal.split('-')[2]}/${dateVal.split('-')[1]}/${dateVal.split('-')[0]}` : '';

            let dayIdStr = '';
            if (dateVal) {
                const d = new Date(dateVal);
                const dow = d.getDay();
                dayIdStr = String(dow === 0 ? 8 : dow + 1);
            }

            // 1. Setup Topics
            let codes = [];
            let foundDailyCodes = null;
            let foundDailyEmpIds = null;
            if (typeof getTrainingScheduleInfo === 'function') {
                const info = getTrainingScheduleInfo() || {};
                const daily = info.dailySchedules || [];
                const matched = daily.find(s => s.dayId === formattedDate || s.dayId === dayIdStr);
                if (matched) {
                    if (matched.codes) foundDailyCodes = matched.codes;
                    if (matched.targetAudienceIds) foundDailyEmpIds = matched.targetAudienceIds;
                }
            }

            if (foundDailyCodes) {
                codes = foundDailyCodes;
            } else if (formattedDate && typeof _tsDailySchedules !== 'undefined' && _tsDailySchedules[formattedDate] && _tsDailySchedules[formattedDate].codes) {
                codes = _tsDailySchedules[formattedDate].codes;
            } else if (dayIdStr && typeof _tsDailySchedules !== 'undefined' && _tsDailySchedules[dayIdStr] && _tsDailySchedules[dayIdStr].codes) {
                codes = _tsDailySchedules[dayIdStr].codes;
            } else if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && weeklyTrainingProgram.codes) {
                codes = weeklyTrainingProgram.codes; // Fallback
            }

            // Build bilingual lookup map fresh from pdfFiles (works regardless of server fetch timing)
            const _bilingualMap = {};
            const _srcFiles = (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) ? pdfFiles : [];
            if (_srcFiles.length > 0) {
                _srcFiles.forEach(p => {
                    if (!p) return;
                    const m = (p.vi || p.en || '').match(/^([A-Za-z0-9\-]+)/);
                    if (m) _bilingualMap[m[1].toUpperCase()] = { vi: p.vi || '', en: p.en || '' };
                });
            } else if (window._pdfCodeMap && Object.keys(window._pdfCodeMap).length > 0) {
                // Fallback to pre-built map if pdfFiles is empty but map was built earlier
                Object.assign(_bilingualMap, window._pdfCodeMap);
            }

            // DEBUG - remove after confirmed working
            console.warn('[DEBUG-BILINGUAL] pdfFiles.length:', _srcFiles.length, '| _bilingualMap size:', Object.keys(_bilingualMap).length, '| codes:', codes, '| map sample:', JSON.stringify(Object.fromEntries(Object.entries(_bilingualMap).slice(0, 2))));

            const tdd = document.getElementById('printAs_topic');
            if (codes.length > 0) {
                tdd.innerHTML = codes.map(c => {
                    const codeKey = c.trim().toUpperCase();
                    let title = c;
                    let alreadyFormatted = false;

                    // Priority 1: bilingual map from pdfFiles
                    if (_bilingualMap[codeKey]) {
                        const p = _bilingualMap[codeKey];
                        // Strip the code prefix from both vi and en names
                        const escCode = c.replace(/[-]/g, '\\-');
                        const stripRe = new RegExp('^' + escCode + '[\\s\\-]*', 'i');
                        const viPart = p.vi ? p.vi.replace(stripRe, '').trim() : '';
                        const enPart = p.en ? p.en.replace(stripRe, '').trim() : '';
                        if (viPart && enPart && viPart.toLowerCase() !== enPart.toLowerCase()) {
                            title = `${c} - ${viPart} / ${enPart}`;
                        } else {
                            title = `${c} - ${viPart || enPart}`;
                        }
                        alreadyFormatted = true;
                    }
                    // Priority 2: allResources names (fallback)
                    else if (typeof allResources !== 'undefined' && Array.isArray(allResources)) {
                        const res = allResources.find(r => r && r.name && r.name.toLowerCase().startsWith(c.toLowerCase()));
                        if (res) title = res.name;
                    }

                    if (!alreadyFormatted) {
                        // Format to clean up hyphens (e.g., GWI-000-Basic-Guide -> GWI-000 - Basic Guide)
                        title = title.replace(/\.(pdf|docx?|pptx?|xlsx?)$/i, '');
                        title = title.replace(/^([a-zA-Z]+)-(\d+)-?(.*)$/, function (match, p1, p2, p3) {
                            let rest = p3 ? ' - ' + p3.replace(/-/g, ' ') : '';
                            return p1 + '-' + p2 + rest;
                        });
                        title = title.replace(/\s+/g, ' ').trim();
                    }

                    return `<option value="${c}">${title}</option>`;
                }).join('');

            } else {
                const emptyTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? '-- No training topics found --' : '-- Không có mã bài giảng nào --';
                tdd.innerHTML = '<option value="">' + emptyTxt + '</option>';
            }

            // 2. Setup Employee List based on Date
            let uniqueIds = new Set();
            if (foundDailyEmpIds && foundDailyEmpIds.length > 0) {
                foundDailyEmpIds.forEach(id => uniqueIds.add(id));
            } else if (formattedDate && window._tsDailyAttendanceMap && window._tsDailyAttendanceMap[formattedDate]) {
                window._tsDailyAttendanceMap[formattedDate].forEach(id => uniqueIds.add(id));
            } else if (dayIdStr && window._tsDailyAttendanceMap && window._tsDailyAttendanceMap[dayIdStr]) {
                window._tsDailyAttendanceMap[dayIdStr].forEach(id => uniqueIds.add(id));
            } else {
                // Fallback removed to fix attendance bug (don't load everyone if date not found)
            }

            const validEmp = (typeof employeeList !== 'undefined') ? employeeList : [];
            let empList = validEmp.filter(e => uniqueIds.has(e.empId));
            // Fallback removed to fix attendance bug

            empList.sort((a, b) => {
                const getPosRank = (emp) => {
                    const pos = String(emp.position || emp.role || 'Công Nhân').toLowerCase();
                    if (pos.includes('đốc công') || pos.includes('quản đốc') || pos.includes('foreman') || pos.includes('fm')) return 1;
                    if (pos.includes('nhóm trưởng') || pos.includes('team leader') || pos.includes('leader') || pos.includes('tl')) return 2;
                    return 3;
                };
                const rankA = getPosRank(a);
                const rankB = getPosRank(b);
                if (rankA !== rankB) return rankA - rankB;
                return (a.name || '').localeCompare(b.name || '');
            });
            window._printAs_currentEmpList = empList;

            // Clear search & selections
            const searchInput = document.getElementById('printAs_empSearch');
            if (searchInput) searchInput.value = '';
            window._printAs_selectedEmpIds = new Set();

            printAs_renderEmpCheckboxList();
        }

        function _buildEmpPrintData(emp) {
            const rawName = emp ? emp.name : '';
            let avatarSrc = '';
            if (emp && emp.avatar) {
                avatarSrc = emp.avatar;
            } else {
                const encName = encodeURIComponent(rawName || ' ');
                avatarSrc = `${__avt(encName)}`;
            }
            const name = rawName || '......................................................';
            let posVi = String(emp ? (emp.position || emp.role || 'Công Nhân') : 'Công Nhân');
            let posEn = 'Worker';
            const posCheck = posVi.toLowerCase();
            if (posCheck.includes('đốc công') || posCheck.includes('quản đốc') || posCheck.includes('foreman') || posCheck.includes('fm')) posEn = 'Foreman';
            else if (posCheck.includes('nhóm trưởng') || posCheck.includes('team leader') || posCheck.includes('leader') || posCheck.includes('tl')) posEn = 'Team Leader';
            else if (/qc|kiểm/i.test(posCheck)) posEn = 'QC Inspector';
            const empId = emp ? (emp.empId + ' - ' + posVi + ' / ' + posEn) : '......................................................';
            let deptStr = '';
            if (emp && emp.line && emp.department && emp.line !== emp.department) deptStr = emp.line + ' - ' + emp.department;
            else if (emp) deptStr = emp.department || emp.line || 'Workshop';
            else deptStr = '......................................................';
            return { name, empId, dept: deptStr, avatarSrc };
        }

        // ==================== PHIẾU KHẢO SÁT ĐÀO TẠO (KHAO_SAT) ====================
        // Theo yêu cầu: 1 phiếu cho HỌC VIÊN tự đánh giá buổi đào tạo (Nội dung/Liên quan/Thời lượng/
        // Giảng viên, thang 1-5, khoanh tay cho nhanh) — có sẵn avatar/tên/mã NV từng người; và 1 phiếu
        // cho QUẢN LÝ/NHÓM TRƯỞNG theo dõi tác động sau đào tạo lên Hiệu suất/Thái độ/Hiệu quả của từng
        // nhân viên, có thêm ô ghi chú/nhận xét. Cả 2 đều tách riêng theo TỪNG BỘ PHẬN để phát đúng người,
        // và in trên A4 để cắt/dùng bút đánh dấu trực tiếp trên giấy.
        function _swSurveyRateCircles(count) {
            let html = '';
            for (let i = 1; i <= count; i++) html += `<span class="rate-circle">${i}</span>`;
            return `<div class="rate-row">${html}</div>`;
        }

        function _swSurveyGroupByDept(empList) {
            const isVi = (typeof currentLang === 'undefined' || currentLang === 'vi');
            const groups = new Map();
            empList.forEach(emp => {
                const key = (typeof getEmployeeDeptDisplay === 'function')
                    ? getEmployeeDeptDisplay(emp, true)
                    : (emp.department || emp.line || (isVi ? 'Khác' : 'Other'));
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key).push(emp);
            });
            return groups;
        }

        // Trang "Hướng Dẫn Điền Phiếu" — giải thích rõ từng tiêu chí đang đánh giá cái gì, để người điền
        // (công nhân/quản lý) không phải đoán "Liên quan" là liên quan tới cái gì. In kèm làm trang ĐẦU
        // TIÊN duy nhất (không lặp lại theo từng bộ phận) — dùng chung .sheet/.header-logos/.header-title
        // đã có sẵn trong styleBlock của từng hàm gọi, chỉ cần thêm các class .guide-* riêng dưới đây.
        function _swSurveyGuideExtraCss() {
            return `
                .guide-scale { display: flex; gap: 6px; margin: 10px 0 14px 0; }
                .guide-scale .pt { flex: 1; text-align: center; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 2px; }
                .guide-scale .pt .num { width: 22px; height: 22px; border-radius: 50%; background: #003366; color: #fff; font-weight: 900; font-size: 11px; display: flex; align-items: center; justify-content: center; margin: 0 auto 4px auto; }
                .guide-scale .pt .lbl { font-size: 8.5px; font-weight: 700; }
                .guide-section-title { background: #003366; color: #fff; font-size: 11px; font-weight: 900; padding: 5px 10px; border-radius: 4px; margin: 14px 0 8px 0; }
                .guide-item { display: flex; gap: 8px; border: 1px solid #e2e8f0; border-radius: 6px; padding: 7px 10px; margin-bottom: 6px; background: #f8fafc; }
                .guide-item .ic { width: 26px; height: 26px; border-radius: 50%; background: #003366; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 900; flex-shrink: 0; }
                .guide-item .txt .h { font-size: 10.5px; font-weight: 900; color: #003366; }
                .guide-item .txt .d { font-size: 9.5px; color: #333; margin-top: 1px; line-height: 1.35; }
                .guide-note { margin-top: 12px; font-size: 9px; color: #555; background: #fef3c7; border: 1px solid #fcd34d; border-radius: 6px; padding: 8px 10px; line-height: 1.5; }
            `;
        }

        function buildTrainingSurveyGuidePage() {
            const scalePts = [
                { n: 1, lbl: 'Rất kém<br>Very Poor' },
                { n: 2, lbl: 'Kém<br>Poor' },
                { n: 3, lbl: 'Trung bình<br>Average' },
                { n: 4, lbl: 'Tốt<br>Good' },
                { n: 5, lbl: 'Rất tốt<br>Excellent' }
            ];
            const scaleHtml = scalePts.map(p => `<div class="pt"><div class="num">${p.n}</div><div class="lbl">${p.lbl}</div></div>`).join('');

            // Dùng số thứ tự thay vì emoji cho vòng tròn icon — emoji có thể không hiện được (ra ô trống)
            // trên 1 số máy in/driver PDF thiếu font emoji, số thì luôn hiện được ở mọi nơi.
            const traineeItems = [
                { ic: '1', h: 'Nội Dung / Content', d: 'Nội dung bài học/quy trình được dạy có đầy đủ, đúng trọng tâm, dễ hiểu không? / Was the taught content complete, focused, and easy to understand?' },
                { ic: '2', h: 'Mức Liên Quan / Relevance', d: 'Nội dung có sát với công việc/tay nghề bạn đang làm hàng ngày không, có áp dụng được ngay không? / Was the content relevant to your actual daily job/skill, and immediately applicable?' },
                { ic: '3', h: 'Thời Lượng / Duration', d: 'Thời gian buổi đào tạo có vừa đủ không — không bị quá gấp (thiếu giờ) hay quá dài (lãng phí thời gian)? / Was the training duration appropriate — not too rushed (too short) or too long (wasted time)?' },
                { ic: '4', h: 'Giảng Viên / Facilitator', d: 'Người hướng dẫn có truyền đạt rõ ràng, nhiệt tình, trả lời được thắc mắc của bạn không? / Did the facilitator explain clearly, stay engaged, and answer your questions well?' }
            ];
            const mgrItems = [
                { ic: '1', h: 'Hiệu Suất / Performance', d: 'Năng suất và chất lượng công việc của nhân viên SAU khi đào tạo, so với trước đó — làm nhanh hơn/đúng hơn không? / Employee\'s work output and quality AFTER training, compared to before — faster/more accurate?' },
                { ic: '2', h: 'Thái Độ / Attitude', d: 'Tinh thần làm việc, sự chủ động, hợp tác với đồng nghiệp và tuân thủ quy trình sau đào tạo. / Work attitude, initiative, cooperation with colleagues, and compliance with procedures after training.' },
                { ic: '3', h: 'Hiệu Quả / Efficiency', d: 'Khả năng hoàn thành đúng quy trình, ít lỗi/ít phải làm lại, tiết kiệm thời gian và vật tư. / Ability to complete tasks correctly, with fewer errors/rework, saving time and materials.' }
            ];

            const buildItems = (items) => items.map(it => `
                <div class="guide-item">
                    <div class="ic">${it.ic}</div>
                    <div class="txt">
                        <div class="h">${it.h}</div>
                        <div class="d">${it.d}</div>
                    </div>
                </div>
            `).join('');

            return `
                <div class="sheet">
                    <div class="header-logos">
                        <img src="img/logo-acme-marine.png" alt="Acme Group">
                        <div class="header-title">
                            <h1>HƯỚNG DẪN ĐIỀN PHIẾU KHẢO SÁT ĐÀO TẠO</h1>
                            <h2>HOW TO FILL THE TRAINING SURVEY — GUIDE</h2>
                        </div>
                        <img src="img/logo-acme-catamarans.png" alt="Acme">
                    </div>

                    <div class="guide-section-title">Thang điểm chung (1-5) / General Rating Scale (1-5)</div>
                    <div class="guide-scale">${scaleHtml}</div>

                    <div class="guide-section-title">Phần Học Viên — Ý nghĩa từng tiêu chí / Trainee Section — What Each Criterion Means</div>
                    ${buildItems(traineeItems)}

                    <div class="guide-section-title">Phần Quản Lý / Nhóm Trưởng — Ý nghĩa từng tiêu chí / Manager Section — What Each Criterion Means</div>
                    ${buildItems(mgrItems)}

                    <div class="guide-note">
                        💡 <b>Cách điền / How to fill:</b> Khoanh tròn 1 số phù hợp nhất cho mỗi tiêu chí. Học viên tự đánh giá buổi đào tạo và ký tên 1 lần; Quản lý/Nhóm trưởng đánh giá nhân viên sau đào tạo, ghi chú thêm nếu cần và ký tên xác nhận.<br>
                        Circle the one number that best fits each criterion. Trainees self-evaluate the training and sign once; Managers/Team Leaders evaluate staff after training, add notes if needed, and sign to confirm.
                    </div>
                </div>
            `;
        }

        // section: 'BOTH' (mặc định) | 'TRAINEE' (chỉ trang Học viên) | 'MANAGER' (chỉ trang Quản
        // lý/Nhóm trưởng) — tách riêng vì quản lý chỉ nên đánh giá tác động SAU 1 khoảng thời gian đủ
        // dài (xem SW_IMPACT_SURVEY_ALERT_DAYS), không hợp lý khi in gộp ngay lúc học viên vừa học xong.
        function buildTrainingSurveyHtml(empList, topic, printDate, section) {
            section = section || 'BOTH';
            // Phiếu in ra giấy là văn bản TĨNH (không đổi ngôn ngữ được sau khi in), và người đọc có thể
            // là sếp nước ngoài không biết tiếng Việt — nên LUÔN in song ngữ Việt trước/Anh sau ở MỌI chỗ,
            // không phụ thuộc currentLang của người bấm in (khác với các màn hình khác trong Portal).
            const groups = _swSurveyGroupByDept(empList);

            const styleBlock = `
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&display=swap');
                @media print { @page { margin: 10mm; size: A4 portrait; } }
                * { box-sizing: border-box; }
                body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: 'Roboto', Arial, sans-serif; margin: 0; padding: 0; background: #fff; color: #000; }
                .sheet { padding: 6px 10px; }
                .header-logos { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; border-bottom: 2px solid #003366; padding-bottom: 8px; }
                .header-logos img { height: 46px; object-fit: contain; }
                .header-title { text-align: center; flex: 1; }
                .header-title h1 { font-size: 16px; font-weight: 900; color: #003366; margin: 0; letter-spacing: 0.5px; }
                .header-title h2 { font-size: 10px; font-weight: 700; color: #555; margin: 2px 0 0 0; }
                .meta-row { display: flex; justify-content: space-between; gap: 12px; font-size: 10.5px; margin: 8px 0 10px 0; }
                .meta-row b { color: #003366; }
                .legend { font-size: 9px; color: #444; background: #f4f7fb; border: 1px solid #cfd8e3; border-radius: 4px; padding: 5px 8px; margin-bottom: 8px; }
                table.survey-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; }
                table.survey-tbl th, table.survey-tbl td { border: 1px solid #999; padding: 3px; text-align: center; vertical-align: middle; }
                table.survey-tbl thead th { background: #003366; color: #fff; font-size: 9px; font-weight: 700; }
                table.survey-tbl td.name-cell { text-align: left; font-weight: 700; font-size: 10px; }
                table.survey-tbl td.id-cell { font-size: 9px; color: #555; }
                .avatar-cell img { width: 30px; height: 30px; border-radius: 50%; object-fit: cover; border: 1.5px solid #003366; }
                .rate-row { display: flex; gap: 2px; justify-content: center; }
                .rate-circle { width: 15px; height: 15px; border: 1.3px solid #333; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 700; }
                .sign-cell { width: 62px; }
                .notes-box { margin-top: 10px; border: 1px solid #999; border-radius: 4px; padding: 6px 8px; }
                .notes-box .lbl { font-size: 9.5px; font-weight: 700; color: #003366; margin-bottom: 4px; }
                .notes-lines { height: 16px; border-bottom: 1px dotted #999; }
                .approval-row { display: flex; justify-content: flex-end; gap: 30px; margin-top: 12px; font-size: 9.5px; }
                .approval-box { text-align: center; width: 150px; }
                .approval-box .sign-space { height: 40px; }
                .approval-box .line { border-top: 1px solid #333; margin-top: 2px; padding-top: 2px; }
                .page-break { page-break-before: always; }
                .dept-tag { display: inline-block; background: #fef3c7; color: #92400e; font-weight: 700; font-size: 10px; padding: 2px 8px; border-radius: 4px; }
                ${_swSurveyGuideExtraCss()}
            `;

            const headerHtml = (titleVi, titleEn, subVi, subEn, deptName) => `
                <div class="header-logos">
                    <img src="img/logo-acme-marine.png" alt="Acme Group">
                    <div class="header-title">
                        <h1>${titleVi}</h1>
                        <h2>${titleEn}</h2>
                        <h2 style="margin-top:1px;">${subVi} / ${subEn}</h2>
                    </div>
                    <img src="img/logo-acme-catamarans.png" alt="Acme">
                </div>
                <div class="meta-row">
                    <div><b>Bộ phận / Department:</b> <span class="dept-tag">${deptName}</span></div>
                    <div><b>Nội dung đào tạo / Training Topic:</b> ${topic}</div>
                    <div><b>Ngày / Date:</b> ${printDate}</div>
                </div>
            `;

            // Trang Hướng Dẫn luôn là trang ĐẦU TIÊN (1 lần duy nhất, không lặp theo bộ phận) — nên từ
            // đây trở đi MỌI trang tiếp theo đều cần ngắt trang mới, kể cả nhóm bộ phận đầu tiên.
            let bodyHtml = buildTrainingSurveyGuidePage();
            groups.forEach((emps, deptName) => {
                const pageBreakClass = 'page-break';

                // ---- Trang 1: Phiếu khảo sát cho HỌC VIÊN ----
                if (section === 'BOTH' || section === 'TRAINEE') {
                    const traineeRows = emps.map((emp, i) => {
                        const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(emp.name || ''))}`;
                        return `<tr>
                            <td>${i + 1}</td>
                            <td class="avatar-cell"><img src="${avatarSrc}"></td>
                            <td class="name-cell">${emp.name || ''}</td>
                            <td class="id-cell">${emp.empId || ''}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td class="sign-cell"></td>
                        </tr>`;
                    }).join('');

                    bodyHtml += `
                        <div class="sheet ${pageBreakClass}">
                            ${headerHtml('PHIẾU KHẢO SÁT ĐÀO TẠO', 'TRAINING SURVEY', 'Dành cho Học viên tham dự', 'For Attending Trainees', deptName)}
                            <div class="legend">Khoanh tròn mức điểm phù hợp cho từng tiêu chí / Circle the score for each criterion: 1 = Rất kém/Very Poor, 2 = Kém/Poor, 3 = Trung bình/Average, 4 = Tốt/Good, 5 = Rất tốt/Excellent.</div>
                            <table class="survey-tbl">
                                <thead>
                                    <tr>
                                        <th style="width:22px;">STT<br>No.</th>
                                        <th style="width:36px;">Ảnh<br>Photo</th>
                                        <th>Họ và Tên<br>Full Name</th>
                                        <th style="width:44px;">Mã NV<br>ID</th>
                                        <th>Nội Dung<br>Content</th>
                                        <th>Mức Liên Quan<br>Relevance</th>
                                        <th>Thời Lượng<br>Duration</th>
                                        <th>Giảng Viên<br>Facilitator</th>
                                        <th class="sign-cell">Chữ Ký<br>Signature</th>
                                    </tr>
                                </thead>
                                <tbody>${traineeRows}</tbody>
                            </table>
                        </div>
                    `;
                }

                // ---- Trang 2: Phiếu theo dõi cho QUẢN LÝ/NHÓM TRƯỞNG ----
                if (section === 'BOTH' || section === 'MANAGER') {
                    const mgrRows = emps.map((emp, i) => {
                        const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(emp.name || ''))}`;
                        return `<tr>
                            <td>${i + 1}</td>
                            <td class="avatar-cell"><img src="${avatarSrc}"></td>
                            <td class="name-cell">${emp.name || ''}</td>
                            <td class="id-cell">${emp.empId || ''}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                        </tr>`;
                    }).join('');

                    bodyHtml += `
                        <div class="sheet ${section === 'MANAGER' ? pageBreakClass : 'page-break'}">
                            ${headerHtml('PHIẾU THEO DÕI SAU ĐÀO TẠO', 'POST-TRAINING IMPACT SURVEY', 'Dành cho Quản lý / Nhóm trưởng', 'For Line Managers / Team Leaders', deptName)}
                            <div class="legend">Đánh giá sự thay đổi của từng nhân viên SAU khi tham gia đào tạo / Evaluate each employee's change AFTER attending the training. Thang điểm/Scale: 1 = Rất kém/Very Poor, 2 = Kém/Poor, 3 = Trung bình/Average, 4 = Tốt/Good, 5 = Rất tốt/Excellent.</div>
                            <table class="survey-tbl">
                                <thead>
                                    <tr>
                                        <th style="width:22px;">STT<br>No.</th>
                                        <th style="width:36px;">Ảnh<br>Photo</th>
                                        <th>Họ và Tên<br>Full Name</th>
                                        <th style="width:44px;">Mã NV<br>ID</th>
                                        <th>Hiệu Suất<br>Performance</th>
                                        <th>Thái Độ<br>Attitude</th>
                                        <th>Hiệu Quả<br>Efficiency</th>
                                    </tr>
                                </thead>
                                <tbody>${mgrRows}</tbody>
                            </table>
                            <div class="notes-box">
                                <div class="lbl">Ghi chú / Nhận xét chung — Notes / General Comments</div>
                                <div class="notes-lines"></div>
                                <div class="notes-lines"></div>
                                <div class="notes-lines"></div>
                            </div>
                            <div class="approval-row">
                                <div class="approval-box">
                                    <div class="sign-space"></div>
                                    <div class="line">Người đánh giá (Quản lý/Nhóm trưởng)<br>Evaluator (Manager/Team Leader)<br>Ngày/Date: ____/____/20____</div>
                                </div>
                            </div>
                        </div>
                    `;
                }
            });

            return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Phiếu Khảo Sát Đào Tạo / Training Survey</title>
    <style>${styleBlock}</style>
</head>
<body>
    ${bodyHtml}
    <script>
        window.onload = function () { setTimeout(function () { window.print(); }, 500); };
    <\/script>
</body>
</html>`;
        }

        // ==================== "IN TOÀN BỘ LỊCH SỬ" — gộp TOÀN BỘ các khóa đã tham gia của từng nhân
        // viên (dùng emp.history — nhật ký bất biến từng lần đánh giá thật, có sẵn từ trước đến nay),
        // thay vì chỉ 1 buổi/ngày cụ thể như buildTrainingSurveyHtml() ở trên. Mỗi nhân viên 1 khối
        // riêng, mỗi dòng trong khối là 1 khóa họ đã học — vẫn tách theo Bộ phận như phiếu theo buổi,
        // và vẫn có đủ cả 2 phần Học viên + Quản lý/Nhóm trưởng như phiếu theo buổi. Toàn bộ nội dung
        // in song ngữ Việt trước/Anh sau (xem ghi chú ở buildTrainingSurveyHtml) vì đây là văn bản in ra
        // giấy, không đổi ngôn ngữ lại được, và người đọc có thể là sếp nước ngoài.
        // dd/mm/yyyy (định dạng lưu trong emp.history) -> Date. Dùng chung cho sort + lọc mốc ngày.
        function _swSurveyParseDMY(dateStr) {
            const p = String(dateStr).split('/');
            return p.length === 3 ? new Date(p[2], p[1] - 1, p[0]) : null;
        }
        // yyyy-mm-dd (định dạng <input type="date">) -> Date, tạo local time giống _swSurveyParseDMY
        // để so sánh 2 bên nhất quán, tránh lệch múi giờ nếu parse thẳng bằng new Date(string).
        function _swSurveyParseISO(dateStr) {
            const p = String(dateStr).split('-');
            return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null;
        }

        // sinceDate (Date|null): chỉ lấy các khóa SAU ngày này (không tính đúng ngày đó) — dùng cho
        // tính năng in định kỳ "chỉ in khóa mới từ lần in trước", tránh in lặp lại khóa đã phát rồi.
        function _swSurveyGetEmpCourses(emp, sinceDate) {
            if (!Array.isArray(emp.history)) return [];
            const seen = new Set();
            const rows = [];
            emp.history.forEach(h => {
                if (!h || !h.date || h.result === 'ABSENT') return;
                // Lọc trùng lặp y hệt (cùng ngày + cùng tên khóa + cùng kết quả) — cùng lý do đã sửa ở
                // Dashboard: 1 vài bản ghi cũ bị lưu lặp do lỗi gửi lặp trước đây.
                const key = `${h.date}|${h.courseVi || h.courseEn || ''}|${h.result}`;
                if (seen.has(key)) return;
                seen.add(key);
                if (sinceDate) {
                    const hd = _swSurveyParseDMY(h.date);
                    if (!hd || hd <= sinceDate) return;
                }
                const cVi = h.courseVi || h.courseEn || '';
                const cEn = h.courseEn || h.courseVi || '';
                rows.push({ date: h.date, course: (cVi === cEn) ? cVi : `${cVi} / ${cEn}`, result: h.result });
            });
            // Mới nhất lên trước, dễ nhìn tổng quan lịch sử gần đây nhất
            rows.sort((a, b) => {
                const da = _swSurveyParseDMY(a.date) || new Date(0);
                const db = _swSurveyParseDMY(b.date) || new Date(0);
                return db - da;
            });
            return rows;
        }

        function buildTrainingSurveyAllHistoryHtml(empList, sinceDateStr, section) {
            section = section || 'BOTH';
            const sinceDate = sinceDateStr ? _swSurveyParseISO(sinceDateStr) : null;
            const sinceDateDisplay = sinceDate
                ? `${String(sinceDate.getDate()).padStart(2, '0')}/${String(sinceDate.getMonth() + 1).padStart(2, '0')}/${sinceDate.getFullYear()}`
                : '';
            const groups = _swSurveyGroupByDept(empList);
            const todayStr = (() => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')} / ${String(d.getMonth() + 1).padStart(2, '0')} / ${d.getFullYear()}`; })();

            const styleBlock = `
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&display=swap');
                @media print { @page { margin: 10mm; size: A4 portrait; } }
                * { box-sizing: border-box; }
                body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: 'Roboto', Arial, sans-serif; margin: 0; padding: 0; background: #fff; color: #000; }
                .sheet { padding: 6px 10px; }
                .header-logos { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; border-bottom: 2px solid #003366; padding-bottom: 8px; }
                .header-logos img { height: 46px; object-fit: contain; }
                .header-title { text-align: center; flex: 1; }
                .header-title h1 { font-size: 15px; font-weight: 900; color: #003366; margin: 0; letter-spacing: 0.3px; }
                .header-title h2 { font-size: 9.5px; font-weight: 700; color: #555; margin: 2px 0 0 0; }
                .meta-row { display: flex; justify-content: space-between; gap: 12px; font-size: 10.5px; margin: 8px 0 10px 0; }
                .meta-row b { color: #003366; }
                .legend { font-size: 9px; color: #444; background: #f4f7fb; border: 1px solid #cfd8e3; border-radius: 4px; padding: 5px 8px; margin-bottom: 8px; }
                .dept-tag { display: inline-block; background: #fef3c7; color: #92400e; font-weight: 700; font-size: 10px; padding: 2px 8px; border-radius: 4px; }
                .emp-block { border: 1px solid #cbd5e1; border-radius: 6px; margin-bottom: 10px; overflow: hidden; page-break-inside: avoid; }
                .emp-head { display: flex; align-items: center; gap: 8px; background: #eef2f7; padding: 5px 8px; border-bottom: 1px solid #cbd5e1; }
                .emp-head img { width: 26px; height: 26px; border-radius: 50%; object-fit: cover; border: 1.3px solid #003366; }
                .emp-head .nm { font-size: 10.5px; font-weight: 700; }
                .emp-head .id { font-size: 9px; color: #555; }
                .emp-sign-row { display: flex; justify-content: flex-end; align-items: center; gap: 6px; padding: 4px 8px; border-top: 1px dashed #cbd5e1; background: #fafbfc; }
                .emp-sign-row .lbl { font-size: 8.5px; color: #555; font-weight: 700; }
                .emp-sign-row .box { width: 110px; height: 22px; border: 1px solid #cbd5e1; border-radius: 3px; }
                table.survey-tbl { width: 100%; border-collapse: collapse; font-size: 9px; }
                table.survey-tbl th, table.survey-tbl td { border: 1px solid #cbd5e1; padding: 2.5px; text-align: center; vertical-align: middle; }
                table.survey-tbl thead th { background: #003366; color: #fff; font-size: 8px; font-weight: 700; }
                table.survey-tbl td.course-cell { text-align: left; font-weight: 600; }
                table.survey-tbl td.name-cell { text-align: left; font-weight: 700; font-size: 10px; }
                table.survey-tbl td.id-cell { font-size: 9px; color: #555; }
                table.survey-tbl td.hist-cell { text-align: left; font-size: 8px; line-height: 1.35; min-width: 160px; }
                .hist-line { margin-bottom: 1.5px; }
                .hist-line b { color: #003366; font-weight: 700; }
                .hist-empty { color: #94a3b8; font-style: italic; }
                .avatar-cell img { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; border: 1.5px solid #003366; }
                .rate-row { display: flex; gap: 2px; justify-content: center; }
                .rate-circle { width: 14px; height: 14px; border: 1.2px solid #333; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 7.5px; font-weight: 700; }
                .no-course { padding: 6px; font-size: 9.5px; color: #94a3b8; font-style: italic; text-align: center; }
                .notes-box { margin-top: 10px; border: 1px solid #999; border-radius: 4px; padding: 6px 8px; }
                .notes-box .lbl { font-size: 9.5px; font-weight: 700; color: #003366; margin-bottom: 4px; }
                .notes-lines { height: 16px; border-bottom: 1px dotted #999; }
                .approval-row { display: flex; justify-content: flex-end; gap: 30px; margin-top: 12px; font-size: 9.5px; }
                .approval-box { text-align: center; width: 160px; }
                .approval-box .sign-space { height: 40px; }
                .approval-box .line { border-top: 1px solid #333; margin-top: 2px; padding-top: 2px; }
                .page-break { page-break-before: always; }
                ${_swSurveyGuideExtraCss()}
            `;

            const headerHtml = (titleVi, titleEn, subVi, subEn, deptName) => `
                <div class="header-logos">
                    <img src="img/logo-acme-marine.png" alt="Acme Group">
                    <div class="header-title">
                        <h1>${titleVi}</h1>
                        <h2>${titleEn}</h2>
                        <h2 style="margin-top:1px;">${subVi} / ${subEn}</h2>
                    </div>
                    <img src="img/logo-acme-catamarans.png" alt="Acme">
                </div>
                <div class="meta-row">
                    <div><b>Bộ phận / Department:</b> <span class="dept-tag">${deptName}</span></div>
                    <div><b>Ngày in / Print Date:</b> ${todayStr}</div>
                </div>
            `;

            // Trang Hướng Dẫn luôn là trang ĐẦU TIÊN (1 lần duy nhất) — mọi trang sau đều ngắt trang mới.
            let bodyHtml = buildTrainingSurveyGuidePage();
            groups.forEach((emps, deptName) => {
                const pageBreakClass = 'page-break';

                // ---- Trang Học viên: mỗi người 1 khối, mỗi dòng trong khối là 1 khóa đã học, ký 1 lần
                // cho cả khối (không ký riêng theo từng khóa) ----
                if (section === 'BOTH' || section === 'TRAINEE') {
                    const empBlocks = emps.map(emp => {
                        const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(emp.name || ''))}`;
                        const courses = _swSurveyGetEmpCourses(emp, sinceDate);
                        const rowsHtml = courses.length > 0
                            ? courses.map(c => `<tr>
                                <td class="course-cell">${c.course}</td>
                                <td style="width:52px;">${c.date}</td>
                                <td>${_swSurveyRateCircles(5)}</td>
                                <td>${_swSurveyRateCircles(5)}</td>
                                <td>${_swSurveyRateCircles(5)}</td>
                                <td>${_swSurveyRateCircles(5)}</td>
                            </tr>`).join('')
                            : `<tr><td colspan="6" class="no-course">Chưa có lịch sử đào tạo được ghi nhận / No recorded training history</td></tr>`;

                        return `
                            <div class="emp-block">
                                <div class="emp-head">
                                    <img src="${avatarSrc}">
                                    <span class="nm">${emp.name || ''}</span>
                                    <span class="id">${emp.empId || ''}</span>
                                </div>
                                <table class="survey-tbl">
                                    <thead>
                                        <tr>
                                            <th>Khóa Đào Tạo<br>Course</th>
                                            <th>Ngày<br>Date</th>
                                            <th>Nội Dung<br>Content</th>
                                            <th>Liên Quan<br>Relevance</th>
                                            <th>Thời Lượng<br>Duration</th>
                                            <th>Giảng Viên<br>Facilitator</th>
                                        </tr>
                                    </thead>
                                    <tbody>${rowsHtml}</tbody>
                                </table>
                                <div class="emp-sign-row">
                                    <span class="lbl">Chữ ký học viên / Trainee signature:</span>
                                    <span class="box"></span>
                                </div>
                            </div>
                        `;
                    }).join('');

                    const rangeNote = sinceDateDisplay
                        ? `<div class="legend" style="background:#fef3c7; border-color:#f5d78a; color:#7a5200; font-weight:700;">⚠ Chỉ gồm các khóa SAU ngày ${sinceDateDisplay} (các khóa trước đó đã in ở kỳ trước, không lặp lại) / Only includes courses AFTER ${sinceDateDisplay} (earlier courses were printed in a previous run, not repeated here).</div>`
                        : '';
                    bodyHtml += `
                        <div class="sheet ${pageBreakClass}">
                            ${headerHtml('PHIẾU KHẢO SÁT ĐÀO TẠO — TOÀN BỘ LỊCH SỬ', 'TRAINING SURVEY — FULL HISTORY', 'Dành cho Học viên — Đánh giá từng khóa đã tham gia', 'For Trainees — Evaluate each course attended', deptName)}
                            ${rangeNote}
                            <div class="legend">Mỗi dòng là 1 khóa đã tham gia, ký 1 lần cho toàn bộ / Each row is one attended course, sign once for all. Khoanh tròn mức điểm phù hợp / Circle the score: 1 = Rất kém/Very Poor, 2 = Kém/Poor, 3 = Trung bình/Average, 4 = Tốt/Good, 5 = Rất tốt/Excellent.</div>
                            ${empBlocks}
                        </div>
                    `;
                }

                // ---- Trang Quản lý/Nhóm trưởng: 1 dòng/người (đánh giá hiện trạng, không lặp theo khóa) ----
                if (section === 'BOTH' || section === 'MANAGER') {
                    // Kèm lịch sử đào tạo (tên khóa + ngày + điểm/kết quả) ngay trong dòng của từng người
                    // — quản lý/nhóm trưởng cần thấy CƠ SỞ (đã học gì, ngày nào, đạt bao điểm) trước khi
                    // chấm Hiệu Suất/Thái Độ/Hiệu Quả, không thể đánh giá "trong vô hình" chỉ bằng tên.
                    const historyCellHtml = (emp) => {
                        const courses = _swSurveyGetEmpCourses(emp, sinceDate);
                        if (courses.length === 0) return `<span class="hist-empty">—</span>`;
                        return courses.map(c => {
                            const hasEmbeddedScore = /Điểm LT\/TH|Score Th\/Pr/i.test(c.course);
                            const resultLabel = (c.result === 'MASTER' || c.result === 'PASS') ? 'Thợ Chính'
                                : c.result === 'ASSISTANT' ? 'Thợ Phụ'
                                : c.result === 'FAIL' ? 'Chưa Đạt' : '';
                            const suffix = (!hasEmbeddedScore && resultLabel) ? ` — ${resultLabel}` : '';
                            return `<div class="hist-line">${c.course}${suffix} <b>(${c.date})</b></div>`;
                        }).join('');
                    };

                    const mgrRows = emps.map((emp, i) => {
                        const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(emp.name || ''))}`;
                        return `<tr>
                            <td>${i + 1}</td>
                            <td class="avatar-cell"><img src="${avatarSrc}"></td>
                            <td class="name-cell">${emp.name || ''}</td>
                            <td class="id-cell">${emp.empId || ''}</td>
                            <td class="hist-cell">${historyCellHtml(emp)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                            <td>${_swSurveyRateCircles(5)}</td>
                        </tr>`;
                    }).join('');

                    bodyHtml += `
                        <div class="sheet ${section === 'MANAGER' ? pageBreakClass : 'page-break'}">
                            ${headerHtml('PHIẾU THEO DÕI SAU ĐÀO TẠO — TỔNG HỢP', 'POST-TRAINING IMPACT SURVEY — SUMMARY', 'Dành cho Quản lý / Nhóm trưởng', 'For Line Managers / Team Leaders', deptName)}
                            <div class="legend">Đánh giá hiện trạng chung của từng nhân viên sau các đợt đào tạo đã qua, dựa trên lịch sử đào tạo bên dưới / Evaluate each employee's overall current state after past training, based on the training history below. Thang điểm/Scale: 1 = Rất kém/Very Poor, 2 = Kém/Poor, 3 = Trung bình/Average, 4 = Tốt/Good, 5 = Rất tốt/Excellent.</div>
                            <table class="survey-tbl">
                                <thead>
                                    <tr>
                                        <th style="width:22px;">STT<br>No.</th>
                                        <th style="width:36px;">Ảnh<br>Photo</th>
                                        <th>Họ và Tên<br>Full Name</th>
                                        <th style="width:44px;">Mã NV<br>ID</th>
                                        <th>Lịch Sử Đào Tạo<br>Training History</th>
                                        <th>Hiệu Suất<br>Performance</th>
                                        <th>Thái Độ<br>Attitude</th>
                                        <th>Hiệu Quả<br>Efficiency</th>
                                    </tr>
                                </thead>
                                <tbody>${mgrRows}</tbody>
                            </table>
                            <div class="notes-box">
                                <div class="lbl">Ghi chú / Nhận xét chung — Notes / General Comments</div>
                                <div class="notes-lines"></div>
                                <div class="notes-lines"></div>
                                <div class="notes-lines"></div>
                            </div>
                            <div class="approval-row">
                                <div class="approval-box">
                                    <div class="sign-space"></div>
                                    <div class="line">Người đánh giá (Quản lý/Nhóm trưởng)<br>Evaluator (Manager/Team Leader)<br>Ngày/Date: ____/____/20____</div>
                                </div>
                            </div>
                        </div>
                    `;
                }
            });

            return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Phiếu Khảo Sát Đào Tạo - Toàn Bộ Lịch Sử / Training Survey - Full History</title>
    <style>${styleBlock}</style>
</head>
<body>
    ${bodyHtml}
    <script>
        window.onload = function () { setTimeout(function () { window.print(); }, 500); };
    <\/script>
</body>
</html>`;
        }

        function printSurveyAllHistoryAction() {
            const selectedIds = window._printAs_selectedEmpIds;
            const validEmp = (typeof employeeList !== 'undefined') ? employeeList : [];
            let empsToInclude = [];
            if (selectedIds && selectedIds.size > 0) {
                selectedIds.forEach(id => {
                    const found = validEmp.find(e => e.empId === id);
                    if (found) empsToInclude.push(found);
                });
            } else {
                // Không chọn riêng ai -> mặc định lấy TẤT CẢ nhân viên đã từng có lịch sử đào tạo thật,
                // đúng đúng ý "toàn bộ thành viên từ trước đến nay" mà không bắt phải tick từng người.
                empsToInclude = validEmp.filter(e => !e.resigned && Array.isArray(e.history) && e.history.length > 0);
            }

            if (empsToInclude.length === 0) {
                alert(currentLang === 'vi' ? 'Không có nhân viên nào có lịch sử đào tạo để in!' : 'No employees with training history to print!');
                return;
            }

            // Lọc theo mốc ngày (nếu có chọn) — dùng cho in định kỳ: kỳ trước đã in tới ngày X, kỳ này
            // chỉ muốn in các khóa MỚI phát sinh sau X, không lặp lại các khóa đã phát cho học viên rồi.
            // Nhân viên nào không còn khóa nào sau mốc ngày thì loại luôn khỏi lần in này (không có gì
            // để khảo sát), thay vì in ra 1 trang trống/gây hiểu lầm là "chưa từng đào tạo".
            const sinceDateEl = document.getElementById('printAs_surveyAllSinceDate');
            const sinceDateStr = sinceDateEl ? sinceDateEl.value : '';
            if (sinceDateStr) {
                const sinceDate = _swSurveyParseISO(sinceDateStr);
                empsToInclude = empsToInclude.filter(e => _swSurveyGetEmpCourses(e, sinceDate).length > 0);
                if (empsToInclude.length === 0) {
                    alert(currentLang === 'vi'
                        ? 'Không có nhân viên nào có khóa đào tạo mới sau ngày đã chọn!'
                        : 'No employees have new training courses after the selected date!');
                    return;
                }
            }

            // Chỉ in phần Học viên / Quản lý / Cả 2 — quản lý chỉ nên đánh giá tác động SAU 1 khoảng
            // thời gian đủ dài (>= SW_IMPACT_SURVEY_ALERT_DAYS, khớp với ngưỡng cảnh báo chuông "Đến kỳ
            // khảo sát" ở leaderboard-retrain-ai.js), nên khi in riêng phần Quản lý sẽ tự loại các nhân
            // viên chưa đủ điều kiện (vừa học xong, chưa đủ thời gian để thấy tác động thật).
            const sectionEl = document.getElementById('printAs_surveySection');
            const section = sectionEl ? sectionEl.value : 'BOTH';
            if (section === 'MANAGER') {
                empsToInclude = empsToInclude.filter(e => {
                    const latest = _swSurveyGetEmpCourses(e, null)[0];
                    if (!latest) return false;
                    const d = _swSurveyParseDMY(latest.date);
                    if (!d) return false;
                    const days = Math.floor((new Date() - d) / (1000 * 60 * 60 * 24));
                    return days >= SW_IMPACT_SURVEY_ALERT_DAYS;
                });
                if (empsToInclude.length === 0) {
                    alert(currentLang === 'vi'
                        ? `Không có nhân viên nào đủ điều kiện đánh giá tác động (cần >= ${SW_IMPACT_SURVEY_ALERT_DAYS} ngày kể từ khóa gần nhất)!`
                        : `No employees are eligible for an impact review yet (needs >= ${SW_IMPACT_SURVEY_ALERT_DAYS} days since their last course)!`);
                    return;
                }
            }

            if (empsToInclude.length > 30) {
                const proceed = confirm(currentLang === 'vi'
                    ? `Sẽ in gộp lịch sử của ${empsToInclude.length} nhân viên (nhiều trang, có thể mất vài giây để tạo). Tiếp tục?`
                    : `This will print the history of ${empsToInclude.length} employees (multiple pages, may take a few seconds to generate). Continue?`);
                if (!proceed) return;
            }

            const html = buildTrainingSurveyAllHistoryHtml(empsToInclude, sinceDateStr, section);
            const newTab = window.open('', '_blank');
            if (newTab) {
                newTab.document.open();
                newTab.document.write(html);
                newTab.document.close();
            }
            closePrintAnswerSheetModal();
        }

        // Mở modal "In Phiếu Đào Tạo" đã điền sẵn cho đúng luồng bấm vào cảnh báo chuông "Đến kỳ khảo
        // sát sau đào tạo" (>= SW_IMPACT_SURVEY_ALERT_DAYS ngày): chọn sẵn loại phiếu Khảo sát, chỉ tick
        // đúng nhân viên đó, và chỉ để phần Quản lý — người dùng chỉ cần bấm "In Toàn Bộ Lịch Sử" là in
        // ngay được, không cần tự mò lại từng bước (chọn ngày thi/chủ đề... không áp dụng cho luồng này).
        function openPrintAnswerSheetModalForImpactSurvey(empId) {
            const modal = document.getElementById('printAnswerSheetModal');
            if (!modal) return;
            const validEmp = (typeof employeeList !== 'undefined') ? employeeList : [];
            const emp = validEmp.find(e => e.empId === empId);
            if (!emp) return;

            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();

            const formTypeEl = document.getElementById('printAs_formType');
            if (formTypeEl) formTypeEl.value = 'KHAO_SAT';
            if (typeof printAs_onFormTypeChange === 'function') printAs_onFormTypeChange();

            const sectionEl = document.getElementById('printAs_surveySection');
            if (sectionEl) sectionEl.value = 'MANAGER';

            // Danh sách "Chọn Nhân Viên" chỉ còn đúng người này, đã tick sẵn — khớp với
            // window._printAs_selectedEmpIds mà printSurveyAllHistoryAction() sẽ đọc khi bấm In.
            window._printAs_currentEmpList = [emp];
            window._printAs_selectedEmpIds = new Set([empId]);
            if (typeof printAs_renderEmpCheckboxList === 'function') printAs_renderEmpCheckboxList();
        }

        function printAnswerSheetAction() {
            const formType = document.getElementById('printAs_formType').value;
            if (formType === 'BANG_KHEN') {
                // Bằng Khen & Chứng Nhận có luồng riêng: nút "In" ở đây chỉ in bản xem trước (KHÔNG lưu
                // CSDL / không đánh số) — muốn có bản chính thức đánh số thì bấm "Lưu vào CSDL".
                printCertificateAction(null);
                return;
            }

            const selectedIds = window._printAs_selectedEmpIds;
            const validEmp = (typeof employeeList !== 'undefined') ? employeeList : [];

            // Collect employees to print
            let empsToPrint = [];
            if (selectedIds && selectedIds.size > 0) {
                selectedIds.forEach(id => {
                    const found = validEmp.find(e => e.empId === id);
                    if (found) empsToPrint.push(found);
                });
            }
            // Fallback: print blank sheet if nothing selected
            if (empsToPrint.length === 0) empsToPrint = [null];

            // Shared data from form
            let dateVal = document.getElementById('printAs_examDate').value;
            let printDate = '........ / ........ / 20......';
            if (dateVal) {
                const parts = dateVal.split('-');
                printDate = `${parts[2]} / ${parts[1]} / ${parts[0]}`;
            }
            const topicEl = document.getElementById('printAs_topic');
            const topic = topicEl.options[topicEl.selectedIndex]?.text || '......................................................';

            // Build print data for all selected employees
            const allPages = empsToPrint.map(emp => _buildEmpPrintData(emp));

            // Use first emp data for the template variables below (loop happens at print time)
            const { name, empId, dept, avatarSrc } = allPages[0];

            let html = '';
            if (formType === 'THUC_HANH') {
                html = `<!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>Practical Assessment Sheet</title>
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&display=swap');
                    @media print {
                        @page { margin: 0; size: A4 portrait; }
                    }
                    body {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                        font-family: 'Roboto', Arial, sans-serif;
                        margin: 0;
                        padding: 0;
                        background: #fff;
                        color: #000;
                        width: 210mm;
                        box-sizing: border-box;
                    }
                    .container {
                        padding: 15px 40px;
                    }
                    .header-logos {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        margin-bottom: 5px;
                    }
                    .header-logos img {
                        height: 50px;
                        object-fit: contain;
                    }
                    .header-title {
                        text-align: center;
                        flex: 1;
                    }
                    .header-title h1 {
                        font-size: 16px;
                        font-weight: 900;
                        color: #003366;
                        margin: 0;
                    }
                    .header-title h2 {
                        font-size: 11px;
                        font-weight: 700;
                        color: #003366;
                        margin: 3px 0 0 0;
                    }
                    .info-section {
                        display: flex;
                        justify-content: space-between;
                        margin-bottom: 10px;
                        margin-top: 10px;
                    }
                    .info-fields {
                        flex: 1;
                        padding-right: 20px;
                    }
                    .info-row {
                        display: flex;
                        align-items: flex-end;
                        margin-bottom: 8px;
                        font-size: 13px;
                        font-weight: bold;
                    }
                    .info-label {
                        width: 180px;
                    }
                    .info-value {
                        flex: 1;
                        border-bottom: 1px dashed #666;
                        padding-bottom: 2px;
                        font-weight: normal;
                    }
                    .signature-box {
                        width: 140px;
                        height: 140px;
                        border: 1px solid #000;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: flex-start;
                        padding-top: 10px;
                    }
                    .signature-box span {
                        font-size: 12px;
                        font-weight: bold;
                        text-align: center;
                    }
                    .section-header {
                        background-color: #002244;
                        color: white;
                        padding: 5px 10px;
                        font-size: 12px;
                        font-weight: bold;
                        margin-top: 10px;
                        margin-bottom: 5px;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        text-align: center;
                    }
                    th, td {
                        border: 1px solid #000;
                        padding: 5px 4px;
                        font-size: 12px;
                    }
                    th {
                        background-color: #f2f2f2;
                        font-weight: bold;
                    }
                    .bold-row td {
                        font-weight: bold;
                    }
                    .left-align {
                        text-align: left;
                    }
                    .footer-page {
                        display: flex;
                        justify-content: space-between;
                        margin-top: 15px;
                        font-size: 12px;
                        font-weight: bold;
                    }
                </style>
            </head>
            <body onload="window.print()">
                <div class="container">
                    <div class="header-logos">
                        <img src="img/logo-acme-marine.png" alt="Acme Group" style="height:60px;">
                        <div class="header-title">
                            <h1>PHIẾU CHẤM ĐIỂM THỰC HÀNH</h1>
                            <h2>PRACTICAL ASSESSMENT SHEET</h2>
                        </div>
                        <img src="img/logo-acme-catamarans.png" alt="Acme" style="height:45px;">
                    </div>
                    
                    <div class="info-section">
                        <div class="info-fields">
                            <div class="info-row">
                                <div class="info-label">Họ và tên / Full name:</div>
                                <div class="info-value">${name}</div>
                            </div>
                            <div class="info-row">
                                <div class="info-label">Mã số nhân viên / Staff ID:</div>
                                <div class="info-value">${empId}</div>
                            </div>
                            <div class="info-row">
                                <div class="info-label">Ngày thi / Exam date:</div>
                                <div class="info-value">${printDate}</div>
                            </div>
                            <div class="info-row">
                                <div class="info-label">Chủ đề đào tạo / Training topic:</div>
                                <div class="info-value">${topic}</div>
                            </div>
                            <div class="info-row">
                                <div class="info-label">Phòng ban / Department:</div>
                                <div class="info-value">${dept}</div>
                            </div>
                        </div>
                        <div style="display: flex; gap: 15px; align-items: center; margin-right: 0;">
                            <div class="avatar-box">
                                <img src="${avatarSrc}" style="width: 85px; height: 85px; object-fit: cover; border-radius: 50%; border: 3px solid #002244; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                            </div>
                            <div class="signature-box">
                            <span>Chữ ký thí sinh<br><br><span style="font-weight: normal; font-size: 10px;">Candidate Signature</span></span>
                        </div>
                    </div>
                    </div>

                    <div class="section-header">I. TIÊU CHÍ BẮT BUỘC / MANDATORY CRITERIA (TỐI ĐA 10 ĐIỂM / MAXIMUM 10 Pts)</div>
                    <table>
                        <tr>
                            <th style="width: 5%">STT</th>
                            <th style="width: 20%">Tiêu chí<br>Criteria</th>
                            <th style="width: 45%">Mô tả<br>Description</th>
                            <th style="width: 10%">Điểm tối đa<br>Max Pts</th>
                            <th style="width: 10%">Điểm đạt<br>Score</th>
                            <th style="width: 10%">Ghi chú<br>Notes</th>
                        </tr>
                        <tr>
                            <td>1</td>
                            <td class="left-align" style="font-weight:bold;">TRANG BỊ BẢO HỘ (PPE)</td>
                            <td class="left-align" style="font-weight:bold;">Mặc đầy đủ và đúng PPE trước khi bắt đầu công việc. / <span style="font-weight:normal;">Wear full and proper PPE before starting work.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">0.5</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>2</td>
                            <td class="left-align" style="font-weight:bold;">CHUẨN BỊ KHU VỰC LÀM VIỆC<br><span style="font-weight:normal;">(Work area preparation)</span></td>
                            <td class="left-align" style="font-weight:bold;">Khu vực sạch sẽ, an toàn, dụng cụ & vật tư sẵn sàng. / <span style="font-weight:normal;">Work area clean, safe, tools & materials ready.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">0.5</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>3</td>
                            <td class="left-align" style="font-weight:bold;">HIỂU QUY TRÌNH & TRÌNH TỰ<br><span style="font-weight:normal;">(Understanding of Work Instruction)</span></td>
                            <td class="left-align" style="font-weight:bold;">Hiểu rõ quy trình, thứ tự bước và các điểm quan trọng. / <span style="font-weight:normal;">Understand the process, sequence and key points.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">1.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>4</td>
                            <td class="left-align" style="font-weight:bold;">CHỌN ĐÚNG DỤNG CỤ & VẬT TƯ<br><span style="font-weight:normal;">(Tools & Material selection)</span></td>
                            <td class="left-align" style="font-weight:bold;">Chọn và kiểm tra đúng dụng cụ, thiết bị, vật tư. / <span style="font-weight:normal;">Select and check correct tools, equipment, materials.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">1.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>5</td>
                            <td class="left-align" style="font-weight:bold;">THỰC HIỆN ĐÚNG QUY TRÌNH<br><span style="font-weight:normal;">(Process excution)</span></td>
                            <td class="left-align" style="font-weight:bold;">Thực hiện đúng từng bước theo WI. / <span style="font-weight:normal;">Execute each step correctly per WI.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">4.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>6</td>
                            <td class="left-align" style="font-weight:bold;">TỰ KIỂM TRA<br><span style="font-weight:normal;">(Self check)</span></td>
                            <td class="left-align" style="font-weight:bold;">Tự kiểm tra trước khi báo QC-Leader.<br><span style="font-weight:normal;">/ Self-check before requesting inspection.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">1.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>7</td>
                            <td class="left-align" style="font-weight:bold;">CHẤT LƯỢNG SẢN PHẨM<br><span style="font-weight:normal;">(Product quality)</span></td>
                            <td class="left-align" style="font-weight:bold;">Đạt yêu cầu QC: kích thước, hoàn thiện, độ bám dính, căn chỉnh, không lỗi. / <span style="font-weight:normal;">Meet QC requirements: dimension, finish, bonding...</span></td>
                            <td style="font-weight:bold; font-size: 14px;">1.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>8</td>
                            <td class="left-align" style="font-weight:bold;">AN TOÀN - VỆ SINH - MT (HSE<br><span style="font-weight:normal;">practices)</span></td>
                            <td class="left-align" style="font-weight:bold;">Làm việc an toàn, xử lý hóa chất đúng, giữ vệ sinh, xử lý rác thải đúng quy định. / <span style="font-weight:normal;">Work safely, handle chemicals, keep clean.</span></td>
                            <td style="font-weight:bold; font-size: 14px;">1.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr class="bold-row" style="font-size: 14px;">
                            <td colspan="3" style="text-align: right; padding-right: 15px;">TỔNG ĐIỂM BẮT BUỘC / TOTAL MANDATORY SCORE:</td>
                            <td>10.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                    </table>

                    <div class="section-header">II. ĐIỂM THƯỞNG / BONUS POINTS (TỐI ĐA +2.0 / MAXIMUM 2 Pts)</div>
                    <table>
                        <tr>
                            <th style="width: 5%">STT</th>
                            <th style="width: 65%">Hạng mục cộng điểm / Bonus Category</th>
                            <th style="width: 10%">Điểm<br>Pts</th>
                            <th style="width: 10%">Điểm đạt<br>Score</th>
                            <th style="width: 10%">Ghi chú<br>Notes</th>
                        </tr>
                        <tr>
                            <td>1</td>
                            <td class="left-align" style="font-weight:bold;">Đề xuất cải tiến hữu ích / <span style="font-weight:normal;">Useful improvement suggestion</span></td>
                            <td>+0.5</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>2</td>
                            <td class="left-align" style="font-weight:bold;">Hỗ trợ đồng đội hiệu quả / <span style="font-weight:normal;">Help team effectively</span></td>
                            <td>+0.5</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>3</td>
                            <td class="left-align" style="font-weight:bold;">Sản phẩm thẩm mỹ đẹp, hoàn thiện tốt / <span style="font-weight:normal;">Good finishing</span></td>
                            <td>+0.25</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>4</td>
                            <td class="left-align" style="font-weight:bold;">Dụng cụ, vật tư sắp xếp ngăn nắp / <span style="font-weight:normal;">Tools & materials well arranged</span></td>
                            <td>+0.25</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>5</td>
                            <td class="left-align" style="font-weight:bold;">Thực hành gọn gàng, không lãng phí / <span style="font-weight:normal;">Clean & efficient work</span></td>
                            <td>+0.25</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr>
                            <td>6</td>
                            <td class="left-align" style="font-weight:bold;">Giữ khu vực làm việc xuất sắc / <span style="font-weight:normal;">Keep working area clean</span></td>
                            <td>+0.25</td>
                            <td></td>
                            <td></td>
                        </tr>
                        <tr class="bold-row" style="font-size: 14px;">
                            <td colspan="2" style="text-align: right; padding-right: 15px;">TỔNG ĐIỂM THƯỞNG / TOTAL BONUS:</td>
                            <td>+2.0</td>
                            <td></td>
                            <td></td>
                        </tr>
                    </table>
                    
                    <div style="text-align: center; margin-top: 15px; font-weight: bold; font-size: 14px;">
                        TỔNG ĐIỂM / TOTAL SCORE: ( _____ / 10 )
                    </div>

                    <div class="footer-page">
                        <div>Technical/Training Center</div>
                        <div>Page 1/1</div>
                    </div>
                </div>
            </body>
            </html>`;
            } else if (formType === 'TRAC_NGHIEM') {
                // TRƯỚC ĐÂY: điều kiện này viết là "formType !== 'BAO_CAO'" — hồi đó chỉ có 3 loại phiếu
                // (TRAC_NGHIEM/THUC_HANH/BAO_CAO) nên viết phủ định kiểu này vẫn đúng ý "còn lại là Trắc
                // Nghiệm". Sau khi thêm loại phiếu KHAO_SAT, điều kiện phủ định này vô tình bắt luôn cả
                // KHAO_SAT (vì KHAO_SAT cũng "!== BAO_CAO"), khiến chọn Khảo Sát mà bấm In lại ra nhầm
                // Phiếu Trắc Nghiệm. Đổi thành so sánh đúng tên loại phiếu để chỉ khớp đúng Trắc Nghiệm.
                html = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Print Answer Sheet</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&display=swap');
                @media print { @page { margin: 0; size: A4 portrait; } }
                body {
                    font-family: 'Roboto', Arial, sans-serif;
                    margin: 0;
                    padding: 0;
                    background: #fff;
                    color: #000;
                    width: 210mm; /* A4 width */
                    box-sizing: border-box;
                }
                .container {
                    padding: 20px 40px;
                }
                .header-logos {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 10px;
                }
                .header-logos img {
                    height: 50px;
                    object-fit: contain;
                }
                .header-title {
                    text-align: center;
                    margin-bottom: 20px;
                }
                .header-title h1 {
                    font-size: 20px;
                    font-weight: 900;
                    color: #003366; /* Acme Blue */
                    margin: 0;
                    text-transform: uppercase;
                }
                .header-title h2 {
                    font-size: 14px;
                    font-weight: 700;
                    color: #003366;
                    margin: 5px 0 0 0;
                }
                .section-title {
                    background-color: #002244;
                    color: white;
                    padding: 6px 10px;
                    font-size: 13px;
                    font-weight: bold;
                    margin: 15px 0 10px 0;
                }
                .info-box {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 20px;
                }
                .info-fields {
                    flex: 1;
                }
                .info-row {
                    display: flex;
                    align-items: flex-end;
                    margin-bottom: 15px;
                    font-size: 13px;
                    font-weight: bold;
                }
                .info-label {
                    width: 200px;
                }
                .info-value {
                    flex: 1;
                    border-bottom: 1px dashed #666;
                    padding-bottom: 2px;
                    margin-right: 20px;
                    font-weight: normal;
                }
                .signature-box {
                    width: 150px;
                    height: 120px;
                    border: 2px solid #000;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: flex-start;
                    padding-top: 10px;
                }
                .signature-box span {
                    font-size: 12px;
                    font-weight: bold;
                    text-align: center;
                }
                
                table {
                    width: 100%;
                    border-collapse: collapse;
                    text-align: center;
                }
                th, td {
                    border: 1px solid #000;
                    padding: 8px;
                }
                th {
                    background-color: #002244;
                    color: white;
                    font-size: 13px;
                }
                .circle {
                    display: inline-block;
                    width: 20px;
                    height: 20px;
                    border: 1px solid #333;
                    border-radius: 50%;
                }
                
                .bonus-table th {
                    background-color: transparent;
                    color: #000;
                    font-size: 12px;
                }
                .bonus-table td {
                    text-align: left;
                    font-size: 12px;
                    padding: 5px;
                }
                
                .footer {
                    display: flex;
                    justify-content: space-between;
                    margin-top: 20px;
                    font-size: 13px;
                    font-weight: bold;
                }
                
                @media print {
                    @page { margin: 0; size: A4 portrait; }
                    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header-logos">
                    <img src="img/logo-acme-marine.png" alt="Acme Group" style="height:60px;">
                    <div class="header-title">
                        <h1>PHIẾU TRẢ LỜI TRẮC NGHIỆM</h1>
                        <h2>MULTIPLE CHOICE ANSWER SHEET</h2>
                    </div>
                    <img src="img/logo-acme-catamarans.png" alt="Acme" style="height:45px;">
                </div>
                
                <div class="section-title">THÔNG TIN THÍ SINH / CANDIDATE INFORMATION</div>
                
                <div class="info-box">
                    <div class="info-fields">
                        <div class="info-row">
                            <div class="info-label">Họ và tên / Full name:</div>
                            <div class="info-value">${name}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Mã số nhân viên / Staff ID:</div>
                            <div class="info-value">${empId}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Ngày thi / Exam date:</div>
                            <div class="info-value" style="font-weight: bold;">${printDate}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Chủ đề đào tạo / Training topic:</div>
                            <div class="info-value" style="font-size:12px;">${topic}</div>
                        </div>
                        <div class="info-row">
                            <div class="info-label">Phòng ban / Department:</div>
                            <div class="info-value">${dept}</div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 15px; align-items: center; margin-right: 0;">
                        <div class="avatar-box">
                            <img src="${avatarSrc}" style="width: 85px; height: 85px; object-fit: cover; border-radius: 50%; border: 3px solid #002244; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
                        </div>
                        <div class="signature-box">
                        <span>Chữ ký thí sinh<br><span style="font-size:10px; font-weight:normal;">Candidate Signature</span></span>
                    </div>
                </div>
                </div>
                
                <div class="section-title">BÀI LÀM / ANSWERS</div>
                
                <table>
                    <thead>
                        <tr>
                            <th rowspan="2" style="width: 15%;">Câu hỏi<br><span style="font-size:10px; font-weight:normal;">Question</span></th>
                            <th colspan="4">Đáp án / Answer (Chọn 1 / Choose 1)</th>
                        </tr>
                        <tr>
                            <th style="width: 20%;">A</th>
                            <th style="width: 20%;">B</th>
                            <th style="width: 20%;">C</th>
                            <th style="width: 20%;">D</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Array.from({ length: 10 }).map((_, i) => `
                        <tr>
                            <td style="font-weight:bold;">${i + 1}</td>
                            <td><div class="circle"></div></td>
                            <td><div class="circle"></div></td>
                            <td><div class="circle"></div></td>
                            <td><div class="circle"></div></td>
                        </tr>
                        `).join('')}
                    </tbody>
                </table>
                
                <div class="section-title">CÂU HỎI PHỤ - ĐIỂM THƯỞNG / BONUS QUESTIONS (TỐI ĐA +2 ĐIỂM / MAXIMUM +2 PTS)</div>
                
                <table class="bonus-table">
                    <thead>
                        <tr>
                            <th style="font-weight:bold; text-align:center; width:5%;">STT</th>
                            <th style="font-weight:bold; text-align:center;">Mô tả<br><span style="font-weight:normal;">Description</span></th>
                            <th style="font-weight:bold; text-align:center; width:15%;">Điểm tối đa<br><span style="font-weight:normal;">Max Pts</span></th>
                            <th style="font-weight:bold; text-align:center; width:15%;">Điểm đạt<br><span style="font-weight:normal;">Score</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr><td style="text-align:center;">1</td><td><strong>Câu hỏi mở rộng kiến thức</strong> / Knowledge extension question</td><td style="text-align:center;">+0.5</td><td></td></tr>
                        <tr><td style="text-align:center;">2</td><td><strong>Câu hỏi tình huống thực tế</strong> / Real-life scenario question</td><td style="text-align:center;">+0.5</td><td></td></tr>
                        <tr><td style="text-align:center;">3</td><td><strong>Câu hỏi liên quan đến QC-HSE</strong> / QC-HSE related question</td><td style="text-align:center;">+0.5</td><td></td></tr>
                        <tr><td style="text-align:center;">4</td><td><strong>Câu hỏi về quy trình-bước quan trọng</strong> / Process-key step question</td><td style="text-align:center;">+0.5</td><td></td></tr>
                    </tbody>
                </table>
                
                <div class="footer">
                    <div>Technical/Training Center</div>
                    <div style="font-size:16px;"><strong>TỔNG ĐIỂM / TOTAL SCORE: ( ________ / 10 )</strong></div>
                    <div>Page 1/1</div>
                </div>
            </div>
            <script>
                window.onload = function() { setTimeout(function() { window.print(); window.close(); }, 500); };
            <\/script>
        </body>
        </html>
        `;

            } else if (formType === 'BAO_CAO') {
                // ====== BÁO CÁO TỔNG: Training Report & Competency Assessment ======
                const empList = window._printAs_currentEmpList || [];

                // Extract all topics from the dropdown
                let topicsArray = [];
                let dayCodes = [];
                const dVal = document.getElementById('printAs_examDate') ? document.getElementById('printAs_examDate').value : '';
                let fDate = dVal;
                if (fDate && fDate.includes('-')) {
                    const parts = fDate.split('-');
                    if (parts[0].length === 4) fDate = parts[2] + '/' + parts[1] + '/' + parts[0];
                }
                if (fDate && typeof _tsDailySchedules !== 'undefined' && _tsDailySchedules[fDate] && _tsDailySchedules[fDate].codes) {
                    // Ưu tiên 1: dữ liệu đã nạp vào _tsDailySchedules (khi modal đã mở)
                    dayCodes = _tsDailySchedules[fDate].codes;
                } else if (fDate && typeof getTrainingScheduleInfo === 'function') {
                    // Ưu tiên 2: đọc trực tiếp từ dailySchedules theo đúng ngày đã chọn
                    const _baoNgayInfo = getTrainingScheduleInfo() || {};
                    const _baoNgayList = Array.isArray(_baoNgayInfo.dailySchedules) ? _baoNgayInfo.dailySchedules : [];
                    const _baoNgayEntry = _baoNgayList.find(s => s && s.dayId === fDate);
                    if (_baoNgayEntry && Array.isArray(_baoNgayEntry.codes) && _baoNgayEntry.codes.length > 0) {
                        dayCodes = _baoNgayEntry.codes;
                    } else if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && weeklyTrainingProgram.codes) {
                        // Fallback cuối: dùng toàn bộ quy trình cả tuần
                        dayCodes = weeklyTrainingProgram.codes;
                    }
                } else if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && weeklyTrainingProgram.codes) {
                    // Fallback cuối: dùng toàn bộ quy trình cả tuần
                    dayCodes = weeklyTrainingProgram.codes;
                }

                // Build bilingual map fresh from pdfFiles
                const _bilingualMap2 = {};
                const _srcFiles2 = (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) ? pdfFiles : [];
                if (_srcFiles2.length > 0) {
                    _srcFiles2.forEach(p => {
                        if (!p) return;
                        const m = (p.vi || p.en || '').match(/^([A-Za-z0-9\-]+)/);
                        if (m) _bilingualMap2[m[1].toUpperCase()] = { vi: p.vi || '', en: p.en || '' };
                    });
                } else if (window._pdfCodeMap && Object.keys(window._pdfCodeMap).length > 0) {
                    Object.assign(_bilingualMap2, window._pdfCodeMap);
                }

                const _customTopicMap = (typeof getCustomTopicMap === 'function') ? getCustomTopicMap() : new Map();
                const customInDay = []; // nội dung KHÔNG có WI trong buổi này (có cột điểm riêng theo tên)
                topicsArray = dayCodes.map(c => {
                    const codeKey = c.trim().toUpperCase();
                    let title = c;
                    let alreadyFormatted = false;
                    const _ct = (!_bilingualMap2[codeKey]) ? _customTopicMap.get(String(c).trim().toLowerCase()) : null;
                    if (_ct) {
                        customInDay.push(_ct);
                        return (_ct.vi && _ct.en && _ct.vi.toLowerCase() !== _ct.en.toLowerCase()) ? `${_ct.vi} / ${_ct.en}` : (_ct.vi || _ct.en || c);
                    }

                    if (_bilingualMap2[codeKey]) {
                        const p = _bilingualMap2[codeKey];
                        const escCode = c.replace(/[-]/g, '\\-');
                        const stripRe = new RegExp('^' + escCode + '[\\s\\-]*', 'i');
                        const viPart = p.vi ? p.vi.replace(stripRe, '').trim() : '';
                        const enPart = p.en ? p.en.replace(stripRe, '').trim() : '';
                        if (viPart && enPart && viPart.toLowerCase() !== enPart.toLowerCase()) {
                            title = `${c} - ${viPart} / ${enPart}`;
                        } else {
                            title = `${c} - ${viPart || enPart}`;
                        }
                        alreadyFormatted = true;
                    }
                    else if (typeof allResources !== 'undefined' && Array.isArray(allResources)) {
                        const res = allResources.find(r => r && r.name && r.name.toLowerCase().startsWith(c.toLowerCase()));
                        if (res) title = res.name;
                    }

                    if (!alreadyFormatted) {
                        title = title.replace(/\.(pdf|docx?|pptx?|xlsx?)$/i, '');
                        title = title.replace(/^([a-zA-Z]+)-(\d+)-?(.*)$/, function (match, p1, p2, p3) {
                            let rest = p3 ? ' - ' + p3.replace(/-/g, ' ') : '';
                            return p1 + '-' + p2 + rest;
                        });
                        title = title.replace(/\s+/g, ' ').trim();
                    }
                    return title;
                });
                let allTopicsText = topicsArray.join(' &nbsp;|&nbsp; ') || '......................................................';


                // Build section 4 rows
                let contentRows = '';
                let sopRefsArr = [];
                const contentRowCount = Math.max(4, topicsArray.length);
                for (let i = 0; i < contentRowCount; i++) {
                    const fullTopic = topicsArray[i] || '';
                    let sopRef = '';
                    let tText = fullTopic;

                    if (fullTopic.includes(' - ')) {
                        const parts = fullTopic.split(' - ');
                        sopRef = parts[0].trim();
                        tText = parts.slice(1).join(' - ').trim();
                        if (sopRef && !sopRefsArr.includes(sopRef)) sopRefsArr.push(sopRef);
                    }

                    contentRows += `<tr><td style="text-align:center;">${i + 1}</td><td contenteditable="true">${tText}</td><td contenteditable="true" style="text-align:center;font-weight:bold;">${sopRef}</td><td style="text-align:center;"><input type="checkbox"></td><td style="text-align:center;"><input type="checkbox"></td><td contenteditable="true"></td></tr>`;
                }
                let allSopRefs = sopRefsArr.join(', ');
                // Nội dung không có WI: thêm cột điểm riêng (khoá = tên EN/VI), nhãn cột hiển thị tên 2 ngôn ngữ.
                const sopLabelMap = {};
                customInDay.forEach(ct => {
                    if (!sopRefsArr.includes(ct.key)) sopRefsArr.push(ct.key);
                    sopLabelMap[ct.key] = (ct.vi && ct.en && ct.vi.toLowerCase() !== ct.en.toLowerCase()) ? `${ct.vi} / ${ct.en}` : (ct.vi || ct.en || ct.key);
                });
                const customTopicByKey = {};
                customInDay.forEach(ct => { customTopicByKey[ct.key] = ct; });

                const scoreOpts = `<option value=""></option><option value="10">10</option><option value="9.5">9.5</option><option value="9">9</option><option value="8.5">8.5</option><option value="8">8</option><option value="7.5">7.5</option><option value="7">7</option><option value="6.5">6.5</option><option value="6">6</option><option value="5.5">5.5</option><option value="5">5</option><option value="4.5">4.5</option><option value="4">4</option><option value="3.5">3.5</option><option value="3">3</option><option value="2.5">2.5</option><option value="2">2</option><option value="1.5">1.5</option><option value="1">1</option><option value="0.5">0.5</option><option value="0">0</option>`;

                let scoreHeaders = '';
                let scoreCellsTemplate = '';
                let summaryRows = '';
                if (sopRefsArr.length > 0) {
                    sopRefsArr.forEach((sop, index) => {
                        scoreHeaders += `<th style="width:70px;">Điểm số ${sopLabelMap[sop] || sop} (LT/TH)<br>(Score Th/Pr)</th>\n`;
                        scoreCellsTemplate += `<td style="text-align:center;border:1px solid #000;padding:2px;font-size:11px;vertical-align:middle;">
                            <div class="score-input-container no-print" style="display:flex;justify-content:center;gap:2px;">
                                <select class="score-sel no-print-arrow" onchange="updateScore(this)" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;text-align-last:center;" title="Lý thuyết - ${sop}">${scoreOpts}</select>
                                <select class="score-sel no-print-arrow" onchange="updateScore(this)" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;text-align-last:center;" title="Thực hành - ${sop}">${scoreOpts}</select>
                            </div>
                            <div class="print-score-text" style="font-size:10px;font-weight:bold;"></div>
                        </td>\n`;
                        summaryRows += `<div class="summary-box">Số người đạt / Achieved - ${sopLabelMap[sop] || sop}: <span id="sum-achieved-${index}" class="val" contenteditable="true"></span> người (people)</div>
                    <div class="summary-box">Số người không đạt / Not Achieved - ${sopLabelMap[sop] || sop}: <span id="sum-failed-${index}" class="val" contenteditable="true"></span> người (people)</div>`;
                    });
                } else {
                    scoreHeaders = `<th style="width:80px;">Điểm số (LT/TH)<br>(Score Th/Pr)</th>`;
                    scoreCellsTemplate = `<td style="text-align:center;border:1px solid #000;padding:2px;font-size:11px;vertical-align:middle;">
                            <div class="score-input-container no-print" style="display:flex;justify-content:center;gap:2px;">
                                <select class="score-sel no-print-arrow" onchange="updateScore(this)" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;text-align-last:center;" title="Lý thuyết">${scoreOpts}</select>
                                <select class="score-sel no-print-arrow" onchange="updateScore(this)" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;text-align-last:center;" title="Thực hành">${scoreOpts}</select>
                            </div>
                            <div class="print-score-text" style="font-size:10px;font-weight:bold;"></div>
                        </td>`;
                    summaryRows = `<div class="summary-box">Số người đạt / Achieved: <span id="sum-achieved-0" class="val" contenteditable="true"></span> người (people)</div>
                    <div class="summary-box">Số người không đạt / Not Achieved: <span id="sum-failed-0" class="val" contenteditable="true"></span> người (people)</div>`;
                }

                // Tạo hàng trong bảng danh sách tham dự từ empList
                let attendanceRows = '';
                const rowCount = Math.max(1, empList.length);
                for (let i = 0; i < rowCount; i++) {
                    const emp = empList[i] || null;
                    const no = i + 1;
                    const empName = emp ? emp.name : '';
                    const empCode = emp ? (emp.empId || '') : '';
                    const safeEmpId = (empCode || ('row_' + i)).replace(/[^a-zA-Z0-9_]/g, '_');

                    let empPos = '';
                    let avatarSrc = '';
                    if (emp) {
                        let posVi = String(emp.position || emp.role || 'Công Nhân');
                        let posEn = 'Worker';
                        const posCheck = posVi.toLowerCase();
                        if (posCheck.includes('đốc công') || posCheck.includes('quản đốc') || posCheck.includes('foreman') || posCheck.includes('fm')) posEn = 'Foreman';
                        else if (posCheck.includes('nhóm trưởng') || posCheck.includes('team leader') || posCheck.includes('leader') || posCheck.includes('tl')) posEn = 'Team Leader';
                        else if (/qc|kiểm/i.test(posCheck)) posEn = 'QC Inspector';
                        empPos = `${posVi} / ${posEn}`;
                        avatarSrc = emp.avatar ? emp.avatar : (empName ? `${__avt(encodeURIComponent(empName))}` : '');
                    }

                    // Build per-row score cells with unique IDs
                    let rowScoreCells = '';
                    if (sopRefsArr.length > 0) {
                        sopRefsArr.forEach((sop, sopIdx) => {
                            const safeSop = sop.replace(/[^a-zA-Z0-9_]/g, '_');
                            // Tự động dò điểm đã có sẵn của nhân viên cho đúng mã quy trình này, để không
                            // phải nhập tay lại — chỉ áp dụng khi có emp thật (không phải hàng trống).
                            let theoryVal = null, practiceVal = null;
                            let isTheoryAbsent = false, isPracticeAbsent = false;
                            let theoryHasReason = false, practiceHasReason = false;
                            if (emp) {
                                // Nội dung không có WI -> dò theo tên 2 ngôn ngữ; nội dung có WI -> dò theo mã như cũ.
                                const skillObj = customTopicByKey[sop]
                                    ? findEmpSkillForCustomTopic(emp, customTopicByKey[sop])
                                    : findEmpSkillForSopCode(emp, sop);
                                const foundVal = skillObj ? skillObj.val : null;
                                if (foundVal && typeof foundVal === 'object') {
                                    theoryVal = Number(foundVal.theory);
                                    practiceVal = Number(foundVal.practice);
                                } else if (foundVal === 'PASS') { theoryVal = 9; practiceVal = 9; }
                                else if (foundVal === 'FAIL') { theoryVal = 4; practiceVal = 4; }
                                // Kỹ năng chỉ có 1 phần (đã bỏ tích LT hoặc TH): chỉ hiện điểm phần đó
                                if (skillObj && skillObj.parts === 'practice') theoryVal = null;
                                else if (skillObj && skillObj.parts === 'theory') practiceVal = null;

                                // Chưa có kỹ năng hoàn tất -> dò tiếp trạng thái "đang chờ" (đã có 1 nửa,
                                // nửa kia vắng mặt vì lý do riêng) để không bỏ trống hoàn toàn ô điểm —
                                // hiện rõ nửa đã có + "Vắng" cho nửa còn thiếu, thay vì im lặng để trống.
                                const _customT = customTopicByKey[sop] || null;
                                const _topicNames = _customT ? customTopicNameSet(_customT) : null;
                                if (theoryVal === null && practiceVal === null && typeof getEmployeePendingSkills === 'function') {
                                    const targetKey = 'code:' + String(sop).trim().toUpperCase();
                                    const pendingMatch = (getEmployeePendingSkills(emp.empId) || []).find(p => _customT
                                        ? (p.data && [p.data.label, p.data.labelVi, p.data.labelEn].some(n => nameMatchesTopicSet(_topicNames, n)))
                                        : p.skillKey === targetKey);
                                    if (pendingMatch) {
                                        const pd = pendingMatch.data;
                                        // isTheoryAbsent/isPracticeAbsent = "nửa này còn thiếu" (vào nhánh Đang
                                        // chờ), tách riêng theoryHasReason/practiceHasReason = "có lý do ghi
                                        // nhận" để chọn đúng chữ hiển thị (Vắng vs Chưa thi) mà KHÔNG đổi việc
                                        // có tính điểm trung bình non hay không.
                                        if (pd.theory) theoryVal = Number(pd.theory.val); else { isTheoryAbsent = true; theoryHasReason = !!(pd.theoryReasonVi || pd.theoryReasonEn); }
                                        if (pd.practice) practiceVal = Number(pd.practice.val); else { isPracticeAbsent = true; practiceHasReason = !!(pd.practiceReasonVi || pd.practiceReasonEn); }
                                    }
                                }

                                // Vẫn chưa thấy gì -> dò tiếp lịch sử "Vắng mặt: X" (vắng CẢ BUỔI, không
                                // phải "đang chờ" 1 nửa) khớp đúng mã quy trình này, để không bỏ trống ô
                                // điểm của người vắng hẳn cả buổi hôm đó.
                                if (theoryVal === null && practiceVal === null && !isTheoryAbsent && !isPracticeAbsent &&
                                    Array.isArray(emp.history) && typeof getSkillPendingKey === 'function') {
                                    const targetKey = 'code:' + String(sop).trim().toUpperCase();
                                    // Nội dung không có WI: khớp "Vắng mặt: X" / "Absent: X" theo tên VI/EN (không có mã để so khóa)
                                    const fullAbsence = emp.history.find(h => h && h.result === 'ABSENT' && (_customT
                                        ? ((String(h.courseVi || '').indexOf('Vắng mặt: ') === 0 && nameMatchesTopicSet(_topicNames, h.courseVi))
                                            || (String(h.courseEn || '').indexOf('Absent: ') === 0 && nameMatchesTopicSet(_topicNames, h.courseEn)))
                                        : (h.courseVi && h.courseVi.indexOf('Vắng mặt: ') === 0 &&
                                            getSkillPendingKey(h.courseVi.slice('Vắng mặt: '.length), '') === targetKey)));
                                    if (fullAbsence) { isTheoryAbsent = true; isPracticeAbsent = true; theoryHasReason = true; practiceHasReason = true; }
                                }
                            }
                            // Dùng <input type="number"> thay vì <select> chỉ có sẵn 0/0.5/1/... — điểm
                            // thật có thể lẻ hơn nữa (VD 8.75) và trước đây KHÔNG có option nào khớp nên
                            // dropdown luôn hiện trống, không tự điền được cũng không chọn tay được.
                            const scoreValAttr = (v) => (v !== null && v !== undefined && !isNaN(v)) ? v : '';
                            const printTextHtml = formatPrintScoreText(theoryVal, practiceVal, isTheoryAbsent, isPracticeAbsent, theoryHasReason, practiceHasReason);
                            rowScoreCells += `<td style="text-align:center;border:1px solid #000;padding:2px;font-size:11px;vertical-align:middle;">
                                <div class="score-input-container no-print" style="display:flex;justify-content:center;gap:2px;">
                                    <input type="number" id="sc_${safeEmpId}_${safeSop}_lt" data-draft-id="sc_${safeEmpId}_${safeSop}_lt" class="score-sel no-print-arrow" onchange="updateScore(this)" min="0" max="10" step="0.25" value="${scoreValAttr(theoryVal)}" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;" title="Lý thuyết - ${sop}">
                                    <input type="number" id="sc_${safeEmpId}_${safeSop}_pr" data-draft-id="sc_${safeEmpId}_${safeSop}_pr" class="score-sel no-print-arrow" onchange="updateScore(this)" min="0" max="10" step="0.25" value="${scoreValAttr(practiceVal)}" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;" title="Thực hành - ${sop}">
                                </div>
                                <div class="print-score-text" style="font-size:10px;font-weight:bold;">${printTextHtml}</div>
                            </td>\n`;
                        });
                    } else {
                        rowScoreCells = `<td style="text-align:center;border:1px solid #000;padding:2px;font-size:11px;vertical-align:middle;">
                            <div class="score-input-container no-print" style="display:flex;justify-content:center;gap:2px;">
                                <input type="number" id="sc_${safeEmpId}_gen_lt" data-draft-id="sc_${safeEmpId}_gen_lt" class="score-sel no-print-arrow" onchange="updateScore(this)" min="0" max="10" step="0.25" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;" title="Lý thuyết">
                                <input type="number" id="sc_${safeEmpId}_gen_pr" data-draft-id="sc_${safeEmpId}_gen_pr" class="score-sel no-print-arrow" onchange="updateScore(this)" min="0" max="10" step="0.25" style="width:34px;font-size:11px;padding:0;border:1px solid #ccc;border-radius:2px;background:#fff;text-align:center;" title="Thực hành">
                            </div>
                            <div class="print-score-text" style="font-size:10px;font-weight:bold;"></div>
                        </td>`;
                    }

                    attendanceRows += `
                    <tr style="height:28px;">
                        <td class="no-print" style="text-align:center;padding:0;">
                            <button type="button" onclick="removeAttendeeRow(this)" title="Bỏ người này khỏi danh sách (vắng mặt / thi TH ngày khác)" style="width:16px;height:16px;border:none;border-radius:50%;background:#ef4444;color:#fff;font-size:10px;line-height:16px;padding:0;cursor:pointer;">✕</button>
                        </td>
                        <td class="row-no" style="text-align:center;border:1px solid #000;padding:2px 4px;font-size:11px;">${no}</td>
                        <td style="border:1px solid #000;padding:2px 6px;font-size:11px;" contenteditable="true" data-draft-id="ce_${safeEmpId}_name">${empName}</td>
                        <td style="text-align:center;border:1px solid #000;padding:2px 4px;font-size:11px;" contenteditable="true" data-draft-id="ce_${safeEmpId}_code">${empCode}</td>
                        <td style="text-align:center;border:1px solid #000;padding:2px 4px;font-size:11px;" contenteditable="true" data-draft-id="ce_${safeEmpId}_pos">${empPos}</td>
                        <td style="text-align:center;border:1px solid #000;padding:2px;font-size:11px;">
                            ${avatarSrc ? `<img src="${avatarSrc}" alt="avatar" style="width:24px;height:24px;border-radius:50%;object-fit:cover;display:block;margin:0 auto;" onerror="this.src='${__avt(encodeURIComponent(empName))}'">` : ''}
                        </td>
                        ${rowScoreCells}
                    </tr>`;
                }

                html = `<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <title>Báo Cáo Đào Tạo & Đánh Giá Năng Lực</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700;900&display=swap');
        @media print {
            @page { margin: 4mm; size: A3 landscape; }
            .no-print { display: none !important; }
            .print-score-text { display: block !important; color: #000 !important; }
        }
        @media screen {
            .print-score-text { display: block; margin-top: 3px; color: #0055b8; }
        }
            body { zoom: 1; }
            .no-print-arrow {
                -webkit-appearance: none;
                -moz-appearance: none;
                appearance: none;
                border: none !important;
                background: transparent !important;
                color: #000;
            }
            .no-print-arrow::-ms-expand { display: none; }
        }
        * { box-sizing: border-box; }
        body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
            font-family: 'Roboto', Arial, sans-serif;
            margin: 0; padding: 0;
            background: #f0f0f0;
            color: #000;
        }
        .page-wrapper {
            width: 397mm;
            min-height: 270mm;
            margin: 10mm auto;
            background: #fff;
            padding: 5mm 8mm 4mm 8mm;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            position: relative;
        }
        .floating-actions {
            position: fixed;
            bottom: 24px; right: 24px;
            display: flex; flex-direction: column; gap: 10px;
            z-index: 9999;
        }
        /* Floating Print Button */
        .print-btn {
            background: linear-gradient(135deg, #002244, #0055b8);
            color: #fff;
            border: none; cursor: pointer;
            padding: 14px 28px;
            border-radius: 50px;
            font-size: 14px; font-weight: 900;
            font-family: 'Roboto', sans-serif;
            box-shadow: 0 6px 24px rgba(0,85,184,0.5);
            transition: all 0.2s;
            letter-spacing: 1px;
            display: flex; align-items: center; justify-content: center; gap: 8px;
        }
        .print-btn:hover { background: linear-gradient(135deg, #0055b8, #22d3ee); transform: translateY(-2px); }
        
        .save-server-btn {
            background: linear-gradient(135deg, #047857, #10b981);
            color: #fff; border: none; cursor: pointer;
            padding: 14px 28px; border-radius: 50px;
            font-size: 14px; font-weight: 900; font-family: 'Roboto', sans-serif;
            box-shadow: 0 6px 24px rgba(16,185,129,0.5);
            transition: all 0.2s; letter-spacing: 1px; display: flex; align-items: center; justify-content: center; gap: 8px;
        }
        .save-server-btn:hover { background: linear-gradient(135deg, #10b981, #34d399); transform: translateY(-2px); }
        /* Header logos */
        .doc-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
        .doc-header img { height: 65px; object-fit: contain; }
        .doc-header-title { text-align: center; flex: 1; padding: 0 10px; }
        .doc-header-title h1 { font-size: 32px; font-weight: 900; color: #002244; margin: 0 0 4px 0; text-transform: uppercase; }
        .doc-header-title p { font-size: 13px; font-weight: 600; color: #444; margin: 0; }
        /* Section headers */
        .section-hdr {
            background: #002244; color: #fff;
            font-size: 9.5px; font-weight: 900; text-transform: uppercase;
            padding: 3px 7px; margin: 0; letter-spacing: 0.5px;
        }
        .section-box { border: 1px solid #002244; margin-bottom: 5px; }
        /* Main 2-column layout */
        .main-grid { display: grid; grid-template-columns: 1fr 0.85fr; gap: 5px; margin-top: 5px; }
        /* Info fields */
        .field-row { display: flex; align-items: stretch; border-bottom: 1px solid #ccc; min-height: 22px; }
        .field-row:last-child { border-bottom: none; }
        .field-label { font-size: 9px; font-weight: 700; color: #333; padding: 2px 6px; min-width: 90px; flex-shrink: 0; display: flex; align-items: center; line-height: 1.2; }
        .field-label span { font-size: 8px; font-weight: 400; color: #777; display: block; }
        .field-value { flex: 1; font-size: 10px; font-weight: 600; padding: 2px 6px; border-left: 1px solid #ddd; display: flex; align-items: center; min-height: 22px; outline: none; }
        .field-value[contenteditable="true"]:hover { background: #fffde7; }
        .field-value[contenteditable="true"]:focus { background: #e8f4fd; outline: 1px solid #0055b8; }
        /* 2-col field row */
        .field-row-2col { display: grid; grid-template-columns: 1fr 1fr; }
        .field-row-2col .field-col { display: flex; align-items: stretch; border-bottom: 1px solid #ccc; min-height: 22px; }
        .field-row-2col .field-col:last-child { border-left: 1px solid #ccc; }
        /* Training objectives checkboxes */
        .objectives-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0; padding: 4px 6px; }
        .obj-item { display: flex; align-items: center; gap: 4px; font-size: 9px; margin-bottom: 3px; }
        .obj-item input[type=checkbox] { width: 12px; height: 12px; flex-shrink: 0; cursor: pointer; }
        /* Photo section */
        .photos-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; }
        .photo-slot {
            border: 1.5px dashed #aaa; height: 115px; display: flex; align-items: center; justify-content: center;
            cursor: pointer; background: #fafafa; font-size: 8.5px; color: #999; text-align: center;
            transition: border-color 0.2s, background 0.2s; position: relative; overflow: hidden;
        }
        .photo-slot:hover { border-color: #0055b8; background: #eef4ff; color: #0055b8; }
        .photo-slot img { width: 100%; height: 100%; object-fit: cover; position: absolute; top:0; left:0; }
        .photo-slot input[type=file] { display: none; }
        /* Training content table */
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #000; padding: 2px 4px; font-size: 9.5px; vertical-align: middle; }
        th { background: #f0f0f0; font-weight: 700; text-align: center; font-size: 9px; }
        .tbl-hdr-top { background: #002244; color: #fff; text-align: center; font-size: 9px; font-weight: 700; }
        /* Attendance table */
        .attend-table th { font-size: 8.5px; background: #e8e8e8; }
        /* Score guide */
        .score-guide { width: 100%; border-collapse: collapse; font-size: 8.5px; }
        .score-guide td { border: 1px solid #999; padding: 2px 4px; }
        .score-badge { display: inline-block; border-radius: 3px; padding: 1px 6px; font-weight: 900; font-size: 9px; }
        /* Summary boxes */
        .summary-box { border: 1px solid #aaa; padding: 2px 6px; font-size: 8.5px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px; }
        .summary-box .val { font-weight: 700; min-width: 30px; border-bottom: 1px solid #aaa; text-align: center; }
        /* Approval section */
        .approval-grid { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #002244; }
        .approval-col { border-right: 1px solid #002244; padding: 4px 6px; }
        .approval-col:last-child { border-right: none; }
        .approval-col .col-title { font-size: 8.5px; font-weight: 900; text-align: center; background: #e8ecf0; padding: 2px; margin-bottom: 4px; }
        .approval-col .sign-line { border-top: 1px dashed #aaa; margin-top: 80px; font-size: 8px; color: #666; padding-top: 2px; }
        .approval-col .date-line { font-size: 8px; margin-top: 4px; }
        /* Footer */
        .doc-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 4px; font-size: 9px; font-weight: 700; color: #555; }
    </style>
</head>
<body>

<!-- Floating Print Button -->
<div class="floating-actions no-print">
    <button class="save-server-btn" onclick="saveToServer()" id="btnSaveServer">
        ☁️ LƯU LÊN MÁY CHỦ
    </button>
    <button class="print-btn" onclick="window.print()">
        🖨️ IN BÁO CÁO
    </button>
</div>

<!-- File input hidden for photos -->
<input type="file" id="photoInput_0" accept="image/*" style="display:none" onchange="loadPhoto(this,0)">
<input type="file" id="photoInput_1" accept="image/*" style="display:none" onchange="loadPhoto(this,1)">
<input type="file" id="photoInput_2" accept="image/*" style="display:none" onchange="loadPhoto(this,2)">
<input type="file" id="photoInput_3" accept="image/*" style="display:none" onchange="loadPhoto(this,3)">

<div class="page-wrapper">
    <!-- ====== HEADER ====== -->
    <div class="doc-header">
        <img src="img/logo-acme-marine.png" alt="Acme Group">
        <div class="doc-header-title">
            <h1>Báo Cáo Đào Tạo &amp; Đánh Giá Năng Lực</h1>
            <p>Training Report &amp; Competency Assessment</p>
        </div>
        <img src="img/logo-acme-catamarans.png" alt="Acme Marine">
    </div>

    <!-- ====== MAIN GRID ====== -->
    <div class="main-grid">
        <!-- LEFT COLUMN -->
        <div>
            <!-- Section 1: Training Info -->
            <div class="section-box">
                <div class="section-hdr">1. Thông Tin Buổi Training / Training Information</div>
                <div class="field-row">
                    <div class="field-label">Chủ đề đào tạo /<br><span>Training Topic:</span></div>
                    <div class="field-value" contenteditable="true">${allTopicsText !== '......................................................' ? allTopicsText : ''}</div>
                </div>
                <div class="field-row-2col">
                    <div class="field-col">
                        <div class="field-label">Ngày đào tạo /<br><span>Training Date:</span></div>
                        <div class="field-value" contenteditable="true">${printDate}</div>
                    </div>
                    <div class="field-col">
                        <div class="field-label">Giờ bắt đầu /<br><span>Start Time:</span></div>
                        <div class="field-value" contenteditable="true">16:00</div>
                    </div>
                </div>
                <div class="field-row-2col">
                    <div class="field-col">
                        <div class="field-label">SOP / WI tham chiếu /<br><span>SOP/WI Reference:</span></div>
                        <div class="field-value" contenteditable="true">${allSopRefs}</div>
                    </div>
                    <div class="field-col">
                        <div class="field-label">Giờ kết thúc /<br><span>End Time:</span></div>
                        <div class="field-value" contenteditable="true">17:20</div>
                    </div>
                </div>
                <div class="field-row-2col">
                    <div class="field-col">
                        <div class="field-label">Bộ phận /<br><span>Department:</span></div>
                        <div class="field-value" contenteditable="true"></div>
                    </div>
                    <div class="field-col">
                        <div class="field-label">Người đào tạo /<br><span>Trainer Name:</span></div>
                        <div class="field-value" contenteditable="true">Demo Trainer - Technical</div>
                    </div>
                </div>
                <div class="field-row-2col">
                    <div class="field-col">
                        <div class="field-label">Khu vực sản xuất /<br><span>Production Area:</span></div>
                        <div class="field-value" contenteditable="true"></div>
                    </div>
                    <div class="field-col">
                        <div class="field-label">Địa điểm /<br><span>Location:</span></div>
                        <div class="field-value" contenteditable="true">Site B-Training Room</div>
                    </div>
                </div>
            </div>

            <!-- Section 2: Evidence Photos -->
            <div class="section-box">
                <div class="section-hdr">2. Hình Ảnh Buổi Training / Training Evidence Photos</div>
                <div class="photos-grid">
                    <div class="photo-slot" onclick="document.getElementById('photoInput_0').click()" id="photoSlot_0">
                        <div id="photoPlaceholder_0">📷<br>[ Insert Photo Here ]</div>
                    </div>
                    <div class="photo-slot" onclick="document.getElementById('photoInput_1').click()" id="photoSlot_1">
                        <div id="photoPlaceholder_1">📷<br>[ Insert Photo Here ]</div>
                    </div>
                    <div class="photo-slot" onclick="document.getElementById('photoInput_2').click()" id="photoSlot_2">
                        <div id="photoPlaceholder_2">📷<br>[ Insert Photo Here ]</div>
                    </div>
                    <div class="photo-slot" onclick="document.getElementById('photoInput_3').click()" id="photoSlot_3">
                        <div id="photoPlaceholder_3">📷<br>[ Insert Photo Here ]</div>
                    </div>
                </div>
                <!-- Score Guide labels below photos -->
                <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;text-align:center;padding:0 4px 3px 4px;gap:4px;">
                    <div style="font-size:7.5px;color:#555;">1. Lý Thuyết / THEORY</div>
                    <div style="font-size:7.5px;color:#555;">2. Thực Hành / PRACTICAL</div>
                    <div style="font-size:7.5px;color:#555;">3. Kiểm Tra Chất Lượng / QUALITY CHECK</div>
                    <div style="font-size:7.5px;color:#555;">4. Thảo Luận &amp; Hỏi Đáp / Q&amp;A</div>
                </div>
            </div>

            <!-- Section 3: Training Objectives -->
            <div class="section-box">
                <div class="section-hdr">3. Mục Tiêu Training / Training Objectives</div>
                <div class="objectives-grid">
                    <div class="obj-item"><input type="checkbox"> <span>Nhận thức an toàn /<br>Safety Awareness</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Tiêu chuẩn hóa quy trình /<br>Process Standardization</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Sử dụng đúng công cụ /<br>Tool Handling</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Yêu cầu chất lượng /<br>Quality Requirement</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Phòng ngừa lỗi /<br>Defect Prevention</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Thực hành thực tế /<br>Practical Demonstration</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Cập nhật quy trình /<br>New Procedure Update</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>5S &amp; Vệ sinh khu vực /<br>5S &amp; Clean Work Area</span></div>
                    <div class="obj-item"><input type="checkbox"> <span>Khác / Other: <span contenteditable="true" style="border-bottom:1px solid #aaa;min-width:50px;display:inline-block;"></span></span></div>
                </div>
            </div>

            <!-- Section 4: Training Content -->
            <div class="section-box">
                <div class="section-hdr">4. Nội Dung Training / Training Content</div>
                <table>
                    <thead>
                        <tr>
                            <th rowspan="2" style="width:22px;">No.</th>
                            <th rowspan="2">Nội dung đào tạo /<br>Training Item</th>
                            <th rowspan="2" style="width:60px;">SOP/WI Ref.</th>
                            <th colspan="2" class="tbl-hdr-top">Phương pháp / Method</th>
                            <th rowspan="2" style="width:50px;">Thời lượng /<br>Duration</th>
                        </tr>
                        <tr>
                            <th style="width:36px;">Lý thuyết<br>(Theory)</th>
                            <th style="width:36px;">Thực hành<br>(Practical)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${contentRows}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- RIGHT COLUMN -->
        <div>
            <!-- Section 5: Attendance & Test Result -->
            <div class="section-box">
                <div class="section-hdr">5. Danh Sách Tham Dự &amp; Kết Quả Kiểm Tra / Attendance &amp; Test Result</div>
                <table class="attend-table">
                    <thead>
                        <tr>
                            <th class="no-print" style="width:16px;"></th>
                            <th style="width:20px;">No.</th>
                            <th style="width:110px;">Họ và tên<br>(Full Name)</th>
                            <th style="width:40px;">ID/Code<br>(Mã số)</th>
                            <th style="width:85px;">Chức vụ<br>(Position)</th>
                            <th style="width:50px;">Hình ảnh<br>(Avatar)</th>
                            ${scoreHeaders}
                        </tr>
                    </thead>
                    <tbody>
                        ${attendanceRows}
                    </tbody>
                </table>
            </div>

            <!-- Score Guide & Summary -->
            <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:5px;margin-top:3px;">
                <div>
                    <div style="font-size:8.5px;font-weight:700;margin-bottom:2px;">THANG ĐIỂM (SCORE GUIDE)</div>
                    <table class="score-guide">
                        <thead><tr><th style="width:60px;">Điểm số (0-10)<br>(Score)</th><th>Đánh giá (Evaluation)</th></tr></thead>
                        <tbody>
                            <tr><td style="text-align:center;"><span class="score-badge" style="background:#22c55e;color:#fff;">10</span></td><td>Xuất sắc (Excellent)</td></tr>
                            <tr><td style="text-align:center;"><span class="score-badge" style="background:#3b82f6;color:#fff;">8 - 9</span></td><td>Tốt (Competent)</td></tr>
                            <tr><td style="text-align:center;"><span class="score-badge" style="background:#f59e0b;color:#fff;">5 - 7</span></td><td>Cần cải thiện (Needs Improvement)</td></tr>
                            <tr><td style="text-align:center;"><span class="score-badge" style="background:#ef4444;color:#fff;">0 - 4</span></td><td>Không đạt (Retraining Required)</td></tr>
                        </tbody>
                    </table>
                </div>
                <div style="padding-left:4px;">
                    <div style="font-size:8.5px;font-weight:700;margin-bottom:2px;visibility:hidden;">&nbsp;</div>
                    <div class="summary-box">Tổng số tham dự / Total Participants: <span id="totalParticipantsVal" class="val" contenteditable="true">${rowCount}</span> người (people)</div>
                    <div class="summary-box">Có mặt / Present: <span class="val" contenteditable="true"></span> người (people)</div>
                    <div class="summary-box">Vắng mặt / Absent: <span class="val" contenteditable="true"></span> người (people)</div>
                    ${summaryRows}
                </div>
            </div>
        </div>
    </div>

    <!-- Section 6: Approval -->
    <div style="margin-top:5px;">
        <div class="section-hdr" style="margin-bottom:0;">6. Phê Duyệt / Approval</div>
        <div class="approval-grid">
            <div class="approval-col">
                <div class="col-title">Người đào tạo lý thuyết<br>(Theory Instructor)</div>
                <div style="font-size:8px;">Họ và tên (Full Name):</div>
                <div class="sign-line">Chữ ký (Signature):</div>
                <div class="date-line">Ngày (Date): ____/ ____/ 20____</div>
            </div>
            <div class="approval-col">
                <div class="col-title">Người đào tạo thực hành<br>(Practical Instructor / Department Head)</div>
                <div style="font-size:8px;">Họ và tên (Full Name):</div>
                <div class="sign-line">Chữ ký (Signature):</div>
                <div class="date-line">Ngày (Date): ____/ ____/ 20____</div>
            </div>
            <div class="approval-col">
                <div class="col-title">HSE (An toàn, Sức khỏe, Môi trường)<br>(Health, Safety, Environment)</div>
                <div style="font-size:8px;">Họ và tên (Full Name):</div>
                <div class="sign-line">Chữ ký (Signature):</div>
                <div class="date-line">Ngày (Date): ____/ ____/ 20____</div>
            </div>
            <div class="approval-col">
                <div class="col-title">QC (Kiểm soát chất lượng)<br>(Quality Control)</div>
                <div style="font-size:8px;">Họ và tên (Full Name):</div>
                <div class="sign-line">Chữ ký (Signature):</div>
                <div class="date-line">Ngày (Date): ____/ ____/ 20____</div>
            </div>
        </div>
    </div>

    <!-- Doc Footer -->
    <div class="doc-footer">
        <span>Technical/Training Center</span>
        <span>Page 1/1</span>
    </div>
</div>

<script>
    // Bỏ bớt 1 người khỏi Danh Sách Tham Dự trước khi in (VD người vắng mặt, hoặc thi TH ngày khác
    // không tính chung buổi này) — chỉ ẩn khỏi bảng lúc xem trước, KHÔNG đụng tới dữ liệu hệ thống.
    function removeAttendeeRow(btn) {
        const row = btn.closest('tr');
        if (!row) return;
        const tbody = row.closest('tbody');
        if (!tbody || tbody.querySelectorAll('tr').length <= 1) {
            alert('Phải còn ít nhất 1 người trong danh sách tham dự.');
            return;
        }
        if (!confirm('Bỏ người này khỏi Danh Sách Tham Dự trước khi in?')) return;
        row.remove();
        renumberAttendanceRows();
        updateTotalParticipants();
    }

    function renumberAttendanceRows() {
        document.querySelectorAll('.attend-table tbody tr').forEach((tr, idx) => {
            const cell = tr.querySelector('.row-no');
            if (cell) cell.textContent = idx + 1;
        });
    }

    function updateTotalParticipants() {
        const totalEl = document.getElementById('totalParticipantsVal');
        if (totalEl) totalEl.textContent = document.querySelectorAll('.attend-table tbody tr').length;
    }

    function loadPhoto(input, idx) {
        if (!input.files || !input.files[0]) return;
        const reader = new FileReader();
        reader.onload = function(e) {
            const slot = document.getElementById('photoSlot_' + idx);
            const placeholder = document.getElementById('photoPlaceholder_' + idx);
            if (placeholder) placeholder.style.display = 'none';
            // Remove old image if any
            const oldImg = slot.querySelector('img');
            if (oldImg) oldImg.remove();
            const img = document.createElement('img');
            img.src = e.target.result;
            slot.appendChild(img);
        };
        reader.readAsDataURL(input.files[0]);
    }

    function updateScore(sel) {
        const td = sel.closest('td');
        const selects = td.querySelectorAll('.score-sel');
        const v1 = parseFloat(selects[0].value);
        const v2 = parseFloat(selects[1].value);
        const displayDiv = td.querySelector('.print-score-text');
        
        let ltStr = isNaN(v1) ? '-' : v1;
        let thStr = isNaN(v2) ? '-' : v2;
        
        const count = (!isNaN(v1) ? 1 : 0) + (!isNaN(v2) ? 1 : 0);
        if (count > 0) {
            const sum = (isNaN(v1) ? 0 : v1) + (isNaN(v2) ? 0 : v2);
            const avg = sum / count;
            const formatted = avg % 1 === 0 ? avg : avg.toFixed(1);
            
            let color = '#000';
            if (avg === 10) { color = '#16a34a'; }
            else if (avg >= 8) { color = '#2563eb'; }
            else if (avg >= 5) { color = '#d97706'; }
            else { color = '#dc2626'; }
            
            if (displayDiv) {
                displayDiv.innerHTML = 'LT/Th: ' + ltStr + ' | TH/Pr: ' + thStr + '<br><span style="color:' + color + '">Tổng/Total: ' + formatted + '</span>';
            }
        } else {
            if (displayDiv) displayDiv.innerHTML = '';
        }

        recalcScoreSummaries();
    }

    // Tính lại "Số người đạt/không đạt" theo từng SOP — tách riêng khỏi updateScore() để có thể gọi
    // ngay khi mở trang (điểm đã được điền sẵn từ dữ liệu Nhập Liệu Nhanh nên KHÔNG có sự kiện onchange
    // nào tự bắn ra cho từng ô điểm — nếu chỉ tính trong updateScore() thì summary sẽ luôn trống cho
    // đến khi admin tự tay bấm sửa 1 ô điểm bất kỳ).
    function recalcScoreSummaries() {
        const numTopics = Math.max(1, ${sopRefsArr.length});
        for (let i = 0; i < numTopics; i++) {
            let achieved = 0;
            let failed = 0;
            let hasScore = false;
            document.querySelectorAll('.attend-table tbody tr').forEach(tr => {
                const tds = tr.querySelectorAll('td:nth-child(n+6)');
                if (tds[i]) {
                    const selects = tds[i].querySelectorAll('.score-sel');
                    if (selects.length >= 2) {
                        const v1 = parseFloat(selects[0].value);
                        const v2 = parseFloat(selects[1].value);
                        const count = (!isNaN(v1) ? 1 : 0) + (!isNaN(v2) ? 1 : 0);
                        if (count > 0) {
                            hasScore = true;
                            const sum = (isNaN(v1) ? 0 : v1) + (isNaN(v2) ? 0 : v2);
                            const avg = sum / count;
                            if (avg >= 5) achieved++;
                            else failed++;
                        }
                    }
                }
            });
            const sumAchieved = document.getElementById('sum-achieved-' + i);
            const sumFailed = document.getElementById('sum-failed-' + i);
            if (sumAchieved) sumAchieved.innerText = hasScore ? achieved : '';
            if (sumFailed) sumFailed.innerText = hasScore ? failed : '';
        }
    }
    // Tính ngay khi trang vừa mở, để phản ánh đúng điểm đã điền sẵn (xem giải thích ở trên)
    recalcScoreSummaries();

    // Bí danh cho tên hàm cũ (được gọi ở vài chỗ khôi phục bản nháp bên dưới) — trước đây hàm này
    // không hề tồn tại (lỗi ReferenceError bị nuốt âm thầm bởi try/catch), khiến summary không được
    // tính lại sau khi khôi phục bản nháp đã lưu.
    function calculateTotals() { recalcScoreSummaries(); }

    // ======= AUTO-SAVE DRAFT =======
    const draftKey = 'report_draft_${dateVal}_${topicEl.value || "all"}';
    function saveDraft() {
        const data = { byId: {}, inputs: [] };
        // Save score selects by data-draft-id
        document.querySelectorAll('[data-draft-id]').forEach(el => {
            const did = el.getAttribute('data-draft-id');
            if (el.tagName === 'SELECT') {
                data.byId[did] = el.value;
            } else if (el.hasAttribute('contenteditable')) {
                data.byId[did] = el.innerHTML;
            }
        });
        // Also save index-based for non-ID contenteditable/checkbox/select (fallback)
        document.querySelectorAll('[contenteditable="true"]:not([data-draft-id])').forEach((el, i) => {
            data.inputs.push({ type: 'contenteditable', index: i, value: el.innerHTML });
        });
        document.querySelectorAll('input[type="checkbox"]').forEach((el, i) => {
            data.inputs.push({ type: 'checkbox', index: i, value: el.checked });
        });
        document.querySelectorAll('select:not([data-draft-id])').forEach((el, i) => {
            data.inputs.push({ type: 'select', index: i, value: el.value });
        });
        document.querySelectorAll('.photo-slot').forEach((slot, i) => {
            const img = slot.querySelector('img');
            if (img) data.inputs.push({ type: 'image', index: i, value: img.src });
        });
        localStorage.setItem(draftKey, JSON.stringify(data));
        
        // Cập nhật lên adminActionLogs của tab chính nếu có
        if (window.opener && typeof window.opener.updateDraftInReportList === 'function') {
            window.opener.updateDraftInReportList(draftKey, data);
        }
    }
    
    function saveToServer() {
        const btn = document.getElementById('btnSaveServer');
        if (!window.opener || typeof window.opener.syncDatabaseToCloud !== 'function') {
            alert('Lỗi: Bạn đã đóng tab Công Cụ Quản Trị. Vui lòng mở lại công cụ và thử lại, hoặc hệ thống không thể kết nối tới máy chủ!');
            return;
        }
        btn.innerHTML = '⏳ ĐANG LƯU...';
        btn.style.pointerEvents = 'none';
        
        // Ép lưu bản nháp ngay
        saveDraft();
        
        // Gọi lệnh sync từ tab chính
        window.opener.syncDatabaseToCloud(false).then(success => {
            if (success) {
                btn.innerHTML = '✅ ĐÃ LƯU THÀNH CÔNG';
                btn.style.background = 'linear-gradient(135deg, #065f46, #059669)';
                setTimeout(() => {
                    btn.innerHTML = '☁️ LƯU LÊN MÁY CHỦ';
                    btn.style.background = '';
                    btn.style.pointerEvents = 'auto';
                }, 3000);
            } else {
                alert('Có lỗi xảy ra khi lưu lên máy chủ. Bạn vui lòng thử lại sau.');
                btn.innerHTML = '☁️ LƯU LÊN MÁY CHỦ';
                btn.style.pointerEvents = 'auto';
            }
        }).catch(err => {
            alert('Lỗi kết nối tới tab chính!');
            btn.innerHTML = '☁️ LƯU LÊN MÁY CHỦ';
            btn.style.pointerEvents = 'auto';
        });
    }

    async function loadDraft() {
        try {
            let draftData = null;
            // 1. Kiểm tra trên Server trước (thông qua tab chính)
            if (window.opener && Array.isArray(window.opener.adminActionLogs)) {
                const draftId = '_DRAFT_' + draftKey + '_';
                const serverDraftLog = window.opener.adminActionLogs.find(l => l && l.id === draftId);
                if (serverDraftLog && serverDraftLog.details && serverDraftLog.details.vi) {
                    try { draftData = JSON.parse(serverDraftLog.details.vi); } catch(e) { draftData = serverDraftLog.details.vi; }
                }
            }

            // 1.5. Nếu không có tab chính (mở ẩn danh/tab mới), tự tải từ API
            if (!draftData) {
                try {
                    const proto = (window.location.protocol === 'https:') ? 'https:' : 'http:';
                    const urls = [];
                    // Backend mới không mở port riêng ra host, phải qua nginx /acme-api/ (xem
                    // getBackendApiUrls() trong core-state-sync.js để biết chi tiết vì sao 8088
                    // thay vì 80 trần cho fallback IP LAN)
                    if (window.location.hostname && window.location.hostname !== 'localhost' && window.location.protocol !== 'file:') {
                        urls.push(proto + '//' + window.location.host + '/acme-api/api/get-acme-data');
                    }
                    urls.push('http://10.0.0.10:8088/acme-api/api/get-acme-data');
                    urls.push(proto + '//hub.example.com/acme-api/api/get-acme-data');
                    for (const url of urls) {
                        try {
                            const res = await fetch(url + '?t=' + Date.now());
                            if (res.ok) {
                                const data = await res.json();
                                if (data.adminActionLogs) {
                                    const logs = typeof data.adminActionLogs === 'string' ? JSON.parse(data.adminActionLogs) : data.adminActionLogs;
                                    if (Array.isArray(logs)) {
                                        const draftId = '_DRAFT_' + draftKey + '_';
                                        const serverDraftLog = logs.find(l => l && l.id === draftId);
                                        if (serverDraftLog && serverDraftLog.details && serverDraftLog.details.vi) {
                                            try { draftData = JSON.parse(serverDraftLog.details.vi); } catch(e) { draftData = serverDraftLog.details.vi; }
                                        }
                                    }
                                }
                                break;
                            }
                        } catch(e) {}
                    }
                } catch(e) {}
            }

            // 2. Nếu không có trên server, dùng localStorage
            if (!draftData) {
                const draft = localStorage.getItem(draftKey);
                if (draft) draftData = JSON.parse(draft);
            }
            
            if (draftData) {
                if (typeof draftData === 'string') {
                    try { draftData = JSON.parse(draftData); } catch(e) {}
                }
                if (draftData && typeof draftData === 'object') {
                    // 1. Restore by ID (accurate, not index-dependent)
                    if (draftData.byId && typeof draftData.byId === 'object') {
                        Object.entries(draftData.byId).forEach(([did, val]) => {
                            const el = document.querySelector('[data-draft-id="' + did + '"]');
                            if (!el) return;
                            if (el.tagName === 'SELECT') {
                                // Không để 1 bản nháp CŨ đã lưu giá trị rỗng (VD: lần in trước khi tính
                                // năng tự động điền điểm ra đời) ghi đè mất điểm vừa được tự động điền sẵn
                                // từ dữ liệu thật của nhân viên — chỉ khôi phục draft khi nó thực sự có giá trị.
                                if ((val === '' || val === undefined || val === null) && el.value !== '') return;
                                el.value = val;
                                if (typeof updateScoreColors === 'function') updateScoreColors(el);
                                if (typeof updateScore === 'function') updateScore(el);
                            } else if (el.hasAttribute('contenteditable')) {
                                el.innerHTML = val;
                            }
                        });
                    }
                    // 2. Restore index-based fallback (checkboxes, photo slots, non-ID elements)
                    if (Array.isArray(draftData.inputs)) {
                        draftData.inputs.forEach(item => {
                            if (item.type === 'contenteditable') {
                                const els = document.querySelectorAll('[contenteditable="true"]:not([data-draft-id])');
                                if (els[item.index]) els[item.index].innerHTML = item.value;
                            } else if (item.type === 'checkbox') {
                                const els = document.querySelectorAll('input[type="checkbox"]');
                                if (els[item.index]) els[item.index].checked = item.value;
                            } else if (item.type === 'select') {
                                const els = document.querySelectorAll('select:not([data-draft-id])');
                                if (els[item.index]) {
                                    els[item.index].value = item.value;
                                    if (typeof updateScoreColors === 'function') updateScoreColors(els[item.index]);
                                }
                            } else if (item.type === 'image') {
                                const slots = document.querySelectorAll('.photo-slot');
                                if (slots[item.index]) {
                                    slots[item.index].innerHTML = '<img src="' + item.value + '" style="width:100%;height:100%;object-fit:cover;">';
                                }
                            }
                        });
                    }
                    calculateTotals();
                }
            }
        } catch(e) {}
    }

    // Load immediately
    loadDraft();

    document.addEventListener('input', (e) => { if (e.target.hasAttribute('contenteditable')) saveDraft(); });
    document.addEventListener('change', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') {
            saveDraft();
            if (e.target.tagName === 'SELECT') calculateTotals();
        }
    });

    handlePhotoUpload = function(input, slotId) {
        if (input.files && input.files[0]) {
            const reader = new FileReader();
            reader.onload = function(e) {
                document.getElementById(slotId).innerHTML = '<img src="'+e.target.result+'" style="width:100%;height:100%;object-fit:cover;">';
                saveDraft();
            };
            reader.readAsDataURL(input.files[0]);
        }
    };
<\/script>

</body>
</html>`;

            } else if (formType === 'KHAO_SAT') {
                // Phiếu khảo sát cần danh sách người tham dự THẬT (không có kiểu "phiếu trắng" như các
                // loại phiếu khác) — nếu chưa chọn ai thì báo lỗi luôn thay vì in ra 1 trang trống vô nghĩa.
                const validEmps = empsToPrint.filter(e => e);
                if (validEmps.length === 0) {
                    alert(currentLang === 'vi' ? 'Vui lòng chọn ít nhất 1 nhân viên đã tham dự đào tạo!' : 'Please select at least 1 attendee!');
                    return;
                }
                const sectionEl = document.getElementById('printAs_surveySection');
                const section = sectionEl ? sectionEl.value : 'BOTH';
                html = buildTrainingSurveyHtml(validEmps, topic, printDate, section);
            }

            // === Open in new window ===
            if (formType === 'BAO_CAO' || formType === 'KHAO_SAT') {
                // BAO_CAO: Mở tab mới, giữ nguyên để người dùng chỉnh sửa, sau đó bấm nút IN
                const newTab = window.open('', '_blank');
                newTab.document.open();
                newTab.document.write(html);
                newTab.document.close();
                closePrintAnswerSheetModal();
            } else {
                // TRAC_NGHIEM / THUC_HANH: ghép tất cả các trang vào 1 cửa sổ in duy nhất
                // html đang chứa toàn bộ HTML của người đầu tiên (allPages[0])
                
                // Trích xuất phần <head> và nội dung bên trong <body>
                const headMatch = html.match(/(<head>[\s\S]*?<\/head>)/i);
                const headHtml = headMatch ? headMatch[1] : '<head></head>';
                
                const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
                let containerHtml = bodyMatch ? bodyMatch[1] : '';
                
                // Loại bỏ script tag cũ trong body (nếu có) để tránh lặp
                containerHtml = containerHtml.replace(/<script>[\s\S]*?<\/script>/gi, '');
                
                let combinedBody = '';
                allPages.forEach((pageData, idx) => {
                    // Thay thế dữ liệu
                    let pageHtml = containerHtml
                        .replace(new RegExp(escapeRegExp(allPages[0].name), 'g'), pageData.name)
                        .replace(new RegExp(escapeRegExp(allPages[0].empId), 'g'), pageData.empId)
                        .replace(new RegExp(escapeRegExp(allPages[0].dept), 'g'), pageData.dept);
                        
                    if (allPages[0].avatarSrc && pageData.avatarSrc !== allPages[0].avatarSrc) {
                        pageHtml = pageHtml.replace(new RegExp(escapeRegExp(allPages[0].avatarSrc), 'g'), pageData.avatarSrc);
                    }
                    
                    // Thêm page-break cho các trang sau trang đầu
                    if (idx > 0) {
                        combinedBody += '\n<div style="page-break-before: always;"></div>\n';
                    }
                    combinedBody += pageHtml;
                });
                
                const finalHtml = `<!DOCTYPE html>
<html>
${headHtml}
<body>
    ${combinedBody}
    <script>
        window.onload = function() {
            setTimeout(function() {
                window.print();
                // Không tự đóng cửa sổ để người dùng tự đóng sau khi in xong hoặc huỷ
            }, 800);
        };
    <\/script>
</body>
</html>`;

                let pw = window.open('', '_blank', 'width=850,height=900');
                if (pw) {
                    pw.document.open();
                    pw.document.write(finalHtml);
                    pw.document.close();
                }
                
                closePrintAnswerSheetModal();
            }

            function escapeRegExp(s) {
                return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            }
        }

        async function renderPendingRequests() {
            const container = document.getElementById('pending-requests-container');
            if (!container) return;
            
            container.classList.remove('hidden'); // ALWAYS REMOVE HIDDEN FOR DEBUGGING
            const list = document.getElementById('pending-requests-list');
            if (!list) return;

            // Only show for Super Admin and Add mode
            if (!isSuperAdminSession() || currentActionMode !== 'add') {
                list.innerHTML = '';
                return;
            }

            try {
                const urls = getBackendApiUrls('get-acme-data');
                for (const url of urls) {
                    try {
                        const _tk = sessionStorage.getItem('sw_acme_token'); // có token mới nhận nhật ký/tài khoản đầy đủ (bản ẩn danh bị lọc)
                        const res = await fetch(`${url}?t=${Date.now()}`, _tk ? { headers: { 'Authorization': `Bearer ${_tk}` } } : undefined);
                        if (res.ok) {
                            const data = await res.json();
                            if (data._redacted) break; // chưa đăng nhập: giữ nguyên dữ liệu đang có trong bộ nhớ, không ghi đè bằng bản đã lọc
                            if (data.adminActionLogs) {
                                const parsed = typeof data.adminActionLogs === 'string' ? JSON.parse(data.adminActionLogs) : data.adminActionLogs;
                                if (Array.isArray(parsed)) adminActionLogs = parsed;
                            }
                            if (data.adminAccounts) {
                                const parsed = typeof data.adminAccounts === 'string' ? JSON.parse(data.adminAccounts) : data.adminAccounts;
                                if (Array.isArray(parsed)) adminAccounts = parsed;
                            }
                            break;
                        }
                    } catch (e) {
                    }
                }
            } catch (e) {}

            const registrationLogs = (adminActionLogs || []).filter(l => l && l.action === 'YÊU CẦU ĐĂNG KÝ');
            
            const rejectedLogs = (adminActionLogs || []).filter(l => l && l.action === 'TỪ CHỐI ĐĂNG KÝ');
            const rejectedIds = rejectedLogs.map(log => {
                const detailsText = typeof log.details === 'object' ? log.details.vi : log.details;
                const match = detailsText ? detailsText.match(/Tài khoản:\s*([^|]+)/) : null;
                return match ? match[1].trim() : null;
            }).filter(Boolean);

            const pendingReqs = [];
            registrationLogs.forEach(log => {
                try {
                    const detailsText = typeof log.details === 'object' ? log.details.vi || log.details.en || '' : log.details || '';
                    if (!detailsText) return;
                    
                    const reqIdMatch = detailsText.match(/(?:ID mong muốn|Desired ID):\s*([^|]+)/);
                    if (!reqIdMatch) return;
                    
                    const reqId = reqIdMatch[1].trim();
                    if (rejectedIds.includes(reqId)) return;
                    
                    const alreadyExists = (adminAccounts || []).some(acc => acc && (acc.id === reqId || acc.id === reqId.toLowerCase()));
                    if (alreadyExists) return;

                    const deptMatch = detailsText.match(/(?:Quản lý|Manage):\s*([^|]+)/);
                    const passMatch = detailsText.match(/HashPass:\s*(.+)/);
                    const nameStr = typeof log.item === 'string' ? log.item.replace(/Tên:\s*|Name:\s*/, '').trim() : '-';

                    pendingReqs.push({
                        id: log.timestamp || Date.now().toString() + Math.random(),
                        name: nameStr,
                        dept: deptMatch ? deptMatch[1].trim() : '',
                        reqId: reqId,
                        hashedPass: passMatch ? passMatch[1].trim() : '',
                        timestamp: log.time,
                        rawDetails: detailsText
                    });
                } catch(e) {}
            });

            if (pendingReqs.length === 0) {
                list.innerHTML = `<div class="text-xs text-slate-500 italic p-2 w-full md:col-span-2 text-center">Không có yêu cầu nào đang chờ.</div>`;
                return;
            }

            list.innerHTML = '';

            // Lưu lại danh sách gốc (KHÔNG escape) để 2 hàm approve/reject tra cứu theo id — tránh
            // nhúng thẳng tên/bộ phận (do người dùng CHƯA đăng nhập nhập tự do qua form đăng ký
            // công khai) vào chuỗi onclick=, vốn vừa lộ lỗi HTML-injection vừa lỗi thoát chuỗi JS
            // (attacker chỉ cần gõ dấu nháy đơn trong Tên là chèn được mã tùy ý, chạy ngay trong
            // phiên của admin đang mở màn hình này). Phát hiện khi rà bảo mật 2026-09-23.
            window._pendingRegRequests = pendingReqs;

            pendingReqs.forEach(req => {
                const itemHtml = `
                    <div class="bg-white p-2 rounded border border-amber-200 shadow-sm flex flex-col gap-1.5 relative">
                        <div class="flex justify-between items-start">
                            <span class="text-xs font-bold text-slate-800">${escapeHtml(req.name)}</span>
                            <span class="text-[10px] text-slate-500">${escapeHtml(req.timestamp || '')}</span>
                        </div>
                        <div class="text-[11px] text-slate-600">ID: <span class="font-bold text-acme-blue">${escapeHtml(req.reqId)}</span> | Line: ${escapeHtml(req.dept)}</div>
                        <div class="flex gap-1">
                            <button onclick="approvePendingRequestById('${req.id}')" class="mt-1 bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold py-1 px-2 rounded w-full transition-colors flex items-center justify-center gap-1">
                                <i data-lucide="check-circle" class="w-3 h-3"></i> Phê duyệt
                            </button>
                            <button onclick="rejectPendingRequestById('${req.id}')" class="mt-1 bg-rose-500 hover:bg-rose-600 text-white text-[10px] font-bold py-1 px-2 rounded w-full transition-colors flex items-center justify-center gap-1">
                                <i data-lucide="x-circle" class="w-3 h-3"></i> Từ chối
                            </button>
                        </div>
                    </div>
                `;
                list.innerHTML += itemHtml;
            });
            lucide.createIcons();
        }

        // req.id được chính code tạo ra (log.timestamp hoặc Date.now()+random, xem renderPendingRequests
        // ở trên) — KHÔNG phải dữ liệu người dùng nhập, an toàn để nhúng thẳng vào onclick=. Tra cứu lại
        // object gốc (chưa escape) từ window._pendingRegRequests rồi mới gọi hàm xử lý thật.
        function approvePendingRequestById(id) {
            const req = (window._pendingRegRequests || []).find(r => String(r.id) === String(id));
            if (!req) return;
            approvePendingRequest(req.reqId, req.name, req.dept, req.hashedPass);
        }

        function rejectPendingRequestById(id) {
            const req = (window._pendingRegRequests || []).find(r => String(r.id) === String(id));
            if (!req) return;
            rejectPendingRequest(req.reqId, req.name);
        }

        function approvePendingRequest(reqId, name, dept, hashedPass) {
            document.getElementById('qe-acc-name').value = name;
            document.getElementById('qe-acc-id').value = reqId;
            document.getElementById('qe-acc-pass').value = hashedPass;
            document.getElementById('qe-acc-dept').value = dept;

            alert(currentLang === 'vi' ? 'Đã điền thông tin! Vui lòng chọn Quyền hạn và nhấn "Thêm Vào Dữ Liệu".' : 'Info filled! Please select Role and click "Add to Data".');
        }

        function rejectPendingRequest(reqId, name) {
            if (!confirm(currentLang === 'vi' ? 'Bạn có chắc muốn từ chối yêu cầu đăng ký này?' : 'Are you sure you want to reject this request?')) return;
            
            const now = new Date();
            const timestamp = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;
            
            const logData = {
                time: timestamp,
                action: 'TỪ CHỐI ĐĂNG KÝ',
                module: 'BẢO MẬT',
                item: `Tên: ${name}`,
                details: {
                    vi: `Tài khoản: ${reqId} | Trạng thái: Đã từ chối`,
                    en: `Account: ${reqId} | Status: Rejected`
                }
            };
            
            if (typeof sendSystemLogAlert === 'function') sendSystemLogAlert(logData);
            
            // Cập nhật local adminActionLogs và đồng bộ lên Cloud
            if (Array.isArray(adminActionLogs)) adminActionLogs.unshift(logData);
            
            renderPendingRequests();
            
            if (typeof syncDatabaseToCloud === 'function') {
                syncDatabaseToCloud(true); // silent sync
            }
        }
    
