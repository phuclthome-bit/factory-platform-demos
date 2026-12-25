/**
 * js/report-gallery-employee-list.js
 * Training Reports gallery (Column 5 folder grid, folder detail modal, date/name search) and the Employee competency list render for Column 5.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // CẬP NHẬT 1: Render lưới Folder Báo Cáo (ĐÃ CẬP NHẬT SONG NGỮ)
        // =====================================
        function getReportFolderCoverData(rep) {
            if (!rep || typeof rep !== 'object') return { type: 'empty', url: '', badge: 'FOLDER' };

            const isDocLink = (url) => url && typeof url === 'string' && (url.toLowerCase().includes('.pdf') || url.includes('drive.google.com') || url.includes('sharepoint.com') || url.includes('docs.google.com'));
            const isRealImg = (url) => url && typeof url === 'string' && !isDocLink(url) && (url.includes('/') || url.includes('http') || url.includes('data:image'));

            // 1. Kiểm tra ảnh chính (mainImage hoặc path)
            const mainImg = rep.mainImage || rep.path || '';
            if (isRealImg(mainImg)) {
                return { type: 'image', url: mainImg, badge: 'FOLDER' };
            }

            // 2. Kiểm tra video (videoLink hoặc videoUrl hoặc video)
            const videoLink = rep.videoLink || rep.videoUrl || rep.video || '';
            if (videoLink && typeof videoLink === 'string') {
                const ytMatch = videoLink.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                if (ytMatch && ytMatch[1]) {
                    return { type: 'video-image', url: `img/reports/report-1.jpg`, badge: 'VIDEO' };
                }
                return { type: 'video-doc', url: '', badge: 'VIDEO' };
            }

            // 3. Kiểm tra ảnh quiz (quizImage hoặc quizImg)
            const quizImg = rep.quizImage || rep.quizImg || '';
            if (isRealImg(quizImg)) {
                return { type: 'image', url: quizImg, badge: 'QUIZ' };
            }

            // 4. Nếu là file PDF/Tài liệu
            if (isDocLink(mainImg) || isDocLink(quizImg) || isDocLink(rep.path)) {
                return { type: 'pdf-doc', url: '', badge: 'PDF/DOC' };
            }

            return { type: 'empty', url: '', badge: 'FOLDER' };
        }

        // =====================================
        // CẬP NHẬT 1: Render lưới Folder Báo Cáo (ĐÃ CẬP NHẬT SONG NGỮ)
        // =====================================
        function renderReportsGalleryGrid(data) {
            const galleryContainer = document.getElementById('reportsGalleryGrid');
            if (!galleryContainer) return;

            const validData = data.filter(rep => rep && typeof rep === 'object' && !rep.isDraft && (rep.name || rep.vi || rep.en || rep.path || rep.mainImage));

            if (validData.length === 0) {
                const noDocTxt = currentLang === 'vi' ? 'Không tìm thấy báo cáo' : 'No reports found';
                galleryContainer.innerHTML = `<div class="col-span-full text-center py-8 text-slate-400 text-xs"><i data-lucide="folder-search" class="w-8 h-8 mx-auto mb-2 text-slate-300"></i><p>${noDocTxt}</p></div>`;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }

            galleryContainer.innerHTML = validData.map(rep => {
                const originalIndex = reportList.indexOf(rep);
                const coverData = getReportFolderCoverData(rep);

                // XỬ LÝ SONG NGỮ (Ưu tiên tiếng anh nếu đang chọn 'en', ngược lại lấy tiếng việt hoặc name mới)
                const nameText = currentLang === 'en'
                    ? (rep.en || rep.name || 'No name')
                    : (rep.vi || rep.name || 'Chưa có tên');

                let dateText = '';
                if (rep.date && typeof rep.date === 'string') {
                    if (rep.date.includes('-')) {
                        dateText = `<span class="block mt-1 text-[9px] text-slate-500 font-normal">📅 ${rep.date.split('-').reverse().join('/')}</span>`;
                    } else {
                        dateText = `<span class="block mt-1 text-[9px] text-slate-500 font-normal">📅 ${rep.date}</span>`;
                    }
                }

                let coverContentHtml = '';
                if (coverData.type === 'image' || coverData.type === 'video-image') {
                    const fallbackBadgeTxt = coverData.badge === 'VIDEO' ? 'VIDEO / REVIEW' : 'PDF / DOC';
                    const fallbackIcon = coverData.badge === 'VIDEO' ? 'video' : 'file-text';
                    coverContentHtml = `<img src="${coverData.url}" alt="${nameText}" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 text-amber-400 p-2 text-center\\'><div class=\\'w-12 h-12 rounded-xl bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1.5 shadow-inner\\'><i data-lucide=\\'${fallbackIcon}\\' class=\\'w-6 h-6 text-amber-400\\'></i></div><span class=\\'text-[10px] font-bold uppercase tracking-wider text-slate-200\\'>${fallbackBadgeTxt}</span></div>'; if(typeof lucide !== 'undefined') lucide.createIcons();" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100">`;
                } else if (coverData.type === 'video-doc' || coverData.badge === 'VIDEO') {
                    coverContentHtml = `<div class="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-rose-950 to-slate-900 text-rose-300 p-2 text-center">
                        <div class="w-12 h-12 rounded-xl bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1.5 shadow-inner group-hover:scale-110 group-hover:border-rose-400/50 transition-all">
                            <i data-lucide="video" class="w-6 h-6 text-rose-400"></i>
                        </div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-slate-200 group-hover:text-rose-300 transition-colors">Video Đào tạo</span>
                    </div>`;
                } else if (coverData.type === 'pdf-doc') {
                    coverContentHtml = `<div class="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-blue-950 to-slate-900 text-amber-400 p-2 text-center">
                        <div class="w-12 h-12 rounded-xl bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1.5 shadow-inner group-hover:scale-110 group-hover:border-blue-400/50 transition-all">
                            <i data-lucide="file-text" class="w-6 h-6 text-blue-400"></i>
                        </div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-slate-200 group-hover:text-blue-300 transition-colors">PDF / DOC</span>
                    </div>`;
                } else {
                    coverContentHtml = `<div class="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-amber-950/60 to-slate-900 text-amber-400 p-2 text-center">
                        <div class="w-12 h-12 rounded-xl bg-slate-700/60 border border-slate-600/50 flex items-center justify-center mb-1.5 shadow-inner group-hover:scale-110 group-hover:border-amber-400/50 transition-all">
                            <i data-lucide="folder-open" class="w-6 h-6 text-amber-400"></i>
                        </div>
                        <span class="text-[10px] font-bold uppercase tracking-wider text-slate-200 group-hover:text-amber-300 transition-colors">Hồ sơ đào tạo</span>
                    </div>`;
                }

                const badgeBg = coverData.badge === 'VIDEO' ? 'bg-rose-600/90' : (coverData.badge === 'PDF/DOC' ? 'bg-blue-600/90' : 'bg-amber-500/90');
                const badgeIcon = coverData.badge === 'VIDEO' ? 'video' : (coverData.badge === 'PDF/DOC' ? 'file-text' : 'folder');

                return `
                <div class="relative group cursor-pointer overflow-hidden rounded-xl shadow-sm border border-slate-200 bg-white flex flex-col h-full hover:shadow-md hover:border-acme-blue transition-all" onclick="openReportFolderModal(${originalIndex})">
                    <div class="h-32 w-full relative overflow-hidden bg-slate-100 flex items-center justify-center">
                        ${coverContentHtml}
                        <span class="absolute top-2 right-2 ${badgeBg} text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow flex items-center gap-1 backdrop-blur-sm z-10"><i data-lucide="${badgeIcon}" class="w-3 h-3"></i> ${coverData.badge}</span>
                        <div class="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                            <i data-lucide="folder-open" class="w-9 h-9 text-amber-400 drop-shadow-lg scale-90 group-hover:scale-110 transition-transform"></i>
                        </div>
                    </div>
                    <div class="p-3 bg-slate-50 flex-grow flex flex-col justify-center">
                        <p class="text-[11px] font-bold text-slate-800 text-center line-clamp-2 leading-tight group-hover:text-acme-blue transition-colors">${nameText}</p>
                        ${dateText}
                    </div>
                </div>
            `}).join('');

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // =====================================
        // CẬP NHẬT 2: Render 2 báo cáo mới nhất ở Cột 5 (Đã gộp và tối ưu)
        // =====================================
        function renderReportList() {
            const previewContainer = document.getElementById('reportPreviewContainer');
            const btnCount = document.getElementById('reportCountText');

            // Lọc bỏ các dữ liệu rác/lỗi
            const validReports = reportList.filter(rep => rep && typeof rep === 'object' && (rep.name || rep.vi || rep.en || rep.path || rep.mainImage));

            if (previewContainer) {
                previewContainer.innerHTML = validReports.slice(0, 2).map((rep, index) => {
                    const coverData = getReportFolderCoverData(rep);
                    const nameText = currentLang === 'en'
                        ? (rep.en || rep.name || 'No name')
                        : (rep.vi || rep.name || 'Báo cáo');

                    let thumbHtml = '';
                    if (coverData.type === 'image' || coverData.type === 'video-image') {
                        thumbHtml = `<img src="${coverData.url}" alt="${nameText}" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 flex items-center justify-between px-3 border border-rose-500/30\\'><div class=\\'flex items-center gap-2\\'><div class=\\'w-6 h-6 rounded bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0\\'><i data-lucide=\\'video\\' class=\\'w-3.5 h-3.5 text-rose-300\\'></i></div><span class=\\'text-[10px] font-bold text-rose-200 uppercase truncate\\'>Video / Tài liệu</span></div><i data-lucide=\\'folder\\' class=\\'w-4 h-4 text-amber-400 shrink-0\\'></i></div>'; if(typeof lucide !== 'undefined') lucide.createIcons();" class="w-full h-full object-cover opacity-70 group-hover:opacity-100 group-hover:scale-110 transition-all">`;
                    } else if (coverData.type === 'video-doc' || coverData.badge === 'VIDEO') {
                        thumbHtml = `<div class="w-full h-full bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 flex items-center justify-between px-3 border border-rose-500/30">
                            <div class="flex items-center gap-2">
                                <div class="w-6 h-6 rounded bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
                                    <i data-lucide="video" class="w-3.5 h-3.5 text-rose-300"></i>
                                </div>
                                <span class="text-[10px] font-bold text-rose-200 uppercase truncate">Video Đào tạo</span>
                            </div>
                        </div>`;
                    } else if (coverData.type === 'pdf-doc') {
                        thumbHtml = `<div class="w-full h-full bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 flex items-center justify-between px-3 border border-blue-500/30">
                            <div class="flex items-center gap-2">
                                <div class="w-6 h-6 rounded bg-blue-500/20 border border-blue-400/40 flex items-center justify-center shrink-0">
                                    <i data-lucide="file-text" class="w-3.5 h-3.5 text-blue-300"></i>
                                </div>
                                <span class="text-[10px] font-bold text-blue-200 uppercase truncate">PDF Tài liệu</span>
                            </div>
                        </div>`;
                    } else {
                        thumbHtml = `<div class="w-full h-full bg-gradient-to-r from-slate-900 via-amber-950/60 to-slate-900 flex items-center justify-between px-3 border border-amber-500/30">
                            <div class="flex items-center gap-2">
                                <div class="w-6 h-6 rounded bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                                    <i data-lucide="folder-open" class="w-3.5 h-3.5 text-amber-300"></i>
                                </div>
                                <span class="text-[10px] font-bold text-amber-200 uppercase truncate">Hồ sơ đào tạo</span>
                            </div>
                        </div>`;
                    }

                    return `
                    <div class="bg-slate-800 rounded-md h-12 overflow-hidden relative cursor-pointer group border border-slate-700/60" onclick="openReportsModal()">
                        ${thumbHtml}
                        <div class="absolute inset-0 flex items-center justify-center pointer-events-none"><i data-lucide="folder" class="w-5 h-5 text-amber-400 drop-shadow-md group-hover:scale-110 transition-transform"></i></div>
                    </div>
                `}).join('');
            }

            if (btnCount) {
                const btnText = currentLang === 'vi' ? `XEM THƯ VIỆN (${validReports.length} FOLDER) →` : `VIEW GALLERY (${validReports.length} FOLDERS) →`;
                btnCount.innerText = btnText;
            }
            renderReportsGalleryGrid(reportList);
        }

        // =====================================
        // THÊM MỚI 3: HÀM MỞ & ĐÓNG MODAL FOLDER
        // =====================================
        function openReportFolderModal(index) {
            const rep = reportList[index];
            if (!rep) return;

            // TRACKING: Ghi nhận mở thư mục báo cáo lên Grafana
            trackAcmeAction("VIEW_REPORT_FOLDER", rep.vi || rep.name || 'Folder Báo Cáo');

            // --- THAY ĐỔI Ở ĐÂY: Xử lý ngôn ngữ cho tiêu đề Modal ---
            const modalTitle = currentLang === 'en'
                ? (rep.en || rep.name || 'Training Session')
                : (rep.vi || rep.name || 'Tên Khóa Đào Tạo');

            document.getElementById('folderModalTitle').innerText = modalTitle;

            // Xử lý ngày tháng hiển thị theo ngôn ngữ
            let datePrefix = currentLang === 'en' ? 'Date: ' : 'Ngày: ';
            let dateUnknown = currentLang === 'en' ? 'Unknown' : 'Không xác định';

            let displayDate = dateUnknown;
            if (rep.date) {
                displayDate = rep.date.includes('-') ? rep.date.split('-').reverse().join('/') : rep.date;
            }
            document.getElementById('folderModalDate').innerText = datePrefix + displayDate;

            let gridHtml = '';

            const isDocLink = (url) => url && (url.toLowerCase().includes('.pdf') || url.includes('drive.google.com') || url.includes('sharepoint.com') || url.includes('docs.google.com'));

            // 1. Ô Ảnh / PDF Báo cáo tổng
            const mainImg = rep.mainImage || rep.path;
            if (mainImg) {
                const isMainPdf = isDocLink(mainImg);
                const thumbHtml = isMainPdf
                    ? `<div class="w-full h-full flex flex-col items-center justify-center bg-blue-900/10 text-acme-blue"><i data-lucide="file-text" class="w-12 h-12 mb-1"></i><span class="text-[10px] font-bold uppercase">PDF Document</span></div>`
                    : `<img src="${mainImg}" class="w-full h-full object-cover group-hover:scale-105 transition-transform" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400\\'><i data-lucide=\\'file-text\\' class=\\'w-12 h-12 mb-1\\'></i><span class=\\'text-[10px] font-bold uppercase\\'>PDF / Document</span></div>';">`;

                gridHtml += `
                    <div class="bg-white rounded-xl shadow border border-slate-200 overflow-hidden group cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1" onclick="openImageModal('${mainImg}', 'VIEW_REPORT', '${(modalTitle || '').replace(/'/g, "\\'")}')">
                        <div class="h-40 bg-slate-100 relative">
                            ${thumbHtml}
                            <div class="absolute inset-0 bg-blue-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm"><i data-lucide="${isMainPdf ? 'external-link' : 'zoom-in'}" class="w-8 h-8 text-white"></i></div>
                        </div>
                        <div class="p-3 text-center bg-gradient-to-b from-blue-50 to-white border-t border-blue-100">
                            <p class="text-[11px] font-black text-acme-blue uppercase flex items-center justify-center gap-1.5"><i data-lucide="${isMainPdf ? 'file-text' : 'image'}" class="w-4 h-4"></i> ${currentLang === 'en' ? 'Training Report' : 'Báo Cáo Đào Tạo'}</p>
                            <p class="text-[9px] text-slate-500 mt-1">${currentLang === 'en' ? (isMainPdf ? 'PDF / Document view' : 'Attendance & content') : (isMainPdf ? 'Xem file PDF/Tài liệu' : 'Ảnh điểm danh & nội dung')}</p>
                        </div>
                    </div>
                `;
            }

            // 2. Ô Ảnh / PDF kết quả Exam (Tùy chọn)
            if (rep.quizImage) {
                const isQuizPdf = isDocLink(rep.quizImage);
                const quizThumbHtml = isQuizPdf
                    ? `<div class="w-full h-full flex flex-col items-center justify-center bg-emerald-900/10 text-emerald-600"><i data-lucide="file-check-2" class="w-12 h-12 mb-1"></i><span class="text-[10px] font-bold uppercase">PDF Exam Result</span></div>`
                    : `<img src="${rep.quizImage}" class="w-full h-full object-cover group-hover:scale-105 transition-transform" onerror="this.onerror=null;this.parentElement.innerHTML='<div class=\\'w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400\\'><i data-lucide=\\'file-check-2\\' class=\\'w-12 h-12 mb-1\\'></i><span class=\\'text-[10px] font-bold uppercase\\'>PDF / Document</span></div>';">`;

                gridHtml += `
                    <div class="bg-white rounded-xl shadow border border-slate-200 overflow-hidden group cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1" onclick="openImageModal('${rep.quizImage}', 'VIEW_QUIZ_RESULT', '${(modalTitle || '').replace(/'/g, "\\'")}')">
                        <div class="h-40 bg-slate-100 relative">
                            ${quizThumbHtml}
                            <div class="absolute inset-0 bg-emerald-900/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm"><i data-lucide="${isQuizPdf ? 'external-link' : 'zoom-in'}" class="w-8 h-8 text-white"></i></div>
                        </div>
                        <div class="p-3 text-center bg-gradient-to-b from-emerald-50 to-white border-t border-emerald-100">
                            <p class="text-[11px] font-black text-emerald-600 uppercase flex items-center justify-center gap-1.5"><i data-lucide="${isQuizPdf ? 'file-check-2' : 'image'}" class="w-4 h-4"></i> ${currentLang === 'en' ? 'Exam Result' : 'Kết Quả Kiểm Tra'}</p>
                            <p class="text-[9px] text-slate-500 mt-1">${currentLang === 'en' ? (isQuizPdf ? 'PDF / Document view' : 'Test statistics') : (isQuizPdf ? 'Xem file PDF/Tài liệu' : 'Ảnh thống kê bài test')}</p>
                        </div>
                    </div>
                `;
            } else {
                gridHtml += `
                    <div class="bg-slate-50 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center h-full min-h-[12rem] opacity-50">
                        <i data-lucide="file-x" class="w-8 h-8 text-slate-400 mb-2"></i>
                        <p class="text-[10px] font-bold text-slate-500 uppercase">${currentLang === 'en' ? 'No Exam Data' : 'Không có dữ liệu Exam'}</p>
                    </div>
                `;
            }

            // 3. Ô Video (Tùy chọn)
            if (rep.videoLink) {
                // ... (Phần nội dung này bạn Giữ Nguyên như cũ, chỉ dịch chữ) ...
                let videoId = "";
                const ytMatch = rep.videoLink.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
                if (ytMatch && ytMatch[1]) videoId = ytMatch[1];

                const thumbUrl = videoId ? `img/reports/report-1.jpg` : 'img/training-room/training-room.jpg';
                const embedUrl = videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0` : rep.videoLink;

                gridHtml += `
                    <div class="bg-white rounded-xl shadow border border-slate-200 overflow-hidden group cursor-pointer hover:shadow-lg transition-all hover:-translate-y-1" onclick="closeReportFolderModal(); openDocumentModal('${embedUrl}', 'Video Báo cáo: ${modalTitle.replace(/'/g, "\\'")}', 'VIEW_REPORT_VIDEO')">
                        <div class="h-40 bg-slate-900 relative">
                            <img src="${thumbUrl}" class="w-full h-full object-cover group-hover:scale-105 transition-transform opacity-70">
                            <div class="absolute inset-0 flex items-center justify-center bg-rose-900/20 group-hover:bg-rose-900/40 transition-colors">
                                <i data-lucide="play-circle" class="w-12 h-12 text-white drop-shadow-[0_0_10px_rgba(225,29,72,0.8)] group-hover:scale-110 transition-transform"></i>
                            </div>
                        </div>
                        <div class="p-3 text-center bg-gradient-to-b from-rose-50 to-white border-t border-rose-100">
                            <p class="text-[11px] font-black text-rose-600 uppercase flex items-center justify-center gap-1.5"><i data-lucide="youtube" class="w-4 h-4"></i> ${currentLang === 'en' ? 'Training Video' : 'Video Training'}</p>
                            <p class="text-[9px] text-slate-500 mt-1">${currentLang === 'en' ? 'Review session' : 'Xem lại buổi học'}</p>
                        </div>
                    </div>
                `;
            } else {
                gridHtml += `
                    <div class="bg-slate-50 rounded-xl border border-dashed border-slate-300 flex flex-col items-center justify-center h-full min-h-[12rem] opacity-50">
                        <i data-lucide="video-off" class="w-8 h-8 text-slate-400 mb-2"></i>
                        <p class="text-[10px] font-bold text-slate-500 uppercase">${currentLang === 'en' ? 'No Video Recorded' : 'Không có Video ghi hình'}</p>
                    </div>
                `;
            }

            document.getElementById('folderContentGrid').innerHTML = gridHtml;
            document.getElementById('reportFolderModal').classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeReportFolderModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('reportFolderModal').classList.add('hidden');
            }
        }

        // =====================================
        // THÊM MỚI: Hàm lọc báo cáo khi gõ tìm kiếm (TÌM ĐƯỢC CẢ NGÀY)
        // =====================================
        function filterReportsGallery() {
            const rawVal = (document.getElementById('reportSearchInput')?.value || '').trim();
            const normVal = (typeof _normVN === 'function') ? _normVN(rawVal) : rawVal.toLowerCase();
            const queryTokens = normVal ? normVal.split(/\s+/).filter(Boolean) : [];

            // BỌC BẢO VỆ: Loại bỏ dữ liệu rác/null
            const validReports = reportList.filter(rep => rep && typeof rep === 'object' && (rep.name || rep.vi || rep.en || rep.path || rep.mainImage));

            const filtered = validReports.filter(rep => {
                if (queryTokens.length === 0) return true;
                // 1. Lấy tên
                const repName = (rep.name || rep.vi || rep.en || '');
                // 2. Lấy ngày và format lại (VD: từ 2024-05-15 thành 15/05/2024) để giống với giao diện hiển thị
                let dateStr = '';
                if (rep.date && typeof rep.date === 'string') {
                    dateStr = rep.date.includes('-') ? rep.date.split('-').reverse().join('/') : rep.date;
                }
                // 3. Nối chung Tên và Ngày thành 1 chuỗi dài để so sánh
                const searchString = (typeof _normVN === 'function') ? _normVN(`${repName} ${dateStr}`) : `${repName} ${dateStr}`.toLowerCase();
                return queryTokens.every(t => searchString.includes(t));
            });
            renderReportsGalleryGrid(filtered);
        }

        function renderEmployeeList() {
            const container = document.getElementById('employeeListContainer');
            if (!container) return;
            const rawFilter = (document.getElementById('empSearchInput')?.value || '').trim();
            const normFilter = (typeof _normVN === 'function') ? _normVN(rawFilter) : rawFilter.toLowerCase();
            const queryTokens = normFilter ? normFilter.split(/\s+/).filter(Boolean) : [];

            // BỌC BẢO VỆ: Loại bỏ nhân sự lỗi/rác
            const validEmp = employeeList.filter(e => e && typeof e === 'object');

            const filtered = validEmp.filter(e => {
                if (queryTokens.length === 0) return true;
                const empTarget = (typeof _normVN === 'function') ? _normVN(`${e.name || ''} ${e.empId || ''}`) : `${e.name || ''} ${e.empId || ''}`.toLowerCase();
                // Word-level match: tách tên thành từng âm tiết rồi so khớp đúng từ
                // Tránh trường hợp "ha" khớp bên trong "phan", "thanh", "nhat"...
                const empWords = empTarget.split(/\s+/);
                return queryTokens.every(t => empWords.some(w => w === t || w.startsWith(t)));
            });

            const getDisplayData = (val) => {
                if (typeof val === 'object' && val !== null) {
                    let avg = (val.theory + val.practice) / 2;
                    let st = avg >= 8 ? 'MASTER' : (avg >= 5 ? 'ASSIST' : 'FAIL');
                    return { status: st, text: avg.toFixed(1) };
                }
                return { status: val, text: val === 'PASS' ? 'PASS' : (val === 'FAIL' ? 'FAIL' : '-') };
            };

            const getStatusColor = (status) => status === 'PASS' || status === 'MASTER' ? 'text-emerald-600' : (status === 'ASSIST' ? 'text-amber-500' : (status === 'FAIL' ? 'text-red-500' : 'text-slate-400'));
            const getStatusIcon = (status) => status === 'PASS' || status === 'MASTER' ? '✓' : (status === 'ASSIST' ? '★' : (status === 'FAIL' ? '✗' : '-'));

            // Chỉ lấy các kỹ năng THỰC SỰ CÓ DỮ LIỆU (bỏ qua các môn N/A/chưa đánh giá) để hiển thị tóm tắt trên thẻ,
            // tránh tình trạng luôn cố định Lam/Gel/Bon dù nhân viên không học các môn đó.
            const hasSkillData = (val) => {
                if (!val || val === 'N/A') return false;
                if (typeof val === 'object') return (val.theory !== undefined && val.theory !== '') || (val.practice !== undefined && val.practice !== '');
                return val === 'PASS' || val === 'FAIL';
            };
            const defaultSkillDefs = [
                { key: 'lamination', label: 'Lam' }, { key: 'gelcoat', label: 'Gel' }, { key: 'bonding', label: 'Bon' },
                { key: 'assembly', label: 'Ass' }, { key: 'fitout', label: 'Fit' }, { key: 'timber', label: 'Tim' },
                { key: 'plumbing', label: 'Plu' }, { key: 'fabric', label: 'Fab' }, { key: 'maintenance', label: 'Mai' }
            ];
            const getEmpSkillSummary = (emp) => {
                let list = [];
                defaultSkillDefs.forEach(sk => {
                    if (hasSkillData(emp[sk.key])) list.push({ label: sk.label, data: getDisplayData(emp[sk.key]) });
                });
                if (Array.isArray(emp.customSkills)) {
                    emp.customSkills.forEach(cs => {
                        if (cs && hasSkillData(cs.val)) {
                            const shortLabel = (cs.label || '').trim().substring(0, 3) || '???';
                            list.push({ label: shortLabel, data: getDisplayData(cs.val) });
                        }
                    });
                }
                return list;
            };

            container.innerHTML = filtered.map(emp => {
                const skillSummary = getEmpSkillSummary(emp).slice(0, 3);
                const noDataText = currentLang === 'vi' ? 'Chưa có dữ liệu năng lực' : 'No competency data yet';
                const skillsHtml = skillSummary.length === 0
                    ? `<div class="col-span-3 text-slate-400 italic">${noDataText}</div>`
                    : skillSummary.map(s => `<div title="${s.label}"><span class="text-slate-500">${s.label}:</span> <span class="${getStatusColor(s.data.status)} font-bold">${getStatusIcon(s.data.status)} ${s.data.text}</span></div>`).join('');

                return `
                <div onclick="openEmployeeDetailModal('${emp.empId}')" class="emp-item bg-white p-2 border border-slate-100 hover:border-acme-blue hover:shadow-md cursor-pointer rounded-lg mb-1.5 transition-all" data-name="${emp.name.toLowerCase()} ${emp.empId.toLowerCase()}">
                    <div class="flex items-center gap-2 mb-1.5">
                        <div class="w-6 h-6 rounded-full overflow-hidden border border-slate-200 flex-shrink-0">
                            <img src="${emp.avatar || `${__avt(encodeURIComponent(emp.name))}`}" class="w-full h-full object-cover">
                        </div>
                        <div>
                            <p class="text-[11px] font-bold text-slate-800 leading-tight">${emp.name}</p>
                            <p class="text-[9px] text-slate-400 leading-tight">${emp.empId} • ${getEmployeeDeptDisplay(emp, true)}</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-3 gap-x-2 gap-y-0.5 text-[9px]">
                        ${skillsHtml}
                    </div>
                </div>
                `;
            }).join('');
        }

        // HÀM TÍNH THÂM NIÊN TỰ ĐỘNG TỪ NGÀY VÀO LÀM
        function calculateTenureText(dateStr, lang = currentLang) {
            if (!dateStr || typeof dateStr !== 'string' || dateStr.trim() === '' || dateStr === 'Chưa cập nhật' || dateStr === 'N/A') {
                return lang === 'en' ? 'N/A' : 'Chưa cập nhật';
            }
            let startYear, startMonth = 0, startDay = 1;
            const parts = dateStr.trim().split(/[\/-]/);
            if (parts.length === 3) {
                if (parts[0].length === 4) {
                    startYear = parseInt(parts[0], 10);
                    startMonth = parseInt(parts[1], 10) - 1;
                    startDay = parseInt(parts[2], 10);
                } else {
                    startDay = parseInt(parts[0], 10);
                    startMonth = parseInt(parts[1], 10) - 1;
                    startYear = parseInt(parts[2], 10);
                }
            } else if (parts.length === 1 && parts[0].length === 4 && !isNaN(parts[0])) {
                startYear = parseInt(parts[0], 10);
            } else {
                return lang === 'en' ? 'N/A' : 'Chưa xác định';
            }
            if (isNaN(startYear) || startYear < 1970 || startYear > new Date().getFullYear() + 1) {
                return lang === 'en' ? 'N/A' : 'Chưa xác định';
            }
            const startDate = new Date(startYear, startMonth, startDay);
            const today = new Date();
            let totalMonths = (today.getFullYear() - startDate.getFullYear()) * 12 + (today.getMonth() - startDate.getMonth());
            if (today.getDate() < startDate.getDate()) totalMonths--;
            if (totalMonths < 0) totalMonths = 0;
            const years = Math.floor(totalMonths / 12);
            const months = totalMonths % 12;
            if (lang === 'en') {
                if (years === 0 && months === 0) return 'Just joined (< 1 mo)';
                if (years === 0) return `${months} mo${months > 1 ? 's' : ''}`;
                if (months === 0) return `${years} yr${years > 1 ? 's' : ''}`;
                return `${years} yr${years > 1 ? 's' : ''} ${months} mo${months > 1 ? 's' : ''}`;
            } else {
                if (years === 0 && months === 0) return 'Mới vào làm (< 1 tháng)';
                if (years === 0) return `${months} tháng`;
                if (months === 0) return `${years} năm`;
                return `${years} năm ${months} tháng`;
            }
        }

