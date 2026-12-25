/**
 * js/training-schedule-modal.js
 * Weekly Training Schedule: view/edit modal (info cards, procedure list), Super Admin participant picker (line/dept/role filters), per-day schedule form state.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ===== CHỨC NĂNG THÔNG BÁO & LỊCH HUẤN LUYỆN TUẦN (WEEKLY TRAINING SCHEDULE) =====
        function getTrainingScheduleInfo() {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            let defaultInfo = {
                dateTime: isEn ? 'Every Friday | 14:00 - 16:30' : 'Thứ 6 hàng tuần | 14:00 - 16:30',
                dateTimeVi: 'Thứ 6 hàng tuần | 14:00 - 16:30',
                dateTimeEn: 'Every Friday | 14:00 - 16:30',
                location: isEn ? 'Lamination & Assembly Workshop (Kiosk Area)' : 'Xưởng Lamination & Assembly (Khu Kiosk Trực Quan)',
                locationVi: 'Xưởng Lamination & Assembly (Khu Kiosk Trực Quan)',
                locationEn: 'Lamination & Assembly Workshop (Kiosk Area)',
                locationImage: 'img/training-room/training-room.jpg',
                participants: isEn ? 'All Lamination, Assembly, QC workers & upskilling assistants' : 'Toàn bộ công nhân Lamination, Assembly, QC & Thợ phụ nâng bậc',
                participantsVi: 'Toàn bộ công nhân Lamination, Assembly, QC & Thợ phụ nâng bậc',
                participantsEn: 'All Lamination, Assembly, QC workers & upskilling assistants',
                participantsImage: 'img/training-room/participants-list.jpg',
                targetAudienceIds: (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.targetAudienceIds)) ? weeklyTrainingProgram.targetAudienceIds : [],
                scoringNote: '',
                scoringNoteVi: '',
                scoringNoteEn: '',
                updatedBy: 'Super Admin',
                updatedAt: new Date().toLocaleDateString(isEn ? 'en-GB' : 'vi-VN')
            };
            try {
                let savedData = null;
                if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && weeklyTrainingProgram.schedule && typeof weeklyTrainingProgram.schedule === 'object') {
                    savedData = weeklyTrainingProgram.schedule;
                } else {
                    const saved = JSON.parse(localStorage.getItem('sw_training_schedule_info'));
                    if (saved && typeof saved === 'object') savedData = saved;
                }
                if (savedData) {
                    let merged = Object.assign({}, defaultInfo, savedData);
                    if (isEn) {
                        merged.dateTime = merged.dateTimeEn || (String(merged.dateTime).includes('Thứ 6') || String(merged.dateTime).includes('hàng tuần') ? 'Every Friday | 14:00 - 16:30' : merged.dateTime);
                        merged.location = merged.locationEn || (String(merged.location).includes('Phòng Huấn Luyện') ? 'Training Room - Office Area' : (String(merged.location).includes('Xưởng') || String(merged.location).includes('Kiosk Trực Quan') ? 'Lamination & Assembly Workshop (Kiosk Area)' : merged.location));
                        merged.participants = merged.participantsEn || ((String(merged.participants).includes('Đốc Công') || String(merged.participants).includes('Quản Đốc')) ? 'Supervisors, Team Leaders and all ASS3 members' : (String(merged.participants).includes('Toàn bộ') || String(merged.participants).includes('Thợ phụ') ? 'All Lamination, Assembly, QC workers & upskilling assistants' : merged.participants));
                        merged.scoringNote = merged.scoringNoteEn || merged.scoringNote || '';
                    } else {
                        merged.dateTime = merged.dateTimeVi || merged.dateTime;
                        merged.location = merged.locationVi || merged.location;
                        merged.participants = merged.participantsVi || merged.participants;
                        merged.scoringNote = merged.scoringNoteVi || merged.scoringNote || '';
                    }
                    if (String(merged.scoringNote).includes('tích lũy') || String(merged.scoringNote).includes('Học viên') || String(merged.scoringNote).includes('Attendees earning points')) {
                        merged.scoringNote = '';
                    }
                    if (!merged.locationImage) merged.locationImage = 'img/training-room/training-room.jpg';
                    if (!merged.participantsImage) merged.participantsImage = 'img/training-room/participants-list.jpg';
                    if (!Array.isArray(merged.targetAudienceIds)) {
                        merged.targetAudienceIds = (weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.targetAudienceIds)) ? weeklyTrainingProgram.targetAudienceIds : [];
                    }
                    return merged;
                }
            } catch (e) { }
            return defaultInfo;
        }

        function openTrainingScheduleModal(specificDayId = null) {
            const modal = document.getElementById('trainingScheduleModal');
            if (!modal) {
                console.error("Lỗi: Không tìm thấy element trainingScheduleModal!");
                return;
            }
            try {
                const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
                const info = getTrainingScheduleInfo() || {};

                let displayDateTime = info.dateTime || (isEn ? 'Every Friday | 14:00 - 16:30' : 'Thứ 6 | 14:00 - 16:30');
                let displayLocation = info.location || (isEn ? 'Main Workshop' : 'Xưởng chính');
                let displayParticipants = info.participants || (isEn ? 'All factory workers' : 'Toàn bộ công nhân xưởng');

                if (specificDayId) {
                    const specificInfo = (info.dailySchedules || []).find(s => s.dayId === specificDayId);
                    if (specificInfo) {
                        displayDateTime = `${specificInfo.dayId} | ${specificInfo.slotTime || (isEn ? '16:00 - 17:20' : '16:00 - 17:20')}`;
                        if (specificInfo.location) displayLocation = specificInfo.location;
                        if (specificInfo.participants) displayParticipants = specificInfo.participants;
                    }
                } else if (info.dailySchedules && info.dailySchedules.length > 0) {
                    const exactDates = info.dailySchedules.filter(s => s.dayId && s.dayId.includes('/'));
                    if (exactDates.length > 0) {
                        if (exactDates.length === 1) {
                            displayDateTime = `${exactDates[0].dayId} | ${exactDates[0].slotTime || '16:00 - 17:20'}`;
                        } else {
                            const firstDayParts = exactDates[0].dayId.split('/');
                            const lastDayParts = exactDates[exactDates.length - 1].dayId.split('/');
                            const firstDayStr = firstDayParts.length >= 2 ? `${firstDayParts[0]}/${firstDayParts[1]}` : exactDates[0].dayId;
                            const lastDayStr = lastDayParts.length >= 2 ? `${lastDayParts[0]}/${lastDayParts[1]}` : exactDates[exactDates.length - 1].dayId;
                            const uniqueSlots = [...new Set(exactDates.map(s => s.slotTime || '16:00 - 17:20'))];
                            const slotStr = uniqueSlots.length === 1 ? uniqueSlots[0] : (isEn ? 'Various times' : 'Nhiều khung giờ');
                            displayDateTime = `${exactDates.length} ${isEn ? 'Sessions' : 'Buổi'} (${firstDayStr} - ${lastDayStr}) | ${slotStr}`;
                        }

                        const locs = [...new Set(exactDates.map(s => s.location).filter(Boolean))];
                        if (locs.length > 0) displayLocation = locs.join(' & ');

                        const parts = [...new Set(exactDates.map(s => s.participants).filter(Boolean))];
                        if (parts.length > 0) displayParticipants = parts.join('; ');
                    }
                }

                let titleTextEl = document.getElementById('tsViewTitleText');
                if (titleTextEl) {
                    if (specificDayId) {
                        titleTextEl.innerText = isEn ? `TRAINING ON ${specificDayId}` : `HUẤN LUYỆN NGÀY ${specificDayId}`;
                    } else {
                        titleTextEl.innerText = isEn ? 'UPCOMING TRAINING PROCEDURES' : 'CÁC BÀI HUẤN LUYỆN SẮP TỚI';
                    }
                }

                const elDateTime = document.getElementById('tsViewDateTime');
                if (elDateTime) elDateTime.innerText = displayDateTime;
                const elLocation = document.getElementById('tsViewLocation');
                if (elLocation) elLocation.innerText = displayLocation;
                const elParticipants = document.getElementById('tsViewParticipants');
                if (elParticipants) elParticipants.innerText = displayParticipants;
                const elParticipantsCount = document.getElementById('tsViewParticipantsCountText');
                if (elParticipantsCount) {
                    const countSelected = Array.isArray(info.targetAudienceIds) ? info.targetAudienceIds.length : (Array.isArray(weeklyTrainingProgram?.targetAudienceIds) ? weeklyTrainingProgram.targetAudienceIds.length : 0);
                    if (countSelected > 0) {
                        elParticipantsCount.innerText = isEn ? `Click to view ${countSelected} selected participants` : `Nhấn để xem danh sách (${countSelected} nhân viên đã chọn)`;
                    } else {
                        elParticipantsCount.innerText = isEn ? 'Click to view participants list' : 'Nhấn để xem danh sách nhân viên tham dự';
                    }
                }
                const elNote = document.getElementById('tsViewCustomScoringNote');
                if (elNote) {
                    if (info.scoringNote) {
                        const urlRegex = /(https?:\/\/[^\s,]+)/g;
                        const urls = [];
                        let textContent = info.scoringNote;
                        let match;
                        while ((match = urlRegex.exec(info.scoringNote)) !== null) {
                            urls.push(match[0]);
                        }
                        textContent = textContent.replace(urlRegex, '').trim();
                        const safeText = textContent.replace(/</g, "&lt;").replace(/>/g, "&gt;");

                        let formattedHTML = safeText ? `<p class="mb-2">${safeText}</p>` : '';

                        if (urls.length > 0) {
                            formattedHTML += `<div class="mt-3 flex flex-wrap gap-3">`;
                            urls.forEach((url, idx) => {
                                let isDoc = url.toLowerCase().includes('.pdf') || url.includes('drive.google.com') || url.includes('sharepoint.com') || url.includes('docs.google.com');
                                let thumbContent = '';
                                if (isDoc) {
                                    thumbContent = `
                                        <div class="w-full h-full flex items-center justify-center bg-slate-800 group-hover:bg-slate-700 transition-colors">
                                            <i data-lucide="file-text" class="w-8 h-8 text-amber-500/70 group-hover:scale-110 transition-transform"></i>
                                            <span class="absolute bottom-1 right-1 text-[8px] font-bold text-amber-400/80 bg-slate-900/60 px-1 rounded uppercase">PDF/DOC</span>
                                        </div>
                                    `;
                                } else {
                                    thumbContent = `<img src="${url}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" alt="Preview" onerror="this.src='img/training-room/training-room.jpg'"/>`;
                                }

                                formattedHTML += `
                                    <div onclick="openImageModal('${url}', 'VIEW_SCORING_NOTE', '${isEn ? (isDoc ? 'Reference Document' : 'Reference Image') : (isDoc ? 'Tài Liệu Tham Khảo' : 'Ảnh Tham Khảo')} ${idx + 1}')" class="group relative w-32 h-20 rounded-lg overflow-hidden cursor-pointer border border-amber-500/30 hover:border-amber-400 transition-all shadow hover:shadow-amber-500/20 bg-slate-800 flex-shrink-0">
                                        ${thumbContent}
                                        <div class="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-2">
                                            <span class="text-[10px] font-bold text-amber-300 flex items-center gap-1"><i data-lucide="${isDoc ? 'external-link' : 'zoom-in'}" class="w-3 h-3"></i> ${isEn ? (isDoc ? 'Open' : 'View') : (isDoc ? 'Mở Tài Liệu' : 'Xem lớn')}</span>
                                        </div>
                                    </div>
                                `;
                            });
                            formattedHTML += `</div>`;
                        }
                        elNote.innerHTML = formattedHTML;
                        if (typeof lucide !== 'undefined') {
                            lucide.createIcons({ root: elNote });
                        }
                    } else {
                        elNote.innerHTML = '';
                    }
                }

                // Dịch các thẻ tĩnh bên trong modal theo ngôn ngữ hiện tại
                if (typeof currentLang !== 'undefined') {
                    modal.querySelectorAll('[data-vi]').forEach(el => {
                        const trans = el.getAttribute(`data-${currentLang}`);
                        if (trans) el.innerText = trans;
                    });
                }

                // Render procedures list safely
                const listEl = document.getElementById('tsViewProceduresList');
                const countEl = document.getElementById('tsViewCountBadge');
                if (listEl) {
                    let codes = [];
                    if (specificDayId) {
                        const specificInfo = (info.dailySchedules || []).find(s => s.dayId === specificDayId);
                        if (specificInfo && Array.isArray(specificInfo.codes)) {
                            codes = specificInfo.codes;
                        } else if (weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) {
                            codes = weeklyTrainingProgram.codes;
                        }
                    } else {
                        // "Sắp tới" (không chọn ngày cụ thể): chỉ gộp mã quy trình của các buổi HÔM NAY
                        // hoặc trong TƯƠNG LAI. Trước đây dùng thẳng weeklyTrainingProgram.codes — đây là
                        // danh sách gộp CẢ những buổi đã dạy xong từ trước (không bao giờ tự rút gọn lại),
                        // nên quy trình của 1 buổi đã qua (VD: hôm qua) vẫn còn hiện ở "Sắp Tới" dù thực
                        // tế không còn lịch nào cho quy trình đó nữa.
                        const parseDayId = (dayId) => {
                            if (!dayId || typeof dayId !== 'string' || !dayId.includes('/')) return null;
                            const parts = dayId.split('/');
                            if (parts.length !== 3) return null;
                            const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
                            return isNaN(d.getTime()) ? null : d;
                        };
                        if (Array.isArray(info.dailySchedules) && info.dailySchedules.length > 0) {
                            const todayStart = new Date();
                            todayStart.setHours(0, 0, 0, 0);
                            const upcomingCodes = [];
                            info.dailySchedules.forEach(s => {
                                const d = parseDayId(s && s.dayId);
                                if (d && d >= todayStart && Array.isArray(s.codes)) {
                                    s.codes.forEach(c => { if (!upcomingCodes.includes(c)) upcomingCodes.push(c); });
                                }
                            });
                            codes = upcomingCodes;
                        } else if (weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) {
                            codes = weeklyTrainingProgram.codes;
                        } else if (weeklyTrainingProgram && typeof weeklyTrainingProgram === 'object' && Array.isArray(weeklyTrainingProgram)) {
                            codes = weeklyTrainingProgram;
                        }
                    }
                    if (countEl) countEl.innerText = codes.length;

                    if (codes.length === 0) {
                        listEl.innerHTML = `<div class="p-6 text-center text-slate-400 italic text-xs">${isEn ? 'No training procedures scheduled yet.' : 'Chưa có bài học / quy trình nào được chọn cho tuần này.'}</div>`;
                    } else {
                        listEl.innerHTML = codes.map(c => {
                            const cleanCode = String(c || '').trim();
                            if (!cleanCode) return '';
                            const matchedFile = (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles))
                                ? pdfFiles.find(f => f && typeof f === 'object' && String(f.code || f.id || '').trim().toLowerCase() === cleanCode.toLowerCase())
                                : null;
                            let titleVi = matchedFile ? matchedFile.title : cleanCode;
                            let badgeTxt = matchedFile ? (matchedFile.code || cleanCode) : cleanCode;
                            // Nội dung không có WI (tên tự đặt 2 ngôn ngữ): hiện tên theo ngôn ngữ đang chọn, thẻ nhãn "Chủ đề/Topic"
                            if (!matchedFile && typeof _getTtSuggestionTopicsBilingual === 'function') {
                                const _tt = _getTtSuggestionTopicsBilingual([cleanCode]);
                                const _t = isEn ? _tt.en[0] : _tt.vi[0];
                                if (_t && _t !== cleanCode) { titleVi = _t; badgeTxt = isEn ? 'Topic' : 'Chủ đề'; }
                                else if (_t) { titleVi = _t; }
                            }
                            const safeBadge = String(badgeTxt || '').replace(/'/g, "\\'");
                            const safeTitle = String(titleVi || cleanCode || '').replace(/'/g, "\\'");
                            return `
                                <div class="group flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl hover:shadow-md transition cursor-pointer" onclick="openTrainingProcedureResources('${safeBadge}', '${safeTitle}')">
                                    <div class="flex items-center gap-2.5 min-w-0">
                                        <span class="px-2 py-0.5 bg-amber-100 text-amber-800 font-extrabold text-[10px] rounded border border-amber-300 shrink-0">${badgeTxt}</span>
                                        <span class="font-bold text-xs md:text-sm text-slate-800 group-hover:text-acme-blue transition truncate">${titleVi}</span>
                                    </div>
                                    <i data-lucide="chevron-right" class="w-4 h-4 text-slate-400 group-hover:text-acme-blue shrink-0"></i>
                                </div>
                            `;
                        }).join('');
                    }
                }

                // Check if user is Super Admin to show Edit Button (nút edit chỉ hiện ra khi đăng nhập tài khoản super admin)
                let isSuper = false;
                try {
                    isSuper = (sessionStorage.getItem('sw_is_superadmin') === 'true' || localStorage.getItem('sw_is_superadmin') === 'true');
                } catch (err) { }

                const btnOpenEdit = document.getElementById('btnTsOpenEdit');
                if (btnOpenEdit) {
                    if (isSuper) {
                        btnOpenEdit.classList.remove('hidden');
                        btnOpenEdit.style.display = '';
                    } else {
                        btnOpenEdit.classList.add('hidden');
                        btnOpenEdit.style.display = 'none';
                    }
                }

                const lastUpdatedEl = document.getElementById('tsLastUpdatedText');
                if (lastUpdatedEl && info.updatedBy) {
                    const prefix = isEn ? 'Last updated:' : 'Cập nhật lần cuối:';
                    lastUpdatedEl.innerHTML = `${prefix} <strong>${info.updatedBy}</strong> ${info.updatedAt ? `(${info.updatedAt})` : ''}`;
                }

                // Show View content, hide Edit content
                const viewContent = document.getElementById('tsModalViewContent');
                const editContent = document.getElementById('tsModalEditContent');
                const saveBtn = document.getElementById('btnTsSaveSync');
                const closeBtn = document.getElementById('btnTsClose');
                if (viewContent) viewContent.classList.remove('hidden');
                if (editContent) editContent.classList.add('hidden');
                if (saveBtn) saveBtn.classList.add('hidden');
                if (closeBtn) closeBtn.classList.remove('hidden');

            } catch (error) {
                console.error("Lỗi khi xử lý dữ liệu openTrainingScheduleModal:", error);
            }

            modal.classList.remove('hidden');
            modal.style.display = 'flex';
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons(); } catch (e) { }
            }
        }

        function closeTrainingScheduleModal(e) {
            if (e && e.target && e.target.id !== 'trainingScheduleModal' && e.type === 'click') return;
            const modal = document.getElementById('trainingScheduleModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = '';
            }
        }

        // ============================================================================
        // HỆ THỐNG CHỌN NHÂN VIÊN THAM DỰ TRONG CHẾ ĐỘ SUPER ADMIN (BẢNG HUẤN LUYỆN)
        // ============================================================================
        window._tsEditSelectedEmpIds = new Set();
        window._tsEditValidEmpsCache = [];

        function renderEditTrainingParticipantsSelector(selectedIds = []) {
            window._tsEditSelectedEmpIds = new Set(Array.isArray(selectedIds) ? selectedIds : []);
            window._tsEditValidEmpsCache = (typeof employeeList !== 'undefined' && Array.isArray(employeeList))
                ? employeeList.filter(e => e && typeof e === 'object' && e.empId && e.name && (!e.resigned || window._tsEditSelectedEmpIds.has(String(e.empId))))
                : [];

            const searchInput = document.getElementById('tsEditParticipantsSearch');
            if (searchInput) searchInput.value = '';

            const lineFilter = document.getElementById('tsEditLineFilter');
            const deptFilter = document.getElementById('tsEditDeptFilter');
            const roleFilter = document.getElementById('tsEditRoleFilter');
            if (roleFilter) roleFilter.value = '';

            if (lineFilter) {
                lineFilter.innerHTML = `<option value="" data-vi="-- Tất cả Chuyền --" data-en="-- All Lines --">${currentLang === 'en' ? '-- All Lines --' : '-- Tất cả Chuyền --'}</option>`;
                const lines = [...new Set(window._tsEditValidEmpsCache.map(e => e.line))].filter(Boolean);
                lines.forEach(l => lineFilter.innerHTML += `<option value="${l}">${l}</option>`);
            }
            if (deptFilter) {
                deptFilter.innerHTML = `<option value="" data-vi="-- Tất cả Bộ phận --" data-en="-- All Depts --">${currentLang === 'en' ? '-- All Depts --' : '-- Tất cả Bộ phận --'}</option>`;
                const depts = [...new Set(window._tsEditValidEmpsCache.map(e => e.department))].filter(Boolean);
                depts.forEach(d => deptFilter.innerHTML += `<option value="${d}">${d}</option>`);
            }

            renderEditTrainingParticipantsList();
        }

        function filterEditTrainingParticipantsList() {
            renderEditTrainingParticipantsList();
        }

        function _getFilteredTrainingParticipants() {
            const emps = window._tsEditValidEmpsCache || [];
            const searchInput = document.getElementById('tsEditParticipantsSearch');
            const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
            const selectedLine = document.getElementById('tsEditLineFilter')?.value || '';
            const selectedDept = document.getElementById('tsEditDeptFilter')?.value || '';
            const selectedRole = document.getElementById('tsEditRoleFilter')?.value || '';

            return emps.filter(e => {
                if (selectedLine && e.line !== selectedLine) return false;
                if (selectedDept && e.department !== selectedDept) return false;
                if (selectedRole) {
                    const rank = typeof _getEmpRankLevel === 'function' ? _getEmpRankLevel(e) : (_normVN(String(e.position || e.role || '')).includes('truong') || _normVN(String(e.position || e.role || '')).includes('tl') ? 2 : (_normVN(String(e.position || e.role || '')).includes('doc') || _normVN(String(e.position || e.role || '')).includes('fm') ? 1 : 3));
                    if (selectedRole === 'TL' && rank !== 2) return false;
                    if (selectedRole === 'FM' && rank !== 1) return false;
                    if (selectedRole === 'Worker' && rank !== 3) return false;
                }
                if (query) {
                    const id = String(e.empId || '').toLowerCase();
                    const name = String(e.name || e.fullname || '').toLowerCase();
                    const dept = String(e.department || e.line || e.section || '').toLowerCase();
                    const pos = String(e.position || e.role || '').toLowerCase();
                    return id.includes(query) || name.includes(query) || dept.includes(query) || pos.includes(query);
                }
                return true;
            });
        }

        function renderEditTrainingParticipantsList() {
            const container = document.getElementById('tsEditParticipantsListContainer');
            const countEl = document.getElementById('tsEditSelectedCount');
            if (!container) return;

            if (countEl) countEl.innerText = window._tsEditSelectedEmpIds.size;

            const emps = window._tsEditValidEmpsCache || [];
            if (emps.length === 0) {
                container.innerHTML = `<div class="col-span-full p-4 text-center text-xs text-slate-400 italic">Chưa có dữ liệu nhân viên từ Cột 5.</div>`;
                return;
            }

            const filtered = _getFilteredTrainingParticipants();

            if (filtered.length === 0) {
                container.innerHTML = `<div class="col-span-full p-4 text-center text-xs text-slate-400 italic">Không tìm thấy nhân viên khớp với điều kiện lọc.</div>`;
                return;
            }

            container.innerHTML = filtered.map(e => {
                const empId = String(e.empId || '');
                const isChecked = window._tsEditSelectedEmpIds.has(empId);
                const name = String(e.name || e.fullname || empId);
                const dept = String(e.department || e.line || e.section || 'N/A');
                const avatar = e.avatar || `${__avt(encodeURIComponent(name))}`;
                const safeId = empId.replace(/'/g, "\\'");

                const rank = typeof _getEmpRankLevel === 'function' ? _getEmpRankLevel(e) : (_normVN(String(e.position || e.role || '')).includes('truong') || _normVN(String(e.position || e.role || '')).includes('tl') ? 2 : (_normVN(String(e.position || e.role || '')).includes('doc') || _normVN(String(e.position || e.role || '')).includes('fm') ? 1 : 3));
                const posTxt = String(e.position || e.role || 'Công Nhân');
                const badgeHtml = rank === 2
                    ? `<span class="px-1.5 py-0.5 bg-blue-100 text-blue-700 border border-blue-300 rounded text-[9px] font-black shrink-0">🏷️ ${posTxt}</span>`
                    : (rank === 1
                        ? `<span class="px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded text-[9px] font-black shrink-0">👑 ${posTxt}</span>`
                        : `<span class="text-[9px] text-slate-400 font-medium truncate shrink-0">${posTxt}</span>`);

                return `
                    <div onclick="toggleTsParticipantSelection('${safeId}')" class="flex items-center gap-2 p-2 rounded-xl border ${isChecked ? 'border-amber-500 bg-amber-50 shadow-xs' : 'border-slate-200 bg-white hover:border-slate-300'} transition cursor-pointer select-none">
                        <input type="checkbox" class="w-3.5 h-3.5 text-amber-600 rounded border-slate-300 focus:ring-amber-500 pointer-events-none" ${isChecked ? 'checked' : ''}>
                        <img src="${avatar}" class="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0" onerror="this.src='${__avt(encodeURIComponent(name))}'">
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center justify-between gap-1">
                                <p class="text-[11px] font-bold ${isChecked ? 'text-amber-950' : 'text-slate-800'} truncate">${name}${e.resigned ? ` <span class="ml-1 px-1 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded text-[8px] font-bold uppercase">${currentLang === 'en' ? 'Resigned' : 'Đã nghỉ'}</span>` : ''}</p>
                                ${badgeHtml}
                            </div>
                            <p class="text-[9px] text-slate-500 truncate mt-0.5"><span class="font-bold text-amber-700">${empId}</span> • ${dept}</p>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function toggleTsParticipantSelection(empId) {
            if (!empId) return;
            if (window._tsEditSelectedEmpIds.has(empId)) {
                window._tsEditSelectedEmpIds.delete(empId);
            } else {
                window._tsEditSelectedEmpIds.add(empId);
            }
            renderEditTrainingParticipantsList();
        }

        function selectAllTrainingParticipants() {
            const filtered = _getFilteredTrainingParticipants();
            filtered.forEach(e => {
                if (e.empId) window._tsEditSelectedEmpIds.add(String(e.empId));
            });
            renderEditTrainingParticipantsList();
        }

        function deselectAllTrainingParticipants() {
            const searchInput = document.getElementById('tsEditParticipantsSearch');
            const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
            const selectedLine = document.getElementById('tsEditLineFilter')?.value || '';
            const selectedDept = document.getElementById('tsEditDeptFilter')?.value || '';
            const selectedRole = document.getElementById('tsEditRoleFilter')?.value || '';

            if (!query && !selectedLine && !selectedDept && !selectedRole) {
                window._tsEditSelectedEmpIds.clear();
            } else {
                const filtered = _getFilteredTrainingParticipants();
                filtered.forEach(e => {
                    if (e.empId) window._tsEditSelectedEmpIds.delete(String(e.empId));
                });
            }
            renderEditTrainingParticipantsList();
        }

        let _tsDailySchedules = {};
        let _tsActiveDay = 2; // Default Monday

        function switchTsEditExactDate() {
            const dateInput = document.getElementById('tsEditExactDate').value;
            if (!dateInput) return; // e.g. "2026-07-30"
            const parts = dateInput.split('-');
            if (parts.length !== 3) return;
            const dateStr = `${parts[2]}/${parts[1]}/${parts[0]}`; // DD/MM/YYYY

            _saveCurrentDayInputs();
            _tsActiveDay = dateStr;
            _renderScheduledDatesList();
            _loadDayInputs(dateStr);
        }

        let _tsShowAllDates = false;
        function toggleTsShowAllDates() {
            _tsShowAllDates = !_tsShowAllDates;
            _renderScheduledDatesList();
        }

        function _renderScheduledDatesList() {
            const container = document.getElementById('tsEditScheduledDatesList');
            if (!container) return;
            container.innerHTML = '';

            // Lọc ra cả các ngày chuẩn (có dấu /) và các ngày thứ (2-8) để tương thích ngược
            const dates = Object.keys(_tsDailySchedules);

            dates.sort((a, b) => {
                if (a.includes('/') && b.includes('/')) {
                    const [da, ma, ya] = a.split('/');
                    const [db, mb, yb] = b.split('/');
                    return new Date(ya, ma - 1, da) - new Date(yb, mb - 1, db);
                }
                return a.localeCompare(b);
            });

            // Mặc định chỉ hiện các ngày từ 7 ngày trước trở đi (danh sách có thể rất dài) — nút "Xem tất cả" hiện hết.
            const _cut = new Date(); _cut.setHours(0, 0, 0, 0); _cut.setDate(_cut.getDate() - 7);
            const _isRecent = (d) => {
                if (!d.includes('/')) return true;
                const [dd, mm, yy] = d.split('/');
                return new Date(yy, mm - 1, dd) >= _cut;
            };
            const visibleDates = _tsShowAllDates ? dates : dates.filter(d => _isRecent(d) || d === _tsActiveDay);
            const toggleBtn = document.getElementById('tsEditToggleAllDates');
            if (toggleBtn) {
                const hiddenCount = dates.length - visibleDates.length;
                const en = typeof currentLang !== 'undefined' && currentLang === 'en';
                toggleBtn.textContent = _tsShowAllDates ? (en ? 'Show recent only' : 'Chỉ hiện gần đây')
                    : (hiddenCount > 0 ? (en ? `Show all (${dates.length})` : `Xem tất cả (${dates.length})`) : '');
                toggleBtn.classList.toggle('hidden', !_tsShowAllDates && hiddenCount <= 0);
            }

            if (dates.length === 0) {
                container.innerHTML = `<span class="text-xs text-slate-400 italic">Chưa có ngày nào được lên lịch.</span>`;
            } else {
                visibleDates.forEach(d => {
                    const isSelected = d === _tsActiveDay;
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = `px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-sm transition ${isSelected ? 'bg-acme-blue text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`;

                    let displayStr = d;
                    if (!d.includes('/')) {
                        const mapDow = { '2': 'Thứ 2', '3': 'Thứ 3', '4': 'Thứ 4', '5': 'Thứ 5', '6': 'Thứ 6', '7': 'Thứ 7', '8': 'CN' };
                        displayStr = mapDow[d] || d;
                    } else {
                        const [dd, mm, yy] = d.split('/');
                        const dow = new Date(yy, mm - 1, dd).getDay();
                        displayStr = `${['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][dow]} · ${dd}/${mm}`;
                        if (!_isRecent(d) && !isSelected) btn.className += ' opacity-60';
                    }

                    btn.innerText = displayStr;
                    btn.onclick = () => {
                        if (d.includes('/')) {
                            const [dd, mm, yyyy] = d.split('/');
                            document.getElementById('tsEditExactDate').value = `${yyyy}-${mm}-${dd}`;
                            switchTsEditExactDate();
                        } else {
                            // Tương thích ngược: load form nhưng giữ id là thứ
                            _saveCurrentDayInputs();
                            _tsActiveDay = d;
                            _renderScheduledDatesList();
                            _loadDayInputs(d);
                        }
                    };
                    container.appendChild(btn);
                });
            }

            const data = _tsDailySchedules[_tsActiveDay] || null;
            if (document.getElementById('tsEditDayActive')) document.getElementById('tsEditDayActive').checked = !!data;
            toggleTsEditDayActive();
            _renderTsPostponeUi();
        }

        // ===== DỜI LỊCH =====
        // Buổi bị dời được CHUYỂN sang ngày mới (dailySchedules chỉ giữ buổi thật sự diễn ra nên mọi chức năng khác
        // — điểm danh, mã quy trình nổi bật, thông báo... — không bị ảnh hưởng); dấu vết dời lịch lưu riêng trong
        // schedule.postponements = [{from, to, reason}] để lịch Booking hiển thị ngày cũ là "Đã dời".
        let _tsPostponements = [];
        function _renderTsPostponeUi() {
            const wrap = document.getElementById('tsEditPostponeWrap');
            if (wrap) wrap.classList.toggle('hidden', !(_tsActiveDay && _tsActiveDay.includes('/') && _tsDailySchedules[_tsActiveDay]));
            const list = document.getElementById('tsEditPostponeList');
            if (!list) return;
            const en = typeof currentLang !== 'undefined' && currentLang === 'en';
            list.innerHTML = '';
            _tsPostponements.forEach((p, i) => {
                const chip = document.createElement('span');
                chip.className = 'inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 rounded-lg px-2 py-1';
                chip.title = p.reason || '';
                chip.textContent = `↪ ${p.from.slice(0, 5)} → ${p.to.slice(0, 5)}`;
                const x = document.createElement('button');
                x.type = 'button';
                x.className = 'ml-1 text-amber-700 hover:text-red-600';
                x.title = en ? 'Remove this note' : 'Xóa ghi chú dời lịch này';
                x.textContent = '✕';
                x.onclick = () => { _tsPostponements.splice(i, 1); _renderTsPostponeUi(); };
                chip.appendChild(x);
                list.appendChild(chip);
            });
        }

        // Tự dịch lý do VI<->EN (API /translate, cần đăng nhập — Super Admin đang sửa lịch nên đã đăng nhập). Chỉ điền ô đích khi nó còn trống.
        async function _tsAutoTranslateReason(srcId, dstId) {
            const src = document.getElementById(srcId), dst = document.getElementById(dstId);
            if (!src || !dst) return;
            const text = (src.value || '').trim();
            if (!text || dst.value.trim()) return;
            const token = sessionStorage.getItem('sw_acme_token');
            if (!token || typeof getBackendApiUrls !== 'function') return;
            const oldPh = dst.placeholder;
            dst.placeholder = (typeof currentLang !== 'undefined' && currentLang === 'vi') ? 'Đang dịch...' : 'Translating...';
            try {
                for (const url of getBackendApiUrls('translate')) {
                    try {
                        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify({ text }) });
                        if (!res.ok) continue;
                        const data = await res.json();
                        const out = (data && data[/En$/.test(dstId) ? 'en' : 'vi']) || ''; // API trả {sourceLang, vi, en}
                        if (out && !dst.value.trim()) dst.value = String(out).slice(0, 200);
                        break;
                    } catch (e) { }
                }
            } finally { dst.placeholder = oldPh; }
        }

        function confirmTsPostpone() {
            const en = typeof currentLang !== 'undefined' && currentLang === 'en';
            const from = _tsActiveDay;
            const toInput = document.getElementById('tsPostponeTo')?.value || '';
            let reasonVi = (document.getElementById('tsPostponeReasonVi')?.value || '').trim().slice(0, 200);
            const reasonEn = (document.getElementById('tsPostponeReasonEn')?.value || '').trim().slice(0, 200);
            const reason = reasonVi || reasonEn; // trường cũ (tương thích): ưu tiên tiếng Việt
            if (!from || !from.includes('/') || !_tsDailySchedules[from]) { alert(en ? 'Open a date that has a scheduled session first.' : 'Hãy mở một ngày đang có lịch huấn luyện trước.'); return; }
            if (!toInput) { alert(en ? 'Please pick the new date.' : 'Vui lòng chọn ngày mới.'); return; }
            const [y, m, d] = toInput.split('-');
            const to = `${d}/${m}/${y}`;
            if (to === from) { alert(en ? 'The new date must differ from the current date.' : 'Ngày mới phải khác ngày hiện tại.'); return; }
            if (_tsDailySchedules[to]) { alert(en ? `${to} already has a session. Move or remove that one first.` : `Ngày ${to} đã có lịch huấn luyện. Hãy dời/xóa buổi đó trước.`); return; }
            _saveCurrentDayInputs();
            const src = _tsDailySchedules[from];
            // dayId PHẢI đổi theo ngày mới — mỗi buổi lưu kèm dayId riêng, nếu giữ dayId cũ thì lúc lưu buổi bị ghi về lại ngày cũ
            const moved = Object.assign({}, src, { dayId: to, rescheduledFrom: src.rescheduledFrom || from, rescheduleReason: reason, rescheduleReasonVi: reasonVi, rescheduleReasonEn: reasonEn });
            delete _tsDailySchedules[from];
            _tsDailySchedules[to] = moved;
            // các ghi chú trước đó trỏ vào ngày cũ (chuỗi dời nhiều lần) -> trỏ tiếp sang ngày mới
            _tsPostponements.forEach(p => { if (p.to === from) p.to = to; });
            _tsPostponements = _tsPostponements.filter(p => p.from !== from);
            _tsPostponements.push({ from: from, to: to, reason: reason, reasonVi: reasonVi, reasonEn: reasonEn, codes: Array.isArray(src.codes) ? src.codes.slice(0, 12) : [] });
            document.getElementById('tsEditPostponeBox')?.classList.add('hidden');
            ['tsPostponeReasonVi', 'tsPostponeReasonEn'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
            document.getElementById('tsEditExactDate').value = toInput;
            _tsActiveDay = null;
            switchTsEditExactDate();
        }

        function toggleTsEditDayActive() {
            const isActive = document.getElementById('tsEditDayActive') ? document.getElementById('tsEditDayActive').checked : false;
            const container = document.getElementById('tsEditDayContent');
            if (!container) return;
            const emptyBox = document.getElementById('tsEditDayEmpty');
            if (isActive) {
                container.classList.remove('hidden');
                if (emptyBox) emptyBox.classList.add('hidden');
                if (!_tsDailySchedules[_tsActiveDay]) {
                    _tsDailySchedules[_tsActiveDay] = {}; // Initialize
                }
            } else {
                container.classList.add('hidden');
                if (emptyBox) {
                    emptyBox.classList.remove('hidden');
                    const lbl = document.getElementById('tsEditDayEmptyDate');
                    if (lbl) lbl.textContent = (_tsActiveDay && _tsActiveDay.includes('/')) ? _tsActiveDay : '';
                    if (typeof lucide !== 'undefined' && lucide.createIcons) { try { lucide.createIcons(); } catch (e) { } }
                }
                delete _tsDailySchedules[_tsActiveDay];
            }
            // re-render the list only if we added/removed from empty
            _renderScheduledDatesList_debounced();
        }

        let _tsRenderTimer = null;
        function _renderScheduledDatesList_debounced() {
            if (_tsRenderTimer) clearTimeout(_tsRenderTimer);
            _tsRenderTimer = setTimeout(() => {
                const container = document.getElementById('tsEditScheduledDatesList');
                if (container) {
                    // Avoid re-rendering if active is just toggled, but update the chips
                    _renderScheduledDatesList();
                }
            }, 50);
        }

        // ===== Nội dung huấn luyện không có WI (tên VI + EN) =====
        let _tsCtSeq = 0;
        function addTsCustomTopicRow(vi, en) {
            const box = document.getElementById('tsEditCustomTopics');
            if (!box) return;
            const n = ++_tsCtSeq;
            const row = document.createElement('div');
            row.className = 'ts-ct-row grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2 items-center';
            const mk = (cls, id, ph, val) => {
                const i = document.createElement('input');
                i.type = 'text'; i.id = id; i.className = `${cls} px-3 py-2 border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-amber-500`;
                i.placeholder = ph; i.maxLength = 120; i.value = val || '';
                return i;
            };
            const viIn = mk('ts-ct-vi', `tsCtVi_${n}`, 'Tên tiếng Việt (VD: Huấn luyện thắt dây)', vi);
            const enIn = mk('ts-ct-en', `tsCtEn_${n}`, 'English name (e.g. Knot-tying Training)', en);
            viIn.onblur = () => _tsAutoTranslateReason(viIn.id, enIn.id);
            enIn.onblur = () => _tsAutoTranslateReason(enIn.id, viIn.id);
            const del = document.createElement('button');
            del.type = 'button'; del.title = 'Xóa / Remove';
            del.className = 'px-2.5 py-2 text-red-600 bg-red-100 hover:bg-red-200 rounded-lg text-xs font-bold';
            del.textContent = '✕'; del.onclick = () => row.remove();
            row.append(viIn, enIn, del);
            box.appendChild(row);
        }

        function _renderTsCustomTopicRows(list) {
            const box = document.getElementById('tsEditCustomTopics');
            if (!box) return;
            box.innerHTML = '';
            (Array.isArray(list) ? list : []).forEach(t => addTsCustomTopicRow(t.vi || '', t.en || ''));
        }

        function _readTsCustomTopicRows() {
            const out = [];
            document.querySelectorAll('#tsEditCustomTopics .ts-ct-row').forEach(r => {
                const vi = (r.querySelector('.ts-ct-vi')?.value || '').trim().slice(0, 120);
                const en = (r.querySelector('.ts-ct-en')?.value || '').trim().slice(0, 120);
                if (!vi && !en) return;
                out.push({ key: (en || vi), vi: vi || en, en: en || vi });
            });
            return out;
        }

        function _saveCurrentDayInputs() {
            if (!_tsActiveDay) return;
            if (!_tsDailySchedules[_tsActiveDay]) return; // Not active
            const codesStr = document.getElementById('tsEditCodes')?.value.trim() || '';
            // Nội dung không có WI (tên 2 ngôn ngữ): mỗi dòng có khoá = tên EN (hoặc VI) và nằm luôn trong codes để mọi chỗ khác
            // (chip nội dung, gợi ý toolbox, chatbot) vẫn dùng được; tên đầy đủ song ngữ tra qua customTopics.
            const customTopics = _readTsCustomTopicRows();
            const customKeys = new Set(customTopics.map(t => t.key.toLowerCase()));
            const typedCodes = codesStr ? codesStr.split(',').map(s => s.trim()).filter(Boolean).filter(c => !customKeys.has(c.toLowerCase())) : [];
            const codes = typedCodes.concat(customTopics.map(t => t.key));
            const obj = {
                dateTimeVi: document.getElementById('tsEditDateTimeVi')?.value.trim() || '',
                dateTimeEn: document.getElementById('tsEditDateTimeEn')?.value.trim() || '',
                locationVi: document.getElementById('tsEditLocationVi')?.value.trim() || '',
                locationEn: document.getElementById('tsEditLocationEn')?.value.trim() || '',
                participantsVi: document.getElementById('tsEditParticipantsVi')?.value.trim() || '',
                participantsEn: document.getElementById('tsEditParticipantsEn')?.value.trim() || '',
                locationImage: document.getElementById('tsEditLocationImg')?.value.trim() || '',
                participantsImage: document.getElementById('tsEditParticipantsImg')?.value.trim() || '',
                targetAudienceIds: Array.from(window._tsEditSelectedEmpIds || []),
                codes: codes,
                customTopics: customTopics
            };
            // Giữ lại các trường không nằm trong form (VD rescheduledFrom / rescheduleReason khi buổi được dời lịch)
            _tsDailySchedules[_tsActiveDay] = Object.assign({}, _tsDailySchedules[_tsActiveDay], obj);
        }

        function _loadDayInputs(dayId) {
            const obj = _tsDailySchedules[dayId] || {};
            if (document.getElementById('tsEditDateTimeVi')) document.getElementById('tsEditDateTimeVi').value = obj.dateTimeVi || '';
            if (document.getElementById('tsEditDateTimeEn')) document.getElementById('tsEditDateTimeEn').value = obj.dateTimeEn || '';
            if (document.getElementById('tsEditLocationVi')) document.getElementById('tsEditLocationVi').value = obj.locationVi || '';
            if (document.getElementById('tsEditLocationEn')) document.getElementById('tsEditLocationEn').value = obj.locationEn || '';
            if (document.getElementById('tsEditParticipantsVi')) document.getElementById('tsEditParticipantsVi').value = obj.participantsVi || '';
            if (document.getElementById('tsEditParticipantsEn')) document.getElementById('tsEditParticipantsEn').value = obj.participantsEn || '';
            if (document.getElementById('tsEditLocationImg')) document.getElementById('tsEditLocationImg').value = obj.locationImage || '';
            if (document.getElementById('tsEditParticipantsImg')) document.getElementById('tsEditParticipantsImg').value = obj.participantsImage || '';

            window._tsEditSelectedEmpIds = new Set(obj.targetAudienceIds || []);

            let dailyCodes = obj.codes;
            if (!dailyCodes) {
                if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) {
                    dailyCodes = weeklyTrainingProgram.codes;
                } else {
                    dailyCodes = [];
                }
            }
            const _ctKeys = new Set((obj.customTopics || []).map(t => String(t.key || '').toLowerCase()));
            if (document.getElementById('tsEditCodes')) document.getElementById('tsEditCodes').value = dailyCodes.filter(c => !_ctKeys.has(String(c).toLowerCase())).join(', ');
            _renderTsCustomTopicRows(obj.customTopics || []);
            if (typeof renderEditTrainingParticipantsSelector === 'function') {
                renderEditTrainingParticipantsSelector(Array.from(window._tsEditSelectedEmpIds));
            }
        }

        function openEditTrainingScheduleModal() {
            let isSuper = false;
            try {
                isSuper = (sessionStorage.getItem('sw_is_superadmin') === 'true' || localStorage.getItem('sw_is_superadmin') === 'true');
            } catch (e) { }

            if (!isSuper || !swTokenValid()) {
                loginTarget = 'training-schedule';
                openAdminLoginModal();
                return;
            }

            try {
                const info = getTrainingScheduleInfo() || {};

                _tsDailySchedules = {};
                if (Array.isArray(info.dailySchedules) && info.dailySchedules.length > 0) {
                    info.dailySchedules.forEach(s => {
                        if (s.dayId) _tsDailySchedules[s.dayId] = s;
                    });
                }
                _tsPostponements = Array.isArray(info.postponements) ? info.postponements.map(p => Object.assign({}, p)) : [];

                const now = new Date();
                const d = now.getDate();
                const m = now.getMonth() + 1;
                const y = now.getFullYear();
                const todayStr = (d < 10 ? '0' + d : d) + '/' + (m < 10 ? '0' + m : m) + '/' + y;
                const todayInput = y + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);

                document.getElementById('tsEditExactDate').value = todayInput;

                // Initialize _tsActiveDay but don't overwrite if it exists, let switchTsEditExactDate handle
                _tsActiveDay = null; // force initial load
                switchTsEditExactDate();


                const noteVi = document.getElementById('tsEditScoringNoteVi') || document.getElementById('tsEditScoringNote');
                if (noteVi) noteVi.value = info.scoringNoteVi || info.scoringNote || '';
                const noteEn = document.getElementById('tsEditScoringNoteEn');
                if (noteEn) noteEn.value = info.scoringNoteEn || info.scoringNote || '';

                // Codes initialization is now handled by _loadDayInputs when switchTsEditExactDate runs

                const viewContent = document.getElementById('tsModalViewContent');
                const editContent = document.getElementById('tsModalEditContent');
                const btnOpenEdit = document.getElementById('btnTsOpenEdit');
                const btnSaveSync = document.getElementById('btnTsSaveSync');
                if (viewContent) viewContent.classList.add('hidden');
                if (editContent) editContent.classList.remove('hidden');
                if (btnOpenEdit) btnOpenEdit.classList.add('hidden');
                if (btnSaveSync) btnSaveSync.classList.remove('hidden');
                if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                    try { lucide.createIcons(); } catch (e) { }
                }
            } catch (err) {
                console.error("Lỗi khi mở form sửa lịch openEditTrainingScheduleModal:", err);
            }
        }

        function cancelEditTrainingSchedule() {
            document.getElementById('tsModalViewContent').classList.remove('hidden');
            document.getElementById('tsModalEditContent').classList.add('hidden');
            document.getElementById('btnTsOpenEdit').classList.remove('hidden');
            document.getElementById('btnTsSaveSync').classList.add('hidden');
        }

        // Đính kèm sẵn tên đầy đủ song ngữ của từng mã quy trình (VD "GWI-000" -> "GWI-000 Hướng
        // Dẫn Cơ Bản Về Sợi") và thông tin cơ bản của từng nhân viên được chọn tham gia, ngay lúc
        // Super Admin bấm Lưu — để lưu kèm trong lịch huấn luyện (phục vụ các tác vụ nhắc nhở bên ngoài). Lý do: Apps Script
        // (chạy trên máy chủ Google, tách biệt hoàn toàn với mạng nội bộ công ty) không thể tự gọi
        // ngược vào máy chủ chính (10.0.0.10) để tra tên quy trình/nhân sự lúc gửi mail nhắc nhở tự
        // động mỗi sáng — nên phải tính sẵn ở đây (nơi có đủ dữ liệu pdfFiles/employeeList) và gửi kèm.
        function _enrichDayScheduleForExport(dayObj) {
            const codes = Array.isArray(dayObj.codes) ? dayObj.codes : [];
            const topics = _getTtSuggestionTopicsBilingual(codes, dayObj.customTopics);
            const codeDetails = codes.map((c, i) => ({
                code: c,
                viTitle: topics.vi[i] || c,
                enTitle: topics.en[i] || c
            }));

            const ids = Array.isArray(dayObj.targetAudienceIds) ? dayObj.targetAudienceIds : [];
            const validEmp = (typeof employeeList !== 'undefined' && Array.isArray(employeeList)) ? employeeList : [];
            const attendeeDetails = validEmp
                .filter(e => e && ids.includes(e.empId))
                .map(e => ({ empId: e.empId, name: e.name || '', position: e.position || e.role || '', department: e.department || '', line: e.line || '' }));

            return Object.assign({}, dayObj, { codeDetails, attendeeDetails });
        }

        // postimg.cc đã chết vĩnh viễn (hết hạn SSL 9/2026) — mọi link ảnh trỏ về domain này PHẢI
        // không bao giờ được ghi lại vào DB, dù dữ liệu cũ/tab cũ nào đó vô tình nạp lại giá trị này
        // (đã xảy ra 2 lần với đúng bộ ảnh rubric "Reviewed by:" trong locationImage/participantsImage/
        // scoringNote — người dùng report lại y hệt tình trạng cũ dù đã sửa xong trước đó). Đây là lớp
        // chặn cuối cùng ngay tại điểm lưu, không phụ thuộc vào việc tìm ra chính xác vì sao dữ liệu cũ
        // đó quay lại được (tab cũ để mở nhiều ngày, cache localStorage, v.v).
        function _stripDeadPostimgLinks(value, fieldLabel) {
            if (!value || typeof value !== 'string' || !value.includes('postimg.cc')) return value;
            const cleaned = value
                .replace(/https?:\/\/i?\.?postimg\.cc\/\S+/gi, '')
                .replace(/[,\s]{2,}/g, ' ')
                .replace(/^[,\s]+|[,\s]+$/g, '')
                .trim();
            console.warn(`[Acme] Đã chặn ghi đè "${fieldLabel}" bằng link postimg.cc đã chết:`, value, '->', cleaned || '(rỗng, sẽ dùng ảnh mặc định)');
            return cleaned;
        }

        async function saveAndSyncTrainingSchedule() {
            // token hết hạn/không có -> đăng nhập lại rồi tự lưu tiếp (giữ nguyên nội dung đang sửa)
            if (typeof swTokenValid === 'function' && !swTokenValid()) { swEnsureLogin(saveAndSyncTrainingSchedule); return; }
            _saveCurrentDayInputs();

            let dailyArray = [];
            let allCodesSet = new Set();
            Object.keys(_tsDailySchedules).forEach(key => {
                if (_tsDailySchedules[key]) {
                    const dayObj = _tsDailySchedules[key];
                    const dayCodes = Array.isArray(dayObj.codes) ? dayObj.codes : [];
                    dayCodes.forEach(c => allCodesSet.add(c));
                    if (dayObj.locationImage) dayObj.locationImage = _stripDeadPostimgLinks(dayObj.locationImage, `Ảnh địa điểm (${key})`);
                    if (dayObj.participantsImage) dayObj.participantsImage = _stripDeadPostimgLinks(dayObj.participantsImage, `Ảnh học viên (${key})`);
                    dailyArray.push({ ...(_enrichDayScheduleForExport(dayObj)), dayId: key }); // key (ngày đang lưu) luôn thắng dayId cũ nằm trong dữ liệu
                }
            });

            const firstActive = dailyArray[0] || {};
            const rawDateTimeVi = firstActive.dateTimeVi || '';
            const rawDateTimeEn = firstActive.dateTimeEn || '';
            const rawLocationVi = firstActive.locationVi || '';
            const rawLocationEn = firstActive.locationEn || '';
            const rawParticipantsVi = firstActive.participantsVi || '';
            const rawParticipantsEn = firstActive.participantsEn || '';
            const rawLocationImg = _stripDeadPostimgLinks(firstActive.locationImage || '', 'Ảnh địa điểm / Location Image');
            const rawParticipantsImg = _stripDeadPostimgLinks(firstActive.participantsImage || '', 'Ảnh học viên / Participants Image');

            const rawScoringNoteVi = _stripDeadPostimgLinks((document.getElementById('tsEditScoringNoteVi') || document.getElementById('tsEditScoringNote'))?.value.trim() || '', 'Ghi chú chấm điểm (VI) / Scoring Note (VI)');
            const rawScoringNoteEn = _stripDeadPostimgLinks(document.getElementById('tsEditScoringNoteEn')?.value.trim() || '', 'Ghi chú chấm điểm (EN) / Scoring Note (EN)');

            const codes = Array.from(allCodesSet);

            const editorName = sessionStorage.getItem('sw_current_admin_name') || localStorage.getItem('sw_last_authed_user') || "Super Admin";
            const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + new Date().toLocaleDateString('vi-VN');

            const dateTimeVi = rawDateTimeVi || 'Thứ 6 hàng tuần | 14:00 - 16:30';
            const locationVi = rawLocationVi || 'Xưởng Lamination & Assembly (Khu Kiosk Trực Quan)';
            const participantsVi = rawParticipantsVi || 'Toàn bộ công nhân Lamination, Assembly, QC & Thợ phụ nâng bậc';

            const scheduleInfo = {
                dateTime: dateTimeVi,
                dateTimeVi: dateTimeVi,
                dateTimeEn: rawDateTimeEn || (dateTimeVi.includes('Thứ 6') ? 'Every Friday | 14:00 - 16:30' : dateTimeVi),
                location: locationVi,
                locationVi: locationVi,
                locationEn: rawLocationEn || (locationVi.includes('Xưởng') || locationVi.includes('Phòng') ? 'Lamination & Assembly Workshop (Kiosk Area)' : locationVi),
                locationImage: rawLocationImg || 'img/training-room/training-room.jpg',
                participants: participantsVi,
                participantsVi: participantsVi,
                participantsEn: rawParticipantsEn || (participantsVi.includes('Toàn bộ') || participantsVi.includes('Thợ phụ') ? 'All Lamination, Assembly, QC workers & upskilling assistants' : participantsVi),
                participantsImage: rawParticipantsImg || 'img/training-room/participants-list.jpg',
                scoringNote: rawScoringNoteVi,
                scoringNoteVi: rawScoringNoteVi,
                scoringNoteEn: rawScoringNoteEn || rawScoringNoteVi,
                updatedBy: editorName,
                updatedAt: timeStr,
                targetAudienceIds: firstActive.targetAudienceIds || [],
                dailySchedules: dailyArray,
                // ghi chú dời lịch — chỉ giữ những ngày cũ hiện không còn buổi nào (đã dời thật)
                postponements: _tsPostponements.filter(p => p && p.from && p.to && !_tsDailySchedules[p.from])
            };

            if (!weeklyTrainingProgram || typeof weeklyTrainingProgram !== 'object') {
                weeklyTrainingProgram = { codes: codes, schedule: scheduleInfo, targetAudienceIds: firstActive.targetAudienceIds || [] };
            } else {
                weeklyTrainingProgram.codes = codes;
                weeklyTrainingProgram.schedule = scheduleInfo;
                weeklyTrainingProgram.targetAudienceIds = firstActive.targetAudienceIds || [];
            }

            localStorage.setItem('weeklyTrainingProgram', JSON.stringify(weeklyTrainingProgram));
            localStorage.setItem('sw_training_schedule_info', JSON.stringify(scheduleInfo));

            // Lưu lịch huấn luyện lên máy chủ (PostgreSQL) qua endpoint riêng /api/weekly-training — không phụ thuộc
            // khóa version toàn hệ thống nên không còn báo nhầm "người khác đã sửa". PHẢI await + kiểm tra kết quả:
            // chỉ gửi Telegram / báo thành công SAU KHI máy chủ đã ghi thật.
            let savedOk = false;
            try {
                savedOk = await syncWeeklyTrainingToServer(codes, editorName, scheduleInfo);
            } catch (err) {
                alert(err && err.message ? err.message : (typeof currentLang !== 'undefined' && currentLang === 'en' ? 'Session expired, please log in again!' : 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!'));
                return;
            }
            if (!savedOk) {
                alert(typeof currentLang !== 'undefined' && currentLang === 'en' ? 'Failed to save to server! Check your connection and try again.' : 'Lưu lên máy chủ thất bại! Kiểm tra kết nối mạng rồi thử lại.');
                return;
            }
            // Đồng bộ nền bản sao trong dữ liệu tổng (không chặn, bỏ qua lỗi/xung đột)
            if (typeof syncDatabaseToCloud === 'function') {
                try { Promise.resolve(syncDatabaseToCloud(true)).catch(() => { }); } catch (e) { }
            }

            // Broadcast to other tabs
            try { new BroadcastChannel('acme_portal_sync').postMessage({ type: 'TRAINING_SCHEDULE_UPDATE', data: weeklyTrainingProgram }); } catch (err) { }

            // Chỉ gửi Telegram SAU KHI lưu server thành công (xem giải thích ở khối try/catch trên).
            if (typeof sendSystemLogAlert === 'function') {
                sendSystemLogAlert({
                    time: new Date().toLocaleString('vi-VN'),
                    action: 'CẬP NHẬT LỊCH HUẤN LUYỆN TUẦN SONG NGỮ',
                    module: 'ĐÀO TẠO & CHỨNG NHẬN',
                    item: `${codes.length} bài huấn luyện | ${dateTimeVi}`,
                    details: {
                        vi: `Cập nhật lịch đào tạo (VN/EN): ${dateTimeVi} - ${locationVi}. Học viên: ${participantsVi}. Người sửa: ${editorName}`,
                        en: `Training schedule updated: ${scheduleInfo.dateTimeEn} - ${scheduleInfo.locationEn}. Participants: ${scheduleInfo.participantsEn}. Edited by: ${editorName}`
                    }
                });
            }

            alert(typeof currentLang !== 'undefined' && currentLang === 'en' ? '🎉 Bilingual training schedule saved to the system!' : '🎉 Đã lưu & đồng bộ Lịch Huấn Luyện Tuần song ngữ lên hệ thống thành công!');
            openTrainingScheduleModal(); // Refresh modal view
            if (typeof filterAndRenderWi === 'function') filterAndRenderWi(); // Refresh Column 1
        }

