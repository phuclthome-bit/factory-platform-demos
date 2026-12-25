/**
 * js/training-booking-calendar.js
 * Weekly slot grid + monthly training calendar inside the Booking Calendar modal, and the floating Day-Detail popup (time/location/participants/content quick links).
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // Ngày nghỉ lễ công ty — lấy theo lịch nghỉ lễ 2026 (Quốc Khánh 02-03/09, Giáng Sinh 25/12).
        // Thêm ngày nghỉ khác vào đây khi có lịch mới (Tết, 30/4, 1/5...) — chỉ cần đúng định dạng "YYYY-MM-DD".
        const COMPANY_HOLIDAYS = [
            { date: '2026-09-02', labelVi: 'Nghỉ Lễ Quốc Khánh', labelEn: 'Vietnam National Day' },
            { date: '2026-09-03', labelVi: 'Nghỉ Lễ Quốc Khánh', labelEn: 'Vietnam National Day' },
            { date: '2026-12-25', labelVi: 'Nghỉ Lễ Giáng Sinh', labelEn: 'Christmas Day' },
        ];
        const COMPANY_HOLIDAYS_MAP = new Map(COMPANY_HOLIDAYS.map(h => [h.date, h]));

        function _getHolidayInfo(dateObj) {
            const iso = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
            return COMPANY_HOLIDAYS_MAP.get(iso) || null;
        }

        // ===== CÁC HÀM TƯƠNG TÁC CAO: XEM LỊCH BOOKING KHUNG GIỜ & XEM HÌNH ẢNH XƯỞNG / DANH SÁCH =====
        // Lý do dời lịch theo ngôn ngữ đang chọn (EN/TR dùng bản tiếng Anh; chưa có bản dịch thì rơi về bản còn lại)
        function _ppReasonText(o, isDay) {
            if (!o) return '';
            const en = typeof currentLang !== 'undefined' && currentLang === 'en';
            const vi = (isDay ? (o.rescheduleReasonVi || o.rescheduleReason) : (o.reasonVi || o.reason)) || '';
            const eng = (isDay ? o.rescheduleReasonEn : o.reasonEn) || '';
            return String(en ? (eng || vi) : (vi || eng));
        }

        function showTrainingBookingCalendar(event, navOffset = 0) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const info = getTrainingScheduleInfo() || {};
            const dtStr = String(isEn ? (info.dateTimeEn || info.dateTime) : (info.dateTimeVi || info.dateTime || '')).trim();

            // Xử lý logic phát hiện ngày trong tuần để highlight giống đặt lịch booking
            const daysMap = [
                { id: 2, vi: 'Thứ 2', en: 'Mon', fullVi: 'Thứ Hai', fullEn: 'Monday' },
                { id: 3, vi: 'Thứ 3', en: 'Tue', fullVi: 'Thứ Ba', fullEn: 'Tuesday' },
                { id: 4, vi: 'Thứ 4', en: 'Wed', fullVi: 'Thứ Tư', fullEn: 'Wednesday' },
                { id: 5, vi: 'Thứ 5', en: 'Thu', fullVi: 'Thứ Năm', fullEn: 'Thursday' },
                { id: 6, vi: 'Thứ 6', en: 'Fri', fullVi: 'Thứ Sáu', fullEn: 'Friday' },
                { id: 7, vi: 'Thứ 7', en: 'Sat', fullVi: 'Thứ Bảy', fullEn: 'Saturday' },
                { id: 8, vi: 'Chủ Nhật', en: 'Sun', fullVi: 'Chủ Nhật', fullEn: 'Sunday' }
            ];

            const activeIds = new Set(); // Dùng cho khung "Tuần hiện tại" (weekly grid) — chỉ phản ánh tuần này
            const legacyRecurringIds = new Set(); // Dùng cho lịch tháng — CHỈ chứa các mẫu lặp lại thật sự theo thứ, không bị rò rỉ từ ngày lẻ
            const activeDates = new Set(); // For exact dates like "30/07/2026"
            const slotTimes = {};

            // Xác định khoảng đầu-cuối tuần hiện tại (Thứ 2 -> CN) để biết ngày lẻ (exact date) nào thuộc tuần này,
            // tránh làm 1 buổi huấn luyện đơn lẻ bị hiểu nhầm thành lịch lặp lại cho MỌI tuần trong khung Weekly Grid
            const _wkToday = new Date(); _wkToday.setHours(0, 0, 0, 0);
            const _wkDow = _wkToday.getDay() === 0 ? 6 : _wkToday.getDay() - 1;
            const _wkStart = new Date(_wkToday); _wkStart.setDate(_wkToday.getDate() - _wkDow);
            const _wkEnd = new Date(_wkStart); _wkEnd.setDate(_wkStart.getDate() + 6);

            if (Array.isArray(info.dailySchedules) && info.dailySchedules.length > 0) {
                info.dailySchedules.forEach(d => {
                    const dt = isEn ? (d.dateTimeEn || d.dateTime) : (d.dateTimeVi || d.dateTime || '');
                    let slot = "16:00 - 17:30";
                    if (dt.includes('|')) slot = dt.split('|')[1].trim();
                    else {
                        const timeMatch = dt.match(/(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})/);
                        if (timeMatch) slot = timeMatch[1];
                    }

                    if (d.dayId) {
                        if (String(d.dayId).includes('/')) {
                            activeDates.add(d.dayId);
                            slotTimes[d.dayId] = slot;

                            // Map exact date back to a day of the week — CHỈ để hiển thị trong khung Tuần Hiện Tại,
                            // và CHỈ khi ngày lẻ đó thực sự rơi vào tuần này (không đẩy vào legacyRecurringIds vì
                            // đây là buổi học 1 lần, không phải lịch lặp lại hàng tuần)
                            const parts = String(d.dayId).split('/');
                            if (parts.length === 3) {
                                const dateObj = new Date(parts[2], parseInt(parts[1]) - 1, parts[0]);
                                dateObj.setHours(0, 0, 0, 0);
                                let dow = dateObj.getDay() + 1;
                                if (dow === 1) dow = 8; // Sunday is 8
                                if (dateObj >= _wkStart && dateObj <= _wkEnd) {
                                    activeIds.add(dow);
                                    if (!slotTimes[dow]) slotTimes[dow] = slot;
                                }
                            }
                        } else {
                            activeIds.add(parseInt(d.dayId));
                            legacyRecurringIds.add(parseInt(d.dayId));
                            slotTimes[d.dayId] = slot;
                        }
                    }
                });
            } else {
                // Fallback for old data
                const dtStr = String(isEn ? (info.dateTimeEn || info.dateTime) : (info.dateTimeVi || info.dateTime || '')).trim();
                const dtLower = dtStr.toLowerCase();
                if (dtLower.includes('thứ 2') || dtLower.includes('mon')) activeIds.add(2);
                if (dtLower.includes('thứ 3') || dtLower.includes('tue') || dtLower.includes('& 3') || dtLower.includes(', 3')) activeIds.add(3);
                if (dtLower.includes('thứ 4') || dtLower.includes('wed') || dtLower.includes('& 4') || dtLower.includes(', 4')) activeIds.add(4);
                if (dtLower.includes('thứ 5') || dtLower.includes('thu') || dtLower.includes('& 5') || dtLower.includes(', 5') || dtLower.includes('3 & 5')) activeIds.add(5);
                if (dtLower.includes('thứ 6') || dtLower.includes('fri') || dtLower.includes('& 6') || dtLower.includes(', 6')) activeIds.add(6);
                if (dtLower.includes('thứ 7') || dtLower.includes('sat') || dtLower.includes('& 7') || dtLower.includes(', 7')) activeIds.add(7);
                if (dtLower.includes('chủ nhật') || dtLower.includes('sun') || dtLower.includes('cn')) activeIds.add(8);
                if (activeIds.size === 0) activeIds.add(dtLower.includes('5') ? 5 : 6);

                let slotTime = "16:00 - 17:30";
                if (dtStr.includes('|')) slotTime = dtStr.split('|')[1].trim();
                else {
                    const timeMatch = dtStr.match(/(\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2})/);
                    if (timeMatch) slotTime = timeMatch[1];
                }
                for (let id of activeIds) slotTimes[id] = slotTime;
                // Toàn bộ dữ liệu cũ (không có dailySchedules) là mẫu lặp lại hàng tuần thật sự
                for (let id of activeIds) legacyRecurringIds.add(id);
            }

            const gridEl = document.getElementById('tsBookingWeekGrid');
            if (gridEl) {
                const currentDow = new Date().getDay() === 0 ? 8 : new Date().getDay() + 1;
                gridEl.innerHTML = daysMap.map(day => {
                    const isActive = activeIds.has(day.id);
                    const isToday = day.id === currentDow;
                    let slotTime = slotTimes[day.id] || "16:00 - 17:30";

                    // Tính ngày chính xác (DD/MM/YYYY, có số 0 đứng đầu) của ô này trong tuần hiện tại,
                    // để truyền làm passedDayId cho showDayDetailPopup — GIỐNG HỆT cách lịch tháng đang làm.
                    // Trước đây chỗ này không truyền passedDayId nên hàm showDayDetailPopup không khớp được
                    // với đúng entry trong dailySchedules (vốn lưu dayId dạng ngày cụ thể có số 0 đứng đầu),
                    // fallback về dữ liệu tổng hợp cả tuần (weeklyTrainingProgram.codes/targetAudienceIds)
                    // khiến nội dung/số người tham gia hiển thị sai so với lịch tháng.
                    const _wdToday = new Date();
                    const _wdDow = _wdToday.getDay() === 0 ? 6 : _wdToday.getDay() - 1;
                    const _wdMon = new Date(_wdToday);
                    _wdMon.setDate(_wdToday.getDate() - _wdDow);
                    const _wdOffset = [0, 1, 2, 3, 4, 5, 6][day.id - 2] || 0;
                    const _wdDate = new Date(_wdMon);
                    _wdDate.setDate(_wdMon.getDate() + _wdOffset);
                    const weekDayExactDate = String(_wdDate.getDate()).padStart(2, '0') + '/' + String(_wdDate.getMonth() + 1).padStart(2, '0') + '/' + _wdDate.getFullYear();

                    if (isActive) {
                        return `
                            <div class="${isToday ? 'bg-gradient-to-br from-red-600 via-rose-600 to-red-700 ring-red-400/50 scale-105 z-10 animate-pulse' : 'bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 ring-blue-400/50 hover:scale-105'} text-white p-3 rounded-2xl shadow-md border-2 ${isToday ? 'border-yellow-400 ring-4' : 'border-yellow-300/80 ring-2'} flex flex-col justify-between transform transition duration-200 relative cursor-pointer" onclick="showDayDetailPopup('${weekDayExactDate}', '${slotTime}', '${weekDayExactDate}')" title="${isEn ? 'Click to view details' : 'Nhấn để xem chi tiết chương trình, vị trí và người tham dự'}">
                                ${isToday ? `<span class="absolute -top-3 -right-2 px-2 py-0.5 bg-yellow-400 text-red-900 text-[10px] font-black rounded-lg uppercase shadow-md border border-yellow-200 z-20">${isEn ? 'TODAY' : 'HÔM NAY'}</span>` : ''}
                                <div class="flex items-center justify-between border-b border-white/20 pb-1.5 mb-2">
                                    <span class="text-xs font-black uppercase">${isEn ? day.fullEn : day.fullVi}</span>
                                    <span class="w-2.5 h-2.5 bg-yellow-300 rounded-full animate-ping inline-block"></span>
                                </div>
                                <div class="text-center py-2 bg-white/10 rounded-xl mb-2 backdrop-blur-xs">
                                    <span class="text-[10px] ${isToday ? 'text-rose-100' : 'text-blue-100'} font-bold uppercase block">${isEn ? 'BOOKED SLOT' : 'KHUNG GIỜ BOOKING'}</span>
                                    <span class="text-sm font-black tracking-wide text-yellow-300">${slotTime}</span>
                                </div>
                                <div class="flex items-center justify-center gap-1 text-[10px] font-extrabold ${isToday ? 'bg-yellow-400 text-red-900 shadow-md' : 'bg-emerald-500 text-white shadow-xs'} py-1 px-2 rounded-lg uppercase">
                                    ${isToday ? '<i data-lucide="bell-ring" class="w-4 h-4 animate-bounce"></i>' : '<i data-lucide="check-circle-2" class="w-3 h-3"></i>'}
                                    <span>${isToday ? (isEn ? 'TRAINING TODAY!' : 'LỊCH ĐÀO TẠO HÔM NAY!') : (isEn ? 'ACTIVE TRAINING' : 'CÓ LỊCH ĐÀO TẠO')}</span>
                                </div>
                            </div>
                        `;
                    } else {
                        const _ppW = (Array.isArray(info.postponements) ? info.postponements : []).find(p => p && p.from === weekDayExactDate);
                        return `
                            <div class="${isToday ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-200 opacity-100 scale-105 z-10' : 'bg-white/90 border-slate-200/80 opacity-70 hover:opacity-100'} text-slate-500 p-3 rounded-2xl border flex flex-col justify-between transition relative">
                                ${isToday ? `<span class="absolute -top-3 -right-2 px-2 py-0.5 bg-blue-600 text-white text-[10px] font-black rounded-lg uppercase shadow-md border border-blue-400 z-20">${isEn ? 'TODAY' : 'HÔM NAY'}</span>` : ''}
                                <div class="flex items-center justify-between border-b ${isToday ? 'border-blue-200' : 'border-slate-100'} pb-1.5 mb-2">
                                    <span class="text-xs font-bold uppercase ${isToday ? 'text-blue-800' : 'text-slate-600'}">${isEn ? day.fullEn : day.fullVi}</span>
                                    <span class="w-2 h-2 ${isToday ? 'bg-blue-500' : 'bg-slate-300'} rounded-full"></span>
                                </div>
                                <div class="text-center py-2 ${isToday ? 'bg-blue-100/60' : 'bg-slate-100/60'} rounded-xl mb-2">
                                    <span class="text-[10px] ${isToday ? 'text-blue-500' : 'text-slate-400'} font-medium uppercase block">${isEn ? 'STATUS' : 'TRẠNG THÁI'}</span>
                                    <span class="text-xs font-semibold ${_ppW ? 'text-amber-700' : (isToday ? 'text-blue-700' : 'text-slate-400')}">${_ppW ? `↪ ${isEn ? 'Rescheduled → ' : 'Đã dời → '}${String(_ppW.to).slice(0, 5)}` : (isEn ? 'No Slot' : 'Trống lịch')}</span>
                                </div>
                                <div class="flex items-center justify-center gap-1 text-[10px] font-semibold ${isToday ? 'bg-blue-200/70 text-blue-700' : 'bg-slate-100 text-slate-500'} py-1 px-2 rounded-lg">
                                    <span>${isEn ? 'Available / Free' : 'Tự do / Làm việc'}</span>
                                </div>
                            </div>
                        `;
                    }
                }).join('');
            }

            // Render Lịch Tháng (MONTHLY CALENDAR GRID) thay thế Booking Slot Details
            const monthTitleEl = document.getElementById('tsBookingMonthTitle');
            const now = new Date();

            if (navOffset === 'reset' || typeof window._tsViewMonth === 'undefined') {
                window._tsViewMonth = now.getMonth();
                window._tsViewYear = now.getFullYear();
            } else if (typeof navOffset === 'number' && navOffset !== 0) {
                window._tsViewMonth += navOffset;
                if (window._tsViewMonth > 11) {
                    window._tsViewMonth = 0;
                    window._tsViewYear++;
                } else if (window._tsViewMonth < 0) {
                    window._tsViewMonth = 11;
                    window._tsViewYear--;
                }
            }

            const currentYear = window._tsViewYear;
            const currentMonth = window._tsViewMonth; // 0-based
            const todayDate = (currentYear === now.getFullYear() && currentMonth === now.getMonth()) ? now.getDate() : -1;
            const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

            if (monthTitleEl) {
                const monthNamesVi = ["Tháng 01", "Tháng 02", "Tháng 03", "Tháng 04", "Tháng 05", "Tháng 06", "Tháng 07", "Tháng 08", "Tháng 09", "Tháng 10", "Tháng 11", "Tháng 12"];
                const monthNamesEn = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
                const titleText = isEn ? `MONTHLY TRAINING CALENDAR (${monthNamesEn[currentMonth]} ${currentYear})` : `LỊCH CHI TIẾT CÁC NGÀY TRONG ${monthNamesVi[currentMonth].toUpperCase()}/${currentYear}`;

                monthTitleEl.innerHTML = `
                    <div class="flex items-center gap-2">
                        <span>${titleText}</span>
                        <div class="flex items-center gap-1 ml-2">
                            <button onclick="showTrainingBookingCalendar(event, -1)" class="p-1 hover:bg-slate-200 rounded text-slate-500 transition" title="${isEn ? 'Previous Month' : 'Tháng trước'}"><i data-lucide="chevron-left" class="w-4 h-4"></i></button>
                            <button onclick="showTrainingBookingCalendar(event, 'reset')" class="p-1 hover:bg-slate-200 rounded text-slate-500 transition" title="${isEn ? 'Current Month' : 'Tháng hiện hành'}"><i data-lucide="calendar" class="w-3.5 h-3.5"></i></button>
                            <button onclick="showTrainingBookingCalendar(event, 1)" class="p-1 hover:bg-slate-200 rounded text-slate-500 transition" title="${isEn ? 'Next Month' : 'Tháng sau'}"><i data-lucide="chevron-right" class="w-4 h-4"></i></button>
                        </div>
                    </div>
                `;
                if (typeof lucide !== 'undefined' && lucide.createIcons) {
                    setTimeout(() => lucide.createIcons(), 10);
                }
            }

            const monthGridEl = document.getElementById('tsBookingMonthGrid');
            let defaultSlotTime = info.dateTime || "16:00 - 17:30";
            if (monthGridEl) {
                const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
                const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

                let firstDayIndex = firstDayOfMonth.getDay() - 1;
                if (firstDayIndex < 0) firstDayIndex = 6; // Chủ nhật thành index 6

                let cellsHtml = '';
                for (let i = 0; i < firstDayIndex; i++) {
                    cellsHtml += `<div class="p-2 sm:p-3 bg-slate-50/50 rounded-xl border border-slate-100 opacity-30 min-h-[64px] sm:min-h-[76px]"></div>`;
                }

                // Dời lịch: ngày cũ (không còn buổi) hiện "Đã dời → ngày mới"; ngày mới hiện "Dời từ ngày cũ"
                const _ppMap = new Map();
                (Array.isArray(info.postponements) ? info.postponements : []).forEach(p => { if (p && p.from) _ppMap.set(p.from, p); });
                const _movedFrom = new Map();
                (Array.isArray(info.dailySchedules) ? info.dailySchedules : []).forEach(s => { if (s && s.dayId && s.rescheduledFrom) _movedFrom.set(s.dayId, s.rescheduledFrom); });
                let trainingCountThisMonth = 0;
                const trainingDatesList = [];

                for (let d = 1; d <= daysInMonth; d++) {
                    const dateObj = new Date(currentYear, currentMonth, d);
                    let dayOfWeek = dateObj.getDay() + 1; // 1=Sun => 8 (CN), 2=Mon => 2 (T2), ..., 7=Sat => 7 (T7)
                    if (dateObj.getDay() === 0) dayOfWeek = 8; // Chủ Nhật

                    const dd = d < 10 ? '0' + d : d;
                    const mm = currentMonth + 1 < 10 ? '0' + (currentMonth + 1) : currentMonth + 1;
                    const yyyy = currentYear;
                    const exactDateStr = `${dd}/${mm}/${yyyy}`;

                    const isToday = (d === todayDate);
                    const isTrainingDay = activeDates.has(exactDateStr) || legacyRecurringIds.has(dayOfWeek);
                    const isPastTrainingDay = isTrainingDay && !isToday && dateObj < nowMidnight;
                    const holidayInfo = _getHolidayInfo(dateObj);
                    const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6; // CN hoặc T7
                    // Báo cáo (Cột 5) không phải lúc nào cũng gắn với 1 buổi huấn luyện thật sự trong ngày
                    // đó (VD: báo cáo tổng hợp bằng khen/thành tích) — trước đây những ngày này bị coi như
                    // "Tự do", không có cách nào để xem báo cáo từ lịch Booking. Đánh dấu riêng để vẫn cho
                    // bấm vào xem, dù ngày đó không phải buổi đào tạo.
                    const dayReports = (typeof _dayDetailFindReportsForDate === 'function') ? _dayDetailFindReportsForDate(exactDateStr) : [];
                    const hasReport = !isTrainingDay && dayReports.length > 0;
                    const reportBadgeHtml = `<span class="absolute -top-1.5 -right-1.5 flex items-center gap-0.5 px-1.5 py-0.5 bg-rose-500 text-white text-[8px] font-black rounded-full shadow-md border border-white z-20" title="${isEn ? 'Report available this day' : 'Có báo cáo trong ngày này'}"><i data-lucide="file-text" class="w-2.5 h-2.5"></i></span>`;
                    const reportClickAttr = hasReport ? ` onclick="showDayDetailPopup('${exactDateStr}', null, null, true)" title="${isEn ? 'Click to view the report' : 'Nhấn để xem báo cáo'}"` : '';
                    if (isTrainingDay) {
                        trainingCountThisMonth++;
                        trainingDatesList.push(exactDateStr);
                    }

                    if (isTrainingDay) {
                        let slotTime = slotTimes[exactDateStr] || slotTimes[dayOfWeek] || "16:00 - 17:30";
                        // If exactDateStr is present, pass that to showDayDetailPopup instead of just dayOfWeek or formatted string
                        const passedDayId = activeDates.has(exactDateStr) ? `'${exactDateStr}'` : `null`;
                        const cellColorClasses = isToday
                            ? 'border-blue-600 ring-4 ring-blue-300 shadow-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white scale-105 z-10'
                            : (isPastTrainingDay
                                ? 'border-slate-300 bg-gradient-to-br from-slate-400 to-slate-500 text-white shadow-sm opacity-90 hover:opacity-100'
                                : 'border-emerald-400 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md hover:scale-105');
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border-2 ${cellColorClasses} transition flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative cursor-pointer" onclick="showDayDetailPopup('${exactDateStr}', '${slotTime}', ${passedDayId})" title="${isEn ? 'Click to view details' : 'Nhấn để xem chi tiết chương trình, vị trí và người tham dự'}">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-black ${isToday ? 'text-yellow-300 underline' : 'text-white'}">${d}</span>
                                    ${isToday ? `<span class="px-1.5 py-0.5 bg-yellow-400 text-blue-950 font-black text-[9px] rounded uppercase shadow-xs">${isEn ? 'TODAY' : 'HÔM NAY'}</span>` : (isPastTrainingDay ? `<i data-lucide="check-circle-2" class="w-3.5 h-3.5 text-slate-100"></i>` : `<span class="w-2 h-2 bg-yellow-300 rounded-full"></span>`)}
                                </div>
                                <div class="mt-1 text-center ${isPastTrainingDay ? 'bg-black/10' : 'bg-black/20'} rounded-lg p-1 backdrop-blur-xs">
                                    <span class="text-[9px] sm:text-[10px] font-extrabold tracking-tight ${isPastTrainingDay ? 'text-slate-200' : 'text-yellow-300'} uppercase block truncate">${isPastTrainingDay ? '✅' : '🎯'} ${isEn ? 'TRAINING' : 'HUẤN LUYỆN'}</span>
                                    <span class="text-[9px] font-bold ${isPastTrainingDay ? 'text-slate-100' : 'text-emerald-100'} hidden sm:block truncate">${slotTime}</span>
                                    ${_movedFrom.has(exactDateStr) ? `<span class="text-[9px] font-extrabold text-amber-200 block truncate" title="${isEn ? 'Rescheduled from' : 'Dời từ'} ${_movedFrom.get(exactDateStr)}">↪ ${isEn ? 'from' : 'từ'} ${String(_movedFrom.get(exactDateStr)).slice(0, 5)}</span>` : ''}
                                </div>
                            </div>
                        `;
                    } else if (_ppMap.has(exactDateStr)) {
                        // Buổi huấn luyện đã được dời sang ngày khác
                        const _pp = _ppMap.get(exactDateStr);
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border-2 border-dashed border-amber-400 ${isToday ? 'ring-4 ring-blue-200' : ''} bg-amber-50 hover:bg-amber-100 text-amber-900 transition flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative cursor-pointer" onclick="showDayDetailPopup('${exactDateStr}', null, null, false)" title="${isEn ? 'Rescheduled to' : 'Đã dời sang'} ${_pp.to}${_ppReasonText(_pp) ? ' — ' + _ppReasonText(_pp).replace(/"/g, '&quot;') : ''}">
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-black text-amber-800 ${isToday ? 'underline' : ''}">${d}</span>
                                    <span class="text-sm">↪</span>
                                </div>
                                <div class="mt-1 text-center bg-amber-200/70 rounded-lg p-1">
                                    <span class="text-[9px] sm:text-[10px] font-extrabold tracking-tight text-amber-900 uppercase block truncate">${isEn ? 'RESCHEDULED' : 'ĐÃ DỜI'}</span>
                                    <span class="text-[9px] font-bold text-amber-800 block truncate">→ ${String(_pp.to).slice(0, 5)}</span>
                                </div>
                            </div>
                        `;
                    } else if (isToday) {
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border-2 border-blue-600 ring-4 ring-blue-200 bg-blue-50/90 text-blue-950 font-bold shadow-md flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative scale-105 z-10 ${hasReport ? 'cursor-pointer' : ''}"${reportClickAttr}>
                                ${hasReport ? reportBadgeHtml : ''}
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-black text-blue-700 underline">${d}</span>
                                    <span class="px-1.5 py-0.5 bg-blue-600 text-white font-black text-[9px] rounded uppercase shadow-xs">${isEn ? 'TODAY' : 'HÔM NAY'}</span>
                                </div>
                                <div class="mt-1 text-center bg-blue-100/80 rounded-lg p-1 text-[9px] font-semibold text-blue-800">
                                    <span>${hasReport ? (isEn ? '📄 Report available' : '📄 Có báo cáo') : (isEn ? 'Current Day' : 'Ngày hiện tại')}</span>
                                </div>
                            </div>
                        `;
                    } else if (holidayInfo) {
                        // Ngày nghỉ lễ công ty — nổi bật màu đỏ để dễ phân biệt với ngày làm việc bình thường
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border-2 border-rose-400 bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative ${hasReport ? 'cursor-pointer' : ''}" title="${isEn ? holidayInfo.labelEn : holidayInfo.labelVi}"${reportClickAttr}>
                                ${hasReport ? reportBadgeHtml : ''}
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-black text-white">${d}</span>
                                    <span class="text-sm">🎌</span>
                                </div>
                                <div class="mt-1 text-center bg-black/15 rounded-lg p-1 backdrop-blur-xs">
                                    <span class="text-[9px] sm:text-[10px] font-extrabold tracking-tight text-yellow-200 uppercase block truncate">${isEn ? 'HOLIDAY' : 'NGHỈ LỄ'}</span>
                                    <span class="text-[8px] sm:text-[9px] font-semibold text-rose-50 hidden sm:block truncate">${isEn ? holidayInfo.labelEn : holidayInfo.labelVi}</span>
                                </div>
                            </div>
                        `;
                    } else if (isWeekend) {
                        // T7/CN — tô màu khác để phân biệt với ngày làm việc trong tuần
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 hover:border-amber-300 text-amber-800 transition flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative ${hasReport ? 'cursor-pointer' : ''}"${reportClickAttr}>
                                ${hasReport ? reportBadgeHtml : ''}
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-bold text-amber-700">${d}</span>
                                </div>
                                <div class="mt-1 text-center text-[9px] font-medium text-amber-500">
                                    <span>${hasReport ? (isEn ? '📄 Report' : '📄 Có báo cáo') : (isEn ? 'Weekend' : 'Cuối tuần')}</span>
                                </div>
                            </div>
                        `;
                    } else {
                        cellsHtml += `
                            <div class="p-1.5 sm:p-2.5 rounded-xl border ${hasReport ? 'border-rose-300 bg-rose-50 hover:bg-rose-100 hover:border-rose-400 cursor-pointer' : 'border-slate-200/70 bg-white hover:bg-slate-50 hover:border-slate-300'} text-slate-700 transition flex flex-col justify-between min-h-[64px] sm:min-h-[76px] relative"${reportClickAttr}>
                                ${hasReport ? reportBadgeHtml : ''}
                                <div class="flex items-center justify-between">
                                    <span class="text-xs sm:text-sm font-bold text-slate-600">${d}</span>
                                </div>
                                <div class="mt-1 text-center text-[9px] font-medium ${hasReport ? 'text-rose-600 font-bold' : 'text-slate-400'}">
                                    <span>${hasReport ? (isEn ? '📄 Report' : '📄 Báo cáo') : (isEn ? 'Free' : 'Tự do')}</span>
                                </div>
                            </div>
                        `;
                    }
                }

                const totalCells = firstDayIndex + daysInMonth;
                const remainingCells = (totalCells % 7 === 0) ? 0 : (7 - (totalCells % 7));
                for (let j = 0; j < remainingCells; j++) {
                    cellsHtml += `<div class="p-2 sm:p-3 bg-slate-50/50 rounded-xl border border-slate-100 opacity-30 min-h-[64px] sm:min-h-[76px]"></div>`;
                }

                monthGridEl.innerHTML = cellsHtml;

                const monthSummaryEl = document.getElementById('tsBookingMonthSummary');
                if (monthSummaryEl) {
                    const dateListStr = trainingDatesList.join(', ');
                    monthSummaryEl.innerHTML = isEn
                        ? `📌 <strong>This Month's Training Schedule:</strong> There are <strong>${trainingCountThisMonth} training sessions</strong> on exactly these dates: <span class="text-emerald-700 font-extrabold">${dateListStr}</span> (${defaultSlotTime})`
                        : `📌 <strong>Lịch huấn luyện trong tháng này:</strong> Tổng cộng có <strong>${trainingCountThisMonth} buổi huấn luyện</strong> vào các ngày: <span class="text-emerald-700 font-extrabold">${dateListStr}</span> (Khung giờ: ${defaultSlotTime})`;
                }
            }

            const modal = document.getElementById('tsBookingCalendarModal');
            if (modal) {
                modal.classList.remove('hidden');
                modal.style.display = 'flex';
                if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                    try { lucide.createIcons(); } catch (e) { }
                }
            }
        }

        function closeTrainingBookingCalendar(e) {
            if (e && e.target && e.target.id !== 'tsBookingCalendarModal' && e.type === 'click') return;
            const modal = document.getElementById('tsBookingCalendarModal');
            if (modal) {
                modal.classList.add('hidden');
                modal.style.display = '';
            }
            // Also close the day detail panel when closing calendar
            closeDayDetailPanel();
        }

        // ==========================================================================
        // CHI TIẾT NGÀY ĐÀO TẠO — cửa sổ nổi trung tâm màn hình (thay cho khối đẩy
        // xuống cuối trang trước đây, phải cuộn mới thấy). Bấm 1 ngày trên lịch là
        // thấy ngay lập tức, và các mục Người tham gia / Nội dung đào tạo đều bấm
        // được thẳng để đi tới đúng danh sách/tài liệu, không cần vòng qua tab khác.
        // ==========================================================================
        function showDayDetailPopup(dateLabel, slotTime, passedDayId = null, reportOnly = false) {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const info = (typeof getTrainingScheduleInfo === 'function') ? (getTrainingScheduleInfo() || {}) : {};

            // --- Xác định ngày click thuộc tuần hiện tại, quá khứ hay tương lai ---
            let weekStatus = 'current'; // 'current' | 'past' | 'future'
            let displayDateLabel = dateLabel;
            let clickedDayId = 2;

            const dateParts = String(dateLabel).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (dateParts) {
                const clickedDate = new Date(parseInt(dateParts[3]), parseInt(dateParts[2]) - 1, parseInt(dateParts[1]));
                clickedDate.setHours(0, 0, 0, 0);

                clickedDayId = clickedDate.getDay() === 0 ? 8 : clickedDate.getDay() + 1;

                // Tính đầu tuần (Thứ 2) và cuối tuần (CN) của tuần hiện tại
                const today = new Date(); today.setHours(0, 0, 0, 0);
                const dow = today.getDay() === 0 ? 6 : today.getDay() - 1;
                const weekStart = new Date(today); weekStart.setDate(today.getDate() - dow);
                const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);

                if (clickedDate >= weekStart && clickedDate <= weekEnd) {
                    weekStatus = 'current';
                } else if (clickedDate < weekStart) {
                    weekStatus = 'past';
                } else {
                    weekStatus = 'future';
                }

                // Format label đẹp: "Thứ Ba, 29/07/2026"
                const dayNames = isEn
                    ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
                    : ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
                const dd = String(clickedDate.getDate()).padStart(2, '0');
                const mm = String(clickedDate.getMonth() + 1).padStart(2, '0');
                const yyyy = clickedDate.getFullYear();
                displayDateLabel = `${dayNames[clickedDate.getDay()]}, ${dd}/${mm}/${yyyy}`;
            }

            let dayInfo = info;
            let hasSpecificData = false;
            if (Array.isArray(info.dailySchedules) && info.dailySchedules.length > 0) {
                // Try to match exact date string first (e.g. '30/07/2026'), then fallback to day of week integer (2-8)
                let specificDay = null;
                if (passedDayId) {
                    specificDay = info.dailySchedules.find(d => String(d.dayId) === String(passedDayId));
                }
                if (!specificDay) {
                    // CHỈ khớp với các mục lịch lặp lại theo thứ thật sự (dayId là số đơn thuần, VD "4"),
                    // KHÔNG được khớp với ngày lẻ dạng "DD/MM/YYYY" — vì parseInt("04/08/2026") sẽ ra 4
                    // (dừng đọc số ở dấu "/"), vô tình trùng với mã Thứ Tư (4) và làm sổ nhầm dữ liệu cũ
                    // của ngày 04/08 cho bất kỳ Thứ Tư nào khác trong tháng.
                    specificDay = info.dailySchedules.find(d => !String(d.dayId).includes('/') && parseInt(d.dayId) === clickedDayId);
                }
                if (specificDay) {
                    dayInfo = specificDay;
                    hasSpecificData = true;
                }
            }

            const resolvedDayId = hasSpecificData ? dayInfo.dayId : null;
            let timeText = '', locText = '', partText = '', codesForChips = [], showActions = false;

            if (hasSpecificData || weekStatus === 'current') {
                showActions = true;
                timeText = slotTime || dayInfo.dateTime || '16:00 - 17:30';
                locText = isEn ? (dayInfo.locationEn || dayInfo.location || 'Lamination & Assembly Workshop') : (dayInfo.locationVi || dayInfo.location || 'Xưởng Lamination & Assembly');

                const ids = Array.isArray(dayInfo.targetAudienceIds) ? dayInfo.targetAudienceIds : [];
                partText = ids.length > 0
                    ? (isEn ? `${ids.length} selected participants` : `${ids.length} nhân viên được chọn`)
                    : (isEn ? (dayInfo.participantsEn || dayInfo.participants || 'All factory workers') : (dayInfo.participantsVi || dayInfo.participants || 'Toàn bộ công nhân xưởng'));

                if (dayInfo && Array.isArray(dayInfo.codes) && dayInfo.codes.length > 0) {
                    codesForChips = dayInfo.codes;
                } else if (typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && Array.isArray(weeklyTrainingProgram.codes)) {
                    codesForChips = weeklyTrainingProgram.codes;
                }
            } else if (weekStatus === 'past') {
                const noHistory = isEn ? '— No history available —' : '— Chưa có lịch sử —';
                timeText = slotTime || '16:00 - 17:30';
                locText = noHistory;
                partText = noHistory;
            } else {
                const notYet = isEn ? '— Not yet scheduled —' : '— Chưa lên lịch —';
                timeText = slotTime ? `${slotTime} (${isEn ? 'tentative' : 'dự kiến'})` : (isEn ? 'TBD' : 'Chưa xác định');
                locText = notYet;
                partText = notYet;
            }

            // Nội dung đào tạo hiển thị thành các thẻ bấm được (tên song ngữ, tra từ danh sách WI),
            // bấm thẳng vào 1 thẻ là mở ngay tài liệu/quy trình liên quan — không cần đi vòng qua đâu cả.
            const topics = (typeof _getTtSuggestionTopicsBilingual === 'function') ? _getTtSuggestionTopicsBilingual(codesForChips) : { vi: [], en: [] };
            const contentChipsHtml = topics.vi.length > 0
                ? topics.vi.map((t, i) => {
                    const label = String(isEn ? topics.en[i] : t || '').replace(/</g, '&lt;');
                    const safeLabel = label.replace(/'/g, "&#39;");
                    const safeCode = String(codesForChips[i] || '').replace(/'/g, "&#39;");
                    return `<button type="button" onclick="_dayDetailGoToContent('${safeCode}', '${safeLabel}')" class="px-2.5 py-1.5 bg-white/10 hover:bg-white/25 border border-white/20 rounded-lg text-[10.5px] font-bold text-sky-100 hover:text-white transition text-left">${label}</button>`;
                }).join('')
                : `<span class="text-xs font-bold text-white/60">${isEn ? (showActions ? 'No program set for this session' : '') : (showActions ? 'Chưa có chương trình cho buổi này' : '')}</span>`;

            // Tìm sẵn báo cáo đào tạo (Cột 5 > Báo Cáo) khớp đúng ngày đang xem, để hiện link mở PDF/tài
            // liệu báo cáo tổng ngay trong khung chi tiết này — khỏi phải đóng lại, mở Cột 5, dò folder.
            const matchingReports = (typeof _dayDetailFindReportsForDate === 'function') ? _dayDetailFindReportsForDate(dateLabel) : [];
            const reportsSectionHtml = matchingReports.length > 0 ? `
                <div class="flex items-start gap-2.5">
                    <span class="mt-0.5 w-6 h-6 bg-rose-500/30 rounded-lg flex items-center justify-center shrink-0"><i data-lucide="file-text" class="w-3.5 h-3.5 text-rose-300"></i></span>
                    <div class="flex-1 min-w-0">
                        <p class="text-[10px] text-blue-200 font-semibold uppercase tracking-wide mb-1.5">${isEn ? 'Training Report' : 'Báo cáo đào tạo'}</p>
                        <div class="flex flex-col gap-1.5">
                            ${matchingReports.map(({ rep, idx }) => {
                                const label = isEn ? (rep.en || rep.name || 'Report') : (rep.vi || rep.name || 'Báo cáo');
                                const safeLabel = String(label).replace(/</g, '&lt;');
                                return `<button type="button" onclick="_dayDetailOpenReport(${idx})" class="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-500/15 hover:bg-rose-500/30 border border-rose-300/30 rounded-lg text-[10.5px] font-bold text-rose-100 hover:text-white transition text-left">
                                    <i data-lucide="file-text" class="w-3 h-3 shrink-0"></i> <span class="truncate">${safeLabel}</span>
                                </button>`;
                            }).join('')}
                        </div>
                    </div>
                </div>
            ` : '';

            const attendanceBtnHtml = showActions
                ? `<button type="button" onclick="_dayDetailGoToAttendance('${resolvedDayId || 'ALL'}')" class="mt-1 inline-flex items-center gap-1 text-[10.5px] font-black text-purple-200 hover:text-white transition">
                       <i data-lucide="users-2" class="w-3 h-3"></i> ${isEn ? 'View attendee list' : 'Xem danh sách tham gia'} <i data-lucide="chevron-right" class="w-3 h-3"></i>
                   </button>`
                : '';

            // Ngày CHỈ có báo cáo (không phải buổi huấn luyện thật) — trước đây vẫn hiện đủ Khung giờ/
            // Địa điểm/Người tham gia/Nội dung lấy từ lịch tuần lặp lại mặc định, trông như dữ liệu thật
            // của ngày đó dù hoàn toàn không có gì diễn ra — gây hiểu lầm là "bịa rập khuôn". Với ngày
            // dạng này chỉ hiện đúng phần Báo Cáo Đào Tạo, không hiện các mục còn lại.
            // Dời lịch: ghi chú trong popup (ngày cũ đã dời đi / ngày mới nhận buổi dời từ ngày cũ)
            const _ppRec = (Array.isArray(info.postponements) ? info.postponements : []).find(p => p && p.from === dateLabel);
            const _movedFromDay = (hasSpecificData && dayInfo && dayInfo.rescheduledFrom) ? dayInfo.rescheduledFrom : '';
            const _ppEsc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const _ppCodes = _ppRec && Array.isArray(_ppRec.codes) && _ppRec.codes.length ? _ppEsc(_ppRec.codes.join(', ')) : '';
            const postponedOnlyHtml = _ppRec ? `
                        <div class="rounded-xl border border-amber-300/60 bg-amber-400/15 p-3 space-y-1.5">
                            <p class="text-xs font-black text-amber-200 uppercase tracking-wide">↪ ${isEn ? 'This session was rescheduled' : 'Buổi huấn luyện này đã được dời lịch'}</p>
                            <p class="text-xs font-bold text-white">${isEn ? 'New date' : 'Ngày mới'}: <span class="text-yellow-300">${_ppEsc(_ppRec.to)}</span></p>
                            ${_ppReasonText(_ppRec) ? `<p class="text-xs text-blue-100">${isEn ? 'Reason' : 'Lý do'}: ${_ppEsc(_ppReasonText(_ppRec))}</p>` : ''}
                            ${_ppCodes ? `<p class="text-[11px] text-blue-200">${isEn ? 'Content' : 'Nội dung'}: ${_ppCodes}</p>` : ''}
                        </div>` : '';
            const movedInHtml = _movedFromDay ? `
                        <div class="rounded-xl border border-amber-300/60 bg-amber-400/15 px-3 py-2">
                            <p class="text-xs font-black text-amber-200">↪ ${isEn ? 'Rescheduled from' : 'Dời từ ngày'} ${_ppEsc(_movedFromDay)}${_ppReasonText(dayInfo, true) ? ` — ${_ppEsc(_ppReasonText(dayInfo, true))}` : ''}</p>
                        </div>` : '';
            const bodyHtml = (_ppRec && !hasSpecificData && !reportOnly) ? postponedOnlyHtml : reportOnly ? `
                        ${reportsSectionHtml || `<p class="text-xs text-blue-200 italic">${isEn ? 'No report found for this day.' : 'Không tìm thấy báo cáo cho ngày này.'}</p>`}
            ` : `
                        ${movedInHtml}
                        <div class="flex items-start gap-2.5">
                            <span class="mt-0.5 w-6 h-6 bg-emerald-500/30 rounded-lg flex items-center justify-center shrink-0"><i data-lucide="clock" class="w-3.5 h-3.5 text-emerald-300"></i></span>
                            <div>
                                <p class="text-[10px] text-blue-200 font-semibold uppercase tracking-wide">${isEn ? 'Time Slot' : 'Khung giờ'}</p>
                                <p class="text-xs font-bold text-white">${timeText}</p>
                            </div>
                        </div>
                        <div class="flex items-start gap-2.5">
                            <span class="mt-0.5 w-6 h-6 bg-amber-500/30 rounded-lg flex items-center justify-center shrink-0"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-amber-300"></i></span>
                            <div>
                                <p class="text-[10px] text-blue-200 font-semibold uppercase tracking-wide">${isEn ? 'Location' : 'Địa điểm'}</p>
                                <p class="text-xs font-bold text-white">${locText}</p>
                            </div>
                        </div>
                        <div class="flex items-start gap-2.5">
                            <span class="mt-0.5 w-6 h-6 bg-purple-500/30 rounded-lg flex items-center justify-center shrink-0"><i data-lucide="users" class="w-3.5 h-3.5 text-purple-300"></i></span>
                            <div>
                                <p class="text-[10px] text-blue-200 font-semibold uppercase tracking-wide">${isEn ? 'Participants' : 'Người tham gia'}</p>
                                <p class="text-xs font-bold text-white">${partText}</p>
                                ${attendanceBtnHtml}
                            </div>
                        </div>
                        <div class="flex items-start gap-2.5">
                            <span class="mt-0.5 w-6 h-6 bg-sky-500/30 rounded-lg flex items-center justify-center shrink-0"><i data-lucide="book-open" class="w-3.5 h-3.5 text-sky-300"></i></span>
                            <div class="flex-1 min-w-0">
                                <p class="text-[10px] text-blue-200 font-semibold uppercase tracking-wide mb-1.5">${isEn ? 'Training Content (tap to open)' : 'Nội dung đào tạo (nhấn để mở)'}</p>
                                <div class="flex flex-wrap gap-1.5">${contentChipsHtml}</div>
                            </div>
                        </div>
                        ${reportsSectionHtml}
            `;

            let modal = document.getElementById('tsDayDetailModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'tsDayDetailModal';
                modal.onclick = (e) => { if (e.target === modal) closeDayDetailPanel(); };
                document.body.appendChild(modal);
            }
            modal.className = 'fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-200';

            modal.innerHTML = `
                <div class="bg-gradient-to-br from-blue-700 via-indigo-700 to-blue-800 text-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden border border-blue-400/40 animate-in zoom-in-95 duration-200" onclick="event.stopPropagation()">
                    <div class="flex items-center justify-between px-4 py-3.5 border-b border-white/15">
                        <div class="flex items-center gap-2.5 min-w-0">
                            <span class="w-9 h-9 ${reportOnly ? 'bg-rose-400/20 border-rose-300/40' : 'bg-yellow-400/20 border-yellow-300/40'} border rounded-xl flex items-center justify-center shrink-0">
                                <i data-lucide="${reportOnly ? 'file-text' : 'calendar-check'}" class="w-4.5 h-4.5 ${reportOnly ? 'text-rose-300' : 'text-yellow-300'}"></i>
                            </span>
                            <div class="min-w-0">
                                <span class="text-xs font-black uppercase tracking-wide text-yellow-200 block">${reportOnly ? (isEn ? 'TRAINING REPORT' : 'BÁO CÁO ĐÀO TẠO') : (isEn ? 'TRAINING DAY DETAILS' : 'CHI TIẾT NGÀY ĐÀO TẠO')}</span>
                                <span class="text-[10.5px] text-blue-200 truncate block">${displayDateLabel}</span>
                            </div>
                        </div>
                        <button onclick="closeDayDetailPanel()" class="w-7 h-7 bg-white/10 hover:bg-white/25 rounded-full flex items-center justify-center transition shrink-0">
                            <i data-lucide="x" class="w-3.5 h-3.5 text-white"></i>
                        </button>
                    </div>
                    <div class="px-4 py-3.5 space-y-3">
                        ${bodyHtml}
                    </div>
                    <div class="px-4 py-2.5 bg-black/20 border-t border-white/10 flex justify-end">
                        <button onclick="closeDayDetailPanel()" class="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-[10.5px] font-black uppercase text-white transition">${isEn ? 'Close' : 'Đóng'}</button>
                    </div>
                </div>
            `;

            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons({ root: modal }); } catch (e) { }
            }
        }

        function closeDayDetailPanel() {
            const modal = document.getElementById('tsDayDetailModal');
            if (modal) modal.classList.add('hidden');
        }

        // Đi thẳng tới danh sách người tham gia của đúng buổi đang xem (bấm 1 nút thay vì
        // phải đóng hết, mở lại modal khác, chọn lại ngày như cách cũ).
        function _dayDetailGoToAttendance(dayId) {
            closeDayDetailPanel();
            closeTrainingBookingCalendar();
            setTimeout(() => {
                if (typeof openInteractiveAttendanceListModal === 'function') openInteractiveAttendanceListModal();
                if (dayId && dayId !== 'ALL') {
                    setTimeout(() => { if (typeof _filterAttendanceDay === 'function') _filterAttendanceDay(dayId); }, 60);
                }
            }, 150);
        }

        // Đi thẳng tới tài liệu/quy trình của 1 nội dung đào tạo cụ thể trong buổi học.
        function _dayDetailGoToContent(code, title) {
            closeDayDetailPanel();
            closeTrainingBookingCalendar();
            setTimeout(() => {
                if (typeof openTrainingProcedureResources === 'function') openTrainingProcedureResources(code, title);
            }, 150);
        }

        // Dò reportList (kho báo cáo đào tạo ở Cột 5) tìm các báo cáo có ngày (rep.date) khớp đúng ngày
        // đang xem trong khung "Chi Tiết Ngày Đào Tạo" — chấp nhận cả 2 định dạng lưu trữ thường gặp
        // (YYYY-MM-DD hoặc DD/MM/YYYY), giống cách chatbotFindReportsByDate() đang so khớp.
        function _dayDetailFindReportsForDate(dateLabel) {
            if (typeof reportList === 'undefined' || !Array.isArray(reportList)) return [];
            const m = String(dateLabel).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
            if (!m) return [];
            const day = parseInt(m[1], 10), month = parseInt(m[2], 10), year = parseInt(m[3], 10);
            const results = [];
            reportList.forEach((rep, idx) => {
                if (!rep || typeof rep.date !== 'string') return;
                const parts = rep.date.split(/[-\/]/);
                if (parts.length !== 3) return;
                let d, mo, y;
                if (parts[0].length === 4) { y = parseInt(parts[0], 10); mo = parseInt(parts[1], 10); d = parseInt(parts[2], 10); }
                else { d = parseInt(parts[0], 10); mo = parseInt(parts[1], 10); y = parseInt(parts[2], 10); }
                if (d === day && mo === month && y === year) results.push({ rep, idx });
            });
            return results;
        }

        // Mở thẳng modal chi tiết báo cáo (PDF/tài liệu) đúng như khi bấm vào 1 folder ở Cột 5 — khỏi
        // phải đóng khung này, mở Cột 5, dò lại đúng folder theo ngày.
        function _dayDetailOpenReport(index) {
            closeDayDetailPanel();
            closeTrainingBookingCalendar();
            setTimeout(() => {
                if (typeof openReportFolderModal === 'function') openReportFolderModal(index);
            }, 150);
        }

        let _currentWorkshopImages = [];
        let _currentWorkshopSlideIdx = 0;
        let _currentZoomLevelIndex = 4; // Default Level 5 (zoom 19)
        let _autoZoomTimer = null;

        const _workshopZoomLevels = [
            { nameVi: '🛸 L1: Trái Đất & Không Gian', nameEn: '🛸 L1: Earth & Outer Space', zoom: 4, descVi: 'Toàn cảnh Trái Đất và khu vực Đông Nam Á từ quỹ đạo vệ tinh.', descEn: 'Global view of Earth and Southeast Asia from satellite orbit.' },
            { nameVi: '🌍 L2: Khu Vực Đông Nam Á & VN', nameEn: '🌍 L2: Southeast Asia & Vietnam', zoom: 7, descVi: 'Tầm nhìn khu vực phía Nam Việt Nam và Biển Đông.', descEn: 'Regional view covering Southern Vietnam and the East Sea.' },
            { nameVi: '🛰️ L3: TP.HCM & Tỉnh Long An', nameEn: '🛰️ L3: HCMC & Long An Province', zoom: 11, descVi: 'Toàn cảnh hạ tầng giao thông kết nối TP.HCM xuống Cần Giuộc / Long An.', descEn: 'Regional infrastructure connecting HCMC down to Long An province.' },
            { nameVi: '🏭 L4: KCN & Nhà Máy Acme / Acme', nameEn: '🏭 L4: Industrial Zone & Acme Shipyard', zoom: 16, descVi: 'Khu vực xưởng đóng tàu Acme & Acme Group cận sông và đường nội bộ.', descEn: 'Acme & Acme Group shipyard zone near the riverside and internal roads.' },
            { nameVi: '🎯 L5: Cận Cảnh Xưởng Lamination', nameEn: '🎯 L5: Lamination & Assembly Workshop Roof', zoom: 19, descVi: 'Tọa độ chính xác: 10°45\'33.0"N 106°47\'06.7"E (Vị trí tập kết và đào tạo).', descEn: 'Exact GPS coordinates: 10°45\'33.0"N 106°47\'06.7"E (Training & Assembly area).' }
        ];

        function showTrainingLocationImage(event) {
            if (event) { event.preventDefault(); event.stopPropagation(); }
            const info = getTrainingScheduleInfo() || {};
            const locText = String(typeof currentLang !== 'undefined' && currentLang === 'en' ? (info.locationEn || info.location) : (info.locationVi || info.location || 'Phòng Huấn Luyện / Workshop')).trim();

            let rawImgStr = info.locationImage || '';
            let imagesList = rawImgStr.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
            if (imagesList.length === 0 || (imagesList.length === 1 && imagesList[0].includes('Training-room.png'))) {
                imagesList = [
                    'img/training-room/training-room.jpg',
                    'img/training-room/training-room.jpg',
                    'img/training-room/training-room.jpg'
                ];
                if (rawImgStr && !imagesList.includes(rawImgStr)) imagesList.unshift(rawImgStr);
            }
            _currentWorkshopImages = imagesList;
            _currentWorkshopSlideIdx = 0;
            _currentZoomLevelIndex = 0; // Start at Outer Space (Zoom 4)

            let modal = document.getElementById('workshopLocationHubModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'workshopLocationHubModal';
                modal.className = 'hidden fixed inset-0 z-[280] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 animate-fade-in';
                modal.onclick = (e) => { if (e.target === modal) closeWorkshopLocationHubModal(); };
                document.body.appendChild(modal);
            }

            modal.classList.remove('hidden');
            modal.style.display = 'flex';

            // Tự động bay ngay từ ngoài không gian xuống xưởng khi vừa mở lên (đơn giản, nhanh gọn cho công nhân)
            startAutoSpaceZoom(locText);
        }

        function renderWorkshopLocationHubUI(locText) {
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            const modal = document.getElementById('workshopLocationHubModal');
            if (!modal) return;

            const curLevel = _workshopZoomLevels[_currentZoomLevelIndex] || _workshopZoomLevels[4];
            const curImgUrl = _currentWorkshopImages[_currentWorkshopSlideIdx] || _currentWorkshopImages[0] || 'img/training-room/training-room.jpg';
            const isFlying = _autoZoomTimer !== null && _currentZoomLevelIndex < 4;
            const showFloatingCard = (_currentZoomLevelIndex === 4 && _autoZoomTimer === null);
            const statusBg = isFlying
                ? "bg-gradient-to-r from-indigo-900/95 via-purple-900/95 to-slate-900 border-indigo-500/60 shadow-indigo-500/20"
                : "bg-gradient-to-r from-emerald-950/95 via-slate-900 to-teal-950/95 border-emerald-500/60 shadow-emerald-500/20";

            let contentHtml = `
                <div class="bg-slate-900 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-700/80 text-white relative" onclick="event.stopPropagation()">
                    <!-- Header (Đã loại bỏ 2 tab tách biệt để gộp chung vào 1 màn hình duy nhất cho công nhân dễ xài) -->
                    <div class="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div class="flex items-center gap-3 min-w-0">
                            <div class="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shrink-0">
                                <i data-lucide="compass" class="w-6 h-6 animate-spin-slow"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="flex items-center gap-2 flex-wrap mb-1">
                                    <span class="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-black text-[10px] rounded uppercase flex items-center gap-1">
                                        <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping inline-block"></span>
                                        <span>GPS: 10°45'33.0"N 106°47'06.7"E</span>
                                    </span>
                                    <span class="text-[10px] font-bold text-slate-400">${isEn ? 'WORKSHOP SATELLITE GPS & PHOTO HUB' : 'HỆ THỐNG ĐỊNH VỊ VỆ TINH & SƠ ĐỒ XƯỞNG'}</span>
                                </div>
                                <h3 class="text-sm sm:text-base font-black text-white truncate">${locText}</h3>
                            </div>
                        </div>

                        <!-- Nút đóng -->
                        <div class="flex items-center gap-2 shrink-0">
                            <button onclick="closeWorkshopLocationHubModal()" class="w-10 h-10 rounded-full bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white flex items-center justify-center transition shadow-md">
                                <i data-lucide="x" class="w-5 h-5"></i>
                            </button>
                        </div>
                    </div>

                    <!-- Body chính gộp 1 màn hình duy nhất -->
                    <div class="p-4 sm:p-6 overflow-y-auto flex-grow bg-slate-950/60 space-y-4">
                        <!-- Thanh trạng thái bay tự động -->
                        <div id="satStatusBar" class="${statusBg} rounded-2xl p-3.5 sm:p-4 border shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-300">
                            <div class="flex items-center gap-3 min-w-0">
                                <div id="satStatusIconWrap" class="w-10 h-10 rounded-xl ${isFlying ? 'bg-indigo-500 animate-bounce' : 'bg-emerald-500'} flex items-center justify-center text-white shrink-0 shadow-md">
                                    <i data-lucide="${isFlying ? 'rocket' : 'navigation-2'}" class="w-5 h-5 ${isFlying ? 'text-yellow-300' : 'text-white'}"></i>
                                </div>
                                <div class="min-w-0">
                                    <div class="flex items-center gap-2 flex-wrap">
                                        <span id="satStatusTitle" class="text-xs font-black ${isFlying ? 'text-yellow-300 animate-pulse' : 'text-emerald-400'} uppercase tracking-wide">
                                            ${isFlying
                    ? (isEn ? '🚀 AUTO-FLYING FROM OUTER SPACE DOWN TO WORKSHOP...' : '🚀 ĐANG TỰ ĐỘNG BAY TỪ KHÔNG GIAN XUỐNG XƯỞNG...')
                    : (isEn ? '🎯 ARRIVED AT FACTORY WORKSHOP COORDINATES!' : '🎯 ĐÃ ĐÁP CHÍNH XÁC XUỐNG TỌA ĐỘ NHÀ MÁY / XƯỞNG!')
                }
                                        </span>
                                    </div>
                                    <p id="satStatusDesc" class="text-xs text-slate-300 truncate mt-0.5 font-medium">
                                        ${isFlying
                    ? (isEn ? `Current Orbit: ${curLevel.nameEn} (Zoom ${curLevel.zoom}x)` : `Tầm nhìn hiện tại: ${curLevel.nameVi} (Phóng đại ${curLevel.zoom}x)`)
                    : (isEn ? 'Exact GPS: 10°45\'33.0"N 106°47\'06.7"E (Lamination & Assembly Workshop)' : 'Tọa độ GPS: 10°45\'33.0"N 106°47\'06.7"E (Xưởng Lamination & Đào tạo)')
                }
                                    </p>
                                </div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <button onclick="startAutoSpaceZoom('${locText.replace(/'/g, "\\'")}')" class="px-3.5 py-2 bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold border border-slate-700 transition flex items-center gap-1.5 shadow-sm">
                                    <i data-lucide="rotate-cw" class="w-3.5 h-3.5 text-amber-400 ${isFlying ? 'animate-spin' : ''}"></i>
                                    <span>${isEn ? 'Re-fly from Space' : 'Bay lại từ không gian'}</span>
                                </button>
                            </div>
                        </div>

                        <!-- Bản đồ Vệ tinh xếp chồng 5 lớp (Đã xóa bỏ chữ Vệ tinh góc trái trên để không che ảnh) -->
                        <div class="relative w-full aspect-[16/9] sm:aspect-[21/9] rounded-2xl overflow-hidden border-2 border-slate-800 shadow-2xl bg-slate-950">
                            ${_workshopZoomLevels.map((lvl, idx) => {
                    const layerUrl = `https://www.google.com/maps?q=35.012000,-40.021000&hl=${isEn ? 'en' : 'vi'}&z=${lvl.zoom}&t=k&output=embed`;
                    const isActive = idx === _currentZoomLevelIndex;
                    const layerScale = isActive ? '1.0' : (idx < _currentZoomLevelIndex ? '1.6' : '0.8');
                    const layerOpacity = isActive ? '1' : '0';
                    const pointer = isActive ? 'auto' : 'none';
                    return `
                                    <div id="sat-layer-${idx}" 
                                         class="absolute inset-0 w-full h-full transition-all duration-1000 ease-out"
                                         style="transform: scale(${layerScale}); opacity: ${layerOpacity}; pointer-events: ${pointer}; z-index: ${idx + 10};">
                                        <iframe 
                                            src="${layerUrl}" 
                                            class="w-full h-full border-0 bg-slate-950" 
                                            allowfullscreen="" 
                                            loading="lazy" 
                                            referrerpolicy="no-referrer-when-downgrade">
                                        </iframe>
                                    </div>
                                `;
                }).join('')}
                            
                            <!-- Thẻ nổi Modal Thư viện ảnh ngay bên cạnh ghim đỏ (Hiển thị ngay khi đáp chính xác tọa độ) -->
                            <div id="satFloatingPhotoCard" 
                                 onclick="openInstantWorkshopPhotoViewer(0, '${locText.replace(/'/g, "\\'")}')"
                                 class="absolute left-1/2 -translate-x-1/2 top-[30%] sm:top-[25%] z-[70] bg-slate-900/95 border-2 border-amber-400 rounded-2xl p-2.5 sm:p-3 shadow-2xl flex items-center gap-3 cursor-pointer hover:scale-105 transition duration-300 group backdrop-blur-md ${showFloatingCard ? 'opacity-100 pointer-events-auto scale-100 animate-bounce-short' : 'opacity-0 pointer-events-none scale-75'}">
                                <div class="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border border-amber-400/60 shadow shrink-0 relative bg-slate-950">
                                    <img src="${curImgUrl}" onerror="this.src='img/training-room/training-room.jpg'" class="w-full h-full object-cover">
                                    <div class="absolute inset-0 bg-black/30 group-hover:bg-transparent flex items-center justify-center transition">
                                        <i data-lucide="zoom-in" class="w-5 h-5 text-amber-300"></i>
                                    </div>
                                </div>
                                <div class="min-w-0 max-w-[200px] sm:max-w-[260px]">
                                    <div class="flex items-center gap-1.5">
                                        <span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
                                        <span class="text-[10px] font-black text-amber-300 uppercase tracking-wide truncate">${isEn ? 'Workshop Layout Photos' : 'Thư Viện Ảnh Sơ Đồ Xưởng'} (${_currentWorkshopImages.length})</span>
                                    </div>
                                    <p class="text-xs font-bold text-white truncate mt-0.5 group-hover:text-amber-300 transition">${isEn ? 'Click to view instantly beside pin 👉' : '👉 Nhấn xem ảnh ngay tại ghim GPS'}</p>
                                </div>
                                <div class="w-8 h-8 rounded-xl bg-amber-500 group-hover:bg-amber-400 text-slate-950 flex items-center justify-center transition shrink-0 font-black shadow">
                                    <i data-lucide="image" class="w-4 h-4"></i>
                                </div>
                            </div>
                        </div>

                        <!-- Thông tin tọa độ & Nút tiện ích -->
                        <div class="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                            <div class="flex items-center gap-3">
                                <i data-lucide="map-pin" class="w-6 h-6 text-emerald-400 shrink-0"></i>
                                <div>
                                    <span class="text-[10px] font-extrabold text-slate-400 uppercase block">${isEn ? 'FACTORY & WORKSHOP COORDINATES (ACME GROUP / ACME)' : 'TỌA ĐỘ NHÀ MÁY / XƯỞNG (ACME GROUP / ACME)'}</span>
                                    <span class="text-sm font-black text-yellow-300 tracking-wide">10°45'33.0"N 106°47'06.7"E <span class="text-slate-400 font-semibold text-xs">(35.012000, -40.021000)</span></span>
                                </div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <button onclick="_copyTextWithFeedback(\`10°45'33.0&quot;N 106°47'06.7&quot;E\`, this.querySelector('span'));" class="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold border border-slate-700 transition flex items-center gap-1.5">
                                    <i data-lucide="copy" class="w-4 h-4"></i>
                                    <span>${isEn ? 'Copy Coordinates' : 'Sao chép tọa độ'}</span>
                                </button>
                                <a href="https://www.google.com/maps?q=35.012000,-40.021000" target="_blank" class="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md">
                                    <i data-lucide="external-link" class="w-4 h-4"></i>
                                    <span>${isEn ? 'Open in Google Maps' : 'Mở trên Google Maps'}</span>
                                </a>
                            </div>
                        </div>

                        <!-- Danh sách ảnh Thumbnails hiển thị ngay bên dưới để chọn trực tiếp không cần qua tab khác -->
                        <div class="bg-slate-900/90 rounded-2xl p-4 border border-slate-800 shadow-md space-y-3">
                            <div class="flex items-center justify-between">
                                <h4 class="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-2">
                                    <i data-lucide="images" class="w-4 h-4 text-amber-400"></i>
                                    <span>${isEn ? 'WORKSHOP LAYOUT & PHOTO THUMBNAILS (CLICK TO VIEW INSTANTLY)' : 'DANH SÁCH ẢNH SƠ ĐỒ & XƯỞNG (NHẤN CHỌN XEM NGAY)'}</span>
                                </h4>
                                <span class="text-xs text-slate-400 font-semibold">${isEn ? `${_currentWorkshopImages.length} available photos` : `Tổng cộng ${_currentWorkshopImages.length} hình ảnh`}</span>
                            </div>
                            <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
                                ${_currentWorkshopImages.map((img, idx) => {
                    const isAct = idx === _currentWorkshopSlideIdx;
                    const thumbStyle = isAct
                        ? "border-2 border-amber-400 ring-4 ring-amber-400/30 opacity-100 scale-105"
                        : "border border-slate-800 opacity-70 hover:opacity-100 hover:border-slate-600";
                    return `
                                        <div onclick="openInstantWorkshopPhotoViewer(${idx}, '${locText.replace(/'/g, "\\'")}')" class="aspect-[16/10] rounded-xl overflow-hidden bg-slate-950 cursor-pointer transition ${thumbStyle} relative group">
                                            <img src="${img}" onerror="this.src='img/training-room/training-room.jpg'" class="w-full h-full object-cover">
                                            <div class="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] font-black text-center text-amber-300 py-0.5">
                                                #${idx + 1}
                                            </div>
                                        </div>
                                    `;
                }).join('')}
                            </div>
                        </div>
                    </div>

                    <!-- Khung xem ảnh ngay tại chỗ (Overlay bên trong Modal, mở lên khi nhấn thẻ cạnh ghim hoặc thumbnail) -->
                    <div id="workshopInstantPhotoOverlay" class="hidden absolute inset-0 z-[100] bg-slate-950/98 backdrop-blur-2xl flex flex-col justify-between overflow-hidden">
                        <!-- Overlay Header -->
                        <div class="p-4 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
                            <div class="flex items-center gap-2.5 min-w-0">
                                <div class="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center text-slate-950 shrink-0 font-black">
                                    <i data-lucide="image" class="w-5 h-5"></i>
                                </div>
                                <div class="min-w-0">
                                    <span id="instantPhotoSlideLabel" class="text-xs font-black text-amber-400 uppercase block truncate">
                                        ${isEn ? `Photo ${_currentWorkshopSlideIdx + 1} of ${_currentWorkshopImages.length}` : `Ảnh ${_currentWorkshopSlideIdx + 1} / ${_currentWorkshopImages.length}`}
                                    </span>
                                    <h4 class="text-xs sm:text-sm font-extrabold text-white truncate">${locText}</h4>
                                </div>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <button onclick="openImageModal(_currentWorkshopImages[_currentWorkshopSlideIdx], 'VIEW_LOCATION_LAYOUT', '${locText.replace(/'/g, "\\'")}')" class="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl transition flex items-center gap-1 shadow">
                                    <i data-lucide="zoom-in" class="w-3.5 h-3.5"></i>
                                    <span>${isEn ? 'Full Screen' : 'Phóng toàn màn hình'}</span>
                                </button>
                                <button onclick="closeInstantWorkshopPhotoViewer()" class="px-3.5 py-1.5 bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow border border-slate-700">
                                    <i data-lucide="x" class="w-4 h-4"></i>
                                    <span>${isEn ? 'Back to GPS Map' : 'Trở về bản đồ GPS'}</span>
                                </button>
                            </div>
                        </div>

                        <!-- Main Image View -->
                        <div class="relative flex-grow flex items-center justify-center p-4 min-h-0 touch-pan-y select-none" id="instantPhotoSwipeContainer" ontouchstart="if(typeof handleInstantPhotoTouchStart === 'function') handleInstantPhotoTouchStart(event)" ontouchend="if(typeof handleInstantPhotoTouchEnd === 'function') handleInstantPhotoTouchEnd(event)">
                            <img id="instantPhotoMainImg" src="${curImgUrl}" onerror="this.src='img/training-room/training-room.jpg'" class="max-w-full max-h-full object-contain drop-shadow-2xl transition-all duration-300">
                            
                            <!-- Prev Slide Button -->
                            <button onclick="changeInstantWorkshopPhotoSlide(-1, '${locText.replace(/'/g, "\\'")}')" class="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition border border-white/20 shadow-lg">
                                <i data-lucide="chevron-left" class="w-6 h-6"></i>
                            </button>
                            <!-- Next Slide Button -->
                            <button onclick="changeInstantWorkshopPhotoSlide(1, '${locText.replace(/'/g, "\\'")}')" class="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition border border-white/20 shadow-lg">
                                <i data-lucide="chevron-right" class="w-6 h-6"></i>
                            </button>
                        </div>

                        <!-- Thumbnails bottom inside overlay -->
                        <div class="p-3 bg-slate-900/90 border-t border-slate-800 overflow-x-auto shrink-0 flex items-center justify-center gap-2 sm:gap-3">
                            ${_currentWorkshopImages.map((img, idx) => {
                    const isAct = idx === _currentWorkshopSlideIdx;
                    const thumbStyle = isAct
                        ? "border-2 border-amber-400 ring-2 ring-amber-400/50 opacity-100 scale-105"
                        : "border border-slate-800 opacity-60 hover:opacity-100";
                    return `
                                    <div onclick="openInstantWorkshopPhotoViewer(${idx}, '${locText.replace(/'/g, "\\'")}')" class="w-16 h-10 sm:w-20 sm:h-12 rounded-lg overflow-hidden bg-slate-950 cursor-pointer transition ${thumbStyle} shrink-0">
                                        <img src="${img}" onerror="this.src='img/training-room/training-room.jpg'" class="w-full h-full object-cover">
                                    </div>
                                `;
                }).join('')}
                        </div>
                    </div>

                    <!-- Footer -->
                    <div class="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div class="text-xs text-slate-400 font-medium flex items-center gap-2">
                            <i data-lucide="info" class="w-4 h-4 text-emerald-400"></i>
                            <span>${isEn ? 'Tip: When the satellite lands at the coordinates, click the card beside the red pin or the thumbnails below to view photos immediately.' : 'Mẹo: Khi vệ tinh đáp xuống đúng tọa độ, nhấn vào thẻ thư viện cạnh ghim đỏ hoặc danh sách ảnh bên dưới để xem ảnh xưởng ngay tại chỗ.'}</span>
                        </div>
                        <button onclick="closeWorkshopLocationHubModal()" class="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl border border-slate-700 transition shadow-md">
                            ${isEn ? 'CLOSE' : 'ĐÓNG'}
                        </button>
                    </div>
                </div>
            `;

            modal.innerHTML = contentHtml;
            if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
                try { lucide.createIcons(); } catch (e) { }
            }
        }

