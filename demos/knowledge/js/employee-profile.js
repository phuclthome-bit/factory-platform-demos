/**
 * js/employee-profile.js
 * Employee Detail modal: skill badges, history log, QR code, AI-analyze button wiring.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ==================== HÀM MỞ CHI TIẾT NHÂN VIÊN VÀ AI ====================
        function openEmployeeDetailModal(empId, skipTracking) {
            if (typeof ensureAcmeRankStyles === 'function') ensureAcmeRankStyles();
            if (typeof closeSkillCertificateModal === 'function') closeSkillCertificateModal();
            if (typeof closeAvatarLightbox === 'function') closeAvatarLightbox();
            const emp = employeeList.find(e => e.empId === empId);
            if (emp && !skipTracking) trackAcmeAction("VIEW_PROFILE", `Xem ID: ${empId}`); // <--- THÊM DÒNG NÀY

            document.getElementById('det-emp-name').innerText = emp.name;
            document.getElementById('det-emp-id').innerText = emp.empId;
            const resignedBadge = document.getElementById('det-emp-resigned-badge');
            if (resignedBadge) {
                resignedBadge.classList.toggle('hidden', !emp.resigned);
                resignedBadge.classList.toggle('inline-flex', !!emp.resigned);
            }
            if (document.getElementById('det-emp-paygrade')) {
                const empPayGrade = (typeof employeePayGrades !== 'undefined' && employeePayGrades) ? employeePayGrades[emp.empId] : null;
                document.getElementById('det-emp-paygrade').innerText = empPayGrade || (currentLang === 'en' ? 'Not updated' : 'Chưa cập nhật');
            }
            if (document.getElementById('det-emp-gender')) {
                let genderText = emp.gender || 'Nam';
                if (currentLang === 'en') {
                    if (genderText === 'Nam') genderText = 'Male';
                    else if (genderText === 'Nữ') genderText = 'Female';
                    else if (genderText === 'Khác') genderText = 'Other';
                }
                document.getElementById('det-emp-gender').innerText = genderText;
            }
            if (document.getElementById('det-emp-dob')) {
                let displayDob = emp.dob || (currentLang === 'en' ? 'Not updated' : 'Chưa cập nhật');
                if (displayDob === 'Chưa cập nhật' && currentLang === 'en') displayDob = 'Not updated';
                if (emp.dob && emp.dob.includes('-')) {
                    const parts = emp.dob.split('-');
                    if (parts.length === 3) displayDob = `${parts[2]}/${parts[1]}/${parts[0]}`;
                }
                document.getElementById('det-emp-dob').innerText = displayDob;
            }

            let displayYear = emp.year || (currentLang === 'en' ? 'Not updated' : 'Chưa cập nhật');
            if (displayYear === 'Chưa cập nhật' && currentLang === 'en') displayYear = 'Not updated';
            if (emp.year && emp.year.includes('-')) {
                const parts = emp.year.split('-');
                if (parts.length === 3) displayYear = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }
            document.getElementById('det-emp-year').innerText = displayYear;
            if (document.getElementById('det-emp-tenure')) {
                document.getElementById('det-emp-tenure').innerText = calculateTenureText(emp.year, currentLang);
            }

            document.getElementById('det-emp-dept').innerText = getEmployeeDeptDisplay(emp, false);

            let displayLine = emp.line || (currentLang === 'en' ? 'Not updated' : 'Chưa cập nhật');
            if (displayLine === 'Chưa cập nhật' && currentLang === 'en') displayLine = 'Not updated';
            document.getElementById('det-emp-line').innerText = displayLine;

            // THÊM ĐOẠN XỬ LÝ SONG NGỮ CHO CHỨC VỤ Ở ĐÂY:
            let posText = emp.position || 'Công Nhân';
            if (currentLang === 'en') {
                if (posText === 'Công Nhân') posText = 'Worker';
                if (posText === 'Nhóm Trưởng') posText = 'Team Leader';
                if (posText === 'Quản Đốc') posText = 'Foreman';
            }
            document.getElementById('det-emp-position').innerText = posText;
            document.getElementById('det-emp-avatar').src = emp.avatar || `${__avt(encodeURIComponent(emp.name))}`;

            // --- XỬ LÝ LINK MÃ QR CODE ---
            // LUÔN dùng cố định http://...:8088 — KHÔNG lấy theo window.location.href (giao thức
            // trang admin đang xem lúc tạo mã) nữa. Lý do: mã QR dành cho NGƯỜI KHÁC quét (đa số
            // điện thoại cá nhân công nhân, CHƯA cài chứng chỉ tự ký của công ty) — nếu admin đang
            // xem qua https (giờ khả dĩ, thậm chí bị tự động chuyển sang https ở cổng mặc định từ
            // 2026-09-25), mã QR sẽ vô tình nhúng link https khiến MỌI người quét gặp cảnh báo
            // "kết nối không an toàn". Cổng :8088 (http thuần) không có vấn đề chứng chỉ, luôn vào
            // được ngay — đúng thiết kế gốc, lỗi thực tế phát hiện 2026-09-25.
            let baseUrl = "http://hub.example.com:8088/Acme_Knowledge/"; // dấu "/" cuối: tránh nginx 301 làm mất ?viewEmp

            // THÊM MỚI: Gắn ID nhân viên VÀ Ngôn ngữ hiện tại vào đường link
            const profileUrl = `${baseUrl}?q=Acme+Catamarans&viewEmp=${emp.empId}&lang=${currentLang}`;

            // LƯU LINK HIỆN TẠI ĐỂ NÚT "COPY LINK" DƯỚI MÃ QR SỬ DỤNG
            window._currentProfileUrl = profileUrl;

            // Tạo mã QR từ đường link vừa ghép
            document.getElementById('det-emp-qr').src = `img/zalo-qr.jpg?d=${encodeURIComponent(profileUrl)}&margin=1`;

            document.getElementById('btnAnalyzeIndividual').setAttribute('onclick', `openAiAnalysisModal('${emp.empId}')`);

            const compGrid = document.getElementById('det-emp-comp-grid');
            let skills = [
                { label: 'Lamination', val: emp.lamination, date: emp.lamDate }, { label: 'Gelcoat', val: emp.gelcoat, date: emp.gelDate },
                { label: 'Bonding', val: emp.bonding, date: emp.bonDate }, { label: 'Assembly', val: emp.assembly, date: emp.assDate },
                { label: 'FitOut', val: emp.fitout, date: emp.fitDate }, { label: 'Timber', val: emp.timber, date: emp.timDate },
                { label: 'Plumbing', val: emp.plumbing, date: emp.pluDate }, { label: 'Fabric', val: emp.fabric, date: emp.fabDate },
                { label: 'Maintenance', val: emp.maintenance, date: emp.maiDate }
            ];

            if (emp.customSkills && emp.customSkills.length > 0) {
                skills = skills.concat(emp.customSkills);
            }

            // Ánh xạ nhãn -> khoá định danh cho 9 kỹ năng mặc định, dùng để tra điểm cao nhất toàn nhà
            // máy của từng kỹ năng (gắn huy hiệu Top 1). Kỹ năng tùy biến dùng getCustomSkillCanonicalKey.
            const baseSkillPropMap = {
                'Lamination': 'lamination', 'Gelcoat': 'gelcoat', 'Bonding': 'bonding', 'Assembly': 'assembly',
                'FitOut': 'fitout', 'Timber': 'timber', 'Plumbing': 'plumbing', 'Fabric': 'fabric', 'Maintenance': 'maintenance'
            };

            // Định nghĩa từ khóa dịch thuật
            const isVi = currentLang === 'vi';
            const textPass = isVi ? 'ĐẠT' : 'PASS';
            const textFail = isVi ? 'TRƯỢT' : 'FAIL';
            const textNa = 'N/A';

            // Lọc bỏ các kỹ năng không có dữ liệu
            const validSkills = skills.filter(skill => {
                const val = skill.val;
                if (!val || val === 'N/A') return false;
                if (typeof val === 'object') return (val.theory !== undefined && val.theory !== '') || (val.practice !== undefined && val.practice !== '');
                return val === 'PASS' || val === 'FAIL';
            });

            // Kỹ năng "ĐANG CHỜ" (chỉ mới có LT hoặc chỉ mới có TH, chưa đủ cả 2 để tính điểm/chứng chỉ —
            // VD tham gia lý thuyết 1 ngày, vắng thực hành ngày khác vì lý do riêng). Thẻ riêng biệt,
            // KHÔNG tính vào Thợ Chính/Thợ Phụ/Chưa Đạt cho đến khi đủ cả 2 phần.
            const pendingSkills = (typeof getEmployeePendingSkills === 'function') ? getEmployeePendingSkills(emp.empId) : [];
            const pendingCardsHtml = pendingSkills.map(({ data }) => {
                const label = isVi ? (data.labelVi || data.label) : (data.labelEn || data.label);
                const hasTheory = !!data.theory;
                const doneHalf = hasTheory ? data.theory : data.practice;
                const doneLabel = hasTheory ? (isVi ? 'LT' : 'Th') : (isVi ? 'TH' : 'Pr');
                const pendingLabel = hasTheory ? (isVi ? 'TH' : 'Pr') : (isVi ? 'LT' : 'Th');
                const pendingReasonVi = hasTheory ? data.practiceReasonVi : data.theoryReasonVi;
                const pendingReasonEn = hasTheory ? data.practiceReasonEn : data.theoryReasonEn;
                const reasonText = isVi ? (pendingReasonVi || pendingReasonEn) : (pendingReasonEn || pendingReasonVi);
                // Chỉ hiện "Vắng" khi CÓ lý do ghi nhận (nghỉ có lý do thật) — nếu không có lý do,
                // ô điểm trống nghĩa là CHƯA THI (lịch thi để ngày khác), không phải vắng mặt.
                const pendingStatusLabel = reasonText
                    ? (isVi ? 'Vắng' : 'Absent')
                    : (isVi ? 'Chưa thi' : 'Not yet examined');
                const pendingStatusColor = reasonText ? 'text-rose-600' : 'text-slate-500';
                return `
                    <div class="border border-dashed border-amber-300 bg-amber-50/60 rounded-xl p-2 flex flex-col items-center justify-center text-center relative">
                        <span class="text-[9px] font-semibold text-amber-700 block uppercase tracking-wider leading-none mb-1 truncate w-full" title="${label}">${label}</span>
                        <span class="text-xs font-black leading-none text-amber-700">${isVi ? 'ĐANG CHỜ' : 'PENDING'}</span>
                        <span class="block text-[8px] mt-1 font-bold text-slate-600">${doneLabel}: ${doneHalf.val} <span class="font-normal opacity-75">(${doneHalf.date})</span></span>
                        <span class="block text-[8px] mt-0.5 font-bold ${pendingStatusColor}">${pendingLabel}: ${pendingStatusLabel}${reasonText ? ` — ${reasonText}` : ''}</span>
                    </div>
                `;
            }).join('');

            if (validSkills.length === 0 && pendingSkills.length === 0) {
                compGrid.innerHTML = `<div class="col-span-3 text-center text-[10px] text-slate-400 italic py-4 bg-slate-50 rounded border border-slate-100">${isVi ? 'Chưa có kỹ năng nào được đánh giá' : 'No skills assessed yet'}</div>`;
            } else {
                // Lưu toàn bộ dữ liệu từng thẻ để thẻ chứng chỉ phóng to (premium reveal) dùng lại
                // khi người dùng nhấn vào, tránh phải tính toán lại và tránh lỗi escape ký tự đặc biệt
                // trong tên kỹ năng nếu truyền thẳng qua thuộc tính onclick.
                window._empCompCertData = [];
                compGrid.innerHTML = validSkills.map((skill, cardIdx) => {
                    // Kỹ năng liên kết với quy trình WI sẽ hiển thị tên đúng theo ngôn ngữ đang chọn (VI/EN).
                    // Dữ liệu cũ chưa có labelVi/labelEn cũng được tự động dò khớp với quy trình WI để hiển thị song ngữ.
                    const skillDisplayLabel = getSkillDisplayLabel(skill);
                    let badgeColor = 'bg-slate-100 text-slate-500 border-slate-200';
                    let dateHtml = '';

                let isMaster = false; let isAssistant = false; let isFail = false;
                let displayStatus = textNa; let scoreText = '';
                let scoreAvg = null;

                let thLabel = isVi ? 'LT' : 'Th';
                let prLabel = isVi ? 'TH' : 'Pr';

                if (typeof skill.val === 'object' && skill.val !== null) {
                    let avg = (skill.val.theory + skill.val.practice) / 2;
                    scoreAvg = avg;
                    isMaster = avg >= 8;
                    isAssistant = avg >= 5 && avg < 8;
                    isFail = avg >= 0 && avg < 5;

                    if (isMaster) displayStatus = isVi ? 'THỢ CHÍNH' : 'MASTER';
                    else if (isAssistant) displayStatus = isVi ? 'THỢ PHỤ' : 'ASSISTANT';
                    else if (isFail) displayStatus = isVi ? 'CHƯA ĐẠT' : 'FAIL';

                    // Kỹ năng chỉ có 1 phần (parts = 'theory' | 'practice'): chỉ hiện phần đó
                    const _scoreLine = skill.parts === 'theory' ? `${thLabel}: ${skill.val.theory}`
                        : (skill.parts === 'practice' ? `${prLabel}: ${skill.val.practice}` : `${thLabel}: ${skill.val.theory} | ${prLabel}: ${skill.val.practice}`);
                    scoreText = `<span class="block text-[8px] mt-0.5 font-bold opacity-75">${_scoreLine}</span>`;
                } else {
                    isMaster = skill.val === 'PASS'; isFail = skill.val === 'FAIL';
                    displayStatus = isMaster ? (isVi ? 'THỢ CHÍNH' : 'MASTER') : (isFail ? (isVi ? 'CHƯA ĐẠT' : 'FAIL') : textNa);
                }

                // Huy hiệu "Top 1": nhân viên này đang giữ điểm trung bình cao nhất toàn nhà máy cho
                // đúng kỹ năng này (chỉ áp dụng cho kỹ năng có điểm số LT/TH cụ thể, không áp dụng cho
                // dữ liệu cũ dạng PASS/FAIL không có điểm để so sánh).
                let isTopScorer = false;
                if (scoreAvg !== null) {
                    const propKey = baseSkillPropMap[skill.label];
                    const skillMatchKey = propKey || getCustomSkillCanonicalKey(skill);
                    const maxAvg = getSkillGlobalTopScore(skillMatchKey, !propKey);
                    if (maxAvg > 0 && Math.abs(scoreAvg - maxAvg) < 0.001) isTopScorer = true;
                }

                if (isMaster) badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                else if (isAssistant) badgeColor = 'bg-amber-50 text-amber-700 border-amber-200';
                else if (isFail) badgeColor = 'bg-rose-50 text-rose-700 border-rose-200';

                // Ngày hết hạn chứng chỉ cho cả Thợ chính và Thợ phụ
                let isExpired = false;
                if (isMaster || isAssistant) {
                    const expiryInfo = getSkillExpiryInfo(skill.date);
                    if (expiryInfo) {
                        dateHtml = `<span class="text-[8px] font-medium block mt-1 ${expiryInfo.color}">${isVi ? expiryInfo.textVi : expiryInfo.textEn}</span>`;
                        if (expiryInfo.state === 'expired') {
                            badgeColor = 'bg-rose-50 text-rose-700 border-rose-300';
                            isExpired = true;
                        }
                        else if (expiryInfo.state === 'warning') badgeColor = 'bg-amber-100 text-amber-800 border-amber-400';
                    } else {
                        dateHtml = `<span class="text-[8px] font-medium block mt-1 text-slate-400 italic">${isVi ? '(Chưa có ngày)' : '(No date)'}</span>`;
                    }
                }

                // Lấy thông tin điểm lỗi (Demerit Points) của kỹ năng này
                let demeritPoints = 0;
                let demeritHistory = [];
                const skillKey = skill.label.toLowerCase().replace(/ /g, '');

                // Luôn lấy điểm lỗi (không reset về 0 khi hết hạn)
                demeritPoints = skill.demeritPoints !== undefined ? skill.demeritPoints : (emp[`${skillKey}DemeritPoints`] || 0);
                demeritHistory = skill.demeritHistory !== undefined ? skill.demeritHistory : (emp[`${skillKey}DemeritHistory`] || []);

                let demeritHtml = '';
                let isSuspended = false;

                if (isMaster || isAssistant) {
                    isSuspended = demeritPoints >= 6;

                    let demeritColor = 'bg-emerald-500';
                    let demeritTextVi = 'Huấn luyện';
                    let demeritTextEn = 'Coaching';
                    let demeritW = (demeritPoints / 6) * 100;
                    if (demeritW > 100) demeritW = 100;

                    if (demeritPoints >= 6) { demeritColor = 'bg-red-600'; demeritTextVi = 'Đình chỉ'; demeritTextEn = 'Suspended'; }
                    else if (demeritPoints >= 3) { demeritColor = 'bg-orange-500'; demeritTextVi = 'Học lại'; demeritTextEn = 'Retrain'; }
                    else if (demeritPoints > 0) { demeritColor = 'bg-green-500'; }

                    // Lịch sử lỗi để hiển thị trong tooltip
                    let tooltipContent = isVi ? 'Không có lỗi' : 'No defects';
                    if (demeritHistory.length > 0) {
                        tooltipContent = demeritHistory.map(h => `- ${h.date}: ${h.type} (+${h.points}Đ)`).join('&#10;');
                    }

                    demeritHtml = `
                        <div class="mt-2 w-full group relative cursor-help" title="${isVi ? 'Lỗi' : 'Demerits'}: ${demeritPoints}Đ&#10;${tooltipContent}">
                            <div class="flex justify-between items-center text-[7px] font-bold text-slate-500 mb-0.5">
                                <span data-vi="${demeritPoints} Lỗi" data-en="${demeritPoints} Demerits">${demeritPoints} ${isVi ? 'Lỗi' : 'Demerits'}</span>
                                <span class="${demeritPoints >= 6 ? 'text-red-600 font-black' : (demeritPoints >= 3 ? 'text-orange-500' : 'text-green-600')} uppercase" data-vi="${demeritTextVi}" data-en="${demeritTextEn}">${isVi ? demeritTextVi : demeritTextEn}</span>
                            </div>
                            <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                <div class="h-full ${demeritColor} rounded-full transition-all duration-500" style="width: ${demeritW}%"></div>
                            </div>
                        </div>
                    `;
                }

                // Nếu bị đình chỉ, thẻ chuyển sang màu đỏ mờ và đóng mộc
                let suspendedOverlay = '';
                if (isSuspended) {
                    badgeColor = 'bg-red-50 text-red-900 border-red-300 opacity-80 grayscale-[30%]';
                    suspendedOverlay = `
                        <div class="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                            <span class="border-2 border-red-600 text-red-600 font-black text-xs px-1 py-0.5 transform -rotate-12 rounded opacity-90 shadow-sm bg-white/80">SUSPENDED</span>
                        </div>
                    `;
                }

                // Ribbon góc thẻ "XUẤT SẮC" (thay cho chấm tròn cũ) + quầng sáng nhấp nháy quanh thẻ,
                // dùng chung animation với Bảng Xếp Hạng (sw-top1-card/sw-top1-ribbon/sw-top1-crown).
                // Chữ "TOP 1" cũ ngụ ý hạng DUY NHẤT — sai ý nghĩa khi nhiều người cùng đạt điểm cao
                // nhất (hoà điểm), nên đổi sang chữ trung tính không ngụ ý thứ hạng (2026-09-24).
                const topScorerBadge = (isTopScorer && !isSuspended) ? `
                    <div class="absolute top-0 right-0 w-16 h-16 z-20 overflow-hidden" title="${isVi ? 'Điểm cao nhất toàn nhà máy cho kỹ năng này' : 'Highest company-wide score for this skill'}">
                        <div class="sw-top1-ribbon absolute top-[10px] right-[-24px] w-[92px] rotate-45 text-white text-[7px] font-black tracking-wider text-center py-[3px] shadow-md flex items-center justify-center gap-0.5">
                            <i data-lucide="crown" class="sw-top1-crown w-2.5 h-2.5 text-white"></i>${isVi ? 'XUẤT SẮC' : 'TOP SCORE'}
                        </div>
                    </div>
                ` : '';

                // Lưu dữ liệu đầy đủ của thẻ này để dùng cho hiệu ứng "chứng chỉ phóng to" khi nhấn vào
                window._empCompCertData[cardIdx] = {
                    skillDisplayLabel, displayStatus, scoreText, dateHtml, demeritHtml,
                    isTopScorer, isSuspended, isMaster, isAssistant, isFail
                };

                return `
                    <div class="border rounded-xl p-2 flex flex-col items-center justify-center text-center transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 hover:border-acme-blue/50 relative overflow-hidden cursor-pointer group ${badgeColor} ${isTopScorer ? 'sw-top1-card' : ''}" onclick="showSkillCertificateModal(${cardIdx})" title="${skillDisplayLabel} — ${isVi ? 'Nhấn để xem rõ' : 'Click to view'}">
                        ${suspendedOverlay}
                        ${topScorerBadge}
                        <div class="absolute bottom-1 right-1 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-white/90 rounded-full p-1 shadow-sm pointer-events-none">
                            <i data-lucide="maximize-2" class="w-2.5 h-2.5 text-slate-500"></i>
                        </div>
                        <span class="text-[9px] font-semibold text-slate-400 block uppercase tracking-wider leading-none mb-1 truncate w-full ${isSuspended ? 'opacity-50' : ''}">${skillDisplayLabel}</span>
                        <span class="text-xs font-black leading-none ${isSuspended ? 'text-red-700' : ''}">${displayStatus}</span>
                        <div class="${isSuspended ? 'opacity-50' : ''}">${scoreText}</div>
                        <div class="${isSuspended ? 'opacity-50' : ''}">${dateHtml}</div>
                        ${demeritHtml}
                    </div>
                `;
            }).join('') + pendingCardsHtml;
            }

            const historyContainer = document.getElementById('det-emp-history');
            // Mảng emp.history KHÔNG tự đúng thứ tự theo ngày — thứ tự lưu trong DB phản ánh THỜI ĐIỂM
            // LƯU (save), không phải ngày diễn ra sự kiện (VD: sửa/thêm hồi tố 1 buổi vắng ngày cũ vẫn
            // được lưu SAU, nên id/thứ tự mảng mới hơn dù ngày cũ hơn) — bắt buộc sắp xếp lại theo ngày
            // GIẢM DẦN (mới nhất trước) ngay tại nơi hiển thị, không dựa vào thứ tự có sẵn. Phát hiện
            // qua báo lỗi thực tế (Nguyễn Văn A, vắng LT 22/9 + TH 24/9), 2026-09-25.
            const _parseDdMmYyyy = (s) => {
                const m = (typeof s === 'string') ? s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/) : null;
                if (!m) return -Infinity; // "N/A"/thiếu ngày -> luôn xếp cuối (cũ nhất)
                return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
            };
            const logList = emp.history && emp.history.length > 0
                ? [...emp.history].sort((a, b) => _parseDdMmYyyy(b.date) - _parseDdMmYyyy(a.date))
                : [{ date: "N/A", courseVi: "Chưa tham gia đợt tập huấn nào", courseEn: "No training history recorded", result: "N/A" }];

            historyContainer.innerHTML = logList.map(item => {
                let resultBadge = 'bg-slate-100 text-slate-500';
                let resultText = item.result;

                // --- ĐỒNG BỘ LOGIC 3 CẤP ĐỘ ---
                let actualStatus = item.result;
                
                if (item.result === 'PASS') actualStatus = 'MASTER';
                if (item.result === 'ASSISTANT') actualStatus = 'ASSISTANT';


                // Hiển thị màu sắc và Text theo cấp độ
                if (actualStatus === 'MASTER') {
                    resultBadge = 'bg-emerald-100 text-emerald-800';
                    resultText = isVi ? 'THỢ CHÍNH' : 'MASTER';
                } else if (actualStatus === 'ASSISTANT') {
                    resultBadge = 'bg-amber-100 text-amber-800';
                    resultText = isVi ? 'THỢ PHỤ' : 'ASSISTANT';
                } else if (actualStatus === 'FAIL') {
                    resultBadge = 'bg-rose-100 text-rose-800';
                    resultText = isVi ? 'CHƯA ĐẠT' : 'FAIL';
                } else if (actualStatus === 'ABSENT') {
                    resultBadge = 'bg-slate-200 text-slate-600';
                    resultText = isVi ? 'VẮNG MẶT' : 'ABSENT';
                } else if (actualStatus === 'N/A') {
                    resultText = textNa;
                }

                const dotColor = actualStatus === 'ABSENT' ? 'bg-slate-400' : 'bg-acme-blue';
                // item.reason (không hậu tố) là field cũ trước khi tách 2 ngôn ngữ — giữ fallback để
                // các entry đã lưu trước đó không bị mất trắng dòng lý do.
                const reasonText = isVi ? (item.reasonVi || item.reasonEn || item.reason) : (item.reasonEn || item.reasonVi || item.reason);
                // Với entry VẮNG MẶT, luôn hiện dòng "Lý do" — kể cả khi dữ liệu cũ (lưu trước khi
                // có ô nhập lý do) không có gì để hiển thị. Trước đây cả dòng bị ẩn hoàn toàn khi
                // rỗng, khiến hồ sơ trông như bị lỗi/thiếu dữ liệu thay vì "chưa từng được ghi nhận".
                const reasonHtml = actualStatus === 'ABSENT'
                    ? `<span class="text-[10px] ${reasonText ? 'text-amber-700 bg-amber-50 border-amber-200' : 'text-slate-400 bg-slate-50 border-slate-200 italic'} border rounded px-1.5 py-0.5 font-medium block mt-1">${isVi ? 'Lý do' : 'Reason'}: ${reasonText || (isVi ? 'Chưa ghi nhận' : 'Not recorded')}</span>`
                    : '';

                return `
                    <div class="flex items-start gap-3 relative pb-4 last:pb-0 border-l-2 border-slate-100 pl-4 ml-2">
                        <span class="absolute -left-[1.4rem] top-1.5 w-3 h-3 rounded-full ${dotColor} ring-4 ring-white"></span>
                        <div class="flex-grow">
                            <div class="flex justify-between items-start gap-2">
                                <h4 class="text-xs font-bold text-slate-800 leading-snug">${getHistoryCourseDisplay(item)}</h4>
                                <span class="text-[9px] font-black px-1.5 py-0.5 rounded shrink-0 ${resultBadge}">${resultText}</span>
                            </div>
                            <span class="text-[10px] text-slate-400 font-medium block mt-0.5">${item.date}</span>
                            ${reasonHtml}
                        </div>
                    </div>
                `;
            }).join('');

            const edm = document.getElementById('employeeDetailModal');
            if (edm) {
                edm.style.zIndex = '99999';
                edm.classList.remove('hidden');
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeEmployeeDetailModal() {
            document.getElementById('employeeDetailModal').classList.add('hidden');
            if (typeof closeSkillCertificateModal === 'function') closeSkillCertificateModal();
            if (typeof closeAvatarLightbox === 'function') closeAvatarLightbox();
        }

        // ==================== THẺ CHỨNG CHỈ PHÓNG TO (PREMIUM REVEAL) ====================
        // Khi nhấn vào 1 thẻ kỹ năng trong "Năng lực đánh giá", hiện 1 lớp phủ với thẻ chứng chỉ
        // phóng to, tên đầy đủ (không bị cắt "..." như thẻ nhỏ), hiệu ứng vào bay/scale + ánh sáng
        // lướt qua để trông sang trọng ("premium") thay vì chỉ dựa vào tooltip hover thô.
        function ensureSkillCertStyles() {
            if (document.getElementById('acmeCertStyles')) return;
            const style = document.createElement('style');
            style.id = 'acmeCertStyles';
            style.textContent = `
                @keyframes sw-cert-backdrop-in { from { opacity: 0; } to { opacity: 1; } }
                @keyframes sw-cert-card-in {
                    0% { opacity: 0; transform: scale(.72) rotateX(14deg) translateY(24px); }
                    60% { opacity: 1; transform: scale(1.03) rotateX(-2deg) translateY(-2px); }
                    100% { opacity: 1; transform: scale(1) rotateX(0) translateY(0); }
                }
                @keyframes sw-cert-shimmer {
                    0% { transform: translateX(-130%) skewX(-20deg); opacity: 0; }
                    12% { opacity: 1; }
                    88% { opacity: 1; }
                    100% { transform: translateX(280%) skewX(-20deg); opacity: 0; }
                }
                @keyframes sw-cert-seal-pop {
                    0% { transform: scale(.3) rotate(-25deg); opacity: 0; }
                    55% { transform: scale(1.18) rotate(6deg); opacity: 1; }
                    100% { transform: scale(1) rotate(0); }
                }
                @keyframes sw-cert-glow {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(245,158,11,.35), 0 20px 60px -12px rgba(0,0,0,.5); }
                    50% { box-shadow: 0 0 0 8px rgba(245,158,11,.14), 0 22px 66px -10px rgba(0,0,0,.55); }
                }
                #skillCertificateModal { perspective: 1200px; }
                .sw-cert-backdrop { animation: sw-cert-backdrop-in .25s ease both; }
                .sw-cert-card { animation: sw-cert-card-in .5s cubic-bezier(.2,.9,.25,1.15) both; transform-style: preserve-3d; box-shadow: 0 20px 60px -12px rgba(0,0,0,.5); }
                .sw-cert-card.sw-cert-gold { animation: sw-cert-card-in .5s cubic-bezier(.2,.9,.25,1.15) both, sw-cert-glow 2.4s ease-in-out .5s infinite; }
                .sw-cert-shine { position: absolute; top: 0; left: 0; width: 40%; height: 100%; background: linear-gradient(120deg, transparent, rgba(255,255,255,.55), transparent); opacity: 0; animation: sw-cert-shimmer 1s ease-out .28s 1 forwards; pointer-events: none; }
                .sw-cert-seal { animation: sw-cert-seal-pop .6s cubic-bezier(.34,1.56,.64,1) .15s both; }
            `;
            document.head.appendChild(style);
        }

        function showSkillCertificateModal(idx) {
            const d = (window._empCompCertData || [])[idx];
            if (!d) return;
            ensureSkillCertStyles();
            const isVi = currentLang === 'vi';

            let modal = document.getElementById('skillCertificateModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'skillCertificateModal';
                modal.className = 'hidden fixed inset-0 flex items-center justify-center p-4';
                modal.style.zIndex = '100000';
                modal.onclick = (e) => { if (e.target === modal || e.target.classList.contains('sw-cert-backdrop')) closeSkillCertificateModal(); };
                document.body.appendChild(modal);
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeSkillCertificateModal();
                });
            }

            const isGold = d.isTopScorer && !d.isSuspended;
            let tierFrom = 'from-slate-50', tierTo = 'to-slate-100', tierRing = 'ring-slate-200', tierIconBg = 'bg-slate-500', tierText = 'text-slate-700';
            let iconName = 'help-circle';
            if (d.isSuspended) { tierFrom = 'from-red-50'; tierTo = 'to-rose-100'; tierRing = 'ring-red-300'; tierIconBg = 'bg-red-600'; tierText = 'text-red-800'; iconName = 'shield-x'; }
            else if (d.isMaster) { tierFrom = 'from-emerald-50'; tierTo = 'to-emerald-100'; tierRing = 'ring-emerald-300'; tierIconBg = 'bg-emerald-600'; tierText = 'text-emerald-800'; iconName = 'crown'; }
            else if (d.isAssistant) { tierFrom = 'from-amber-50'; tierTo = 'to-amber-100'; tierRing = 'ring-amber-300'; tierIconBg = 'bg-amber-500'; tierText = 'text-amber-800'; iconName = 'award'; }
            else if (d.isFail) { tierFrom = 'from-rose-50'; tierTo = 'to-rose-100'; tierRing = 'ring-rose-300'; tierIconBg = 'bg-rose-600'; tierText = 'text-rose-800'; iconName = 'x-circle'; }
            if (isGold) { tierFrom = 'from-amber-50'; tierTo = 'to-yellow-100'; tierRing = 'ring-amber-400'; }

            const bigScoreText = d.scoreText ? d.scoreText.replace('text-[8px]', 'text-xs').replace('opacity-75', 'opacity-90') : '';
            const bigDateHtml = d.dateHtml ? d.dateHtml.replace('text-[8px]', 'text-xs') : '';
            // Chữ trung tính, không ngụ ý hạng duy nhất (nhiều người có thể cùng hoà điểm cao nhất) —
            // xem lý do đầy đủ ở topScorerBadge phía trên, cùng đợt sửa 2026-09-24.
            const topRibbon = (d.isTopScorer && !d.isSuspended) ? `
                <div class="absolute top-0 right-0 w-20 h-20 overflow-hidden z-10" title="${isVi ? 'Điểm cao nhất toàn nhà máy cho kỹ năng này' : 'Highest company-wide score for this skill'}">
                    <div class="sw-top1-ribbon absolute top-[14px] right-[-28px] w-[110px] rotate-45 text-white text-[9px] font-black tracking-wider text-center py-1 shadow-md flex items-center justify-center gap-1">
                        <i data-lucide="crown" class="sw-top1-crown w-3 h-3 text-white"></i>${isVi ? 'XUẤT SẮC' : 'TOP SCORE'}
                    </div>
                </div>` : '';
            const suspendedStamp = d.isSuspended ? `
                <div class="mt-3 border-2 border-red-600 text-red-600 font-black text-sm px-3 py-1 rounded transform -rotate-6 bg-white/80 shadow inline-block">SUSPENDED</div>` : '';

            modal.innerHTML = `
                <div class="sw-cert-backdrop absolute inset-0 bg-black/70 backdrop-blur-sm"></div>
                <div class="sw-cert-card ${isGold ? 'sw-cert-gold' : ''} relative w-full max-w-sm bg-gradient-to-br ${tierFrom} ${tierTo} rounded-2xl ring-2 ${tierRing} p-6 overflow-hidden" onclick="event.stopPropagation()">
                    <div class="sw-cert-shine"></div>
                    ${topRibbon}
                    <!-- Nút đóng đặt góc TRÊN-TRÁI (không phải phải) — dải ruy băng "TOP 1" ở topRibbon
                    ngay phía trên neo cùng góc trên-phải, trước đây 2 thứ chồng lên nhau khiến ruy băng
                    gần như bị nút X che mất hoàn toàn (báo lỗi thực tế, 2026-09-24). -->
                    <button onclick="closeSkillCertificateModal()" class="absolute top-3 left-3 z-30 w-7 h-7 flex items-center justify-center rounded-full bg-white/70 hover:bg-white text-slate-500 hover:text-slate-800 transition-colors">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                    <div class="flex flex-col items-center text-center relative z-10">
                        <div class="sw-cert-seal w-16 h-16 rounded-full ${tierIconBg} flex items-center justify-center mb-3 ring-4 ring-white/70 shadow-lg">
                            <i data-lucide="${iconName}" class="w-8 h-8 text-white"></i>
                        </div>
                        <span class="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-400 mb-1">${isVi ? 'Chứng nhận kỹ năng' : 'Skill Certification'}</span>
                        <h3 class="text-lg font-black ${tierText} leading-snug mb-2 px-2" style="text-wrap:balance;">${d.skillDisplayLabel}</h3>
                        <span class="inline-block px-4 py-1 rounded-full ${tierIconBg} text-white text-sm font-black tracking-wide mb-3 shadow">${d.displayStatus}</span>
                        ${bigScoreText ? `<div class="text-xs font-semibold text-slate-600 mb-1">${bigScoreText}</div>` : ''}
                        ${bigDateHtml ? `<div class="mb-2">${bigDateHtml}</div>` : ''}
                        ${d.demeritHtml ? `<div class="w-full mt-1">${d.demeritHtml}</div>` : ''}
                        ${suspendedStamp}
                    </div>
                </div>
            `;
            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeSkillCertificateModal() {
            const modal = document.getElementById('skillCertificateModal');
            if (modal) modal.classList.add('hidden');
        }

        // ==================== ẢNH ĐẠI DIỆN PHÓNG TO (LIGHTBOX) ====================
        // Nhấn vào avatar trong Hồ Sơ Chi Tiết để xem ảnh cỡ lớn, dùng chung hiệu ứng vào bay/scale +
        // ánh sáng lướt qua với thẻ chứng chỉ phía trên cho đồng bộ giao diện.
        function showAvatarLightbox() {
            ensureSkillCertStyles();
            const avatarEl = document.getElementById('det-emp-avatar');
            if (!avatarEl || !avatarEl.src) return;
            const src = avatarEl.src;
            const name = document.getElementById('det-emp-name').innerText;
            const empIdText = document.getElementById('det-emp-id')?.innerText || '';

            let modal = document.getElementById('avatarLightboxModal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'avatarLightboxModal';
                modal.className = 'hidden fixed inset-0 flex items-center justify-center p-4';
                modal.style.zIndex = '100000';
                modal.onclick = (e) => { if (e.target === modal || e.target.classList.contains('sw-cert-backdrop')) closeAvatarLightbox(); };
                document.body.appendChild(modal);
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeAvatarLightbox();
                });
            }

            modal.innerHTML = `
                <div class="sw-cert-backdrop absolute inset-0 bg-black/80 backdrop-blur-sm"></div>
                <div class="sw-cert-card relative max-w-xs w-full bg-white rounded-2xl p-3 overflow-hidden" onclick="event.stopPropagation()">
                    <div class="sw-cert-shine"></div>
                    <button onclick="closeAvatarLightbox()" class="absolute top-3 right-3 z-30 w-7 h-7 flex items-center justify-center rounded-full bg-white/85 hover:bg-white text-slate-500 hover:text-slate-800 transition-colors shadow">
                        <i data-lucide="x" class="w-4 h-4"></i>
                    </button>
                    <img src="${src}" alt="${name}" class="w-full aspect-square object-cover rounded-xl">
                    <div class="text-center mt-3 mb-1 font-bold text-slate-800">${name}${empIdText ? ` <span class="font-semibold text-slate-400">(${empIdText})</span>` : ''}</div>
                </div>
            `;
            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function closeAvatarLightbox() {
            const modal = document.getElementById('avatarLightboxModal');
            if (modal) modal.classList.add('hidden');
        }

        function filterTdsMsds() {
            const rawSearch = (document.getElementById('tdsSearchInput')?.value || '').trim();
            const normSearch = (typeof _normVN === 'function') ? _normVN(rawSearch) : rawSearch.toLowerCase();
            const queryTokens = normSearch ? normSearch.split(/\s+/).filter(Boolean) : [];

            // BỌC BẢO VỆ: Loại bỏ dữ liệu rác/null
            const validFiles = tdsMsdsFiles.filter(f => f && typeof f === 'object');

            const filtered = validFiles.filter(file => {
                let matchesSearch = true;
                if (queryTokens.length > 0) {
                    const nameTarget = (typeof _normVN === 'function') ? _normVN(`${file.vi || ''} ${file.en || ''} ${file.category || ''}`) : `${file.vi || ''} ${file.en || ''}`.toLowerCase();
                    matchesSearch = queryTokens.every(t => nameTarget.includes(t));
                }
                const matchesCategory = selectedTdsCategory === 'all' || file.category === selectedTdsCategory;
                return matchesSearch && matchesCategory;
            });
            renderTdsMsdsList(filtered);
        }

        function setTdsCategory(category) {
            selectedTdsCategory = category;
            const tabs = ['all', 'resin', 'adhesive', 'gelcoat', 'Loctite/Duralac', 'Guide'];
            tabs.forEach(t => {
                const btn = document.getElementById(`tdsTab-${t}`);
                if (btn) {
                    if (t === category) btn.className = "px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors bg-acme-blue text-white shadow-xs";
                    else btn.className = "px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors";
                }
            });
            filterTdsMsds();
        }

        function changeLanguage(lang) {
            currentLang = lang;
            // uiLang theo lang, trừ khi đang ở TR (TR chạy với currentLang='en' + lớp dịch trong i18n-tr.js)
            if (lang !== 'en' || window.uiLang !== 'tr') window.uiLang = lang;

            // 1. Dịch các text có sẵn trên HTML
            document.querySelectorAll('[data-vi]').forEach(el => {
                const translation = el.getAttribute(`data-${lang}`);
                if (translation) {
                    if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') {
                        if (el.placeholder !== undefined && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) el.placeholder = translation;
                        if (el.tagName === 'SELECT' && el.options) {
                            Array.from(el.options).forEach(opt => {
                                const optTrans = opt.getAttribute(`data-${lang}`);
                                if (optTrans) opt.innerText = optTrans;
                            });
                        }
                    }
                    else el.innerText = translation;
                }
            });

            // 2. Dịch các danh sách sinh ra từ Javascript
            renderList(pdfFiles);
            filterTdsMsds();
            renderQuizList();
            renderReportList();
            renderEmployeeList(); // Ép dịch thẻ Cột 5 Năng lực
            renderMediaUI();      // Ép dịch thẻ Video

            updateAnnouncement();
            updateRetrainAlerts();

            if (typeof openTrainingScheduleModal === 'function' && document.getElementById('trainingScheduleModal') && !document.getElementById('trainingScheduleModal').classList.contains('hidden')) {
                openTrainingScheduleModal();
            }

            // 3. Cập nhật nút Toggle hiển thị (PHẢI chạy TRUỜC initPremiumDatepickers)
            const pill = document.getElementById('langTogglePill');
            const labelVI = document.getElementById('langLabelVI');
            const labelEN = document.getElementById('langLabelEN');
            const labelTR = document.getElementById('langLabelTR');
            if (pill && labelVI && labelEN) {
                const ui = window.uiLang || lang;
                const pos = { vi: '4px', en: '42px', tr: '80px' };
                pill.style.left = pos[ui] || '4px';
                [['vi', labelVI], ['en', labelEN], ['tr', labelTR]].forEach(([k, el]) => {
                    if (!el) return;
                    el.style.color = (ui === k) ? '#1e293b' : 'rgba(255,255,255,0.5)';
                    el.style.fontWeight = (ui === k) ? '900' : '600';
                });
            }

            // Re-init Flatpickr để cập nhật locale và placeholder của altInput theo ngôn ngữ
            try { initPremiumDatepickers(); } catch (e) { console.warn('Flatpickr init error:', e); }

            if (isFactoryMode) {
                document.getElementById('factoryText').innerText = currentLang === 'vi' ? 'Tắt chế độ Xưởng' : 'Exit Factory Mode';
            }

            if (!document.getElementById('quickEntryModal').classList.contains('hidden') && currentActionMode !== 'add') {
                populateItemDropdown();
            }

            // 4. ÉP VẼ LẠI CÁC MODAL NẾU NÓ ĐANG MỞ KHI CHUYỂN NGÔN NGỮ

            // Tự động load lại báo cáo AI
            if (!document.getElementById('aiAnalysisModal').classList.contains('hidden')) {
                updateAnalysisDropdown();
                // ĐÃ SỬA LỖI LOGIC PHỦ ĐỊNH KÉP
                if (document.getElementById('reportEmpty').classList.contains('hidden')) {
                    generateAiReport();
                }
            }

            // Tự động render lại Heatmap
            if (!document.getElementById('heatmapModal').classList.contains('hidden')) {
                openHeatmapModal(); // Gọi lại để đổi các tùy chọn Filter và Header sang tiếng Anh
            }

            // Tự động render lại Hồ Sơ Năng Lực Chi Tiết nếu đang mở, để tên kỹ năng liên kết quy trình WI đổi ngôn ngữ ngay
            if (!document.getElementById('employeeDetailModal').classList.contains('hidden')) {
                const currentEmpId = document.getElementById('det-emp-id')?.innerText;
                if (currentEmpId) openEmployeeDetailModal(currentEmpId, true);
            }

            // Tự động render lại Modal Báo Cáo Đào Tạo (Folder)
            if (!document.getElementById('reportFolderModal').classList.contains('hidden')) {
                // Lấy index gốc đang mở để nạp lại đúng folder đó
                const currentTitle = document.getElementById('folderModalTitle').innerText;
                const repIndex = reportList.findIndex(r => (r.vi || r.name) === currentTitle || (r.en || r.name) === currentTitle);
                if (repIndex !== -1) {
                    openReportFolderModal(repIndex);
                }
            }

            // Vẽ lại các gợi ý nhanh (quick chips) của Chatbot ngay khi đổi ngôn ngữ,
            // tránh tình trạng chip vẫn hiện tiếng cũ cho đến khi người dùng tương tác lại
            if (typeof renderChatbotQuickChips === 'function' && document.getElementById('chatbotQuickChips')) {
                renderChatbotQuickChips();
            }

            initPremiumDatepickers();
            lucide.createIcons();
            if (typeof swTrSync === 'function') swTrSync(); // bật/tắt lớp dịch Türkçe
        }

        function openWiMapModal() {
            renderWiMapButtons();
            loadWiMapServer();
            // Nút "Sửa Link" chỉ hiện khi đang đăng nhập ĐÚNG tài khoản demoadmin (xem cờ được đặt lúc đăng
            // nhập ở skills-quickentry-admin.js) — admin cần đăng nhập qua 1 chức năng quản trị bất kỳ
            // (VD: Công Cụ Quản Trị Dữ Liệu) trước trong cùng phiên làm việc để cờ này được bật lên.
            const editBtn = document.getElementById('wiMapEditLinkBtn');
            if (editBtn) editBtn.classList.toggle('hidden', sessionStorage.getItem('sw_is_demoadmin') !== 'true');
            document.getElementById('wiMapModal').classList.remove('hidden');
        }

        // WI MAP do máy chủ phát: PDF bản đồ (người soạn tải lên từ Word) được hệ thống tự gắn link mới nhất cho từng nhãn mã WI.
        // Map nào chưa có PDF trên máy chủ thì dùng link SharePoint cũ trong wiMapData.
        let wiMapServer = null; // { base: 'https://…/acme-api/api/', maps: { KEY: {vi,en} } }
        function _wiMapKey(model) { return String(model).toUpperCase().indexOf('REPAIR') === 0 ? 'REPAIR' : String(model).toUpperCase(); }
        async function loadWiMapServer() {
            if (wiMapServer) return;
            for (const url of getBackendApiUrls('wi/map/available')) {
                try {
                    const res = await fetch(url, { cache: 'no-store' });
                    if (!res.ok) continue;
                    const j = await res.json();
                    wiMapServer = { base: url.replace(/wi\/map\/available$/, ''), maps: j.maps || {} };
                    renderWiMapButtons();
                    return;
                } catch (e) { /* thử đường dẫn kế tiếp */ }
            }
        }
        function openWiMapServer(model) {
            const key = _wiMapKey(model);
            window.open(`${wiMapServer.base}wi/map/${key}/${currentLang === 'en' ? 'en' : 'vi'}.pdf`, '_blank', 'noopener');
        }

        function renderWiMapButtons() {
            const container = document.getElementById('modelMapButtons');
            container.className = 'grid grid-cols-2 gap-3';
            const cls = 'p-3 bg-blue-50 text-acme-blue rounded hover:bg-acme-blue hover:text-white font-bold transition text-sm text-center shadow-sm w-full';
            container.innerHTML = Object.keys(wiMapData).map(model => {
                const sv = wiMapServer && wiMapServer.maps[_wiMapKey(model)];
                if (sv && (sv.vi || sv.en)) {
                    return `<button onclick="document.getElementById('wiMapModal').classList.add('hidden'); openWiMapServer('${model}');" class="${cls}">${model}</button>`;
                }
                const link = wiMapData[model][currentLang] || wiMapData[model]['vi'];
                // THAY ĐỔI: Thay thẻ <a> bằng <button> và gọi hàm openDocumentModal, đồng thời đóng bảng chọn tàu
                return `<button onclick="document.getElementById('wiMapModal').classList.add('hidden'); openDocumentModal('${link}', 'WI MAP: ${model}', 'VIEW_WI_MAP');" class="${cls}">${model}</button>`;
            }).join('');
        }

        // ==================== SỬA LINK WI MAP (chỉ tài khoản demoadmin) ====================
        function _buildWiMapEditRowHtml(model, entry) {
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            entry = entry || {};
            const safeModel = String(model).replace(/"/g, '&quot;');
            return `<div class="wi-map-edit-row border border-slate-200 rounded-lg p-2 space-y-1.5 bg-slate-50" data-model="${safeModel}">
                <div class="flex items-center justify-between">
                    <span class="text-xs font-black text-slate-700">${model}</span>
                    <button type="button" onclick="this.closest('.wi-map-edit-row').remove()" title="${isVi ? 'Xóa model này' : 'Remove this model'}" class="text-rose-500 hover:text-rose-700 p-0.5">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5 pointer-events-none"></i>
                    </button>
                </div>
                <input type="text" class="wi-map-link-vi w-full text-[11px] border border-slate-300 rounded p-1.5 outline-none focus:border-acme-blue" placeholder="Link (VI)" value="${(entry.vi || '').replace(/"/g, '&quot;')}">
                <input type="text" class="wi-map-link-en w-full text-[11px] border border-slate-300 rounded p-1.5 outline-none focus:border-acme-blue" placeholder="Link (EN)" value="${(entry.en || '').replace(/"/g, '&quot;')}">
            </div>`;
        }

        function renderWiMapEditForm() {
            const container = document.getElementById('modelMapButtons');
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            container.className = 'space-y-2 max-h-[320px] overflow-y-auto pr-1';
            container.innerHTML = Object.keys(wiMapData).map(model => _buildWiMapEditRowHtml(model, wiMapData[model])).join('') + `
                <div class="flex gap-2 pt-1">
                    <input type="text" id="wiMapNewModelName" placeholder="${isVi ? 'Tên model mới...' : 'New model name...'}" class="flex-grow text-[11px] border border-dashed border-slate-300 rounded p-1.5 outline-none">
                    <button type="button" onclick="addWiMapModelRow()" class="text-[11px] font-bold text-emerald-600 hover:text-emerald-800 px-2 border border-emerald-200 rounded hover:bg-emerald-50">+ ${isVi ? 'Thêm' : 'Add'}</button>
                </div>`;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // Chèn thêm 1 dòng model mới vào ngay TRƯỚC khối "+ Thêm" — cố tình KHÔNG gọi lại
        // renderWiMapEditForm() (render lại từ đầu toàn bộ form), vì làm vậy sẽ xóa mất mọi chỉnh sửa
        // link đang dang dở ở các dòng khác (vẽ lại từ wiMapData gốc, chưa lưu).
        function addWiMapModelRow() {
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            const input = document.getElementById('wiMapNewModelName');
            const name = (input.value || '').trim();
            if (!name) return;
            const container = document.getElementById('modelMapButtons');
            const existingNames = Array.from(container.querySelectorAll('.wi-map-edit-row')).map(r => r.getAttribute('data-model'));
            if (existingNames.includes(name)) {
                alert(isVi ? 'Model này đã tồn tại.' : 'This model already exists.');
                return;
            }
            const addRowWrap = input.closest('.flex');
            addRowWrap.insertAdjacentHTML('beforebegin', _buildWiMapEditRowHtml(name, { vi: '', en: '' }));
            input.value = '';
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function toggleWiMapEditMode() {
            const footer = document.getElementById('wiMapFooterButtons');
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            renderWiMapEditForm();
            footer.innerHTML = `
                <button type="button" onclick="cancelWiMapEdits()" data-vi="Hủy" data-en="Cancel" class="flex-1 text-sm text-slate-400 hover:text-slate-600">${isVi ? 'Hủy' : 'Cancel'}</button>
                <button type="button" id="wiMapSaveBtn" onclick="saveWiMapEdits()" class="flex-1 text-sm font-bold text-white bg-acme-blue hover:bg-blue-700 rounded-lg py-1.5 transition">${isVi ? 'Lưu Thay Đổi' : 'Save Changes'}</button>
            `;
        }

        function _restoreWiMapFooter() {
            const footer = document.getElementById('wiMapFooterButtons');
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            footer.innerHTML = `
                <button onclick="document.getElementById('wiMapModal').classList.add('hidden')" data-vi="Đóng" data-en="Close" class="flex-1 text-sm text-slate-400 hover:text-slate-600">${isVi ? 'Đóng' : 'Close'}</button>
                <button id="wiMapEditLinkBtn" onclick="toggleWiMapEditMode()" data-vi="Sửa Link" data-en="Edit Links" class="flex-1 text-sm font-bold text-acme-blue hover:text-blue-700 border border-blue-200 rounded-lg py-1.5 transition">${isVi ? 'Sửa Link' : 'Edit Links'}</button>
            `;
        }

        function cancelWiMapEdits() {
            renderWiMapButtons();
            _restoreWiMapFooter();
        }

        async function saveWiMapEdits() {
            const isVi = typeof currentLang === 'undefined' || currentLang === 'vi';
            const container = document.getElementById('modelMapButtons');
            const rows = container.querySelectorAll('.wi-map-edit-row');
            const newData = {};
            rows.forEach(row => {
                const model = row.getAttribute('data-model');
                if (!model) return;
                const vi = (row.querySelector('.wi-map-link-vi')?.value || '').trim();
                const en = (row.querySelector('.wi-map-link-en')?.value || '').trim();
                newData[model] = { vi: vi, en: en || vi };
            });
            Object.keys(wiMapData).forEach(k => delete wiMapData[k]);
            Object.assign(wiMapData, newData);

            const saveBtn = document.getElementById('wiMapSaveBtn');
            if (saveBtn) { saveBtn.disabled = true; saveBtn.style.opacity = '0.6'; }
            let syncedOk = false;
            try {
                if (typeof syncDatabaseToCloud === 'function') syncedOk = await syncDatabaseToCloud(true);
            } catch (e) { console.warn('WI Map sync warning:', e); syncedOk = false; }
            if (saveBtn) { saveBtn.disabled = false; saveBtn.style.opacity = '1'; }

            renderWiMapButtons();
            _restoreWiMapFooter();

            if (syncedOk) {
                alert(isVi ? 'Đã lưu và đồng bộ link WI MAP lên server công ty.' : 'WI MAP links saved and synced to the company server.');
            } else {
                alert(isVi
                    ? 'Đã lưu tạm trên trình duyệt này — đồng bộ lên server công ty KHÔNG THÀNH CÔNG (có thể do mất kết nối mạng nội bộ/IT). Vui lòng bấm "Sửa Link" và lưu lại khi đã kết nối mạng.'
                    : 'Saved locally only — syncing to the company server FAILED. Please edit and save again once connected.');
            }
        }

        // ==================== CHÚ THÍCH BẬC LƯƠNG (PAY GRADE LEGEND) ====================
        // Bảng tra cứu tên đầy đủ <-> mã bậc lương, dùng chung cho cả Hồ Sơ Năng Lực Chi Tiết
        // (det-emp-paygrade) và Công Cụ Quản Trị Dữ Liệu (qe-emp-paygrade) — giữ đúng tên gốc tiếng Anh
        // theo đúng bảng phân loại bậc lương thật của công ty (không tự dịch để tránh sai lệch ý nghĩa),
        // kèm thêm bản dịch tiếng Việt (labelVi) để anh em công nhân đọc cho dễ hiểu.
        const PAY_GRADE_LEGEND = [
            { code: 'GI', label: 'General Inductee', labelVi: 'Học Việc Phổ Thông' },
            { code: 'SI', label: 'Skilled inductee', labelVi: 'Học Việc Có Tay Nghề' },
            { code: 'SPI', label: 'Specialist inductee', labelVi: 'Học Việc Chuyên Môn' },
            { code: 'GW1', label: 'General worker 1', labelVi: 'Công Nhân Phổ Thông 1' },
            { code: 'GW1NE', label: 'General worker 1 - Non-relevant Experience', labelVi: 'Công Nhân Phổ Thông 1 (Chưa có kinh nghiệm liên quan)' },
            { code: 'GW2', label: 'General worker 2', labelVi: 'Công Nhân Phổ Thông 2' },
            { code: 'ESWL', label: 'Entry skill worker (Lower)', labelVi: 'Công Nhân Tay Nghề Sơ Cấp (Bậc Thấp)' },
            { code: 'SW1', label: 'Skilled worker 1', labelVi: 'Công Nhân Tay Nghề 1' },
            { code: 'ESSW', label: 'Entry Specialist skilled worker (Lower)', labelVi: 'Công Nhân Chuyên Môn Sơ Cấp (Bậc Thấp)' },
            { code: 'ESWH', label: 'Entry Skilled worker (Higher)', labelVi: 'Công Nhân Tay Nghề Sơ Cấp (Bậc Cao)' },
            { code: 'SW2', label: 'Skilled worker 2', labelVi: 'Công Nhân Tay Nghề 2' },
            { code: 'SSW', label: 'Specialist skilled worker', labelVi: 'Công Nhân Chuyên Môn Có Tay Nghề' },
            { code: 'HSW', label: 'High skilled worker', labelVi: 'Công Nhân Tay Nghề Cao' },
            { code: 'HSSW', label: 'High skilled special worker', labelVi: 'Công Nhân Tay Nghề Cao - Chuyên Biệt' },
            { code: 'PTL', label: 'Probationary Team Leader (3m)', labelVi: 'Nhóm Trưởng Thử Việc (3 tháng)' },
            { code: 'TL', label: 'Team Leader', labelVi: 'Nhóm Trưởng' },
            { code: 'STL', label: 'Senior Team Leader', labelVi: 'Nhóm Trưởng Cấp Cao' },
            { code: 'PF', label: 'Probationary Foreman (12m)', labelVi: 'Quản Đốc Thử Việc (12 tháng)' },
            { code: 'F', label: 'Foreman', labelVi: 'Quản Đốc' }
        ];

        function openPayGradeLegendModal() {
            const tbody = document.getElementById('payGradeLegendTableBody');
            if (tbody) {
                tbody.innerHTML = PAY_GRADE_LEGEND.map(g => `
                    <tr class="hover:bg-slate-50">
                        <td class="px-4 py-2">
                            <div class="text-slate-800 font-semibold">${g.labelVi}</div>
                            <div class="text-slate-400 text-[10px] italic">${g.label}</div>
                        </td>
                        <td class="px-4 py-2 text-right font-black text-acme-blue whitespace-nowrap align-top">${g.code}</td>
                    </tr>
                `).join('');
            }
            const modal = document.getElementById('payGradeLegendModal');
            if (modal) modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
        }

        function closePayGradeLegendModal(e) {
            if (e && e.target && e.target.id !== 'payGradeLegendModal' && e.type === 'click') return;
            const modal = document.getElementById('payGradeLegendModal');
            if (modal) modal.classList.add('hidden');
        }

