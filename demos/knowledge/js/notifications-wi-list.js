/**
 * js/notifications-wi-list.js
 * Header notifications bell (init/read/badge), and Work Instructions list filtering/rendering for Column 1 (weekly-training highlight tags included).
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        function initNotifications() {
            notifications = [];

            // --- THÊM MỚI: LẤY DANH SÁCH FILE ĐÃ ĐỌC TỪ TRÌNH DUYỆT ---
            let readPaths = JSON.parse(localStorage.getItem('swReadNotifs')) || [];

            const latestDocs = pdfFiles.slice(-3).reverse();
            latestDocs.forEach((doc, index) => {
                // Kiểm tra xem link này đã nằm trong danh sách đã đọc chưa
                let hasRead = readPaths.includes(doc.path);
                notifications.push({ id: `doc-${index}`, titleVi: doc.vi, titleEn: doc.en, type: 'doc', path: doc.path, isRead: hasRead });
            });

            const latestResources = allResources.slice(-3).reverse();
            latestResources.forEach((res, index) => {
                // Kiểm tra xem link này đã nằm trong danh sách đã đọc chưa
                let hasRead = readPaths.includes(res.path);
                notifications.push({ id: `res-${index}`, titleVi: res.name, titleEn: res.name, type: res.type, path: res.path, isRead: hasRead });
            });

            // Folder mới trong Thư Viện Báo Cáo Đào Tạo (Cột 5) — dùng CHÍNH INDEX trong reportList
            // (không phải URL) làm "path", vì mở folder này là mở modal xem nội dung folder
            // (openReportFolderModal(index)), không phải mở tài liệu/video như 2 loại trên. Đánh dấu
            // "đã đọc" theo key riêng "report-<index>" để không lẫn với readPaths (path thật) ở trên.
            const validReports = (typeof reportList !== 'undefined' && Array.isArray(reportList))
                ? reportList.filter(rep => rep && typeof rep === 'object' && !rep.isDraft && (rep.name || rep.vi || rep.en || rep.path || rep.mainImage))
                : [];
            const latestReports = validReports.slice(-3).reverse();
            latestReports.forEach(rep => {
                const originalIndex = reportList.indexOf(rep);
                const readKey = `report-${originalIndex}`;
                let hasRead = readPaths.includes(readKey);
                // Nhiều báo cáo có thể trùng tên (VD cùng 1 mã WI dạy lại nhiều đợt) — kèm sẵn ngày
                // (định dạng dd/mm/yyyy, khớp cách hiển thị ở lưới Thư Viện Báo Cáo) để phân biệt được.
                let dateText = '';
                if (rep.date && typeof rep.date === 'string') {
                    dateText = rep.date.includes('-') ? rep.date.split('-').reverse().join('/') : rep.date;
                }
                notifications.push({ id: `rep-${originalIndex}`, titleVi: rep.vi || rep.name || 'Báo cáo', titleEn: rep.en || rep.name || 'Report', type: 'report', path: readKey, isRead: hasRead, dateText });
            });

            updateNotificationBadge();
        }

        function updateNotificationBadge() {
            const unreadCount = notifications.filter(n => !n.isRead).length;
            const badge = document.getElementById('notifBadge');
            if (badge) {
                if (unreadCount > 0) { badge.innerText = unreadCount; badge.classList.remove('hidden'); }
                else { badge.classList.add('hidden'); }
            }
        }

        function readNotification(id, path, type) {
            const item = notifications.find(n => n.id === id);
            if (item) {
                item.isRead = true;

                // --- THÊM MỚI: LƯU TRẠNG THÁI VÀO TRÌNH DUYỆT ĐỂ KHÔNG BỊ MẤT KHI F5 ---
                let readPaths = JSON.parse(localStorage.getItem('swReadNotifs')) || [];
                // Nếu path này chưa được lưu thì tống nó vào bộ nhớ
                if (!readPaths.includes(path)) {
                    readPaths.push(path);
                    localStorage.setItem('swReadNotifs', JSON.stringify(readPaths));
                }
            }

            updateNotificationBadge();
            showNotification(); // Cập nhật giao diện để làm mờ mục vừa click

            // Tự động đóng bảng thông báo lại để nhường chỗ cho khung Iframe
            document.getElementById('notificationModal').classList.add('hidden');

            // Xử lý mở file tùy theo loại
            if (type === 'report') {
                // path ở đây là readKey dạng "report-<index>" (xem initNotifications) — tách lại index
                // gốc trong reportList để mở đúng modal xem nội dung folder.
                const idx = parseInt(String(path).replace('report-', ''), 10);
                if (!isNaN(idx) && typeof openReportFolderModal === 'function') openReportFolderModal(idx);
            } else if (type === 'image') {
                openImageModal(path);
            } else if (type === 'video') {
                let videoId = "";
                const ytMatch = path.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                if (ytMatch && ytMatch[1]) videoId = ytMatch[1];

                const embedUrl = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : path;
                openDocumentModal(embedUrl);
            } else {
                openDocumentModal(path);
            }
        }

        let selectedWiLine = 'all';

        function setWiLineFilter(line) {
            selectedWiLine = line;
            const buttons = ['all', 'AM1160XL', 'AM1270', 'AM1370', 'AM1600', 'Trimaran', 'training'];
            buttons.forEach(btnId => {
                const el = document.getElementById('wiLineBtn-' + btnId);
                if (el) {
                    if (btnId === line) {
                        if (btnId === 'training') {
                            el.className = "px-2.5 py-1 text-xs font-black rounded-lg transition-all shadow-md bg-gradient-to-r from-amber-500 to-orange-500 text-white border border-amber-600 scale-105 animate-pulse flex items-center gap-1";
                        } else if (btnId === 'Trimaran') {
                            el.className = "px-2.5 py-1 text-xs font-extrabold rounded-lg transition-all shadow-sm bg-emerald-600 text-white border border-emerald-600 scale-105";
                        } else {
                            el.className = "px-2.5 py-1 text-xs font-extrabold rounded-lg transition-all shadow-sm bg-acme-blue text-white border border-acme-blue scale-105";
                        }
                    } else {
                        if (btnId === 'training') {
                            el.className = "px-2.5 py-1 text-xs font-bold rounded-lg transition-all bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 hover:border-amber-400 shadow-xs flex items-center gap-1";
                        } else if (btnId === 'Trimaran') {
                            el.className = "px-2.5 py-1 text-xs font-semibold rounded-lg transition-all bg-white hover:bg-emerald-50 text-slate-600 border border-slate-200 hover:border-emerald-300";
                        } else {
                            el.className = "px-2.5 py-1 text-xs font-semibold rounded-lg transition-all bg-white hover:bg-blue-50 text-slate-600 border border-slate-200 hover:border-blue-300";
                        }
                    }
                }
            });
            filterAndRenderWi();
        }

        function getWeeklyTrainingCodes() {
            // Cùng lỗi đã sửa ở training-schedule-modal.js (mục "Các Bài Huấn Luyện Sắp Tới"), chỉ khác
            // nơi hiển thị: badge/bộ lọc "🏅 Huấn Luyện" ở Cột 1 & Cột 4 trước đây dùng thẳng
            // weeklyTrainingProgram.codes — danh sách GỘP mã quy trình của TẤT CẢ các buổi từng lên
            // lịch, kể cả buổi đã dạy xong — nên quy trình của 1 buổi đã qua vẫn bị đánh dấu "Sắp Tới"
            // dù thực tế không còn buổi nào sắp tới cho quy trình đó nữa.
            // dailySchedules nằm LỒNG trong source.schedule.dailySchedules (không phải source.dailySchedules
            // trực tiếp — xem cấu trúc thật weeklyTrainingProgram = {codes, schedule:{...,dailySchedules:[...]},
            // targetAudienceIds, updatedBy, updatedAt}). getTrainingScheduleInfo() ở training-schedule-modal.js
            // tự làm phẳng field này ra info.dailySchedules qua Object.assign(defaultInfo, weeklyTrainingProgram.schedule),
            // nhưng ở đây đọc thẳng biến toàn cục nên phải tự dò đúng đường dẫn lồng, kẻo luôn rơi vào
            // nhánh dự phòng (source.codes — danh sách gộp CẢ buổi đã qua) như đã xảy ra.
            const _extractDailySchedules = (obj) => {
                if (!obj || typeof obj !== 'object') return null;
                if (Array.isArray(obj.dailySchedules)) return obj.dailySchedules;
                if (obj.schedule && typeof obj.schedule === 'object' && Array.isArray(obj.schedule.dailySchedules)) return obj.schedule.dailySchedules;
                return null;
            };

            let source = null;
            let dailySchedules = null;
            try {
                const saved = localStorage.getItem('weeklyTrainingProgram');
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed && typeof parsed === 'object') {
                        source = parsed;
                        dailySchedules = _extractDailySchedules(parsed);
                    }
                }
                if ((!dailySchedules || dailySchedules.length === 0)
                    && typeof weeklyTrainingProgram !== 'undefined' && weeklyTrainingProgram && typeof weeklyTrainingProgram === 'object') {
                    source = weeklyTrainingProgram;
                    dailySchedules = _extractDailySchedules(weeklyTrainingProgram);
                }
            } catch (e) { }

            let codes = [];
            if (Array.isArray(dailySchedules) && dailySchedules.length > 0) {
                const parseDayId = (dayId) => {
                    if (!dayId || typeof dayId !== 'string' || !dayId.includes('/')) return null;
                    const parts = dayId.split('/');
                    if (parts.length !== 3) return null;
                    const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
                    return isNaN(d.getTime()) ? null : d;
                };
                const todayStart = new Date();
                todayStart.setHours(0, 0, 0, 0);
                const upcomingCodes = [];
                dailySchedules.forEach(s => {
                    const d = parseDayId(s && s.dayId);
                    if (d && d >= todayStart && Array.isArray(s.codes)) {
                        s.codes.forEach(c => { if (!upcomingCodes.includes(c)) upcomingCodes.push(c); });
                    }
                });
                codes = upcomingCodes;
            } else if (source && Array.isArray(source.codes)) {
                // Dự phòng: dữ liệu cũ chưa có dailySchedules chi tiết theo ngày
                codes = source.codes;
            }
            if (typeof codes === 'string') {
                codes = codes.replace(/\s+và\s+/gi, ',').replace(/\s+and\s+/gi, ',').replace(/\s*&\s*/g, ',');
                codes = codes.split(',').map(c => c.trim()).filter(Boolean);
            } else if (Array.isArray(codes)) {
                codes = codes.flatMap(c => String(c).replace(/\s+và\s+/gi, ',').replace(/\s+and\s+/gi, ',').replace(/\s*&\s*/g, ',').split(',')).map(c => c.trim()).filter(Boolean);
            }
            return Array.isArray(codes) ? codes.map(c => String(c).toLowerCase().trim()).filter(Boolean) : [];
        }

        function isItemInTrainingProgram(file) {
            if (!file || typeof file !== 'object') return false;
            const trainingCodes = getWeeklyTrainingCodes();
            if (trainingCodes.length === 0) return false;

            const name = (file.name || '').toLowerCase();
            const vi = (file.vi || '').toLowerCase();
            const en = (file.en || '').toLowerCase();
            const code = (file.code || file.id || '').toString().toLowerCase();
            const fullText = `${name} ${vi} ${en} ${code}`.trim();

            return trainingCodes.some(t => {
                if (!t) return false;
                return fullText.includes(t);
            });
        }

        function filterAndRenderWi() {
            const rawSearch = (document.getElementById('searchInput')?.value || '').trim();
            const normQuery = (typeof _normVN === 'function') ? _normVN(rawSearch) : rawSearch.toLowerCase();
            const queryTokens = normQuery ? normQuery.split(/\s+/).filter(Boolean) : [];
            const validFiles = (pdfFiles || []).filter(f => f && typeof f === 'object');

            const filtered = validFiles.filter(f => {
                const viText = (f.vi || '');
                const enText = (f.en || '');
                const codeText = (f.code || f.id || '').toString();
                const catText = (f.category || f.dept || '');
                const fullStr = `${viText} ${enText} ${codeText} ${catText}`;

                // 1. Kiểm tra từ khóa tìm kiếm (Bỏ dấu tiếng Việt, khớp mờ từng từ khóa nhỏ)
                if (queryTokens.length > 0) {
                    const normTarget = (typeof _normVN === 'function') ? _normVN(fullStr) : fullStr.toLowerCase();
                    if (!queryTokens.every(token => normTarget.includes(token))) {
                        return false;
                    }
                }

                // 2. Kiểm tra bộ lọc dây chuyền
                if (selectedWiLine === 'all') return true;
                if (selectedWiLine === 'training') {
                    return isItemInTrainingProgram(f);
                }

                const titleStr = `${f.vi || ''} ${f.en || ''} ${f.code || ''}`.toLowerCase();
                const codeStr = `${f.code || f.id || ''}`.toLowerCase();
                const catStr = `${f.category || f.dept || ''}`.toLowerCase();
                const lowerStr = `${fullStr}`.toLowerCase();

                // Quy trình chung (General WI / GWI): Luôn hiển thị cho tất cả các dòng tàu (AM1160XL, AM1270, AM1370, AM1600, Trimaran...)
                const isGeneral = codeStr.includes('gwi') || titleStr.includes('gwi') || catStr.includes('general') || catStr === 'gwi' || catStr.includes('quy trình chung') || catStr.includes('chung');
                if (isGeneral) return true; // GWI là quy trình chung cho toàn model nên luôn xuất hiện cùng với model được chọn

                // Kiểm tra theo từng dòng tàu cụ thể (bằng chữ thường để không bị sót do hoa/thường)
                if (selectedWiLine === 'AM1160XL') {
                    return lowerStr.includes('1160') || lowerStr.includes('1260') || lowerStr.includes('sw1160');
                } else if (selectedWiLine === 'AM1270') {
                    return lowerStr.includes('1270') || lowerStr.includes('sw1270');
                } else if (selectedWiLine === 'AM1370') {
                    return lowerStr.includes('1370') || lowerStr.includes('sw1370');
                } else if (selectedWiLine === 'AM1600') {
                    return lowerStr.includes('1600') || lowerStr.includes('sw1600');
                } else if (selectedWiLine === 'Trimaran') {
                    return lowerStr.includes('c880') || lowerStr.includes('c760') || lowerStr.includes('c370') || lowerStr.includes('trimaran') || lowerStr.includes('acme');
                }

                return false;
            });

            renderList(filtered);
        }

        function _safeStr(val) {
            return String(val === undefined || val === null ? '' : val).replace(/'/g, "\\'");
        }

        // CHỨC NĂNG 2: THÊM NHÃN "MỚI/NEW" VÀ NHÃN DÂY CHUYỀN (GWI / LINE)
        function renderList(files) {
            if (files === pdfFiles && (selectedWiLine !== 'all' || (document.getElementById('searchInput')?.value || '').trim() !== '')) {
                filterAndRenderWi();
                return;
            }
            const list = document.getElementById('processList');
            if (!list) return;

            // BỌC BẢO VỆ: Loại bỏ dữ liệu rác/null
            const validFiles = (files || []).filter(f => f && typeof f === 'object');

            if (validFiles.length === 0) {
                const noDocTxt = currentLang === 'vi' ? 'Không tìm thấy quy trình phù hợp' : 'No matching instructions found';
                list.innerHTML = `<div class="text-center py-8 text-slate-400 text-xs"><i data-lucide="file-x" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i><p>${noDocTxt}</p></div>`;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                if (document.getElementById('totalWiCount')) document.getElementById('totalWiCount').innerText = 0;
                return;
            }

            const latestDocs = [];
            if (validFiles.length > 0 && validFiles[validFiles.length - 1].vi) latestDocs.push(validFiles[validFiles.length - 1].vi);
            if (validFiles.length > 1 && validFiles[validFiles.length - 2].vi) latestDocs.push(validFiles[validFiles.length - 2].vi);

            list.innerHTML = [...validFiles].reverse().map(file => {
                const nameVi = file.vi || file.en || 'Tài liệu';
                const isNew = latestDocs.includes(nameVi);
                const badgeHtml = isNew ? `<span class="ml-auto px-1.5 py-0.5 text-[8px] font-bold bg-rose-500 text-white rounded animate-pulse shadow-sm whitespace-nowrap" data-vi="MỚI" data-en="NEW">${currentLang === 'vi' ? 'MỚI' : 'NEW'}</span>` : '';

                let typeTagHtml = '';
                const codeStr = `${file.code || file.id || ''}`.toLowerCase();
                const catStr = `${file.category || file.dept || ''}`.toLowerCase();
                const titleStr = `${nameVi} ${(file.en || '')} ${(file.code || '')}`.toLowerCase();
                const lowerStr = `${titleStr} ${catStr}`;
                if (codeStr.includes('gwi') || titleStr.includes('gwi') || catStr.includes('general') || catStr === 'gwi' || catStr.includes('quy trình chung') || catStr.includes('chung')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-teal-100 text-teal-800 rounded border border-teal-300 shrink-0">GWI</span>`;
                } else if (titleStr.includes('1160') || titleStr.includes('1260') || lowerStr.includes('sw1160')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-blue-100 text-blue-800 rounded border border-blue-300 shrink-0">AM1160XL</span>`;
                } else if (titleStr.includes('1270') || lowerStr.includes('sw1270')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-indigo-100 text-indigo-800 rounded border border-indigo-300 shrink-0">AM1270</span>`;
                } else if (titleStr.includes('1370') || lowerStr.includes('sw1370')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-purple-100 text-purple-800 rounded border border-purple-300 shrink-0">AM1370</span>`;
                } else if (titleStr.includes('1600') || lowerStr.includes('sw1600')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-amber-100 text-amber-800 rounded border border-amber-300 shrink-0">AM1600</span>`;
                } else if (titleStr.includes('c880') || titleStr.includes('c760') || titleStr.includes('c370') || titleStr.includes('trimaran') || catStr.includes('trimaran')) {
                    typeTagHtml = `<span class="mr-2 px-1.5 py-0.5 text-[9px] font-extrabold bg-emerald-100 text-emerald-800 rounded border border-emerald-300 shrink-0">Trimaran</span>`;
                }

                const isTraining = isItemInTrainingProgram(file);
                const trainingBadgeTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? '🚨 UPCOMING TRAINING' : '🚨 HUẤN LUYỆN SẮP TỚI';
                const trainingTitleTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? 'Upcoming training procedure' : 'Quy trình huấn luyện sắp tới';
                const trainingBadgeHtml = isTraining ? `<span class="px-2 py-0.5 text-[9px] font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-full shadow-md border border-white shrink-0 animate-pulse inline-block" title="${trainingTitleTxt}">${trainingBadgeTxt}</span>` : '';
                const liClass = isTraining
                    ? "border-b last:border-0 border-amber-300 bg-gradient-to-r from-amber-100/95 via-yellow-50 to-amber-100/90 rounded-xl my-1.5 p-0.5 shadow-[0_0_15px_rgba(245,158,11,0.5)] border-2 transition-all"
                    : "border-b last:border-0 border-slate-100";
                const rowClass = isTraining
                    ? "py-2.5 px-2.5 rounded-lg transition-colors group cursor-pointer bg-white/60 hover:bg-white flex flex-col gap-1.5 min-w-0"
                    : "flex items-center py-2.5 px-2 hover:bg-blue-50 rounded transition-colors group cursor-pointer min-w-0";

                const trainingRowHtml = isTraining
                    ? `<div class="flex items-center justify-between gap-1.5 w-full pl-6">${trainingBadgeHtml}${badgeHtml}</div>`
                    : '';

                const clickAction = `openDocumentModal('${_safeStr(file.path || '#')}', '${_safeStr(file[currentLang] || nameVi)}', 'VIEW_WI')`;

                // Nhãn phiên bản (Revision) — hiện luôn cạnh tên quy trình để người xem biết đang xem
                // bản nào, hover vào thấy lý do thay đổi gần nhất (kiểm soát/tra cứu phiên bản).
                const latestRevisionEntry = (file.revisionHistory && file.revisionHistory[0]) || null;
                const revisionTitleAttr = latestRevisionEntry && latestRevisionEntry.reason
                    ? String(latestRevisionEntry.reason).replace(/"/g, '&quot;')
                    : (currentLang === 'vi' ? 'Chưa có lịch sử thay đổi' : 'No change history yet');
                const revisionBadgeHtml = file.revision ? `<span class="ml-1.5 px-1.5 py-0.5 text-[8px] font-bold bg-slate-100 text-slate-500 rounded border border-slate-200 shrink-0 whitespace-nowrap" title="${revisionTitleAttr}">${file.revision}</span>` : '';

                return `
                <li class="${liClass}">
                    <div onclick="${clickAction}" class="${rowClass}">
                        <div class="flex items-start gap-1.5 min-w-0 w-full">
                            <i data-lucide="file-text" class="w-4 h-4 text-slate-400 mt-0.5 shrink-0"></i>
                            ${typeTagHtml}
                            <span class="text-xs sm:text-sm text-slate-700 font-medium break-words leading-snug flex-grow min-w-0">${file[currentLang] || nameVi}</span>
                            ${revisionBadgeHtml}
                            ${!isTraining ? badgeHtml : ''}
                        </div>
                        ${trainingRowHtml}
                    </div>
                </li>
            `}).join('');
            document.getElementById('totalWiCount').innerText = validFiles.length;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function renderTdsMsdsList(files) {
            const list = document.getElementById('tdsMsdsList');
            if (!list) return;
            if (files.length === 0) {
                const noDocTxt = currentLang === 'vi' ? 'Không tìm thấy tài liệu' : 'Document not found';
                list.innerHTML = `<div class="text-center py-8 text-slate-400 text-xs"><i data-lucide="folder-open" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i><p>${noDocTxt}</p></div>`;
                lucide.createIcons();
                return;
            }
            list.innerHTML = files.map(file => {
                const badgeColor = file.type === 'TDS' ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600';
                const isTraining = isItemInTrainingProgram(file);
                const trainingBadgeTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? '🚨 TRAINING' : '🚨 HUẤN LUYỆN';
                const trainingTitleTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? 'Upcoming training document' : 'Tài liệu huấn luyện sắp tới';
                const trainingBadgeHtml = isTraining ? `<span class="px-2 py-0.5 text-[9px] font-black bg-gradient-to-r from-amber-500 to-orange-500 text-white rounded-full shadow-md border border-white shrink-0 animate-pulse inline-block mt-1" title="${trainingTitleTxt}">${trainingBadgeTxt}</span>` : '';
                const liClass = isTraining
                    ? "p-2.5 bg-gradient-to-r from-amber-100/95 via-yellow-50 to-amber-100/90 border-2 border-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.5)] my-1.5 rounded-xl transition flex items-center justify-between group"
                    : "p-2.5 bg-white border border-slate-100 hover:border-blue-100 hover:shadow-xs rounded-lg transition flex items-center justify-between group";
                return `
                    <li class="${liClass}">
                        <div class="flex items-start space-x-2 min-w-0 flex-grow">
                            <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded ${badgeColor} shrink-0 mt-0.5">${file.type}</span>
                            <div class="min-w-0 flex-grow cursor-pointer" onclick="openDocumentModal('${file.path}', '${_safeStr(file[currentLang] || file.vi)}', 'VIEW_TDS')">
                                <p class="text-xs font-semibold text-slate-700 break-words leading-tight group-hover:text-acme-blue transition-colors">${file[currentLang] || file.vi}</p>
                                ${trainingBadgeHtml}
                                <span class="text-[9px] text-slate-400 capitalize block mt-0.5">${file.category}</span>
                            </div>
                        </div>
                        <button onclick="openDocumentModal('${file.path}', '${_safeStr(file[currentLang] || file.vi)}', 'VIEW_TDS')" class="p-1.5 bg-slate-50 text-slate-400 hover:text-acme-blue hover:bg-blue-50 rounded-md transition-colors shrink-0 ml-2"><i data-lucide="external-link" class="w-3.5 h-3.5"></i></button>
                    </li>
                `;
            }).join('');
            lucide.createIcons();
        }

        let isInfographicTrainingFilter = false;
        let isVideoTrainingFilter = false;

        function toggleMediaFilter(type) {
            if (type === 'infographic') {
                isInfographicTrainingFilter = !isInfographicTrainingFilter;
                const btn = document.getElementById('mediaBtn-infographic');
                if (btn) {
                    if (isInfographicTrainingFilter) {
                        btn.className = "px-2 py-0.5 text-[10px] font-black rounded bg-gradient-to-r from-amber-500 to-orange-500 text-white border border-amber-600 transition shadow-md flex items-center gap-1 animate-pulse cursor-pointer scale-105";
                    } else {
                        btn.className = "px-2 py-0.5 text-[10px] font-bold rounded bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition shadow-xs flex items-center gap-1 cursor-pointer";
                    }
                }
            } else if (type === 'video') {
                isVideoTrainingFilter = !isVideoTrainingFilter;
                const btn = document.getElementById('mediaBtn-video');
                if (btn) {
                    if (isVideoTrainingFilter) {
                        btn.className = "px-2 py-0.5 text-[10px] font-black rounded bg-gradient-to-r from-amber-500 to-orange-500 text-white border border-amber-600 transition shadow-md flex items-center gap-1 animate-pulse cursor-pointer scale-105";
                    } else {
                        btn.className = "px-2 py-0.5 text-[10px] font-bold rounded bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition shadow-xs flex items-center gap-1 cursor-pointer";
                    }
                }
            }
            renderMediaUI();
        }

        function renderMediaUI() {
            const infoList = document.getElementById('infographicList');
            const vidList = document.getElementById('videoList');
            if (infoList && vidList) {
                // BỌC BẢO VỆ DATA RÁC
                const validResources = allResources.filter(r => r && typeof r === 'object' && r.path);

                let images = validResources.filter(r => r.type === 'image');
                let videos = validResources.filter(r => r.type === 'video');

                if (isInfographicTrainingFilter) {
                    images = images.filter(img => isItemInTrainingProgram(img));
                }
                if (isVideoTrainingFilter) {
                    videos = videos.filter(vid => isItemInTrainingProgram(vid));
                }

                if (images.length === 0) {
                    const noInfoTxt = currentLang === 'vi' ? 'Không có bản đồ tư duy/infographic cho mục huấn luyện này' : 'No training infographics found';
                    infoList.innerHTML = `<div class="col-span-2 text-center py-6 text-slate-400 text-xs"><i data-lucide="image-off" class="w-6 h-6 mx-auto mb-1 text-slate-300"></i><p>${noInfoTxt}</p></div>`;
                } else {
                    infoList.innerHTML = images.map(img => {
                        const isTraining = isItemInTrainingProgram(img);
                        const cardClass = isTraining
                            ? "cursor-pointer bg-gradient-to-br from-amber-100/95 via-yellow-50 to-amber-100/90 rounded-xl border-2 border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.6)] hover:shadow-lg transition-all overflow-hidden group animate-pulse"
                            : "cursor-pointer bg-white rounded border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden group";
                        const trainingBadgeTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? '🚨 UPCOMING TRAINING' : '🚨 HUẤN LUYỆN SẮP TỚI';
                        const trainingBadge = isTraining
                            ? `<span class="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full block text-center mt-1 shadow-sm">${trainingBadgeTxt}</span>`
                            : "";
                        return `
                        <div onclick="openImageModal('${img.path}', 'VIEW_INFOGRAPHIC', '${_safeStr(img.name || 'Hình ảnh')}')" class="${cardClass}">
                            <div class="aspect-[16/10] w-full relative overflow-hidden bg-slate-100 flex items-center justify-center">
                                <img src="${img.path}" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-amber-400 p-2 text-center\\'><div class=\\'w-10 h-10 rounded-xl bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1 shadow-inner\\'><i data-lucide=\\'image-off\\' class=\\'w-5 h-5 text-amber-400\\'></i></div><span class=\\'text-[9px] font-bold uppercase text-slate-200\\'>Hình ảnh / Tài liệu</span></div>'; if(typeof lucide !== 'undefined') lucide.createIcons();" class="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300">
                            </div>
                            <div class="p-1.5">
                                <span class="text-[9px] font-bold block text-center truncate ${isTraining ? 'text-amber-950 font-black' : ''}">${img.name || 'Hình ảnh'}</span>
                                ${trainingBadge}
                            </div>
                        </div>
                        `;
                    }).join('');
                }

                if (videos.length === 0) {
                    const noVidTxt = currentLang === 'vi' ? 'Không có video đào tạo cho mục huấn luyện này' : 'No training videos found';
                    vidList.innerHTML = `<div class="text-center py-6 text-slate-400 text-xs"><i data-lucide="video-off" class="w-6 h-6 mx-auto mb-1 text-slate-300"></i><p>${noVidTxt}</p></div>`;
                } else {
                    vidList.innerHTML = videos.map(vid => {
                        let videoId = "";
                        if (vid.path) {
                            const ytMatch = vid.path.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                            if (ytMatch && ytMatch[1]) videoId = ytMatch[1];
                        }

                        const thumbUrl = vid.thumb ? vid.thumb : (videoId ? `img/reports/report-1.jpg` : '');
                        const embedUrl = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : vid.path;

                        const isTraining = isItemInTrainingProgram(vid);
                        const cardClass = isTraining
                            ? "bg-gradient-to-br from-amber-100/95 via-yellow-50 to-amber-100/90 border-2 border-amber-500 rounded-xl p-2 shadow-[0_0_15px_rgba(245,158,11,0.6)] animate-pulse"
                            : "bg-white border rounded-lg p-2 shadow-sm";
                        const trainingBadgeTxt = typeof currentLang !== 'undefined' && currentLang === 'en' ? '🚨 UPCOMING TRAINING' : '🚨 HUẤN LUYỆN SẮP TỚI';
                        const trainingBadge = isTraining
                            ? `<span class="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full block text-center mt-1 shadow-sm">${trainingBadgeTxt}</span>`
                            : "";

                        return `
                        <div class="${cardClass}">
                            <div onclick="openDocumentModal('${embedUrl}', 'Video: ${_safeStr(vid.name || 'Video')}', 'VIEW_VIDEO')" class="cursor-pointer block aspect-[16/10] w-full rounded mb-2 overflow-hidden relative group bg-slate-900 flex items-center justify-center">
                                <img src="${thumbUrl}" onerror="this.src='img/training-room/training-room.jpg'" class="w-full h-full object-contain">
                                <div class="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <i data-lucide="play-circle" class="w-8 h-8 text-white"></i>
                                </div>
                            </div>
                            <p class="text-[11px] font-bold truncate ${isTraining ? 'text-amber-950 font-black' : ''}">${vid.name || 'Video'}</p>
                            ${trainingBadge}
                        </div>
                    `}).join('');
                }
                if (typeof lucide !== 'undefined') lucide.createIcons();
            }
        }

        function renderQuizList() {
            const container = document.getElementById('quizListContainer');
            if (!container) return;
            const rawFilter = (document.getElementById('quizSearchInput')?.value || '').trim();
            const normFilter = (typeof _normVN === 'function') ? _normVN(rawFilter) : rawFilter.toLowerCase();
            const queryTokens = normFilter ? normFilter.split(/\s+/).filter(Boolean) : [];

            // BỌC BẢO VỆ: Loại bỏ dữ liệu rác/null
            const validQuiz = quizList.filter(q => q && typeof q === 'object');

            const filtered = validQuiz.filter(q => {
                if (queryTokens.length === 0) return true;
                const normTarget = (typeof _normVN === 'function') ? _normVN(`${q.vi || ''} ${q.en || ''}`) : `${q.vi || ''} ${q.en || ''}`.toLowerCase();
                return queryTokens.every(t => normTarget.includes(t));
            });

            container.innerHTML = filtered.map(quiz => `
                <a href="${quiz.path || '#'}" target="_blank" onclick="trackAcmeAction('VIEW_QUIZ', '${_safeStr(quiz.vi || quiz.en || 'Bài Quiz')}')" class="quiz-item block p-2.5 bg-slate-50 hover:bg-emerald-50 rounded-lg border border-slate-100 transition-all group">
                    <div class="flex items-center gap-2">
                        <i data-lucide="book-open" class="w-3.5 h-3.5 text-emerald-600"></i>
                        <span class="text-xs font-medium text-slate-700 group-hover:text-emerald-700">${currentLang === 'vi' ? (quiz.vi || 'Bài Quiz') : (quiz.en || 'Quiz')}</span>
                    </div>
                </a>
            `).join('');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // =====================================
