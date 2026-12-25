/**
 * js/workshop-hub-attendance-visits.js
 * Workshop GPS/satellite location hub (zoom animation, photo viewer), Interactive Attendance List modal, training-procedure resource lookup, and 7-day visit counter tracking.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        function updateWorkshopSatelliteLayers(stepIdx, isFlying) {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            _currentZoomLevelIndex = stepIdx;
            const curLevel = _workshopZoomLevels[stepIdx] || _workshopZoomLevels[4];

            // Cập nhật chuyển động CSS smooth cho 5 lớp bản đồ mà KHÔNG reload iframe (chống chớp đen)
            for (let i = 0; i < _workshopZoomLevels.length; i++) {
                const layer = document.getElementById(`sat-layer-${i}`);
                if (!layer) continue;
                if (i === stepIdx) {
                    layer.style.transform = 'scale(1.0)';
                    layer.style.opacity = '1';
                    layer.style.pointerEvents = 'auto';
                } else if (i < stepIdx) {
                    layer.style.transform = 'scale(1.6)';
                    layer.style.opacity = '0';
                    layer.style.pointerEvents = 'none';
                } else {
                    layer.style.transform = 'scale(0.8)';
                    layer.style.opacity = '0';
                    layer.style.pointerEvents = 'none';
                }
            }

            // Cập nhật thẻ nổi cạnh ghim đỏ
            const satFloatingPhotoCard = document.getElementById('satFloatingPhotoCard');
            if (satFloatingPhotoCard) {
                if (isFlying || stepIdx < 4) {
                    satFloatingPhotoCard.className = "absolute left-1/2 -translate-x-1/2 top-[30%] sm:top-[25%] z-[70] bg-slate-900/95 border-2 border-amber-400 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex items-center gap-3 cursor-pointer hover:scale-105 transition duration-300 group backdrop-blur-md opacity-0 pointer-events-none scale-75";
                } else {
                    satFloatingPhotoCard.className = "absolute left-1/2 -translate-x-1/2 top-[30%] sm:top-[25%] z-[70] bg-slate-900/95 border-2 border-amber-400 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex items-center gap-3 cursor-pointer hover:scale-105 transition duration-300 group backdrop-blur-md opacity-100 pointer-events-auto scale-100 animate-bounce-short";
                }
            }

            // Cập nhật text trạng thái mượt mà
            const satStatusTitle = document.getElementById('satStatusTitle');
            const satStatusDesc = document.getElementById('satStatusDesc');
            const satStatusBar = document.getElementById('satStatusBar');
            const satStatusIconWrap = document.getElementById('satStatusIconWrap');

            if (satStatusTitle) {
                satStatusTitle.className = `text-xs font-black ${isFlying ? 'text-yellow-300 animate-pulse' : 'text-emerald-400'} uppercase tracking-wide`;
                satStatusTitle.innerText = isFlying
                    ? (isEn ? '🚀 AUTO-FLYING FROM OUTER SPACE DOWN TO WORKSHOP...' : '🚀 ĐANG TỰ ĐỘNG BAY TỪ KHÔNG GIAN XUỐNG XƯỞNG...')
                    : (isEn ? '🎯 ARRIVED AT FACTORY WORKSHOP COORDINATES!' : '🎯 ĐÃ ĐÁP CHÍNH XÁC XUỐNG TỌA ĐỘ NHÀ MÁY / XƯỞNG!');
            }
            if (satStatusDesc) {
                satStatusDesc.innerText = isFlying
                    ? (isEn ? `Current Orbit: ${curLevel.nameEn} (Zoom ${curLevel.zoom}x)` : `Tầm nhìn hiện tại: ${curLevel.nameVi} (Phóng đại ${curLevel.zoom}x)`)
                    : (isEn ? 'Exact GPS: 10°45\'33.0"N 106°47\'06.7"E (Lamination & Assembly Workshop)' : 'Tọa độ GPS: 10°45\'33.0"N 106°47\'06.7"E (Xưởng Lamination & Đào tạo)');
            }
            if (satStatusBar) {
                satStatusBar.className = `${isFlying
                    ? "bg-gradient-to-r from-indigo-900/95 via-purple-900/95 to-slate-900 border-indigo-500/60 shadow-indigo-500/20"
                    : "bg-gradient-to-r from-emerald-950/95 via-slate-900 to-teal-950/95 border-emerald-500/60 shadow-emerald-500/20"
                    } rounded-2xl p-3.5 sm:p-4 border shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-300`;
            }
            if (satStatusIconWrap) {
                satStatusIconWrap.className = `w-10 h-10 rounded-xl ${isFlying ? 'bg-indigo-500 animate-bounce' : 'bg-emerald-500'} flex items-center justify-center text-white shrink-0 shadow-md`;
                satStatusIconWrap.innerHTML = `<i data-lucide="${isFlying ? 'rocket' : 'navigation-2'}" class="w-5 h-5 ${isFlying ? 'text-yellow-300' : 'text-white'}"></i>`;
                if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                    try { lucide.createIcons(); } catch (e) { }
                }
            }
        }

        function openInstantWorkshopPhotoViewer(slideIdx, locText) {
            _currentWorkshopSlideIdx = slideIdx;
            const overlay = document.getElementById('workshopInstantPhotoOverlay');
            if (!overlay) {
                renderWorkshopLocationHubUI(locText);
                const newOverlay = document.getElementById('workshopInstantPhotoOverlay');
                if (newOverlay) newOverlay.classList.remove('hidden');
                return;
            }
            const mainImg = document.getElementById('instantPhotoMainImg');
            if (mainImg) mainImg.src = _currentWorkshopImages[_currentWorkshopSlideIdx] || '';
            const label = document.getElementById('instantPhotoSlideLabel');
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            if (label) {
                label.innerText = isEn ? `Photo ${_currentWorkshopSlideIdx + 1} of ${_currentWorkshopImages.length}` : `Ảnh ${_currentWorkshopSlideIdx + 1} / ${_currentWorkshopImages.length}`;
            }
            overlay.classList.remove('hidden');
        }

        function closeInstantWorkshopPhotoViewer() {
            const overlay = document.getElementById('workshopInstantPhotoOverlay');
            if (overlay) overlay.classList.add('hidden');
        }

        function changeInstantWorkshopPhotoSlide(stepOrDiff, locText) {
            if (_currentWorkshopImages.length === 0) return;
            _currentWorkshopSlideIdx = (_currentWorkshopSlideIdx + stepOrDiff + _currentWorkshopImages.length) % _currentWorkshopImages.length;
            openInstantWorkshopPhotoViewer(_currentWorkshopSlideIdx, locText);
        }

        function startAutoSpaceZoom(locText) {
            if (_autoZoomTimer) clearInterval(_autoZoomTimer);
            _currentZoomLevelIndex = 0; // Zoom 4 (Trái Đất)
            renderWorkshopLocationHubUI(locText);

            let steps = [0, 1, 2, 3, 4];
            let stepPtr = 0;
            _autoZoomTimer = setInterval(() => {
                stepPtr++;
                if (stepPtr >= steps.length) {
                    clearInterval(_autoZoomTimer);
                    _autoZoomTimer = null;
                    updateWorkshopSatelliteLayers(4, false);
                } else {
                    updateWorkshopSatelliteLayers(steps[stepPtr], true);
                }
            }, 1200); // 1.2s per cinematic transition without reloading DOM
        }

        function changeWorkshopGallerySlide(stepOrDiff, locText) {
            changeInstantWorkshopPhotoSlide(stepOrDiff, locText);
        }

        function closeWorkshopLocationHubModal() {
            if (_autoZoomTimer) { clearInterval(_autoZoomTimer); _autoZoomTimer = null; }
            closeInstantWorkshopPhotoViewer();
            const modal = document.getElementById('workshopLocationHubModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = '';
            }
        }

        let _currentAttendanceEmpList = [];
        let _currentAttendanceDeptFilter = 'ALL';
        let _currentAttendanceDayFilter = 'ALL';

        function _filterAttendanceDay(dayId) {
            _currentAttendanceDayFilter = dayId;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const validEmp = (typeof employeeList !== 'undefined' && Array.isArray(employeeList)) ? employeeList.filter(e => e && typeof e === 'object' && e.empId && e.name) : [];
            let targetIds = [];

            if (dayId === 'ALL') {
                const allIds = new Set();
                Object.values(window._tsDailyAttendanceMap || {}).forEach(arr => arr.forEach(id => allIds.add(id)));
                targetIds = Array.from(allIds);
            } else {
                targetIds = (window._tsDailyAttendanceMap || {})[dayId] || [];
            }

            if (targetIds.length > 0) {
                const matched = validEmp.filter(e => targetIds.includes(e.empId));
                _currentAttendanceEmpList = matched.length > 0 ? matched : validEmp;
            } else if (dayId !== 'ALL') {
                _currentAttendanceEmpList = [];
            } else {
                _currentAttendanceEmpList = validEmp;
            }

            _currentAttendanceDeptFilter = 'ALL';

            // Đồng bộ dropdown chọn buổi học (phòng khi hàm được gọi bằng đường khác ngoài onchange)
            const daySelectEl = document.getElementById('attendanceModalDaySelect');
            if (daySelectEl && daySelectEl.value !== dayId) daySelectEl.value = dayId;

            // Cập nhật "Đối tượng tham gia chính" & "Lịch trình" theo đúng buổi học đang chọn,
            // thay vì luôn giữ nguyên thông tin của buổi đầu tiên khi chuyển qua buổi khác.
            _updateAttendanceHeaderInfo(dayId);

            const uniqueDepts = [...new Set(_currentAttendanceEmpList.map(e => e.department || e.line || 'Other').filter(Boolean))].sort((a, b) => a.localeCompare(b));
            const depts = ['ALL', ...uniqueDepts];
            const deptButtonsHtml = depts.map(d => {
                const label = d === 'ALL' ? (isEn ? 'All Staff' : 'Tất cả') : d;
                const active = d === _currentAttendanceDeptFilter;
                return `<button type="button" onclick="_filterAttendanceDept('${d.replace(/'/g, "\\'")}')" class="dept-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${active ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${label}</button>`;
            }).join('');
            const deptContainer = document.getElementById('attendanceModalDeptFilters');
            if (deptContainer) deptContainer.innerHTML = deptButtonsHtml;

            _renderAttendanceModalEmpList();
        }

        function _updateAttendanceHeaderInfo(dayId) {
            const audienceEl = document.getElementById('attendanceModalMainAudience');
            const scheduleEl = document.getElementById('attendanceModalScheduleText');
            if (!audienceEl && !scheduleEl) return;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const fullMap = window._tsDailyScheduleFullMap || {};
            const daySchedule = (dayId && dayId !== 'ALL') ? fullMap[dayId] : null;

            if (daySchedule) {
                const audienceText = isEn
                    ? (daySchedule.participantsEn || daySchedule.participantsVi || '')
                    : (daySchedule.participantsVi || daySchedule.participantsEn || '');
                const rawDtVi = daySchedule.dateTimeVi || '';
                const slotVi = rawDtVi.includes('|') ? rawDtVi.split('|')[1].trim() : rawDtVi;
                const rawDtEn = daySchedule.dateTimeEn || rawDtVi;
                const slotEn = rawDtEn.includes('|') ? rawDtEn.split('|')[1].trim() : (rawDtEn || slotVi);
                const slot = isEn ? slotEn : slotVi;
                if (audienceEl) audienceEl.innerText = audienceText || (isEn ? '(Not configured for this session)' : '(Chưa cấu hình cho buổi này)');
                if (scheduleEl) scheduleEl.innerText = `${dayId}${slot ? ' | ' + slot : ''}`;
            } else {
                if (audienceEl) audienceEl.innerText = window._tsAttendanceAllAudienceText || '';
                if (scheduleEl) scheduleEl.innerText = window._tsAttendanceAllScheduleText || '';
            }
        }

        function openInteractiveAttendanceListModal(event) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const info = getTrainingScheduleInfo() || {};
            const participantsText = info.participants || (isEn ? 'Assembly 3 Supervisors, Team Leaders & Members' : 'Quản đốc, các nhóm trưởng và thành viên nhóm Assembly 3');

            const dailySchedules = info.dailySchedules || [];
            window._tsDailyAttendanceMap = {};
            // Lưu trọn vẹn từng buổi học (bao gồm đối tượng/thời gian/địa điểm riêng của buổi đó)
            // để "Đối tượng tham gia chính" & "Lịch trình" có thể đổi theo đúng buổi đang chọn,
            // thay vì luôn hiển thị cố định thông tin của buổi đầu tiên.
            window._tsDailyScheduleFullMap = {};
            let uniqueDays = [];

            if (dailySchedules.length > 0) {
                dailySchedules.forEach(s => {
                    if (s.dayId) {
                        window._tsDailyAttendanceMap[s.dayId] = s.targetAudienceIds || [];
                        window._tsDailyScheduleFullMap[s.dayId] = s;
                        uniqueDays.push(s.dayId);
                    }
                });
                // Sắp xếp theo thứ tự thời gian tăng dần (DD/MM/YYYY) để dropdown luôn logic, dễ tra cứu
                uniqueDays.sort((a, b) => {
                    const pa = String(a).split('/'); const pb = String(b).split('/');
                    if (pa.length === 3 && pb.length === 3) {
                        const da = new Date(pa[2], pa[1] - 1, pa[0]);
                        const db = new Date(pb[2], pb[1] - 1, pb[0]);
                        return da - db;
                    }
                    return String(a).localeCompare(String(b));
                });
            } else {
                const legacyIds = info.targetAudienceIds || (weeklyTrainingProgram ? weeklyTrainingProgram.targetAudienceIds : []) || [];
                window._tsDailyAttendanceMap['ALL'] = legacyIds;
            }

            _currentAttendanceDayFilter = 'ALL';
            let initialTargetIds = [];
            if (uniqueDays.length > 0) {
                const allIds = new Set();
                Object.values(window._tsDailyAttendanceMap).forEach(arr => arr.forEach(id => allIds.add(id)));
                initialTargetIds = Array.from(allIds);
            } else {
                initialTargetIds = window._tsDailyAttendanceMap['ALL'] || [];
            }

            let modal = document.getElementById('interactiveAttendanceHubModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'interactiveAttendanceHubModal';
                modal.className = 'hidden fixed inset-0 z-[285] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 animate-fade-in';
                modal.onclick = (e) => { if (e.target === modal) closeInteractiveAttendanceListModal(); };
                document.body.appendChild(modal);
            }

            // Determine which employees to display
            const validEmp = (typeof employeeList !== 'undefined' && Array.isArray(employeeList))
                ? employeeList.filter(e => e && typeof e === 'object' && e.empId && e.name) : [];

            if (initialTargetIds.length > 0) {
                const matched = validEmp.filter(e => initialTargetIds.includes(e.empId));
                _currentAttendanceEmpList = matched.length > 0 ? matched : validEmp;
            } else {
                _currentAttendanceEmpList = validEmp;
            }
            _currentAttendanceDeptFilter = 'ALL';

            // Get unique departments/lines for quick filter tabs without arbitrary slicing limit
            const uniqueDepts = [...new Set(_currentAttendanceEmpList.map(e => e.department || e.line || 'Other').filter(Boolean))].sort((a, b) => a.localeCompare(b));
            const depts = ['ALL', ...uniqueDepts];

            const deptButtonsHtml = depts.map(d => {
                const label = d === 'ALL' ? (isEn ? 'All Staff' : 'Tất cả') : d;
                const active = d === _currentAttendanceDeptFilter;
                return `<button type="button" onclick="_filterAttendanceDept('${d.replace(/'/g, "\\'")}')" class="dept-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${active ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${label}</button>`;
            }).join('');

            // Dùng dropdown thay vì dãy nút bấm ngang: số buổi học sẽ tăng dần theo thời gian
            // (mỗi tuần thêm vài buổi), nếu vẫn xếp thành hàng nút thì thanh lọc sẽ dài ra vô hạn.
            // Dropdown giữ giao diện gọn gàng dù có bao nhiêu buổi học đi nữa.
            let dayButtonsHtml = '';
            if (uniqueDays.length > 1) {
                dayButtonsHtml = `
                    <div class="flex items-center gap-2 mb-2">
                        <label class="text-[11px] font-bold text-slate-500 shrink-0 flex items-center gap-1">
                            <i data-lucide="calendar-days" class="w-3.5 h-3.5 text-orange-500"></i>
                            <span>${isEn ? 'Session:' : 'Buổi học:'}</span>
                        </label>
                        <select id="attendanceModalDaySelect" onchange="_filterAttendanceDay(this.value)"
                            class="flex-1 min-w-0 text-xs font-bold border border-slate-200 rounded-xl px-3 py-2 bg-white text-slate-700 outline-none focus:ring-2 focus:ring-orange-400 cursor-pointer">
                            <option value="ALL" ${_currentAttendanceDayFilter === 'ALL' ? 'selected' : ''}>${isEn ? `All Sessions (${uniqueDays.length})` : `Tất cả (${uniqueDays.length} buổi)`}</option>
                            ${uniqueDays.map(d => `<option value="${d}" ${_currentAttendanceDayFilter === d ? 'selected' : ''}>${d}</option>`).join('')}
                        </select>
                    </div>`;
            }

            const scheduleAggregateText = document.getElementById('tsViewDateTime') ? document.getElementById('tsViewDateTime').innerText : '';
            // Lưu lại giá trị tổng hợp (khi chọn "Tất cả") để có thể phục hồi khi người dùng chuyển qua lại
            window._tsAttendanceAllAudienceText = participantsText;
            window._tsAttendanceAllScheduleText = scheduleAggregateText;

            modal.innerHTML = `
                <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-hidden shadow-2xl border border-slate-200 flex flex-col pointer-events-auto animate-scale-up">
                    <!-- Header -->
                    <div class="bg-gradient-to-r from-amber-600 to-orange-600 p-4 sm:p-5 text-white flex items-center justify-between shrink-0">
                        <div class="flex items-center gap-2.5">
                            <div class="p-2 bg-white/20 rounded-xl">
                                <i data-lucide="users-2" class="w-6 h-6 text-white"></i>
                            </div>
                            <div>
                                <h3 class="font-black text-base sm:text-lg uppercase tracking-wide">${isEn ? 'Participants & Attendance List' : 'ĐỐI TƯỢNG & DANH SÁCH THAM GIA'}</h3>
                            </div>
                        </div>
                        <button onclick="closeInteractiveAttendanceListModal()" class="text-white/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10 transition">
                            <i data-lucide="x" class="w-6 h-6"></i>
                        </button>
                    </div>

                    <!-- Body -->
                    <div class="p-5 overflow-y-auto space-y-4 flex-1 flex flex-col">
                        <!-- Tổng quan đối tượng & Thời gian -->
                        <div class="bg-amber-50 border border-amber-200 rounded-2xl p-4 shrink-0 grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <div class="text-[11px] font-extrabold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                    <i data-lucide="target" class="w-4 h-4 text-amber-600"></i>
                                    <span>${isEn ? 'Main Target Audience' : 'Đối tượng tham gia chính'}</span>
                                </div>
                                <div class="text-sm font-black text-slate-800" id="attendanceModalMainAudience">${participantsText}</div>
                            </div>
                            <div class="pt-3 md:pt-0 md:border-l border-amber-200 md:pl-4 border-t md:border-t-0">
                                <div class="text-[11px] font-extrabold text-amber-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                    <i data-lucide="calendar-clock" class="w-4 h-4 text-amber-600"></i>
                                    <span>${isEn ? 'Schedule' : 'Lịch trình'}</span>
                                </div>
                                <div class="text-sm font-black text-slate-800" id="attendanceModalScheduleText">${scheduleAggregateText}</div>
                            </div>
                        </div>

                        <!-- Search and Dept Filters -->
                        <div class="space-y-2.5 shrink-0">
                            <div class="relative mb-2">
                                <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"></i>
                                <input type="text" id="modalAttendanceSearchInput" oninput="_renderAttendanceModalEmpList()" placeholder="${isEn ? 'Search ID, Name or Department...' : 'Tìm kiếm nhanh theo Mã NV, Họ tên hoặc Bộ phận...'}" class="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500 transition placeholder:text-slate-400">
                            </div>
                            ${dayButtonsHtml}
                            <div class="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar" id="attendanceModalDeptFilters">
                                ${deptButtonsHtml}
                            </div>
                        </div>

                        <!-- Danh sách nhân viên -->
                        <div class="flex items-center justify-between text-xs font-black text-slate-600 uppercase tracking-wide px-1 pt-1 shrink-0">
                            <span>${isEn ? 'Staff Member List' : 'Danh Sách Nhân Sự Tham Gia'}</span>
                            <span id="attendanceModalCountBadge" class="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-black text-xs">0 người</span>
                        </div>
                        <div id="attendanceModalEmpListContainer" class="space-y-2 overflow-y-auto flex-1 pr-1 custom-scrollbar min-h-[220px]">
                            <!-- Rendered by _renderAttendanceModalEmpList -->
                        </div>
                    </div>

                    <!-- Footer -->
                    <div class="p-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center shrink-0">
                        <div class="text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
                            <i data-lucide="info" class="w-4 h-4 text-amber-600"></i>
                            <span>${isEn ? 'Please make sure all participants are correctly assigned' : 'Vui lòng kiểm tra kỹ danh sách nhân sự tham gia'}</span>
                        </div>
                        <button type="button" onclick="closeInteractiveAttendanceListModal()" class="px-5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition">
                            ${isEn ? 'Close' : 'Đóng'}
                        </button>
                    </div>
                </div>
            `;

            modal.classList.remove('hidden');
            modal.style.display = 'flex';
            _renderAttendanceModalEmpList();
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons(); } catch (e) { }
            }
        }

        function _filterAttendanceDept(dept) {
            _currentAttendanceDeptFilter = dept;
            const container = document.getElementById('attendanceModalDeptFilters');
            if (container) {
                const btns = container.querySelectorAll('.dept-filter-btn');
                btns.forEach(btn => {
                    if (btn.innerText === dept || (dept === 'ALL' && (btn.innerText === 'Tất cả' || btn.innerText === 'All Staff'))) {
                        btn.className = 'dept-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap bg-amber-500 text-white shadow-sm';
                    } else {
                        btn.className = 'dept-filter-btn px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap bg-slate-100 text-slate-600 hover:bg-slate-200';
                    }
                });
            }
            _renderAttendanceModalEmpList();
        }

        // Tra { code, labelVi, labelEn } bằng CHÍNH mã quy trình (khác findWiLookupMatch() ở
        // skills-quickentry-admin.js — hàm đó tra theo TÊN). Dùng window._skillNameLookup đã được
        // ensureSkillNameLookup() dựng sẵn (giá trị đã strip tiền tố mã khỏi label, khớp đúng với cách
        // tên môn học được lưu trong emp.history).
        function _getSkillLabelsByCode(code) {
            if (!code) return null;
            const lookup = (typeof ensureSkillNameLookup === 'function') ? ensureSkillNameLookup(false) : {};
            const target = String(code).trim().toUpperCase();
            return Object.values(lookup).find(e => e && e.code === target) || null;
        }

        // Kết quả GẦN NHẤT (chưa quá ngày buổi học đang xem) mà emp đã đạt cho ĐÚNG kỹ năng của buổi
        // học này (dò theo mã quy trình "codes", không lấy tràn qua toàn bộ hồ sơ như trước) — đây là
        // điểm khác biệt với logic cũ (lấy điểm CAO NHẤT trong TẤT CẢ kỹ năng, sai hoàn toàn khi buổi
        // học là 1 kỹ năng cụ thể). Trả 'NONE' nếu chưa từng có kết quả nào (lần đầu tham gia kỹ năng
        // này) — bất kể buổi học đang xem là tương lai hay quá khứ.
        // - Buổi TƯƠNG LAI: mọi bản ghi cũ đều <= hôm nay nên tự động là kết quả HIỆN TẠI/trước đó của
        //   họ (VD: đang là Thợ Phụ, sắp học lại) — không có bản ghi "trong tương lai" để lấy nhầm.
        // - Buổi QUÁ KHỨ: lọc bỏ các bản ghi SAU ngày buổi học đó, để không lấy nhầm kết quả của 1 lần
        //   đào tạo lại KHÁC muộn hơn, đảm bảo đúng là kết quả của chính buổi học đang xem.
        // Điểm LT/TH nếu dòng lịch sử có ghi kèm (VD "— Điểm LT/TH: 6/9" hoặc "— Score Th/Pr: 6/9") —
        // không phải mọi dòng đều có (các kỹ năng lưu theo kiểu cũ/đơn giản chỉ có result, không kèm
        // điểm số trong chuỗi hiển thị), trả null nếu không tìm thấy để phía gọi tự biết hiển thị dự phòng.
        function _extractScoreFromCourseText(courseVi, courseEn) {
            const m = String(courseVi || '').match(/Điểm LT\/TH:\s*([\d.]+)\s*\/\s*([\d.]+)/i)
                || String(courseEn || '').match(/Score Th\/Pr:\s*([\d.]+)\s*\/\s*([\d.]+)/i);
            if (!m) return null;
            return { theory: m[1], practice: m[2] };
        }

        // Trả về BẢNG CHI TIẾT từng mã quy trình của buổi học (không gộp lại thành 1 badge duy nhất —
        // trước đây lấy kỹ năng YẾU NHẤT làm đại diện khiến 1 người đã Thợ Chính 2/3 môn nhưng chưa có
        // dữ liệu môn còn lại bị hiển thị như "chưa có chứng chỉ" cho TẤT CẢ, gây hiểu lầm nghiêm trọng).
        // Mỗi phần tử: { code, labelVi, labelEn, status, date, score } — status/date/score tính GẦN
        // NHẤT tính tới sessionDateStr (không lấy kết quả xảy ra SAU buổi học đang xem).
        function _getEmpSkillBreakdownForSession(emp, codes, sessionDateStr) {
            if (!emp || !Array.isArray(codes) || codes.length === 0) return [];
            const normFn = (typeof _normVN === 'function') ? _normVN : (s => (s || '').toLowerCase());
            // Nhiều dòng emp.history có kèm ghi chú điểm/ngày phía sau tên môn (VD "Đánh giá Hướng Dẫn Cơ
            // Bản Về Sợi — Điểm LT/TH: 6/9 (LT: ... - TH: ...)" — xem system-alerts-backup.js chỗ ghép
            // scoreNoteVi/dateNoteVi vào courseVi/courseEn khi lưu kết quả) — dùng lại
            // _dashExtractSkillLabel() đã có sẵn ở ai-dashboard-reports.js (cắt tại dấu "—"/"(" sớm nhất,
            // sau khi bỏ tiền tố "Đào tạo lại:"/"Đánh giá ") rồi bỏ thêm hậu tố " Assessment" bên EN.
            const stripCore = (raw) => {
                let s = (typeof _dashExtractSkillLabel === 'function') ? _dashExtractSkillLabel(raw) : (raw || '').trim();
                return s.replace(/\s+Assessment$/i, '').trim();
            };
            // Khớp MỜ (chứa nhau) giống findWiLookupMatch() ở skills-quickentry-admin.js — dữ liệu
            // emp.history cũ có thể lưu tên rút gọn hơn tên WI hiện tại (VD lịch sử ghi "Secondary
            // Bonding" trong khi tên WI đầy đủ là "Secondary Bonding Application"), nên so khớp CHÍNH
            // XÁC (names.has(...)) sẽ bỏ sót các bản ghi cũ này dù thực chất là cùng 1 kỹ năng.
            const fuzzyMatch = (text, namesSet) => {
                if (!text || text.length < 3 || namesSet.has(text)) return namesSet.has(text);
                for (const n of namesSet) {
                    if (n.length < 3) continue;
                    if (n.includes(text) || text.includes(n)) return true;
                }
                return false;
            };

            const sessionDate = (sessionDateStr && typeof _swSurveyParseDMY === 'function') ? _swSurveyParseDMY(sessionDateStr) : null;
            const history = Array.isArray(emp.history) ? emp.history : [];

            // 1 buổi học có thể gộp NHIỀU mã quy trình cùng lúc (VD "GWI-000, GWI-016" chung 1 buổi) —
            // trả riêng kết quả từng mã, KHÔNG gộp lại thành 1 (xem ghi chú ở đầu hàm — gộp lấy yếu nhất
            // từng gây hiểu lầm là toàn bộ chưa có gì dù thực chất chỉ thiếu/rớt 1 trong nhiều môn).
            return codes.map(code => {
                const entry = _getSkillLabelsByCode(code);
                const labelVi = entry ? entry.labelVi : code;
                const labelEn = entry ? entry.labelEn : code;
                if (!entry) return { code, labelVi, labelEn, status: 'NONE', date: null, score: null };

                const names = new Set();
                if (entry.labelVi) names.add(normFn(entry.labelVi));
                if (entry.labelEn) names.add(normFn(entry.labelEn));

                let bestForCode = null;
                history.forEach(h => {
                    if (!h || !h.date || h.result === 'ABSENT') return;
                    const isMatch = fuzzyMatch(normFn(stripCore(h.courseVi)), names) || fuzzyMatch(normFn(stripCore(h.courseEn)), names);
                    if (!isMatch) return;
                    const hd = (typeof _swSurveyParseDMY === 'function') ? _swSurveyParseDMY(h.date) : null;
                    if (!hd) return;
                    if (sessionDate && hd > sessionDate) return;
                    if (!bestForCode || hd > bestForCode.date) bestForCode = { date: hd, result: h.result, courseVi: h.courseVi, courseEn: h.courseEn };
                });

                if (!bestForCode) return { code, labelVi, labelEn, status: 'NONE', date: null, score: null };
                return {
                    code, labelVi, labelEn,
                    status: bestForCode.result,
                    date: bestForCode.date,
                    score: _extractScoreFromCourseText(bestForCode.courseVi, bestForCode.courseEn)
                };
            });
        }

        function _renderAttendanceModalEmpList() {
            const container = document.getElementById('attendanceModalEmpListContainer');
            const countBadge = document.getElementById('attendanceModalCountBadge');
            if (!container) return;

            const rawSearch = (document.getElementById('modalAttendanceSearchInput')?.value || '').trim();
            const normSearch = (typeof _normVN === 'function') ? _normVN(rawSearch) : rawSearch.toLowerCase();
            const queryTokens = normSearch ? normSearch.split(/\s+/).filter(Boolean) : [];
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';

            const filtered = _currentAttendanceEmpList.filter(emp => {
                if (_currentAttendanceDeptFilter !== 'ALL') {
                    const d = emp.department || emp.line || 'Other';
                    if (d !== _currentAttendanceDeptFilter) return false;
                }
                if (queryTokens.length === 0) return true;
                const empTarget = (typeof _normVN === 'function') ? _normVN(`${emp.name || ''} ${emp.empId || ''} ${emp.department || ''} ${emp.line || ''}`) : `${emp.name || ''} ${emp.empId || ''} ${emp.department || ''} ${emp.line || ''}`.toLowerCase();
                return queryTokens.every(t => empTarget.includes(t));
            });

            if (countBadge) countBadge.innerText = isEn ? `${filtered.length} staff` : `${filtered.length} người`;

            if (filtered.length === 0) {
                container.innerHTML = `<div class="p-8 text-center text-slate-400 italic text-xs">${isEn ? 'No staff members found matching the query.' : 'Không tìm thấy nhân viên nào phù hợp với bộ lọc.'}</div>`;
                return;
            }

            // Chỉ áp dụng badge THEO ĐÚNG kỹ năng của buổi học khi đang xem 1 buổi cụ thể (có mã quy
            // trình xác định được) — khi xem "Tất cả" (gộp nhiều buổi/nhiều kỹ năng khác nhau) không có
            // 1 kỹ năng/ngày duy nhất để so, nên giữ nguyên fallback cũ (điểm cao nhất trong mọi kỹ năng).
            const sessionSchedule = (_currentAttendanceDayFilter && _currentAttendanceDayFilter !== 'ALL')
                ? (window._tsDailyScheduleFullMap || {})[_currentAttendanceDayFilter]
                : null;
            const sessionCodes = (sessionSchedule && Array.isArray(sessionSchedule.codes)) ? sessionSchedule.codes : [];
            const sessionDateStr = _currentAttendanceDayFilter !== 'ALL' ? _currentAttendanceDayFilter : null;
            const hasSessionSkillInfo = sessionCodes.some(c => _getSkillLabelsByCode(c));

            container.innerHTML = filtered.map(emp => {
                let posText = emp.position || 'Công Nhân';
                if (isEn) {
                    if (posText === 'Công Nhân') posText = 'Worker';
                    if (posText === 'Nhóm Trưởng') posText = 'Team Leader';
                    if (posText === 'Quản Đốc') posText = 'Foreman';
                }

                let statusBadge = 'bg-blue-50 text-blue-700 border-blue-200';
                let statusText = isEn ? 'Worker / Trainee' : 'Thợ thực hành';
                let statusIcon = '★';
                let badgeHtml = '';

                if (hasSessionSkillInfo) {
                    // Hiện RIÊNG từng mã quy trình của buổi học (không gộp lại 1 badge duy nhất) — nếu
                    // gộp lấy kỹ năng yếu nhất làm đại diện, 1 người Thợ Chính 2/3 môn nhưng thiếu dữ
                    // liệu 1 môn sẽ hiện như "chưa có gì" cho TẤT CẢ, gây hiểu lầm là cả 3 đều chưa có.
                    const breakdown = (typeof _getEmpSkillBreakdownForSession === 'function')
                        ? _getEmpSkillBreakdownForSession(emp, sessionCodes, sessionDateStr) : [];
                    const chipStyle = (status) => {
                        if (status === 'MASTER' || status === 'PASS') return { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: '✓', label: isEn ? 'Master' : 'Thợ Chính' };
                        if (status === 'ASSISTANT') return { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: '⚡', label: isEn ? 'Assistant' : 'Thợ Phụ' };
                        if (status === 'FAIL') return { cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: '✕', label: isEn ? 'Fail' : 'Chưa Đạt' };
                        return { cls: 'bg-slate-100 text-slate-500 border-slate-200', icon: '○', label: isEn ? 'None yet' : 'Chưa có' };
                    };
                    badgeHtml = breakdown.map(b => {
                        const st = chipStyle(b.status);
                        const scoreTxt = b.score ? `${b.score.theory}/${b.score.practice}` : st.label;
                        return `<span class="px-2 py-0.5 rounded-lg text-[9px] font-black ${st.cls} border flex items-center gap-1 shadow-2xs whitespace-nowrap">
                            <span>${st.icon}</span><span>${b.code}: ${scoreTxt}</span>
                        </span>`;
                    }).join('');
                } else {
                    // Fallback cũ: dùng khi xem "Tất cả" (nhiều buổi/kỹ năng gộp lại, không có 1 kỹ
                    // năng cụ thể để so đúng) — hiển thị điểm cao nhất trong toàn bộ hồ sơ như trước.
                    const getAvg = (val) => {
                        if (typeof val === 'object' && val !== null) {
                            const th = Number(val.theory);
                            const pr = Number(val.practice);
                            if (!isNaN(th) && !isNaN(pr)) return (th + pr) / 2;
                            if (!isNaN(pr)) return pr;
                            if (!isNaN(th)) return th;
                        }
                        if (val === 'PASS') return 9;
                        if (typeof val === 'number' && !isNaN(val)) return val;
                        return 0;
                    };

                    let allSkillVals = [
                        emp.lamination, emp.gelcoat, emp.bonding, emp.assembly,
                        emp.fitout, emp.timber, emp.plumbing, emp.fabric, emp.maintenance,
                        emp.solar, emp.electrical, emp.cnc
                    ];
                    if (emp.customSkills && Array.isArray(emp.customSkills)) {
                        emp.customSkills.forEach(cs => allSkillVals.push(cs.val));
                    }

                    const validScores = allSkillVals.map(v => getAvg(v)).filter(s => s > 0);
                    if (validScores.length > 0) {
                        const maxScore = Math.max(...validScores);
                        if (maxScore >= 8) {
                            statusBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                            statusText = isEn ? 'Master / Senior' : 'Thợ Chính (Master)';
                            statusIcon = '✓';
                        } else if (maxScore >= 5) {
                            statusBadge = 'bg-amber-50 text-amber-800 border-amber-200';
                            statusText = isEn ? 'Assistant Level' : 'Thợ Phụ (Assistant)';
                            statusIcon = '⚡';
                        }
                    }
                }

                return `
                <div class="flex items-center justify-between p-3.5 bg-white border border-slate-200/80 rounded-2xl shadow-xs transition-all duration-200">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="w-11 h-11 rounded-full overflow-hidden border-2 border-amber-200/80 shrink-0 shadow-xs relative">
                            <img src="${emp.avatar || `${__avt(encodeURIComponent(emp.name))}`}" class="w-full h-full object-cover">
                        </div>
                        <div class="min-w-0">
                            <div class="flex items-center gap-2">
                                <span class="font-black text-sm text-slate-800 truncate">${emp.name}</span>
                                <span class="px-2 py-0.5 bg-slate-100 text-slate-700 font-extrabold text-[10px] rounded border border-slate-200 shrink-0">ID: ${emp.empId}</span>
                            </div>
                            <div class="text-xs font-semibold text-slate-500 truncate mt-0.5">${posText} • <span class="text-acme-blue font-bold">${emp.department || emp.line || 'Workshop'}</span></div>
                        </div>
                    </div>
                    <div class="flex flex-col items-end gap-1 shrink-0">
                        ${badgeHtml || `<span class="px-2.5 py-1 rounded-xl text-[10px] font-black ${statusBadge} border flex items-center gap-1 shadow-2xs">
                            <span>${statusIcon}</span>
                            <span>${statusText}</span>
                        </span>`}
                    </div>
                </div>
                `;
            }).join('');

            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons(); } catch (e) { }
            }
        }

        function closeInteractiveAttendanceListModal() {
            const modal = document.getElementById('interactiveAttendanceHubModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = '';
            }
        }

        function showTrainingParticipantsImage(event) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const info = getTrainingScheduleInfo() || {};
            let imgUrl = info.participantsImage || 'img/training-room/participants-list.jpg';
            const label = isEn ? 'Participants Attendance List & Qualifying Criteria' : 'Danh Sách Học Viên / Đối Tượng Tham Gia';
            if (typeof openImageModal === 'function') {
                openImageModal(imgUrl, 'VIEW_PARTICIPANTS_LIST', label);
            }
        }

        function openTrainingProcedureResources(codeStr, title) {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const cleanCode = String(codeStr || '').trim();
            const cleanTitle = String(title || cleanCode).trim();
            const lowerCode = cleanCode.toLowerCase();
            // Exact/precision matching function against code and title
            const isPreciseMatch = (item) => {
                if (!item || typeof item !== 'object') return false;
                const itemCode = String(item.code || item.id || '').trim().toLowerCase();
                const itemName = String(item.name || item.vi || item.en || item.title || '').trim().toLowerCase();
                const itemPath = String(item.path || item.url || item.link || '').trim().toLowerCase();

                if (lowerCode && itemCode) {
                    if (itemCode === lowerCode || itemCode.startsWith(lowerCode + '-') || itemCode.startsWith(lowerCode + ' ') || itemCode.includes(lowerCode)) {
                        return true;
                    }
                }
                if (lowerCode && lowerCode.length >= 3 && (itemName.includes(lowerCode) || itemPath.includes(lowerCode))) {
                    return true;
                }
                return false;
            };

            // 1. Tìm các tài liệu Cột 1 (Quy trình WI)
            const matchedWi = (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles))
                ? pdfFiles.filter(f => isPreciseMatch(f)) : [];

            // 2. Tìm Infographic / Mindmap
            const validResources = (typeof allResources !== 'undefined' && Array.isArray(allResources))
                ? allResources.filter(r => r && typeof r === 'object' && r.path) : [];

            const matchedInfo = validResources.filter(r => r.type === 'image' && isPreciseMatch(r));

            // 3. Tìm Video đào tạo
            const matchedVideos = validResources.filter(r => r.type === 'video' && isPreciseMatch(r));

            // Xây dựng Modal hiển thị các tài liệu liên quan cho người dùng chọn tùy ý
            let modal = document.getElementById('trainingProcedureResourcesModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'trainingProcedureResourcesModal';
                modal.className = 'hidden fixed inset-0 z-[280] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in';
                modal.onclick = (e) => { if (e.target === modal) closeTrainingProcedureResourcesModal(); };
                document.body.appendChild(modal);
            }

            let htmlContent = `
                <div class="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200" onclick="event.stopPropagation()">
                    <!-- Header -->
                    <div class="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 text-white p-5 sm:p-6 flex items-center justify-between relative overflow-hidden shrink-0">
                        <div class="flex items-center gap-3 relative z-10 min-w-0">
                            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg shrink-0">
                                <i data-lucide="library" class="w-6 h-6"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-2 flex-wrap mb-1">
                                    <span class="px-2 py-0.5 bg-yellow-400 text-blue-950 font-black text-[10px] rounded uppercase">${cleanCode}</span>
                                    <span class="text-[11px] font-bold text-blue-200">${isEn ? 'RELATED TRAINING MATERIALS' : 'TÀI LIỆU ĐÀO TẠO LIÊN QUAN'}</span>
                                </div>
                                <h3 class="text-base sm:text-lg font-black text-white leading-tight truncate">${cleanTitle}</h3>
                            </div>
                        </div>
                        <button onclick="closeTrainingProcedureResourcesModal()" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0 relative z-10">
                            <i data-lucide="x" class="w-5 h-5"></i>
                        </button>
                    </div>

                    <!-- Content body -->
                    <div class="p-5 sm:p-6 overflow-y-auto space-y-6 bg-slate-50/60 flex-grow">
                        <p class="text-xs text-slate-600 font-medium bg-blue-50/80 p-3 rounded-xl border border-blue-100 flex items-center gap-2">
                            <i data-lucide="info" class="w-4 h-4 text-blue-600 shrink-0"></i>
                            <span>${isEn ? 'Below are all Work Instructions, Infographics, and Videos related to this procedure. You can choose any item to view freely:' : 'Dưới đây là toàn bộ Quy trình WI (Cột 1), Infographic và Video đào tạo liên quan đến bài học này. Bạn có thể nhấn chọn xem bất kỳ tài liệu nào:'}</span>
                        </p>

                        <!-- GRID 3 CỘT CHO CÁC NHÓM TÀI LIỆU -->
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
                            <!-- Nhóm 1: Cột 1 - WI -->
                            <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
                                <div class="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                    <h4 class="text-xs font-black uppercase tracking-wider text-blue-800 flex items-center gap-2">
                                        <i data-lucide="file-text" class="w-4 h-4 text-blue-600"></i>
                                        <span>${isEn ? '1. WORK INSTRUCTIONS (WI)' : '1. QUY TRÌNH WI (CỘT 1)'}</span>
                                    </h4>
                                    <span class="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold text-[10px] rounded-full">${matchedWi.length}</span>
                                </div>
                                <div class="space-y-2.5 flex-grow">
            `;

            if (matchedWi.length === 0) {
                htmlContent += `<div class="text-center py-6 text-slate-400 text-xs italic">${isEn ? 'No direct WI match found.' : 'Chưa có file WI riêng biệt khớp chính xác.'}</div>`;
            } else {
                matchedWi.forEach(wi => {
                    const titleVi = String(isEn ? (wi.en || wi.vi || cleanTitle) : (wi.vi || wi.en || cleanTitle)).replace(/'/g, "\\'");
                    const pathUrl = String(wi.path || wi.url || wi.link || '#').replace(/'/g, "\\'");
                    htmlContent += `
                        <div onclick="closeTrainingProcedureResourcesModal(); openDocumentModal('${pathUrl}', '${titleVi}', 'WI')" class="p-3 bg-slate-50 hover:bg-blue-50/70 border border-slate-200/80 hover:border-blue-300 rounded-xl transition cursor-pointer flex items-center justify-between group">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <span class="p-2 bg-blue-100 text-blue-700 rounded-lg shrink-0"><i data-lucide="file-check" class="w-4 h-4"></i></span>
                                <div class="min-w-0">
                                    <span class="text-xs font-bold text-slate-800 group-hover:text-blue-700 block truncate">${isEn ? (wi.en || wi.vi || cleanTitle) : (wi.vi || wi.en || cleanTitle)}</span>
                                    <span class="text-[10px] font-semibold text-slate-400">${wi.code || cleanCode} | ${wi.category || 'WI'}</span>
                                </div>
                            </div>
                            <span class="px-2.5 py-1 bg-blue-600 text-white font-bold text-[10px] rounded-lg group-hover:bg-blue-700 transition shrink-0">${isEn ? 'View' : 'Xem ngay'}</span>
                        </div>
                    `;
                });
            }

            htmlContent += `
                                </div>
                            </div>

                            <!-- Nhóm 2: Infographic / Mindmap -->
                            <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
                                <div class="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                    <h4 class="text-xs font-black uppercase tracking-wider text-amber-800 flex items-center gap-2">
                                        <i data-lucide="image" class="w-4 h-4 text-amber-600"></i>
                                        <span>${isEn ? '2. INFOGRAPHICS & MINDMAPS' : '2. INFOGRAPHIC & SƠ ĐỒ TƯ DUY'}</span>
                                    </h4>
                                    <span class="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full">${matchedInfo.length}</span>
                                </div>
                                <div class="space-y-2.5 flex-grow">
            `;

            if (matchedInfo.length === 0) {
                htmlContent += `<div class="text-center py-6 text-slate-400 text-xs italic">${isEn ? 'No Infographics available.' : 'Chưa có Infographic / Sơ đồ tư duy.'}</div>`;
            } else {
                matchedInfo.forEach(info => {
                    const titleVi = String(isEn ? (info.en || info.name || info.vi || cleanTitle) : (info.name || info.vi || info.en || cleanTitle)).replace(/'/g, "\\'");
                    const pathUrl = String(info.path || '#').replace(/'/g, "\\'");
                    htmlContent += `
                        <div onclick="closeTrainingProcedureResourcesModal(); openImageModal('${pathUrl}', 'VIEW_INFOGRAPHIC', '${titleVi}')" class="p-3 bg-slate-50 hover:bg-amber-50/70 border border-slate-200/80 hover:border-amber-300 rounded-xl transition cursor-pointer flex items-center justify-between group">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-10 h-10 rounded-lg bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center border">
                                    <img src="${info.path}" onerror="this.src='img/training-room/training-room.jpg'" class="w-full h-full object-cover">
                                </div>
                                <div class="min-w-0">
                                    <span class="text-xs font-bold text-slate-800 group-hover:text-amber-700 block truncate">${isEn ? (info.en || info.name || info.vi) : (info.name || info.vi || info.en)}</span>
                                    <span class="text-[10px] font-semibold text-amber-700 uppercase">🌟 Infographic</span>
                                </div>
                            </div>
                            <span class="px-2.5 py-1 bg-amber-600 text-white font-bold text-[10px] rounded-lg group-hover:bg-amber-700 transition shrink-0">${isEn ? 'View' : 'Xem ngay'}</span>
                        </div>
                    `;
                });
            }

            htmlContent += `
                                </div>
                            </div>

                            <!-- Nhóm 3: Video đào tạo -->
                            <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col">
                                <div class="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                    <h4 class="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-2">
                                        <i data-lucide="video" class="w-4 h-4 text-emerald-600"></i>
                                        <span>${isEn ? '3. TRAINING VIDEOS' : '3. VIDEO ĐÀO TẠO THỰC HÀNH'}</span>
                                    </h4>
                                    <span class="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded-full">${matchedVideos.length}</span>
                                </div>
                                <div class="space-y-2.5 flex-grow">
            `;

            if (matchedVideos.length === 0) {
                htmlContent += `<div class="text-center py-6 text-slate-400 text-xs italic">${isEn ? 'No videos available.' : 'Chưa có Video đào tạo.'}</div>`;
            } else {
                matchedVideos.forEach(vid => {
                    let videoId = "";
                    if (vid.path) {
                        const ytMatch = vid.path.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                        if (ytMatch && ytMatch[1]) videoId = ytMatch[1];
                    }
                    const thumbUrl = vid.thumb ? vid.thumb : (videoId ? `img/reports/report-1.jpg` : '');
                    const embedUrl = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : (vid.path || '#');
                    const titleVi = String(isEn ? (vid.en || vid.name || vid.vi || 'Video') : (vid.name || vid.vi || vid.en || 'Video')).replace(/'/g, "\\'");

                    htmlContent += `
                        <div onclick="closeTrainingProcedureResourcesModal(); openDocumentModal('${embedUrl.replace(/'/g, "\\'")}', '${titleVi}', 'VIEW_VIDEO')" class="p-3 bg-slate-50 hover:bg-emerald-50/70 border border-slate-200/80 hover:border-emerald-300 rounded-xl transition cursor-pointer flex items-center justify-between group">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-12 h-9 rounded-lg bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center relative">
                                    ${thumbUrl ? `<img src="${thumbUrl}" class="w-full h-full object-cover">` : ''}
                                    <i data-lucide="play-circle" class="w-5 h-5 text-white absolute"></i>
                                </div>
                                <div class="min-w-0">
                                    <span class="text-xs font-bold text-slate-800 group-hover:text-emerald-700 block truncate">${isEn ? (vid.en || vid.name || vid.vi) : (vid.name || vid.vi || vid.en)}</span>
                                    <span class="text-[10px] font-semibold text-emerald-700 uppercase">🎥 Video Training</span>
                                </div>
                            </div>
                            <span class="px-2.5 py-1 bg-emerald-600 text-white font-bold text-[10px] rounded-lg group-hover:bg-emerald-700 transition shrink-0">${isEn ? 'Watch' : 'Xem ngay'}</span>
                        </div>
                    `;
                });
            }

            htmlContent += `
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Footer -->
                    <div class="p-4 bg-slate-100 border-t flex justify-end shrink-0">
                        <button onclick="closeTrainingProcedureResourcesModal()" class="px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition shadow-md">
                            ${isEn ? 'CLOSE / BACK' : 'ĐÓNG / QUAY LẠI'}
                        </button>
                    </div>
                </div>
            `;

            modal.innerHTML = htmlContent;
            modal.classList.remove('hidden');
            modal.style.display = 'flex';
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons(); } catch (e) { }
            }
        }

        function closeTrainingProcedureResourcesModal() {
            const modal = document.getElementById('trainingProcedureResourcesModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = '';
            }
        }

        // --- TRUY CẬP (7 NGÀY QUA) TRACKING ---
        function getDailyVisitsData() {
            let logVisits = {};
            if (typeof adminActionLogs !== 'undefined' && Array.isArray(adminActionLogs)) {
                const foundMeta = adminActionLogs.find(l => l && (l.id === '_VISIT_META_' || l.item === '_DAILY_VISITS_'));
                if (foundMeta && foundMeta.details) {
                    let rawVisits = foundMeta.details;
                    if (typeof rawVisits === 'string' && rawVisits.startsWith('{')) {
                        try { logVisits = JSON.parse(rawVisits); } catch (e) { }
                    } else if (typeof rawVisits === 'object' && rawVisits !== null) {
                        let str = rawVisits.vi || rawVisits.en;
                        if (typeof str === 'string' && str.startsWith('{')) {
                            try { logVisits = JSON.parse(str); } catch (e) { }
                        } else if (rawVisits['2026-07-21'] || Object.keys(rawVisits).some(k => typeof k === 'string' && k.includes('-'))) {
                            logVisits = rawVisits;
                        }
                    }
                }
            }
            let localVisits = {};
            try { localVisits = JSON.parse(localStorage.getItem('sw_daily_visits')) || {}; } catch (e) { }

            const visitsData = { ...logVisits, ...localVisits };
            Object.keys(logVisits).forEach(k => {
                visitsData[k] = Math.max(Number(logVisits[k] || 0), Number(localVisits[k] || 0));
            });
            Object.keys(localVisits).forEach(k => {
                visitsData[k] = Math.max(Number(visitsData[k] || 0), Number(localVisits[k] || 0));
            });

            if (typeof adminActionLogs !== 'undefined' && Array.isArray(adminActionLogs)) {
                const idx = adminActionLogs.findIndex(l => l && (l.id === '_VISIT_META_' || l.item === '_DAILY_VISITS_'));
                if (idx >= 0 && adminActionLogs[idx]) {
                    const vDetailsStr = JSON.stringify(visitsData);
                    adminActionLogs[idx].details = { vi: vDetailsStr, en: vDetailsStr };
                }
            }
            try { localStorage.setItem('sw_daily_visits', JSON.stringify(visitsData)); } catch (e) { }

            // ĐÃ BỎ: trước đây nếu 7 ngày gần nhất cộng lại bằng 0 thì tự bịa ra 1 dãy số cố định
            // (48,52,65,41,58,62,45 + hôm nay 12) để không hiện "trống" — khiến ô "Truy Cập (7 Ngày
            // Qua)" LUÔN quanh mức ~337 lượt bất kể thực tế, kể cả tuần nghỉ lễ không ai truy cập
            // thật. Trả về đúng số liệu thật (kể cả 0) thay vì số giả để không gây hiểu lầm.
            return visitsData;
        }

        function updateSevenDaysVisitCount() {
            const visitsData = getDailyVisitsData();
            const now = new Date();
            let total7Days = 0;
            for (let i = 6; i >= 0; i--) {
                const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
                const dateKey = d.getFullYear() + '-' + ("0" + (d.getMonth() + 1)).slice(-2) + '-' + ("0" + d.getDate()).slice(-2);
                total7Days += Number(visitsData[dateKey] || 0);
            }
            const countEl = document.getElementById('sevenDaysVisitCount');
            if (countEl) {
                countEl.innerText = total7Days.toLocaleString('vi-VN');
            }
        }

