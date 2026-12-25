// Chi tiết nhật ký dạng JSON (VD cấp bằng khen) -> hiển thị gọn gàng dạng "nhãn: giá trị" thay vì chuỗi JSON thô.
// Trả về HTML đã escape, hoặc '' nếu không phải JSON object (để dùng cách hiển thị chuỗi thường).
function formatLogDetailsHtml(text, log) {
    const t = String(text || '').trim();
    if (t.charAt(0) !== '{') return '';
    let o;
    try { o = JSON.parse(t); } catch (e) { return ''; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return '';
    const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
    const esc = (v) => escapeHtml(String(v));
    const row = (label, value) => value === undefined || value === null || value === '' ? '' :
        `<div><span class="text-slate-400 font-semibold">${esc(label)}:</span> <span class="text-slate-700">${esc(value)}</span></div>`;
    const pick = (vi, en) => (isEn ? (en || vi) : (vi || en));
    let rows = '';
    if (o.certNumber) {
        rows += row(isEn ? 'Award' : 'Loại', pick(o.badgeTitleVi, o.badgeTitleEn));
        rows += row(isEn ? 'Employee' : 'Nhân viên', o.empName ? `${o.empName}${o.empId ? ' (ID ' + o.empId + ')' : ''}` : '');
        rows += row(isEn ? 'Line / Dept' : 'Chuyền / Bộ phận', o.deptStr || [o.lineVal, o.deptVal].filter(Boolean).join(' - '));
        rows += row(isEn ? 'Subject' : 'Môn học', (pick(o.badgeSubVi, o.badgeSubEn) || '').replace(/^(Theo môn học|Subject):\s*/i, ''));
        rows += row(isEn ? 'Score' : 'Điểm', (pick(o.badgeScoreVi, o.badgeScoreEn) || '').replace(/^(Điểm|Score):\s*/i, ''));
        rows += row(isEn ? 'Issue date' : 'Ngày cấp', o.issueDateStr);
        rows += row(isEn ? 'Signed by' : 'Người ký', [o.signerHeadName, o.signerCoordName].filter(Boolean).join(' / '));
    } else {
        const keys = Object.keys(o);
        keys.slice(0, 6).forEach(k => {
            const v = o[k];
            rows += row(k, (v && typeof v === 'object') ? (Array.isArray(v) ? `${v.length} ${isEn ? 'items' : 'mục'}` : `${Object.keys(v).length} ${isEn ? 'fields' : 'trường'}`) : v);
        });
        if (keys.length > 6) rows += `<div class="text-slate-400">+${keys.length - 6} ${isEn ? 'more' : 'trường khác'}</div>`;
    }
    return rows ? `<div class="text-xs leading-relaxed space-y-0.5">${rows}</div>` : '';
}

/**
 * js/ui-widgets-demerit.js
 * Photo-viewer swipe handlers, Flatpickr datepicker init/reposition, Demerit (violation points) system, Admin action history log modal.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        let _swipeStartX = 0;
        let _swipeEndX = 0;

        function handleInstantPhotoTouchStart(e) {
            if (e.changedTouches && e.changedTouches.length > 0) {
                _swipeStartX = e.changedTouches[0].screenX;
            }
        }

        function handleInstantPhotoTouchEnd(e) {
            if (e.changedTouches && e.changedTouches.length > 0) {
                _swipeEndX = e.changedTouches[0].screenX;
                handleInstantPhotoSwipe();
            }
        }

        function handleInstantPhotoSwipe() {
            const swipeThreshold = 50;
            const info = getTrainingScheduleInfo() || {};
            const locText = String(typeof currentLang !== 'undefined' && currentLang === 'en' ? (info.locationEn || info.location) : (info.locationVi || info.location || 'Phòng Huấn Luyện / Workshop')).trim();

            if (_swipeEndX < _swipeStartX - swipeThreshold) {
                if (typeof changeInstantWorkshopPhotoSlide === 'function') changeInstantWorkshopPhotoSlide(1, locText);
            } else if (_swipeEndX > _swipeStartX + swipeThreshold) {
                if (typeof changeInstantWorkshopPhotoSlide === 'function') changeInstantWorkshopPhotoSlide(-1, locText);
            }
        }

        function toggleQuizSection() {
            const wrapper = document.getElementById('quizContentWrapper');
            const icon = document.getElementById('quizToggleIcon');
            if (!wrapper || !icon) return;

            if (wrapper.classList.contains('hidden')) {
                wrapper.classList.remove('hidden');
                wrapper.classList.add('flex');
                icon.classList.remove('-rotate-90');
            } else {
                wrapper.classList.add('hidden');
                wrapper.classList.remove('flex');
                icon.classList.add('-rotate-90');
            }
        }
        function repositionFlatpickr(instance) {
            if (!instance || !instance.calendarContainer || !instance.isOpen) return;
            const cal = instance.calendarContainer;
            const inputEl = instance.altInput || instance.input;
            if (!inputEl) return;

            cal.style.position = "absolute";
            cal.style.zIndex = "999999";

            const rect = inputEl.getBoundingClientRect();
            const calHeight = cal.offsetHeight || 320;
            const calWidth = cal.offsetWidth || 320;

            // Xử lý vị trí lật trên/dưới sao cho không bao giờ che khuất ô chọn và hàng dữ liệu
            if (cal.classList.contains("arrowBottom") || (rect.bottom + calHeight + 10 > window.innerHeight && rect.top - calHeight - 6 > 0)) {
                cal.style.top = (window.pageYOffset + rect.top - calHeight - 6) + "px";
            } else {
                cal.style.top = (window.pageYOffset + rect.bottom + 6) + "px";
            }

            // Canh lề ngang đảm bảo không bao giờ tràn hoặc bị xén cạnh phải màn hình
            let leftPos = window.pageXOffset + rect.left;
            if (leftPos + calWidth > window.innerWidth - 10) {
                leftPos = window.innerWidth - calWidth - 10;
            }
            cal.style.left = Math.max(10, leftPos) + "px";
        }

        function initPremiumDatepickers() {
            // Khai báo biến fpInstances nếu chưa có (dùng window để tránh ReferenceError)
            if (typeof window.fpInstances === 'undefined') window.fpInstances = [];
            var fpInstances = window.fpInstances;

            // Lưu lại các giá trị hiện tại trước khi destroy để không bị mất khi load dữ liệu sửa
            const currentValues = new Map();
            document.querySelectorAll('.premium-datepicker').forEach(el => {
                if (el._flatpickr) {
                    currentValues.set(el, el.value);
                }
            });

            // Xóa lịch cũ nếu có để tránh đè lớp
            if (fpInstances.length > 0) {
                fpInstances.forEach(instance => { try { instance.destroy(); } catch (e) { } });
                window.fpInstances = [];
                fpInstances = [];
            }

            // Phục hồi lại giá trị sau khi destroy
            currentValues.forEach((val, el) => {
                el.value = val;
            });

            const currentLocale = (typeof currentLang !== 'undefined' && currentLang === 'en') ? "en" : "vn";
            const datePlaceholder = (typeof currentLang !== 'undefined' && currentLang === 'en') ? "Select date..." : "Chọn ngày...";

            window.fpInstances = flatpickr(".premium-datepicker", {
                dateFormat: "Y-m-d",
                altInput: true,
                altFormat: "d/m/Y",
                locale: currentLocale,
                disableMobile: true,
                allowInput: true,
                monthSelectorType: "dropdown",
                appendTo: document.body, // Luôn đính trực tiếp vào document.body để không bao giờ bị xén bởi thanh cuộn/khung cha
                position: "auto", // Tự động canh xuống dưới, nếu kẹt đáy màn hình sẽ tự lật lên trên

                onReady: function (selectedDates, dateStr, instance) {
                    if (instance.altInput) {
                        instance.altInput.placeholder = datePlaceholder;
                    }
                },
                onOpen: function (selectedDates, dateStr, instance) {
                    setTimeout(() => repositionFlatpickr(instance), 10);

                    // Lắng nghe cuộn/resize để tự căn chỉnh lịch ngay lập tức mà không che ô nhập
                    const modal = document.getElementById('quickEntryModal');
                    const skillContainer = document.getElementById('dynamic-skills-container');
                    instance._scrollHandler = function () {
                        if (instance.isOpen) repositionFlatpickr(instance);
                    };
                    if (modal) modal.addEventListener('scroll', instance._scrollHandler, true);
                    if (skillContainer) skillContainer.addEventListener('scroll', instance._scrollHandler, true);
                    window.addEventListener('scroll', instance._scrollHandler, true);
                    window.addEventListener('resize', instance._scrollHandler, true);
                },
                onMonthChange: function (selectedDates, dateStr, instance) {
                    setTimeout(() => repositionFlatpickr(instance), 10);
                },
                onYearChange: function (selectedDates, dateStr, instance) {
                    setTimeout(() => repositionFlatpickr(instance), 10);
                },
                onClose: function (selectedDates, dateStr, instance) {
                    if (instance._scrollHandler) {
                        const modal = document.getElementById('quickEntryModal');
                        const skillContainer = document.getElementById('dynamic-skills-container');
                        if (modal) modal.removeEventListener('scroll', instance._scrollHandler, true);
                        if (skillContainer) skillContainer.removeEventListener('scroll', instance._scrollHandler, true);
                        window.removeEventListener('scroll', instance._scrollHandler, true);
                        window.removeEventListener('resize', instance._scrollHandler, true);
                    }
                }
            });
        }

        // ==========================================
        // DEMERIT SYSTEM (HỆ THỐNG ĐIỂM LỖI) LOGIC
        // ==========================================
        let currentDemeritSkillId = '';
        let currentDemeritSkillLabel = '';

        function openDemeritModal(skillId, skillLabel) {
            currentDemeritSkillId = skillId;
            currentDemeritSkillLabel = skillLabel;

            document.getElementById('demeritTargetSkill').innerText = skillLabel;

            // Lấy điểm hiện tại từ input ẩn trong form (hoặc khởi tạo 0)
            const ptsInput = document.getElementById(`qe-emp-${skillId}-demeritPoints`);
            const currentPoints = parseInt(ptsInput.value) || 0;

            document.getElementById('demeritCurrentPointsDisplay').innerText = currentPoints;
            document.getElementById('demeritViolationType').selectedIndex = 0;

            document.getElementById('demeritSubModal').classList.remove('hidden');
        }

        function closeDemeritModal() {
            document.getElementById('demeritSubModal').classList.add('hidden');
            currentDemeritSkillId = '';
        }

        function addDemeritPoint() {
            if (!currentDemeritSkillId) return;

            const typeSelect = document.getElementById('demeritViolationType');
            const parts = typeSelect.value.split('|');
            const violationName = parts[0];
            const penalty = parseInt(parts[1]);

            const ptsInput = document.getElementById(`qe-emp-${currentDemeritSkillId}-demeritPoints`);
            const histInput = document.getElementById(`qe-emp-${currentDemeritSkillId}-demeritHistory`);

            let currentPts = parseInt(ptsInput.value) || 0;
            let histArr = [];
            try { histArr = JSON.parse(histInput.value) || []; } catch (e) { }

            // Cộng điểm
            currentPts += penalty;
            ptsInput.value = currentPts;

            // Lưu lịch sử
            const today = new Date();
            const dateStr = today.toLocaleDateString('vi-VN'); // DD/MM/YYYY
            histArr.unshift({
                date: dateStr,
                type: violationName,
                points: penalty,
                by: window.currentUser || 'Admin'
            });
            histInput.value = JSON.stringify(histArr);

            alert((currentLang === 'vi' ? 'Đã thêm ' : 'Added ') + penalty + (currentLang === 'vi' ? ' điểm lỗi cho ' : ' demerit points for ') + currentDemeritSkillLabel);

            // Lưu lại skillId & dữ liệu TRƯỚC KHI closeDemeritModal() xoá currentDemeritSkillId
            const skillIdToSave = currentDemeritSkillId;
            const finalPts = currentPts;
            const finalHistory = histArr;
            closeDemeritModal();
            saveDemeritDirectly(skillIdToSave, finalPts, finalHistory);
        }

        function resetDemeritPoints() {
            if (!currentDemeritSkillId) return;

            if (!confirm(currentLang === 'vi' ? 'Xác nhận xóa toàn bộ điểm lỗi của kỹ năng này (sau khi học viên đã học lại)?' : 'Confirm clearing all demerit points for this skill (after retraining)?')) return;

            document.getElementById(`qe-emp-${currentDemeritSkillId}-demeritPoints`).value = '0';
            document.getElementById(`qe-emp-${currentDemeritSkillId}-demeritHistory`).value = '[]';

            alert(currentLang === 'vi' ? 'Đã xóa điểm lỗi.' : 'Demerit points cleared.');
            const skillIdToSave = currentDemeritSkillId;
            closeDemeritModal();
            saveDemeritDirectly(skillIdToSave, 0, []);
        }

        // ============================================================
        // HÀM LƯU ĐIỂM LỖI TRỰC TIẾP VÀO employeeList & SYNC CLOUD
        // Không đọc lại form - patch thẳng object nhân viên hiện tại
        // ============================================================
        async function saveDemeritDirectly(skillId, newPts, newHistory) {
            if (!skillId) return;
            if (currentSelectedIndex < 0 || !employeeList || !employeeList[currentSelectedIndex]) {
                console.warn('[Demerit] Không tìm thấy nhân viên đang sửa (currentSelectedIndex:', currentSelectedIndex, ')');
                return;
            }

            const emp = employeeList[currentSelectedIndex];

            // Xác định đây là kỹ năng MẶC ĐỊNH (Lamination, Gelcoat...) hay TÙY BIẾN dựa trên NHÃN đang
            // hiển thị trong ô "Tên kỹ năng" của dòng đó — vì addCustomSkill() giờ render CẢ kỹ năng mặc
            // định lẫn tùy biến chung trong 1 danh sách động với ID ngẫu nhiên "custom_..." (không còn ID
            // cố định 'lam'/'gel'/... như trước), nên KHÔNG thể suy ra loại kỹ năng chỉ từ tiền tố của
            // skillId như cách cũ — cách cũ khiến demerit của TOÀN BỘ kỹ năng mặc định không bao giờ được
            // ghi vào employeeList (chỉ hiện đúng trên form đang mở), dù vẫn báo "đồng bộ thành công".
            const defaultFieldMap = {
                'Lamination': 'lamination', 'Gelcoat': 'gelcoat', 'Bonding': 'bonding',
                'Assembly': 'assembly', 'FitOut': 'fitout', 'Timber': 'timber',
                'Plumbing': 'plumbing', 'Fabric': 'fabric', 'Maintenance': 'maintenance'
            };

            const dpEl = document.getElementById(`qe-emp-${skillId}-demeritPoints`);
            const row = dpEl ? dpEl.closest('.custom-skill-row') : null;
            const skillLabel = row?.querySelector('.custom-skill-name')?.value?.trim() || '';

            if (skillLabel && defaultFieldMap[skillLabel]) {
                // Kỹ năng mặc định (lamination, gelcoat, ...)
                const fieldName = defaultFieldMap[skillLabel];
                emp[`${fieldName}DemeritPoints`] = newPts;
                emp[`${fieldName}DemeritHistory`] = newHistory;
            } else if (skillLabel && Array.isArray(emp.customSkills)) {
                // Kỹ năng tùy biến - tìm theo label
                const idx = emp.customSkills.findIndex(s => s.label === skillLabel);
                if (idx >= 0) {
                    emp.customSkills[idx].demeritPoints = newPts;
                    emp.customSkills[idx].demeritHistory = newHistory;
                } else {
                    console.warn('[Demerit] Không khớp label kỹ năng tùy biến:', skillLabel);
                }
            } else {
                console.warn('[Demerit] Không xác định được kỹ năng đang sửa (skillId:', skillId, ')');
            }

            // Ghi nhật ký hành động admin
            const now = new Date();
            const timeStr = `${('0' + now.getDate()).slice(-2)}/${('0' + (now.getMonth() + 1)).slice(-2)}/${now.getFullYear()} ${('0' + now.getHours()).slice(-2)}:${('0' + now.getMinutes()).slice(-2)}`;
            adminActionLogs.unshift({
                time: timeStr, timestamp: now.getTime(),
                action: 'CẬP NHẬT', module: 'DEMERIT',
                item: emp.name || emp.empId || 'NV',
                details: { vi: `Điểm lỗi ${skillId} → ${newPts} điểm`, en: `Demerit ${skillId} → ${newPts} pts` }
            });

            // Đồng bộ riêng đúng 1 nhân viên (granular save, 2026-09-23) — khác toàn hệ thống,
            // để 2 admin chấm điểm lỗi 2 nhân viên khác nhau cùng lúc không còn xung đột giả.
            try {
                await syncSingleEmployee(emp.empId, { logEntry: adminActionLogs[0] });
                renderEmployeeList();
                // Hiện toast xanh nhỏ thay vì alert to
                const toastEl = document.createElement('div');
                toastEl.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);background:#10b981;color:white;padding:10px 24px;border-radius:30px;font-weight:bold;font-size:13px;z-index:9999999;box-shadow:0 4px 20px rgba(0,0,0,0.25);transition:opacity 0.4s;';
                toastEl.textContent = (currentLang === 'vi' ? '✅ Điểm lỗi đã đồng bộ lên máy chủ!' : '✅ Demerit synced to server!');
                document.body.appendChild(toastEl);
                setTimeout(() => { toastEl.style.opacity = '0'; setTimeout(() => toastEl.remove(), 400); }, 3000);
            } catch (e) {
                console.error('[Demerit] Sync thất bại:', e);
                if (e && e.isConflict) {
                    // Khác lỗi mạng chung chung — có người khác vừa lưu ĐÚNG nhân viên này, điểm lỗi
                    // vừa chấm CHƯA được lưu, không phải "đã lưu tạm chờ đồng bộ".
                    alert(currentLang === 'vi'
                        ? `⚠️ XUNG ĐỘT DỮ LIỆU: Nhân viên "${emp.name || emp.empId}" vừa được người khác lưu thay đổi. Điểm lỗi CHƯA được lưu. Vui lòng tải lại trang (F5) rồi thử lại.`
                        : `⚠️ DATA CONFLICT: Employee "${emp.name || emp.empId}" was just saved by someone else. Demerit points were NOT saved. Please reload (F5) and try again.`);
                    return;
                }
                const toastEl = document.createElement('div');
                toastEl.style.cssText = 'position:fixed;bottom:30px;left:50%;transform:translateX(-50%);background:#ef4444;color:white;padding:10px 24px;border-radius:30px;font-weight:bold;font-size:13px;z-index:9999999;box-shadow:0 4px 20px rgba(0,0,0,0.25);';
                toastEl.textContent = (currentLang === 'vi' ? '⚠️ Đã lưu tạm – Chưa sync được máy chủ! Kiểm tra mạng LAN.' : '⚠️ Saved locally – Sync failed! Check LAN.');
                document.body.appendChild(toastEl);
                setTimeout(() => { toastEl.style.opacity = '0'; setTimeout(() => toastEl.remove(), 400); }, 5000);
            }
        }

        // ==========================================
        // ADMIN HISTORY LOG (LỊCH SỬ HÀNH ĐỘNG)
        // ==========================================
        function openAdminHistoryModal() {
            document.getElementById('adminHistoryModal').classList.remove('hidden');
            renderAdminHistoryModal();
        }

        function closeAdminHistoryModal() {
            document.getElementById('adminHistoryModal').classList.add('hidden');
        }

        function renderAdminHistoryModal() {
            const container = document.getElementById('adminHistoryLogList');
            const searchInput = document.getElementById('adminHistorySearch');
            const sortSelect = document.getElementById('adminHistorySort');

            if (!container) return;

            const searchTerm = (searchInput ? searchInput.value.toLowerCase() : '');
            const sortOrder = (sortSelect ? sortSelect.value : 'newest');

            // Lọc ra các log thực sự của user, bỏ qua các log hệ thống hoặc meta data
            let validLogs = (adminActionLogs || []).filter(log => {
                return log && log.id !== '_WTP_META_' && log.id !== '_VISIT_META_' &&
                    log.module !== '_SYSTEM_META_' && log.item !== '_WEEKLY_TRAINING_' &&
                    log.item !== '_DAILY_VISITS_';
            });

            if (searchTerm) {
                validLogs = validLogs.filter(log => {
                    const str = JSON.stringify(log).toLowerCase();
                    return str.includes(searchTerm);
                });
            }

            if (validLogs.length === 0) {
                container.innerHTML = `<div class="p-8 text-center text-slate-400 font-bold italic">${currentLang === 'vi' ? 'Chưa có lịch sử thao tác nào.' : 'No action history found.'}</div>`;
                return;
            }

            let html = `
            <table class="w-full text-left border-collapse min-w-[800px]">
                <thead class="sticky top-0 bg-white shadow-sm z-10 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                        <th class="py-3 px-4 font-bold border-b border-slate-200">${currentLang === 'vi' ? 'Thời gian' : 'Time'}</th>
                        <th class="py-3 px-4 font-bold border-b border-slate-200">${currentLang === 'vi' ? 'Hành động' : 'Action'}</th>
                        <th class="py-3 px-4 font-bold border-b border-slate-200">${currentLang === 'vi' ? 'Phân hệ' : 'Module'}</th>
                        <th class="py-3 px-4 font-bold border-b border-slate-200">${currentLang === 'vi' ? 'Đối tượng' : 'Target Item'}</th>
                        <th class="py-3 px-4 font-bold border-b border-slate-200">${currentLang === 'vi' ? 'Chi tiết' : 'Details'}</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 bg-white">
            `;

            // Sắp xếp
            if (sortOrder === 'oldest') {
                validLogs = [...validLogs].reverse();
            }

            html += validLogs.map(log => {
                let actionBadge = '';
                const act = (log.action || '').toUpperCase();

                if (act === 'CREATE' || act === 'ADD' || act === 'ADD NEW' || act === 'THÊM MỚI') {
                    actionBadge = `<span class="px-2 py-1 bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded uppercase tracking-wider text-center inline-block min-w-[65px]">${currentLang === 'vi' ? 'THÊM MỚI' : 'ADD NEW'}</span>`;
                }
                else if (act === 'UPDATE' || act === 'EDIT' || act === 'CẬP NHẬT') {
                    actionBadge = `<span class="px-2 py-1 bg-amber-100 text-amber-700 font-bold text-[10px] rounded uppercase tracking-wider text-center inline-block min-w-[65px]">${currentLang === 'vi' ? 'CẬP NHẬT' : 'EDIT'}</span>`;
                }
                else if (act === 'DELETE' || act === 'REMOVE' || act === 'XÓA') {
                    actionBadge = `<span class="px-2 py-1 bg-rose-100 text-rose-700 font-bold text-[10px] rounded uppercase tracking-wider text-center inline-block min-w-[65px]">${currentLang === 'vi' ? 'XÓA' : 'DELETE'}</span>`;
                }
                else {
                    actionBadge = `<span class="px-2 py-1 bg-slate-100 text-slate-700 font-bold text-[10px] rounded uppercase tracking-wider text-center inline-block min-w-[65px]">${act}</span>`;
                }

                const moduleName = escapeHtml(log.module || '');
                let itemName = log.item || log.id || '';
                if (typeof itemName === 'object') itemName = itemName[currentLang] || itemName.vi || itemName.en || itemName.name || JSON.stringify(itemName);
                // itemName/detailsText có thể chứa dữ liệu do người dùng CHƯA đăng nhập nhập (VD
                // tên trong yêu cầu đăng ký qua QR) — bắt buộc escape trước khi chèn vào innerHTML.
                itemName = escapeHtml(itemName);

                // Format details
                let detailsText = '';
                if (typeof log.details === 'object' && log.details !== null) {
                    detailsText = log.details[currentLang] || log.details.vi || log.details.en || JSON.stringify(log.details);
                } else if (log.details) {
                    detailsText = log.details;
                }

                let detailsHtml = '';
                if (detailsText) {
                    detailsHtml = (typeof formatLogDetailsHtml === 'function' && formatLogDetailsHtml(detailsText, log))
                        || `<span class="text-indigo-600 break-all">${escapeHtml(detailsText)}</span>`;
                } else if (log.url) {
                    detailsHtml = `<span class="text-indigo-600 break-all">${currentLang === 'vi' ? 'URL má»›i' : 'New URL'}: ${escapeHtml(log.url)}</span>`;
                } else {
                    if (act === 'EDIT' || act === 'UPDATE' || act === 'CẬP NHẬT') {
                        detailsHtml = `<span class="text-indigo-600">${currentLang === 'vi' ? 'Đã chỉnh sửa thông tin hiển thị' : 'Edited display name'}</span>`;
                    } else if (act === 'ADD' || act === 'CREATE' || act === 'ADD NEW' || act === 'THÊM MỚI') {
                        detailsHtml = `<span class="text-indigo-600">${currentLang === 'vi' ? 'Đã thêm mục mới' : 'New entry added'}</span>`;
                    } else if (act === 'DELETE' || act === 'REMOVE' || act === 'XÓA') {
                        detailsHtml = `<span class="text-red-500">${currentLang === 'vi' ? 'Đã xóa mục' : 'Entry deleted'}</span>`;
                    }
                }

                // Make sure time format matches Image 2: "16/07/2026 08:06"
                let timeStr = '';
                if (log.date && log.time) {
                    timeStr = `${log.date} ${log.time}`;
                } else if (log.timestamp) {
                    const d = new Date(log.timestamp);
                    timeStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                } else {
                    timeStr = log.time || log.date || '';
                }

                return `
                    <tr class="hover:bg-slate-50 text-sm transition-colors">
                        <td class="py-3 px-4 text-slate-600 whitespace-nowrap">${escapeHtml(timeStr)}</td>
                        <td class="py-3 px-4">${actionBadge}</td>
                        <td class="py-3 px-4 font-bold text-slate-700">${moduleName}</td>
                        <td class="py-3 px-4 font-medium text-slate-800 max-w-[200px] whitespace-normal leading-tight">${itemName}</td>
                        <td class="py-3 px-4 text-xs max-w-[300px] whitespace-normal leading-relaxed">${detailsHtml}</td>
                    </tr>
                `;
            }).join('');

            html += `</tbody></table>`;
            container.innerHTML = html;

            if (typeof lucide !== 'undefined') {
                lucide.createIcons();
            }
        }
    
