/**
 * js/toolbox-talk-bulletin.js
 * Shift notice (Toolbox Talk) edit modal: quick suggestions pulled from the weekly training schedule, save/sync.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ==========================================
        // QUẢN LÝ DẢI THÔNG BÁO CA LÀM VIỆC (TOOLBOX TALK BULLETIN)
        // ==========================================
        function getToolboxTalkData() {
            if (toolboxTalkBulletin && typeof toolboxTalkBulletin === 'object') {
                return toolboxTalkBulletin;
            }
            const saved = localStorage.getItem('toolboxTalkBulletin');
            if (saved) {
                try { return JSON.parse(saved); } catch (e) { }
            }
            const today = new Date();
            const dateStr = ("0" + today.getDate()).slice(-2) + "/" + ("0" + (today.getMonth() + 1)).slice(-2) + "/" + today.getFullYear();
            return {
                vi: "📢 LƯU Ý CA HÔM NAY (Toolbox Talk): Kiểm tra kỹ nhiệt độ và độ ẩm phòng Lamination trước khi thi công tàu AM1270. Đeo kính bảo hộ và mặt nạ phòng độc khi chà nhám Gelcoat!",
                en: "📢 TODAY'S SHIFT NOTICE (Toolbox Talk): Double-check temperature and humidity in Lamination room before AM1270 layup. Wear safety goggles and respirators when sanding Gelcoat!",
                date: dateStr
            };
        }

        function formatTTDate(val) {
            if (!val) return new Date().toLocaleDateString('vi-VN');
            const str = String(val).trim();
            if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(str)) {
                return str.replace(/\-/g, '/');
            }
            const d = new Date(str);
            if (!isNaN(d.getTime())) {
                const day = ("0" + d.getDate()).slice(-2);
                const month = ("0" + (d.getMonth() + 1)).slice(-2);
                const year = d.getFullYear();
                return `${day}/${month}/${year}`;
            }
            return str.length > 15 ? str.substring(0, 10) : str;
        }

        function renderToolboxTalkBulletin() {
            const data = getToolboxTalkData();
            const textEl = document.getElementById('toolboxTalkTextContent');
            const dateEl = document.getElementById('toolboxTalkDateSpan');
            if (textEl && dateEl) {
                dateEl.innerText = formatTTDate(data.date);
                const displayMsg = currentLang === 'vi' ? data.vi : (data.en || data.vi);
                textEl.innerText = displayMsg;
                textEl.setAttribute('data-vi', data.vi);
                textEl.setAttribute('data-en', data.en || data.vi);
            }
            updateToolboxTalkButtonVisibility();
        }

        // Chỉ Superadmin (demoadmin) mới được sửa Thông báo ca trực
        function isSuperAdminSession() {
            return sessionStorage.getItem('sw_is_superadmin') === 'true'
                || localStorage.getItem('sw_is_superadmin') === 'true';
        }

        function updateToolboxTalkButtonVisibility() {
            const btn = document.getElementById('btnEditToolboxTalk');
            const printBtn = document.getElementById('printAnswerSheetBtn');
            const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
            const todayStr = new Date().toLocaleDateString('en-GB');

            // Kiểm tra quyền Admin cơ bản
            const isBaseAdmin = sessionStorage.getItem('sw_admin_token') === secureToken
                || (localStorage.getItem('isFactoryMgrAuthed') === 'true'
                    && localStorage.getItem('factoryAuthDate') === todayStr);

            // Kiểm tra quyền Super Admin (dành cho sửa thông báo ca trực)
            const isSuperAdmin = isBaseAdmin && isSuperAdminSession();

            if (btn) {
                if (isSuperAdmin) {
                    btn.classList.remove('hidden');
                    btn.style.display = '';
                } else {
                    btn.classList.add('hidden');
                    btn.style.display = 'none';
                }
            }
            if (printBtn) {
                if (isSuperAdmin) {
                    printBtn.classList.remove('hidden');
                } else {
                    printBtn.classList.add('hidden');
                }
            }
            const logoutBtn = document.getElementById('adminLogoutBtn');
            if (logoutBtn) {
                if (isBaseAdmin) {
                    logoutBtn.classList.remove('hidden');
                } else {
                    logoutBtn.classList.add('hidden');
                }
            }

            updateDataEntryButtonVisibility();
        }

        // Nút "Nhập Liệu" ở header chỉ hiện khi ID đăng nhập (không phải tên hiển thị) đúng là demoadmin
        // — chặt hơn quyền admin/superadmin thông thường, theo yêu cầu riêng cho nút này.
        // Vẫn kết hợp với class "hide-in-factory" (CSS ẩn khi đang bật Chế độ Xưởng) nên nút chỉ thực sự
        // hiện khi CẢ 2 điều kiện đều đúng: đã tắt Chế độ Xưởng VÀ đúng ID được phép.
        function updateDataEntryButtonVisibility() {
            const btn = document.getElementById('btnHeaderDataEntry');
            if (!btn) return;
            const allowedIds = ['demoadmin'];
            const currentId = (localStorage.getItem('sw_last_authed_id') || '').trim().toLowerCase();
            if (allowedIds.includes(currentId)) {
                btn.classList.remove('hidden');
            } else {
                btn.classList.add('hidden');
            }
        }

        function adminLogout() {
            const confirmed = confirm(
                currentLang === 'vi'
                    ? 'Bạn có chắc muốn đăng xuất tài khoản Admin không?'
                    : 'Are you sure you want to logout from Admin?'
            );
            if (!confirmed) return;

            // Xóa toàn bộ session admin
            sessionStorage.removeItem('sw_admin_token');
            sessionStorage.removeItem('sw_current_admin_name');
            sessionStorage.removeItem('sw_is_superadmin');
            localStorage.removeItem('isFactoryMgrAuthed');
            localStorage.removeItem('factoryAuthDate');
            localStorage.removeItem('sw_is_superadmin');
            localStorage.removeItem('sw_last_authed_id');

            updateToolboxTalkButtonVisibility();

            if (typeof lucide !== 'undefined') lucide.createIcons();

            const msg = currentLang === 'vi' ? 'Đã đăng xuất thành công!' : 'Logged out successfully!';
            alert(msg);
        }

        function toggleTrainingMenu(e) {
            e.stopPropagation();
            const menu = document.getElementById('trainingReportMenu');
            if (!menu) return;
            const isHidden = menu.classList.contains('hidden');
            // Đóng tất cả dropdown khác nếu có
            closeTrainingMenu();
            if (isHidden) {
                menu.classList.remove('hidden');
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function closeTrainingMenu() {
            const menu = document.getElementById('trainingReportMenu');
            if (menu) menu.classList.add('hidden');
        }

        // Đóng dropdown khi click ra ngoài
        document.addEventListener('click', function(e) {
            const wrapper = document.getElementById('trainingReportMenuWrapper');
            if (wrapper && !wrapper.contains(e.target)) {
                closeTrainingMenu();
            }
        });

        function toggleSkillsMenu(e) {
            e.stopPropagation();
            const menu = document.getElementById('skillsMenu');
            if (!menu) return;
            const isHidden = menu.classList.contains('hidden');
            closeSkillsMenu();
            if (isHidden) {
                menu.classList.remove('hidden');
                // "Xuất Excel" chỉ hiện với tài khoản demoadmin (cờ sw_is_superadmin đặt lúc đăng
                // nhập ở skills-quickentry-admin.js — dùng chung con toàn "superadmin" vì tính năng này
                // đúng cho cả các tài khoản superadmin, khác với nút "Sửa Link" WI MAP chỉ dành riêng demoadmin).
                const exportBtn = document.getElementById('skillsMenuExportExcelBtn');
                if (exportBtn) exportBtn.classList.toggle('hidden', sessionStorage.getItem('sw_is_superadmin') !== 'true');
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function closeSkillsMenu() {
            const menu = document.getElementById('skillsMenu');
            if (menu) menu.classList.add('hidden');
        }

        // Đóng skills dropdown khi click ra ngoài
        document.addEventListener('click', function(e) {
            const wrapper = document.getElementById('skillsMenuWrapper');
            if (wrapper && !wrapper.contains(e.target)) {
                closeSkillsMenu();
            }
        });

        function checkToolboxTalkAccess() {
            const secureToken = btoa("SW_ADMIN_" + new Date().toLocaleDateString('en-GB'));
            const isAuthed = sessionStorage.getItem('sw_admin_token') === secureToken || localStorage.getItem('isFactoryMgrAuthed') === 'true';
            if (isAuthed && isSuperAdminSession() && swTokenValid()) {
                openEditToolboxTalkModal();
            } else if (isAuthed && !isSuperAdminSession()) {
                alert(currentLang === 'vi' ? 'Chỉ Superadmin (demoadmin) mới được sửa Thông báo ca trực!' : 'Only Superadmin (demoadmin) can edit the Toolbox Talk notice!');
            } else {
                loginTarget = 'toolbox-talk';
                document.getElementById('adminId').value = '';
                document.getElementById('adminPass').value = '';
                document.getElementById('loginError').classList.add('hidden');
                const regBtn = document.getElementById('btnOpenRegister');
                if (regBtn) regBtn.classList.add('hidden');
                document.getElementById('adminLoginModal').classList.remove('hidden');
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function openEditToolboxTalkModal() {
            const data = getToolboxTalkData();
            document.getElementById('ttModalDateInput').value = data.date || "";
            document.getElementById('ttModalViInput').value = data.vi || "";
            document.getElementById('ttModalEnInput').value = data.en || "";

            const infoEl = document.getElementById('ttModalInfoText');
            if (infoEl) {
                const lastEditorInfo = data.updatedBy ? ` | Cập nhật lần cuối: <strong>${data.updatedBy}</strong> ${data.updatedAt ? `(${data.updatedAt})` : ''}` : '';
                const lastEditorInfoEn = data.updatedBy ? ` | Last updated by: <strong>${data.updatedBy}</strong> ${data.updatedAt ? `(${data.updatedAt})` : ''}` : '';
                if (currentLang === 'vi') {
                    infoEl.innerHTML = `Thông báo này hiển thị trên màn hình Kiosk xưởng và phòng quản lý.${lastEditorInfo ? `<br><span class="text-amber-950 font-semibold mt-1 inline-block">🕒 ${lastEditorInfo}</span>` : ''}`;
                } else {
                    infoEl.innerHTML = `This bulletin displays on Factory Kiosk and Management screens.${lastEditorInfoEn ? `<br><span class="text-amber-950 font-semibold mt-1 inline-block">🕒 ${lastEditorInfoEn}</span>` : ''}`;
                }
            }

            document.getElementById('editToolboxTalkModal').classList.remove('hidden');
            renderToolboxTalkTrainingSuggestion();
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeEditToolboxTalkModal(e) {
            if (e && e.target && e.target.id !== 'editToolboxTalkModal' && e.type === 'click') return;
            document.getElementById('editToolboxTalkModal').classList.add('hidden');
        }

        // ==========================================================================
        // GỢI Ý NHANH TỪ LỊCH HUẤN LUYỆN TUẦN CHO THÔNG BÁO CA TRỰC (TOOLBOX TALK)
        // Cho phép Super Admin chọn nhanh nội dung/thời gian/địa điểm/danh sách học viên
        // đã cấu hình trong "Thông báo & Lịch Huấn Luyện Tuần" thay vì copy-paste thủ công.
        // ==========================================================================
        function _resolveTtSuggestionDaySchedule(preferredDayId) {
            const info = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : {};
            const daily = Array.isArray(info.dailySchedules) ? info.dailySchedules : [];
            if (daily.length === 0) return null;
            if (preferredDayId) {
                const exact = daily.find(s => s && s.dayId === preferredDayId);
                if (exact) return exact;
            }
            const dated = daily.filter(s => s && s.dayId && String(s.dayId).includes('/'));
            if (dated.length > 0) {
                const now = new Date(); now.setHours(0, 0, 0, 0);
                const parsed = dated.map(s => {
                    const parts = String(s.dayId).split('/');
                    const d = parts.length === 3 ? new Date(parts[2], parts[1] - 1, parts[0]) : null;
                    return { s, d };
                }).filter(x => x.d && !isNaN(x.d.getTime()));
                const upcoming = parsed.filter(x => x.d >= now).sort((a, b) => a.d - b.d);
                if (upcoming.length > 0) return upcoming[0].s;
                parsed.sort((a, b) => b.d - a.d);
                if (parsed.length > 0) return parsed[0].s;
            }
            return daily[0];
        }

        // Bản đồ nội dung huấn luyện KHÔNG có WI (tên 2 ngôn ngữ) từ mọi buổi trong lịch: khoá thường (lowercase) -> {key,vi,en}
        function getCustomTopicMap() {
            const map = new Map();
            const add = (arr) => (Array.isArray(arr) ? arr : []).forEach(t => { if (t && t.key) map.set(String(t.key).trim().toLowerCase(), t); });
            try {
                const sched = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : null;
                ((sched && sched.dailySchedules) || []).forEach(d => add(d && d.customTopics));
                if (typeof _tsDailySchedules !== 'undefined') Object.values(_tsDailySchedules || {}).forEach(d => add(d && d.customTopics));
            } catch (e) { }
            return map;
        }

        // extraCustom: danh sách {key,vi,en} của buổi đang xử lý (khi chưa lưu); nếu không truyền thì lấy từ lịch đã lưu.
        function _getTtSuggestionTopicsBilingual(codes, extraCustom) {
            const result = { vi: [], en: [] };
            if (!Array.isArray(codes) || codes.length === 0) return result;
            // Nội dung không có WI: tra tên 2 ngôn ngữ theo khoá (không phân biệt hoa thường)
            const customMap = new Map();
            const addCustom = (arr) => (Array.isArray(arr) ? arr : []).forEach(t => { if (t && t.key) customMap.set(String(t.key).trim().toLowerCase(), t); });
            addCustom(extraCustom);
            try {
                const sched = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : null;
                ((sched && sched.dailySchedules) || []).forEach(d => addCustom(d && d.customTopics));
            } catch (e) { }
            const validFiles = (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) ? pdfFiles : [];
            codes.forEach(c => {
                const clean = String(c || '').trim();
                if (!clean) return;
                const key = clean.toUpperCase();
                const found = validFiles.find(f => f && ((f.code && String(f.code).toUpperCase() === key) || String(f.vi || '').toUpperCase().startsWith(key) || String(f.en || '').toUpperCase().startsWith(key)));
                const ct = !found ? customMap.get(clean.toLowerCase()) : null;
                result.vi.push(found ? (found.vi || found.en || clean) : (ct ? (ct.vi || ct.en || clean) : clean));
                result.en.push(found ? (found.en || found.vi || clean) : (ct ? (ct.en || ct.vi || clean) : clean));
            });
            return result;
        }

        // Kèm Mã NV ngay cạnh tên (VD: "Nguyễn Văn A (1234)") để tránh nhầm lẫn khi 2 nhân viên trùng tên.
        function _getTtSuggestionParticipantNames(ids) {
            if (!Array.isArray(ids) || ids.length === 0) return [];
            const validEmp = (typeof employeeList !== 'undefined' && Array.isArray(employeeList)) ? employeeList : [];
            return validEmp.filter(e => e && ids.includes(e.empId) && e.name)
                .map(e => e.empId ? `${e.name} (${e.empId})` : e.name);
        }

        function _ttInsertIntoField(fieldId, text) {
            const el = document.getElementById(fieldId);
            if (!el || !text) return;
            const start = el.selectionStart != null ? el.selectionStart : el.value.length;
            const end = el.selectionEnd != null ? el.selectionEnd : el.value.length;
            let insertText = text;
            const needsSpace = start > 0 && el.value.length > 0 && !/\s$/.test(el.value.slice(0, start));
            if (needsSpace) insertText = ' ' + insertText;
            el.value = el.value.slice(0, start) + insertText + el.value.slice(end);
            const newPos = start + insertText.length;
            try { el.setSelectionRange(newPos, newPos); } catch (e) { }
        }

        function renderToolboxTalkTrainingSuggestion() {
            const wrap = document.getElementById('ttSuggestionChipsWrap');
            const daySelect = document.getElementById('ttSuggestionDaySelect');
            if (!wrap) return;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const info = (typeof getTrainingScheduleInfo === 'function') ? getTrainingScheduleInfo() : {};
            const daily = Array.isArray(info.dailySchedules) ? info.dailySchedules : [];

            if (daySelect) {
                const dated = daily.filter(s => s && s.dayId && String(s.dayId).includes('/'));
                if (dated.length > 1) {
                    daySelect.classList.remove('hidden');
                    const currentVal = daySelect.value;
                    daySelect.innerHTML = dated.map(s => `<option value="${s.dayId}">${s.dayId}</option>`).join('');
                    if (currentVal && dated.some(s => s.dayId === currentVal)) daySelect.value = currentVal;
                } else {
                    daySelect.classList.add('hidden');
                    daySelect.innerHTML = '';
                }
            }

            const selectedDayId = daySelect && !daySelect.classList.contains('hidden') ? daySelect.value : null;
            const dateInputEl = document.getElementById('ttModalDateInput');
            const dateInputVal = dateInputEl ? dateInputEl.value.trim() : '';
            const daySchedule = _resolveTtSuggestionDaySchedule(selectedDayId || dateInputVal);

            let codes, targetIds, dtVi, dtEn, locVi, locEn;
            if (daySchedule) {
                codes = Array.isArray(daySchedule.codes) ? daySchedule.codes : ((typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && weeklyTrainingProgram.codes) || []);
                targetIds = Array.isArray(daySchedule.targetAudienceIds) ? daySchedule.targetAudienceIds : (info.targetAudienceIds || []);
                const rawDt = daySchedule.dateTimeVi || daySchedule.dateTime || '';
                const slot = rawDt.includes('|') ? rawDt.split('|')[1].trim() : (daySchedule.slotTime || '');
                dtVi = `${daySchedule.dayId}${slot ? ' | ' + slot : ''}`;
                const rawDtEn = daySchedule.dateTimeEn || rawDt;
                const slotEn = rawDtEn.includes('|') ? rawDtEn.split('|')[1].trim() : slot;
                dtEn = `${daySchedule.dayId}${slotEn ? ' | ' + slotEn : ''}`;
                locVi = daySchedule.locationVi || daySchedule.location || info.locationVi || info.location || '';
                locEn = daySchedule.locationEn || daySchedule.location || info.locationEn || info.location || '';
            } else {
                codes = (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) ? weeklyTrainingProgram.codes : [];
                targetIds = info.targetAudienceIds || [];
                dtVi = info.dateTimeVi || info.dateTime || '';
                dtEn = info.dateTimeEn || info.dateTime || '';
                locVi = info.locationVi || info.location || '';
                locEn = info.locationEn || info.location || '';
            }

            const topics = _getTtSuggestionTopicsBilingual(codes);
            const names = _getTtSuggestionParticipantNames(targetIds);
            const count = names.length || targetIds.length || 0;
            const countVi = count > 0 ? `${count} nhân viên đã đăng ký` : '';
            const countEn = count > 0 ? `${count} registered employees` : '';
            const namesVi = names.length > 0 ? names.join(', ') : '';

            window._ttSuggestionData = { topics, dtVi, dtEn, locVi, locEn, countVi, countEn, namesText: namesVi, hasData: (codes.length > 0 || count > 0 || !!dtVi) };

            if (!window._ttSuggestionData.hasData) {
                wrap.innerHTML = `<p class="text-[10.5px] text-slate-400 italic">${isEn ? 'No data yet in Weekly Training Schedule. Please update it first.' : 'Chưa có dữ liệu trong Lịch Huấn Luyện Tuần. Vui lòng cập nhật trước.'}</p>`;
                return;
            }

            const chipClass = "flex items-center gap-1 bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10.5px] font-semibold px-2 py-1 rounded-lg transition shadow-xs cursor-pointer";
            let html = '';
            if (dtVi) {
                html += `<button type="button" onclick="_ttApplyChip('datetime')" class="${chipClass}">📅 <span>${(isEn ? dtEn : dtVi).replace(/'/g, "&#39;")}</span></button>`;
            }
            if (locVi) {
                html += `<button type="button" onclick="_ttApplyChip('location')" class="${chipClass}">📍 <span>${(isEn ? locEn : locVi).replace(/'/g, "&#39;")}</span></button>`;
            }
            topics.vi.forEach((t, i) => {
                const label = isEn ? topics.en[i] : t;
                html += `<button type="button" onclick="_ttApplyChip('topic', ${i})" class="${chipClass}">📚 <span>${String(label).replace(/'/g, "&#39;")}</span></button>`;
            });
            if (countVi) {
                html += `<button type="button" onclick="_ttApplyChip('count')" class="${chipClass}">👥 <span>${isEn ? countEn : countVi}</span></button>`;
            }
            if (namesVi) {
                html += `<button type="button" onclick="_ttApplyChip('names')" class="${chipClass}">📋 <span>${isEn ? 'Attendee list' : 'Danh sách tên'}</span></button>`;
            }

            wrap.innerHTML = `<div class="flex flex-wrap gap-1.5">${html}</div>`;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function _ttApplyChip(type, idx) {
            const d = window._ttSuggestionData;
            if (!d) return;
            if (type === 'datetime') { _ttInsertIntoField('ttModalViInput', d.dtVi); _ttInsertIntoField('ttModalEnInput', d.dtEn); }
            else if (type === 'location') { _ttInsertIntoField('ttModalViInput', d.locVi); _ttInsertIntoField('ttModalEnInput', d.locEn); }
            else if (type === 'topic') { _ttInsertIntoField('ttModalViInput', d.topics.vi[idx]); _ttInsertIntoField('ttModalEnInput', d.topics.en[idx]); }
            else if (type === 'count') { _ttInsertIntoField('ttModalViInput', d.countVi); _ttInsertIntoField('ttModalEnInput', d.countEn); }
            else if (type === 'names') { _ttInsertIntoField('ttModalViInput', d.namesText); _ttInsertIntoField('ttModalEnInput', d.namesText); }
        }

        function _ttBuildFullDraft(isEn) {
            const d = window._ttSuggestionData;
            if (!d) return '';
            const topicList = isEn ? d.topics.en : d.topics.vi;
            const topicsStr = topicList.filter(Boolean).join(', ');
            const dt = isEn ? d.dtEn : d.dtVi;
            const loc = isEn ? d.locEn : d.locVi;
            const countText = isEn ? d.countEn : d.countVi;
            if (isEn) {
                return `📢 UPCOMING TRAINING SESSION${dt ? ' – ' + dt : ''} 🏭✨ | Content: ${topicsStr || 'key work instructions'}${loc ? ' at ' + loc : ''}. ${countText ? countText + '. ' : ''}Please attend on time. 👷‍♂️🔧`.trim();
            }
            return `📢 THÔNG BÁO LỊCH HUẤN LUYỆN${dt ? ' – ' + dt : ''} 🏭✨ | Nội dung: ${topicsStr || 'các hướng dẫn công việc quan trọng'}${loc ? ' tại ' + loc : ''}. ${countText ? countText + '. ' : ''}Đề nghị tham dự đúng giờ. 👷‍♂️🔧`.trim();
        }

        function applyTtFullSuggestion() {
            const d = window._ttSuggestionData;
            if (!d || !d.hasData) {
                alert(typeof currentLang !== 'undefined' && currentLang === 'en' ? 'No Weekly Training Schedule data available yet.' : 'Chưa có dữ liệu Lịch Huấn Luyện Tuần để soạn gợi ý.');
                return;
            }
            const viEl = document.getElementById('ttModalViInput');
            const enEl = document.getElementById('ttModalEnInput');
            const hasExisting = (viEl.value.trim() || enEl.value.trim());
            if (hasExisting) {
                const confirmMsg = typeof currentLang !== 'undefined' && currentLang === 'en' ? 'This will replace the current content with an auto-drafted notice. Continue?' : 'Thao tác này sẽ THAY THẾ nội dung hiện tại bằng thông báo soạn tự động. Tiếp tục?';
                if (!confirm(confirmMsg)) return;
            }
            viEl.value = _ttBuildFullDraft(false);
            enEl.value = _ttBuildFullDraft(true);
        }

        async function saveToolboxTalkNotice() {
            if (typeof swTokenValid === 'function' && !swTokenValid()) { swEnsureLogin(saveToolboxTalkNotice); return; }
            const dateVal = document.getElementById('ttModalDateInput').value.trim();
            const viVal = document.getElementById('ttModalViInput').value.trim();
            const enVal = document.getElementById('ttModalEnInput').value.trim();
            if (!viVal) {
                alert(currentLang === 'vi' ? "Vui lòng nhập nội dung thông báo!" : "Please enter announcement content!");
                return;
            }
            const editorName = sessionStorage.getItem('sw_current_admin_name') || localStorage.getItem('sw_last_authed_user') || "Quản lý / Trưởng ca";
            const newData = {
                vi: viVal,
                en: enVal || viVal,
                date: dateVal || ("0" + new Date().getDate()).slice(-2) + "/" + ("0" + (new Date().getMonth() + 1)).slice(-2) + "/" + new Date().getFullYear(),
                updatedBy: editorName,
                updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + " " + new Date().toLocaleDateString('vi-VN')
            };
            localStorage.setItem('toolboxTalkBulletin', JSON.stringify(newData));
            toolboxTalkBulletin = newData;
            renderToolboxTalkBulletin();
            closeEditToolboxTalkModal();

            // Broadcast tức thì sang các tab/cửa sổ cùng trình duyệt đang mở
            try { new BroadcastChannel('acme_portal_sync').postMessage({ type: 'TOOLBOX_TALK_UPDATE', data: newData }); } catch (err) { }

            if (typeof sendSystemLogAlert === 'function') {
                const nowEn = new Date().toLocaleString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
                sendSystemLogAlert({
                    time: new Date().toLocaleString('vi-VN'),
                    timeEn: nowEn,
                    action: 'CẬP NHẬT THÔNG BÁO CA',
                    module: 'TOOLBOX TALK',
                    editor: editorName,
                    noticeContent: enVal || viVal,
                    item: `Ngày: ${newData.date}`,
                    details: { vi: `Người sửa: ${editorName} | Nội dung: ${viVal}`, en: `Editor: ${editorName} | Content: ${enVal || viVal}` }
                });
            }

            let syncSuccess = false;
            let syncErrMsg = "";
            try {
                await syncToolboxTalkOnly(newData);
                syncSuccess = true;
            } catch (e) {
                console.error("Lỗi đồng bộ Thông báo ca lên server:", e);
                syncErrMsg = e.message || "Không thể kết nối máy chủ";
            }

            if (syncSuccess) {
                alert(currentLang === 'vi'
                    ? `✅ Đã lưu & đồng bộ Thông báo ca mới lên Máy chủ thành công!\n\nToàn bộ máy Kiosk ở xưởng và các trình duyệt (Chrome/Edge) khi tải lại trang (F5) sẽ nhận ngay nội dung mới này.\n(Cập nhật bởi: ${editorName})`
                    : `✅ Successfully saved & synced Shift Notice to the server!\n(Updated by: ${editorName})`);
            } else {
                alert(currentLang === 'vi'
                    ? `⚠️ ĐÃ LƯU TẠI CHỖ NHƯNG CHƯA ĐỒNG BỘ LÊN MÁY CHỦ!\n\nNội dung đã được lưu vào bộ nhớ trình duyệt bạn đang dùng (Edge), nhưng việc gửi lên Server nội bộ gặp lỗi: "${syncErrMsg}".\n\n📌 LƯU Ý: Vì chưa đồng bộ được lên Server 10.0.0.10, nên khi bạn mở trên trình duyệt khác (như Chrome) hay máy Kiosk khác và F5, chúng sẽ vẫn hiển thị nội dung cũ từ Server. Vui lòng kiểm tra lại kết nối mạng LAN đến máy chủ 10.0.0.10!`
                    : `⚠️ SAVED LOCALLY BUT FAILED TO SYNC TO SERVER (10.0.0.10)!\nError: "${syncErrMsg}"\nNote: Other browsers (Chrome) or Kiosk screens won't see this change until IT Server connection is restored.`);
            }
        }

