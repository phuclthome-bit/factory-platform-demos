/**
 * js/ai-dashboard-reports.js
 * AI Analysis modal (individual & group reports, radar chart), Training Dashboard (KPI cards, charts, AI insights), feedback form.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // =========================================================================
        // === TÍNH NĂNG PHÂN TÍCH AI VÀ XUẤT BÁO CÁO (SIMULATED AI DASHBOARD) ===
        // =========================================================================

        function openAiAnalysisModal(empId = null) {
            const aim = document.getElementById('aiAnalysisModal');
            if (aim) {
                aim.style.zIndex = '1000000';
                aim.classList.remove('hidden');
            }

            // Xóa rác bản in cũ
            document.getElementById('reportEmpty').classList.remove('hidden');
            document.getElementById('reportContent').classList.add('hidden');
            document.getElementById('reportTeamContent').classList.add('hidden');

            // Setup Dropdown
            if (empId) {
                document.getElementById('analysisScope').value = 'individual';
                updateAnalysisDropdown();
                document.getElementById('analysisTarget').value = empId;
                // Nếu đi từ modal cá nhân, tự động gen báo cáo luôn
                generateAiReport();
            } else {
                updateAnalysisDropdown();
            }

            // Ngày xuất báo cáo (CẬP NHẬT: Tự động điền cho cả Cá nhân và Nhóm/Chuyền)
            const today = new Date();
            const dateStr = `${("0" + today.getDate()).slice(-2)}/${("0" + (today.getMonth() + 1)).slice(-2)}/${today.getFullYear()}`;

            // Điền cho form cá nhân
            document.getElementById('rptDate').innerText = dateStr;
            // Điền cho các form có class tự động (Nhóm, Dashboard...)
            document.querySelectorAll('.print-date-auto').forEach(el => el.innerText = dateStr);

            lucide.createIcons();
        }

        function closeAiAnalysisModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('aiAnalysisModal').classList.add('hidden');
            }
        }

        // CHUẨN HOÁ TIẾNG VIỆT (BỎ DẤU, THƯỜNG HOÁ) ĐỂ TÌM KIẾM KHÔNG PHÂN BIỆT DẤU
        function _normVN(s) {
            return (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
        }

        // ĐỔI CẤP ĐỘ PHÂN TÍCH: ĐÓNG PANEL TÌM KIẾM RỒI ĐỔ LẠI DROPDOWN
        function onAnalysisScopeChange() {
            closeEmpSearchPanel();
            updateAnalysisDropdown();
            generateAiReport();
        }

        function closeEmpSearchPanel() {
            const panel = document.getElementById('empSearchPanel');
            if (panel) panel.classList.add('hidden');
        }

        // BẤM NÚT KÍNH LÚP: MỞ PANEL TÌM KIẾM (GÕ ĐẾN ĐÂU DANH SÁCH LỌC ĐẾN ĐÓ, BẤM CHỌN ĐỂ ÁP VÀO DROPDOWN)
        function toggleEmpSearch(event) {
            if (event) event.stopPropagation();
            const panel = document.getElementById('empSearchPanel');
            if (panel.classList.contains('hidden')) {
                panel.classList.remove('hidden');
                const inp = document.getElementById('aiEmpSearchInput');
                inp.value = '';
                renderEmpSearchList();
                inp.focus();
            } else {
                closeEmpSearchPanel();
            }
        }

        // DANH SÁCH ỨNG VIÊN THEO SCOPE HIỆN TẠI (CÁ NHÂN: TÊN + MÃ NV)
        function _empSearchItems() {
            return getActiveEmployees().map(e => ({ value: e.empId, label: `${e.name} (${e.empId})` }));
        }

        function renderEmpSearchList() {
            const box = document.getElementById('empSearchResults');
            const kw = _normVN(document.getElementById('aiEmpSearchInput').value.trim());
            const items = _empSearchItems().filter(it => !kw || _normVN(it.label).includes(kw));

            if (!items.length) {
                box.innerHTML = `<p class="text-[11px] text-slate-400 italic text-center py-3">${currentLang === 'en' ? 'No match found' : 'Không tìm thấy kết quả'}</p>`;
                return;
            }
            const current = document.getElementById('analysisTarget').value;
            box.innerHTML = items.slice(0, 100).map(it =>
                `<button onclick="selectEmpSearchResult('${String(it.value).replace(/'/g, "\\'")}')" class="text-left text-xs font-bold px-2.5 py-1.5 rounded-lg transition-colors ${it.value === current ? 'bg-cyan-500 text-slate-900' : 'text-white hover:bg-slate-700'}">${it.label}</button>`
            ).join('');
            if (items.length > 100) {
                box.innerHTML += `<p class="text-[10px] text-slate-500 italic text-center py-1">${currentLang === 'en' ? `+${items.length - 100} more, keep typing...` : `+${items.length - 100} kết quả, gõ thêm để lọc...`}</p>`;
            }
        }

        // CHỌN 1 KẾT QUẢ: ÁP THẲNG VÀO DROPDOWN ĐỐI TƯỢNG RỒI ĐÓNG PANEL
        function selectEmpSearchResult(value) {
            updateAnalysisDropdown();
            document.getElementById('analysisTarget').value = value;
            closeEmpSearchPanel();
            generateAiReport();
        }

        // CLICK RA NGOÀI THÌ TỰ ĐÓNG PANEL TÌM KIẾM
        document.addEventListener('click', (e) => {
            const panel = document.getElementById('empSearchPanel');
            if (panel && !panel.classList.contains('hidden') && !panel.parentElement.contains(e.target)) {
                panel.classList.add('hidden');
            }
        });

        function updateAnalysisDropdown() {
            const scope = document.getElementById('analysisScope').value;
            const targetSelect = document.getElementById('analysisTarget');
            const indContainer = document.getElementById('targetIndividualContainer');
            const grpContainer = document.getElementById('targetGroupContainer');

            if (indContainer && grpContainer) {
                if (scope === 'individual') {
                    indContainer.classList.remove('hidden');
                    grpContainer.classList.add('hidden');
                } else {
                    indContainer.classList.add('hidden');
                    grpContainer.classList.remove('hidden');
                    grpContainer.classList.add('flex');
                }
            }

            if (scope === 'individual') {
                if (targetSelect) {
                    const currentEmp = targetSelect.value;
                    targetSelect.innerHTML = '';
                    getActiveEmployees().forEach(e => {
                        targetSelect.innerHTML += `<option value="${escapeHtml(e.empId)}" ${e.empId === currentEmp ? 'selected' : ''}>${escapeHtml(e.name)} (${escapeHtml(e.empId)})</option>`;
                    });
                }
            } else {
                const lineSelect = document.getElementById('analysisLine');
                const deptSelect = document.getElementById('analysisDept');
                if (lineSelect) {
                    const currentLine = lineSelect.value;
                    lineSelect.innerHTML = `<option value="" data-vi="-- Tất cả Chuyền --" data-en="-- All Lines --">${currentLang === 'en' ? '-- All Lines --' : '-- Tất cả Chuyền --'}</option>`;
                    const lines = [...new Set(employeeList.map(e => e.line))].filter(Boolean);
                    lines.forEach(l => {
                        lineSelect.innerHTML += `<option value="${l}" ${l === currentLine ? 'selected' : ''}>${l}</option>`;
                    });
                }
                if (deptSelect) {
                    const currentDept = deptSelect.value;
                    deptSelect.innerHTML = `<option value="" data-vi="-- Tất cả Bộ phận --" data-en="-- All Depts --">${currentLang === 'en' ? '-- All Depts --' : '-- Tất cả Bộ phận --'}</option>`;
                    const depts = [...new Set(employeeList.map(e => e.department))].filter(Boolean);
                    depts.forEach(d => {
                        deptSelect.innerHTML += `<option value="${d}" ${d === currentDept ? 'selected' : ''}>${d}</option>`;
                    });
                }
            }
        }

        // ==========================================
        // COPY LINK HỒ SƠ NHÂN VIÊN (NÚT DƯỚI MÃ QR)
        // ==========================================
        // Trang chạy HTTP thuần nên navigator.clipboard thường bị trình duyệt chặn -> cần fallback execCommand
        function _fallbackCopyText(text) {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { }
            document.body.removeChild(ta);
            return ok;
        }

        // COPY URL + HIỂN THỊ PHẢN HỒI "ĐÃ COPY!" TRÊN NHÃN NÚT (DÙNG CHUNG CHO MỌI NÚT COPY)
        function _copyTextWithFeedback(url, txtEl) {
            const showResult = (ok) => {
                if (!txtEl) return;
                const original = txtEl.getAttribute(`data-${currentLang}`) || txtEl.getAttribute('data-vi') || 'Copy Link';
                txtEl.innerText = ok ? (currentLang === 'en' ? 'Copied!' : 'Đã copy!') : (currentLang === 'en' ? 'Copy failed' : 'Lỗi copy');
                setTimeout(() => { txtEl.innerText = original; }, 1800);
            };

            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(url).then(() => showResult(true)).catch(() => showResult(_fallbackCopyText(url)));
            } else {
                showResult(_fallbackCopyText(url));
            }
        }

        function copyProfileLink(event) {
            if (event) event.stopPropagation();
            const url = window._currentProfileUrl || '';
            if (!url) return;
            _copyTextWithFeedback(url, document.getElementById('btnCopyProfileLinkText'));
            try { trackAcmeAction('COPY_PROFILE_LINK', `Copy link hồ sơ: ${url}`); } catch (e) { }
        }

        // COPY LINK CỦA BẤT KỲ MÃ QR NÀO (ĐỌC LINK TỪ data-copy-url TRÊN ẢNH QR)
        function copyQrLink(imgId, txtId, event) {
            if (event) event.stopPropagation();
            const img = document.getElementById(imgId);
            const url = (img && img.dataset.copyUrl) || '';
            if (!url) return;
            _copyTextWithFeedback(url, document.getElementById(txtId));
            try { trackAcmeAction('COPY_QR_LINK', `Copy link QR: ${url}`); } catch (e) { }
        }

        function generateAiReport() {
            const scope = document.getElementById('analysisScope').value;

            document.getElementById('reportEmpty').classList.add('hidden');

            if (scope === 'individual') {
                const target = document.getElementById('analysisTarget').value;
                trackAcmeAction("USE_AI_ANALYZE", `Phân tích cá nhân: ${target}`);
                document.getElementById('reportContent').classList.remove('hidden');
                document.getElementById('reportTeamContent').classList.add('hidden');
                const emp = employeeList.find(e => e.empId === target);
                if (emp) generateIndividualReport(emp);
            } else {
                document.getElementById('reportContent').classList.add('hidden');
                document.getElementById('reportTeamContent').classList.remove('hidden');

                const selectedLine = document.getElementById('analysisLine')?.value || "";
                const selectedDept = document.getElementById('analysisDept')?.value || "";

                let groupList = getActiveEmployees();
                if (selectedLine) groupList = groupList.filter(e => e.line === selectedLine);
                if (selectedDept) groupList = groupList.filter(e => e.department === selectedDept);

                let targetName = "";
                const isEn = currentLang === 'en';
                if (selectedLine && selectedDept) {
                    targetName = `${selectedLine} | ${isEn ? 'Dept' : 'Bộ phận'}: ${selectedDept}`;
                } else if (selectedLine) {
                    targetName = `${selectedLine} (${isEn ? 'All Depts' : 'Tất cả Bộ phận'})`;
                } else if (selectedDept) {
                    targetName = `${isEn ? 'Dept' : 'Bộ phận'}: ${selectedDept} (${isEn ? 'All Lines' : 'Tất cả Chuyền'})`;
                } else {
                    targetName = isEn ? "All Employees (Entire Factory)" : "Toàn Bộ Xưởng (Tất cả Chuyền & Bộ phận)";
                }

                trackAcmeAction("USE_AI_ANALYZE", `Phân tích nhóm: ${targetName}`);
                generateGroupReport(groupList, targetName, scope);
            }
        }

        function generateIndividualReport(emp) {
            document.getElementById('rptName').innerText = emp.name;
            document.getElementById('rptId').innerText = emp.empId;
            document.getElementById('rptDept').innerText = getEmployeeDeptDisplay(emp, true);
            document.getElementById('rptLine').innerText = emp.line || 'N/A';

            // BẮT ĐẦU THÊM MỚI: Xử lý song ngữ cho Chức vụ
            let posText = emp.position || 'Công Nhân';
            if (currentLang === 'en') {
                if (posText === 'Công Nhân') posText = 'Worker';
                else if (posText === 'Nhóm Trưởng') posText = 'Team Leader';
                else if (posText === 'Quản Đốc') posText = 'Foreman';
            }
            const rptPositionEl = document.getElementById('rptPosition');
            if (rptPositionEl) rptPositionEl.innerText = posText;
            // KẾT THÚC THÊM MỚI

            document.getElementById('rptAvatar').src = emp.avatar || 'img/training-room/training-room.jpg';

            const defaultKeys = ['lamination', 'gelcoat', 'bonding', 'assembly', 'fitout', 'timber', 'plumbing', 'fabric', 'maintenance'];
            const defaultLabels = ['Lamination', 'Gelcoat', 'Bonding', 'Assembly', 'FitOut', 'Timber', 'Plumbing', 'Fabric', 'Maintain'];

            let allLabels = [];
            let masterSkillsText = [];
            let assistSkillsText = [];
            let failSkillsText = [];
            let retrainSkillsText = [];
            let suspendedSkillsText = [];
            let theoryScores = []; let practiceScores = [];
            let masterSkillNames = [];
            let assistSkillNames = [];

            const isEn = currentLang === 'en';

            // Lấy điểm lỗi (demerit points) hiện tại của 1 kỹ năng mặc định, đồng bộ với logic ở thẻ Năng
            // lực đánh giá trong Hồ Sơ Chi Tiết (openEmployeeDetailModal): >=6 -> Đình chỉ, >=3 -> Học lại.
            const getDefaultDemeritPoints = (label) => {
                const skillKey = label.toLowerCase().replace(/ /g, '');
                return emp[`${skillKey}DemeritPoints`] || 0;
            };

            // Lịch sử "Đào tạo lại" (khác với Học lại/Đình chỉ hiện hành theo điểm lỗi ở trên) — cho biết
            // kỹ năng này TỪNG phải đào tạo lại ở 1 lần đánh giá trước, dù hiện tại điểm đã tốt trở lại.
            const retrainHistoryMap = getEmpRetrainHistoryMap(emp);
            const _normFnLocal = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            const getRetrainHistoryNote = (label) => {
                const info = retrainHistoryMap[_normFnLocal(label)];
                if (!info) return '';
                return isEn
                    ? ` <span class="text-amber-600 font-semibold">(previously retrained on ${info.date})</span>`
                    : ` <span class="text-amber-600 font-semibold">(từng đào tạo lại ngày ${info.date})</span>`;
            };

            const processSkill = (label, val, demeritPoints) => {
                let theory = 0, practice = 0;
                let status = 'FAIL';
                let scoreDetail = "";
                let hasScore = false;
                demeritPoints = demeritPoints || 0;

                if (val && typeof val === 'object' && ('theory' in val || 'practice' in val)) {
                    theory = Number(val.theory) || 0;
                    practice = Number(val.practice) || 0;
                    if (theory > 0 || practice > 0) hasScore = true;

                    let avg = (theory + practice) / 2;
                    if (avg >= 8) status = 'MASTER';
                    else if (avg >= 5) status = 'ASSIST';
                    scoreDetail = isEn ? ` [Score: ${avg} - Th: ${theory}, Pr: ${practice}]` : ` [Điểm TB: ${avg} - LT: ${theory}, TH: ${practice}]`;
                } else {
                    if (val === 'PASS') { theory = 9; practice = 9; status = 'MASTER'; hasScore = true; }
                    else if (val === 'FAIL') { theory = 4; practice = 4; status = 'FAIL'; hasScore = true; }
                    scoreDetail = (val === 'PASS' || val === 'FAIL') ? ` [${val}]` : '';
                }

                // Chặn không render các kĩ năng chưa học / 0 điểm
                if (!hasScore) return;

                allLabels.push(label);
                theoryScores.push(theory); practiceScores.push(practice);

                // Điểm lỗi (demerit) đang ở mức Học lại/Đình chỉ được ưu tiên hiển thị TRƯỚC điểm số thô,
                // vì đây là trạng thái kỷ luật/an toàn hiện hành — kể cả khi điểm thi vẫn ở mức Thợ Chính.
                const demeritNote = isEn ? ` [${demeritPoints} demerit pts]` : ` [${demeritPoints} điểm lỗi]`;
                if (demeritPoints >= 6) {
                    suspendedSkillsText.push(label + scoreDetail + demeritNote);
                } else if (demeritPoints >= 3) {
                    retrainSkillsText.push(label + scoreDetail + demeritNote);
                } else if (status === 'MASTER') {
                    masterSkillsText.push(label + scoreDetail + getRetrainHistoryNote(label));
                    masterSkillNames.push(label);
                } else if (status === 'ASSIST') {
                    assistSkillsText.push(label + scoreDetail + getRetrainHistoryNote(label));
                    assistSkillNames.push(label);
                } else {
                    failSkillsText.push(label + scoreDetail + getRetrainHistoryNote(label));
                }
            };

            defaultKeys.forEach((key, index) => processSkill(defaultLabels[index], emp[key], getDefaultDemeritPoints(defaultLabels[index])));
            if (emp.customSkills) emp.customSkills.forEach(cs => processSkill(getSkillDisplayLabel(cs), cs.val, cs.demeritPoints || 0));

            // Hiển thị Điểm Mạnh (Thợ Chính)
            document.getElementById('rptStrengths').innerHTML = masterSkillsText.length > 0
                ? masterSkillsText.map(s => `<li>${isEn ? 'Master Level in' : 'Thợ Chính môn:'} <span class="font-bold">${s}</span></li>`).join('')
                : `<li class="text-slate-500 italic">${isEn ? 'No Master skills yet.' : 'Chưa có môn nào đạt mức Thợ Chính.'}</li>`;

            // Gộp Đình chỉ, Học lại, Thợ Phụ và Yếu Kém vào chung cột Điểm Yếu/Cần Đào Tạo để dễ nhìn.
            // Đình chỉ/Học lại (do lỗi kỹ thuật/vi phạm) được xếp lên đầu vì mức độ khẩn cấp cao hơn.
            let weaknessHtml = "";
            if (suspendedSkillsText.length > 0) {
                weaknessHtml += `<li class="text-red-700 font-black mt-1 mb-1 border-b border-red-300 pb-1 bg-red-50 -mx-1 px-1 rounded">🚫 ${isEn ? 'SUSPENDED (too many defects):' : 'ĐÌNH CHỈ (quá nhiều lỗi):'}</li>`;
                weaknessHtml += suspendedSkillsText.map(s => `<li class="text-red-800">➜ <span class="font-bold">${s}</span></li>`).join('');
            }
            if (retrainSkillsText.length > 0) {
                weaknessHtml += `<li class="text-orange-700 font-black mt-2 mb-1 border-b border-orange-300 pb-1 bg-orange-50 -mx-1 px-1 rounded">🔁 ${isEn ? 'MUST RETRAIN (defect points):' : 'CẦN ĐÀO TẠO LẠI (điểm lỗi):'}</li>`;
                weaknessHtml += retrainSkillsText.map(s => `<li class="text-orange-800">➜ <span class="font-bold">${s}</span></li>`).join('');
            }
            if (assistSkillsText.length > 0) {
                weaknessHtml += `<li class="text-amber-600 font-semibold mt-2 mb-1 border-b border-amber-200 pb-1">${isEn ? 'ASSISTANT LEVEL (Need mentoring):' : 'MỨC THỢ PHỤ (Cần kèm cặp):'}</li>`;
                weaknessHtml += assistSkillsText.map(s => `<li class="text-amber-700">➜ <span class="font-bold">${s}</span></li>`).join('');
            }
            if (failSkillsText.length > 0) {
                weaknessHtml += `<li class="text-rose-600 font-semibold mt-2 mb-1 border-b border-rose-200 pb-1">${isEn ? 'FAILED / WEAK:' : 'CHƯA ĐẠT (Cần học thêm):'}</li>`;
                weaknessHtml += failSkillsText.map(s => `<li class="text-rose-700">➜ <span class="font-bold">${s}</span></li>`).join('');
            }
            if (weaknessHtml === "") {
                if (masterSkillsText.length === 0 && assistSkillsText.length === 0) {
                    weaknessHtml = `<li class="text-slate-500 italic">${isEn ? 'No assessment data available.' : 'Chưa có dữ liệu đánh giá năng lực.'}</li>`;
                } else {
                    weaknessHtml = `<li class="text-emerald-600 font-medium italic">${isEn ? 'Excellent! No weak skills.' : 'Xuất sắc, không có môn nào bị yếu/thiếu.'}</li>`;
                }
            }

            // Các buổi đã lên lịch nhưng nhân sự KHÔNG tham gia (tự ý nghỉ...) — lấy từ emp.history
            // (result === 'ABSENT', xem submitQuickEntry). Đưa vào báo cáo AI để cấp trên biết đây là
            // do nhân sự tự bỏ chứ không phải hệ thống/quản lý bỏ sót lịch đào tạo.
            const absentEntries = Array.isArray(emp.history) ? emp.history.filter(h => h && h.result === 'ABSENT') : [];
            if (absentEntries.length > 0) {
                const absentLabelHtml = isEn
                    ? `<li class="text-slate-600 font-black mt-2 mb-1 border-b border-slate-300 pb-1 bg-slate-100 -mx-1 px-1 rounded">🚷 MISSED SCHEDULED TRAINING (self-absence):</li>`
                    : `<li class="text-slate-600 font-black mt-2 mb-1 border-b border-slate-300 pb-1 bg-slate-100 -mx-1 px-1 rounded">🚷 VẮNG BUỔI ĐÀO TẠO ĐÃ LÊN LỊCH (tự ý nghỉ):</li>`;
                const absentItemsHtml = absentEntries.map(h => {
                    const reasonText = isEn ? (h.reasonEn || h.reasonVi || h.reason) : (h.reasonVi || h.reasonEn || h.reason);
                    const courseText = isEn ? (h.courseEn || h.courseVi) : (h.courseVi || h.courseEn);
                    return `<li class="text-slate-600">➜ ${h.date} — <span class="font-bold">${courseText}</span>${reasonText ? ` (${isEn ? 'Reason' : 'Lý do'}: ${reasonText})` : ''}</li>`;
                }).join('');
                weaknessHtml = weaknessHtml.replace(/^<li class="text-slate-500 italic">.*?<\/li>$/, '')
                    + absentLabelHtml + absentItemsHtml;
            }
            document.getElementById('rptWeaknesses').innerHTML = weaknessHtml;

            // Đề xuất AI
            let recVi = []; let recEn = [];

            if (absentEntries.length > 0) {
                const latest = absentEntries[0];
                const latestReasonVi = latest.reasonVi || latest.reasonEn || latest.reason || '';
                const latestReasonEn = latest.reasonEn || latest.reasonVi || latest.reason || '';
                recVi.push(`<span class='text-slate-600'>• 🚷 Theo dõi vắng đào tạo:</span> Nhân sự đã <b>${absentEntries.length} lần</b> không tham gia buổi huấn luyện đã lên lịch (gần nhất ${latest.date}${latestReasonVi ? `, lý do: "${latestReasonVi}"` : ''}). Cần trao đổi trực tiếp và nhắc nhở tuân thủ lịch huấn luyện.`);
                recEn.push(`<span class='text-slate-600'>• 🚷 Monitor training absences:</span> Employee has missed <b>${absentEntries.length} scheduled session(s)</b> (most recent ${latest.date}${latestReasonEn ? `, reason: "${latestReasonEn}"` : ''}). Follow up directly and reinforce training attendance policy.`);
            }

            if (suspendedSkillsText.length > 0) {
                recVi.push(`<span class='text-red-700'>• 🚫 Đình chỉ ngay (An toàn):</span> Tạm ngưng phân công các công đoạn thuộc <b>${suspendedSkillsText.length} môn</b> đang bị đình chỉ (quá 6 điểm lỗi) cho đến khi được đào tạo lại và đánh giá đạt.`);
                recEn.push(`<span class='text-red-700'>• 🚫 Suspend immediately (Safety):</span> Stop assigning tasks in the <b>${suspendedSkillsText.length} suspended skill(s)</b> (6+ demerit points) until retrained and re-assessed.`);
            }
            if (retrainSkillsText.length > 0) {
                recVi.push(`<br><span class='text-orange-700'>• 🔁 Bắt buộc Đào tạo lại:</span> <b>${retrainSkillsText.length} môn</b> đang tích lũy điểm lỗi (3-5 điểm) cần được huấn luyện lại và giám sát chặt trước khi tiếp tục giao việc độc lập.`);
                recEn.push(`<br><span class='text-orange-700'>• 🔁 Mandatory Retraining:</span> <b>${retrainSkillsText.length} skill(s)</b> are accumulating defect points (3-5) and require retraining plus close supervision before resuming independent work.`);
            }
            if (masterSkillNames.length > 0) {
                recVi.push(`<br><span class='text-emerald-600'>• Làm việc Độc lập (Thợ Chính):</span> Tự tin giao các công đoạn khó thuộc môn <b>${masterSkillNames.join(', ')}</b>.`);
                recEn.push(`<br><span class='text-emerald-600'>• Independent Work (Master):</span> Assign critical tasks in <b>${masterSkillNames.join(', ')}</b>.`);
            }
            if (assistSkillNames.length > 0) {
                recVi.push(`<br><span class='text-amber-600'>• Làm việc Dưới giám sát (Thợ Phụ):</span> Đối với <b>${assistSkillNames.join(', ')}</b>, nhân sự có tư duy nhưng thao tác chưa hoàn hảo. Cần sắp xếp làm chung với Thợ Chính, không giao việc quan trọng một mình.`);
                recEn.push(`<br><span class='text-amber-600'>• Supervised Work (Assistant):</span> For <b>${assistSkillNames.join(', ')}</b>, assign as helper to a Master worker to build muscle memory and experience.`);
            }
            if (masterSkillNames.length === 0 && assistSkillNames.length === 0 && suspendedSkillsText.length === 0 && retrainSkillsText.length === 0) {
                recVi.push("• <b>Thợ Phụ việc (Trainee):</b> Chưa có tay nghề chuyên môn. Giao việc vệ sinh, chuẩn bị vật tư và bắt buộc phải đi học nghề.");
                recEn.push("• <b>General Helper:</b> No technical certs. Assign prep work and schedule training.");
            }

            let aiText = isEn ? `Based on the latest assessment, AI recommends:<br><br><div class="space-y-1">` : `Phân tích năng lực thực tế, AI đề xuất hướng phân công:<br><br><div class="space-y-1">`;
            aiText += isEn ? recEn.join('') : recVi.join(''); aiText += `</div>`;
            document.getElementById('rptRecommendations').innerHTML = aiText;

            drawRadarChart(allLabels, theoryScores, practiceScores);

            if (typeof generateBenchmarkSection === 'function') generateBenchmarkSection(emp);
        }

        function generateGroupReport(groupList, targetName, scopeType) {
            const isEn = currentLang === 'en';
            document.getElementById('rptTeamTitle').innerText = (isEn ? `TEAM REPORT: ` : `BÁO CÁO NHÓM: `) + targetName;

            const tbody = document.getElementById('rptTeamTableBody');
            const summaryBox = document.getElementById('rptTeamSummary');
            tbody.innerHTML = '';

            const tableHeader = document.querySelector('#reportTeamContent thead tr');
            if (tableHeader) {
                tableHeader.innerHTML = `
                    <th class="p-2 font-bold text-slate-700 w-1/4">${isEn ? 'Name' : 'Tên NV'}</th>
                    <th class="p-2 font-bold text-emerald-600 w-1/4">${isEn ? 'MASTER (>=8)' : 'THỢ CHÍNH (>=8)'}</th>
                    <th class="p-2 font-bold text-amber-600 w-1/4">${isEn ? 'ASSISTANT (5-7.9)' : 'THỢ PHỤ (5-7.9)'}</th>
                    <th class="p-2 font-bold text-rose-600 w-1/4">${isEn ? 'FAIL / N.A' : 'CHƯA ĐẠT / N.A'}</th>
                `;
            }

            if (groupList.length === 0) {
                summaryBox.innerHTML = `<p class="text-slate-500 text-sm italic">${isEn ? 'No data available.' : 'Không có dữ liệu cho nhóm này.'}</p>`;
                document.getElementById('rptTeamCharts').classList.add('hidden');
                return;
            } else {
                document.getElementById('rptTeamCharts').classList.remove('hidden');
            }

            const skills = ['lamination', 'gelcoat', 'bonding', 'assembly', 'fitout', 'timber', 'plumbing', 'fabric', 'maintenance'];
            const labels = ['Lamination', 'Gelcoat', 'Bonding', 'Assembly', 'FitOut', 'Timber', 'Plumbing', 'Fabric', 'Maintain'];

            groupList.forEach(emp => {
                if (emp.customSkills) {
                    emp.customSkills.forEach(cs => {
                        // Gộp theo khoá định danh (mã quy trình WI nếu có liên kết) thay vì tên nhập tay,
                        // tránh 1 kỹ năng bị tách thành 2 cột khi nhập bằng 2 ngôn ngữ khác nhau.
                        const key = getCustomSkillCanonicalKey(cs);
                        if (!skills.includes(key)) {
                            skills.push(key); labels.push(getSkillDisplayLabel(cs));
                        }
                    });
                }
            });

            // Chỉ tính các kỹ năng THỰC SỰ có dữ liệu đánh giá (giống báo cáo cá nhân).
            // Kỹ năng chưa từng được chấm điểm (không áp dụng cho bộ phận/nhân sự này) sẽ được bỏ qua
            // thay vì gộp chung vào "Chưa đạt", tránh làm sai lệch tỷ lệ đạt chuẩn và phân tích AI.
            const evalSkillValue = (val) => {
                if (val && typeof val === 'object' && ('theory' in val || 'practice' in val)) {
                    const theory = Number(val.theory) || 0;
                    const practice = Number(val.practice) || 0;
                    if (theory <= 0 && practice <= 0) return { hasScore: false };
                    const avg = (theory + practice) / 2;
                    let status = 'FAIL';
                    if (avg >= 8) status = 'MASTER'; else if (avg >= 5) status = 'ASSIST';
                    return { hasScore: true, status };
                }
                if (val === 'PASS') return { hasScore: true, status: 'MASTER' };
                if (val === 'FAIL') return { hasScore: true, status: 'FAIL' };
                return { hasScore: false };
            };

            let masterCounts = {}; let assistCounts = {}; let failCounts = {}; let assessedCounts = {};
            skills.forEach(sk => { masterCounts[sk] = 0; assistCounts[sk] = 0; failCounts[sk] = 0; assessedCounts[sk] = 0; });
            let totalPass = 0; let totalAssist = 0; let totalFail = 0; let totalPossible = 0;
            let unassessedEmpCount = 0; // Số nhân sự CHƯA có bất kỳ kỹ năng nào được đánh giá/đào tạo

            groupList.forEach(emp => {
                let master = []; let assist = []; let fail = [];

                skills.forEach((sk, index) => {
                    let val = emp[sk];
                    if (val === undefined && emp.customSkills) {
                        let found = emp.customSkills.find(cs => getCustomSkillCanonicalKey(cs) === sk);
                        if (found) val = found.val;
                    }

                    const { hasScore, status } = evalSkillValue(val);
                    if (!hasScore) return; // Bỏ qua kỹ năng chưa được đánh giá / không áp dụng cho nhân sự này

                    totalPossible++;
                    assessedCounts[sk]++;

                    if (status === 'MASTER') { master.push(labels[index].toUpperCase()); masterCounts[sk]++; totalPass++; }
                    else if (status === 'ASSIST') { assist.push(labels[index].toUpperCase()); assistCounts[sk]++; totalAssist++; }
                    else { fail.push(labels[index].toUpperCase()); failCounts[sk]++; totalFail++; }
                });

                const hasAnyAssessment = master.length > 0 || assist.length > 0 || fail.length > 0;
                if (!hasAnyAssessment) unassessedEmpCount++;

                const notAssessedNoteHtml = `<td colspan="3" class="p-2 text-slate-400 text-[9px] italic text-center bg-slate-50/70">${isEn ? 'Not yet trained / assessed' : 'Chưa được đào tạo / đánh giá'}</td>`;

                tbody.innerHTML += `
                    <tr class="border-b border-slate-200 hover:bg-slate-50 transition ${!hasAnyAssessment ? 'opacity-70' : ''}">
                        <td class="p-2 font-bold text-slate-800">${emp.name}<br><span class="text-[9px] font-normal text-slate-500">${emp.empId}</span></td>
                        ${!hasAnyAssessment ? notAssessedNoteHtml : `
                        <td class="p-2 text-emerald-600 text-[9px] font-bold">${master.length > 0 ? master.join('<br>') : '-'}</td>
                        <td class="p-2 text-amber-600 text-[9px] font-bold">${assist.length > 0 ? assist.join('<br>') : '-'}</td>
                        <td class="p-2 text-rose-500 text-[9px] font-medium">${fail.length > 0 ? fail.join('<br>') : '-'}</td>
                        `}
                    </tr>
                `;
            });

            // Chỉ xét các kỹ năng có dữ liệu thực tế (assessedCounts > 0) khi tìm điểm mạnh/yếu cho AI
            const assessedSkills = skills.filter(sk => assessedCounts[sk] > 0);

            let maxCount = -1; let minCount = 9999;
            assessedSkills.forEach(sk => {
                if (masterCounts[sk] > maxCount) maxCount = masterCounts[sk];
                if (masterCounts[sk] < minCount) minCount = masterCounts[sk];
            });

            let maxSkills = assessedSkills.filter(sk => masterCounts[sk] === maxCount).map(sk => labels[skills.indexOf(sk)]);
            let minSkills = assessedSkills.filter(sk => masterCounts[sk] === minCount).map(sk => labels[skills.indexOf(sk)]);

            let maxAssistCount = -1; let topAssistSkill = "";
            assessedSkills.forEach(sk => {
                if (assistCounts[sk] > maxAssistCount) { maxAssistCount = assistCounts[sk]; topAssistSkill = labels[skills.indexOf(sk)]; }
            });

            const passRate = Math.round((totalPass / totalPossible) * 100) || 0;

            // ================== VẼ BIỂU ĐỒ BÁO CÁO NHÓM ==================
            if (window.teamPassFailChartInst) window.teamPassFailChartInst.destroy();
            if (window.teamSkillChartInst) window.teamSkillChartInst.destroy();

            // 1. Biểu đồ tròn (Tỷ lệ Đạt Chuẩn) - ĐÃ CẬP NHẬT HIỆU ỨNG TEXT 100%
            const ctx1 = document.getElementById('teamPassFailChart').getContext('2d');

            const centerTextPlugin = {
                id: 'centerText',
                beforeDraw: function (chart) {
                    if (chart.config.type !== 'doughnut') return;
                    var width = chart.width, height = chart.height, ctx = chart.ctx;
                    ctx.restore();
                    var fontSize = (height / 110).toFixed(2);
                    ctx.font = "900 " + fontSize + "em Inter, sans-serif";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = "#10b981"; // Màu xanh ngọc

                    var text = passRate + "%",
                        textX = Math.round((width - ctx.measureText(text).width) / 2),
                        textY = height / 2;

                    ctx.fillText(text, textX, textY);

                    ctx.font = "bold " + (fontSize / 3.5).toFixed(2) + "em Inter, sans-serif";
                    ctx.fillStyle = "#64748b";
                    var text2 = isEn ? "PASSED" : "ĐẠT CHUẨN",
                        text2X = Math.round((width - ctx.measureText(text2).width) / 2),
                        text2Y = height / 2 + 25;
                    ctx.fillText(text2, text2X, text2Y);
                    ctx.save();
                }
            };

            window.teamPassFailChartInst = new Chart(ctx1, {
                type: 'doughnut',
                data: {
                    labels: [isEn ? 'MASTER' : 'THỢ CHÍNH', isEn ? 'ASSISTANT' : 'THỢ PHỤ', isEn ? 'FAIL/N.A' : 'CHƯA ĐẠT'],
                    datasets: [{
                        data: [totalPass, totalAssist, totalFail],
                        backgroundColor: ['#10b981', '#f59e0b', '#f43f5e'],
                        borderWidth: 3,
                        borderColor: '#ffffff',
                        cutout: '75%'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { font: { size: 10, family: 'Inter' } } },
                        tooltip: {
                            callbacks: {
                                label: function (context) {
                                    let label = context.label || '';
                                    let value = context.parsed || 0;
                                    let total = context.dataset.data.reduce((a, b) => a + b, 0);
                                    let percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                    return ` ${label}: ${value} lượt (${percentage}%)`;
                                }
                            }
                        }
                    }
                },
                plugins: [centerTextPlugin]
            });

            // 2. Biểu đồ Cột (Năng lực theo từng môn)
            // Chỉ hiển thị các kỹ năng THỰC SỰ được đánh giá cho nhóm này (assessedCounts > 0),
            // bỏ qua các kỹ năng mặc định không áp dụng cho bộ phận (không có dữ liệu chấm điểm nào).
            let activeSkills = assessedSkills;
            if (activeSkills.length === 0) activeSkills = skills;

            let activeLabels = activeSkills.map(sk => labels[skills.indexOf(sk)]);
            let mData = activeSkills.map(sk => masterCounts[sk]);
            let aData = activeSkills.map(sk => assistCounts[sk]);
            let fData = activeSkills.map(sk => failCounts[sk]);

            const ctx2 = document.getElementById('teamSkillChart').getContext('2d');
            window.teamSkillChartInst = new Chart(ctx2, {
                type: 'bar',
                data: {
                    labels: activeLabels,
                    datasets: [
                        { label: isEn ? 'Master' : 'Thợ Chính', data: mData, backgroundColor: '#10b981' },
                        { label: isEn ? 'Assistant' : 'Thợ Phụ', data: aData, backgroundColor: '#f59e0b' },
                        { label: isEn ? 'Fail/N.A' : 'Chưa đạt', data: fData, backgroundColor: '#f43f5e' }
                    ]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    scales: {
                        x: { stacked: true, ticks: { font: { size: 9 }, maxRotation: 45, minRotation: 45 } },
                        y: { stacked: true, ticks: { stepSize: 1 } }
                    },
                    plugins: { legend: { position: 'bottom', labels: { font: { size: 10, boxWidth: 10 } } } }
                }
            });

            const assessedEmpCount = groupList.length - unassessedEmpCount;
            const coveragePct = groupList.length > 0 ? Math.round((assessedEmpCount / groupList.length) * 100) : 0;
            const coverageColor = coveragePct >= 70 ? 'text-emerald-600' : (coveragePct >= 40 ? 'text-amber-600' : 'text-rose-600');
            const coverageLineEn = unassessedEmpCount > 0
                ? `<li>• <b class="${coveragePct < 70 ? 'text-rose-600' : ''}">Training Coverage:</b> Only <span class="font-bold ${coverageColor}">${assessedEmpCount}/${groupList.length} staff (${coveragePct}%)</span> have any assessment data. <span class="font-bold text-rose-600">${unassessedEmpCount} staff have not been trained/assessed on any skill yet</span> and are excluded from the pass rate below.</li>`
                : `<li>• <b>Training Coverage:</b> All <span class="font-bold text-emerald-600">${groupList.length}/${groupList.length} staff</span> have assessment data.</li>`;
            const coverageLineVi = unassessedEmpCount > 0
                ? `<li>• <b class="${coveragePct < 70 ? 'text-rose-600' : ''}">Độ phủ đào tạo:</b> Chỉ có <span class="font-bold ${coverageColor}">${assessedEmpCount}/${groupList.length} nhân sự (${coveragePct}%)</span> có dữ liệu đánh giá. <span class="font-bold text-rose-600">${unassessedEmpCount} nhân sự chưa được đào tạo/đánh giá bất kỳ kỹ năng nào</span> và không được tính vào tỷ lệ đạt chuẩn bên dưới.</li>`
                : `<li>• <b>Độ phủ đào tạo:</b> Toàn bộ <span class="font-bold text-emerald-600">${groupList.length}/${groupList.length} nhân sự</span> đã có dữ liệu đánh giá.</li>`;

            summaryBox.innerHTML = isEn ?
                `<div class="mb-4 bg-purple-50 border border-purple-200 p-4 rounded-xl shadow-sm">
                    <h3 class="text-sm font-bold text-purple-800 flex items-center gap-2 mb-3"><i data-lucide="brain-circuit" class="w-4 h-4"></i> AI Team Insight Summary</h3>
                    <ul class="text-xs text-slate-700 space-y-2">
                        ${coverageLineEn}
                        <li>• <b>Master Readiness:</b> Among assessed records, <span class="font-bold text-emerald-600">${passRate}%</span> reached Master level (>=8).</li>
                        <li>• <b>Strongest Area:</b> <span class="text-emerald-600 font-bold uppercase">${maxSkills.join(', ')}</span>.</li>
                        <li>• <b>Promising Assistants:</b> There are <span class="font-bold text-amber-600">${maxAssistCount}</span> staff at Assistant level in <b>${topAssistSkill}</b>. Pair them up to upgrade their skills quickly!</li>
                    </ul>
                </div>` :
                `<div class="mb-4 bg-purple-50 border border-purple-200 p-4 rounded-xl shadow-sm">
                    <h3 class="text-sm font-bold text-purple-800 flex items-center gap-2 mb-3"><i data-lucide="brain-circuit" class="w-4 h-4"></i> Phân tích Bố trí Nhân sự từ AI</h3>
                    <ul class="text-xs text-slate-700 space-y-2">
                        ${coverageLineVi}
                        <li>• <b>Tỷ lệ Độc lập:</b> Trong số các lượt đã đánh giá, có <span class="font-bold text-emerald-600">${passRate}%</span> đạt chuẩn Thợ Chính (>=8 điểm).</li>
                        <li>• <b>Năng lực lõi:</b> Nhóm làm tốt nhất và có thể điều đi hỗ trợ là <span class="text-emerald-600 font-bold uppercase">${maxSkills.join(', ')}</span>.</li>
                        <li>• <b>Tiềm năng thăng hạng:</b> Đang có <span class="font-bold text-amber-600">${maxAssistCount} nhân sự</span> ở mức Thợ Phụ môn <b>${topAssistSkill}</b>. Quản lý nên áp dụng chế độ "1 kèm 1" để nâng cấp nhóm này lên Thợ Chính trong tháng tới.</li>
                    </ul>
                </div>`;

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function drawRadarChart(labels, theoryData, practiceData) {
            const ctx = document.getElementById('skillRadarChart').getContext('2d');
            const isEn = currentLang === 'en';

            if (radarChartInstance) {
                radarChartInstance.destroy();
            }

            // Biểu đồ Radar chỉ thể hiện tốt khi có từ 3 trục (kỹ năng) trở lên.
            // Với 1-2 kỹ năng, radar bị suy biến thành 1 đường thẳng/tam giác dẹt rất khó nhìn,
            // nên chuyển sang biểu đồ cột ngang để so sánh Lý thuyết/Thực hành rõ ràng hơn.
            const useBarChart = labels.length < 3;

            radarChartInstance = new Chart(ctx, useBarChart ? {
                type: 'bar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: isEn ? 'Theory Score' : 'Điểm Lý thuyết',
                            data: theoryData,
                            backgroundColor: 'rgba(14, 165, 233, 0.8)',
                            borderRadius: 4,
                        },
                        {
                            label: isEn ? 'Practice Score' : 'Điểm Thực hành',
                            data: practiceData,
                            backgroundColor: 'rgba(245, 158, 11, 0.8)',
                            borderRadius: 4,
                        }
                    ]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { beginAtZero: true, max: 10, ticks: { stepSize: 2 } },
                        y: { ticks: { font: { size: 11, family: 'Inter', weight: 'bold' }, color: '#475569' } }
                    },
                    plugins: {
                        legend: {
                            display: true,
                            position: 'bottom',
                            labels: { boxWidth: 12, font: { size: 10 } }
                        }
                    }
                }
            } : {
                type: 'radar',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: isEn ? 'Theory Score' : 'Điểm Lý thuyết',
                            data: theoryData,
                            backgroundColor: 'rgba(14, 165, 233, 0.2)', // Xanh Acme Blue
                            borderColor: 'rgba(14, 165, 233, 1)',
                            pointBackgroundColor: 'rgba(14, 165, 233, 1)',
                            pointBorderColor: '#fff',
                            borderWidth: 2,
                        },
                        {
                            label: isEn ? 'Practice Score' : 'Điểm Thực hành',
                            data: practiceData,
                            backgroundColor: 'rgba(245, 158, 11, 0.2)', // Vàng Amber
                            borderColor: 'rgba(245, 158, 11, 1)',
                            pointBackgroundColor: 'rgba(245, 158, 11, 1)',
                            pointBorderColor: '#fff',
                            borderWidth: 2,
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    // Chừa lề quanh vùng vẽ — nếu không, tên kỹ năng dài nằm ở trục bên trái/phải
                    // (VD "Sử Dụng Duralac") bị tràn ra ngoài canvas và bị cắt mất vài ký tự đầu.
                    layout: { padding: 18 },
                    scales: {
                        r: {
                            // QUAN TRỌNG: min/max phải đặt ngay tại đây (cấp độ scale), KHÔNG phải bên
                            // trong "ticks" — Chart.js chỉ đọc min/max cố định của trục radial ở đây, đặt
                            // trong ticks bị bỏ qua âm thầm khiến trục tự co giãn theo đúng khoảng điểm
                            // của nhân sự đang xem (VD 8-10) thay vì cố định 0-10. Hậu quả: 1 kỹ năng đạt
                            // Thợ Chính (VD LT=8) bị vẽ tụt về gần SÁT TÂM biểu đồ (vì tâm giờ = điểm thấp
                            // nhất trong dữ liệu, không phải 0), khiến toàn bộ hình dạng bị méo/sai lệch —
                            // đúng lỗi thật đã gặp: đường "Điểm Lý thuyết" xẹp thành gần như 1 đường thẳng.
                            min: 0,
                            max: 10,
                            angleLines: { color: 'rgba(0, 0, 0, 0.1)' },
                            grid: { color: 'rgba(0, 0, 0, 0.1)' },
                            pointLabels: {
                                font: { size: 10, family: 'Inter', weight: 'bold' },
                                color: '#475569',
                                // Tên kỹ năng dài -> tách thành 2 dòng cân đối theo từ, để mỗi dòng
                                // ngắn hơn và không bị tràn/cắt chữ ở các trục gần rìa biểu đồ.
                                callback: function (label) {
                                    if (typeof label !== 'string' || label.length <= 14) return label;
                                    const words = label.split(' ');
                                    if (words.length < 2) return label;
                                    let bestSplit = Math.ceil(words.length / 2);
                                    let bestDiff = Infinity;
                                    for (let i = 1; i < words.length; i++) {
                                        const l1 = words.slice(0, i).join(' ').length;
                                        const l2 = words.slice(i).join(' ').length;
                                        const diff = Math.abs(l1 - l2);
                                        if (diff < bestDiff) { bestDiff = diff; bestSplit = i; }
                                    }
                                    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
                                }
                            },
                            ticks: { display: false, stepSize: 2 } // Thang điểm 10 (min/max đặt ở trên, cấp độ scale)
                        }
                    },
                    plugins: {
                        legend: {
                            display: true,
                            position: 'bottom',
                            labels: { boxWidth: 12, font: { size: 10 } }
                        }
                    }
                }
            });
        }

        // ==================== REPORT & EMPLOYEE FUNCTIONS (CỘT 5) ====================
        function openReportsModal() {
            document.getElementById('reportsGalleryModal').classList.remove('hidden');
            lucide.createIcons();
        }

        function closeReportsModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('reportsGalleryModal').classList.add('hidden');
            }
        }

        // ==================== FEEDBACK / REQUEST FUNCTIONS ====================
        function openFeedbackModal() {
            document.getElementById('feedbackModal').classList.remove('hidden');
            lucide.createIcons();
        }

        function closeFeedbackModal() {
            document.getElementById('feedbackModal').classList.add('hidden');
        }

        function submitFeedbackForm() {
            // 1. Lấy các ô nhập liệu
            const feedbackInput = document.getElementById('feedbackInput');
            const nameInput = document.getElementById('nameInput');
            const companyIdInput = document.getElementById('companyIdInput');
            const typeInput = document.getElementById('feedbackType');

            // 2. Lấy nội dung
            const userMessage = feedbackInput ? feedbackInput.value.trim() : '';
            const userName = nameInput ? nameInput.value.trim() : '';
            const userCompanyId = companyIdInput ? companyIdInput.value.trim() : '';
            const userType = typeInput ? typeInput.options[typeInput.selectedIndex].text : 'Khác';

            // Kiểm tra Tên
            if (!userName) {
                alert(currentLang === 'vi' ? 'Vui lòng nhập Tên của bạn trước khi gửi!' : 'Please enter your name!');
                if (nameInput) nameInput.focus();
                return;
            }

            // Kiểm tra ID công ty
            if (!userCompanyId) {
                alert(currentLang === 'vi' ? 'Vui lòng nhập ID công ty của bạn!' : 'Please enter your company ID!');
                if (companyIdInput) companyIdInput.focus();
                return;
            }

            // Kiểm tra nội dung
            if (!userMessage) {
                alert(currentLang === 'vi' ? 'Vui lòng nhập nội dung yêu cầu!' : 'Please enter the details!');
                if (feedbackInput) feedbackInput.focus();
                return;
            }

            // Lấy thời gian (Đã đồng bộ chuẩn Ngày/Tháng/Năm Giờ:Phút)
            const now = new Date();
            const timestamp = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;

            // Đóng gói dữ liệu gửi lên Tab Feedback
            const dataObj = {
                "NguoiGui": `${userName} (ID: ${userCompanyId})`,
                "LoaiYeuCau": userType,
                "NoiDung": userMessage,
                "ThoiGian": timestamp
            };

            // Backend mới (backend, tách khỏi legacy 2026-09-23), qua nginx /acme-api/
            const sheetdbAPI = window.location.protocol + '//' + window.location.host + "/acme-api/api/feedback";

            // Đổi nút thành "Đang gửi..."
            const submitBtn = document.querySelector('#feedbackModal button[onclick="submitFeedbackForm()"]');
            const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
                submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-5 h-5 animate-spin"></i> <span data-vi="Đang gửi..." data-en="Sending...">Đang gửi...</span>`;
                submitBtn.disabled = true;
                lucide.createIcons();
            }

            // Gửi lên Backend (bảng dbo.feedback)
            fetch(sheetdbAPI, {
                method: 'POST',
                headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify(dataObj)
            })
                .then((response) => response.json())
                .then((data) => {
                    // ĐÃ SỬA LỖI: Làm sạch các ký tự < > để Telegram không bị lỗi 400 Bad Request
                    let safeMessage = userMessage.replace(/</g, "&lt;").replace(/>/g, "&gt;");

                    // ĐÃ SỬA LỖI: Bắn thông báo ngầm TRƯỚC KHI bật popup alert để trình duyệt không bị treo
                    if (typeof sendSystemLogAlert === 'function') {
                        sendSystemLogAlert({
                            time: timestamp,
                            action: 'FEEDBACK MỚI',
                            module: 'YÊU CẦU',
                            item: `Từ: ${userName} (ID: ${userCompanyId})`,
                            details: {
                                vi: `Phân loại: ${userType} | Nội dung: ${safeMessage}`,
                                en: `Type: ${userType} | Msg: ${safeMessage}`
                            }
                        });
                    }

                    // Đợi 0.5s để hệ thống kịp bắn log rồi mới hiện popup thông báo cho người dùng
                    setTimeout(() => {
                        alert(currentLang === 'vi' ? 'Cảm ơn bạn! Yêu cầu đã được gửi thành công.' : 'Thank you! Your request has been successfully submitted.');
                        if (feedbackInput) feedbackInput.value = '';
                        if (nameInput) nameInput.value = '';
                        if (companyIdInput) companyIdInput.value = '';
                        closeFeedbackModal();
                    }, 500);
                })
                .catch((error) => {
                    console.error('Lỗi khi gửi yêu cầu:', error);
                    alert(currentLang === 'vi' ? 'Đã có lỗi xảy ra. Vui lòng thử lại sau!' : 'An error occurred. Please try again later.');
                })
                .finally(() => {
                    if (submitBtn) {
                        submitBtn.innerHTML = originalBtnHtml;
                        submitBtn.disabled = false;
                        lucide.createIcons();
                    }
                });
        }
        function openUserInfoModal() {
            document.getElementById('userInfoModal').classList.remove('hidden');
            lucide.createIcons();
        }

        function closeUserInfoModal() {
            document.getElementById('userInfoModal').classList.add('hidden');
        }

        // ==================== EVENT LISTENERS (ĐÃ KHÔI PHỤC HOÀN TOÀN) ====================
        document.getElementById('searchInput').addEventListener('keyup', () => {
            filterAndRenderWi();
        });

        // Toggle language on single click
        function toggleLanguage() {
            const order = ['vi', 'en', 'tr'];
            const next = order[(order.indexOf(window.uiLang || 'vi') + 1) % order.length];
            setUiLanguage(next);
        }
        // =========================================================
        // HÀM XỬ LÝ DASHBOARD ĐÀO TẠO & AI PHÂN TÍCH
        // =========================================================
        let heatmapAiChartInst = null; // Thêm dòng này để quản lý biểu đồ AI trong Heatmap
        let passFailChartInst = null;
        let skillsBarChartInst = null;
        let trendLineChartInst = null;
        let deptBarChartInst = null;

        // Trích ra đúng tên kỹ năng (VD "Gelcoat") từ 1 dòng courseVi trong nhật ký thật, đang có dạng
        // "Đánh giá Gelcoat" / "Đào tạo lại: Gelcoat — Điểm LT/TH: 8/9 (LT: ... - TH: ...)" — bỏ tiền tố
        // "Đào tạo lại:"/"Đánh giá " và mọi phần ghi chú điểm/ngày phía sau dấu "—", để gộp đúng vào cùng
        // 1 cột trong biểu đồ "Chứng Chỉ Theo Môn" thay vì mỗi lần đào tạo lại lại ra 1 nhãn dài khác nhau.
        function _dashExtractSkillLabel(courseVi) {
            let s = String(courseVi || '').trim();
            s = s.replace(/^Đào tạo lại:\s*/i, '').replace(/^Đánh giá\s*/i, '');
            // Ghi chú điểm/ngày có thể xuất hiện sau dấu "—" (VD "— Điểm LT/TH: 8/9") hoặc trực tiếp
            // trong ngoặc đơn không có dấu "—" đứng trước (VD "(LT: 25/08/2026)") tuỳ phiên bản dữ liệu
            // — cắt tại điểm sớm nhất trong 2 dấu hiệu này để luôn ra đúng tên kỹ năng thuần.
            const dashIdx = s.indexOf(' — ');
            const parenIdx = s.indexOf(' (');
            let cutIdx = -1;
            if (dashIdx !== -1 && parenIdx !== -1) cutIdx = Math.min(dashIdx, parenIdx);
            else if (dashIdx !== -1) cutIdx = dashIdx;
            else if (parenIdx !== -1) cutIdx = parenIdx;
            if (cutIdx !== -1) s = s.substring(0, cutIdx);
            return s.trim() || (courseVi || '');
        }

        const _dashSkillEn = {};
        // Chứng chỉ "mới" của nhân viên = kỹ năng có LẦN THI ĐẦU TIÊN nằm trong kỳ đang lọc. Các lần thi
        // lại (đào tạo lại) của kỹ năng đã thi từ kỳ trước, hoặc bản ghi lặp cùng kỹ năng, không tính thêm.
        function _dashParseVnDate(str) {
            const m = String(str || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : NaN;
        }
        function _dashFirstAttemptInPeriod(emp, skillLabel, inPeriod) {
            let first = Infinity;
            (emp.history || []).forEach(o => {
                if (!o || _dashExtractSkillLabel(o.courseVi || o.courseEn) !== skillLabel) return;
                const t = _dashParseVnDate(o.date);
                if (!isNaN(t) && t < first) first = t;
            });
            return first === Infinity ? true : inPeriod(new Date(first));
        }
        function _dashExtractSkillLabelEn(courseEn) {
            let s = String(courseEn || '').trim().replace(/^Retrain:\s*/i, '');
            const i = s.indexOf(' — ');
            if (i !== -1) s = s.substring(0, i);
            const j = s.indexOf(' (');
            if (j !== -1) s = s.substring(0, j);
            return s.replace(/\s+Assessment$/i, '').trim();
        }
        // Lấy tất cả mục đồng hạng nhất (không chỉ phần tử đầu sau khi sort)
        function _dashTopEntry(counts, names, mapName) {
            if (!names.length || !(counts[names[0]] > 0)) return null;
            const max = counts[names[0]];
            const tied = names.filter(n => counts[n] === max).map(n => mapName ? mapName(n) : n);
            const shown = tied.length > 2 ? `${tied[0]}, ${tied[1]} +${tied.length - 2}` : tied.join(', ');
            return { name: shown, count: max, title: tied.join(', ') };
        }

        function calculateDashboardData() {
            // Lấy giá trị bộ lọc thời gian
            const timeFilterEl = document.getElementById('dashTimeFilter');
            const timeFilter = timeFilterEl ? timeFilterEl.value : 'all';

            // Lấy giá trị bộ lọc Line
            const lineFilterEl = document.getElementById('dashLineFilter');
            const lineFilter = lineFilterEl ? lineFilterEl.value : 'all';

            // Tháng/Quý/Năm CỤ THỂ đang xem — mặc định là hiện tại, nhưng người dùng có thể chọn bất kỳ
            // tháng/quý/năm nào khác qua các ô chọn riêng (VD đang ở tháng 9 nhưng muốn xem lại tháng 8,
            // hoặc xem Quý 1 năm nay) thay vì trước đây luôn cố định là "tháng/quý/năm hiện tại".
            const now = new Date();
            let currentMonth = now.getMonth();
            let currentYear = now.getFullYear();
            let currentQuarter = Math.floor(currentMonth / 3);
            if (timeFilter === 'month') {
                const monthVal = document.getElementById('dashMonthValue')?.value || '';
                const parts = monthVal.split('-');
                if (parts.length === 2 && parts[0] && parts[1]) {
                    currentYear = parseInt(parts[0], 10);
                    currentMonth = parseInt(parts[1], 10) - 1;
                }
            } else if (timeFilter === 'quarter') {
                const qVal = document.getElementById('dashQuarterValue')?.value;
                const qYearVal = document.getElementById('dashQuarterYearValue')?.value;
                if (qVal) currentQuarter = parseInt(qVal, 10) - 1;
                if (qYearVal) currentYear = parseInt(qYearVal, 10);
            } else if (timeFilter === 'year') {
                const yVal = document.getElementById('dashYearOnlyValue')?.value;
                if (yVal) currentYear = parseInt(yVal, 10);
            }

            const _inPeriod = d => timeFilter === 'all'
                || (timeFilter === 'month' && d.getMonth() === currentMonth && d.getFullYear() === currentYear)
                || (timeFilter === 'quarter' && Math.floor(d.getMonth() / 3) === currentQuarter && d.getFullYear() === currentYear)
                || (timeFilter === 'year' && d.getFullYear() === currentYear);
            const empSkillSeen = new Set();

            // Lọc danh sách nhân viên theo Line trước
            let filteredEmployeeList = employeeList;
            if (lineFilter !== 'all') {
                filteredEmployeeList = employeeList.filter(emp => emp.line === lineFilter);
            }

            // Cập nhật biến tổng nhân sự dựa trên danh sách đã lọc
            let totalStaff = filteredEmployeeList.filter(e => e && !e.resigned).length;

            let totalRecords = 0; let passCount = 0; let assistCount = 0; let failCount = 0; let retrainCount = 0;
            let certCounts = {}; let trendCounts = {}; let deptCounts = {}; let empCounts = {};
            let allHistory = [];
            let allKnownSkills = new Set(['Lamination', 'Gelcoat', 'Bonding', 'Assembly', 'FitOut', 'Timber', 'Plumbing', 'Fabric', 'Maintain']);

            // Quét qua danh sách đã lọc
            filteredEmployeeList.forEach(emp => {
                // Nếu nhân viên đã có nhật ký đào tạo thật (emp.history), dùng nhật ký này làm nguồn duy nhất
                // cho bảng "Lịch Sử Đào Tạo Mới Nhất" — vì đây là log bất biến, không bị điểm thi lại sau này ghi đè.
                // Chỉ nhân viên chưa từng có log (dữ liệu cũ) mới dùng cách tính tạm từ điểm hiện tại làm dự phòng.
                const hasRealHistory = Array.isArray(emp.history) && emp.history.length > 0;

                const checkStatus = (val) => {
                    if (typeof val === 'object' && val !== null) {
                        let avg = (val.theory + val.practice) / 2;
                        if (avg >= 8) return 'MASTER';
                        if (avg >= 5) return 'ASSISTANT';
                        return 'FAIL';
                    }
                    if (val === 'PASS') return 'MASTER';
                    if (val === 'FAIL') return 'FAIL';
                    return 'N/A';
                };

                const processSkillForHistory = (skillVal, label, dateStr, nameVi, nameEn) => {
                    // Nhân viên đã có nhật ký thật (emp.history) thì TOÀN BỘ số liệu KPI/biểu đồ phải lấy
                    // từ chính nhật ký đó (khối emp.history.forEach bên dưới) — không dùng snapshot điểm
                    // HIỆN TẠI ở đây nữa. Trước đây hàm này vẫn chạy song song cho cả 2 trường hợp, khiến
                    // 1 lượt "Chưa Đạt" đã có trong nhật ký nhưng sau đó được nâng lên "Đạt" hoàn toàn biến
                    // mất khỏi Lượt Đào Tạo/Tỷ Lệ Đạt (chỉ còn đúng 1 điểm mới nhất được đếm), gây ra tình
                    // trạng Lượt Đào Tạo == Tổng Chứng Chỉ == 100% dù bảng lịch sử vẫn hiện rõ dòng Chưa Đạt.
                    if (hasRealHistory) return;

                    let status = checkStatus(skillVal);
                    if (status === 'N/A') return;

                    let dateObj = new Date(0);
                    let formattedDate = 'N/A';
                    if (dateStr && dateStr !== 'N/A' && dateStr !== '') {
                        dateObj = new Date(dateStr);
                        formattedDate = `${dateStr.split('-')[2]}/${dateStr.split('-')[1]}/${dateStr.split('-')[0]}`;
                    }

                    // --- BỘ LỌC THỜI GIAN ---
                    let isWithinTime = true;
                    if (dateObj.getTime() !== new Date(0).getTime()) {
                        if (timeFilter === 'month') isWithinTime = dateObj.getMonth() === currentMonth && dateObj.getFullYear() === currentYear;
                        else if (timeFilter === 'quarter') isWithinTime = Math.floor(dateObj.getMonth() / 3) === currentQuarter && dateObj.getFullYear() === currentYear;
                        else if (timeFilter === 'year') isWithinTime = dateObj.getFullYear() === currentYear;
                    } else {
                        if (timeFilter !== 'all') isWithinTime = false;
                    }

                    if (!isWithinTime) return;

                    totalRecords++;
                    if (status === 'MASTER') {
                        passCount++; // Thợ chính được tính vào Tỷ lệ hoàn thành xuất sắc
                        certCounts[label] = (certCounts[label] || 0) + 1;
                        let lineVal = (emp.line && emp.line.trim() !== '') ? emp.line : (currentLang === 'vi' ? 'Chưa phân chuyền' : 'Unassigned Line');
                        deptCounts[lineVal] = (deptCounts[lineVal] || 0) + 1;
                        empCounts[emp.name] = (empCounts[emp.name] || 0) + 1;
                    } else if (status === 'ASSISTANT') {
                        assistCount++; // Thợ phụ được tách riêng ra màu vàng
                    } else if (status === 'FAIL') {
                        failCount++;
                    }

                    // --- THUẬT TOÁN ĐỘNG: Site A NHÓM CHO BIỂU ĐỒ XU HƯỚNG ---
                    if (dateObj.getTime() !== new Date(0).getTime()) {
                        let groupDate;
                        if (timeFilter === 'month') {
                            // Chọn Tháng -> Bẻ nhỏ ra vẽ biểu đồ theo Ngày
                            groupDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
                        } else if (timeFilter === 'quarter') {
                            // Chọn Quý -> Bẻ nhỏ ra vẽ biểu đồ theo Tuần
                            let d = new Date(dateObj);
                            let day = d.getDay();
                            let diff = d.getDate() - day + (day === 0 ? -6 : 1); // Lấy thứ 2 làm đầu tuần
                            groupDate = new Date(d.getFullYear(), d.getMonth(), diff).getTime();
                        } else {
                            // Chọn Năm/Tất cả -> Vẽ biểu đồ theo Tháng
                            groupDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), 1).getTime();
                        }
                        trendCounts[groupDate] = (trendCounts[groupDate] || 0) + 1;
                    }

                    // Chỉ đẩy vào allHistory khi nhân viên chưa có nhật ký thật (fallback cho dữ liệu cũ),
                    // tránh việc mỗi lần render Dashboard lại "vẽ lại" lịch sử từ điểm hiện tại và xóa mất
                    // kết quả thi trượt/thi lại trước đó.
                    if (!hasRealHistory) {
                        allHistory.push({ dateStr: formattedDate, dateObj: dateObj, name: emp.name, dept: getEmployeeDeptDisplay(emp, true), courseVi: nameVi, courseEn: nameEn, result: status });
                    }
                };

                const skillsMap = [
                    { k: 'lamination', l: 'Lamination', d: 'lamDate', vi: 'Đánh giá Lamination' },
                    { k: 'gelcoat', l: 'Gelcoat', d: 'gelDate', vi: 'Đánh giá Gelcoat' },
                    { k: 'bonding', l: 'Bonding', d: 'bonDate', vi: 'Đánh giá Bonding' },
                    { k: 'assembly', l: 'Assembly', d: 'assDate', vi: 'Đánh giá Assembly' },
                    { k: 'fitout', l: 'FitOut', d: 'fitDate', vi: 'Đánh giá FitOut' },
                    { k: 'timber', l: 'Timber', d: 'timDate', vi: 'Đánh giá Timber' },
                    { k: 'plumbing', l: 'Plumbing', d: 'pluDate', vi: 'Đánh giá Plumbing' },
                    { k: 'fabric', l: 'Fabric', d: 'fabDate', vi: 'Đánh giá Fabric' },
                    { k: 'maintenance', l: 'Maintain', d: 'maiDate', vi: 'Đánh giá Maintenance' }
                ];

                skillsMap.forEach(sk => processSkillForHistory(emp[sk.k], sk.l, emp[sk.d], sk.vi, sk.l + ' Assessment'));

                if (emp.customSkills) {
                    emp.customSkills.forEach(cs => {
                        // Dùng tên hiển thị đã chuẩn hoá theo quy trình WI (nếu có liên kết) làm nhãn gộp
                        // nhóm, để cùng 1 kỹ năng nhập bằng VI hoặc EN không bị tách thành 2 môn khác nhau.
                        const displayLabel = getSkillDisplayLabel(cs);
                        allKnownSkills.add(displayLabel);
                        processSkillForHistory(cs.val, displayLabel, cs.date, 'Đánh giá ' + displayLabel, displayLabel + ' Assessment')
                    });
                }

                // --- LỊCH SỬ ĐÀO TẠO THỰC TẾ (log bất biến từng lần thi) + ĐẾM SỐ LƯỢT ĐÀO TẠO LẠI (RETRAIN) ---
                const seenHistoryKeys = new Set();
                if (Array.isArray(emp.history)) {
                    emp.history.forEach(h => {
                        if (!h || !h.date) return;

                        // Một số bản ghi cũ bị lưu trùng lặp y hệt (cùng ngày + cùng tên khoá + cùng kết
                        // quả) do lỗi gửi lặp khi lưu trước đây (VD bấm Lưu nhiều lần/mạng lag rồi thử
                        // lại) — chỉ tính 1 lần cho đúng số liệu thật, tránh 1 lượt đào tạo lại DUY NHẤT
                        // bị đếm thành nhiều "chứng chỉ"/"lượt đào tạo" giả (đã xác nhận đúng lỗi thật
                        // gặp phải: 1 nhân viên có 5 dòng lịch sử giống hệt nhau nhưng chỉ 1 lần thi thật).
                        const dedupKey = `${h.date}|${h.courseVi || h.courseEn || ''}|${h.result}`;
                        if (seenHistoryKeys.has(dedupKey)) return;
                        seenHistoryKeys.add(dedupKey);

                        const isRetrainEntry = (h.courseVi && h.courseVi.startsWith('Đào tạo lại:')) || (h.courseEn && h.courseEn.toLowerCase().startsWith('retrain:'));

                        let hDateObj = new Date(0);
                        if (h.date !== 'N/A' && h.date.includes('/')) {
                            const parts = h.date.split('/');
                            if (parts.length === 3) hDateObj = new Date(parts[2], parts[1] - 1, parts[0]);
                        }

                        let isWithinTime = true;
                        if (hDateObj.getTime() !== new Date(0).getTime()) {
                            if (timeFilter === 'month') isWithinTime = hDateObj.getMonth() === currentMonth && hDateObj.getFullYear() === currentYear;
                            else if (timeFilter === 'quarter') isWithinTime = Math.floor(hDateObj.getMonth() / 3) === currentQuarter && hDateObj.getFullYear() === currentYear;
                            else if (timeFilter === 'year') isWithinTime = hDateObj.getFullYear() === currentYear;
                        } else {
                            if (timeFilter !== 'all') isWithinTime = false;
                        }
                        if (!isWithinTime) return;

                        if (isRetrainEntry) retrainCount++;

                        // Chuẩn hoá kết quả cũ ('PASS' của dữ liệu legacy) về đúng 3 mức đang dùng trong Dashboard
                        let normResult = h.result === 'PASS' ? 'MASTER' : h.result;
                        if (normResult === 'MASTER' || normResult === 'ASSISTANT' || normResult === 'FAIL') {
                            allHistory.push({
                                dateStr: h.date,
                                dateObj: hDateObj,
                                name: emp.name,
                                dept: getEmployeeDeptDisplay(emp, true),
                                courseVi: h.courseVi || h.courseEn || '',
                                courseEn: h.courseEn || h.courseVi || '',
                                result: normResult
                            });

                            // Đếm KPI/biểu đồ trực tiếp từ TỪNG DÒNG nhật ký thật (mỗi lần thi 1 dòng riêng,
                            // kể cả các lần Chưa Đạt/Đào tạo lại trước đó) — thay vì chỉ đếm điểm HIỆN TẠI
                            // (xem lý do ở processSkillForHistory phía trên), để Lượt Đào Tạo/Tỷ Lệ Đạt phản
                            // ánh đúng toàn bộ số lượt thi thật sự đã diễn ra trong khoảng thời gian đang lọc.
                            totalRecords++;
                            if (normResult === 'MASTER') {
                                passCount++;
                                const skillLabel = _dashExtractSkillLabel(h.courseVi || h.courseEn);
                                certCounts[skillLabel] = (certCounts[skillLabel] || 0) + 1;
                                if (h.courseEn && !_dashSkillEn[skillLabel]) {
                                    // Bỏ qua bản ghi có courseEn thực chất là tiếng Việt (có dấu) — chờ bản ghi tiếng Anh thật
                                    const en = _dashExtractSkillLabelEn(h.courseEn);
                                    if (en && !/[^\u0000-\u007F]/.test(en)) _dashSkillEn[skillLabel] = en;
                                }
                                let lineVal = (emp.line && emp.line.trim() !== '') ? emp.line : (currentLang === 'vi' ? 'Chưa phân chuyền' : 'Unassigned Line');
                                deptCounts[lineVal] = (deptCounts[lineVal] || 0) + 1;
                                const empSkillKey = emp.name + '|' + skillLabel;
                                if (!empSkillSeen.has(empSkillKey) && _dashFirstAttemptInPeriod(emp, skillLabel, _inPeriod)) {
                                    empSkillSeen.add(empSkillKey);
                                    empCounts[emp.name] = (empCounts[emp.name] || 0) + 1;
                                }
                            } else if (normResult === 'ASSISTANT') {
                                assistCount++;
                            } else if (normResult === 'FAIL') {
                                failCount++;
                            }

                            if (hDateObj.getTime() !== new Date(0).getTime()) {
                                let groupDate;
                                if (timeFilter === 'month') {
                                    groupDate = new Date(hDateObj.getFullYear(), hDateObj.getMonth(), hDateObj.getDate()).getTime();
                                } else if (timeFilter === 'quarter') {
                                    let d = new Date(hDateObj);
                                    let day = d.getDay();
                                    let diff = d.getDate() - day + (day === 0 ? -6 : 1);
                                    groupDate = new Date(d.getFullYear(), d.getMonth(), diff).getTime();
                                } else {
                                    groupDate = new Date(hDateObj.getFullYear(), hDateObj.getMonth(), 1).getTime();
                                }
                                trendCounts[groupDate] = (trendCounts[groupDate] || 0) + 1;
                            }
                        }
                    });
                }
            });

            let passRate = totalRecords > 0 ? Math.round((passCount / totalRecords) * 100) : 0;
            allHistory.sort((a, b) => b.dateObj - a.dateObj);

            // --- TRÍCH XUẤT TRỤC TỌA ĐỘ CHO BIỂU ĐỒ XU HƯỚNG ---
            const sortedTimestamps = Object.keys(trendCounts).map(Number).sort((a, b) => a - b);
            const trendLabels = sortedTimestamps.map(ts => {
                let d = new Date(ts);
                if (timeFilter === 'month') {
                    return `${("0" + d.getDate()).slice(-2)}/${("0" + (d.getMonth() + 1)).slice(-2)}`; // VD: 15/06
                } else if (timeFilter === 'quarter') {
                    const weekPrefix = currentLang === 'vi' ? 'Tuần' : 'Week';
                    return `${weekPrefix} ${("0" + d.getDate()).slice(-2)}/${("0" + (d.getMonth() + 1)).slice(-2)}`; // VD: Tuần 08/06 / Week 08/06
                } else {
                    return `${("0" + (d.getMonth() + 1)).slice(-2)}/${d.getFullYear()}`; // VD: 06/2026
                }
            });
            const trendValues = sortedTimestamps.map(ts => trendCounts[ts]);
            const trendData = { labels: trendLabels, data: trendValues };

            const sortedDepts = Object.keys(deptCounts).sort((a, b) => deptCounts[b] - deptCounts[a]).slice(0, 5);
            const deptData = { labels: sortedDepts, data: sortedDepts.map(d => deptCounts[d]) };

            // --- ĐIỂM NHẤN (HIGHLIGHTS): chuyền/kỹ năng/nhân viên dẫn đầu trong kỳ lọc hiện tại,
            // suy ra trực tiếp từ deptCounts/certCounts/empCounts đã tính ở trên, không phát sinh số liệu mới.
            const topLineName = sortedDepts[0];
            const topLine = _dashTopEntry(deptCounts, sortedDepts);

            const sortedSkillNames = Object.keys(certCounts).sort((a, b) => certCounts[b] - certCounts[a]);
            const topSkill = _dashTopEntry(certCounts, sortedSkillNames, n => (currentLang === 'en' && _dashSkillEn[n]) ? _dashSkillEn[n] : n);

            const sortedEmpNames = Object.keys(empCounts).sort((a, b) => empCounts[b] - empCounts[a]);
            const topEmployee = _dashTopEntry(empCounts, sortedEmpNames);

            // ĐÃ SỬA: Bổ sung biến assistCount, retrainCount vào danh sách trả về
            return { totalStaff, totalRecords, passCount, assistCount, failCount, retrainCount, passRate, certCounts, allHistory, trendData, deptData, allKnownSkills: Array.from(allKnownSkills), topLine, topSkill, topEmployee };
        }

        // Hiệu ứng đếm số chạy từ 0 lên giá trị thật cho các thẻ KPI — tôn trọng prefers-reduced-motion
        // bằng cách gán thẳng giá trị cuối, không chạy animation.
        function animateCountUp(el, target, opts) {
            if (!el) return;
            opts = opts || {};
            const suffix = opts.suffix || '';
            const duration = opts.duration || 800;
            const finalText = (target || 0) + suffix;
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (prefersReduced || !target) { el.textContent = finalText; return; }
            const startTime = performance.now();
            function tick(now) {
                const progress = Math.min((now - startTime) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = Math.round(target * eased) + suffix;
                if (progress < 1) requestAnimationFrame(tick);
                else el.textContent = finalText;
            }
            requestAnimationFrame(tick);
        }

        // Đổ dữ liệu thật vào 1 thẻ "Điểm Nhấn" (chuyền/kỹ năng/nhân viên dẫn đầu), hiện trạng thái
        // "Chưa có dữ liệu" khi kỳ lọc hiện tại chưa có bản ghi nào đạt Thợ Chính.
        function setDashHighlight(nameElId, countElId, entry, isVi, unitVi, unitEn) {
            const nameEl = document.getElementById(nameElId);
            const countEl = document.getElementById(countElId);
            if (!nameEl || !countEl) return;
            if (entry && entry.name && entry.count > 0) {
                nameEl.textContent = entry.name;
                nameEl.title = entry.title || entry.name;
                countEl.textContent = isVi ? `${entry.count} ${unitVi}` : `${entry.count} ${unitEn}`;
            } else {
                nameEl.textContent = isVi ? 'Chưa có dữ liệu' : 'No data yet';
                countEl.textContent = '';
            }
        }

        // Điền danh sách năm cho các dropdown Quý/Năm cụ thể (chỉ điền 1 lần — nếu đã có option rồi thì
        // giữ nguyên lựa chọn hiện tại của người dùng, tránh việc mở lại Dashboard/đổi bộ lọc khác lại
        // vô tình nhảy về năm hiện tại).
        function _dashPopulateYearOptions(selectEl, defaultYear) {
            if (!selectEl || selectEl.options.length > 0) return;
            const nowY = new Date().getFullYear();
            for (let y = nowY - 3; y <= nowY + 1; y++) {
                const opt = document.createElement('option');
                opt.value = String(y);
                opt.textContent = String(y);
                selectEl.appendChild(opt);
            }
            selectEl.value = String(defaultYear);
        }

        // Bấm đổi loại khoảng thời gian (Toàn thời gian/Theo Tháng/Theo Quý/Theo Năm): hiện đúng bộ chọn
        // cụ thể tương ứng (Tháng cụ thể / Quý+Năm cụ thể / Năm cụ thể) để xem đúng dữ liệu của khoảng
        // thời gian đó, thay vì trước đây luôn cố định là tháng/quý/năm HIỆN TẠI, không chọn được tháng
        // khác (VD đang ở tháng 9 nhưng muốn xem lại tháng 8).
        function handleDashTimeFilterTypeChange() {
            const type = document.getElementById('dashTimeFilter').value;
            const monthEl = document.getElementById('dashMonthValue');
            const qEl = document.getElementById('dashQuarterValue');
            const qYearEl = document.getElementById('dashQuarterYearValue');
            const yearEl = document.getElementById('dashYearOnlyValue');
            const now = new Date();

            [monthEl, qEl, qYearEl, yearEl].forEach(el => el && el.classList.add('hidden'));
            _dashPopulateYearOptions(qYearEl, now.getFullYear());
            _dashPopulateYearOptions(yearEl, now.getFullYear());

            if (type === 'month') {
                if (monthEl) {
                    if (!monthEl.value) monthEl.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                    monthEl.classList.remove('hidden');
                }
            } else if (type === 'quarter') {
                if (qEl) {
                    if (!qEl.value) qEl.value = String(Math.floor(now.getMonth() / 3) + 1);
                    qEl.classList.remove('hidden');
                }
                if (qYearEl) qYearEl.classList.remove('hidden');
            } else if (type === 'year') {
                if (yearEl) yearEl.classList.remove('hidden');
            }

            openDashboardModal();
        }

        // Nhãn mô tả khoảng thời gian đang xem (dùng cho bản in + có thể tái sử dụng nơi khác) — luôn
        // phản ánh đúng Tháng/Quý/Năm CỤ THỂ đang chọn, không còn ghi chung chung "Tháng này/Quý này".
        function getDashPeriodLabel() {
            const isVi = currentLang === 'vi';
            const type = document.getElementById('dashTimeFilter')?.value || 'all';
            if (type === 'month') {
                const val = document.getElementById('dashMonthValue')?.value || '';
                const [y, m] = val.split('-');
                if (y && m) return isVi ? `Tháng ${parseInt(m, 10)}/${y}` : `Month ${parseInt(m, 10)}/${y}`;
                return isVi ? 'Theo Tháng' : 'By Month';
            }
            if (type === 'quarter') {
                const q = document.getElementById('dashQuarterValue')?.value || '';
                const y = document.getElementById('dashQuarterYearValue')?.value || '';
                if (q && y) return isVi ? `Quý ${q}/${y}` : `Q${q} ${y}`;
                return isVi ? 'Theo Quý' : 'By Quarter';
            }
            if (type === 'year') {
                const y = document.getElementById('dashYearOnlyValue')?.value || '';
                if (y) return isVi ? `Năm ${y}` : `Year ${y}`;
                return isVi ? 'Theo Năm' : 'By Year';
            }
            return isVi ? 'Toàn thời gian' : 'All Time';
        }

        function openDashboardModal() {
            document.getElementById('trainingDashboardModal').classList.remove('hidden');
            trackAcmeAction("VIEW_DASHBOARD", "Mở Dashboard Tổng");
            document.getElementById('dash-ai-content').classList.add('hidden'); // Ẩn AI lúc mới mở

            // === THÊM MỚI: TỰ ĐỘNG ĐIỀN DANH SÁCH LINE VÀO DROPDOWN ===
            const lineFilterEl = document.getElementById('dashLineFilter');
            if (lineFilterEl) {
                const currentLineSelection = lineFilterEl.value; // Giữ lại giá trị đang chọn
                // Lấy danh sách các line không trùng lặp
                const lines = [...new Set(employeeList.map(e => e.line).filter(l => l && l.trim() !== ''))];

                let lineOptionsHtml = `<option value="all">${currentLang === 'vi' ? 'Tất cả các chuyền' : 'All Lines'}</option>`;
                lines.forEach(line => {
                    lineOptionsHtml += `<option value="${line}">${line}</option>`;
                });

                lineFilterEl.innerHTML = lineOptionsHtml;
                lineFilterEl.value = currentLineSelection || 'all'; // Phục hồi giá trị
            }
            // ==========================================================

            const data = calculateDashboardData(); // Gọi hàm tính toán sau khi đã set filter
            let totalCerts = Object.values(data.certCounts).reduce((a, b) => a + b, 0);

            // ... (Giữ nguyên toàn bộ phần code bên dưới của hàm này: gán số lượng KPI, init chart, history table...)
            const isVi = currentLang === 'vi';
            animateCountUp(document.getElementById('dash-total-staff'), data.totalStaff);
            animateCountUp(document.getElementById('dash-total-trainings'), data.totalRecords);
            animateCountUp(document.getElementById('dash-total-certs'), totalCerts);
            animateCountUp(document.getElementById('dash-pass-rate'), data.passRate, { suffix: '%' });
            animateCountUp(document.getElementById('dash-retrain-count'), data.retrainCount);

            setDashHighlight('dash-highlight-line-name', 'dash-highlight-line-count', data.topLine, isVi, 'chứng chỉ', 'certs');
            setDashHighlight('dash-highlight-skill-name', 'dash-highlight-skill-count', data.topSkill, isVi, 'lượt cấp chứng chỉ', 'certs issued');
            setDashHighlight('dash-highlight-employee-name', 'dash-highlight-employee-count', data.topEmployee, isVi, 'chứng chỉ Thợ Chính', 'MASTER certs');

            const aiSubtitleEl = document.getElementById('dash-ai-subtitle');
            if (aiSubtitleEl) {
                aiSubtitleEl.textContent = currentLang === 'en'
                    ? `Cross-references ${data.totalRecords} training records · ${totalCerts} certificates · ${data.totalStaff} staff profiles`
                    : `Đối chiếu ${data.totalRecords} lượt đào tạo · ${totalCerts} chứng chỉ · ${data.totalStaff} hồ sơ nhân sự`;
            }

            initDashboardCharts(data);

            const tbody = document.getElementById('dash-history-table');
            tbody.innerHTML = data.allHistory.map(h => {
                let badge = 'bg-slate-100 text-slate-700';
                let displayResult = h.result;

                if (h.result === 'MASTER') { badge = 'bg-emerald-100 text-emerald-700'; displayResult = isVi ? 'THỢ CHÍNH' : 'MASTER'; }
                else if (h.result === 'ASSISTANT') { badge = 'bg-amber-100 text-amber-700'; displayResult = isVi ? 'THỢ PHỤ' : 'ASSISTANT'; }
                else if (h.result === 'FAIL') { badge = 'bg-rose-100 text-rose-700'; displayResult = isVi ? 'CHƯA ĐẠT' : 'FAIL'; }

                return `
            <tr class="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                <td class="p-3 text-slate-500">${h.dateStr}</td>
                <td class="p-3 font-bold text-slate-800">${h.name}</td>
                <td class="p-3 text-slate-600">${h.dept}</td>
                <td class="p-3 font-medium text-acme-blue">${isVi ? h.courseVi : h.courseEn}</td>
                <td class="p-3 text-center"><span class="px-2 py-1 rounded text-[10px] font-black uppercase ${badge}">${displayResult}</span></td>
            </tr>
        `;
            }).join('');

            // Hiệu ứng "nở ra" theo tầng cho thẻ KPI/Điểm Nhấn/biểu đồ mỗi lần mở lại Dashboard
            // (đổi bộ lọc cũng gọi lại openDashboardModal) — tôn trọng prefers-reduced-motion.
            const prefersReducedDash = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const dashRevealNodes = document.querySelectorAll('#trainingDashboardModal [data-dash-reveal]');
            if (prefersReducedDash) {
                dashRevealNodes.forEach(el => el.classList.remove('opacity-0', 'translate-y-2'));
            } else {
                dashRevealNodes.forEach(el => el.classList.add('opacity-0', 'translate-y-2'));
                dashRevealNodes.forEach((el, i) => {
                    setTimeout(() => el.classList.remove('opacity-0', 'translate-y-2'), 60 + i * 45);
                });
            }

            lucide.createIcons();
        }

        function closeDashboardModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('trainingDashboardModal').classList.add('hidden');
            }
        }

        // Tạo gradient dọc dùng chung cho vùng tô của line chart / cột bar chart — giúp biểu đồ trông
        // sâu/"cao cấp" hơn thay vì màu phẳng 1 khối như trước.
        function _dashVGradient(ctx, chartArea, colorTopRGBA, colorBottomRGBA) {
            if (!chartArea) return colorTopRGBA;
            const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0, colorTopRGBA);
            gradient.addColorStop(1, colorBottomRGBA);
            return gradient;
        }

        // Đổ bóng mềm phía sau cột/đường — bật ngay trước khi vẽ dataset, tắt lại ngay sau đó (không thì
        // bóng sẽ dính luôn vào chữ/lưới được vẽ sau). Đây là lớp hiệu ứng "premium" dùng chung cho cả
        // 3 biểu đồ cột/đường bên dưới.
        const _dashSoftShadowPlugin = {
            id: 'dashSoftShadow',
            beforeDatasetDraw(chart, args) {
                const meta = args.meta;
                if (meta.type !== 'bar' && meta.type !== 'line') return;
                const ctx = chart.ctx;
                ctx.save();
                ctx.shadowColor = 'rgba(15, 23, 42, 0.16)';
                ctx.shadowBlur = 10;
                ctx.shadowOffsetY = 4;
            },
            afterDatasetDraw(chart) {
                chart.ctx.restore();
            }
        };

        // Tooltip tối, bo góc, dùng chung cho mọi biểu đồ để đồng bộ phong cách thay vì mỗi biểu đồ 1 kiểu.
        const _dashTooltipBase = {
            backgroundColor: 'rgba(15, 23, 42, 0.92)',
            titleFont: { size: 12, family: 'Inter', weight: 'bold' },
            bodyFont: { size: 12, family: 'Inter', weight: 'bold' },
            padding: 10,
            cornerRadius: 10,
            displayColors: false,
            titleColor: '#e2e8f0',
            bodyColor: '#f8fafc'
        };

        function initDashboardCharts(data) {
            const isVi = currentLang === 'vi'; // ĐÃ SỬA: Chỉ giữ lại 1 dòng khai báo duy nhất ở đây
            Chart.defaults.font.family = 'Inter';
            Chart.defaults.color = '#64748b';

            // 1. Biểu đồ Tỷ lệ Đạt/Trượt (Doughnut) - GIAO DIỆN KỸ THUẬT HIỆN ĐẠI
            if (passFailChartInst) passFailChartInst.destroy();

            // Plugin viết chữ % linh động ở giữa biểu đồ
            const dashCenterTextPlugin = {
                id: 'dashCenterText',
                beforeDraw: function (chart) {
                    if (chart.config.type !== 'doughnut') return;
                    var width = chart.width, height = chart.height, ctx = chart.ctx;
                    ctx.restore();

                    var fontSize = (height / 100).toFixed(2);
                    ctx.font = "900 " + fontSize + "em Inter, sans-serif";
                    ctx.textBaseline = "middle";

                    // Tự động đổi màu chữ theo % tỷ lệ đạt
                    if (data.passRate >= 70) ctx.fillStyle = "#10b981";
                    else if (data.passRate >= 40) ctx.fillStyle = "#f59e0b";
                    else ctx.fillStyle = "#f43f5e";

                    var text = data.passRate + "%",
                        textX = Math.round((width - ctx.measureText(text).width) / 2),
                        textY = height / 2 - 5;

                    ctx.fillText(text, textX, textY);

                    ctx.font = "bold " + (fontSize / 3.5).toFixed(2) + "em Inter, sans-serif";
                    ctx.fillStyle = "#64748b";
                    var text2 = currentLang === 'en' ? "PASS RATE" : "TỶ LỆ ĐẠT",
                        text2X = Math.round((width - ctx.measureText(text2).width) / 2),
                        text2Y = height / 2 + (height * 0.18);
                    ctx.fillText(text2, text2X, text2Y);
                    ctx.save();
                }
            };

            passFailChartInst = new Chart(document.getElementById('passFailChart'), {
                type: 'doughnut',
                data: {
                    labels: [isVi ? 'THỢ CHÍNH (>=8)' : 'MASTER', isVi ? 'THỢ PHỤ (5-7.9)' : 'ASSISTANT', isVi ? 'CHƯA ĐẠT (<5)' : 'FAIL'],
                    datasets: [{
                        data: [data.passCount, data.assistCount, data.failCount],
                        backgroundColor: ['#10b981', '#f59e0b', '#f43f5e'],
                        hoverBackgroundColor: ['#059669', '#d97706', '#e11d48'],
                        borderWidth: 3,
                        borderColor: '#ffffff',
                        borderRadius: 6,
                        spacing: 3,
                        cutout: '75%',
                        hoverOffset: 10
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { font: { size: 11, family: 'Inter', weight: 'bold' }, padding: 15, usePointStyle: true, pointStyle: 'circle' } },
                        tooltip: {
                            ..._dashTooltipBase,
                            displayColors: true,
                            callbacks: {
                                label: function (context) {
                                    let label = context.label || '';
                                    let value = context.parsed || 0;
                                    let total = context.dataset.data.reduce((a, b) => a + b, 0);
                                    let percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                    return ` ${label}: ${value} lượt (${percentage}%)`;
                                }
                            }
                        }
                    },
                    animation: {
                        animateScale: true,
                        animateRotate: true,
                        duration: 1100,
                        easing: 'easeOutQuart'
                    }
                },
                plugins: [dashCenterTextPlugin]
            });

            // 2. Biểu đồ Xu hướng đào tạo (Line) — gradient đổ bóng dưới đường, điểm mốc nổi bật, hiệu
            // ứng "mọc lên" từ trục 0 thay vì chỉ hiện phẳng.
            if (trendLineChartInst) trendLineChartInst.destroy();
            trendLineChartInst = new Chart(document.getElementById('trendLineChart'), {
                type: 'line',
                data: {
                    labels: data.trendData.labels,
                    datasets: [{
                        label: isVi ? 'Lượt đánh giá' : 'Assessments',
                        data: data.trendData.data,
                        borderColor: '#3b82f6',
                        backgroundColor: (ctx) => _dashVGradient(ctx.chart.ctx, ctx.chart.chartArea, 'rgba(59, 130, 246, 0.32)', 'rgba(59, 130, 246, 0.02)'),
                        borderWidth: 3,
                        tension: 0.42,
                        fill: true,
                        pointRadius: 4,
                        pointHoverRadius: 7,
                        pointBackgroundColor: '#ffffff',
                        pointBorderColor: '#3b82f6',
                        pointBorderWidth: 2.5,
                        pointHoverBackgroundColor: '#3b82f6',
                        pointHoverBorderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { intersect: false, mode: 'index' },
                    plugins: {
                        legend: { display: false },
                        tooltip: { ..._dashTooltipBase, callbacks: { label: (ctx) => ` ${ctx.parsed.y} ${isVi ? 'lượt' : 'entries'}` } }
                    },
                    scales: {
                        y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: 'rgba(148, 163, 184, 0.15)' }, border: { display: false } },
                        x: { grid: { display: false }, border: { display: false } }
                    },
                    animations: {
                        y: { easing: 'easeOutQuart', duration: 900, from: (ctx) => ctx.chart.scales.y.getPixelForValue(0) },
                        x: { duration: 0 }
                    }
                },
                plugins: [_dashSoftShadowPlugin]
            });

            // 3. Biểu đồ Số chứng chỉ theo môn (Bar) — cột gradient, bo góc trên, mọc lên tuần tự từng cột.
            if (skillsBarChartInst) skillsBarChartInst.destroy();
            skillsBarChartInst = new Chart(document.getElementById('skillsBarChart'), {
                type: 'bar',
                data: {
                    labels: Object.keys(data.certCounts).map(k => (currentLang === 'en' && _dashSkillEn[k]) ? _dashSkillEn[k] : k),
                    datasets: [{
                        label: isVi ? 'Chứng chỉ' : 'Certificates',
                        data: Object.values(data.certCounts),
                        backgroundColor: (ctx) => _dashVGradient(ctx.chart.ctx, ctx.chart.chartArea, '#38bdf8', '#0284c7'),
                        hoverBackgroundColor: '#0369a1',
                        borderRadius: { topLeft: 8, topRight: 8, bottomLeft: 0, bottomRight: 0 },
                        borderSkipped: false,
                        maxBarThickness: 46
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: { ..._dashTooltipBase, callbacks: { label: (ctx) => ` ${ctx.parsed.y} ${isVi ? 'chứng chỉ' : 'certs'}` } }
                    },
                    scales: {
                        y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: 'rgba(148, 163, 184, 0.15)' }, border: { display: false } },
                        x: { ticks: { maxRotation: 45, minRotation: 45, font: { size: 9 }, callback: function (v) { const l = String(this.getLabelForValue(v)); return l.length > 24 ? l.slice(0, 23) + '…' : l; } }, grid: { display: false }, border: { display: false } }
                    },
                    animation: { duration: 700, easing: 'easeOutQuart', delay: (ctx) => ctx.type === 'data' ? ctx.dataIndex * 90 : 0 }
                },
                plugins: [_dashSoftShadowPlugin]
            });

            // 4. Biểu đồ Bộ phận xuất sắc (Horizontal Bar) — cùng ngôn ngữ thiết kế với biểu đồ 3.
            if (deptBarChartInst) deptBarChartInst.destroy();
            deptBarChartInst = new Chart(document.getElementById('deptBarChart'), {
                type: 'bar',
                data: {
                    labels: data.deptData.labels,
                    datasets: [{
                        label: isVi ? 'Số chứng chỉ' : 'Certificates',
                        data: data.deptData.data,
                        backgroundColor: (ctx) => {
                            if (!ctx.chart.chartArea) return '#8b5cf6';
                            const g = ctx.chart.ctx.createLinearGradient(ctx.chart.chartArea.left, 0, ctx.chart.chartArea.right, 0);
                            g.addColorStop(0, '#a78bfa'); g.addColorStop(1, '#7c3aed');
                            return g;
                        },
                        hoverBackgroundColor: '#6d28d9',
                        borderRadius: { topLeft: 0, topRight: 8, bottomLeft: 0, bottomRight: 8 },
                        borderSkipped: false,
                        maxBarThickness: 28
                    }]
                },
                options: {
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: { ..._dashTooltipBase, callbacks: { label: (ctx) => ` ${ctx.parsed.x} ${isVi ? 'chứng chỉ' : 'certs'}` } }
                    },
                    scales: {
                        x: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: 'rgba(148, 163, 184, 0.15)' }, border: { display: false } },
                        y: { ticks: { font: { size: 10 } }, grid: { display: false }, border: { display: false } }
                    },
                    animation: { duration: 700, easing: 'easeOutQuart', delay: (ctx) => ctx.type === 'data' ? ctx.dataIndex * 110 : 0 }
                },
                plugins: [_dashSoftShadowPlugin]
            });
        }

        function analyzeTrainingDataAI() {
            // Hiệu ứng "đang phân tích" trên nút bấm trước khi render kết quả — thuần cosmetic,
            // không ảnh hưởng logic tính toán bên dưới (chạy sau setTimeout ngắn).
            const isEnLoading = currentLang === 'en';
            const btn = document.getElementById('dashAiActivateBtn');
            const btnIcon = document.getElementById('dashAiActivateIcon');
            const btnLabel = document.getElementById('dashAiActivateLabel');
            if (btn) {
                btn.disabled = true;
                btn.classList.add('opacity-80', 'cursor-wait');
            }
            if (btnIcon) { btnIcon.setAttribute('data-lucide', 'loader-2'); btnIcon.classList.add('animate-spin'); }
            if (btnLabel) btnLabel.textContent = isEnLoading ? 'Analyzing…' : 'Đang phân tích…';
            if (window.lucide) lucide.createIcons();

            setTimeout(runAiAnalysis, 650);
        }

        function runAiAnalysis() {
            const data = calculateDashboardData();
            const aiBox = document.getElementById('dash-ai-content');
            const isEn = currentLang === 'en';

            const allSkills = data.allKnownSkills || ['Lamination', 'Gelcoat', 'Bonding', 'Assembly', 'FitOut', 'Timber', 'Plumbing', 'Fabric', 'Maintain'];
            let skillStats = {};
            allSkills.forEach(sk => skillStats[sk] = 0);

            for (const [skill, count] of Object.entries(data.certCounts)) {
                skillStats[skill] = count;
            }

            let maxCount = -1; let minCount = 9999;
            for (const count of Object.values(skillStats)) {
                if (count > maxCount) maxCount = count;
                if (count < minCount) minCount = count;
            }

            let maxSkills = []; let minSkills = [];
            for (const [skill, count] of Object.entries(skillStats)) {
                if (count === maxCount) maxSkills.push(skill);
                if (count === minCount && count < maxCount) minSkills.push(skill);
            }

            const maxSkillStr = maxSkills.length > 0 ? maxSkills.join(', ') : (isEn ? 'None' : 'Chưa có');
            const minSkillStr = minSkills.length > 0 ? minSkills.join(', ') : (isEn ? 'None' : 'Không có');

            let passRateText = data.passRate >= 75 ? (isEn ? 'Healthy' : 'Tối Ưu') : (data.passRate >= 50 ? (isEn ? 'Needs Focus' : 'Cần Lưu Ý') : (isEn ? 'Critical' : 'Báo Động'));
            let passRateColor = data.passRate >= 75 ? 'text-emerald-600' : (data.passRate >= 50 ? 'text-amber-600' : 'text-rose-600');

            // =========================================================================
            // THUẬT TOÁN AI MANAGER PRO: PHÂN TÍCH ĐA CHIỀU & BIẾN THIÊN NGÔN NGỮ
            // =========================================================================

            // Hàm Helper để bốc ngẫu nhiên câu từ (Tránh rập khuôn)
            const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

            let executiveSummary = "";
            let summaryTone = 'good'; // 'good' | 'warning' | 'critical' — điều khiển màu khung tóm tắt
            let cardsVi = []; let cardsEn = []; // { sev, badgeVi, badgeEn, tagVi, tagEn, html }

            if (data.totalRecords === 0) {
                aiBox.innerHTML = `
                    <div class="flex items-start gap-3 bg-rose-50 border border-rose-200 rounded-xl p-4">
                        <i data-lucide="alert-triangle" class="w-5 h-5 text-rose-600 shrink-0 mt-0.5"></i>
                        <p class="text-xs font-semibold text-rose-800 leading-relaxed">
                            ${isEn
                        ? `System anomaly: zero assessment records detected in the selected timeframe. Immediate HR audit required to enforce training compliance.`
                        : `Khoảng trống dữ liệu: không ghi nhận bất kỳ hoạt động đánh giá nào trong chu kỳ này. Quản lý cần kích hoạt lại quy trình kiểm tra tay nghề định kỳ ngay lập tức để tránh lỗ hổng tuân thủ.`}
                        </p>
                    </div>
                `;
                aiBox.classList.remove('hidden');
                restoreAiActivateButton(isEn);
                if (window.lucide) lucide.createIcons();
                return;
            } else {

                // --- PHÂN TÍCH NHẬN ĐỊNH SÂU (EXECUTIVE INSIGHT) ---
                if (data.passRate >= 75) {
                    const viInsights = [
                        `Tỷ lệ đạt chuẩn ${data.passRate}% cho thấy sức khỏe đội ngũ đang ở mức lý tưởng. Dòng chảy sản xuất được bảo đảm.`,
                        `Với ${data.passRate}% nhân sự là Thợ Chính, xưởng đang có lực lượng nòng cốt vững chắc. Đã đến lúc tính đến bài toán đào tạo đa nhiệm (Cross-training).`,
                        `Khung năng lực đang duy trì ổn định ở mức ${data.passRate}%. Rủi ro về chất lượng tay nghề hiện ở mức rất thấp.`
                    ];
                    const enInsights = [
                        `A ${data.passRate}% pass rate indicates robust workforce health. Production flow is highly secure.`,
                        `With ${data.passRate}% Master-level staff, operational readiness is optimal. Focus should shift to cross-training for polyvalence.`,
                        `Competency baseline remains stable at ${data.passRate}%. Technical quality risks are currently minimized.`
                    ];
                    executiveSummary = isEn ? pick(enInsights) : pick(viInsights);
                    summaryTone = 'good';

                } else if (data.passRate >= 50) {
                    const viInsights = [
                        `Tỷ lệ đạt ${data.passRate}% phản ánh giai đoạn "quá độ" của đội ngũ. Lỗ hổng kỹ năng đang tập trung ở nhóm cận chuẩn.`,
                        `Hệ thống đang đối mặt với nguy cơ đứt gãy nhẹ khi tỷ lệ Thợ Chính chỉ đạt ${data.passRate}%. Cần rà soát lại phương pháp truyền nghề.`,
                        `Chỉ số Đạt ${data.passRate}% cho thấy sự phân hóa lớn trong xưởng. Phễu đào tạo đang bị nghẽn ở bước chuyển hóa tay nghề thực tế.`
                    ];
                    const enInsights = [
                        `The ${data.passRate}% pass rate reflects a transition phase. Skill gaps are concentrated in the near-competent group.`,
                        `Operational resilience is under mild stress with only ${data.passRate}% Master readiness. OJT methodologies need immediate review.`,
                        `A ${data.passRate}% readiness score highlights a bottleneck in the upskilling pipeline. Practical knowledge transfer is stalling.`
                    ];
                    executiveSummary = isEn ? pick(enInsights) : pick(viInsights);
                    summaryTone = 'warning';

                } else {
                    const viInsights = [
                        `BÁO ĐỘNG ĐỎ: Tỷ lệ đạt ${data.passRate}% đe dọa trực tiếp đến chất lượng và sản lượng. Lỗ hổng nhân sự đang cực kỳ nghiêm trọng.`,
                        `Khủng hoảng năng lực: Chỉ ${data.passRate}% đạt chuẩn cho thấy hệ thống đào tạo đang không hiệu quả hoặc tỷ lệ nghỉ việc quá cao.`,
                        `Nguy cơ tê liệt cục bộ: Với mức chuẩn hóa tay nghề chạm đáy (${data.passRate}%), xưởng cần ban bố tình trạng tập huấn khẩn cấp.`
                    ];
                    const enInsights = [
                        `CRITICAL ALERT: A ${data.passRate}% readiness score directly threatens output quality. Workforce vulnerability is severe.`,
                        `Capacity Crisis: Only ${data.passRate}% meeting standards indicates systemic training failure or high critical turnover.`,
                        `Operational Paralysis Risk: With competency bottoming out at ${data.passRate}%, an emergency factory-wide retraining mandate is required.`
                    ];
                    executiveSummary = isEn ? pick(enInsights) : pick(viInsights);
                    summaryTone = 'critical';
                }

                // --- PHÂN TÍCH NÚT THẮT & CHIẾN LƯỢC HÀNH ĐỘNG (STRATEGIC ACTION) ---
                // Mỗi phát hiện giờ mang theo mức độ nghiêm trọng (sev) + nhãn ngữ cảnh (tag) để hiển thị
                // dạng thẻ xếp hạng thay vì gạch đầu dòng phẳng — dễ quét mắt hơn cho cấp quản trị.

                // 1. Xử lý Nút thắt (Min Skill)
                if (minSkillStr !== 'Không có' && minSkillStr !== 'None') {
                    const bottleneckActionsVi = [
                        `<strong>Tái phân bổ nguồn lực:</strong> Khâu <b>${minSkillStr}</b> đang là "nút thắt cổ chai" (Bottleneck) lớn nhất. Đề nghị luân chuyển gấp thợ từ các khâu khác sang hỗ trợ.`,
                        `<strong>Xử lý rủi ro khâu ${minSkillStr}:</strong> Nguy cơ dồn ứ công việc tại đây là rất cao. Cần mở ngay lớp huấn luyện cấp tốc chuyên sâu cho bộ phận này.`,
                        `<strong>Phá vỡ điểm nghẽn:</strong> Ưu tiên toàn bộ ngân sách và thời gian OJT tuần này để vá lỗ hổng kỹ năng cho môn <b>${minSkillStr}</b>.`
                    ];
                    const bottleneckActionsEn = [
                        `<strong>Resource Reallocation:</strong> <b>${minSkillStr}</b> is the critical operational bottleneck. Immediate cross-departmental deployment is recommended.`,
                        `<strong>Risk Mitigation for ${minSkillStr}:</strong> High risk of WIP (Work in Progress) pile-up. Mandate urgent specialized workshops for this station.`,
                        `<strong>Bottleneck Resolution:</strong> Prioritize all OJT bandwidth this week to close the severe skill gap in <b>${minSkillStr}</b>.`
                    ];
                    cardsVi.push({ sev: 'critical', badge: 'Nghiêm trọng', tag: minSkillStr, html: pick(bottleneckActionsVi) });
                    cardsEn.push({ sev: 'critical', badge: 'Critical', tag: minSkillStr, html: pick(bottleneckActionsEn) });
                }

                // 2. Xử lý nhóm Thợ phụ (Assistant Pool) - Phân tích Mối tương quan
                if (data.assistCount > 0) {
                    if (data.assistCount > (data.totalRecords * 0.3)) { // Nếu Thợ phụ chiếm hơn 30%
                        const highAssistVi = [
                            `<strong>Mở khóa tiềm năng:</strong> Phát hiện có đến <b>${data.assistCount} lượt đánh giá đang kẹt ở mức Thợ Phụ</b>. Đề xuất triển khai mô hình "Mentor - Mentee" (1 kèm 1) để đẩy nhanh nhóm này lên Thợ Chính thay vì tuyển mới.`,
                            `<strong>Tối ưu phễu đào tạo:</strong> Số lượng Thợ Phụ (${data.assistCount}) đang ứ đọng lớn. Nguyên nhân có thể do thiếu thời gian thực hành. Quản lý cần phân quyền cho nhóm này làm các công đoạn khó dưới sự giám sát.`
                        ];
                        const highAssistEn = [
                            `<strong>Unlock Potential:</strong> A massive pool of <b>${data.assistCount} Assistant-level records</b> is stalled. Implement a strict "Mentor-Mentee" 1-on-1 model to accelerate their transition to Masters rather than hiring externally.`,
                            `<strong>Pipeline Optimization:</strong> Assistant backlog (${data.assistCount}) is heavy, likely due to limited hands-on practice. Managers must delegate complex tasks to this group under direct supervision.`
                        ];
                        cardsVi.push({ sev: 'warning', badge: 'Cần chú ý', tag: data.assistCount + ' thợ phụ', html: pick(highAssistVi) });
                        cardsEn.push({ sev: 'warning', badge: 'Attention', tag: data.assistCount + ' assistants', html: pick(highAssistEn) });
                    } else {
                        cardsVi.push({ sev: 'notice', badge: 'Ghi nhận', tag: data.assistCount + ' thợ phụ', html: `<strong>Kèm cặp vi mô:</strong> Giao <b>${data.assistCount} nhân sự Thợ Phụ</b> làm trợ thủ trực tiếp cho các Thợ Chính giỏi nhất để đồng bộ hóa thao tác chuẩn.` });
                        cardsEn.push({ sev: 'notice', badge: 'Note', tag: data.assistCount + ' assistants', html: `<strong>Micro-Mentoring:</strong> Assign the <b>${data.assistCount} Assistants</b> as direct helpers to top-performing Masters to synchronize standard operating procedures.` });
                    }
                }

                // 3. Theo dõi lượt đào tạo lại — trước đây được tính (data.retrainCount) nhưng chưa từng
                // xuất hiện trong nội dung AI, chỉ nằm im trong thẻ KPI phía trên. Đưa vào đây để không lãng phí tín hiệu.
                if (data.retrainCount > 0) {
                    cardsVi.push({ sev: 'warning', badge: 'Cần theo dõi', tag: data.retrainCount + ' lượt', html: `<strong>Theo dõi đào tạo lại:</strong> Ghi nhận <b>${data.retrainCount} lượt đào tạo lại</b> trong kỳ này. Nên rà soát nguyên nhân (phương pháp giảng dạy hay do cá nhân) để tránh lặp lại ở kỳ sau.` });
                    cardsEn.push({ sev: 'warning', badge: 'Monitor', tag: data.retrainCount + ' sessions', html: `<strong>Retrain Monitoring:</strong> <b>${data.retrainCount} retrain session(s)</b> logged this period. Review the root cause (teaching method vs. individual gap) to prevent recurrence.` });
                }

                // 4. Xử lý nhóm Nòng cốt (Max Skill)
                if (maxSkillStr !== 'Chưa có' && maxSkillStr !== 'None' && maxSkillStr !== minSkillStr) {
                    cardsVi.push({ sev: 'opportunity', badge: 'Cơ hội', tag: maxSkillStr, html: `<strong>Tối ưu hóa lực lượng:</strong> Tận dụng nhóm Thợ Chính dư thừa tại khâu <b>${maxSkillStr}</b> để đào tạo đa nhiệm (Cross-train), biến họ thành "Joker" (Thợ cơ động) sẵn sàng cứu net các line khác.` });
                    cardsEn.push({ sev: 'opportunity', badge: 'Opportunity', tag: maxSkillStr, html: `<strong>Workforce Optimization:</strong> Leverage the surplus Masters in <b>${maxSkillStr}</b> for cross-training. Develop them into versatile "Floaters" ready to rescue struggling lines.` });
                }
            }

            const cards = isEn ? cardsEn : cardsVi;
            const sevStyle = {
                critical: { border: 'border-l-rose-500', badgeBg: 'bg-rose-100', badgeText: 'text-rose-700', valText: 'text-rose-600' },
                warning: { border: 'border-l-amber-500', badgeBg: 'bg-amber-100', badgeText: 'text-amber-700', valText: 'text-amber-600' },
                notice: { border: 'border-l-slate-400', badgeBg: 'bg-slate-100', badgeText: 'text-slate-600', valText: 'text-slate-600' },
                opportunity: { border: 'border-l-emerald-500', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-700', valText: 'text-emerald-600' }
            };
            const summaryStyle = {
                good: 'bg-emerald-50 border-emerald-200 text-emerald-900',
                warning: 'bg-amber-50 border-amber-200 text-amber-900',
                critical: 'bg-rose-50 border-rose-200 text-rose-900'
            };

            const cardsHtml = cards.map((c, i) => {
                const st = sevStyle[c.sev] || sevStyle.notice;
                return `
                <div data-reveal class="opacity-0 translate-y-2 transition-all duration-500 ease-out grid grid-cols-1 sm:grid-cols-[104px_1fr] gap-3 bg-white border border-slate-200 ${st.border} border-l-4 rounded-xl p-3.5 shadow-sm">
                    <div class="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-1.5">
                        <span class="text-[9px] font-black uppercase tracking-wide px-2 py-0.5 rounded-full ${st.badgeBg} ${st.badgeText} whitespace-nowrap">${c.badge}</span>
                        <span class="text-[10px] font-mono font-bold text-slate-400">#${i + 1}</span>
                    </div>
                    <div class="text-[11.5px] leading-relaxed text-slate-700">
                        ${c.html}
                        <span class="inline-block mt-1.5 text-[9.5px] font-mono font-bold ${st.valText} bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">${c.tag}</span>
                    </div>
                </div>`;
            }).join('');

            // --- TOÀN CẢNH THEO KHÂU: hiển thị TẤT CẢ khâu (kể cả khâu 0 lượt) thay vì chỉ nêu tên
            // khâu min/max trong text — cho quản trị viên thấy toàn bộ bức tranh chỉ bằng 1 ánh nhìn.
            const coverageChips = allSkills.map(sk => {
                const cnt = skillStats[sk] || 0;
                if (cnt === 0) {
                    return `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border border-dashed border-rose-300 text-rose-500 bg-rose-50/60">${sk} · 0</span>`;
                }
                return `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg border border-emerald-200 text-emerald-700 bg-emerald-50">${sk} · ${cnt}</span>`;
            }).join('');

            const statChip = (labelVi, labelEn, value, extraClass) => `
                <div class="bg-white border border-slate-200 rounded-lg px-3 py-2">
                    <p class="text-[9.5px] font-bold uppercase tracking-wide text-slate-400">${isEn ? labelEn : labelVi}</p>
                    <p class="text-xs font-black mt-0.5 ${extraClass || 'text-slate-800'} truncate" title="${value}">${value}</p>
                </div>`;

            aiBox.innerHTML = `
                <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
                    ${statChip('Lượng dữ liệu phân tích', 'Assessment Volume', data.totalRecords + ' ' + (isEn ? 'records' : 'lượt'))}
                    ${statChip('Lực lượng nòng cốt', 'Core Strength', maxSkillStr, 'text-emerald-600')}
                    ${statChip('Lỗ hổng tay nghề', 'Critical Gap', minSkillStr, 'text-rose-600')}
                    ${statChip('Thợ Phụ chờ nâng cấp', 'Assistants Pending', data.assistCount)}
                    ${statChip('Đào tạo lại', 'Retrain Sessions', data.retrainCount, data.retrainCount > 0 ? 'text-amber-600' : 'text-slate-800')}
                    ${statChip('Đánh giá Hệ thống', 'System Health', passRateText, passRateColor)}
                </div>

                <div class="border rounded-xl p-3.5 mb-4 text-[12px] font-semibold leading-relaxed ${summaryStyle[summaryTone]}">
                    ${executiveSummary}
                </div>

                <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-2">
                    <i data-lucide="list-checks" class="w-3.5 h-3.5"></i> ${isEn ? 'Priority Recommendations' : 'Khuyến Nghị Ưu Tiên Xử Lý'}
                </p>
                <div class="space-y-2.5 mb-4">
                    ${cardsHtml || `<p class="text-[11px] text-slate-400 italic">${isEn ? 'No specific findings this period.' : 'Không có phát hiện đặc biệt trong kỳ này.'}</p>`}
                </div>

                <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-2">
                    <i data-lucide="layout-grid" class="w-3.5 h-3.5"></i> ${isEn ? 'Coverage by Skill' : 'Toàn Cảnh Năng Lực Theo Khâu'}
                </p>
                <div class="flex flex-wrap gap-1.5">
                    ${coverageChips}
                </div>
            `;

            aiBox.classList.remove('hidden');
            restoreAiActivateButton(isEn);

            // Hiệu ứng "nở ra" từng thẻ khuyến nghị theo thứ tự — chỉ chạy khi trình duyệt không yêu cầu
            // giảm chuyển động (prefers-reduced-motion), tôn trọng khả năng tiếp cận.
            const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            const revealNodes = aiBox.querySelectorAll('[data-reveal]');
            if (prefersReduced) {
                revealNodes.forEach(el => el.classList.remove('opacity-0', 'translate-y-2'));
            } else {
                revealNodes.forEach((el, i) => {
                    setTimeout(() => el.classList.remove('opacity-0', 'translate-y-2'), 70 + i * 90);
                });
            }

            if (window.lucide) lucide.createIcons();
        }

        function restoreAiActivateButton(isEn) {
            const btn = document.getElementById('dashAiActivateBtn');
            const btnIcon = document.getElementById('dashAiActivateIcon');
            const btnLabel = document.getElementById('dashAiActivateLabel');
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('opacity-80', 'cursor-wait');
            }
            if (btnIcon) { btnIcon.setAttribute('data-lucide', 'refresh-cw'); btnIcon.classList.remove('animate-spin'); }
            if (btnLabel) btnLabel.textContent = isEn ? 'Re-analyze' : 'Phân Tích Lại';
        }
