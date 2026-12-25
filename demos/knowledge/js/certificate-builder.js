/**
 * js/certificate-builder.js
 * Certificate of Achievement (Bằng Khen & Chứng Nhận): award-type UI, employee suggestion picker, registry storage (adminActionLogs), certificate HTML template builder, save-to-DB / print-preview actions.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        function openPrintAnswerSheetModal() {
            const modal = document.getElementById('printAnswerSheetModal');
            if (!modal) return;

            // Set today for date
            const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD for input type date
            document.getElementById('printAs_examDate').value = todayStr;

            // Clear old selection
            document.getElementById('printAs_formType').value = 'TRAC_NGHIEM';
            document.getElementById('printAs_topic').innerHTML = '<option value="" data-vi="-- Chọn nội dung --" data-en="-- Select Topic --">-- Chọn nội dung --</option>';
            const sectionResetEl = document.getElementById('printAs_surveySection');
            if (sectionResetEl) sectionResetEl.value = 'BOTH'; // tránh giữ lại "Chỉ Quản lý" từ lần mở qua cảnh báo trước đó
            if (typeof printAs_onFormTypeChange === 'function') printAs_onFormTypeChange();

            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
            console.warn('🆕 [VERSION CHECK] openPrintAnswerSheetModal v2 - 2026-08-03 01:36');
            printAs_onDateChange(); // init topics and employees based on date
        }

        function closePrintAnswerSheetModal() {
            document.getElementById('printAnswerSheetModal').classList.add('hidden');
        }

        // ==================== BẰNG KHEN & CHỨNG NHẬN (trong "In Phiếu Đào Tạo") ====================
        // Chuyển đổi giao diện giữa 3 loại phiếu cũ (dùng chung 1 khối UI) và Bằng Khen & Chứng Nhận
        // (dùng khối UI riêng: Loại bằng + Kỹ năng/Quý + Tìm nhân viên + Gợi ý Top).
        function printAs_onFormTypeChange() {
            const formType = document.getElementById('printAs_formType').value;
            const isCert = formType === 'BANG_KHEN';
            const stdEl = document.getElementById('printAs_standardFields');
            const certEl = document.getElementById('printAs_certFields');
            if (stdEl) stdEl.classList.toggle('hidden', isCert);
            if (certEl) certEl.classList.toggle('hidden', !isCert);
            const saveBtn = document.getElementById('printAs_saveCertBtn');
            if (saveBtn) saveBtn.classList.toggle('hidden', !isCert);

            // Nút "In Toàn Bộ Lịch Sử" chỉ có ý nghĩa với Phiếu Khảo Sát (gộp toàn bộ lịch sử đào tạo
            // của từng người, không giới hạn theo 1 ngày/buổi cụ thể như nút "In Phiếu Này" bên cạnh).
            const surveyAllBtn = document.getElementById('printAs_surveyAllBtn');
            if (surveyAllBtn) surveyAllBtn.classList.toggle('hidden', formType !== 'KHAO_SAT');
            const surveyAllDateWrap = document.getElementById('printAs_surveyAllDateWrap');
            if (surveyAllDateWrap) surveyAllDateWrap.classList.toggle('hidden', formType !== 'KHAO_SAT');
            const surveySectionWrap = document.getElementById('printAs_surveySectionWrap');
            if (surveySectionWrap) surveySectionWrap.classList.toggle('hidden', formType !== 'KHAO_SAT');

            if (isCert) {
                if (typeof lbGetAllSkillOptions === 'function') {
                    // Chỉ hiện kỹ năng THỰC SỰ có điểm số của ít nhất 1 nhân viên — bỏ các kỹ năng mặc
                    // định (Lamination, Gelcoat...) khi chưa từng có ai được chấm điểm cho môn đó, tránh
                    // liệt kê "khóa học" khống không có dữ liệu để cấp bằng khen.
                    window._certAllSkillOptions = lbGetAllSkillOptions().filter(o => typeof lbSkillEntriesAcross === 'function' && lbSkillEntriesAcross(employeeList, o.key).length > 0);
                }
                window._certSelectedSkillKeys = new Set();
                const skillSearchEl = document.getElementById('certSkillSearch');
                if (skillSearchEl) skillSearchEl.value = '';
                certRenderSkillCheckboxList();
                const yearSel = document.getElementById('certYearSelect');
                const curYear = new Date().getFullYear();
                if (yearSel) {
                    let years = typeof lbGetAvailableYears === 'function' ? lbGetAvailableYears() : [];
                    if (!years.includes(curYear)) years = [curYear, ...years];
                    yearSel.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
                    yearSel.value = String(curYear);
                }
                const qSel = document.getElementById('certQuarterSelect');
                if (qSel) qSel.value = String(Math.floor(new Date().getMonth() / 3));

                document.getElementById('certAwardType').value = 'TOP_SCORE';
                document.getElementById('certEmpSearch').value = '';
                document.getElementById('certSelectedEmpId').value = '';
                const suggBox = document.getElementById('certEmpSuggestions');
                if (suggBox) { suggBox.classList.add('hidden'); suggBox.innerHTML = ''; }

                certAwardType_onChange(); // toggle subfields + refresh suggestions
                certRenderRecentList();
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function certAwardType_onChange() {
            const awardType = document.getElementById('certAwardType').value;
            const scoreEl = document.getElementById('certScoreSubFields');
            const certEl = document.getElementById('certCertSubFields');
            if (scoreEl) scoreEl.classList.toggle('hidden', awardType !== 'TOP_SCORE');
            if (certEl) certEl.classList.toggle('hidden', awardType !== 'TOP_CERT');
            certRefreshSuggestions();
        }

        // ==================== CHỌN NHIỀU KỸ NĂNG/KHÓA HỌC (Điểm cao nhất/trung bình khóa học) ====================
        // Cho phép tick nhiều môn cùng lúc (VD 1 khóa dạy chung GWI-000 & GWI-016) — Top gợi ý khi đó xếp
        // hạng theo ĐIỂM TRUNG BÌNH của các môn đã chọn, thay vì chỉ 1 môn duy nhất như trước.
        window._certAllSkillOptions = [];
        window._certSelectedSkillKeys = new Set();

        function certToggleSkill(key) {
            const sel = window._certSelectedSkillKeys;
            if (sel.has(key)) sel.delete(key); else sel.add(key);
            certRenderSkillCheckboxList(document.getElementById('certSkillSearch')?.value || '');
            certRefreshSuggestions();
        }

        function certRenderSkillCheckboxList(searchQuery = '') {
            let list = window._certAllSkillOptions || [];
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                list = list.filter(o =>
                    (o.labelVi && o.labelVi.toLowerCase().includes(q)) ||
                    (o.labelEn && o.labelEn.toLowerCase().includes(q))
                );
            }
            const container = document.getElementById('certSkillCheckboxList');
            if (!container) return;
            const isEn = currentLang === 'en';
            if (list.length === 0) {
                container.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">${isEn ? 'No matching skill' : 'Không tìm thấy kỹ năng'}</p>`;
                return;
            }
            const sel = window._certSelectedSkillKeys;
            container.innerHTML = list.map(o => {
                const checked = sel.has(o.key);
                const bilingText = (o.labelVi && o.labelEn && o.labelVi !== o.labelEn) ? `${o.labelVi} / ${o.labelEn}` : (o.labelVi || o.labelEn || o.label);
                const safeKey = o.key.replace(/'/g, "\\'");
                return `<label class="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-amber-50 border-b border-slate-100 last:border-0 select-none" onclick="event.preventDefault(); certToggleSkill('${safeKey}')">
                    <span class="w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all ${checked ? 'bg-amber-500 border-amber-500' : 'bg-white border-slate-300'}">
                        ${checked ? '<svg class="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : ''}
                    </span>
                    <span class="text-[11px] font-bold text-slate-800 truncate">${bilingText}</span>
                </label>`;
            }).join('');
        }

        function certGetSelectedSkillOptions() {
            const sel = window._certSelectedSkillKeys || new Set();
            return (window._certAllSkillOptions || []).filter(o => sel.has(o.key));
        }

        // Gợi ý nhanh Top 5 ứng viên phù hợp với lựa chọn hiện tại (Điểm cao nhất theo kỹ năng, hoặc
        // Nhiều chứng chỉ nhất theo Quý/Năm) — tái sử dụng đúng logic tính điểm/đếm chứng chỉ của Bảng
        // Xếp Hạng để số liệu luôn nhất quán giữa các tính năng.
        function certRefreshSuggestions() {
            const container = document.getElementById('certEmpAutoSuggest');
            if (!container || typeof employeeList === 'undefined') return;
            const isEn = currentLang === 'en';
            const awardType = document.getElementById('certAwardType').value;
            let candidates = [];

            if (awardType === 'TOP_SCORE') {
                const skillKeys = (typeof certGetSelectedSkillOptions === 'function') ? certGetSelectedSkillOptions().map(o => o.key) : [];
                if (skillKeys.length > 0 && typeof lbGetEmployeeSkillEntries === 'function' && typeof lbScoreOf === 'function') {
                    candidates = getActiveEmployees().map(emp => {
                        const entries = lbGetEmployeeSkillEntries(emp);
                        // Chỉ xếp hạng nhân viên có ĐỦ điểm TẤT CẢ các môn đã chọn (đại diện cho đã hoàn
                        // thành trọn vẹn khóa đào tạo gộp nhiều chứng chỉ) — thiếu 1 môn là loại khỏi Top.
                        const scores = skillKeys.map(k => {
                            const found = entries.find(e => e.key === k);
                            return found ? lbScoreOf(found.skillObj) : null;
                        });
                        if (scores.some(s => s === null)) return null;
                        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
                        return { emp, avg };
                    }).filter(Boolean)
                      .sort((a, b) => b.avg - a.avg)
                      .slice(0, 5)
                      .map(r => ({ emp: r.emp, sub: String(Number(r.avg.toFixed(1))) }));
                }
            } else {
                const quarter = document.getElementById('certQuarterSelect').value;
                const year = document.getElementById('certYearSelect').value;
                if (typeof lbGetEmployeeSkillEntries === 'function' && typeof lbDateInRange === 'function') {
                    let rows = getActiveEmployees().map(emp => {
                        const entries = lbGetEmployeeSkillEntries(emp).filter(e => lbDateInRange(e.skillObj.date, year, quarter));
                        const certCount = entries.filter(e => {
                            const val = e.skillObj.val;
                            if (typeof val === 'object' && val !== null) return (Number(val.theory) + Number(val.practice)) / 2 >= 8;
                            return val === 'PASS';
                        }).length;
                        return { emp, count: certCount };
                    }).filter(r => r.count > 0);
                    rows.sort((a, b) => b.count - a.count);
                    candidates = rows.slice(0, 5).map(r => ({ emp: r.emp, sub: `${r.count} ${isEn ? 'certs' : 'CC'}` }));
                }
            }

            if (candidates.length === 0) {
                container.innerHTML = `<span class="text-[10px] text-slate-400 italic">${isEn ? 'No data for this selection yet.' : 'Chưa có dữ liệu phù hợp lựa chọn này.'}</span>`;
                return;
            }
            container.innerHTML = candidates.map((c, idx) => {
                const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                const safeName = String(c.emp.name).replace(/'/g, "\\'");
                return `<button type="button" onclick="certSelectEmployee('${c.emp.empId}', '${safeName}')" class="text-[11px] font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-1 rounded-full transition-all flex items-center gap-1">
                    <span>${medal}</span> ${c.emp.name} <span class="text-amber-500 font-normal">(${c.sub})</span>
                </button>`;
            }).join('');
        }

        function certEmp_onSearchInput(query) {
            const box = document.getElementById('certEmpSuggestions');
            if (!box) return;
            document.getElementById('certSelectedEmpId').value = '';
            const q = (query || '').trim().toLowerCase();
            if (!q) { box.classList.add('hidden'); box.innerHTML = ''; return; }
            const list = getActiveEmployees().filter(e => e && ((e.name && e.name.toLowerCase().includes(q)) || (e.empId && String(e.empId).toLowerCase().includes(q)))).slice(0, 8);
            if (list.length === 0) { box.classList.add('hidden'); box.innerHTML = ''; return; }
            box.innerHTML = list.map(e => {
                const safeName = String(e.name).replace(/'/g, "\\'");
                return `<button type="button" onclick="certSelectEmployee('${e.empId}', '${safeName}')" class="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 border-b border-slate-100 last:border-0">${e.name} <span class="text-slate-400 font-normal">(${e.empId})</span></button>`;
            }).join('');
            box.classList.remove('hidden');
        }

        function certSelectEmployee(empId, name) {
            document.getElementById('certSelectedEmpId').value = empId;
            document.getElementById('certEmpSearch').value = name;
            const box = document.getElementById('certEmpSuggestions');
            if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
        }

        // Sổ đăng bạ Bằng Khen: lưu trong adminActionLogs (đồng bộ lên Server IT qua syncDatabaseToCloud
        // cùng cơ chế với các mục "_META_"/"_DRAFT_" khác) — tránh phải mở rộng schema Backend.
        //
        // QUAN TRỌNG: KHÔNG được lọc theo l.id — đã xác minh trực tiếp trên server IT rằng backend tự ý
        // GHI ĐÈ field "id" của mọi dòng adminActionLogs bằng số nguyên tự tăng riêng của nó (client gửi
        // id: "_CERT_BK-2026-0002_" nhưng server lưu lại thành id: 14) ngay khi đồng bộ xong. Hậu quả: sổ
        // đăng bạ tưởng như KHÔNG CÒN bằng khen nào sau khi tải lại trang (dù đã lưu CSDL thành công thật
        // sự) -> đánh số bằng khen tiếp theo bị lặp lại từ đầu, và "Bằng khen đã lưu gần đây" luôn trống.
        // Field "module" thì sống sót nguyên vẹn qua server (đã kiểm chứng) nên dùng nó để lọc thay thế —
        // giống đúng cách _WTP_META_/_VISIT_META_ đã né lỗi này bằng cách dự phòng qua field "item".
        function getCertificateRegistry() {
            if (typeof adminActionLogs === 'undefined' || !Array.isArray(adminActionLogs)) return [];
            return adminActionLogs
                .filter(l => l && (l.module === '_CERTIFICATE_' || (typeof l.id === 'string' && l.id.indexOf('_CERT_') === 0)))
                .map(l => {
                    try {
                        const raw = (l.details && (l.details.vi || l.details.en)) || '{}';
                        const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                        data._logTimestamp = l.timestamp || 0;
                        return data;
                    } catch (e) { return null; }
                })
                .filter(Boolean)
                .sort((a, b) => (b._logTimestamp || 0) - (a._logTimestamp || 0));
        }

        function generateNextCertNumber() {
            const year = new Date().getFullYear();
            let maxSeq = 0;
            getCertificateRegistry().forEach(c => {
                if (!c.certNumber || c.certNumber.indexOf(`-${year}-`) === -1) return;
                const m = String(c.certNumber).match(/-(\d+)$/);
                if (m) { const n = parseInt(m[1], 10); if (n > maxSeq) maxSeq = n; }
            });
            return `BK-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
        }

        function certRenderRecentList() {
            const wrap = document.getElementById('certRecentWrap');
            const listEl = document.getElementById('certRecentList');
            if (!wrap || !listEl) return;
            const registry = getCertificateRegistry().slice(0, 5);
            if (registry.length === 0) { wrap.classList.add('hidden'); listEl.innerHTML = ''; return; }
            wrap.classList.remove('hidden');
            const isEn = currentLang === 'en';
            listEl.innerHTML = registry.map(c => `
                <div class="flex items-center justify-between gap-2 text-[11px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    <div class="min-w-0">
                        <span class="font-black text-indigo-700">${c.certNumber}</span>
                        <span class="text-slate-600 font-semibold"> — ${c.empName}</span>
                        <span class="text-slate-400 block text-[9px]">${c.issueDateStr}</span>
                    </div>
                    <div class="shrink-0 flex items-center gap-1">
                        <button type="button" onclick="reprintCertificate('${c.certNumber}')" class="text-[10px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-1 rounded transition-all">${isEn ? 'Reprint' : 'In lại'}</button>
                        <button type="button" onclick="deleteCertificate('${c.certNumber}')" title="${isEn ? 'Delete' : 'Xóa'}" class="text-[10px] font-bold text-white bg-rose-600 hover:bg-rose-700 px-2 py-1 rounded transition-all"><i data-lucide="trash-2" class="w-3 h-3 pointer-events-none"></i></button>
                    </div>
                </div>
            `).join('');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // Xóa 1 bằng khen khỏi sổ đăng bạ (vd: bằng khen test/nhập nhầm) — xóa khỏi adminActionLogs rồi
        // đồng bộ ngay lên server để KHÔNG bị "sống lại" ở lần tải trang kế tiếp, đồng thời để
        // generateNextCertNumber() tính đúng số hiệu tiếp theo (không còn tính luôn cả bản đã xóa).
        async function deleteCertificate(certNumber) {
            const isEn = currentLang === 'en';
            if (!confirm(isEn ? `Delete certificate ${certNumber}? This cannot be undone.` : `Xóa bằng khen số ${certNumber}? Không thể hoàn tác.`)) return;
            if (typeof adminActionLogs === 'undefined' || !Array.isArray(adminActionLogs)) return;

            const idx = adminActionLogs.findIndex(l => {
                if (!l || l.module !== '_CERTIFICATE_') return false;
                if (l.item === certNumber) return true;
                try {
                    const raw = (l.details && (l.details.vi || l.details.en)) || '{}';
                    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
                    return data.certNumber === certNumber;
                } catch (e) { return false; }
            });
            if (idx === -1) {
                alert(isEn ? 'Certificate not found.' : 'Không tìm thấy bằng khen này.');
                return;
            }
            adminActionLogs.splice(idx, 1);
            certRenderRecentList();

            let syncedOk = false;
            try {
                if (typeof syncDatabaseToCloud === 'function') syncedOk = await syncDatabaseToCloud(true);
            } catch (e) { console.warn('Certificate delete sync warning:', e); syncedOk = false; }

            if (!syncedOk) {
                alert(isEn
                    ? `Deleted locally, but syncing to the company server FAILED (network/IT connection issue). The certificate may reappear next time data loads from the server. Please delete it again once connected.`
                    : `Đã xóa tạm trên trình duyệt, nhưng đồng bộ lên server công ty KHÔNG THÀNH CÔNG (có thể do mất kết nối mạng nội bộ/IT). Bằng khen có thể "sống lại" ở lần tải dữ liệu kế tiếp từ server. Vui lòng xóa lại khi đã kết nối mạng công ty.`);
            }
        }

        function reprintCertificate(certNumber) {
            const certData = getCertificateRegistry().find(c => c.certNumber === certNumber);
            if (!certData) { alert(currentLang === 'en' ? 'Certificate not found.' : 'Không tìm thấy bằng khen này.'); return; }
            const pw = window.open('', '_blank');
            if (pw) { pw.document.open(); pw.document.write(buildCertificateHtml(certData)); pw.document.close(); }
        }

        // Gom dữ liệu từ form Bằng Khen + kiểm tra hợp lệ. Trả về null (kèm cảnh báo) nếu thiếu thông tin.
        function certCollectFormData() {
            const isEn = currentLang === 'en';
            const empId = document.getElementById('certSelectedEmpId').value;
            const emp = (typeof employeeList !== 'undefined' ? employeeList : []).find(e => e.empId === empId);
            if (!emp) {
                alert(isEn ? 'Please select an employee from the search box or suggestions.' : 'Vui lòng chọn 1 nhân viên từ ô tìm kiếm hoặc danh sách gợi ý bên dưới.');
                return null;
            }
            const awardType = document.getElementById('certAwardType').value;
            let badgeTitleVi, badgeTitleEn, badgeSubVi, badgeSubEn, badgeScoreVi, badgeScoreEn, iconName;
            if (awardType === 'TOP_SCORE') {
                const selectedOpts = (typeof certGetSelectedSkillOptions === 'function') ? certGetSelectedSkillOptions() : [];
                if (selectedOpts.length === 0) {
                    alert(isEn ? 'Please select at least 1 Skill / Course.' : 'Vui lòng chọn ít nhất 1 Kỹ năng / Khóa học.');
                    return null;
                }
                // Nối tên nhiều môn kiểu "A, B & C" — lấy đúng tên song ngữ (VI/EN) không phụ thuộc
                // currentLang, để dòng "Subject" luôn hiển thị đúng tên tiếng Anh thật.
                const joinLabels = (labels) => labels.length <= 1 ? (labels[0] || '') :
                    `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
                const labelsVi = selectedOpts.map(o => (o.labelVi || o.label).toUpperCase());
                const labelsEn = selectedOpts.map(o => (o.labelEn || o.labelVi || o.label).toUpperCase());

                // In thẳng điểm số cụ thể lên bằng khen (không chỉ tên môn) — để người xem/sếp nhìn vào
                // là biết ngay bao nhiêu điểm, không cần mở lại hồ sơ năng lực để tra cứu.
                const scores = (typeof lbGetEmployeeSkillEntries === 'function' && typeof lbScoreOf === 'function')
                    ? (() => { const entries = lbGetEmployeeSkillEntries(emp); return selectedOpts.map(o => { const found = entries.find(e => e.key === o.key); return found ? lbScoreOf(found.skillObj) : null; }); })()
                    : selectedOpts.map(() => null);
                // Bỏ số 0 thừa phía sau (10.0 -> 10) nhưng vẫn giữ 1 số thập phân khi điểm lẻ (8.5 -> 8.5)
                // — điểm chẵn có ".0" nhìn rối mắt trên bằng khen.
                const fmtScore = (s) => s === null || s === undefined ? '-' : String(Number(s.toFixed(1)));

                if (selectedOpts.length > 1) {
                    badgeTitleVi = 'ĐIỂM TRUNG BÌNH CAO NHẤT'; badgeTitleEn = 'HIGHEST AVERAGE SCORE';
                    badgeSubVi = `Theo các môn học: ${joinLabels(labelsVi)}`;
                    badgeSubEn = `Subjects: ${joinLabels(labelsEn)}`;
                    const validScores = scores.filter(s => s !== null);
                    const avg = validScores.length === scores.length ? (validScores.reduce((a, b) => a + b, 0) / validScores.length) : null;
                    const perSkillVi = selectedOpts.map((o, i) => `${labelsVi[i]}: ${fmtScore(scores[i])}đ`).join(' · ');
                    const perSkillEn = selectedOpts.map((o, i) => `${labelsEn[i]}: ${fmtScore(scores[i])}`).join(' · ');
                    badgeScoreVi = `${perSkillVi}${avg !== null ? ` → TB: ${fmtScore(avg)}đ` : ''}`;
                    badgeScoreEn = `${perSkillEn}${avg !== null ? ` → Avg: ${fmtScore(avg)}` : ''}`;
                } else {
                    badgeTitleVi = 'ĐIỂM CAO NHẤT KHÓA HỌC'; badgeTitleEn = 'HIGHEST SCORE IN THE COURSE';
                    badgeSubVi = `Theo môn học: ${labelsVi[0]}`;
                    badgeSubEn = `Subject: ${labelsEn[0]}`;
                    badgeScoreVi = `Điểm: ${fmtScore(scores[0])}/10`;
                    badgeScoreEn = `Score: ${fmtScore(scores[0])}/10`;
                }
                iconName = 'star';
            } else {
                const q = document.getElementById('certQuarterSelect').value;
                const y = document.getElementById('certYearSelect').value;
                badgeTitleVi = 'NHIỀU CHỨNG CHỈ NHẤT'; badgeTitleEn = 'MOST CERTIFICATES ACHIEVED';
                badgeSubVi = `Theo khóa/quý: QUÝ ${Number(q) + 1}/${y}`;
                badgeSubEn = `By course/quarter: Q${Number(q) + 1}/${y}`;
                iconName = 'trophy';
            }

            const today = new Date();
            const issueDateStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

            let deptStr = '';
            if (emp.line && emp.department && emp.line !== emp.department) deptStr = `${emp.line} - ${emp.department}`;
            else deptStr = emp.department || emp.line || '';
            const lineVal = emp.line || 'N/A';
            const deptVal = getEmployeeDeptDisplay(emp, true);

            const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(emp.name))}`;

            const signerHeadEl = document.getElementById('certSignerHead');
            const signerCoordEl = document.getElementById('certSignerCoord');

            // Mã QR quét ra thẳng Hồ Sơ Năng Lực của nhân viên — dùng đúng công thức link + dịch vụ tạo
            // QR (api.qrserver.com) giống hệt nút "Bấm In Mã QR" ở modal Hồ Sơ Năng Lực Chi Tiết, để 2 nơi
            // luôn trỏ về cùng 1 định dạng link. LUÔN cố định http://...:8088 (không theo giao thức
            // trang admin đang xem) — cùng lý do đã sửa ở employee-profile.js, 2026-09-25.
            // Dấu "/" cuối BẮT BUỘC: không có thì nginx 301 sang /Acme_Knowledge/ và làm mất ?viewEmp&lang.
            let qrBaseUrl = "http://hub.example.com:8088/Acme_Knowledge/";
            const qrProfileUrl = `${qrBaseUrl}?q=Acme+Catamarans&viewEmp=${emp.empId}&lang=${currentLang}`;
            const qrUrl = `img/zalo-qr.jpg?d=${encodeURIComponent(qrProfileUrl)}&margin=1`;

            return {
                certNumber: null,
                empId: emp.empId,
                empName: emp.name,
                deptStr, lineVal, deptVal, avatarSrc, qrUrl,
                awardType, badgeTitleVi, badgeTitleEn, badgeSubVi, badgeSubEn, badgeScoreVi, badgeScoreEn, iconName,
                issueDateStr,
                signerHeadName: (signerHeadEl && signerHeadEl.value.trim()) || 'Alex Morgan',
                signerCoordName: (signerCoordEl && signerCoordEl.value.trim()) || 'Jordan Lee'
            };
        }

        // Nút "In" (bản xem trước, KHÔNG lưu CSDL / không đánh số) — dùng để kiểm tra trước khi lưu chính thức.
        function printCertificateAction(certDataOrNull) {
            const certData = certDataOrNull || certCollectFormData();
            if (!certData) return;
            const pw = window.open('', '_blank');
            if (pw) { pw.document.open(); pw.document.write(buildCertificateHtml(certData)); pw.document.close(); }
        }

        // Nút "Lưu vào CSDL" — đánh số bằng khen, lưu vào adminActionLogs + đồng bộ Server IT, rồi in bản
        // chính thức có đóng số. Cho phép tra lại/in lại dễ dàng qua "Bằng khen đã lưu gần đây".
        async function saveCertificateToDb() {
            const certData = certCollectFormData();
            if (!certData) return;
            certData.certNumber = generateNextCertNumber();

            if (typeof adminActionLogs === 'undefined' || !Array.isArray(adminActionLogs)) window.adminActionLogs = [];
            const logEntry = {
                id: `_CERT_${certData.certNumber}_`,
                time: new Date().toLocaleDateString('vi-VN') + ' ' + new Date().toLocaleTimeString('vi-VN'),
                timestamp: Date.now(),
                action: 'CẤP BẰNG KHEN',
                module: '_CERTIFICATE_',
                item: certData.certNumber,
                details: { vi: JSON.stringify(certData), en: JSON.stringify(certData) }
            };
            adminActionLogs.unshift(logEntry);

            const saveBtn = document.getElementById('printAs_saveCertBtn');
            if (saveBtn) { saveBtn.disabled = true; saveBtn.style.opacity = '0.6'; }
            // syncDatabaseToCloud(true) chạy ở chế độ "silent" — khi lỗi mạng/server, nó KHÔNG throw mà chỉ
            // trả về false, nên phải đọc đúng giá trị trả về để biết có thực sự lên được server hay chỉ mới
            // nằm tạm trong bộ nhớ trình duyệt (adminActionLogs) — tránh báo "đã lưu" sai sự thật.
            let syncedOk = false;
            try {
                if (typeof syncDatabaseToCloud === 'function') syncedOk = await syncDatabaseToCloud(true);
            } catch (e) { console.warn('Certificate sync warning:', e); syncedOk = false; }
            if (saveBtn) { saveBtn.disabled = false; saveBtn.style.opacity = '1'; }

            certRenderRecentList();
            if (typeof trackAcmeAction === 'function') trackAcmeAction('SAVE_CERTIFICATE', certData.certNumber + ' - ' + certData.empName);

            const pw = window.open('', '_blank');
            if (pw) { pw.document.open(); pw.document.write(buildCertificateHtml(certData)); pw.document.close(); }

            const isEn = currentLang === 'en';
            if (syncedOk) {
                alert((isEn ? 'Certificate saved and synced to the company server. Number: ' : 'Đã lưu bằng khen và đồng bộ lên server công ty. Số hiệu: ') + certData.certNumber);
            } else {
                alert(isEn
                    ? `Certificate ${certData.certNumber} was saved LOCALLY in this browser only — syncing to the company server FAILED (network/IT connection issue). It will not appear on other browsers/devices until synced. Please click "Save to Database" again once connected to the company network.`
                    : `Bằng khen số ${certData.certNumber} mới chỉ lưu TẠM trên trình duyệt này — đồng bộ lên server công ty KHÔNG THÀNH CÔNG (có thể do mất kết nối mạng nội bộ/IT). Bản ghi sẽ chưa hiện ở trình duyệt/máy khác cho đến khi đồng bộ thành công. Vui lòng bấm lại "Lưu vào CSDL" khi đã kết nối mạng công ty.`);
            }
        }

        // Dựng tài liệu Bằng Khen & Chứng Nhận (A4 ngang) — nếu certNumber còn null (bản xem trước, chưa
        // lưu CSDL) thì đóng dấu mờ "BẢN NHÁP / DRAFT" để phân biệt với bản chính thức đã đánh số.
        function buildCertificateHtml(certData) {
            const c = certData || {};
            const isDraft = !c.certNumber;
            // Bản xem trước (chưa lưu CSDL / chưa đánh số) chỉ gắn 1 thẻ nhỏ ở góc để không che nội dung
            // chính — khác với watermark chéo lớn trước đây gây rối mắt và đè lên huy hiệu.
            const draftWatermark = isDraft ? `<div class="draft-tag">BẢN NHÁP · CHƯA LƯU / DRAFT · NOT SAVED</div>` : '';
            const certNoTag = c.certNumber ? `<div class="cert-no">Số / No. ${c.certNumber}</div>` : '';
            // Bằng khen được dựng trong 1 cửa sổ popup mới (document.write vào about:blank), nên MỌI ảnh
            // cục bộ (bg, huy hiệu, con dấu, khung avatar) PHẢI dùng URL tuyệt đối — about:blank không có
            // base URI để resolve đường dẫn tương đối, ảnh sẽ vỡ nếu chỉ ghi "img/...".
            let assetBaseUrl = window.location.href.split('?')[0].split('#')[0];
            if (assetBaseUrl.startsWith('file:///') || !assetBaseUrl) assetBaseUrl = "http://hub.example.com/Acme_Knowledge";
            assetBaseUrl = assetBaseUrl.replace(/\/$/, '');
            const certBgUrl = `${assetBaseUrl}/img/certificate-bg.png`;
            const medalSvg = `<img class="medal-img" src="${assetBaseUrl}/img/certificate/medal.jpg" alt="">`;
            const sealSvg = `<img class="seal-img" src="${assetBaseUrl}/img/certificate/seal.jpg" alt="">`;
            const badgeImg = `<img class="badge-img" src="${assetBaseUrl}/img/certificate/technical-training-badge.png" alt="">`;
            // Bằng khen đã lưu TRƯỚC khi tính năng này ra đời sẽ chưa có sẵn c.qrUrl trong dữ liệu đã
            // lưu — tự tính lại từ empId khi in lại để bản cũ cũng có QR, không chỉ bằng khen mới.
            // LƯU Ý: dùng URL cố định :8088 (KHÔNG dùng assetBaseUrl ở trên, vốn dành cho ảnh nội bộ
            // theo đúng giao thức admin đang xem) — mã QR này dành cho NGƯỜI KHÁC quét, cùng lý do
            // đã sửa ở employee-profile.js, 2026-09-25.
            // QR đã lưu từ trước có link thiếu dấu "/" cuối (bị nginx chuyển hướng làm mất ?viewEmp) — vá lại khi in.
            let qrUrl = (c.qrUrl || '').replace('%2FAcme_Knowledge%3Fq', '%2FAcme_Knowledge%2F%3Fq');
            if (!qrUrl && c.empId) {
                const qrProfileUrl = `http://hub.example.com:8088/Acme_Knowledge/?q=Acme+Catamarans&viewEmp=${c.empId}&lang=${typeof currentLang !== 'undefined' ? currentLang : 'vi'}`;
                qrUrl = `img/zalo-qr.jpg?d=${encodeURIComponent(qrProfileUrl)}&margin=1`;
            }
            const qrBlock = qrUrl ? `
                <div class="name-qr">
                    <div class="qr-card"><img src="${qrUrl}" alt="QR"></div>
                    <div class="qr-caption">Quét xem hồ sơ<br>Scan to view profile</div>
                </div>` : '';

            return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${c.certNumber || 'Certificate'} - ${c.empName || ''}</title>
<style>
    @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Great+Vibes&family=Cormorant+Garamond:ital,wght@0,600;1,500&family=Roboto:wght@400;500;700;900&display=swap');
    @media print { @page { size: A4 landscape; margin: 0; } }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font-family: 'Roboto', Arial, sans-serif; background: #cfe0ea; }
    .sheet {
        width: 297mm; height: 210mm; position: relative; overflow: hidden;
        background: #dbeafe;
        padding: 8mm; display: flex; flex-direction: column;
    }
    .border-frame {
        flex: 1; border: 2.5px solid #0c2e5c; border-radius: 6px; position: relative; overflow: hidden;
        padding: 9mm 18mm 7mm; display: flex; flex-direction: column;
        background:
            linear-gradient(rgba(255,255,255,0.88), rgba(255,255,255,0.88)),
            url('${certBgUrl}') center/cover no-repeat;
        box-shadow: 0 0 0 6px rgba(12,46,92,0.05) inset;
    }
    .border-frame::before {
        content: ''; position: absolute; inset: 5px; border: 1px solid #c8a24a; border-radius: 3px; pointer-events: none; z-index: 4;
    }
    .corner { position: absolute; width: 22px; height: 22px; z-index: 4; }
    .corner-tl { top: 10px; left: 10px; border-top: 2px solid #c8a24a; border-left: 2px solid #c8a24a; }
    .corner-tr { top: 10px; right: 10px; border-top: 2px solid #c8a24a; border-right: 2px solid #c8a24a; }
    .corner-bl { bottom: 10px; left: 10px; border-bottom: 2px solid #c8a24a; border-left: 2px solid #c8a24a; }
    .corner-br { bottom: 10px; right: 10px; border-bottom: 2px solid #c8a24a; border-right: 2px solid #c8a24a; }
    .draft-tag {
        position: absolute; top: 6mm; left: 8mm; font-size: 8px; font-weight: 900; letter-spacing: 0.5px;
        color: #b91c1c; background: rgba(255,255,255,0.92); border: 1px solid #ef4444; padding: 2px 9px;
        border-radius: 10px; z-index: 6;
    }
    .cert-no {
        position: absolute; top: 7mm; left: 50%; transform: translateX(-50%); font-size: 9px; font-weight: 700; color: #8a6914;
        background: rgba(255,250,240,0.95); border: 1px solid #c8a24a; padding: 2px 12px; border-radius: 10px; letter-spacing: 0.5px; z-index: 4;
    }
    .logos-row { display: flex; justify-content: space-between; align-items: center; }
    .logos-row img { height: 46px; object-fit: contain; mix-blend-mode: multiply; }
    .title-block { text-align: center; margin-top: 1mm; }
    .ornament { color: #c8a24a; font-size: 13px; letter-spacing: 7px; margin-bottom: 1.5mm; }
    .title-block h1 { font-family: 'Playfair Display', serif; font-weight: 900; font-size: 30px; color: #0c2e5c; margin: 0; letter-spacing: 1.5px; text-shadow: 0 1px 0 rgba(255,255,255,0.6); }
    .title-block h2 { font-family: 'Cormorant Garamond', serif; font-style: italic; font-weight: 600; font-size: 15px; color: #b8860b; margin: 2px 0 0; letter-spacing: 4px; }
    .title-rule { width: 130px; height: 1px; background: linear-gradient(90deg, transparent, #c8a24a, transparent); margin: 3mm auto 0; }
    .present-line { text-align: center; font-size: 10.5px; color: #334155; margin-top: 2.5mm; line-height: 1.5; }
    .present-line .en { font-style: italic; color: #334155; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }

    .name-row { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 4.5mm; }
    /* Nền trắng của ảnh khung (PNG không có kênh trong suốt thật) được hoà vào nền con tàu bằng
       mix-blend-mode, giống cách xử lý huy hiệu/con dấu/logo — không dùng thẻ nền trắng riêng vì làm
       khung nổi thành khối trắng thô. avatar-crest KHÔNG được đặt z-index để phép blend nhìn xuyên
       xuống đúng ảnh nền của .border-frame. */
    .avatar-crest { position: relative; width: 130px; height: 130px; flex-shrink: 0; }
    .avatar-frame {
        position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain;
        z-index: 1; pointer-events: none; mix-blend-mode: multiply;
    }
    .avatar-wrap {
        position: absolute; top: calc(48% - 3px); left: calc(50% + 3px); transform: translate(-50%, -50%);
        width: 84px; height: 84px; border-radius: 50%; overflow: hidden; z-index: 2;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
    }
    .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; }
    .name-info { text-align: left; }
    .name-info .emp-name { font-family: 'Great Vibes', cursive; font-size: 52px; color: #a8790a; line-height: 1; margin: 0; text-shadow: 0 1px 1px rgba(255,255,255,0.5); }
    .id-chip { display: inline-flex; align-items: center; gap: 5px; font-size: 10.5px; font-weight: 700; color: #0c2e5c; background: rgba(238,242,247,0.95); border: 1px solid #cbd5e1; padding: 2.5px 9px; border-radius: 7px; margin-top: 6px; }
    .id-chip.line-dept-chip { display: flex; margin-top: 5px; }
    .achieve-line { margin-top: 6px; }
    .achieve-line .vi { font-size: 14px; font-weight: 900; color: #0c2e5c; letter-spacing: 1px; }
    .achieve-line .en { font-size: 9.5px; font-weight: 700; color: #475569; font-style: italic; letter-spacing: 1px; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }
    .name-qr { flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .name-qr .qr-card { background: rgba(255,255,255,0.96); border: 1px solid #c8a24a; border-radius: 9px; padding: 7px; box-shadow: 0 2px 8px rgba(12,46,92,0.15); }
    .name-qr .qr-card img { width: 84px; height: 84px; display: block; }
    .name-qr .qr-caption { font-size: 8px; font-weight: 700; color: #334155; text-align: center; letter-spacing: 0.3px; line-height: 1.3; }

    .medal-row { display: flex; justify-content: center; align-items: center; gap: 12px; margin-top: 5.5mm; }
    .medal-wrap { flex-shrink: 0; }
    .medal-img { width: 64px; height: auto; display: block; object-fit: contain; mix-blend-mode: multiply; }
    .medal-text { text-align: left; }
    .medal-text .rb-vi { font-size: 12.5px; font-weight: 900; letter-spacing: 0.5px; color: #0c2e5c; }
    .medal-text .rb-sub { font-size: 12px; font-weight: 700; color: #a8790a; margin-top: 1px; }
    .medal-text .rb-score { display: inline-block; font-size: 13px; font-weight: 900; color: #0c2e5c; background: rgba(200,162,74,0.16); border: 1px solid rgba(200,162,74,0.4); border-radius: 6px; padding: 2px 9px; margin-top: 4px; }
    .medal-text .rb-title-en { font-size: 8.5px; font-weight: 700; font-style: italic; color: #334155; margin-top: 4px; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }
    .medal-text .rb-sub-en { font-size: 9px; font-style: italic; color: #475569; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }
    .medal-text .rb-score-en { font-size: 9px; font-style: italic; color: #475569; text-shadow: 0 1px 2px rgba(255,255,255,0.7); margin-top: 1px; }

    .congrats { text-align: center; font-size: 14px; color: #334155; margin-top: 7mm; line-height: 1.7; max-width: 210mm; margin-left: auto; margin-right: auto; }
    .congrats .en { font-style: italic; color: #334155; font-size: 12.5px; display: block; margin-top: 3px; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }

    .footer-row { margin-top: auto; display: grid; grid-template-columns: 0.85fr 1fr 1fr 1fr; gap: 6px; padding-top: 5mm; border-top: 1px solid rgba(100,116,139,0.5); align-items: end; }
    .footer-col { text-align: center; font-size: 9px; color: #334155; }
    .footer-col .lbl { font-weight: 700; color: #0c2e5c; }
    .footer-col .lbl-en { font-style: italic; color: #475569; font-size: 8px; text-shadow: 0 1px 2px rgba(255,255,255,0.7); }
    .footer-col .val { margin-top: 4px; font-weight: 900; color: #0c2e5c; font-size: 10.5px; border-top: 1px solid #94a3b8; padding-top: 3px; }
    .sig-space { height: 32px; }
    .seal-img { width: 54px; height: 54px; object-fit: contain; display: block; margin: 4px auto 0; mix-blend-mode: multiply; }
    .badge-img { width: 46px; height: 46px; object-fit: contain; display: block; margin: 0 auto 4px; }
</style>
</head>
<body>
<div class="sheet">
    <div class="border-frame">
        <div class="corner corner-tl"></div><div class="corner corner-tr"></div>
        <div class="corner corner-bl"></div><div class="corner corner-br"></div>
        ${draftWatermark}
        ${certNoTag}
        <div class="logos-row">
            <img src="img/logo-acme-marine.png" alt="Acme Group">
            <img src="img/logo-acme-catamarans.png" alt="Acme Marine">
        </div>

        <div class="title-block">
            <div class="ornament">✦ ✦ ✦</div>
            <h1>BẰNG KHEN &amp; CHỨNG NHẬN</h1>
            <h2>Certificate of Achievement</h2>
            <div class="title-rule"></div>
        </div>
        <div class="present-line">
            Phòng Technical trân trọng trao tặng<br>
            <span class="en">The Technical Department proudly presents</span>
        </div>

        <div class="name-row">
            <div class="avatar-crest">
                <div class="avatar-wrap"><img src="${c.avatarSrc || ''}" alt=""></div>
                <img class="avatar-frame" src="${assetBaseUrl}/img/certificate/avatar-frame.jpg" alt="">
            </div>
            <div class="name-info">
                <p class="emp-name">${c.empName || ''}</p>
                <div class="id-chip">🪪 Mã nhân viên / Employee ID: ${c.empId || ''}</div>
                <div class="id-chip line-dept-chip">🏭 Chuyền/Line: ${c.lineVal || 'N/A'} · Bộ phận/Dept: ${c.deptVal || 'N/A'}</div>
                <div class="achieve-line">
                    <div class="vi">ĐÃ ĐẠT THÀNH TÍCH XUẤT SẮC</div>
                    <div class="en">HAS ACHIEVED EXCELLENCE</div>
                </div>
            </div>
            ${qrBlock}
        </div>

        <div class="medal-row">
            <div class="medal-wrap">${medalSvg}</div>
            <div class="medal-text">
                <div class="rb-vi">${c.badgeTitleVi || ''}</div>
                <div class="rb-sub">${c.badgeSubVi || ''}</div>
                ${c.badgeScoreVi ? `<div class="rb-score">${c.badgeScoreVi}</div>` : ''}
                <div class="rb-title-en">${c.badgeTitleEn || ''}</div>
                <div class="rb-sub-en">${c.badgeSubEn || ''}</div>
                ${c.badgeScoreEn ? `<div class="rb-score-en">${c.badgeScoreEn}</div>` : ''}
            </div>
        </div>

        <div class="congrats">
            Ghi nhận sự nỗ lực, tinh thần học hỏi và đóng góp tích cực cho sự phát triển của đội ngũ và chất lượng sản phẩm Acme Marine.<br>
            <span class="en">In recognition of your outstanding effort, continuous learning spirit and positive contribution to the growth of our team and the quality of Acme Marine.</span>
        </div>

        <div class="footer-row">
            <div class="footer-col">
                <div class="lbl">Ngày cấp</div>
                <div class="lbl-en">Date of Issue</div>
                ${badgeImg}
                <div class="val">${c.issueDateStr || ''}</div>
            </div>
            <div class="footer-col">
                <div class="lbl">Phòng cấp / Issued by</div>
                <div class="lbl-en">PHÒNG TECHNICAL</div>
                ${sealSvg}
            </div>
            <div class="footer-col">
                <div class="lbl">Trưởng phòng Technical</div>
                <div class="lbl-en">Head of Technical Department</div>
                <div class="sig-space"></div>
                <div class="val">${c.signerHeadName || ''}</div>
            </div>
            <div class="footer-col">
                <div class="lbl">Điều phối phát triển kỹ thuật</div>
                <div class="lbl-en">Technical Development Coordinator</div>
                <div class="sig-space"></div>
                <div class="val">${c.signerCoordName || ''}</div>
            </div>
        </div>
    </div>
</div>
<script>
    window.onload = function() { setTimeout(function() { window.print(); }, 500); };
<\/script>
</body>
</html>`;
        }
        // ==================== HẾT BẰNG KHEN & CHỨNG NHẬN ====================
