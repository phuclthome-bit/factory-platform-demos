/**
 * js/skills-quickentry-admin.js
 * Skill name <-> Work Instruction linking (bilingual lookup), and the Quick Entry admin tool (login, tab switching, add/edit/delete WI/TDS/media/quiz/report/employee/account records).
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // =====================================================================
        // TẢI ẢNH LÊN TRỰC TIẾP TỪ MÁY (thay cho việc phải up lên bên thứ 3 rồi dán
        // link — sự cố i.postimg.cc chết chứng chỉ SSL 9/2026 làm hỏng hàng trăm ảnh
        // cho thấy phụ thuộc bên ngoài rất rủi ro). Ảnh được server tự resize xuống
        // tối đa 1920px cạnh dài + nén JPEG trước khi lưu, tránh phình dữ liệu.
        // =====================================================================
        async function handleQuickEntryImageUpload(inputEl) {
            const file = inputEl.files && inputEl.files[0];
            if (!file) return;
            const targetId = inputEl.dataset.targetInput;
            const targetInput = document.getElementById(targetId);
            const statusEl = inputEl.closest('div').querySelector('.qe-upload-status');
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';

            if (statusEl) {
                statusEl.textContent = isVi ? 'Đang tải lên...' : 'Uploading...';
                statusEl.className = 'qe-upload-status text-xs text-slate-500';
            }

            const formData = new FormData();
            formData.append('file', file);

            try {
                const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls('upload-media-image') : [];
                let result = null;
                let lastErrMsg = '';
                for (const url of urls) {
                    try {
                        const res = await fetch(url, { method: 'POST', body: formData });
                        if (res.ok) {
                            result = await res.json();
                            break;
                        } else {
                            const errBody = await res.json().catch(() => ({}));
                            lastErrMsg = errBody.detail || `HTTP ${res.status}`;
                        }
                    } catch (e) {
                        lastErrMsg = e.message || String(e);
                    }
                }
                if (!result) throw new Error(lastErrMsg || 'Upload failed');

                if (targetInput) {
                    targetInput.value = result.url;
                    targetInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
                if (statusEl) {
                    const kb = Math.round((result.bytes || 0) / 1024);
                    statusEl.textContent = isVi
                        ? `✅ Đã tải lên (${result.width}×${result.height}, ${kb}KB)`
                        : `✅ Uploaded (${result.width}×${result.height}, ${kb}KB)`;
                    statusEl.className = 'qe-upload-status text-xs text-emerald-600 font-medium';
                }
            } catch (e) {
                console.error('Lỗi tải ảnh lên:', e);
                if (statusEl) {
                    statusEl.textContent = isVi ? '❌ Tải lên thất bại, thử lại' : '❌ Upload failed, try again';
                    statusEl.className = 'qe-upload-status text-xs text-rose-600 font-medium';
                }
            } finally {
                inputEl.value = '';
            }
        }

        // =====================================================================
        // Lấy tất cả tên kỹ năng tùy biến đã tồn tại trong dữ liệu
        // =====================================================================
        function getAllCustomSkillLabels() {
            const labelsSet = new Set();
            // Thêm các tên kỹ năng mặc định
            ['Lamination','Gelcoat','Bonding','Assembly','FitOut','Timber','Plumbing','Fabric','Maintenance'].forEach(l => labelsSet.add(l));
            // Thêm các kỹ năng tùy biến từ tất cả nhân viên
            if (Array.isArray(employeeList)) {
                employeeList.forEach(emp => {
                    if (emp && Array.isArray(emp.customSkills)) {
                        emp.customSkills.forEach(cs => { if (cs && cs.label) labelsSet.add(cs.label); });
                    }
                });
            }
            return Array.from(labelsSet).sort();
        }

        // LIÊN KẾT TÊN KỸ NĂNG VỚI QUY TRÌNH HUẤN LUYỆN (WI): quét pdfFiles, tách bỏ mã quy trình
        // (VD: GWI-000) khỏi tên hiển thị để lấy tên kỹ năng song ngữ, đồng thời xây bảng tra cứu
        // window._skillNameLookup để tự động liên kết khi admin gõ/chọn tên kỹ năng trùng với 1 quy trình.
        // Tách riêng khỏi getWiProcedureSkillOptions() để có thể gọi độc lập (VD: khi hiển thị Hồ Sơ
        // Năng Lực của dữ liệu cũ chưa từng mở Công Cụ Quản Trị) mà không cần build lại option list.
        function ensureSkillNameLookup(forceRebuild) {
            if (window._skillNameLookup && !forceRebuild) return window._skillNameLookup;
            window._skillNameLookup = {};
            if (!Array.isArray(pdfFiles)) return window._skillNameLookup;
            pdfFiles.forEach(p => {
                if (!p || (!p.vi && !p.en)) return;
                const codeMatch = (p.vi || p.en || '').match(/^([A-Za-z0-9\-]+)/);
                const code = (p.code || (codeMatch ? codeMatch[1] : '') || '').trim();
                if (!code) return;
                const escCode = code.replace(/[-]/g, '\\-');
                const stripRe = new RegExp('^' + escCode + '[\\s\\-:]*', 'i');
                const labelVi = (p.vi ? p.vi.replace(stripRe, '').trim() : '') || p.vi || '';
                const labelEn = (p.en ? p.en.replace(stripRe, '').trim() : '') || p.en || labelVi;
                if (!labelVi && !labelEn) return;
                const entry = { code: code.toUpperCase(), labelVi, labelEn };
                // Đăng ký khoá tra cứu theo cả 2 ngôn ngữ để nhận diện dù admin gõ tên VI hay EN
                [labelVi, labelEn].forEach(nm => {
                    if (!nm) return;
                    const key = (typeof _normVN === 'function') ? _normVN(nm) : nm.toLowerCase();
                    window._skillNameLookup[key] = entry;
                });
            });
            // Nội dung huấn luyện KHÔNG có WI mà admin đã đặt tên 2 ngôn ngữ trong Lịch Huấn Luyện Tuần (customTopics) cũng là
            // lựa chọn hợp lệ khi nhập kỹ năng cho nhân viên: tự điền tên Việt/Anh giống một quy trình WI (không có mã).
            try {
                const sched = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : null;
                ((sched && sched.dailySchedules) || []).forEach(d => {
                    (d && Array.isArray(d.customTopics) ? d.customTopics : []).forEach(t => {
                        if (!t) return;
                        const vi = String(t.vi || t.en || '').trim(), en = String(t.en || t.vi || '').trim();
                        if (!vi && !en) return;
                        const entry = { code: '', labelVi: vi, labelEn: en, custom: true };
                        [vi, en].forEach(nm => {
                            if (!nm) return;
                            const key = (typeof _normVN === 'function') ? _normVN(nm) : nm.toLowerCase();
                            if (!window._skillNameLookup[key]) window._skillNameLookup[key] = entry; // không đè lên quy trình WI trùng tên
                        });
                    });
                });
            } catch (e) { }
            return window._skillNameLookup;
        }

        function getWiProcedureSkillOptions() {
            const options = [];
            const lookup = ensureSkillNameLookup(true);
            const seen = new Set();
            Object.values(lookup).forEach(entry => {
                const _id = entry.code || ('custom:' + entry.labelVi + '|' + entry.labelEn); // nội dung tự đặt không có mã
                if (seen.has(_id)) return;
                seen.add(_id);
                const bareName = (typeof currentLang !== 'undefined' && currentLang === 'en') ? (entry.labelEn || entry.labelVi) : (entry.labelVi || entry.labelEn);
                if (bareName) options.push(bareName);
            });
            return options;
        }

        // DÒ KHỚP TÊN KỸ NĂNG CŨ VỚI QUY TRÌNH WI (KHỚP MỜ): dữ liệu cũ thường chỉ lưu phần tên rút gọn
        // (VD: "Secondary Bonding") trong khi tên đầy đủ của quy trình WI có thể dài hơn (VD: "Secondary
        // Bonding Application"). Thử khớp chính xác trước, nếu không có mới thử khớp bao hàm (chứa nhau)
        // để vẫn tìm ra đúng quy trình và tránh bỏ sót các tên bị viết tắt/thiếu từ so với tiêu đề gốc.
        function findWiLookupMatch(name) {
            if (!name) return null;
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            const lookup = ensureSkillNameLookup(false);
            const key = normFn(name);
            if (!key) return null;
            if (lookup[key]) return lookup[key];
            let bestKey = null;
            let bestScore = Infinity;
            Object.keys(lookup).forEach(k => {
                if (!k || k.length < 3 || key.length < 3) return;
                if (k.includes(key) || key.includes(k)) {
                    const score = Math.abs(k.length - key.length);
                    if (score < bestScore) { bestScore = score; bestKey = k; }
                }
            });
            return bestKey ? lookup[bestKey] : null;
        }

        // HIỂN THỊ SONG NGỮ CHO KỸ NĂNG, KỂ CẢ DỮ LIỆU CŨ CHƯA CÓ labelVi/labelEn: nếu kỹ năng
        // (mặc định hoặc tùy biến) chưa được gắn sẵn tên song ngữ lúc nhập liệu, tự động dò tên đã
        // lưu (skill.label) khớp với quy trình WI nào để suy ra tên đúng theo ngôn ngữ đang chọn.
        function getSkillDisplayLabel(skill) {
            if (!skill) return '';
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            if (skill.labelVi || skill.labelEn) {
                return isEn ? (skill.labelEn || skill.labelVi || skill.label) : (skill.labelVi || skill.labelEn || skill.label);
            }
            const match = findWiLookupMatch(skill.label);
            if (match) {
                return isEn ? (match.labelEn || match.labelVi) : (match.labelVi || match.labelEn);
            }
            return skill.label || '';
        }

        // Giống getSkillDisplayLabel() nhưng trả về CẢ HAI ngôn ngữ cùng lúc (không phụ thuộc currentLang)
        // — dùng cho các nội dung bắt buộc hiển thị song ngữ VI trước/EN sau bất kể đang chọn ngôn ngữ nào,
        // ví dụ dòng "Theo môn học" trên Bằng Khen & Chứng Nhận.
        function getSkillBilingualLabels(skill) {
            if (!skill) return { vi: '', en: '' };
            if (skill.labelVi || skill.labelEn) {
                return { vi: skill.labelVi || skill.labelEn || skill.label || '', en: skill.labelEn || skill.labelVi || skill.label || '' };
            }
            const match = (typeof findWiLookupMatch === 'function') ? findWiLookupMatch(skill.label) : null;
            if (match) {
                return { vi: match.labelVi || match.labelEn || skill.label || '', en: match.labelEn || match.labelVi || skill.label || '' };
            }
            return { vi: skill.label || '', en: skill.label || '' };
        }

        // KHOÁ ĐỊNH DANH DUY NHẤT CHO KỸ NĂNG TÙY BIẾN: dùng để gộp nhóm/đếm số liệu (Dashboard,
        // Personnel AI Report...) sao cho 1 kỹ năng liên kết quy trình WI luôn được tính là MỘT môn duy
        // nhất, bất kể admin đã nhập/lưu tên kỹ năng đó bằng tiếng Việt hay tiếng Anh. Nếu không liên kết
        // quy trình nào (kỹ năng tự do), dùng tên đã chuẩn hoá bỏ dấu làm khoá dự phòng.
        function getCustomSkillCanonicalKey(cs) {
            if (!cs) return '';
            if (cs.code) return 'code:' + String(cs.code).trim().toUpperCase();
            // Dữ liệu cũ/chưa được liên kết sẵn code lúc nhập: dò khớp mờ với quy trình WI (giống
            // getSkillDisplayLabel) để vẫn nhận ra đây là cùng 1 kỹ năng dù tên lưu bằng VI hay EN.
            const match = (typeof findWiLookupMatch === 'function') ? findWiLookupMatch(cs.label) : null;
            if (match && match.code) return 'code:' + String(match.code).trim().toUpperCase();
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            return 'lbl:' + normFn(cs.label || '');
        }

        // ==================== KỸ NĂNG "ĐANG CHỜ" (chỉ mới có LT hoặc chỉ mới có TH) ====================
        // Cùng công thức khoá canonical như getCustomSkillCanonicalKey() ở trên nhưng tính trực tiếp từ
        // tên gõ trong ô + mã quy trình đã liên kết trên dòng (chưa có object "cs" thật vì kỹ năng chưa
        // đủ điểm để tạo customSkills entry) — để khi kỹ năng học xong đủ cả 2 phần, khoá tính ra khớp
        // đúng với khoá của customSkills entry thật, xoá đúng bản ghi "đang chờ" tương ứng.
        function getSkillPendingKey(nameVal, codeVal) {
            if (codeVal) return 'code:' + String(codeVal).trim().toUpperCase();
            const match = (typeof findWiLookupMatch === 'function') ? findWiLookupMatch(nameVal) : null;
            if (match && match.code) return 'code:' + String(match.code).trim().toUpperCase();
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            return 'lbl:' + normFn(nameVal || '');
        }

        function getSkillPendingState(empId, skillKey) {
            if (typeof skillPendingAttendance === 'undefined' || !skillPendingAttendance) return null;
            const empMap = skillPendingAttendance[empId];
            return (empMap && empMap[skillKey]) || null;
        }

        function setSkillPendingState(empId, skillKey, data) {
            if (typeof skillPendingAttendance === 'undefined') return;
            if (!skillPendingAttendance[empId]) skillPendingAttendance[empId] = {};
            skillPendingAttendance[empId][skillKey] = data;
        }

        function clearSkillPendingState(empId, skillKey) {
            if (typeof skillPendingAttendance === 'undefined' || !skillPendingAttendance[empId]) return;
            delete skillPendingAttendance[empId][skillKey];
            if (Object.keys(skillPendingAttendance[empId]).length === 0) delete skillPendingAttendance[empId];
        }

        // TỰ ĐỘNG DỊCH Ô LÝ DO VẮNG LT/TH (VI<->EN) qua LibreTranslate self-hosted (dùng lại instance
        // sẵn có của CID System, xem app/config.py LIBRETRANSLATE_URL của backend mới) — admin chỉ cần
        // gõ 1 thứ tiếng, ô còn lại (nếu ĐANG TRỐNG) tự điền bản dịch khi rời khỏi ô (blur). Không ghi
        // đè nếu ô đích đã có nội dung (admin có thể đã tự sửa tay, không muốn mất).
        let _autoTranslateInFlight = new WeakSet();
        async function autoTranslateReasonField(sourceEl, targetLang) {
            const text = (sourceEl.value || '').trim();
            if (!text || _autoTranslateInFlight.has(sourceEl)) return;

            // Xác định ô đích cùng cặp: cùng row, class giống hệt trừ hậu tố -vi/-en.
            const baseClass = Array.from(sourceEl.classList).find(c => /-(vi|en)$/.test(c));
            if (!baseClass) return;
            const targetClass = baseClass.replace(/-(vi|en)$/, '-' + targetLang);
            const row = sourceEl.closest('.custom-skill-row');
            const targetEl = row ? row.querySelector('.' + targetClass) : null;
            if (!targetEl || targetEl.value.trim()) return; // đã có nội dung -> không ghi đè

            const token = sessionStorage.getItem('sw_acme_token');
            if (!token || typeof getBackendApiUrls !== 'function') return;

            _autoTranslateInFlight.add(sourceEl);
            const originalPlaceholder = targetEl.placeholder;
            targetEl.placeholder = (typeof currentLang !== 'undefined' && currentLang === 'vi') ? 'Đang dịch...' : 'Translating...';
            try {
                const urls = getBackendApiUrls('translate');
                for (const url of urls) {
                    try {
                        const res = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                            body: JSON.stringify({ text })
                        });
                        if (!res.ok) continue;
                        const data = await res.json();
                        const translated = data[targetLang];
                        // Vẫn còn trống lúc dịch xong mới điền — nếu admin đã tự gõ trong lúc chờ thì
                        // KHÔNG ghi đè.
                        if (translated && !targetEl.value.trim()) targetEl.value = translated;
                        break;
                    } catch (e) { /* thử url dự phòng tiếp theo */ }
                }
            } finally {
                targetEl.placeholder = originalPlaceholder;
                _autoTranslateInFlight.delete(sourceEl);
            }
        }

        // Danh sách { skillKey, data } các kỹ năng đang chờ của 1 nhân viên — dùng khi dựng lại form sửa
        // và khi vẽ thẻ "Đang chờ hoàn tất" trong Hồ Sơ Năng Lực Chi Tiết.
        function getEmployeePendingSkills(empId) {
            if (typeof skillPendingAttendance === 'undefined' || !skillPendingAttendance || !skillPendingAttendance[empId]) return [];
            return Object.keys(skillPendingAttendance[empId]).map(key => ({ skillKey: key, data: skillPendingAttendance[empId][key] }));
        }

        // ĐIỂM SỐ CAO NHẤT TOÀN NHÀ MÁY CHO 1 KỸ NĂNG (theo khoá định danh canonical ở trên), dùng để
        // gắn huy hiệu "Top 1" trên thẻ năng lực trong Hồ Sơ Chi Tiết và cho Bảng Xếp Hạng.
        function getSkillGlobalTopScore(skillMatchKey, isCustom) {
            let maxAvg = -1;
            if (typeof employeeList === 'undefined' || !Array.isArray(employeeList)) return maxAvg;
            getActiveEmployees().forEach(e => {
                let val;
                if (isCustom) {
                    const found = e.customSkills ? e.customSkills.find(cs => getCustomSkillCanonicalKey(cs) === skillMatchKey) : null;
                    val = found ? found.val : undefined;
                } else {
                    val = e[skillMatchKey];
                }
                if (val && typeof val === 'object' && val.theory !== undefined && val.practice !== undefined) {
                    const avg = (Number(val.theory) + Number(val.practice)) / 2;
                    if (avg > maxAvg) maxAvg = avg;
                }
            });
            return maxAvg;
        }

        // HIỂN THỊ SONG NGỮ CHO LỊCH SỬ ĐÀO TẠO, KỂ CẢ DỮ LIỆU CŨ: các bản ghi history tạo trước khi
        // có tính năng liên kết WI thường lưu courseVi/courseEn với phần tiền tố khác nhau ("Đánh giá "
        // vs " Assessment") nhưng PHẦN TÊN KỸ NĂNG CHÍNH GIỮ NGUYÊN TIẾNG ANH Ở CẢ HAI. So sánh phần tên
        // đã tách bỏ tiền tố (core) giữa 2 ngôn ngữ: nếu giống nhau -> core chưa từng được dịch thật, cần
        // dò khớp với quy trình WI (khớp mờ) để suy ra bản dịch đúng; nếu khác nhau -> dữ liệu đã dịch
        // sẵn (mới), hiển thị nguyên văn theo ngôn ngữ đang chọn.
        function getHistoryCourseDisplay(item) {
            if (!item) return '';
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            const parseRaw = (raw) => {
                if (!raw) return null;
                const isRetrain = /^(Đào tạo lại|Retrain)\s*:/i.test(raw);
                const core = raw.replace(/^(Đào tạo lại|Retrain)\s*:\s*/i, '').replace(/^Đánh giá\s+/i, '').replace(/\s+Assessment$/i, '').trim();
                return { core, isRetrain };
            };
            const viParsed = parseRaw(item.courseVi);
            const enParsed = parseRaw(item.courseEn);
            const isRetrain = (viParsed && viParsed.isRetrain) || (enParsed && enParsed.isRetrain);
            const rawFallback = isEn ? (item.courseEn || item.courseVi || '') : (item.courseVi || item.courseEn || '');

            const coresMatch = viParsed && enParsed && normFn(viParsed.core) === normFn(enParsed.core);
            if (viParsed && enParsed && !coresMatch) {
                // Core tên kỹ năng đã thực sự khác nhau giữa 2 ngôn ngữ -> dữ liệu mới, đã dịch sẵn
                return rawFallback;
            }

            const coreSource = (viParsed && viParsed.core) || (enParsed && enParsed.core) || '';
            if (!coreSource) return rawFallback;

            const match = findWiLookupMatch(coreSource);
            const translated = match ? (isEn ? (match.labelEn || match.labelVi) : (match.labelVi || match.labelEn)) : coreSource;
            const prefix = isRetrain ? (isEn ? 'Retrain: ' : 'Đào tạo lại: ') : (isEn ? '' : 'Đánh giá ');
            const suffix = (!isRetrain && isEn) ? ' Assessment' : '';
            return prefix + translated + suffix;
        }

        // Quét emp.history để biết những kỹ năng nào TỪNG có 1 lần "Đào tạo lại" (retrain) trong quá khứ
        // — khác với trạng thái Học lại/Đình chỉ hiện hành (dựa vào điểm lỗi demeritPoints): đây là dấu
        // vết lịch sử (đã từng trượt/yếu ở lần đánh giá trước, sau đó được đào tạo lại), dùng để Báo cáo
        // AI Cá nhân nhắc tới hành trình đào tạo thay vì chỉ nhìn điểm số hiện tại. Trả về map:
        // { normalizedSkillKey: { date, result } } — lấy lần đào tạo lại GẦN NHẤT (emp.history đã
        // unshift() mới nhất lên đầu). Khoá được quy về tên chuẩn hoá qua WI lookup (cả VI lẫn EN) để
        // khớp đúng với label hiển thị trong báo cáo dù đang xem ngôn ngữ nào.
        function getEmpRetrainHistoryMap(emp) {
            const map = {};
            if (!emp || !Array.isArray(emp.history)) return map;
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            emp.history.forEach(item => {
                const parseCore = (raw) => {
                    if (!raw || !/^(Đào tạo lại|Retrain)\s*:/i.test(raw)) return null;
                    return raw.replace(/^(Đào tạo lại|Retrain)\s*:\s*/i, '').replace(/^Đánh giá\s+/i, '').replace(/\s+Assessment$/i, '').trim();
                };
                const coreSource = parseCore(item.courseVi) || parseCore(item.courseEn);
                if (!coreSource) return;
                const match = (typeof findWiLookupMatch === 'function') ? findWiLookupMatch(coreSource) : null;
                const keys = new Set([normFn(coreSource)]);
                if (match) {
                    if (match.labelVi) keys.add(normFn(match.labelVi));
                    if (match.labelEn) keys.add(normFn(match.labelEn));
                }
                keys.forEach(key => { if (!map[key]) map[key] = { date: item.date, result: item.result }; });
            });
            return map;
        }

        // Cập nhật datalist kỹ năng: gộp tên đã dùng trước đó + tên quy trình WI (song ngữ theo ngôn ngữ đang chọn)
        function refreshSkillDatalist() {
            let dl = document.getElementById('skill-labels-datalist');
            if (!dl) {
                dl = document.createElement('datalist');
                dl.id = 'skill-labels-datalist';
                document.body.appendChild(dl);
            }
            const wiOptions = getWiProcedureSkillOptions();
            const allLabels = Array.from(new Set([...getAllCustomSkillLabels(), ...wiOptions])).sort();
            dl.innerHTML = allLabels.map(l => `<option value="${String(l).replace(/"/g, '&quot;')}"></option>`).join('');
        }

        // Phần thi của kỹ năng: 'both' (LT+TH) | 'theory' (chỉ LT) | 'practice' (chỉ TH). Phần bị bỏ tích: làm mờ, khóa, xóa dữ liệu.
        function _skillPartsOf(row) {
            const t = row.querySelector('.custom-skill-has-theory')?.checked !== false;
            const p = row.querySelector('.custom-skill-has-practice')?.checked !== false;
            return (t && !p) ? 'theory' : ((!t && p) ? 'practice' : 'both');
        }
        function _applySkillParts(row, parts) {
            const hasT = parts !== 'practice', hasP = parts !== 'theory';
            const tCb = row.querySelector('.custom-skill-has-theory'), pCb = row.querySelector('.custom-skill-has-practice');
            if (tCb) tCb.checked = hasT;
            if (pCb) pCb.checked = hasP;
            [['.custom-skill-theory', hasT], ['.custom-skill-practice', hasP]].forEach(([sel, on]) => {
                const score = row.querySelector(sel);
                const box = score && score.closest('.space-y-1');
                if (!box) return;
                Array.from(box.children).forEach(ch => {
                    if (ch.tagName === 'LABEL') return; // dòng tiêu đề có ô tích vẫn bấm được
                    ch.classList.toggle('opacity-40', !on);
                    ch.classList.toggle('pointer-events-none', !on);
                });
                if (!on) {
                    box.querySelectorAll('input').forEach(i => {
                        if (i.type === 'checkbox') return;
                        i.value = '';
                        if (i._flatpickr) { try { i._flatpickr.clear(); } catch (e) { } }
                    });
                }
            });
        }
        function toggleSkillPart(cb) {
            const row = cb.closest('.custom-skill-row');
            if (!row) return;
            const t = row.querySelector('.custom-skill-has-theory'), p = row.querySelector('.custom-skill-has-practice');
            if (!t.checked && !p.checked) { cb.checked = true; return; } // phải còn ít nhất 1 phần
            _applySkillParts(row, _skillPartsOf(row));
        }

        // (không còn dùng) Ô "Lý do vắng" chỉ có nghĩa khi ô điểm tương ứng để trống -> chỉ hiện khi điểm trống hoặc đã có sẵn lý do,
        // còn có điểm rồi thì ẩn cho form gọn (giá trị vẫn nằm trong DOM nên logic lưu không đổi).
        function _setupAbsenceReasonToggle(row) {
            [['custom-skill-theory', ['custom-skill-absence-reason-vi', 'custom-skill-absence-reason-en']],
             ['custom-skill-practice', ['custom-skill-practice-absence-reason-vi', 'custom-skill-practice-absence-reason-en']]
            ].forEach(([scoreCls, reasonCls]) => {
                const score = row.querySelector('.' + scoreCls);
                const inputs = reasonCls.map(c => row.querySelector('.' + c));
                if (!score || inputs.some(i => !i)) return;
                const wrap = document.createElement('div');
                wrap.className = 'space-y-1';
                inputs[0].parentNode.insertBefore(wrap, inputs[0]);
                inputs.forEach(i => wrap.appendChild(i));
                const upd = () => {
                    const empty = String(score.value).trim() === '';
                    const hasReason = inputs.some(i => i.value.trim() !== '');
                    wrap.classList.toggle('hidden', !(empty || hasReason));
                };
                score.addEventListener('input', upd);
                score.addEventListener('change', upd);
                upd();
            });
        }

        function addCustomSkill(prefillLabel, prefillTheory, prefillPractice, prefillDate, prefillDP, prefillDH, prefillCode, prefillLabelVi, prefillLabelEn, prefillReasonVi, prefillReasonEn, prependToTop, prefillPracticeDate, prefillPracticeReasonVi, prefillPracticeReasonEn, prefillParts) {
            const container = document.getElementById('dynamic-skills-container');
            // Ẩn gợi ý
            const hint = document.getElementById('no-skills-hint');
            if (hint) hint.style.display = 'none';

            // Refresh datalist
            refreshSkillDatalist();

            const isVi = typeof currentLang !== 'undefined' && currentLang === 'vi';
            const deleteTxt = isVi ? 'Xóa' : 'Delete';
            const demeritTxt = isVi ? 'Quản lý điểm lỗi' : 'Manage demerit points';
            // Ô lý do vắng mặt tách riêng 2 ngôn ngữ, LƯU thành 2 giá trị thật riêng biệt (không tự
            // "hiện dịch" tại lúc render) để khi nhân viên/cấp trên đổi ngôn ngữ xem Lịch Sử Đào Tạo,
            // lý do luôn hiển thị đúng thứ tiếng đang chọn thay vì hiện cứng 1 thứ tiếng admin gõ lúc
            // nhập liệu. LT và TH giờ có ngày + lý do vắng RIÊNG (xem khối grid-cols-2 bên dưới) để xử
            // lý đúng trường hợp tham gia 1 phần (VD: có LT, vắng TH do nghỉ ngày khác) thay vì gộp
            // chung 1 ngày/1 lý do như trước. Để admin đỡ phải gõ cả 2 thứ tiếng, mỗi ô có onblur gọi
            // autoTranslateReasonField() TỰ ĐIỀN ô còn lại qua LibreTranslate (nếu đang trống) — vẫn
            // là 2 giá trị thật lưu riêng, chỉ tự động hoá bước gõ tay ban đầu, không vi phạm lý do ở trên.
            const uniqueId = 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000);

            const div = document.createElement('div');
            div.className = 'custom-skill-row bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-200 mt-2 space-y-2';
            const dp = prefillDP || 0;
            const dh = prefillDH ? JSON.stringify(prefillDH).replace(/"/g, '&quot;') : '[]';
            const isLinked = !!(prefillCode && String(prefillCode).trim());
            const linkedTitle = isLinked ? ((isVi ? 'Đã liên kết quy trình: ' : 'Linked to procedure: ') + prefillCode) : '';
            div.innerHTML = `
    <input type="hidden" class="custom-skill-id" value="${uniqueId}">
    <input type="hidden" id="qe-emp-${uniqueId}-demeritPoints" class="custom-skill-demerit-points" value="${dp}">
    <input type="hidden" id="qe-emp-${uniqueId}-demeritHistory" class="custom-skill-demerit-history" value="${dh}">
    <input type="hidden" class="custom-skill-code" value="${(prefillCode || '').replace(/"/g, '&quot;')}">
    <input type="hidden" class="custom-skill-labelVi" value="${(prefillLabelVi || '').replace(/"/g, '&quot;')}">
    <div class="flex items-center gap-1.5">
        <div class="relative flex-grow min-w-0">
            <input type="text" list="skill-labels-datalist" data-vi="Tên kỹ năng..." data-en="Skill name..."
                   placeholder="${isVi ? 'Tên kỹ năng...' : 'Skill name...'}"
                   value="${prefillLabel || ''}"
                   oninput="syncCustomSkillLink(this)"
                   onblur="autoTranslateSkillName(this)"
                   title="${linkedTitle}"
                   class="custom-skill-name border ${isLinked ? 'border-emerald-400 bg-emerald-50/50' : 'border-slate-300'} p-1.5 pr-7 rounded text-xs w-full outline-none focus:border-emerald-500"
                   autocomplete="off">
            <button type="button" onclick="toggleSkillSearchDropdown(this)" title="${isVi ? 'Tìm kỹ năng...' : 'Search skills...'}"
                    class="skill-search-toggle-btn absolute right-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 p-0.5 rounded">
                <i data-lucide="search" class="w-3.5 h-3.5 pointer-events-none"></i>
            </button>
            <div class="custom-skill-search-panel hidden z-50 bg-white border border-slate-300 rounded-lg shadow-lg overflow-hidden">
                <input type="text" oninput="filterSkillSearchDropdown(this)" placeholder="${isVi ? 'Gõ để tìm...' : 'Type to search...'}"
                       class="custom-skill-search-input w-full p-2 text-xs border-b border-slate-200 outline-none" autocomplete="off">
                <div class="custom-skill-search-list max-h-48 overflow-y-auto"></div>
            </div>
        </div>
        <button type="button" onclick="openDemeritModalForCustom(this, '${uniqueId}')" title="${demeritTxt}"
                class="shrink-0 bg-orange-100 text-orange-600 hover:bg-orange-200 p-1.5 rounded-md transition">
            <i data-lucide="alert-triangle" class="w-3.5 h-3.5 pointer-events-none"></i>
        </button>
        <button type="button" onclick="this.closest('.custom-skill-row').remove(); _checkNoSkillsHint();" title="${deleteTxt}"
                class="shrink-0 bg-red-100 text-red-600 hover:bg-red-200 p-1.5 rounded-md transition">
            <i data-lucide="trash-2" class="w-3.5 h-3.5 pointer-events-none"></i>
        </button>
    </div>
    <!-- Tên tiếng Anh: tự điền khi chọn quy trình WI; với nội dung KHÔNG có WI thì tự dịch từ tên tiếng Việt (nếu để trống) hoặc nhập tay -->
    <input type="text" class="custom-skill-labelEn border border-slate-300 p-1.5 rounded text-xs w-full outline-none focus:border-emerald-500"
           placeholder="${isVi ? 'Tên tiếng Anh (tự điền khi chọn quy trình WI, hoặc tự dịch/nhập tay nếu không có WI)' : 'English name (auto-filled for a WI; auto-translated or typed if there is no WI)'}"
           value="${(prefillLabelEn || '').replace(/"/g, '&quot;')}" ${(prefillLabelEn && !isLinked) ? 'data-manual="1"' : ''}
           oninput="this.dataset.manual='1'" autocomplete="off">
    <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1 p-1.5 bg-blue-50/50 rounded-md border border-blue-100">
            <label class="flex items-center gap-1.5 text-[9px] font-black text-blue-700 uppercase tracking-wide cursor-pointer select-none" title="${isVi ? 'Bỏ chọn nếu kỹ năng này không có phần lý thuyết' : 'Untick if this skill has no theory part'}">
                <input type="checkbox" class="custom-skill-has-theory w-3.5 h-3.5 accent-blue-600 cursor-pointer" checked onchange="toggleSkillPart(this)"> ${isVi ? 'Lý Thuyết (LT)' : 'Theory'}
            </label>
            <div class="grid grid-cols-2 gap-1">
                <input type="number" min="0" max="10" step="0.5" placeholder="LT" value="${prefillTheory !== undefined ? prefillTheory : ''}" onchange="clampScoreField(this)" class="custom-skill-theory border border-slate-300 p-1.5 rounded text-xs outline-none w-full text-center bg-white" title="Lý thuyết (0-10)">
                <input type="text" value="${prefillDate || ''}" data-vi="Ngày LT..." data-en="Theory date..." class="custom-skill-date premium-datepicker border border-slate-300 p-1.5 rounded text-xs w-full outline-none text-slate-600" placeholder="${isVi ? 'Ngày LT...' : 'Theory date...'}">
            </div>
            <input type="text" value="${(prefillReasonVi || '').replace(/"/g, '&quot;')}"
                   class="custom-skill-absence-reason-vi border border-amber-200 bg-amber-50/40 p-1.5 rounded text-[10.5px] w-full outline-none focus:border-amber-400 placeholder:text-amber-700/50 text-slate-700"
                   onblur="autoTranslateReasonField(this, 'en')"
                   placeholder="${isVi ? 'Lý do vắng LT (VI)' : 'Reason absent - Theory (VI)'}">
            <input type="text" value="${(prefillReasonEn || '').replace(/"/g, '&quot;')}"
                   class="custom-skill-absence-reason-en border border-amber-200 bg-amber-50/40 p-1.5 rounded text-[10.5px] w-full outline-none focus:border-amber-400 placeholder:text-amber-700/50 text-slate-700"
                   onblur="autoTranslateReasonField(this, 'vi')"
                   placeholder="${isVi ? 'Lý do vắng LT (EN)' : 'Reason absent - Theory (EN)'}">
        </div>
        <div class="space-y-1 p-1.5 bg-emerald-50/60 rounded-md border border-emerald-200">
            <label class="flex items-center gap-1.5 text-[9px] font-black text-emerald-700 uppercase tracking-wide cursor-pointer select-none" title="${isVi ? 'Bỏ chọn nếu kỹ năng này không có phần thực hành' : 'Untick if this skill has no practical part'}">
                <input type="checkbox" class="custom-skill-has-practice w-3.5 h-3.5 accent-emerald-600 cursor-pointer" checked onchange="toggleSkillPart(this)"> ${isVi ? 'Thực Hành (TH)' : 'Practical'}
            </label>
            <div class="grid grid-cols-2 gap-1">
                <input type="number" min="0" max="10" step="0.5" placeholder="TH" value="${prefillPractice !== undefined ? prefillPractice : ''}" onchange="clampScoreField(this)" class="custom-skill-practice border border-slate-300 p-1.5 rounded text-xs outline-none w-full text-center bg-white" title="Thực hành (0-10)">
                <input type="text" value="${prefillPracticeDate || ''}" data-vi="Ngày TH..." data-en="Practical date..." class="custom-skill-practice-date premium-datepicker border border-slate-300 p-1.5 rounded text-xs w-full outline-none text-slate-600" placeholder="${isVi ? 'Ngày TH...' : 'Practical date...'}">
            </div>
            <input type="text" value="${(prefillPracticeReasonVi || '').replace(/"/g, '&quot;')}"
                   class="custom-skill-practice-absence-reason-vi border border-amber-200 bg-amber-50/40 p-1.5 rounded text-[10.5px] w-full outline-none focus:border-amber-400 placeholder:text-amber-700/50 text-slate-700"
                   onblur="autoTranslateReasonField(this, 'en')"
                   placeholder="${isVi ? 'Lý do vắng TH (VI)' : 'Reason absent - Practical (VI)'}">
            <input type="text" value="${(prefillPracticeReasonEn || '').replace(/"/g, '&quot;')}"
                   class="custom-skill-practice-absence-reason-en border border-amber-200 bg-amber-50/40 p-1.5 rounded text-[10.5px] w-full outline-none focus:border-amber-400 placeholder:text-amber-700/50 text-slate-700"
                   onblur="autoTranslateReasonField(this, 'vi')"
                   placeholder="${isVi ? 'Lý do vắng TH (EN)' : 'Reason absent - Practical (EN)'}">
        </div>
    </div>
    <p class="text-[9.5px] text-slate-400 italic leading-tight">${isVi
        ? 'Điền đủ các phần đang chọn (LT/TH) mới tính điểm/chứng chỉ — kỹ năng chỉ có 1 phần thì bỏ tích phần còn lại. Chỉ điền lý do vắng khi ô điểm tương ứng để trống.'
        : 'Score is only counted once all ticked parts (Theory/Practical) are filled — untick the part a skill does not have. Only fill a reason when its score is left blank.'}</p>
`;
            _applySkillParts(div, prefillParts || 'both');
            // Kỹ năng vừa bấm "+ Thêm Tùy Biến" hiện lên ĐẦU danh sách để điền ngay, khỏi phải cuộn xuống
            // qua hết các kỹ năng đã có; còn khi dựng lại danh sách kỹ năng đã lưu (mở sửa nhân viên) vẫn
            // giữ nguyên thứ tự cũ (nối vào cuối) để không đảo lộn thứ tự người dùng đã quen nhìn.
            if (prependToTop) {
                container.insertBefore(div, container.firstChild);
            } else {
                container.appendChild(div);
            }
            initPremiumDatepickers();
            _applySkillParts(div, prefillParts || 'both'); // chạy lại sau khi lịch chọn ngày được khởi tạo (để xóa luôn ngày hiển thị của phần bị bỏ tích)
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // Nút "+ Thêm Tùy Biến" — luôn tạo dòng trống mới và đưa lên đầu danh sách (xem giải thích ở
        // addCustomSkill).
        function addNewCustomSkillRow() {
            addCustomSkill(undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, true);
        }

        // =====================================================================
        // DROPDOWN TÌM KIẾM TÊN KỸ NĂNG (thay thế/bổ sung cho datalist gốc — datalist native khó dùng
        // khi danh sách kỹ năng + quy trình WI dài, không có ô tìm kiếm riêng biệt rõ ràng)
        // =====================================================================
        function toggleSkillSearchDropdown(btn) {
            const wrap = btn.closest('.relative');
            const panel = wrap ? wrap.querySelector('.custom-skill-search-panel') : null;
            if (!panel) return;
            const isHidden = panel.classList.contains('hidden');
            // Chỉ cho phép 1 dropdown mở tại 1 thời điểm — tránh rối khi có nhiều dòng kỹ năng
            document.querySelectorAll('.custom-skill-search-panel').forEach(p => { if (p !== panel) p.classList.add('hidden'); });
            if (isHidden) {
                // Định vị bằng position:fixed theo toạ độ thật của ô input — tránh bị khung cuộn
                // #dynamic-skills-container (overflow-y-auto, cao tối đa 250px) cắt mất dropdown khi
                // dòng kỹ năng nằm gần cuối danh sách.
                const rect = wrap.getBoundingClientRect();
                panel.style.position = 'fixed';
                panel.style.left = rect.left + 'px';
                panel.style.top = (rect.bottom + 4) + 'px';
                panel.style.width = rect.width + 'px';
                panel.classList.remove('hidden');
                renderSkillSearchList(panel, '');
                const searchInput = panel.querySelector('.custom-skill-search-input');
                if (searchInput) { searchInput.value = ''; searchInput.focus(); }
            } else {
                panel.classList.add('hidden');
            }
        }

        function renderSkillSearchList(panel, query) {
            const listEl = panel.querySelector('.custom-skill-search-list');
            if (!listEl) return;
            const wiOptions = (typeof getWiProcedureSkillOptions === 'function') ? getWiProcedureSkillOptions() : [];
            const baseLabels = (typeof getAllCustomSkillLabels === 'function') ? getAllCustomSkillLabels() : [];
            const allLabels = Array.from(new Set([...baseLabels, ...wiOptions])).sort();
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            const q = normFn(query || '');
            const filtered = q ? allLabels.filter(l => normFn(l).includes(q)) : allLabels;
            const isVi = typeof currentLang !== 'undefined' && currentLang === 'vi';
            if (filtered.length === 0) {
                listEl.innerHTML = `<div class="p-2 text-[11px] text-slate-400 italic">${isVi ? 'Không tìm thấy kỹ năng nào' : 'No matching skill found'}</div>`;
                return;
            }
            listEl.innerHTML = filtered.map(l => {
                const safeAttr = String(l).replace(/"/g, '&quot;');
                return `<button type="button" onclick="selectSkillFromSearch(this, &quot;${safeAttr}&quot;)" class="block w-full text-left px-2.5 py-1.5 text-xs text-slate-700 hover:bg-emerald-50 border-b border-slate-100 last:border-0">${l}</button>`;
            }).join('');
        }

        function filterSkillSearchDropdown(inputEl) {
            const panel = inputEl.closest('.custom-skill-search-panel');
            if (panel) renderSkillSearchList(panel, inputEl.value);
        }

        function selectSkillFromSearch(optBtn, label) {
            const row = optBtn.closest('.custom-skill-row');
            const nameInput = row ? row.querySelector('.custom-skill-name') : null;
            if (nameInput) {
                nameInput.value = label;
                syncCustomSkillLink(nameInput);
            }
            const panel = optBtn.closest('.custom-skill-search-panel');
            if (panel) panel.classList.add('hidden');
        }

        // Đóng dropdown tìm kiếm khi bấm ra ngoài hoặc nhấn Esc
        document.addEventListener('click', function (e) {
            if (e.target.closest('.custom-skill-search-panel') || e.target.closest('.skill-search-toggle-btn')) return;
            document.querySelectorAll('.custom-skill-search-panel').forEach(p => p.classList.add('hidden'));
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') {
                document.querySelectorAll('.custom-skill-search-panel').forEach(p => p.classList.add('hidden'));
            }
        });
        // Dropdown định vị theo position:fixed (xem toggleSkillSearchDropdown) nên khi cuộn khung danh
        // sách kỹ năng, dropdown sẽ đứng yên "tách rời" khỏi ô input — đóng lại cho gọn thay vì để vậy.
        (function () {
            const skillsContainer = document.getElementById('dynamic-skills-container');
            if (skillsContainer) {
                skillsContainer.addEventListener('scroll', function () {
                    document.querySelectorAll('.custom-skill-search-panel').forEach(p => p.classList.add('hidden'));
                });
            }
        })();

        // Ép điểm Lý thuyết/Thực hành luôn nằm trong khoảng 0-10 (không âm, không vượt 10) ngay khi
        // admin nhập xong (blur/change) — thuộc tính min/max của <input type="number"> chỉ mang tính
        // khuyến nghị của trình duyệt, không tự chặn được giá trị bất thường khi đọc .value bằng JS.
        function clampScoreField(el) {
            if (!el || el.value === '') return;
            let v = Number(el.value);
            if (isNaN(v)) { el.value = ''; return; }
            if (v < 0) v = 0;
            if (v > 10) v = 10;
            el.value = v;
        }

        // Khi admin gõ/chọn tên kỹ năng trùng với tên (VI hoặc EN) của 1 quy trình huấn luyện WI,
        // tự động lưu kèm mã quy trình + tên song ngữ để Hồ Sơ Năng Lực hiển thị đúng theo ngôn ngữ đang chọn.
        function syncCustomSkillLink(inputEl) {
            const row = inputEl.closest('.custom-skill-row');
            if (!row) return;
            const typed = inputEl.value.trim();
            const norm = (typeof _normVN === 'function') ? _normVN(typed) : typed.toLowerCase();
            const match = (window._skillNameLookup || {})[norm];
            const codeEl = row.querySelector('.custom-skill-code');
            const viEl = row.querySelector('.custom-skill-labelVi');
            const enEl = row.querySelector('.custom-skill-labelEn');
            const isVi = typeof currentLang !== 'undefined' && currentLang === 'vi';
            if (match) {
                if (codeEl) codeEl.value = match.code;
                if (viEl) viEl.value = match.labelVi;
                if (enEl) { enEl.value = match.labelEn; delete enEl.dataset.manual; }
                inputEl.title = match.custom
                    ? (isVi ? 'Nội dung từ Lịch Huấn Luyện Tuần (tên 2 ngôn ngữ đã có sẵn)' : 'Content from the Weekly Training schedule (bilingual names filled)')
                    : (isVi ? 'Đã liên kết quy trình: ' : 'Linked to procedure: ') + match.code;
                inputEl.classList.add('border-emerald-400', 'bg-emerald-50/50');
                inputEl.classList.remove('border-slate-300');
            } else {
                if (codeEl) codeEl.value = '';
                if (viEl) viEl.value = '';
                if (enEl && enEl.dataset.manual !== '1') enEl.value = ''; // tên EN gõ tay (không có WI) thì giữ
                inputEl.removeAttribute('title');
                inputEl.classList.remove('border-emerald-400', 'bg-emerald-50/50');
                inputEl.classList.add('border-slate-300');
            }
        }

        // Kỹ năng/nội dung KHÔNG có quy trình WI: rời khỏi ô tên mà ô tiếng Anh còn trống -> tự dịch qua API /translate
        // (cần đăng nhập — admin đang nhập liệu đã đăng nhập). Chỉ điền khi ô EN trống; không ghi đè tên gõ tay.
        async function autoTranslateSkillName(nameInput) {
            const row = nameInput.closest('.custom-skill-row');
            if (!row) return;
            const en = row.querySelector('.custom-skill-labelEn');
            const code = row.querySelector('.custom-skill-code');
            const text = (nameInput.value || '').trim();
            if (!en || !text || en.value.trim() || (code && code.value.trim())) return;
            const token = sessionStorage.getItem('sw_acme_token');
            if (!token || typeof getBackendApiUrls !== 'function') return;
            const oldPh = en.placeholder;
            en.placeholder = (typeof currentLang !== 'undefined' && currentLang === 'vi') ? 'Đang dịch...' : 'Translating...';
            try {
                for (const url of getBackendApiUrls('translate')) {
                    try {
                        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ text }) });
                        if (!res.ok) continue;
                        const data = await res.json();
                        if (data && data.en && !en.value.trim() && !(code && code.value.trim())) {
                            en.value = String(data.en).slice(0, 120);
                            if (data.sourceLang === 'en') { // tên gõ vào là tiếng Anh -> lưu bản Việt cho nhãn tiếng Việt
                                const vi = row.querySelector('.custom-skill-labelVi');
                                if (vi && !vi.value.trim() && data.vi) vi.value = String(data.vi).slice(0, 120);
                                en.value = text;
                            }
                        }
                        break;
                    } catch (e) { }
                }
            } finally { en.placeholder = oldPh; }
        }

        function _checkNoSkillsHint() {
            const hint = document.getElementById('no-skills-hint');
            if (!hint) return;
            const rows = document.querySelectorAll('.custom-skill-row');
            hint.style.display = rows.length === 0 ? '' : 'none';
        }


        function openDemeritModalForCustom(btn, skillId) {
            const row = btn.closest('.custom-skill-row');
            const skillName = row.querySelector('.custom-skill-name').value.trim() || (typeof currentLang !== 'undefined' && currentLang === 'en' ? 'Custom Skill' : 'Kỹ năng tùy biến');
            openDemeritModal(skillId, skillName);
        }

        function trackAndDisplayVisits(forceIncrement) {
            try {
                const now = new Date();
                const todayKey = now.getFullYear() + '-' + ("0" + (now.getMonth() + 1)).slice(-2) + '-' + ("0" + now.getDate()).slice(-2);
                const lastVisitTime = Number(localStorage.getItem('sw_last_visit_timestamp') || 0);
                const TWO_HOURS_MS = 2 * 60 * 60 * 1000; // 2 giờ = 7,200,000 ms

                if (forceIncrement === true || now.getTime() - lastVisitTime >= TWO_HOURS_MS) {
                    if (!window._isServerDataLoaded && forceIncrement !== true) {
                        window._pendingVisitIncrement = true;
                        localStorage.setItem('sw_last_visit_timestamp', now.getTime().toString());
                    } else {
                        const visitsData = getDailyVisitsData();
                        visitsData[todayKey] = (Number(visitsData[todayKey]) || 0) + 1;
                        localStorage.setItem('sw_last_visit_timestamp', now.getTime().toString());
                        try { localStorage.setItem('sw_daily_visits', JSON.stringify(visitsData)); } catch (e) { }

                        if (typeof adminActionLogs !== 'undefined' && Array.isArray(adminActionLogs)) {
                            const idx = adminActionLogs.findIndex(l => l && (l.id === '_VISIT_META_' || l.item === '_DAILY_VISITS_'));
                            const vDetailsStr = JSON.stringify(visitsData);
                            const metaObj = {
                                id: '_VISIT_META_',
                                time: now.toLocaleDateString('vi-VN') + ' ' + now.toLocaleTimeString('vi-VN'),
                                timestamp: Date.now(),
                                action: 'CẬP NHẬT',
                                module: '_SYSTEM_META_',
                                item: '_DAILY_VISITS_',
                                details: { vi: vDetailsStr, en: vDetailsStr }
                            };
                            if (idx >= 0) adminActionLogs[idx] = metaObj;
                            else adminActionLogs.unshift(metaObj);
                        }
                        if (typeof syncDatabaseToCloud === 'function') {
                            setTimeout(() => { try { syncDatabaseToCloud(true); } catch (e) { } }, 300);
                        }
                        try { new BroadcastChannel('acme_portal_sync').postMessage({ type: 'VISIT_COUNT_UPDATE', data: visitsData }); } catch (err) { }
                    }
                }
                updateSevenDaysVisitCount();
            } catch (e) { }
        }

        // --- CƠ CHẾ TỰ ĐỘNG LÀM MỚI (F5) VÀ ĐẶT LẠI TRANG SAU 15 PHÚT KHÔNG HOẠT ĐỘNG (THAY THẾ TOOL KIOSK BÊN NGOÀI) ---
        let swInactivityTimer = null;
        let swLastActivitySave = 0;
        function initInactivityAutoReload() {
            const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000; // 15 phút = 900,000 ms
            const resetInactivityTimer = () => {
                const now = Date.now();
                if (now - swLastActivitySave > 5000) { // Debounce 5 giây tránh ghi localStorage liên tục
                    swLastActivitySave = now;
                    try { localStorage.setItem('sw_last_human_interaction', now.toString()); } catch (e) { }
                }
                if (swInactivityTimer) clearTimeout(swInactivityTimer);
                swInactivityTimer = setTimeout(() => {
                    // Đã đủ 15 phút không ai chạm vào màn hình Kiosk -> Tự động đặt lại trạng thái và F5 trang
                    try { sessionStorage.setItem('sw_auto_reloaded_idle', 'true'); } catch (e) { }
                    // Đóng popup NotebookLM nếu đang mở
                    try {
                        if (window.acmeExternalPopup && !window.acmeExternalPopup.closed) {
                            window.acmeExternalPopup.close();
                        }
                    } catch (e) { }
                    // Đóng các modal đang mở nếu có
                    try {
                        ['quickEntryModal', 'allContentModal', 'imageModal', 'aiAnalysisModal', 'reportsModal', 'dashboardModal', 'userInfoModal'].forEach(id => {
                            const m = document.getElementById(id);
                            if (m && !m.classList.contains('hidden')) m.classList.add('hidden');
                        });
                    } catch (e) { }
                    window.location.reload();
                }, INACTIVITY_TIMEOUT_MS);
            };
            ['pointerdown', 'touchstart', 'mousedown', 'mousemove', 'keydown', 'scroll', 'click'].forEach(evt => {
                window.addEventListener(evt, resetInactivityTimer, { passive: true });
            });
            resetInactivityTimer();
        }

        function updateAnnouncement() {
            if (pdfFiles.length > 0) {
                const latestFile = pdfFiles[pdfFiles.length - 1];
                const announcementEl = document.getElementById('announcementText');
                if (announcementEl) {
                    announcementEl.setAttribute('data-vi', `Mới cập nhật: ${latestFile.vi}`);
                    announcementEl.setAttribute('data-en', `Just updated: ${latestFile.en}`);
                    announcementEl.innerText = (currentLang === 'vi' ? `Mới cập nhật: ${latestFile.vi}` : `Just updated: ${latestFile.en}`);
                }
                const footerDateEl = document.getElementById('latestWiDate');
                const footerTitleEl = document.getElementById('latestWiTitle');
                if (footerDateEl && footerTitleEl) {
                    const today = new Date();
                    footerDateEl.innerText = ("0" + today.getDate()).slice(-2) + "/" + ("0" + (today.getMonth() + 1)).slice(-2) + "/" + today.getFullYear();
                    footerTitleEl.setAttribute('data-vi', latestFile.vi);
                    footerTitleEl.setAttribute('data-en', latestFile.en);
                    footerTitleEl.innerText = (currentLang === 'vi' ? latestFile.vi : latestFile.en);
                }
            }
        }

        function showNotification() {
            const modal = document.getElementById('notificationModal');
            const list = document.getElementById('notificationList');
            list.innerHTML = '';
            const docs = notifications.filter(n => n.type === 'doc');
            let docsHTML = `<div><div class="flex items-center space-x-2 mb-3"><span class="p-1 bg-blue-50 text-acme-blue rounded-md"><i data-lucide="file-text" class="w-3.5 h-3.5"></i></span><h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider">${currentLang === 'vi' ? 'Quy trình WI mới' : 'New WI Process'}</h3></div><div class="space-y-2">`;
            docs.forEach(doc => {
                const readStyle = doc.isRead ? 'opacity-50' : '';
                const dotStyle = doc.isRead ? 'hidden' : 'inline-block';
                docsHTML += `<div onclick="readNotification('${doc.id}', '${doc.path}', '${doc.type}')" class="flex items-start gap-3 p-3 bg-slate-50 hover:bg-blue-50/50 rounded-xl transition-all cursor-pointer ${readStyle}"><span class="mt-1.5 w-2 h-2 rounded-full bg-blue-500 shrink-0 ${dotStyle}"></span><div class="flex-grow"><p class="text-xs font-bold text-slate-700">${currentLang === 'vi' ? doc.titleVi : doc.titleEn}</p><span class="inline-block mt-1 text-[9px] bg-blue-50 text-blue-600 px-2 py-0.5 rounded-md">${currentLang === 'vi' ? 'Tài liệu kỹ thuật' : 'Tech Doc'}</span></div></div>`;
            });
            docsHTML += `</div></div>`;

            const resources = notifications.filter(n => n.type !== 'doc' && n.type !== 'report');
            let resourcesHTML = `<div class="mt-5"><div class="flex items-center space-x-2 mb-3"><span class="p-1 bg-emerald-50 text-emerald-600 rounded-md"><i data-lucide="play" class="w-3.5 h-3.5"></i></span><h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider">${currentLang === 'vi' ? 'Video & Bản đồ mới' : 'New Videos & Maps'}</h3></div><div class="space-y-2">`;
            resources.forEach(res => {
                const isVideo = res.type === 'video';
                const readStyle = res.isRead ? 'opacity-50' : '';
                const dotStyle = res.isRead ? 'hidden' : 'inline-block';
                resourcesHTML += `<div onclick="readNotification('${res.id}', '${res.path}', '${res.type}')" class="flex items-start gap-3 p-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all cursor-pointer ${readStyle}"><span class="mt-1.5 w-2 h-2 rounded-full bg-amber-500 shrink-0 ${dotStyle}"></span><div class="flex-grow"><p class="text-xs font-bold text-slate-700">${currentLang === 'vi' ? res.titleVi : res.titleEn}</p><span class="inline-block mt-1 text-[9px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded-md">${isVideo ? 'Video' : 'Infographic'}</span></div></div>`;
            });
            resourcesHTML += `</div></div>`;

            // Folder mới trong Thư Viện Báo Cáo Đào Tạo (Cột 5) — bấm vào mở thẳng modal xem folder đó
            // (readNotification() có nhánh riêng cho type 'report', xem notifications-wi-list.js).
            const reports = notifications.filter(n => n.type === 'report');
            let reportsHTML = `<div class="mt-5"><div class="flex items-center space-x-2 mb-3"><span class="p-1 bg-orange-50 text-orange-600 rounded-md"><i data-lucide="folder-open" class="w-3.5 h-3.5"></i></span><h3 class="text-xs font-bold text-slate-400 uppercase tracking-wider">${currentLang === 'vi' ? 'Báo cáo đào tạo mới' : 'New Training Reports'}</h3></div><div class="space-y-2">`;
            reports.forEach(rep => {
                const readStyle = rep.isRead ? 'opacity-50' : '';
                const dotStyle = rep.isRead ? 'hidden' : 'inline-block';
                const dateBadge = rep.dateText ? `<span class="inline-block mt-1 ml-1 text-[9px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md">📅 ${rep.dateText}</span>` : '';
                reportsHTML += `<div onclick="readNotification('${rep.id}', '${rep.path}', '${rep.type}')" class="flex items-start gap-3 p-3 bg-slate-50 hover:bg-orange-50/50 rounded-xl transition-all cursor-pointer ${readStyle}"><span class="mt-1.5 w-2 h-2 rounded-full bg-orange-500 shrink-0 ${dotStyle}"></span><div class="flex-grow"><p class="text-xs font-bold text-slate-700">${currentLang === 'vi' ? rep.titleVi : rep.titleEn}</p><span class="inline-block mt-1 text-[9px] bg-orange-50 text-orange-600 px-2 py-0.5 rounded-md">${currentLang === 'vi' ? 'Thư viện báo cáo' : 'Reports Gallery'}</span>${dateBadge}</div></div>`;
            });
            reportsHTML += `</div></div>`;

            list.innerHTML = docsHTML + resourcesHTML + reportsHTML;
            lucide.createIcons();
            modal.classList.remove('hidden');
        }

        // ==========================================
        // CÔNG CỤ NHẬP LIỆU NHANH BẢO MẬT (QUICK ENTRY TOOL)
        // ==========================================
        // ==========================================
        // CÔNG CỤ BẢO MẬT: BĂM MẬT KHẨU SHA-256 (ĐÃ FIX LỖI HTTP LOCAL)
        // ==========================================
        // SHA-256 thuần JS (chạy được trên http://IP nội bộ, nơi crypto.subtle bị chặn).
        // Cho ra đúng mã chuẩn 64 ký tự, khớp 100% với crypto.subtle và SHA-256 trong DB.
        function sha256Pure(ascii) {
            function utf8Bytes(str) {
                const bytes = [];
                for (let i = 0; i < str.length; i++) {
                    let c = str.charCodeAt(i);
                    if (c < 0x80) bytes.push(c);
                    else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
                    else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
                    else { i++; const c2 = str.charCodeAt(i); const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff)); bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)); }
                }
                return bytes;
            }
            const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
            const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
            const ror = (n, x) => (x >>> n) | (x << (32 - n));
            let bytes = utf8Bytes(ascii);
            const bitLen = bytes.length * 8;
            bytes.push(0x80);
            while (bytes.length % 64 !== 56) bytes.push(0);
            bytes.push(0, 0, 0, 0, (bitLen >>> 24) & 0xff, (bitLen >>> 16) & 0xff, (bitLen >>> 8) & 0xff, bitLen & 0xff);
            const w = new Array(64);
            for (let i = 0; i < bytes.length; i += 64) {
                for (let t = 0; t < 16; t++) w[t] = (bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3];
                for (let t = 16; t < 64; t++) {
                    const s0 = ror(7, w[t - 15]) ^ ror(18, w[t - 15]) ^ (w[t - 15] >>> 3);
                    const s1 = ror(17, w[t - 2]) ^ ror(19, w[t - 2]) ^ (w[t - 2] >>> 10);
                    w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
                }
                let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
                for (let t = 0; t < 64; t++) {
                    const S1 = ror(6, e) ^ ror(11, e) ^ ror(25, e);
                    const ch = (e & f) ^ ((~e) & g);
                    const t1 = (hh + S1 + ch + K[t] + w[t]) | 0;
                    const S0 = ror(2, a) ^ ror(13, a) ^ ror(22, a);
                    const maj = (a & b) ^ (a & c) ^ (b & c);
                    const t2 = (S0 + maj) | 0;
                    hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
                }
                h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
                h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
            }
            return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
        }

        async function hashPassword(password) {
            // Ưu tiên Web Crypto (HTTPS / localhost). Nếu bị chặn (http://IP nội bộ) -> SHA-256 thuần JS.
            if (typeof crypto !== 'undefined' && crypto.subtle) {
                try {
                    const msgBuffer = new TextEncoder().encode(password);
                    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
                    const hashArray = Array.from(new Uint8Array(hashBuffer));
                    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
                } catch (e) {
                    console.warn("Web Crypto bị chặn, dùng SHA-256 thuần JS.");
                }
            }
            return sha256Pure(password);
        }
        function checkAdminAccess() {
            // TẠO TOKEN BẢO MẬT ĐỘNG THEO NGÀY ĐỂ CHỐNG HACKER BYPASS BẰNG CONSOLE
            const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));

            if (sessionStorage.getItem('sw_admin_token') === secureToken) {
                openQuickEntryModal();
            } else {
                loginTarget = 'data-entry'; // Đánh dấu mục đích
                document.getElementById('adminId').value = '';
                document.getElementById('adminPass').value = '';
                document.getElementById('loginError').classList.add('hidden');

                // Giấu nút Đăng ký khi vào mục Quản trị dữ liệu
                document.getElementById('btnOpenRegister').classList.add('hidden');

                document.getElementById('adminLoginModal').classList.remove('hidden');
                lucide.createIcons();
            }
        }

        // Mở cửa sổ đăng nhập theo loginTarget hiện tại (đặt trước khi gọi). Trước đây hàm này được gọi từ
        // openEditTrainingScheduleModal() nhưng KHÔNG hề được định nghĩa -> bấm "Sửa lịch" khi chưa đăng nhập chỉ báo lỗi ngầm.
        function openAdminLoginModal() {
            const idEl = document.getElementById('adminId'), pwEl = document.getElementById('adminPass');
            if (idEl) idEl.value = '';
            if (pwEl) pwEl.value = '';
            document.getElementById('loginError')?.classList.add('hidden');
            document.getElementById('btnOpenRegister')?.classList.add('hidden');
            document.getElementById('adminLoginModal')?.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeAdminLoginModal() {
            window.__m365Pending = null;
            document.getElementById('adminLoginModal').classList.add('hidden');
        }

        async function verifyAdmin() {
            // Đang chờ liên kết email Microsoft 365 ↔ tài khoản Knowledge → dùng ID + mật khẩu vừa nhập để liên kết (js/m365-login.js)
            if (typeof m365KTryLink === 'function' && await m365KTryLink()) return;
            // 1. Dùng trim() để cắt bỏ khoảng trắng lỡ tay nhập dư
            const id = document.getElementById('adminId').value.trim();
            const rawPass = document.getElementById('adminPass').value.trim();

            // 2. BĂM MẬT KHẨU (Có chữ await)
            const hashedInputPass = await hashPassword(rawPass);

            const now = new Date();
            const timeStr = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;

            let isSuccess = false;
            let accountRole = "";
            let accountName = "";

            // 3. XÁC THỰC THẬT Ở SERVER (POST /api/acme-login) — trước đây so khớp hash
            // ngay trên trình duyệt bằng adminAccounts.find(...), nhưng danh sách hash mật
            // khẩu đó nằm sẵn trong dữ liệu get-acme-data mà AI CŨNG tải được (kể cả chưa
            // đăng nhập) — nghĩa là ai rành kỹ thuật đều lấy được hash của mọi tài khoản admin.
            // Giờ server tự kiểm tra, không trả hash ra ngoài nữa. Server trả về "token" nếu
            // đúng, dùng cho các API ghi dữ liệu sau này (xem syncDatabaseToCloud()).
            let foundAccount = null;
            let acmeToken = null;
            let loginErrorMsg = null; // Thông báo cụ thể từ server (VD: bị khoá tạm) — null = dùng thông báo mặc định
            try {
                const loginUrls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls('acme-login') : [];
                for (const url of loginUrls) {
                    try {
                        const res = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id, passwordHash: hashedInputPass })
                        });
                        if (res.ok) {
                            const data = await res.json();
                            foundAccount = { id: data.id, role: data.role, name: data.name, line: data.line };
                            acmeToken = data.token;
                            break;
                        }
                        if (res.status === 401) break; // Sai tài khoản/mật khẩu — không cần thử url dự phòng khác
                        if (res.status === 429) {
                            // Tài khoản tạm khoá do đăng nhập sai quá nhiều lần (xem
                            // check_login_lockout() ở backend) — hiện đúng số phút còn lại.
                            try {
                                const errBody = await res.json();
                                loginErrorMsg = (errBody && errBody.detail) || null;
                            } catch (e) { }
                            break;
                        }
                    } catch (e) {
                        console.warn(`[Login] Thử ${url} không phản hồi, đang thử đường dẫn tiếp theo...`);
                    }
                }
            } catch (e) {
                console.error('Lỗi đăng nhập:', e);
            }

            // Phần xử lý SAU khi server đã xác thực nằm ở completeAdminLogin() để đăng nhập Microsoft 365 dùng chung (js/m365-login.js).
            await completeAdminLogin({ id, foundAccount, acmeToken, loginErrorMsg });
        }

        // Xử lý kết quả đăng nhập (đăng nhập mật khẩu HOẶC Microsoft 365): theo loginTarget mở đúng chức năng, ghi nhật ký bảo mật.
        async function completeAdminLogin({ id, foundAccount, acmeToken, loginErrorMsg }) {
            const now = new Date();
            const timeStr = `${("0" + now.getDate()).slice(-2)}/${("0" + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${("0" + now.getHours()).slice(-2)}:${("0" + now.getMinutes()).slice(-2)}`;
            let isSuccess = false;
            let accountRole = "";
            let accountName = "";

            if (foundAccount) {
                // Token thật từ server — bắt buộc phải có khi gọi các API ghi dữ liệu
                // (save-acme-data), xem syncDatabaseToCloud()/backupToCloud().
                if (acmeToken) sessionStorage.setItem('sw_acme_token', acmeToken);
                // Trang được nạp lúc chưa đăng nhập → dữ liệu ẩn danh (thiếu ngày sinh/bậc lương/nhật ký). Nạp lại đầy đủ NGAY, trước mọi thao tác sửa/lưu.
                if (acmeToken && window._acmeRedacted && typeof fetchDatabaseFromCloud === 'function') {
                    try {
                        await fetchDatabaseFromCloud();
                        if (typeof renderList === 'function') renderList(pdfFiles);
                        if (typeof renderEmployeeList === 'function') renderEmployeeList();
                        if (typeof renderLeaderboard === 'function') { try { renderLeaderboard(); } catch (e) { } }
                    } catch (e) { console.warn('Nạp lại dữ liệu đầy đủ sau đăng nhập thất bại:', e); }
                }
                const isSuperAdminAcc = (foundAccount.id || '').trim().toLowerCase() === 'demoadmin' || (foundAccount.role || '').trim().toLowerCase() === 'superadmin' || (foundAccount.name || '').toLowerCase().includes('phuc');
                sessionStorage.setItem('sw_is_superadmin', isSuperAdminAcc ? 'true' : 'false');
                localStorage.setItem('sw_is_superadmin', isSuperAdminAcc ? 'true' : 'false');

                // Riêng cho nút "Sửa Link" trong modal WI MAP: chỉ hiện với ĐÚNG tài khoản demoadmin
                // (hẹp hơn cờ sw_is_superadmin ở trên).
                const isOwner = (foundAccount.id || '').trim().toLowerCase() === 'demoadmin';
                sessionStorage.setItem('sw_is_demoadmin', isOwner ? 'true' : 'false');

                if (loginTarget === 'factory-toggle') {
                    isSuccess = true;
                    accountRole = foundAccount.role;
                    accountName = foundAccount.name;

                    const todayStr = new Date().toLocaleDateString('en-GB');
                    localStorage.setItem('isFactoryMgrAuthed', 'true');
                    localStorage.setItem('factoryAuthDate', todayStr);
                    localStorage.setItem('sw_last_authed_user', accountName);

                    closeAdminLoginModal();
                    executeToggleFactory();
                }
                else if (loginTarget === 'data-entry') {
                    if (foundAccount.role === 'admin') {
                        isSuccess = true;
                        accountRole = foundAccount.role;
                        accountName = foundAccount.name;

                        const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
                        sessionStorage.setItem('sw_admin_token', secureToken);
                        sessionStorage.setItem('sw_current_admin_name', accountName);
                        localStorage.setItem('sw_last_authed_user', accountName);

                        closeAdminLoginModal();
                        openQuickEntryModal();
                    } else {
                        alert(currentLang === 'vi' ? 'Tài khoản của bạn không có quyền Quản trị dữ liệu!' : 'Admin privilege required!');
                        return;
                    }
                }
                else if (loginTarget === 'toolbox-talk') {
                    if (!isSuperAdminAcc) {
                        alert(currentLang === 'vi' ? 'Chỉ Superadmin (demoadmin) mới được sửa Thông báo ca trực!' : 'Only Superadmin (demoadmin) can edit the Toolbox Talk notice!');
                        return;
                    }
                    isSuccess = true;
                    accountRole = foundAccount.role;
                    accountName = foundAccount.name;

                    const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
                    sessionStorage.setItem('sw_admin_token', secureToken);
                    sessionStorage.setItem('sw_current_admin_name', accountName);
                    localStorage.setItem('sw_last_authed_user', accountName);

                    closeAdminLoginModal();
                    openEditToolboxTalkModal();
                }
                else if (loginTarget === 'training-schedule') {
                    isSuccess = true;
                    accountRole = foundAccount.role;
                    accountName = foundAccount.name;

                    const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
                    sessionStorage.setItem('sw_admin_token', secureToken);
                    sessionStorage.setItem('sw_current_admin_name', accountName);
                    localStorage.setItem('sw_last_authed_user', accountName);

                    closeAdminLoginModal();
                    openEditTrainingScheduleModal();
                }
                else if (loginTarget === 'resume') {
                    // Đăng nhập lại giữa chừng (token hết hạn lúc Lưu) -> chạy tiếp thao tác đang dở
                    isSuccess = true;
                    accountRole = foundAccount.role;
                    accountName = foundAccount.name;
                    const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
                    sessionStorage.setItem('sw_admin_token', secureToken);
                    sessionStorage.setItem('sw_current_admin_name', accountName);
                    localStorage.setItem('sw_last_authed_user', accountName);
                    closeAdminLoginModal();
                    const fn = window._swResumeFn; window._swResumeFn = null;
                    if (typeof fn === 'function') setTimeout(fn, 150);
                }
            }

            if (isSuccess) {
                // Lưu đúng ID đăng nhập (không phải tên hiển thị) để kiểm soát hiển thị nút "Nhập Liệu"
                // ở header — chỉ hiện với đúng ID demoadmin, bất kể tài khoản khác có quyền admin.
                localStorage.setItem('sw_last_authed_id', id);
                if (typeof trackAndDisplayVisits === 'function') trackAndDisplayVisits(true);
                updateToolboxTalkButtonVisibility();
                sendSystemLogAlert({
                    time: timeStr, action: 'ĐĂNG NHẬP', module: 'BẢO MẬT', item: `Tài khoản: ${id} (${accountName})`,
                    details: {
                        vi: `Đăng nhập thành công vào mục đích: ${loginTarget === 'factory-toggle' ? 'Tắt màn hình xưởng' : 'Quản trị Dữ liệu'}`,
                        en: `Login success for: ${loginTarget}`
                    }
                });

                if (loginTarget === 'data-entry') {
                    checkAndSendExpiryAlerts();
                }
            } else {
                const loginErrorTextEl = document.getElementById('loginErrorText');
                if (loginErrorTextEl) {
                    if (loginErrorMsg) {
                        loginErrorTextEl.innerText = loginErrorMsg;
                    } else {
                        // Không có thông báo riêng (VD sai mật khẩu bình thường) -> khôi phục lại
                        // thông báo mặc định song ngữ theo data-vi/data-en (phòng lần trước đã bị
                        // ghi đè bằng thông báo khoá tạm).
                        loginErrorTextEl.innerText = currentLang === 'vi' ? loginErrorTextEl.getAttribute('data-vi') : loginErrorTextEl.getAttribute('data-en');
                    }
                }
                document.getElementById('loginError').classList.remove('hidden');
                sendSystemLogAlert({
                    time: timeStr, action: 'CẢNH BÁO', module: 'BẢO MẬT', item: `Tài khoản: ${id}`,
                    details: {
                        vi: `Nhập SAI mật khẩu. Mục đích cố truy cập: ${loginTarget === 'factory-toggle' ? 'Tắt màn hình xưởng' : 'Quản trị Dữ liệu'}`,
                        en: `Failed login attempt for: ${loginTarget}`
                    }
                });
            }
        }

        function handleLoginKeyPress(e) {
            if (e.key === 'Enter') {
                verifyAdmin();
            }
        }

        let currentQuickTab = 'wi';
        let currentActionMode = 'add';
        let currentSelectedIndex = -1;

        function openQuickEntryModal() {
            document.getElementById('quickEntryModal').classList.remove('hidden');
            setActionMode('add');
            initPremiumDatepickers(); // Kích hoạt lịch
            document.querySelectorAll('#quickEntryModal select[data-vi]').forEach(el => {
                if (el.options) {
                    Array.from(el.options).forEach(opt => {
                        const optTrans = opt.getAttribute(`data-${currentLang}`);
                        if (optTrans) opt.innerText = optTrans;
                    });
                }
            });

        }

        function closeQuickEntryModal() {
            document.getElementById('quickEntryModal').classList.add('hidden');
        }

        function switchQuickTab(tabName) {
            currentQuickTab = tabName;

            document.getElementById('form-wi').classList.add('hidden');
            document.getElementById('form-tds').classList.add('hidden');
            document.getElementById('form-media').classList.add('hidden');
            document.getElementById('form-col5').classList.add('hidden');
            document.getElementById('form-account').classList.add('hidden');

            ['wi', 'tds', 'media', 'col5', 'account'].forEach(t => {
                const btn = document.getElementById(`tab-${t}`);
                if (btn) btn.className = "shrink-0 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:border-acme-blue hover:text-acme-blue transition flex items-center gap-1.5";
            });

            const targetForm = document.getElementById(`form-${tabName}`);
            if (targetForm) targetForm.classList.remove('hidden');
            const targetBtn = document.getElementById(`tab-${tabName}`);
            if (targetBtn) targetBtn.className = "shrink-0 px-3 py-2 text-xs font-bold text-white bg-acme-blue border border-acme-blue rounded-lg shadow-sm transition flex items-center gap-1.5";

            document.getElementById('qe-mode-section')?.classList.remove('hidden');
            document.getElementById('submit-qe-btn')?.classList.remove('hidden');
            if (currentActionMode !== 'add') {
                document.getElementById('item-selector-container')?.classList.remove('hidden');
            }

            if (tabName === 'col5') {
                handleCol5TypeChange();
            }
            if (tabName === 'account') {
                if (typeof renderPendingRequests === 'function') {
                    renderPendingRequests();
                }
            }

            if (currentActionMode !== 'add') {
                populateItemDropdown();
            }
            if (typeof updateWiReasonVisibility === 'function') updateWiReasonVisibility();
        }

        function loadTrainingSetupUI() {
            const inputEl = document.getElementById('qe-training-codes');
            if (inputEl) {
                const currentCodes = getWeeklyTrainingCodes();
                inputEl.value = currentCodes.join(', ');
            }
            const wiContainer = document.getElementById('qe-training-quick-wi');
            if (wiContainer) {
                wiContainer.innerHTML = (pdfFiles || []).filter(f => f && f.vi).map(f => {
                    const codeLabel = f.code || (f.vi.match(/([A-Z0-9\-]{4,12})/i) ? f.vi.match(/([A-Z0-9\-]{4,12})/i)[1] : f.vi.substring(0, 18));
                    return `<button type="button" onclick="addCodeToTrainingInput('${String(codeLabel).replace(/'/g, "\\'")}')" class="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-acme-blue rounded border border-blue-200 text-[11px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer">`
                        + `<span>+ ${codeLabel}</span><span class="text-[9px] text-slate-400 font-normal truncate max-w-[120px]">(${f.vi})</span>`
                        + `</button>`;
                }).join('');
            }
            const mediaContainer = document.getElementById('qe-training-quick-media');
            if (mediaContainer) {
                mediaContainer.innerHTML = (allResources || []).filter(r => r && r.name).map(r => {
                    const codeLabel = r.name.substring(0, 20);
                    return `<button type="button" onclick="addCodeToTrainingInput('${String(codeLabel).replace(/'/g, "\\'")}')" class="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded border border-purple-200 text-[11px] font-bold transition shadow-xs cursor-pointer">`
                        + `+ ${codeLabel}`
                        + `</button>`;
                }).join('');
            }
            const tdsContainer = document.getElementById('qe-training-quick-tds');
            if (tdsContainer) {
                tdsContainer.innerHTML = (tdsMsdsFiles || []).filter(t => t && t.vi).map(t => {
                    const codeLabel = t.vi.substring(0, 18);
                    return `<button type="button" onclick="addCodeToTrainingInput('${String(codeLabel).replace(/'/g, "\\'")}')" class="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded border border-indigo-200 text-[11px] font-bold transition shadow-xs cursor-pointer">`
                        + `+ ${codeLabel}`
                        + `</button>`;
                }).join('');
            }
        }

        function addCodeToTrainingInput(codeLabel) {
            const inputEl = document.getElementById('qe-training-codes');
            if (!inputEl) return;
            let current = inputEl.value.split(',').map(s => s.trim()).filter(Boolean);
            if (!current.includes(codeLabel)) {
                current.push(codeLabel);
                inputEl.value = current.join(', ');
            }
        }

        async function saveWeeklyTraining() {
            const inputEl = document.getElementById('qe-training-codes');
            const rawVal = inputEl ? inputEl.value.trim() : "";
            const codes = rawVal.split(',').map(s => s.trim()).filter(Boolean);

            const currentAdmin = sessionStorage.getItem('sw_current_admin_name') || localStorage.getItem('sw_last_authed_user') || 'demoadmin';
            weeklyTrainingProgram = {
                codes: codes,
                updatedBy: currentAdmin,
                updatedAt: new Date().toLocaleDateString('vi-VN')
            };
            localStorage.setItem('weeklyTrainingProgram', JSON.stringify(weeklyTrainingProgram));

            if (typeof filterAndRenderWi === 'function') filterAndRenderWi();
            if (typeof renderMediaUI === 'function') renderMediaUI();
            if (typeof filterTdsMsds === 'function') filterTdsMsds();

            if (typeof syncWeeklyTrainingToServer === 'function') {
                const curInfo = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : null;
                try { await syncWeeklyTrainingToServer(codes, currentAdmin, curInfo); } catch (e) { console.warn("Weekly training sync warning:", e); }
            }
            if (typeof syncDatabaseToCloud === 'function') {
                try { await syncDatabaseToCloud(); } catch (e) { console.warn("Sync warning:", e); }
            }

            const alertMsg = typeof currentLang !== 'undefined' && currentLang === 'en'
                ? `✅ Successfully configured ${codes.length} weekly training items!\nColumns 1, 4 (and 3) are now highlighted for all factory personnel.`
                : `✅ Đã thiết lập thành công ${codes.length} mục huấn luyện tuần này!\nCột 1, Cột 4 (và Cột 3) đã phát sáng cảnh báo cho toàn bộ nhân sự xưởng.`;
            alert(alertMsg);
        }

        async function clearWeeklyTraining() {
            const confirmMsg = typeof currentLang !== 'undefined' && currentLang === 'en'
                ? "Are you sure you want to turn off weekly training highlight?"
                : "Bạn có chắc muốn TẮT HIGHLIGHT huấn luyện tuần này?";
            if (!confirm(confirmMsg)) return;
            const inputEl = document.getElementById('qe-training-codes');
            if (inputEl) inputEl.value = "";
            weeklyTrainingProgram = { codes: [], updatedBy: "", updatedAt: "" };
            localStorage.setItem('weeklyTrainingProgram', JSON.stringify(weeklyTrainingProgram));

            if (typeof filterAndRenderWi === 'function') filterAndRenderWi();
            if (typeof renderMediaUI === 'function') renderMediaUI();
            if (typeof filterTdsMsds === 'function') filterTdsMsds();

            if (typeof syncWeeklyTrainingToServer === 'function') {
                const curInfo = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : null;
                try { await syncWeeklyTrainingToServer([], "", curInfo); } catch (e) { console.warn("Weekly training sync warning:", e); }
            }
            if (typeof syncDatabaseToCloud === 'function') {
                try { await syncDatabaseToCloud(); } catch (e) { console.warn("Sync warning:", e); }
            }

            const alertMsg = typeof currentLang !== 'undefined' && currentLang === 'en'
                ? "🗑️ Weekly training highlight turned off!"
                : "🗑️ Đã tắt highlight chương trình huấn luyện!";
            alert(alertMsg);
        }

        function handleCol5TypeChange() {
            const type = document.getElementById('qe-col5-type').value;

            document.getElementById('col5-quiz-fields').classList.add('hidden');
            document.getElementById('col5-report-fields').classList.add('hidden');
            document.getElementById('col5-emp-fields').classList.add('hidden');

            if (type === 'quiz') document.getElementById('col5-quiz-fields').classList.remove('hidden');
            else if (type === 'report') document.getElementById('col5-report-fields').classList.remove('hidden');
            else if (type === 'employee') document.getElementById('col5-emp-fields').classList.remove('hidden');

            if (currentActionMode !== 'add') {
                populateItemDropdown();
            }
        }

        function setActionMode(mode) {
            currentActionMode = mode;

            ['add', 'edit', 'delete'].forEach(m => {
                const btn = document.getElementById('mode-' + m);
                btn.classList.remove('bg-white', 'shadow-sm', 'text-acme-blue', 'font-bold');
                btn.classList.add('text-slate-500', 'font-medium');
            });
            const activeBtn = document.getElementById('mode-' + mode);
            activeBtn.classList.remove('text-slate-500', 'font-medium');
            activeBtn.classList.add('bg-white', 'shadow-sm', 'text-acme-blue', 'font-bold');

            const selectorContainer = document.getElementById('item-selector-container');
            const submitBtn = document.getElementById('submit-qe-btn');

            // Đổi chữ ô Mật khẩu (Form Tài khoản) theo chế độ Thêm/Sửa
            const lblAccPass = document.getElementById('lbl-acc-pass');
            if (lblAccPass) {
                if (mode === 'add') {
                    lblAccPass.setAttribute('data-vi', 'Mật khẩu (Bắt buộc nhập)');
                    lblAccPass.setAttribute('data-en', 'Password (Required)');
                } else {
                    lblAccPass.setAttribute('data-vi', 'Mật khẩu (Bỏ trống để giữ nguyên)');
                    lblAccPass.setAttribute('data-en', 'Password (Leave blank to keep)');
                }
            }

            const isEn = (typeof currentLang !== 'undefined' && currentLang === 'en');
            if (mode === 'add') {
                selectorContainer.classList.add('hidden');
                submitBtn.innerHTML = `<i data-lucide="plus-circle" class="w-4 h-4"></i> <span data-vi="Thêm Vào Dữ Liệu" data-en="Add Data">${isEn ? 'Add Data' : 'Thêm Vào Dữ Liệu'}</span>`;
                submitBtn.className = "w-full md:w-auto md:px-10 bg-acme-blue hover:bg-blue-800 text-white font-bold py-3 rounded-xl shadow transition flex justify-center items-center gap-2";
                clearQuickEntryForm();
            } else if (mode === 'edit') {
                selectorContainer.classList.remove('hidden');
                submitBtn.innerHTML = `<i data-lucide="save" class="w-4 h-4"></i> <span data-vi="Cập Nhật Dữ Liệu" data-en="Update Data">${isEn ? 'Update Data' : 'Cập Nhật Dữ Liệu'}</span>`;
                submitBtn.className = "w-full md:w-auto md:px-10 bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl shadow transition flex justify-center items-center gap-2";
                populateItemDropdown();
            } else if (mode === 'delete') {
                selectorContainer.classList.remove('hidden');
                submitBtn.innerHTML = `<i data-lucide="trash-2" class="w-4 h-4"></i> <span data-vi="Xóa Dữ Liệu" data-en="Delete Data">${isEn ? 'Delete Data' : 'Xóa Dữ Liệu'}</span>`;
                submitBtn.className = "w-full md:w-auto md:px-10 bg-red-500 hover:bg-red-600 text-white font-bold py-3 rounded-xl shadow transition flex justify-center items-center gap-2";
                populateItemDropdown();
            }
            changeLanguage(currentLang);
            if (currentQuickTab === 'account' && typeof renderPendingRequests === 'function') {
                renderPendingRequests();
            }
            if (typeof updateWiReasonVisibility === 'function') updateWiReasonVisibility();
            lucide.createIcons();
        }

        // Ô "Lý do thay đổi" + lịch sử phiên bản (Cột 1 WI) chỉ có ý nghĩa khi đang SỬA 1 quy trình đã
        // tồn tại (Thêm Mới thì chưa có phiên bản trước đó để so sánh/giải thích lý do đổi).
        function updateWiReasonVisibility() {
            const wrap = document.getElementById('qe-wi-reason-wrap');
            if (!wrap) return;
            const show = (currentQuickTab === 'wi' && currentActionMode === 'edit');
            wrap.classList.toggle('hidden', !show);
        }

        // Hiện danh sách lịch sử phiên bản (mới nhất trước) của quy trình WI đang chọn để sửa, giúp
        // admin/người xem sau này tra cứu ai đổi gì, khi nào, vì sao — phục vụ kiểm soát tài liệu.
        function renderWiRevisionHistory(history) {
            const histWrap = document.getElementById('qe-wi-history-wrap');
            const histList = document.getElementById('qe-wi-history-list');
            if (!histWrap || !histList) return;
            if (!Array.isArray(history) || history.length === 0) {
                histWrap.classList.add('hidden');
                histList.innerHTML = '';
                return;
            }
            histWrap.classList.remove('hidden');
            const isEn = (typeof currentLang !== 'undefined' && currentLang === 'en');
            histList.innerHTML = history.map(h => `
                <div class="text-[10px] border-b border-slate-200 last:border-0 pb-1 mb-1 last:mb-0 last:pb-0">
                    <div class="flex justify-between items-baseline gap-2">
                        <span class="font-bold text-acme-blue">${h.revision || ''}${h.fromRevision ? ` <span class="font-normal text-slate-400">(${isEn ? 'from' : 'từ'} ${h.fromRevision})</span>` : ''}</span>
                        <span class="text-slate-400 shrink-0">${h.date || ''}</span>
                    </div>
                    <div class="text-slate-600">${h.reason || ''}</div>
                    ${h.editedBy ? `<div class="text-slate-400 italic">${isEn ? 'by' : 'bởi'} ${h.editedBy}</div>` : ''}
                </div>
            `).join('');
        }

        function populateItemDropdown() {
            const select = document.getElementById('qe-item-select');
            const selectText = currentLang === 'vi' ? '-- Chọn mục --' : '-- Select item --';
            select.innerHTML = `<option value="-1">${selectText}</option>`;

            let items = [];
            if (currentQuickTab === 'wi') items = pdfFiles;
            else if (currentQuickTab === 'tds') items = tdsMsdsFiles;
            else if (currentQuickTab === 'media') items = allResources;
            else if (currentQuickTab === 'account') items = adminAccounts; // THÊM DÒNG NÀY
            else if (currentQuickTab === 'col5') {
                const type = document.getElementById('qe-col5-type').value;
                if (type === 'quiz') items = quizList;
                else if (type === 'report') items = reportList;
                else if (type === 'employee') items = employeeList;
            }

            if (currentQuickTab === 'account' && Array.isArray(adminAccounts)) {
                adminAccounts = adminAccounts.filter(acc => acc && typeof acc === 'object' && (acc.id || acc.name));
                items = adminAccounts;
            }
            items.forEach((item, index) => {
                if (!item || typeof item !== 'object') return;
                if (item.isDraft) return;
                let name = item[currentLang] || item.vi || item.name || `Item ${index}`;
                if (currentQuickTab === 'account') {
                    name = item.name ? `${item.name} (${item.id || ''})` : (item.id || `Item ${index}`);
                } else if (currentQuickTab === 'col5' && document.getElementById('qe-col5-type').value === 'report' && item.date) {
                    // Nhiều báo cáo trùng tên (cùng nội dung, khác ngày huấn luyện) — thêm ngày vào tên
                    // hiển thị để chọn đúng bản ghi, tránh phải đoán mò khi danh sách có tên trùng nhau.
                    const displayDate = String(item.date).includes('-') ? String(item.date).split('-').reverse().join('/') : item.date;
                    name = `${name} (${displayDate})`;
                }
                select.innerHTML += `<option value="${index}">${name}</option>`;
            });

            // Render custom searchable dropdown
            const wrapper = document.getElementById('qe-custom-select-wrapper');
            const input = document.getElementById('qe-custom-search');
            const dropdown = document.getElementById('qe-custom-dropdown');
            if (wrapper && input && dropdown) {
                input.value = '';
                input.placeholder = currentLang === 'vi' ? '-- Tìm kiếm / Chọn mục --' : '-- Search / Select item --';
                dropdown.innerHTML = '';
                Array.from(select.options).forEach(opt => {
                    if (opt.value === "-1") return;
                    const div = document.createElement('div');
                    div.className = 'px-3 py-2 text-sm cursor-pointer hover:bg-amber-100 border-b border-slate-50 last:border-0 qe-custom-option';
                    div.innerText = opt.text;
                    div.onclick = () => {
                        select.value = opt.value;
                        input.value = opt.text;
                        dropdown.classList.add('hidden');
                        if (typeof loadSelectedItemData === 'function') loadSelectedItemData();
                    };
                    dropdown.appendChild(div);
                });

                input.onfocus = () => { dropdown.classList.remove('hidden'); input.select(); };
                input.oninput = (e) => {
                    const q = e.target.value.toLowerCase();
                    const opts = dropdown.querySelectorAll('.qe-custom-option');
                    opts.forEach(opt => {
                        if (opt.innerText.toLowerCase().includes(q)) {
                            opt.style.display = 'block';
                        } else {
                            opt.style.display = 'none';
                        }
                    });
                    dropdown.classList.remove('hidden');
                };

                // Close dropdown when clicking outside
                document.addEventListener('click', (e) => {
                    if (!wrapper.contains(e.target)) {
                        dropdown.classList.add('hidden');
                    }
                });
                input.oninput = (e) => {
                    dropdown.classList.remove('hidden');
                    const term = e.target.value.toLowerCase();
                    const options = dropdown.getElementsByClassName('qe-custom-option');
                    for (let opt of options) {
                        opt.style.display = opt.innerText.toLowerCase().includes(term) ? 'block' : 'none';
                    }
                };

                if (window._qeSelectClickHandler) document.removeEventListener('click', window._qeSelectClickHandler);
                window._qeSelectClickHandler = (e) => {
                    if (!wrapper.contains(e.target)) {
                        dropdown.classList.add('hidden');
                        if (select.selectedIndex > 0) {
                            input.value = select.options[select.selectedIndex].text;
                        } else {
                            input.value = '';
                        }
                    }
                };
                document.addEventListener('click', window._qeSelectClickHandler);
            }

            clearQuickEntryForm();
        }

        function loadSelectedItemData() {
            const index = parseInt(document.getElementById('qe-item-select').value);
            currentSelectedIndex = index;
            if (index === -1) {
                clearQuickEntryForm();
                return;
            }

            let item;
            if (currentQuickTab === 'wi') {
                item = pdfFiles[index];
                document.getElementById('qe-wi-vi').value = item.vi || '';
                document.getElementById('qe-wi-en').value = item.en || '';
                document.getElementById('qe-wi-link').value = item.path || '';
                if (document.getElementById('qe-wi-cat')) document.getElementById('qe-wi-cat').value = item.category || item.dept || 'General';
                if (document.getElementById('qe-wi-revision')) document.getElementById('qe-wi-revision').value = item.revision || '';
                // Lý do luôn để trống — mỗi lần sửa phải ghi lý do MỚI cho lần thay đổi này, không tự
                // điền lại lý do cũ (dễ khiến admin bấm Lưu mà quên cập nhật lý do thật).
                if (document.getElementById('qe-wi-reason')) document.getElementById('qe-wi-reason').value = '';
                renderWiRevisionHistory(item.revisionHistory);
            } else if (currentQuickTab === 'tds') {
                item = tdsMsdsFiles[index];
                document.getElementById('qe-tds-type').value = item.type || 'TDS';
                document.getElementById('qe-tds-cat').value = item.category || 'resin';
                document.getElementById('qe-tds-vi').value = item.vi || '';
                document.getElementById('qe-tds-en').value = item.en || '';
                document.getElementById('qe-tds-link').value = item.path || '';
            } else if (currentQuickTab === 'media') {
                item = allResources[index];
                document.getElementById('qe-media-type').value = item.type || 'image';
                document.getElementById('qe-media-name').value = item.name || '';
                document.getElementById('qe-media-link').value = item.path || '';
            } else if (currentQuickTab === 'col5') {
                const type = document.getElementById('qe-col5-type').value;
                if (type === 'quiz') {
                    item = quizList[index];
                    document.getElementById('qe-col5-quiz-vi').value = item.vi || '';
                    document.getElementById('qe-col5-quiz-en').value = item.en || '';
                    document.getElementById('qe-col5-quiz-link').value = item.path || '';
                } else if (type === 'report') {
                    item = reportList[index];
                    document.getElementById('qe-col5-rep-name').value = item.name || '';
                    const repDateEl = document.getElementById('qe-col5-rep-date');
                    repDateEl.value = item.date || '';
                    if (repDateEl._flatpickr) repDateEl._flatpickr.setDate(item.date || '');
                    // Hỗ trợ cả dữ liệu mới (mainImage) và dữ liệu cũ (path)
                    document.getElementById('qe-col5-rep-mainImg').value = item.mainImage || item.path || '';
                    document.getElementById('qe-col5-rep-quizImg').value = item.quizImage || '';
                    document.getElementById('qe-col5-rep-video').value = item.videoLink || '';
                } else if (type === 'employee') {
                    item = employeeList[index];

                    // ==========================================
                    // ĐÃ SỬA: Tự động điền Thông tin chung của nhân viên
                    // ==========================================
                    document.getElementById('qe-emp-name').value = item.name || '';
                    document.getElementById('qe-emp-id').value = item.empId || '';
                    document.getElementById('qe-emp-gender').value = item.gender || 'Nam';
                    const dobEl = document.getElementById('qe-emp-dob');
                    if (dobEl) {
                        dobEl.value = item.dob || '';
                        if (dobEl._flatpickr) dobEl._flatpickr.setDate(item.dob || '');
                    }
                    document.getElementById('qe-emp-year').value = item.year || '';
                    document.getElementById('qe-emp-dept').value = item.department || '';
                    document.getElementById('qe-emp-line').value = item.line || '';
                    document.getElementById('qe-emp-position').value = item.position || 'Công Nhân'; // <--- THÊM DÒNG NÀY
                    const payGradeEl = document.getElementById('qe-emp-paygrade');
                    if (payGradeEl) payGradeEl.value = ((typeof employeePayGrades !== 'undefined' && employeePayGrades) ? employeePayGrades[item.empId] : '') || '';
                    const resignedEl = document.getElementById('qe-emp-resigned');
                    if (resignedEl) resignedEl.checked = !!item.resigned;

                    // Xử lý avatar: Nếu là link tự tạo từ ui-avatars.com thì để trống cho sạch, nếu là link ngoài thì hiện
                    if (item.avatar && !item.avatar.includes('ui-avatars.com')) {
                        document.getElementById('qe-emp-avatar').value = item.avatar;
                    } else {
                        document.getElementById('qe-emp-avatar').value = '';
                    }
                    // ==========================================

                    // Hàm helper hỗ trợ đọc điểm (tương thích ngược với data cũ PASS/FAIL)
                    const setScore = (id, val) => {
                        const tEl = document.getElementById(`qe-emp-${id}-theory`);
                        const pEl = document.getElementById(`qe-emp-${id}-practice`);
                        if (typeof val === 'object' && val !== null) {
                            if (tEl) tEl.value = val.theory || '';
                            if (pEl) pEl.value = val.practice || '';
                        } else {
                            if (tEl) tEl.value = val === 'PASS' ? 9 : (val === 'FAIL' ? 4 : '');
                            if (pEl) pEl.value = val === 'PASS' ? 9 : (val === 'FAIL' ? 4 : '');
                        }
                    };
                    const setDate = (id, val) => {
                        const dEl = document.getElementById(`qe-emp-${id}-date`);
                        if (dEl) {
                            dEl.value = val || '';
                            if (dEl._flatpickr) dEl._flatpickr.setDate(val || '');
                        }
                    };
                    const setDemerit = (id, keyName) => {
                        const ptsEl = document.getElementById(`qe-emp-${id}-demeritPoints`);
                        const histEl = document.getElementById(`qe-emp-${id}-demeritHistory`);
                        if (ptsEl) ptsEl.value = item[`${keyName}DemeritPoints`] || 0;
                        if (histEl) histEl.value = JSON.stringify(item[`${keyName}DemeritHistory`] || []);
                    };

                    setScore('lam', item.lamination); setDate('lam', item.lamDate); setDemerit('lam', 'lamination');
                    setScore('gel', item.gelcoat); setDate('gel', item.gelDate); setDemerit('gel', 'gelcoat');
                    setScore('bon', item.bonding); setDate('bon', item.bonDate); setDemerit('bon', 'bonding');
                    setScore('ass', item.assembly); setDate('ass', item.assDate); setDemerit('ass', 'assembly');
                    setScore('fit', item.fitout); setDate('fit', item.fitDate); setDemerit('fit', 'fitout');
                    setScore('tim', item.timber); setDate('tim', item.timDate); setDemerit('tim', 'timber');
                    setScore('plu', item.plumbing); setDate('plu', item.pluDate); setDemerit('plu', 'plumbing');
                    setScore('fab', item.fabric); setDate('fab', item.fabDate); setDemerit('fab', 'fabric');
                    setScore('mai', item.maintenance); setDate('mai', item.maiDate); setDemerit('mai', 'maintenance');

                    document.querySelectorAll('.custom-skill-row').forEach(row => row.remove());

                    // Kỹ năng mặc định: chỉ hiển nếu có dữ liệu
                    const defaultSkillMap = [
                        { id: 'lam', label: 'Lamination', valKey: 'lamination', dateKey: 'lamDate', dpKey: 'laminationDemeritPoints', dhKey: 'laminationDemeritHistory' },
                        { id: 'gel', label: 'Gelcoat',    valKey: 'gelcoat',    dateKey: 'gelDate', dpKey: 'gelcoatDemeritPoints',    dhKey: 'gelcoatDemeritHistory' },
                        { id: 'bon', label: 'Bonding',    valKey: 'bonding',    dateKey: 'bonDate', dpKey: 'bondingDemeritPoints',    dhKey: 'bondingDemeritHistory' },
                        { id: 'ass', label: 'Assembly',   valKey: 'assembly',   dateKey: 'assDate', dpKey: 'assemblyDemeritPoints',   dhKey: 'assemblyDemeritHistory' },
                        { id: 'fit', label: 'FitOut',     valKey: 'fitout',     dateKey: 'fitDate', dpKey: 'fitoutDemeritPoints',     dhKey: 'fitoutDemeritHistory' },
                        { id: 'tim', label: 'Timber',     valKey: 'timber',     dateKey: 'timDate', dpKey: 'timberDemeritPoints',     dhKey: 'timberDemeritHistory' },
                        { id: 'plu', label: 'Plumbing',   valKey: 'plumbing',   dateKey: 'pluDate', dpKey: 'plumbingDemeritPoints',   dhKey: 'plumbingDemeritHistory' },
                        { id: 'fab', label: 'Fabric',     valKey: 'fabric',     dateKey: 'fabDate', dpKey: 'fabricDemeritPoints',     dhKey: 'fabricDemeritHistory' },
                        { id: 'mai', label: 'Maintenance',valKey: 'maintenance',dateKey: 'maiDate', dpKey: 'maintenanceDemeritPoints',dhKey: 'maintenanceDemeritHistory' }
                    ];

                    const hasScoreVal = (val) => {
                        if (!val || val === 'N/A') return false;
                        if (typeof val === 'object') return (val.theory !== undefined && val.theory !== '') || (val.practice !== undefined && val.practice !== '');
                        return val === 'PASS' || val === 'FAIL';
                    };

                    defaultSkillMap.forEach(sk => {
                        const val = item[sk.valKey];
                        const dateVal = item[sk.dateKey];
                        if (!hasScoreVal(val) && !dateVal) return; // Bỏ qua nếu không có dữ liệu
                        const theoryScore = typeof val === 'object' && val ? val.theory : (val === 'PASS' ? 9 : (val === 'FAIL' ? 4 : ''));
                        const practiceScore = typeof val === 'object' && val ? val.practice : (val === 'PASS' ? 9 : (val === 'FAIL' ? 4 : ''));
                        const dp = item[sk.dpKey] || 0;
                        const dh = item[sk.dhKey] || [];
                        // Dữ liệu cũ chỉ có 1 ngày chung cho cả LT/TH -> điền cùng ngày đó vào cả 2 ô Ngày
                        // LT/Ngày TH; admin có thể tách lại nếu cần sau này.
                        addCustomSkill(sk.label, theoryScore, practiceScore, dateVal, dp, dh, '', '', '', '', '', false, dateVal);
                    });

                    // Kỹ năng tùy biến
                    if (item.customSkills && item.customSkills.length > 0) {
                        item.customSkills.forEach(skill => {
                            const theoryScore = typeof skill.val === 'object' ? skill.val.theory : (skill.val === 'PASS' ? 9 : (skill.val === 'FAIL' ? 4 : ''));
                            const practiceScore = typeof skill.val === 'object' ? skill.val.practice : (skill.val === 'PASS' ? 9 : (skill.val === 'FAIL' ? 4 : ''));
                            addCustomSkill(skill.label, theoryScore, practiceScore, skill.date, skill.demeritPoints, skill.demeritHistory, skill.code, skill.labelVi, skill.labelEn, '', '', false, skill.date, '', '', skill.parts);
                        });
                    }

                    // Kỹ năng "ĐANG CHỜ" (chỉ mới có LT hoặc chỉ mới có TH, chưa đủ để tính điểm) — dựng
                    // lại đúng phần đã có + lý do vắng của phần còn thiếu, để sửa tiếp/hoàn tất sau này.
                    if (typeof getEmployeePendingSkills === 'function') {
                        const completedNames = new Set((item.customSkills || []).flatMap(cs => [cs.label, cs.labelVi, cs.labelEn]).filter(Boolean).map(s => String(s).trim().toLowerCase()));
                        getEmployeePendingSkills(item.empId).forEach(({ data }) => {
                            // Bỏ qua record "đang chờ" cũ của kỹ năng đã được chấm đủ (dữ liệu sót lại)
                            if ([data.label, data.labelVi, data.labelEn].some(s => s && completedNames.has(String(s).trim().toLowerCase()))) return;
                            const toIso = (ddmmyyyy) => {
                                if (!ddmmyyyy || ddmmyyyy === 'N/A' || !ddmmyyyy.includes('/')) return '';
                                const parts = ddmmyyyy.split('/');
                                return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
                            };
                            addCustomSkill(
                                data.label,
                                data.theory ? data.theory.val : '',
                                data.practice ? data.practice.val : '',
                                data.theory ? toIso(data.theory.date) : '',
                                0, [], data.code, data.labelVi, data.labelEn,
                                data.theoryReasonVi || '', data.theoryReasonEn || '',
                                false,
                                data.practice ? toIso(data.practice.date) : '',
                                data.practiceReasonVi || '', data.practiceReasonEn || ''
                            );
                        });
                    }

                    // Dòng VẮNG MẶT (result=ABSENT, xem submitQuickEntry): trước đây KHÔNG được dựng lại
                    // ở đây vì không nằm trong item.customSkills (cố ý, để không tạo customSkills giả cho
                    // buổi không có bài thi nào diễn ra) — nên mỗi lần mở sửa lại nhân viên, dòng này biến
                    // mất trắng, và nếu admin gõ lại tay rồi lưu, ngày bị để trống -> formattedDate lúc lưu
                    // ra "N/A", không khớp ngày gốc -> submitQuickEntry tạo entry TRÙNG mới thay vì cập nhật
                    // entry cũ, nên entry gốc vẫn mãi không có lý do. Dựng lại đủ tên/ngày/lý do ở đây để
                    // sửa xong lưu lại đúng khớp entry gốc.
                    if (Array.isArray(item.history)) {
                        const stripPrefix = (text, prefix) => (text && text.startsWith(prefix)) ? text.slice(prefix.length) : (text || '');
                        // custom-skill-date dùng định dạng ISO yyyy-mm-dd (xem submitQuickEntry: dateVal.split('-')),
                        // còn history lưu ngày dạng dd/mm/yyyy -> phải đổi chiều lại khi dựng lại ô nhập.
                        const toIsoDate = (ddmmyyyy) => {
                            if (!ddmmyyyy || ddmmyyyy === 'N/A' || !ddmmyyyy.includes('/')) return '';
                            const parts = ddmmyyyy.split('/');
                            return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : '';
                        };
                        // CHỈ dựng lại đúng dạng "Vắng mặt: X" (vắng CẢ BUỔI) — KHÔNG khớp "Vắng LT: X"/
                        // "Vắng TH: X" (log của phần còn thiếu trong kỹ năng "đang chờ", xem submitQuickEntry)
                        // vì đây là 2 loại sự kiện khác nhau. Nếu dùng chung startsWith('Vắng mặt: ') lỏng lẻo
                        // sẽ không khớp "Vắng TH: " nên stripPrefix trả nguyên văn cả chuỗi "Vắng TH: X" làm
                        // tên kỹ năng, rồi lưu lại thành "Vắng mặt: Vắng TH: X" (lặp tiền tố) ở lần lưu kế tiếp.
                        item.history.filter(h => h && h.result === 'ABSENT' && h.courseVi && h.courseVi.indexOf('Vắng mặt: ') === 0).forEach(h => {
                            const labelVi = stripPrefix(h.courseVi, 'Vắng mặt: ');
                            const labelEn = stripPrefix(h.courseEn, 'Absent: ');
                            const absDate = toIsoDate(h.date);
                            const absReasonVi = h.reasonVi || h.reason || '';
                            const absReasonEn = h.reasonEn || h.reason || '';
                            // Vắng CẢ BUỔI chỉ có 1 ngày + 1 lý do (không tách LT/TH) — dựng lại giống hệt
                            // ở CẢ 2 cột LT và TH, vì admin có thể đã nhập ban đầu ở bất kỳ cột nào. Nếu chỉ
                            // đổ vào cột LT như trước, dữ liệu nhập ở cột TH (VD chỉ điền lý do vắng ở ô TH)
                            // sẽ luôn hiện lại dưới cột LT còn TH trống trơn, khiến admin tưởng nhầm là TH
                            // không lưu được dù dữ liệu đã lưu đúng.
                            addCustomSkill(labelVi || labelEn, '', '', absDate, 0, [], '', labelVi, labelEn, absReasonVi, absReasonEn, false, absDate, absReasonVi, absReasonEn);
                        });
                    }

                    _checkNoSkillsHint();
                    initPremiumDatepickers();
                }
            }
            else if (currentQuickTab === 'account') {
                item = adminAccounts[index];
                document.getElementById('qe-acc-name').value = item.name || '';
                document.getElementById('qe-acc-id').value = item.id || '';
                document.getElementById('qe-acc-pass').value = ''; // Luôn để trống để tránh lộ Hash
                document.getElementById('qe-acc-role').value = item.role || 'manager';
                document.getElementById('qe-acc-dept').value = item.department || '';
            }
        }

        function clearQuickEntryForm() {
            const customInput = document.getElementById('qe-custom-search');
            if (customInput) customInput.value = '';

            document.getElementById('qe-wi-vi').value = '';
            document.getElementById('qe-wi-en').value = '';
            document.getElementById('qe-wi-link').value = '';
            if (document.getElementById('qe-wi-cat')) document.getElementById('qe-wi-cat').value = 'General';
            if (document.getElementById('qe-wi-revision')) document.getElementById('qe-wi-revision').value = '';
            if (document.getElementById('qe-wi-reason')) document.getElementById('qe-wi-reason').value = '';
            if (typeof renderWiRevisionHistory === 'function') renderWiRevisionHistory(null);
            document.getElementById('qe-tds-vi').value = '';
            document.getElementById('qe-tds-en').value = '';
            document.getElementById('qe-tds-link').value = '';
            document.getElementById('qe-media-name').value = '';
            document.getElementById('qe-media-link').value = '';

            document.getElementById('qe-col5-quiz-vi').value = '';
            document.getElementById('qe-col5-quiz-en').value = '';
            document.getElementById('qe-col5-quiz-link').value = '';

            // XÓA TRẮNG FORM BÁO CÁO MỚI
            document.getElementById('qe-col5-rep-name').value = '';
            document.getElementById('qe-col5-rep-date').value = '';
            document.getElementById('qe-col5-rep-mainImg').value = '';
            document.getElementById('qe-col5-rep-quizImg').value = '';
            document.getElementById('qe-col5-rep-video').value = '';

            document.getElementById('qe-emp-name').value = '';
            document.getElementById('qe-emp-id').value = '';
            if (document.getElementById('qe-emp-gender')) document.getElementById('qe-emp-gender').value = 'Nam';
            if (document.getElementById('qe-emp-dob')) document.getElementById('qe-emp-dob').value = '';
            document.getElementById('qe-emp-year').value = '';
            document.getElementById('qe-emp-dept').value = '';
            document.getElementById('qe-emp-line').value = '';
            document.getElementById('qe-emp-position').value = 'Công Nhân'; // <--- THÊM DÒNG NÀY
            if (document.getElementById('qe-emp-paygrade')) document.getElementById('qe-emp-paygrade').value = '';
            if (document.getElementById('qe-emp-resigned')) document.getElementById('qe-emp-resigned').checked = false;
            document.getElementById('qe-emp-avatar').value = '';

            document.querySelectorAll('.custom-skill-row').forEach(row => row.remove());
            _checkNoSkillsHint();
            document.getElementById('qe-acc-name').value = '';
            document.getElementById('qe-acc-id').value = '';
            document.getElementById('qe-acc-pass').value = '';
            document.getElementById('qe-acc-role').value = 'manager';
            document.getElementById('qe-acc-dept').value = '';
            document.querySelectorAll('.custom-skill-row').forEach(row => row.remove());
            currentSelectedIndex = -1;
            initPremiumDatepickers();
        }

/* ── Đã đăng nhập Microsoft 365 ở trang Yêu cầu WI / soạn WI (có wi_token) → mở khoá quản trị Knowledge luôn, không bắt đăng nhập lần hai.
   Gắn vào chính cửa sổ đăng nhập: mỗi lần nó sắp hiện (mọi nơi gọi: tắt chế độ xưởng, Quản trị dữ liệu, Sửa lịch…) thử đổi token WI → đăng nhập Knowledge qua /acme-wi-login. Thất bại thì cửa sổ hiện bình thường. */
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('adminLoginModal');
    if (!modal || typeof MutationObserver === 'undefined') return;
    let busy = false, lastTry = 0;
    const ALLOWED = ['factory-toggle', 'data-entry', 'training-schedule', 'resume'];
    new MutationObserver(async () => {
        if (modal.classList.contains('hidden') || busy) return;
        if (!ALLOWED.includes(loginTarget) || window.__m365Pending || Date.now() - lastTry < 4000) return;
        const wiToken = localStorage.getItem('wi_token');
        if (!wiToken || typeof m365KPost !== 'function') return;
        busy = true; lastTry = Date.now();
        modal.style.visibility = 'hidden'; // không nháy cửa sổ trong lúc thử
        let done = false;
        try {
            const res = await m365KPost('acme-wi-login', { wiToken });
            if (res.ok && res.data && res.data.token && !(loginTarget === 'data-entry' && res.data.role !== 'admin')) {
                await completeAdminLogin({ id: res.data.id, foundAccount: { id: res.data.id, role: res.data.role, name: res.data.name, line: res.data.line }, acmeToken: res.data.token, loginErrorMsg: null });
                done = modal.classList.contains('hidden');
            } else if (res.status === 401) {
                localStorage.removeItem('wi_token'); // token WI hết hạn
            }
        } catch (e) { /* hiện cửa sổ bình thường */ }
        modal.style.visibility = '';
        busy = false;
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
});
