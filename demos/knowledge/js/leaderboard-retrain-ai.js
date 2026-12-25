/**
 * js/leaderboard-retrain-ai.js
 * Skills Leaderboard (Top scores / Top certificates), individual score Benchmark section, print-form auto score fill, Retrain Alert modal, and the rule-based AI narrative generator for Heatmap analysis.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ==================== BẢNG XẾP HẠNG NĂNG LỰC (LEADERBOARD) ====================
        // Danh sách 9 kỹ năng mặc định + trường ngày chứng nhận tương ứng, dùng chung cho việc gom
        // dữ liệu xếp hạng (giống cấu trúc "skills" trong openEmployeeDetailModal).
        function lbGetBaseSkillsMeta() {
            return [
                { key: 'lamination', label: 'Lamination', dateField: 'lamDate' },
                { key: 'gelcoat', label: 'Gelcoat', dateField: 'gelDate' },
                { key: 'bonding', label: 'Bonding', dateField: 'bonDate' },
                { key: 'assembly', label: 'Assembly', dateField: 'assDate' },
                { key: 'fitout', label: 'FitOut', dateField: 'fitDate' },
                { key: 'timber', label: 'Timber', dateField: 'timDate' },
                { key: 'plumbing', label: 'Plumbing', dateField: 'pluDate' },
                { key: 'fabric', label: 'Fabric', dateField: 'fabDate' },
                { key: 'maintenance', label: 'Maintenance', dateField: 'maiDate' }
            ];
        }

        // Gom toàn bộ kỹ năng ĐÃ CÓ DỮ LIỆU của 1 nhân viên (mặc định + tùy biến) về 1 định dạng chung
        // {key (khoá định danh canonical), skillObj: {label, val, date}} để tái sử dụng cho cả xếp hạng
        // điểm và xếp hạng chứng chỉ.
        function lbGetEmployeeSkillEntries(emp) {
            const baseMeta = lbGetBaseSkillsMeta();
            let entries = baseMeta.map(m => ({ key: m.key, isCustom: false, skillObj: { label: m.label, val: emp[m.key], date: emp[m.dateField] } }));
            if (emp.customSkills && emp.customSkills.length > 0) {
                emp.customSkills.forEach(cs => entries.push({ key: getCustomSkillCanonicalKey(cs), isCustom: true, skillObj: cs }));
            }
            return entries.filter(e => {
                const val = e.skillObj.val;
                if (!val || val === 'N/A') return false;
                if (typeof val === 'object') return val.theory !== undefined && val.practice !== undefined;
                return val === 'PASS' || val === 'FAIL';
            });
        }

        // Điểm số quy đổi của 1 kỹ năng (null nếu là dữ liệu cũ dạng PASS/FAIL không có điểm cụ thể để
        // xếp hạng "điểm cao nhất").
        function lbScoreOf(skillObj) {
            const val = skillObj.val;
            if (typeof val === 'object' && val !== null) return (Number(val.theory) + Number(val.practice)) / 2;
            return null;
        }

        // Kiểm tra ngày chứng nhận có nằm trong Quý/Năm được lọc hay không (dateStr dạng ISO YYYY-MM-DD).
        function lbDateInRange(dateStr, yearFilter, quarterFilter) {
            if (yearFilter === 'all' && quarterFilter === 'all') return true;
            if (!dateStr) return false;
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return false;
            if (yearFilter !== 'all' && d.getFullYear() !== Number(yearFilter)) return false;
            if (quarterFilter !== 'all' && Math.floor(d.getMonth() / 3) !== Number(quarterFilter)) return false;
            return true;
        }

        // Danh sách kỹ năng (mặc định + tùy biến, gộp theo khoá canonical) để đổ vào bộ lọc "Kỹ năng".
        function lbGetAllSkillOptions() {
            // labelVi/labelEn bổ sung để nơi cần hiển thị song ngữ (VD Bằng Khen) không phụ thuộc currentLang;
            // "label" giữ nguyên hành vi cũ (theo currentLang) để không phá vỡ chỗ đang dùng (bộ lọc Bảng Xếp Hạng...).
            let options = lbGetBaseSkillsMeta().map(m => ({ key: m.key, label: m.label, labelVi: m.label, labelEn: m.label }));
            let seen = new Set(options.map(o => o.key));
            employeeList.forEach(emp => {
                if (emp.customSkills) {
                    emp.customSkills.forEach(cs => {
                        const key = getCustomSkillCanonicalKey(cs);
                        if (!seen.has(key)) {
                            seen.add(key);
                            const biling = (typeof getSkillBilingualLabels === 'function') ? getSkillBilingualLabels(cs) : { vi: getSkillDisplayLabel(cs), en: getSkillDisplayLabel(cs) };
                            options.push({ key, label: getSkillDisplayLabel(cs), labelVi: biling.vi, labelEn: biling.en });
                        }
                    });
                }
            });
            return options;
        }

        // Các năm có dữ liệu chứng nhận, để đổ vào bộ lọc "Năm".
        function lbGetAvailableYears() {
            let years = new Set();
            employeeList.forEach(emp => {
                lbGetEmployeeSkillEntries(emp).forEach(e => {
                    if (e.skillObj.date) {
                        const d = new Date(e.skillObj.date);
                        if (!isNaN(d.getTime())) years.add(d.getFullYear());
                    }
                });
            });
            return Array.from(years).sort((a, b) => b - a);
        }

        // ==================== BENCHMARK: SO SÁNH ĐIỂM SỐ & XẾP HẠNG (Báo cáo AI Cá nhân) ====================
        // Điểm trung bình TỔNG THỂ của 1 nhân viên (trung bình cộng tất cả các kỹ năng có điểm số cụ
        // thể), dùng để xếp hạng năng lực chung trong Tổ/Chuyền và toàn nhà máy.
        function lbEmployeeOverallAvg(emp) {
            const scores = lbGetEmployeeSkillEntries(emp).map(e => lbScoreOf(e.skillObj)).filter(s => s !== null);
            if (scores.length === 0) return null;
            return scores.reduce((a, b) => a + b, 0) / scores.length;
        }

        // Toàn bộ điểm số (kèm ngày chứng nhận) của 1 kỹ năng cụ thể (theo khoá canonical) trong 1 tập
        // nhân sự cho trước — dùng để so sánh 1 kỹ năng với "TB Tổ", "TB Nhà máy" hoặc "cùng đợt đánh giá".
        function lbSkillEntriesAcross(pool, skillKey) {
            let out = [];
            pool.forEach(e => {
                lbGetEmployeeSkillEntries(e).filter(x => x.key === skillKey).forEach(x => {
                    const s = lbScoreOf(x.skillObj);
                    if (s !== null) out.push({ id: e.empId, score: s, date: x.skillObj.date });
                });
            });
            return out;
        }

        // ==================== TỰ ĐỘNG ĐIỀN ĐIỂM CHO "BÁO CÁO TỔNG" (In Phiếu Đào Tạo) ====================
        // Dò điểm ĐÃ CÓ SẴN của 1 nhân viên cho đúng mã quy trình (VD "GWI-000") — dùng khoá canonical
        // 'code:XXX' giống hệt Bảng Xếp Hạng/Benchmark, để không phải nhập tay lại điểm đã có trong hệ
        // thống. Không lọc theo ngày báo cáo vì ngày đánh giá thực tế có thể khác ngày in báo cáo.
        function findEmpScoreForSopCode(emp, sopCode) {
            if (!emp || !sopCode || typeof lbGetEmployeeSkillEntries !== 'function') return null;
            const targetKey = 'code:' + String(sopCode).trim().toUpperCase();
            const found = lbGetEmployeeSkillEntries(emp).find(e => e.key === targetKey);
            return found ? found.skillObj.val : null;
        }

        // Dò kỹ năng đã có của nhân viên cho 1 nội dung huấn luyện KHÔNG có mã WI (tên 2 ngôn ngữ): khớp tên kỹ năng
        // (label/labelVi/labelEn đã lưu) với tên VI/EN/khoá của nội dung, không phân biệt hoa thường và dấu.
        function findEmpSkillForCustomTopic(emp, topic) {
            if (!emp || !topic || !Array.isArray(emp.customSkills)) return null;
            const norm = (typeof _normVN === 'function') ? _normVN : (s => String(s || '').toLowerCase());
            const names = new Set([topic.key, topic.vi, topic.en].filter(Boolean).map(n => norm(n)));
            return emp.customSkills.find(cs => cs && [cs.label, cs.labelVi, cs.labelEn].some(n => n && names.has(norm(n)))) || null;
        }

        // Tập tên đã chuẩn hóa (key/vi/en) của 1 nội dung không có WI, và hàm kiểm tra 1 tên thô có thuộc tập đó không —
        // bỏ tiền tố "Vắng mặt:/Absent:/Đào tạo lại:/Đánh giá" và phần lý do sau §LYDO§ trước khi so.
        function customTopicNameSet(topic) {
            const norm = (typeof _normVN === 'function') ? _normVN : (s => String(s || '').toLowerCase());
            return new Set([topic && topic.key, topic && topic.vi, topic && topic.en].filter(Boolean).map(n => norm(n)));
        }
        function nameMatchesTopicSet(set, raw) {
            if (!raw) return false;
            const norm = (typeof _normVN === 'function') ? _normVN : (s => String(s || '').toLowerCase());
            const core = String(raw).split('§LYDO§')[0]
                .replace(/^(Vắng mặt|Vắng LT|Vắng TH|Absent|Absent Theory|Absent Practical|Đào tạo lại|Retrain)\s*:\s*/i, '')
                .replace(/^Đánh giá\s+/i, '').replace(/\s+Assessment$/i, '').trim();
            return set.has(norm(core));
        }

        // Giống findEmpScoreForSopCode nhưng trả về cả đối tượng kỹ năng (để biết cờ `parts`: chỉ LT / chỉ TH).
        function findEmpSkillForSopCode(emp, sopCode) {
            if (!emp || !sopCode || typeof lbGetEmployeeSkillEntries !== 'function') return null;
            const targetKey = 'code:' + String(sopCode).trim().toUpperCase();
            const found = lbGetEmployeeSkillEntries(emp).find(e => e.key === targetKey);
            return found ? found.skillObj : null;
        }

        // Dựng danh sách <option> điểm 0-10 (bước 0.5) cho phiếu in, đánh dấu sẵn "selected" nếu đã dò
        // được điểm có sẵn — đồng thời tự kẹp trong khoảng 0-10 để không bao giờ lọt giá trị âm/>10.
        function buildScoreOptionsHtml(selVal) {
            const opts = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
            const hasVal = selVal !== null && selVal !== undefined && !isNaN(selVal);
            const clamped = hasVal ? Math.min(10, Math.max(0, Number(selVal))) : null;
            let html = `<option value=""${!hasVal ? ' selected' : ''}></option>`;
            opts.forEach(o => {
                const isMatch = hasVal && Math.abs(o - clamped) < 0.01;
                html += `<option value="${o}"${isMatch ? ' selected' : ''}>${o}</option>`;
            });
            return html;
        }

        // Định dạng đoạn text hiển thị khi in (mirror đúng logic tô màu của updateScore() trong trang in).
        // theoryAbsent/practiceAbsent: kỹ năng "đang chờ" (đã có 1 nửa, nửa kia vắng mặt riêng) — hiện rõ
        // "Vắng" thay vì để trống, và KHÔNG tính Tổng/Total giả (chưa đủ điểm để coi là hoàn tất).
        function formatPrintScoreText(theoryVal, practiceVal, theoryAbsent, practiceAbsent, theoryHasReason, practiceHasReason) {
            const hasT = theoryVal !== null && theoryVal !== undefined && !isNaN(theoryVal);
            const hasP = practiceVal !== null && practiceVal !== undefined && !isNaN(practiceVal);
            if (!hasT && !hasP && !theoryAbsent && !practiceAbsent) return '';
            // "Vắng" chỉ khi có lý do ghi nhận thật (nghỉ có lý do) — thiếu điểm mà KHÔNG có lý do
            // nghĩa là CHƯA THI (lịch thi để ngày khác), không phải vắng mặt.
            const ltStr = hasT ? theoryVal : (theoryAbsent ? (theoryHasReason ? 'Vắng' : 'Chưa thi') : '-');
            const thStr = hasP ? practiceVal : (practiceAbsent ? (practiceHasReason ? 'Vắng' : 'Chưa thi') : '-');
            if (theoryAbsent && practiceAbsent && !hasT && !hasP) {
                // Vắng CẢ BUỔI (không có nửa nào), khác với "đang chờ" (đã có 1 nửa).
                if (!theoryHasReason && !practiceHasReason) {
                    return `<span style="color:#64748b">Chưa thi / Not yet examined</span>`;
                }
                return `<span style="color:#dc2626">Vắng mặt / Absent</span>`;
            }
            if (theoryAbsent || practiceAbsent) {
                return `LT/Th: ${ltStr} | TH/Pr: ${thStr}<br><span style="color:#dc2626">Đang chờ / Pending</span>`;
            }
            const count = (hasT ? 1 : 0) + (hasP ? 1 : 0);
            const sum = (hasT ? theoryVal : 0) + (hasP ? practiceVal : 0);
            const avg = sum / count;
            const formatted = avg % 1 === 0 ? avg : avg.toFixed(1);
            let color = '#000';
            if (avg === 10) color = '#16a34a';
            else if (avg >= 8) color = '#2563eb';
            else if (avg >= 5) color = '#d97706';
            else color = '#dc2626';
            return `LT/Th: ${ltStr} | TH/Pr: ${thStr}<br><span style="color:${color}">Tổng/Total: ${formatted}</span>`;
        }
        // ==================== HẾT TỰ ĐỘNG ĐIỀN ĐIỂM ====================

        // Xếp hạng + bách phân vị (percentile) của 1 nhân sự trong 1 danh sách điểm số [{id, score}]
        // (điểm càng cao xếp càng tốt). Percentile = tỉ lệ % đồng nghiệp bị vượt qua.
        function lbRankPercentile(scoresWithId, selfId) {
            const sorted = [...scoresWithId].sort((a, b) => b.score - a.score);
            const total = sorted.length;
            const idx = sorted.findIndex(s => s.id === selfId);
            if (idx === -1 || total === 0) return null;
            const rank = idx + 1;
            const percentile = total > 1 ? Math.round(((total - rank) / (total - 1)) * 100) : 100;
            return { rank, total, percentile };
        }

        // Dựng khối "Phân Tích Điểm Số & Xếp Hạng" trong Báo cáo AI Cá nhân: xếp hạng tổng thể trong
        // Tổ/Chuyền và toàn nhà máy, bảng so sánh điểm từng kỹ năng với TB Tổ/TB Nhà máy + percentile, và
        // 1 đoạn nhận định so với "cùng đợt đánh giá" (cùng Quý/Năm chứng nhận — coi như cùng 1 khoá).
        function generateBenchmarkSection(emp) {
            const statsEl = document.getElementById('rptBenchmarkStats');
            const alertEl = document.getElementById('rptBenchmarkAlert');
            const tbodyEl = document.getElementById('rptBenchmarkTableBody');
            const narrativeEl = document.getElementById('rptBenchmarkNarrative');
            if (!statsEl || !tbodyEl || !narrativeEl) return;
            const isEn = currentLang === 'en';
            const fmt = (n) => (n === null || n === undefined || isNaN(n)) ? '--' : n.toFixed(1);
            const retrainHistoryMap = (typeof getEmpRetrainHistoryMap === 'function') ? getEmpRetrainHistoryMap(emp) : {};
            const _normFnBench = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());

            // Điểm lỗi (demerit points) hiện tại của 1 skill entry — đồng bộ với thẻ Năng lực đánh giá ở
            // Hồ Sơ Chi Tiết: >=6 -> Đình chỉ, >=3 -> Học lại. Trạng thái này được ưu tiên hơn nhận định
            // điểm số thuần túy, vì đây là cảnh báo kỷ luật/an toàn đang có hiệu lực.
            const getEntryDemeritPoints = (entry) => {
                if (entry.isCustom) return entry.skillObj.demeritPoints || 0;
                const skillKey = entry.skillObj.label.toLowerCase().replace(/ /g, '');
                return emp[`${skillKey}DemeritPoints`] || 0;
            };

            const linePeers = emp.line ? getActiveEmployees().filter(e => e.line === emp.line) : [emp];

            const overallRows = (pool) => pool.map(e => ({ id: e.empId, score: lbEmployeeOverallAvg(e) })).filter(r => r.score !== null);
            const lineOverall = overallRows(linePeers);
            const factoryOverall = overallRows(getActiveEmployees());
            const lineRankInfo = lbRankPercentile(lineOverall, emp.empId);
            const factoryRankInfo = lbRankPercentile(factoryOverall, emp.empId);
            const myOverallAvg = lbEmployeeOverallAvg(emp);
            const lineAvgAll = lineOverall.length ? lineOverall.reduce((a, b) => a + b.score, 0) / lineOverall.length : null;
            const factoryAvgAll = factoryOverall.length ? factoryOverall.reduce((a, b) => a + b.score, 0) / factoryOverall.length : null;

            const deltaChip = (myVal, refVal) => {
                if (myVal === null || refVal === null) return `<span class="text-slate-400">--</span>`;
                const d = myVal - refVal;
                const color = d > 0.05 ? 'text-emerald-600' : (d < -0.05 ? 'text-rose-600' : 'text-slate-400');
                const sign = d > 0 ? '+' : '';
                return `<span class="${color} font-black">${sign}${d.toFixed(1)}</span>`;
            };

            const statCard = (labelVi, labelEn, mainHtml, subHtml, colorClass) => `
                <div class="${colorClass} rounded-lg p-2.5 text-center border">
                    <div class="text-[8.5px] font-bold uppercase tracking-wide opacity-70 mb-1">${isEn ? labelEn : labelVi}</div>
                    <div class="text-base font-black leading-none">${mainHtml}</div>
                    <div class="text-[9px] font-semibold mt-1 opacity-80">${subHtml}</div>
                </div>
            `;

            const lineTop = lineRankInfo ? Math.max(1, 100 - lineRankInfo.percentile) : null;
            const factoryTop = factoryRankInfo ? Math.max(1, 100 - factoryRankInfo.percentile) : null;

            statsEl.innerHTML = [
                statCard('Hạng Trong Tổ/Chuyền', 'Rank in Team/Line',
                    lineRankInfo ? `#${lineRankInfo.rank}/${lineRankInfo.total}` : '--',
                    lineTop !== null ? `Top ${lineTop}%` : (isEn ? 'No data' : 'Chưa có dữ liệu'),
                    'bg-indigo-50 border-indigo-100 text-indigo-800'),
                statCard('Hạng Toàn Nhà Máy', 'Rank Company-wide',
                    factoryRankInfo ? `#${factoryRankInfo.rank}/${factoryRankInfo.total}` : '--',
                    factoryTop !== null ? `Top ${factoryTop}%` : (isEn ? 'No data' : 'Chưa có dữ liệu'),
                    'bg-cyan-50 border-cyan-100 text-cyan-800'),
                statCard('Điểm TB Cá Nhân', 'Personal Avg Score',
                    fmt(myOverallAvg), isEn ? 'Overall average' : 'Trung bình chung',
                    'bg-slate-50 border-slate-200 text-slate-800'),
                statCard('So Với TB Tổ / Nhà Máy', 'Vs. Team / Factory Avg',
                    `${deltaChip(myOverallAvg, lineAvgAll)} <span class="text-slate-300 font-normal">|</span> ${deltaChip(myOverallAvg, factoryAvgAll)}`,
                    isEn ? 'Team | Factory' : 'Tổ | Nhà máy',
                    'bg-amber-50 border-amber-100 text-amber-800')
            ].join('');

            const skillEntries = lbGetEmployeeSkillEntries(emp)
                .map(e => ({ ...e, score: lbScoreOf(e.skillObj) }))
                .filter(e => e.score !== null);

            let rowsHtml = '';
            let suspendedSkills = []; let retrainSkills = [];
            skillEntries.forEach(entry => {
                const label = entry.isCustom ? getSkillDisplayLabel(entry.skillObj) : entry.skillObj.label;
                const factoryScores = lbSkillEntriesAcross(getActiveEmployees(), entry.key);
                const lineScores = lbSkillEntriesAcross(linePeers, entry.key);
                const factoryAvg = factoryScores.length ? factoryScores.reduce((a, b) => a + b.score, 0) / factoryScores.length : null;
                const lineAvg = lineScores.length ? lineScores.reduce((a, b) => a + b.score, 0) / lineScores.length : null;
                const rankInfo = lbRankPercentile(factoryScores.map(s => ({ id: s.id, score: s.score })), emp.empId);
                const topPercent = rankInfo ? Math.max(1, 100 - rankInfo.percentile) : null;

                let verdict = isEn ? 'On par' : 'Ngang mức TB';
                let verdictColor = 'text-slate-500';
                if (factoryAvg !== null) {
                    const diff = entry.score - factoryAvg;
                    if (diff >= 1.5) { verdict = isEn ? 'Outstanding' : 'Vượt trội'; verdictColor = 'text-emerald-600'; }
                    else if (diff >= 0.3) { verdict = isEn ? 'Above avg' : 'Trên TB'; verdictColor = 'text-emerald-500'; }
                    else if (diff <= -1.5) { verdict = isEn ? 'Needs work' : 'Cần cải thiện'; verdictColor = 'text-rose-600'; }
                    else if (diff <= -0.3) { verdict = isEn ? 'Below avg' : 'Dưới TB'; verdictColor = 'text-amber-600'; }
                }

                // Trạng thái Học lại/Đình chỉ (điểm lỗi) LUÔN được ưu tiên hiển thị đè lên nhận định điểm
                // số thuần túy — 1 nhân sự vẫn có thể đạt điểm cao nhưng đang bị đình chỉ do lỗi kỹ thuật.
                let rowHighlight = '';
                const demeritPoints = getEntryDemeritPoints(entry);
                if (demeritPoints >= 6) {
                    verdict = isEn ? '🚫 Suspended' : '🚫 Đình chỉ'; verdictColor = 'text-red-700';
                    rowHighlight = 'bg-red-50/70';
                    suspendedSkills.push({ label, demeritPoints });
                } else if (demeritPoints >= 3) {
                    verdict = isEn ? '🔁 Retrain' : '🔁 Học lại'; verdictColor = 'text-orange-600';
                    rowHighlight = 'bg-orange-50/70';
                    retrainSkills.push({ label, demeritPoints });
                }

                // Từng cần đào tạo lại trong quá khứ (khác trạng thái Học lại/Đình chỉ hiện hành ở trên)
                // — chỉ gắn thêm ghi chú này khi kỹ năng KHÔNG đang bị flag hiện hành, tránh trùng ý.
                const histInfo = retrainHistoryMap[_normFnBench(label)];
                const histBadge = (histInfo && demeritPoints < 3)
                    ? ` <span class="text-amber-500 text-[9px] font-semibold" title="${isEn ? 'Retrained on' : 'Đào tạo lại ngày'} ${histInfo.date}">🔁</span>`
                    : '';

                rowsHtml += `
                    <tr class="border-b border-slate-100 hover:bg-slate-50/60 transition ${rowHighlight}">
                        <td class="p-2 font-bold text-slate-700 whitespace-nowrap">${label}${histBadge}</td>
                        <td class="p-2 text-center font-black text-acme-blue">${entry.score.toFixed(1)}</td>
                        <td class="p-2 text-center text-slate-500">${fmt(lineAvg)}</td>
                        <td class="p-2 text-center text-slate-500">${fmt(factoryAvg)}</td>
                        <td class="p-2">
                            <div class="flex items-center gap-1.5 min-w-[90px]">
                                <div class="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div class="h-full bg-gradient-to-r from-acme-blue to-cyan-400 rounded-full" style="width:${rankInfo ? rankInfo.percentile : 0}%"></div>
                                </div>
                                <span class="text-[9px] font-bold text-slate-500 shrink-0">${topPercent !== null ? `Top ${topPercent}%` : '--'}</span>
                            </div>
                        </td>
                        <td class="p-2 text-center font-black ${verdictColor} text-[10px] whitespace-nowrap">${verdict}</td>
                    </tr>
                `;
            });
            tbodyEl.innerHTML = rowsHtml || `<tr><td colspan="6" class="p-3 text-center text-slate-400 italic text-[11px]">${isEn ? 'No score data to compare.' : 'Chưa có dữ liệu điểm để so sánh.'}</td></tr>`;

            // Banner cảnh báo tổng hợp nếu có bất kỳ kỹ năng nào đang Đình chỉ/Cần đào tạo lại
            if (alertEl) {
                if (suspendedSkills.length > 0 || retrainSkills.length > 0) {
                    const parts = [];
                    if (suspendedSkills.length > 0) {
                        const names = suspendedSkills.map(s => `${s.label} (${s.demeritPoints}${isEn ? ' pts' : 'đ'})`).join(', ');
                        parts.push(isEn
                            ? `<b>${suspendedSkills.length} skill(s) SUSPENDED</b> (6+ demerit points): ${names}`
                            : `<b>${suspendedSkills.length} kỹ năng đang bị ĐÌNH CHỈ</b> (từ 6 điểm lỗi): ${names}`);
                    }
                    if (retrainSkills.length > 0) {
                        const names = retrainSkills.map(s => `${s.label} (${s.demeritPoints}${isEn ? ' pts' : 'đ'})`).join(', ');
                        parts.push(isEn
                            ? `<b>${retrainSkills.length} skill(s) require RETRAINING</b> (3-5 demerit points): ${names}`
                            : `<b>${retrainSkills.length} kỹ năng CẦN ĐÀO TẠO LẠI</b> (3-5 điểm lỗi): ${names}`);
                    }
                    alertEl.className = 'mb-3 bg-red-50 border border-red-200 rounded-lg p-3 text-[11px] text-red-800 leading-relaxed flex items-start gap-2';
                    alertEl.innerHTML = `<i data-lucide="alert-triangle" class="w-4 h-4 text-red-600 shrink-0 mt-0.5"></i><div>${parts.join('<br>')}</div>`;
                } else {
                    alertEl.className = 'hidden mb-3';
                    alertEl.innerHTML = '';
                }
            }

            // Đoạn nhận định tổng hợp + so với "cùng đợt đánh giá" (Quý/Năm chứng nhận gần nhất, coi như 1 khoá)
            let narrative = '';
            if (lineRankInfo && factoryRankInfo) {
                narrative += isEn
                    ? `<b>${emp.name}</b> ranks <b>#${lineRankInfo.rank}/${lineRankInfo.total}</b> within Team/Line <b>${emp.line || 'N/A'}</b> (Top ${lineTop}%), and <b>#${factoryRankInfo.rank}/${factoryRankInfo.total}</b> company-wide (Top ${factoryTop}%). `
                    : `<b>${emp.name}</b> đang xếp <b>hạng #${lineRankInfo.rank}/${lineRankInfo.total}</b> trong Tổ/Chuyền <b>${emp.line || 'N/A'}</b> (Top ${lineTop}%), và <b>hạng #${factoryRankInfo.rank}/${factoryRankInfo.total}</b> toàn nhà máy (Top ${factoryTop}%). `;
            }
            const datedEntries = skillEntries.filter(e => e.skillObj.date);
            if (datedEntries.length > 0) {
                const latestEntry = datedEntries.reduce((a, b) => new Date(a.skillObj.date) > new Date(b.skillObj.date) ? a : b);
                const latestDate = new Date(latestEntry.skillObj.date);
                if (!isNaN(latestDate.getTime())) {
                    const cohortQuarter = Math.floor(latestDate.getMonth() / 3);
                    const cohortYear = latestDate.getFullYear();
                    const cohortAll = lbSkillEntriesAcross(getActiveEmployees(), latestEntry.key)
                        .filter(x => lbDateInRange(x.date, String(cohortYear), String(cohortQuarter)));
                    if (cohortAll.length > 0) {
                        const cohortAvg = cohortAll.reduce((a, b) => a + b.score, 0) / cohortAll.length;
                        const cohortSkillLabel = latestEntry.isCustom ? getSkillDisplayLabel(latestEntry.skillObj) : latestEntry.skillObj.label;
                        const qLabel = `Q${cohortQuarter + 1}/${cohortYear}`;
                        const cmp = latestEntry.score > cohortAvg ? (isEn ? 'above' : 'cao hơn') : (latestEntry.score < cohortAvg ? (isEn ? 'below' : 'thấp hơn') : (isEn ? 'equal to' : 'ngang bằng'));
                        narrative += isEn
                            ? `In the most recent assessment batch (${qLabel}) for <b>${cohortSkillLabel}</b>, the batch/cohort average was <b>${cohortAvg.toFixed(1)}</b> — ${emp.name}'s score of <b>${latestEntry.score.toFixed(1)}</b> is ${cmp} this cohort average.`
                            : `Trong đợt đánh giá gần nhất (${qLabel}) cho kỹ năng <b>${cohortSkillLabel}</b>, điểm trung bình cùng đợt/khoá là <b>${cohortAvg.toFixed(1)}</b> — điểm <b>${latestEntry.score.toFixed(1)}</b> của ${emp.name} đang ${cmp} mức này.`;
                    }
                }
            }
            narrativeEl.innerHTML = narrative || (isEn ? 'Not enough data to generate a comparative analysis.' : 'Chưa đủ dữ liệu để phân tích so sánh.');

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // ==================== HẾT BENCHMARK ====================

        // Bơm 1 lần duy nhất các keyframes/animation dùng chung cho Bảng Xếp Hạng (top 1/2/3) và huy
        // hiệu "Top 1" trên thẻ Năng lực đánh giá ở Hồ Sơ Chi Tiết, để giao diện trông sang trọng và có
        // chuyển động thay vì phẳng/tĩnh như trước.
        function ensureAcmeRankStyles() {
            if (document.getElementById('acmeRankStyles')) return;
            const style = document.createElement('style');
            style.id = 'acmeRankStyles';
            style.textContent = `
                @keyframes sw-fadeInUp { from { opacity:0; transform: translateY(10px); } to { opacity:1; transform: translateY(0); } }
                @keyframes sw-rank1Glow { 0%,100% { box-shadow: 0 0 0 0 rgba(245,158,11,.4), 0 6px 18px -4px rgba(245,158,11,.45); } 50% { box-shadow: 0 0 0 5px rgba(245,158,11,.12), 0 10px 26px -4px rgba(245,158,11,.65); } }
                @keyframes sw-rank2Glow { 0%,100% { box-shadow: 0 4px 12px -3px rgba(100,116,139,.3); } 50% { box-shadow: 0 8px 20px -3px rgba(100,116,139,.5); } }
                @keyframes sw-rank3Glow { 0%,100% { box-shadow: 0 4px 12px -3px rgba(234,88,12,.28); } 50% { box-shadow: 0 8px 20px -3px rgba(234,88,12,.48); } }
                @keyframes sw-shine { 0% { transform: translateX(-120%) skewX(-20deg); } 100% { transform: translateX(280%) skewX(-20deg); } }
                @keyframes sw-crownFloat { 0%,100% { transform: translateY(0) rotate(-8deg); } 50% { transform: translateY(-3px) rotate(-8deg); } }
                @keyframes sw-ribbonShine { 0% { background-position: -80px 0; } 100% { background-position: 140px 0; } }
                @keyframes sw-medalPop { 0% { transform: scale(.4); opacity:0; } 60% { transform: scale(1.15); opacity:1; } 100% { transform: scale(1); } }
                .sw-lb-row { opacity:0; animation: sw-fadeInUp .4s ease forwards; }
                .sw-lb-rank1 { animation: sw-fadeInUp .4s ease forwards, sw-rank1Glow 2.2s ease-in-out .4s infinite; }
                .sw-lb-rank2 { animation: sw-fadeInUp .4s ease forwards, sw-rank2Glow 2.6s ease-in-out .4s infinite; }
                .sw-lb-rank3 { animation: sw-fadeInUp .4s ease forwards, sw-rank3Glow 2.6s ease-in-out .4s infinite; }
                .sw-lb-medal { animation: sw-medalPop .5s ease both; }
                .sw-lb-shine-wrap { position:relative; overflow:hidden; }
                .sw-lb-shine-wrap::after { content:''; position:absolute; top:0; left:0; width:35%; height:100%; background:linear-gradient(120deg, transparent, rgba(255,255,255,.85), transparent); animation: sw-shine 3s ease-in-out infinite; }
                .sw-top1-card { border-color:#f59e0b !important; animation: sw-rank1Glow 2.4s ease-in-out infinite; }
                .sw-top1-crown { animation: sw-crownFloat 1.8s ease-in-out infinite; filter: drop-shadow(0 1px 1px rgba(0,0,0,.3)); }
                .sw-top1-ribbon { background: linear-gradient(90deg, #f59e0b, #fde047 45%, #f59e0b 55%, #f59e0b); background-size: 200% 100%; animation: sw-ribbonShine 2.6s linear infinite; }
            `;
            document.head.appendChild(style);
        }

        function openLeaderboardModal() {
            ensureAcmeRankStyles();
            const isVi = currentLang !== 'en';
            let modal = document.getElementById('leaderboardModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'leaderboardModal';
                modal.className = 'hidden fixed inset-0 z-[220] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in';
                modal.onclick = (e) => { if (e.target === modal) closeLeaderboardModal(); };
                document.body.appendChild(modal);
            }

            // Chỉ hiện kỹ năng THỰC SỰ có điểm số của ít nhất 1 nhân viên — bỏ các kỹ năng mặc định
            // (Lamination, Gelcoat...) khi chưa từng có ai được chấm điểm cho môn đó, tránh liệt kê
            // "khóa học" khống không có dữ liệu (cùng cách certificate-builder.js đã lọc).
            const skillOptions = lbGetAllSkillOptions().filter(o => lbSkillEntriesAcross(employeeList, o.key).length > 0);
            const years = lbGetAvailableYears();
            const depts = [...new Set(employeeList.map(e => e.department).filter(d => d))];

            modal.innerHTML = `
                <div class="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden" onclick="event.stopPropagation()">
                    <div class="p-4 border-b flex justify-between items-center bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950 text-white shrink-0">
                        <h3 class="font-bold flex items-center gap-2">
                            <i data-lucide="trophy" class="w-5 h-5 text-amber-400"></i>
                            <span data-vi="Bảng Xếp Hạng Năng Lực" data-en="Skills Leaderboard">${isVi ? 'Bảng Xếp Hạng Năng Lực' : 'Skills Leaderboard'}</span>
                        </h3>
                        <button onclick="closeLeaderboardModal()" class="text-white/70 hover:text-white p-1 rounded-full bg-white/10 hover:bg-white/20 transition-all"><i data-lucide="x" class="w-5 h-5"></i></button>
                    </div>
                    <div class="p-4 bg-slate-50 border-b flex flex-wrap gap-2.5 items-center shrink-0">
                        <select id="lbSkillFilter" onchange="renderLeaderboard()" class="p-2 border rounded-md text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-acme-blue">
                            <option value="all">${isVi ? '-- Tất cả Kỹ năng --' : '-- All Skills --'}</option>
                            ${skillOptions.map(o => `<option value="${o.key}">${o.label}</option>`).join('')}
                        </select>
                        <select id="lbYearFilter" onchange="renderLeaderboard()" class="p-2 border rounded-md text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-acme-blue">
                            <option value="all">${isVi ? '-- Tất cả Năm --' : '-- All Years --'}</option>
                            ${years.map(y => `<option value="${y}">${y}</option>`).join('')}
                        </select>
                        <select id="lbQuarterFilter" onchange="renderLeaderboard()" class="p-2 border rounded-md text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-acme-blue">
                            <option value="all">${isVi ? '-- Tất cả Quý --' : '-- All Quarters --'}</option>
                            <option value="0">Q1</option><option value="1">Q2</option><option value="2">Q3</option><option value="3">Q4</option>
                        </select>
                        <select id="lbDeptFilter" onchange="renderLeaderboard()" class="p-2 border rounded-md text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-acme-blue">
                            <option value="all">${isVi ? '-- Tất cả Bộ phận --' : '-- All Departments --'}</option>
                            ${depts.map(d => `<option value="${d}">${d}</option>`).join('')}
                        </select>
                    </div>
                    <div class="flex-1 overflow-y-auto custom-scrollbar p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <h4 class="text-xs font-black uppercase text-amber-600 mb-2 flex items-center gap-1.5"><i data-lucide="star" class="w-4 h-4"></i> <span data-vi="Top 10 Điểm Cao Nhất" data-en="Top 10 Highest Scores">${isVi ? 'Top 10 Điểm Cao Nhất' : 'Top 10 Highest Scores'}</span></h4>
                            <div id="lbScoreList" class="space-y-1.5"></div>
                        </div>
                        <div>
                            <h4 class="text-xs font-black uppercase text-emerald-600 mb-2 flex items-center gap-1.5"><i data-lucide="award" class="w-4 h-4"></i> <span data-vi="Top 10 Nhiều Chứng Chỉ Nhất" data-en="Top 10 Most Certifications">${isVi ? 'Top 10 Nhiều Chứng Chỉ Nhất' : 'Top 10 Most Certifications'}</span></h4>
                            <div id="lbCertList" class="space-y-1.5"></div>
                        </div>
                    </div>
                </div>
            `;

            modal.classList.remove('hidden');
            renderLeaderboard();
            if (typeof trackAcmeAction === 'function') trackAcmeAction("VIEW_LEADERBOARD", "Mở Bảng Xếp Hạng Năng Lực");
        }

        function closeLeaderboardModal(event) {
            if (!event || event.target === event.currentTarget) {
                const modal = document.getElementById('leaderboardModal');
                if (modal) modal.classList.add('hidden');
            }
        }

        // Cấu hình phong cách riêng cho hạng 1/2/3 (vàng/bạc/đồng) — huy chương gradient, viền phát
        // sáng nhấp nháy nhẹ, avatar có quầng sáng; hạng 1 còn có hiệu ứng "quét sáng" chạy qua thẻ.
        const SW_LB_RANK_STYLE = [
            { card: 'border-amber-300 bg-gradient-to-br from-yellow-50 via-amber-50 to-yellow-100', glowClass: 'sw-lb-rank1', medalGrad: 'from-yellow-300 via-amber-400 to-amber-500', icon: 'crown', avatarRing: 'ring-4 ring-amber-400', numBg: 'text-amber-700', shine: true },
            { card: 'border-slate-300 bg-gradient-to-br from-slate-50 via-white to-slate-100', glowClass: 'sw-lb-rank2', medalGrad: 'from-slate-300 via-slate-400 to-slate-500', icon: 'medal', avatarRing: 'ring-2 ring-slate-300', numBg: 'text-slate-600', shine: false },
            { card: 'border-orange-300 bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100', glowClass: 'sw-lb-rank3', medalGrad: 'from-orange-300 via-orange-400 to-orange-500', icon: 'medal', avatarRing: 'ring-2 ring-orange-300', numBg: 'text-orange-700', shine: false }
        ];

        function lbRowHtml(rank, emp, valueHtml) {
            const avatarUrl = emp.avatar || `${__avt(encodeURIComponent(emp.name))}`;
            const delayMs = rank * 45;

            if (rank < 3) {
                const cfg = SW_LB_RANK_STYLE[rank];
                return `
                    <div class="sw-lb-row ${cfg.glowClass} ${cfg.shine ? 'sw-lb-shine-wrap' : ''} relative flex items-center gap-2.5 p-2.5 rounded-xl border-2 ${cfg.card} cursor-pointer transition-transform hover:-translate-y-0.5"
                        style="animation-delay:${delayMs}ms" onclick="closeLeaderboardModal(); openEmployeeDetailModal('${emp.empId}')">
                        <div class="sw-lb-medal relative shrink-0 w-9 h-9 rounded-full bg-gradient-to-br ${cfg.medalGrad} flex items-center justify-center shadow-md ring-2 ring-white" style="animation-delay:${delayMs}ms">
                            <i data-lucide="${cfg.icon}" class="w-4 h-4 text-white"></i>
                            <span class="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white ${cfg.numBg} text-[8px] font-black flex items-center justify-center shadow ring-1 ring-slate-200">${rank + 1}</span>
                        </div>
                        <img src="${avatarUrl}" class="w-9 h-9 rounded-full object-cover ${cfg.avatarRing} shrink-0">
                        <div class="min-w-0 flex-1">
                            <div class="text-xs font-black text-slate-800 truncate">${emp.name}</div>
                            <div class="text-[10px] text-slate-500 truncate">${emp.empId} · ${getEmployeeDeptDisplay(emp, true)}</div>
                        </div>
                        ${valueHtml}
                    </div>
                `;
            }

            return `
                <div class="sw-lb-row flex items-center gap-2.5 p-2 rounded-lg border border-slate-100 bg-white hover:bg-slate-50 cursor-pointer transition"
                    style="animation-delay:${delayMs}ms" onclick="closeLeaderboardModal(); openEmployeeDetailModal('${emp.empId}')">
                    <span class="w-7 text-center font-black text-[11px] text-slate-400 shrink-0">#${rank + 1}</span>
                    <img src="${avatarUrl}" class="w-8 h-8 rounded-full object-cover border shrink-0">
                    <div class="min-w-0 flex-1">
                        <div class="text-xs font-bold text-slate-800 truncate">${emp.name}</div>
                        <div class="text-[10px] text-slate-400 truncate">${emp.empId} · ${getEmployeeDeptDisplay(emp, true)}</div>
                    </div>
                    ${valueHtml}
                </div>
            `;
        }

        function renderLeaderboard() {
            const skillFilterEl = document.getElementById('lbSkillFilter');
            const yearFilterEl = document.getElementById('lbYearFilter');
            const quarterFilterEl = document.getElementById('lbQuarterFilter');
            const deptFilterEl = document.getElementById('lbDeptFilter');
            if (!skillFilterEl) return;

            const skillFilter = skillFilterEl.value;
            const yearFilter = yearFilterEl.value;
            const quarterFilter = quarterFilterEl.value;
            const deptFilter = deptFilterEl.value;
            const isVi = currentLang !== 'en';

            let pool = getActiveEmployees();
            if (deptFilter !== 'all') pool = pool.filter(e => (e.department || '') === deptFilter);

            // --- TOP 10 ĐIỂM CAO NHẤT ---
            let scoreRows = [];
            pool.forEach(emp => {
                const entries = lbGetEmployeeSkillEntries(emp).filter(e => lbDateInRange(e.skillObj.date, yearFilter, quarterFilter));
                const relevant = skillFilter === 'all' ? entries : entries.filter(e => e.key === skillFilter);
                const scores = relevant.map(e => lbScoreOf(e.skillObj)).filter(s => s !== null);
                if (scores.length === 0) return;
                const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
                scoreRows.push({ emp, score: avgScore });
            });
            scoreRows.sort((a, b) => b.score - a.score);
            const top10Score = scoreRows.slice(0, 10);

            const scoreListEl = document.getElementById('lbScoreList');
            scoreListEl.innerHTML = top10Score.length > 0
                ? top10Score.map((row, idx) => lbRowHtml(idx, row.emp, `<span class="text-sm font-black text-acme-blue shrink-0">${row.score.toFixed(1)}</span>`)).join('')
                : `<div class="text-center text-[10px] text-slate-400 italic py-6 bg-slate-50 rounded border border-slate-100">${isVi ? 'Không có dữ liệu phù hợp bộ lọc' : 'No data matches these filters'}</div>`;

            // --- TOP 10 NHIỀU CHỨNG CHỈ NHẤT ---
            let certRows = [];
            pool.forEach(emp => {
                const entries = lbGetEmployeeSkillEntries(emp).filter(e => lbDateInRange(e.skillObj.date, yearFilter, quarterFilter));
                const relevant = skillFilter === 'all' ? entries : entries.filter(e => e.key === skillFilter);
                const certCount = relevant.filter(e => {
                    const val = e.skillObj.val;
                    if (typeof val === 'object' && val !== null) return (Number(val.theory) + Number(val.practice)) / 2 >= 8;
                    return val === 'PASS';
                }).length;
                if (certCount === 0) return;
                certRows.push({ emp, count: certCount });
            });
            certRows.sort((a, b) => b.count - a.count);
            const top10Cert = certRows.slice(0, 10);

            const certListEl = document.getElementById('lbCertList');
            certListEl.innerHTML = top10Cert.length > 0
                ? top10Cert.map((row, idx) => lbRowHtml(idx, row.emp, `<span class="text-sm font-black text-emerald-600 shrink-0">${row.count} <span class="text-[9px] font-bold uppercase">${isVi ? 'CC' : 'certs'}</span></span>`)).join('')
                : `<div class="text-center text-[10px] text-slate-400 italic py-6 bg-slate-50 rounded border border-slate-100">${isVi ? 'Không có dữ liệu phù hợp bộ lọc' : 'No data matches these filters'}</div>`;

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // ==================== HẾT BẢNG XẾP HẠNG NĂNG LỰC ====================

        // 1. Biến ghi nhớ những người đã click
        let dismissedRetrainAlerts = [];

        // 2. Hàm xử lý click
        function handleRetrainAlertClick(empId) {
            if (!dismissedRetrainAlerts.includes(empId)) {
                dismissedRetrainAlerts.push(empId);
            }
            openEmployeeDetailModal(empId);
            closeRetrainAlertModal();
            updateRetrainAlerts(); // Cập nhật lại giao diện
        }

        // Cảnh báo "Đến kỳ khảo sát sau đào tạo" bấm vào sẽ đi thẳng vào luồng in phiếu (khác 3 loại
        // cảnh báo kia chỉ mở Hồ Sơ Năng Lực) — vì hành động cần làm ở đây LUÔN LÀ đi in phần Quản lý
        // cho đúng người này rồi đem xuống khảo sát, không phải xem hồ sơ.
        function handleImpactSurveyAlertClick(empId) {
            if (!dismissedRetrainAlerts.includes(empId)) {
                dismissedRetrainAlerts.push(empId);
            }
            closeRetrainAlertModal();
            if (typeof openPrintAnswerSheetModalForImpactSurvey === 'function') {
                openPrintAnswerSheetModalForImpactSurvey(empId);
            }
            updateRetrainAlerts();
        }

        // 3. Hàm tạo danh sách và đếm chuông (ĐÃ ĐƯỢC NÂNG CẤP CHUYÊN NGHIỆP)
        function updateRetrainAlerts() {
            const alertList = document.getElementById('retrainAlertList');
            const badge = document.getElementById('retrainBadge');
            if (!alertList || !badge) return;

            let alertCount = 0;
            let expiredContent = '';
            let warningContent = '';
            let belowMasterContent = '';
            let impactSurveyContent = '';
            let hasExpired = false;
            let hasWarning = false;
            let hasBelowMaster = false;
            let hasImpactSurvey = false;

            // Dưới 8 điểm (Thợ Phụ 5-7.9 hoặc Chưa Đạt <5) đã để quá lâu (>=30 ngày) chưa được đào tạo
            // lại/thi lại để nâng lên Thợ Chính — chỉ cảnh báo sau ngưỡng này để tránh ngập danh sách với
            // những người vừa mới đánh giá gần đây và đang trong quá trình học bình thường.
            const BELOW_MASTER_ALERT_DAYS = 30;
            const _daysSince = (dateStr) => {
                const d = new Date(dateStr);
                if (isNaN(d)) return null;
                return Math.floor((new Date() - d) / (1000 * 60 * 60 * 24));
            };
            // dd/mm/yyyy (định dạng lưu trong emp.history) — dùng parser riêng vì new Date(dateStr) ở
            // trên không parse tin cậy được định dạng này (khác định dạng ngày của emp.lamDate/emp.gelDate...).
            const _daysSinceCourseDate = (dmyStr) => {
                if (typeof _swSurveyParseDMY !== 'function') return null;
                const d = _swSurveyParseDMY(dmyStr);
                if (!d || isNaN(d)) return null;
                return Math.floor((new Date() - d) / (1000 * 60 * 60 * 24));
            };

            employeeList.forEach(emp => {
                if (!emp || emp.resigned) return; // nhân viên đã nghỉ việc không cần cảnh báo đào tạo lại
                let expiredSkills = [];
                let warningSkills = [];
                let belowMasterSkills = [];

                const skillsToCheck = [
                    { k: 'lamination', d: 'lamDate', name: 'Lamination' }, { k: 'gelcoat', d: 'gelDate', name: 'Gelcoat' },
                    { k: 'bonding', d: 'bonDate', name: 'Bonding' }, { k: 'assembly', d: 'assDate', name: 'Assembly' },
                    { k: 'fitout', d: 'fitDate', name: 'FitOut' }, { k: 'timber', d: 'timDate', name: 'Timber' },
                    { k: 'plumbing', d: 'pluDate', name: 'Plumbing' }, { k: 'fabric', d: 'fabDate', name: 'Fabric' },
                    { k: 'maintenance', d: 'maiDate', name: 'Maintenance' }
                ];

                // Kiểm tra kỹ năng tiêu chuẩn
                skillsToCheck.forEach(sk => {
                    let val = emp[sk.k];
                    let dateStr = emp[sk.d];
                    let avg = null;
                    let isPass = false;

                    if (typeof val === 'object' && val !== null) {
                        avg = (val.theory + val.practice) / 2;
                        isPass = avg >= 8;
                    } else if (val === 'PASS' || val === 'FAIL') {
                        avg = val === 'PASS' ? 9 : 4;
                        isPass = val === 'PASS';
                    }

                    if (isPass && dateStr && dateStr !== 'N/A') {
                        const info = getSkillExpiryInfo(dateStr);
                        if (info) {
                            if (info.state === 'expired') expiredSkills.push({ name: sk.name, info: info });
                            else if (info.state === 'warning') warningSkills.push({ name: sk.name, info: info });
                        }
                    } else if (avg !== null && !isPass && dateStr && dateStr !== 'N/A') {
                        const days = _daysSince(dateStr);
                        if (days !== null && days >= BELOW_MASTER_ALERT_DAYS) {
                            belowMasterSkills.push({ name: sk.name, avg: avg, days: days });
                        }
                    }
                });

                // Kiểm tra kỹ năng tùy biến
                if (emp.customSkills && Array.isArray(emp.customSkills)) {
                    emp.customSkills.forEach(cs => {
                        let avg = null;
                        let isPass = false;
                        if (typeof cs.val === 'object' && cs.val !== null) {
                            avg = (cs.val.theory + cs.val.practice) / 2;
                            isPass = avg >= 8;
                        } else if (cs.val === 'PASS' || cs.val === 'FAIL') {
                            avg = cs.val === 'PASS' ? 9 : 4;
                            isPass = cs.val === 'PASS';
                        }

                        if (isPass && cs.date && cs.date !== 'N/A') {
                            const info = getSkillExpiryInfo(cs.date);
                            if (info) {
                                if (info.state === 'expired') expiredSkills.push({ name: cs.label, info: info });
                                else if (info.state === 'warning') warningSkills.push({ name: cs.label, info: info });
                            }
                        } else if (avg !== null && !isPass && cs.date && cs.date !== 'N/A') {
                            const days = _daysSince(cs.date);
                            if (days !== null && days >= BELOW_MASTER_ALERT_DAYS) {
                                belowMasterSkills.push({ name: cs.label, avg: avg, days: days });
                            }
                        }
                    });
                }

                // Đến kỳ khảo sát tác động sau đào tạo (Quản lý/Nhóm trưởng): tính từ khóa GẦN NHẤT của
                // họ (dùng lại _swSurveyGetEmpCourses ở print-answer-sheets.js — đã dedupe + sort mới
                // nhất lên trước). Không có cờ "đã khảo sát xong" riêng — mốc này tự lùi lại khi họ có
                // thêm khóa đào tạo/đánh giá MỚI, nên không cần cơ chế dismiss lâu dài, chỉ dismiss tạm
                // trong phiên hiện tại giống 3 loại cảnh báo trên.
                let dueForImpactSurvey = false;
                let impactSurveyDays = null;
                if (typeof _swSurveyGetEmpCourses === 'function') {
                    const courses = _swSurveyGetEmpCourses(emp, null);
                    if (courses.length > 0) {
                        const days = _daysSinceCourseDate(courses[0].date);
                        if (days !== null && typeof SW_IMPACT_SURVEY_ALERT_DAYS !== 'undefined' && days >= SW_IMPACT_SURVEY_ALERT_DAYS) {
                            dueForImpactSurvey = true;
                            impactSurveyDays = days;
                        }
                    }
                }

                // Hàm nội bộ để render Card nhân sự — nhận sẵn skillsHtml đã render theo từng loại cảnh
                // báo (hết hạn/sắp hết hạn dùng info của getSkillExpiryInfo, dưới 8 điểm dùng điểm+số
                // ngày riêng), tránh gộp 2 cấu trúc dữ liệu khác nhau vào 1 hàm map chung.
                const buildCardHtml = (skillsHtml, borderColorClass, onclickFn) => {
                    let styleClass = dismissedRetrainAlerts.includes(emp.empId)
                        ? 'opacity-60 bg-slate-50'
                        : `bg-white hover:${borderColorClass}`;

                    return `
                        <div class="${styleClass} p-3 rounded-xl border border-slate-200 shadow-sm flex items-start gap-3 cursor-pointer transition-all mb-2" onclick="${onclickFn || 'handleRetrainAlertClick'}('${emp.empId}')">
                            <img src="${emp.avatar || 'img/training-room/training-room.jpg'}" class="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200">
                            <div>
                                <p class="text-xs font-bold text-slate-800">${emp.name} <span class="text-slate-400 font-normal ml-1">(${getEmployeeDeptDisplay(emp, true)})</span></p>
                                <div class="mt-1.5">${skillsHtml}</div>
                            </div>
                        </div>
                    `;
                };
                const buildCard = (skills, borderColorClass) => {
                    const skillsHtml = skills.map(s => `<span class="${s.info.color} ${s.info.bg} px-1.5 py-0.5 rounded text-[9px] font-bold inline-block mr-1 mb-1 shadow-sm">${s.name} (${currentLang === 'vi' ? s.info.textVi : s.info.textEn})</span>`).join('');
                    return buildCardHtml(skillsHtml, borderColorClass);
                };
                const buildBelowMasterCard = (skills, borderColorClass) => {
                    const skillsHtml = skills.map(s => {
                        const daysTxt = currentLang === 'vi' ? `${s.days} ngày chưa cải thiện` : `${s.days} days no retest`;
                        return `<span class="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded text-[9px] font-bold inline-block mr-1 mb-1 shadow-sm">${s.name} (${s.avg}đ - ${daysTxt})</span>`;
                    }).join('');
                    return buildCardHtml(skillsHtml, borderColorClass);
                };
                const buildImpactSurveyCard = (days, borderColorClass) => {
                    const daysTxt = currentLang === 'vi' ? `${days} ngày kể từ khóa gần nhất` : `${days} days since last course`;
                    const skillsHtml = `<span class="text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded text-[9px] font-bold inline-block mr-1 mb-1 shadow-sm">${daysTxt}</span>`;
                    return buildCardHtml(skillsHtml, borderColorClass, 'handleImpactSurveyAlertClick');
                };

                // Nếu có bất kỳ cảnh báo nào thì cộng chuông
                if (expiredSkills.length > 0 || warningSkills.length > 0 || belowMasterSkills.length > 0 || dueForImpactSurvey) {
                    if (!dismissedRetrainAlerts.includes(emp.empId)) {
                        alertCount++;
                    }
                }

                // Tách nhóm Đã Quá Hạn
                if (expiredSkills.length > 0) {
                    hasExpired = true;
                    expiredContent += buildCard(expiredSkills, 'border-rose-400');
                }

                // Tách nhóm Sắp Hết Hạn
                if (warningSkills.length > 0) {
                    hasWarning = true;
                    warningContent += buildCard(warningSkills, 'border-amber-400');
                }

                // Tách nhóm Chưa Đạt Thợ Chính (điểm dưới 8, để quá lâu chưa đào tạo lại)
                if (belowMasterSkills.length > 0) {
                    hasBelowMaster = true;
                    belowMasterContent += buildBelowMasterCard(belowMasterSkills, 'border-indigo-400');
                }

                // Tách nhóm Đến kỳ khảo sát tác động sau đào tạo
                if (dueForImpactSurvey) {
                    hasImpactSurvey = true;
                    impactSurveyContent += buildImpactSurveyCard(impactSurveyDays, 'border-purple-400');
                }
            });

            // 1. Cập nhật số chuông đỏ ở Header
            if (alertCount > 0) {
                badge.classList.remove('hidden');
                badge.innerText = alertCount;
            } else {
                badge.classList.add('hidden');
            }

            // 2. Ráp HTML lại (Có hiệu ứng Sticky Title để cuộn mượt mà)
            let finalHtml = '';

            if (!hasExpired && !hasWarning && !hasBelowMaster && !hasImpactSurvey) {
                finalHtml = `<div class="text-center text-slate-400 text-xs py-8"><i data-lucide="shield-check" class="w-10 h-10 mx-auto mb-3 text-emerald-400"></i><br/><span class="font-bold">${currentLang === 'vi' ? 'Tuyệt vời!' : 'Excellent!'}</span><br/>${currentLang === 'vi' ? 'Không có chứng chỉ nào quá hạn/sắp hết hạn, không ai chưa đạt Thợ Chính quá lâu.' : 'No certifications are expired or expiring soon, and no one is stuck below Master level for too long.'}</div>`;
            } else {
                if (hasExpired) {
                    finalHtml += `
                        <div class="mb-4">
                            <h4 class="text-[10px] font-black text-rose-600 uppercase tracking-wider mb-2 flex items-center gap-1.5 sticky top-0 bg-slate-50 py-1.5 z-10 border-b border-rose-100/50 backdrop-blur-sm">
                                <i data-lucide="alert-octagon" class="w-4 h-4"></i>
                                ${currentLang === 'vi' ? 'Đã quá hạn (Cần đào tạo ngay)' : 'Expired (Train immediately)'}
                            </h4>
                            ${expiredContent}
                        </div>
                    `;
                }
                if (hasWarning) {
                    finalHtml += `
                        <div class="mb-4">
                            <h4 class="text-[10px] font-black text-amber-600 uppercase tracking-wider mb-2 flex items-center gap-1.5 sticky top-0 bg-slate-50 py-1.5 z-10 border-b border-amber-100/50 backdrop-blur-sm">
                                <i data-lucide="clock" class="w-4 h-4"></i>
                                ${currentLang === 'vi' ? 'Sắp hết hạn (Trong 30 ngày)' : 'Expiring soon (< 30 days)'}
                            </h4>
                            ${warningContent}
                        </div>
                    `;
                }
                if (hasBelowMaster) {
                    finalHtml += `
                        <div class="mb-4">
                            <h4 class="text-[10px] font-black text-indigo-600 uppercase tracking-wider mb-2 flex items-center gap-1.5 sticky top-0 bg-slate-50 py-1.5 z-10 border-b border-indigo-100/50 backdrop-blur-sm">
                                <i data-lucide="graduation-cap" class="w-4 h-4"></i>
                                ${currentLang === 'vi' ? `Chưa đạt Thợ Chính (>= ${BELOW_MASTER_ALERT_DAYS} ngày chưa cải thiện)` : `Below Master level (>= ${BELOW_MASTER_ALERT_DAYS} days no retest)`}
                            </h4>
                            ${belowMasterContent}
                        </div>
                    `;
                }
                if (hasImpactSurvey) {
                    finalHtml += `
                        <div>
                            <h4 class="text-[10px] font-black text-purple-600 uppercase tracking-wider mb-2 flex items-center gap-1.5 sticky top-0 bg-slate-50 py-1.5 z-10 border-b border-purple-100/50 backdrop-blur-sm">
                                <i data-lucide="clipboard-check" class="w-4 h-4"></i>
                                ${currentLang === 'vi' ? `Đến kỳ khảo sát sau đào tạo (>= ${SW_IMPACT_SURVEY_ALERT_DAYS} ngày)` : `Due for post-training impact survey (>= ${SW_IMPACT_SURVEY_ALERT_DAYS} days)`}
                            </h4>
                            ${impactSurveyContent}
                        </div>
                    `;
                }
            }

            alertList.innerHTML = finalHtml;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // Thay thế toàn bộ hàm analyzeHeatmapAI cũ bằng đoạn code này
        function analyzeHeatmapAI() {
            const filterLine = document.getElementById('heatmapLineFilter').value;
            const aiBox = document.getElementById('heatmapAiSummary');
            const isEn = currentLang === 'en';

            // 1. Lọc dữ liệu theo chuyền
            let filtered = getActiveEmployees();
            if (filterLine !== 'all') {
                filtered = filtered.filter(e => e.line === filterLine);
            }

            if (filtered.length === 0) {
                aiBox.innerHTML = `<p class="text-slate-500 text-sm italic">${isEn ? 'No data to analyze.' : 'Không có dữ liệu để phân tích.'}</p>`;
                aiBox.classList.remove('hidden');
                return;
            }

            // 2. Thu thập danh sách kỹ năng
            const skills = ['lamination', 'gelcoat', 'bonding', 'assembly', 'fitout', 'timber', 'plumbing', 'fabric', 'maintenance'];
            const labels = ['Lamination', 'Gelcoat', 'Bonding', 'Assembly', 'FitOut', 'Timber', 'Plumbing', 'Fabric', 'Maintain'];

            filtered.forEach(emp => {
                if (emp.customSkills) {
                    emp.customSkills.forEach(cs => {
                        // Gộp theo khoá định danh (mã quy trình WI nếu có liên kết) thay vì tên nhập tay,
                        // tránh 1 kỹ năng bị tách thành 2 cột khi nhập bằng 2 ngôn ngữ khác nhau.
                        const key = getCustomSkillCanonicalKey(cs);
                        if (!skills.includes(key)) {
                            skills.push(key);
                            labels.push(getSkillDisplayLabel(cs));
                        }
                    });
                }
            });

            // 3. Phân tích chuyên sâu (Đếm Master, Assistant, Fail cho TỪNG môn)
            // Chỉ tính các kỹ năng THỰC SỰ được đánh giá (có điểm/PASS/FAIL). Bỏ qua N/A thay vì
            // gộp chung vào "Chưa đạt" — tránh việc các kỹ năng mặc định không áp dụng cho bộ phận
            // (VD: "Lamination" gốc khi nhân sự chỉ được đào tạo qua các kỹ năng tùy biến liên quan
            // như "Basic Guide on Fibers", "Secondary Bonding") bị AI hiểu nhầm là "trắng tay 0%".
            let stats = {};
            skills.forEach(sk => stats[sk] = { master: 0, assist: 0, fail: 0, total: 0 });

            let polyvalentStaffCount = 0; // Đếm số thợ đa năng (>=3 kỹ năng Master)

            filtered.forEach(emp => {
                let empMasterCount = 0;
                skills.forEach(sk => {
                    let val = emp[sk];
                    if (val === undefined && emp.customSkills) {
                        let found = emp.customSkills.find(cs => getCustomSkillCanonicalKey(cs) === sk);
                        if (found) val = found.val;
                    }

                    if (typeof val === 'object' && val !== null) {
                        const theory = Number(val.theory) || 0;
                        const practice = Number(val.practice) || 0;
                        if (theory <= 0 && practice <= 0) return; // Chưa có điểm -> bỏ qua
                        stats[sk].total++;
                        let avg = (theory + practice) / 2;
                        if (avg >= 8) { stats[sk].master++; empMasterCount++; }
                        else if (avg >= 5) { stats[sk].assist++; }
                        else { stats[sk].fail++; }
                    } else if (val === 'PASS') {
                        stats[sk].total++; stats[sk].master++; empMasterCount++;
                    } else if (val === 'FAIL') {
                        stats[sk].total++; stats[sk].fail++;
                    }
                    // val undefined / 'N/A' -> kỹ năng không áp dụng hoặc chưa đánh giá, bỏ qua hoàn toàn
                });
                if (empMasterCount >= 3) polyvalentStaffCount++;
            });

            // 4. Tìm kiếm Insight (Thắt cổ chai & Cơ hội) — chỉ xét các kỹ năng có dữ liệu thực tế
            let lowestSkill = { name: '', passRate: 100 };
            let highestAssistSkill = { name: '', count: -1 };

            let masterData = []; let assistData = []; let failData = []; let chartLabels = [];

            skills.forEach((sk, i) => {
                let s = stats[sk];
                if (s.total === 0) return; // Bỏ qua kỹ năng chưa từng được đánh giá cho nhóm này

                let pRate = (s.master / s.total) * 100;

                if (pRate < lowestSkill.passRate) {
                    lowestSkill = { name: labels[i], passRate: pRate };
                }
                if (s.assist > highestAssistSkill.count) {
                    highestAssistSkill = { name: labels[i], count: s.assist };
                }

                // Push data cho biểu đồ
                chartLabels.push(labels[i]);
                masterData.push(s.master);
                assistData.push(s.assist);
                failData.push(s.fail);
            });

            if (!lowestSkill.name && chartLabels.length === 0) {
                // Không có bất kỳ kỹ năng nào được đánh giá cho nhóm này
                lowestSkill = { name: isEn ? 'N/A' : 'Không có dữ liệu', passRate: 100 };
            }

            const targetName = filterLine === 'all' ? (isEn ? 'Entire Factory' : 'Toàn bộ xưởng') : filterLine;
            const polyPercent = Math.round((polyvalentStaffCount / filtered.length) * 100) || 0;

            // ==============================================================
            // BỘ XỬ LÝ NGÔN NGỮ TỰ NHIÊN (NLP) CHO AI - CHỐNG RẬP KHUÔN
            // ==============================================================

            // 1. Kịch bản cho "Nguy cơ thắt cổ chai" (Bottleneck)
            let bottleneckHtmlEn, bottleneckHtmlVi;
            if (chartLabels.length === 0) {
                bottleneckHtmlEn = `No skill in this group has any assessment data yet. <span class="text-rose-300">Cannot determine a bottleneck — please assess/train staff first.</span>`;
                bottleneckHtmlVi = `Chưa có kỹ năng nào trong nhóm này được đánh giá/đào tạo. <span class="text-rose-300">Chưa đủ dữ liệu để xác định điểm nghẽn — cần đào tạo và chấm điểm cho nhân sự trước.</span>`;
            } else if (lowestSkill.passRate === 100) {
                bottleneckHtmlEn = `All skills are at <b>100%</b> master readiness. <span class="text-rose-300">Excellent performance! The production line is operating at optimal capacity.</span>`;
                bottleneckHtmlVi = `Toàn bộ các khâu đều đạt <b>100%</b> tỷ lệ Thợ Chính. <span class="text-rose-300">Tuyệt vời! Chuyền đang hoạt động ở trạng thái hoàn hảo nhất, không có điểm nghẽn.</span>`;
            } else if (lowestSkill.passRate === 0) {
                bottleneckHtmlEn = `The skill <b>${lowestSkill.name}</b> has <b>0%</b> master readiness. <span class="text-rose-300">CRITICAL: Production is paralyzed here. Immediate intervention required!</span>`;
                bottleneckHtmlVi = `Khâu <b>${lowestSkill.name}</b> đang trắng tay với <b>0%</b> Thợ Chính. <span class="text-rose-300">BÁO ĐỘNG ĐỎ: Chuyền có nguy cơ tê liệt tại khâu này. Cần xin chi viện khẩn cấp ngay lập tức!</span>`;
            } else if (lowestSkill.passRate >= 85) {
                bottleneckHtmlEn = `The skill <b>${lowestSkill.name}</b> is in good shape with <b>${Math.round(lowestSkill.passRate)}%</b> master readiness — only a small gap remains. <span class="text-rose-300">Recommendation: Not a real bottleneck, no urgent action needed — just keep it on the radar for the next training cycle.</span>`;
                bottleneckHtmlVi = `Kỹ năng <b>${lowestSkill.name}</b> đang ở mức tốt với tỷ lệ Thợ Chính đạt <b>${Math.round(lowestSkill.passRate)}%</b>, khoảng trống còn lại rất nhỏ. <span class="text-rose-300">Khuyến nghị: Chưa phải điểm nghẽn đáng lo, chỉ cần theo dõi và bổ sung đào tạo trong chu kỳ tới.</span>`;
            } else if (lowestSkill.passRate >= 60) {
                bottleneckHtmlEn = `The skill <b>${lowestSkill.name}</b> is at a moderate level with <b>${Math.round(lowestSkill.passRate)}%</b> master readiness. <span class="text-rose-300">Recommendation: Keep an eye on this line and schedule extra training to close the remaining gap.</span>`;
                bottleneckHtmlVi = `Kỹ năng <b>${lowestSkill.name}</b> đang ở mức trung bình với tỷ lệ Thợ Chính đạt <b>${Math.round(lowestSkill.passRate)}%</b>. <span class="text-rose-300">Khuyến nghị: Cần theo dõi sát và lên kế hoạch đào tạo bổ sung để thu hẹp khoảng cách còn lại.</span>`;
            } else if (lowestSkill.passRate >= 40) {
                bottleneckHtmlEn = `The skill <b>${lowestSkill.name}</b> needs attention, with only <b>${Math.round(lowestSkill.passRate)}%</b> master readiness. <span class="text-rose-300">Recommendation: Prioritize training resources here before it turns into a real bottleneck.</span>`;
                bottleneckHtmlVi = `Kỹ năng <b>${lowestSkill.name}</b> cần được chú ý, tỷ lệ Thợ Chính mới đạt <b>${Math.round(lowestSkill.passRate)}%</b>. <span class="text-rose-300">Khuyến nghị: Ưu tiên nguồn lực đào tạo tại khâu này trước khi trở thành điểm nghẽn thực sự.</span>`;
            } else {
                bottleneckHtmlEn = `The skill <b>${lowestSkill.name}</b> has a severe deficiency with only <b>${Math.round(lowestSkill.passRate)}%</b> master readiness. <span class="text-rose-300">Recommendation: Immediate cross-training required to prevent production delays.</span>`;
                bottleneckHtmlVi = `Kỹ năng <b>${lowestSkill.name}</b> đang báo động đỏ với tỷ lệ Thợ Chính chỉ đạt <b>${Math.round(lowestSkill.passRate)}%</b>. <span class="text-rose-300">Khuyến nghị: Rất dễ gây nghẽn chuyền tại khâu này, cần điều động người từ chuyền khác hỗ trợ khẩn cấp.</span>`;
            }

            // 2. Kịch bản cho "Cơ hội nâng cấp" (Upskilling)
            let upskillHtmlEn, upskillHtmlVi;
            if (highestAssistSkill.count === 0) {
                upskillHtmlEn = `Currently, there are <b>0</b> staff at Assistant level across all skills. <span class="text-amber-200">Focus on foundational training for Trainees to build the next generation of workers.</span>`;
                upskillHtmlVi = `Hiện tại <b>không có</b> nhân sự nào ở mức Thợ Phụ. <span class="text-amber-200">Quản lý cần tập trung đào tạo nền tảng cho nhóm lao động phổ thông mới vào nghề.</span>`;
            } else {
                upskillHtmlEn = `<b>${highestAssistSkill.name}</b> has <b>${highestAssistSkill.count}</b> staff at Assistant level. <span class="text-amber-200">Action: Implement "Shadowing/OJT" (1 Master mentors 1 Assistant) to quickly convert them to Masters.</span>`;
                upskillHtmlVi = `Đang có <b>${highestAssistSkill.count}</b> nhân sự ở mức Thợ Phụ môn <b>${highestAssistSkill.name}</b>. <span class="text-amber-200">Hành động: Áp dụng OJT "1 kèm 1" để biến nhóm này thành Thợ Chính trong thời gian ngắn nhất thay vì tuyển mới.</span>`;
            }

            // 3. Kịch bản cho "Chỉ số Đa nhiệm" (Polyvalence) - CHỮA LỖI 0 NGƯỜI
            let polyHtmlEn, polyHtmlVi;
            if (polyvalentStaffCount === 0) {
                polyHtmlEn = `Currently, <b>0 staff</b> meet the polyvalence standard (3+ Master skills). <span class="text-emerald-200">Warning: The team lacks flexibility. It's highly risky if key personnel take leave. Cross-training is urgently needed!</span>`;
                polyHtmlVi = `Hiện tại <b>chưa có</b> nhân sự nào đạt chuẩn đa năng (>=3 môn). <span class="text-emerald-200">Cảnh báo: Đội ngũ đang thiếu tính linh hoạt trầm trọng. Sẽ rất rủi ro nếu có nhân sự chủ chốt nghỉ phép. Cần lên kế hoạch đào tạo chéo ngay!</span>`;
            } else {
                polyHtmlEn = `<b>${polyPercent}%</b> of this group (${polyvalentStaffCount} staff) are multi-skilled (3+ Master skills). <span class="text-emerald-200">They provide high operational flexibility and should be utilized as floaters.</span>`;
                polyHtmlVi = `Có <b>${polyPercent}%</b> đội ngũ (${polyvalentStaffCount} người) là thợ đa năng (Đạt chuẩn >=3 môn). <span class="text-emerald-200">Đây là lực lượng cơ động cực tốt, quản lý nên dùng nhóm này làm "Joker" trám vào các khâu bị vắng người.</span>`;
            }

            // ==============================================================
            // RÁP NỘI DUNG ĐÃ XỬ LÝ VÀO GIAO DIỆN
            // ==============================================================
            aiBox.innerHTML = isEn ? `
        <div class="bg-gradient-to-br from-slate-900 to-indigo-950 p-5 rounded-xl shadow-lg border border-indigo-500/30 text-slate-200">
            <h3 class="text-sm font-black text-cyan-400 flex items-center gap-2 mb-4 uppercase tracking-widest border-b border-white/10 pb-2"><i data-lucide="cpu" class="w-4 h-4"></i> AI Strategic Matrix Analysis: ${targetName}</h3>
            
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <!-- Cột Text Phân tích -->
                <div class="space-y-4">
                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-rose-500">
                        <p class="text-[11px] font-bold text-rose-400 uppercase flex items-center gap-1.5"><i data-lucide="siren" class="w-3.5 h-3.5"></i> Critical Bottleneck Risk</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${bottleneckHtmlEn}</p>
                    </div>
                    
                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-amber-400">
                        <p class="text-[11px] font-bold text-amber-400 uppercase flex items-center gap-1.5"><i data-lucide="trending-up" class="w-3.5 h-3.5"></i> Upskilling Opportunity</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${upskillHtmlEn}</p>
                    </div>

                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-emerald-400">
                        <p class="text-[11px] font-bold text-emerald-400 uppercase flex items-center gap-1.5"><i data-lucide="users" class="w-3.5 h-3.5"></i> Workforce Polyvalence</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${polyHtmlEn}</p>
                    </div>
                </div>

                <!-- Cột Biểu đồ -->
                <div class="bg-white p-3 rounded-lg shadow-inner relative">
                    <h4 class="text-[10px] font-bold text-slate-500 text-center uppercase mb-2">Skill Distribution Readiness</h4>
                    <div class="h-[200px] w-full"><canvas id="heatmapAiDetailedChart"></canvas></div>
                </div>
            </div>
        </div>
    ` : `
        <div class="bg-gradient-to-br from-slate-900 to-indigo-950 p-5 rounded-xl shadow-lg border border-indigo-500/30 text-slate-200">
            <h3 class="text-sm font-black text-cyan-400 flex items-center gap-2 mb-4 uppercase tracking-widest border-b border-white/10 pb-2"><i data-lucide="cpu" class="w-4 h-4"></i> Chuyên gia AI Phân tích: ${targetName}</h3>
            
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <!-- Cột Text Phân tích -->
                <div class="space-y-4">
                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-rose-500">
                        <p class="text-[11px] font-bold text-rose-400 uppercase flex items-center gap-1.5"><i data-lucide="siren" class="w-3.5 h-3.5"></i> Nguy cơ thắt cổ chai (Bottleneck)</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${bottleneckHtmlVi}</p>
                    </div>
                    
                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-amber-400">
                        <p class="text-[11px] font-bold text-amber-400 uppercase flex items-center gap-1.5"><i data-lucide="trending-up" class="w-3.5 h-3.5"></i> Cơ hội chuyển hóa tay nghề</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${upskillHtmlVi}</p>
                    </div>

                    <div class="bg-white/5 p-3 rounded-lg border border-white/10 border-l-4 border-l-emerald-400">
                        <p class="text-[11px] font-bold text-emerald-400 uppercase flex items-center gap-1.5"><i data-lucide="users" class="w-3.5 h-3.5"></i> Chỉ số Đa nhiệm (Polyvalence)</p>
                        <p class="text-xs mt-1 leading-relaxed text-justify">${polyHtmlVi}</p>
                    </div>
                </div>

                <!-- Cột Biểu đồ -->
                <div class="bg-white p-3 rounded-lg shadow-inner relative">
                    <h4 class="text-[10px] font-bold text-slate-500 text-center uppercase mb-1">Cơ cấu Tay nghề Theo Môn (Readiness)</h4>
                    <div class="h-[220px] w-full"><canvas id="heatmapAiDetailedChart"></canvas></div>
                </div>
            </div>
        </div>
    `;

            aiBox.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();

            // 6. Vẽ biểu đồ Stacked Bar Chart.js
            setTimeout(() => {
                const ctx = document.getElementById('heatmapAiDetailedChart').getContext('2d');
                if (heatmapAiChartInst) heatmapAiChartInst.destroy();

                heatmapAiChartInst = new Chart(ctx, {
                    type: 'bar',
                    data: {
                        labels: chartLabels,
                        datasets: [
                            { label: isEn ? 'Master' : 'Thợ Chính', data: masterData, backgroundColor: '#10b981', stack: 'Stack 0' },
                            { label: isEn ? 'Assistant' : 'Thợ Phụ', data: assistData, backgroundColor: '#f59e0b', stack: 'Stack 0' },
                            { label: isEn ? 'Fail/NA' : 'Chưa đạt', data: failData, backgroundColor: '#e2e8f0', stack: 'Stack 0' } // Màu xám nhạt cho Fail để đỡ rối mắt
                        ]
                    },
                    options: {
                        indexAxis: 'y', // Đổi thành biểu đồ ngang nhìn cho rành mạch
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: 'bottom', labels: { font: { size: 9, family: 'Inter' }, boxWidth: 10 } },
                            tooltip: { mode: 'index', intersect: false }
                        },
                        scales: {
                            x: { stacked: true, ticks: { display: false }, grid: { display: false } },
                            y: { stacked: true, ticks: { font: { size: 9, family: 'Inter', weight: 'bold' } }, grid: { display: false } }
                        }
                    }
                });
            }, 100); // Delay 100ms để DOM render xong Canvas
        }

        function openRetrainAlertModal() {
            updateRetrainAlerts();
            document.getElementById('retrainAlertModal').classList.remove('hidden');
        }
        function closeRetrainAlertModal() {
            document.getElementById('retrainAlertModal').classList.add('hidden');
        }

