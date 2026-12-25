/**
 * js/factory-mode-heatmap.js
 * Skill expiry helper, Factory Mode (Kiosk) toggle, and the Heatmap (skill matrix) modal render/open/close.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // ==================== CÁC HÀM CƠ BẢN TỪ CODE CŨ ====================
        function getSkillExpiryInfo(passDateStr) {
            if (!passDateStr) return null;
            const passDate = new Date(passDateStr);
            if (isNaN(passDate)) return null;

            const expiryDate = new Date(passDate);
            expiryDate.setMonth(expiryDate.getMonth() + 6);

            const today = new Date();
            const timeDiff = expiryDate.getTime() - today.getTime();
            const daysLeft = Math.ceil(timeDiff / (1000 * 3600 * 24));

            if (daysLeft < 0) {
                return { state: 'expired', days: daysLeft, textVi: 'Đã hết hạn', textEn: 'Expired', color: 'text-rose-600', bg: 'bg-rose-100' };
            } else if (daysLeft <= 30) {
                return { state: 'warning', days: daysLeft, textVi: `Còn ${daysLeft} ngày`, textEn: `${daysLeft} days left`, color: 'text-amber-600', bg: 'bg-amber-100' };
            } else {
                const dd = String(expiryDate.getDate()).padStart(2, '0');
                const mm = String(expiryDate.getMonth() + 1).padStart(2, '0');
                const yyyy = expiryDate.getFullYear();
                return { state: 'valid', days: daysLeft, textVi: `Đến ${dd}/${mm}/${yyyy}`, textEn: `Valid till ${dd}/${mm}/${yyyy}`, color: 'text-emerald-600', bg: 'bg-emerald-50' };
            }
        }

        // CHỨC NĂNG 1: HÀM BẬT/TẮT CHẾ ĐỘ XƯỞNG (ĐÃ NÂNG CẤP BẢO MẬT)
        function toggleFactoryMode() {
            if (isFactoryMode) {
                // --- THÊM MỚI: KIỂM TRA XEM ĐÃ BƯỚC SANG NGÀY HÔM SAU CHƯA ---
                const todayStr = new Date().toLocaleDateString('en-GB'); // Lấy ngày hôm nay
                const savedDate = localStorage.getItem('factoryAuthDate'); // Lấy ngày lúc đăng nhập

                // Nếu ngày lưu khác ngày hôm nay -> Xóa ngay quyền quản lý
                if (savedDate !== todayStr) {
                    localStorage.removeItem('isFactoryMgrAuthed');
                    localStorage.removeItem('factoryAuthDate');
                }
                // -------------------------------------------------------------

                // Kiểm tra nếu còn quyền thì cho tắt, không thì bắt đăng nhập
                if (localStorage.getItem('isFactoryMgrAuthed') === 'true') {
                    executeToggleFactory();
                } else {
                    loginTarget = 'factory-toggle';
                    document.getElementById('adminId').value = '';
                    document.getElementById('adminPass').value = '';
                    document.getElementById('loginError').classList.add('hidden');

                    // Hiện nút Đăng ký riêng cho các Manager khi muốn tắt xưởng
                    document.getElementById('btnOpenRegister').classList.remove('hidden');

                    document.getElementById('adminLoginModal').classList.remove('hidden');
                    lucide.createIcons();
                }
            } else {
                executeToggleFactory();
            }
        }

        // HÀM THỰC THI VIỆC ĐỔI GIAO DIỆN VÀ TEXT SONG NGỮ
        function executeToggleFactory() {
            isFactoryMode = !isFactoryMode;
            if (isFactoryMode) {
                document.body.classList.add('factory-mode');
                document.getElementById('factoryIcon').setAttribute('data-lucide', 'zap');
                document.getElementById('factoryText').innerText = currentLang === 'vi' ? 'Tắt chế độ Xưởng' : 'Exit Factory Mode';
            } else {
                document.body.classList.remove('factory-mode');
                document.getElementById('factoryIcon').setAttribute('data-lucide', 'zap-off');
                document.getElementById('factoryText').innerText = currentLang === 'vi' ? 'Chế độ Xưởng' : 'Factory Mode';
                if (typeof closeFactoryKeyboard === 'function') closeFactoryKeyboard();
            }
            lucide.createIcons();
            if (typeof updateToolboxTalkButtonVisibility === 'function') updateToolboxTalkButtonVisibility();
        }

        // CHỨC NĂNG 5: HÀM RENDER VÀ MỞ HEATMAP
        function renderHeatmap() {
            const filterLine = document.getElementById('heatmapLineFilter').value;
            const headersRow = document.getElementById('heatmapHeaders');
            const tbody = document.getElementById('heatmapBody');
            const isVi = currentLang === 'vi';

            // Lọc theo chuyền
            let filtered = getActiveEmployees();
            if (filterLine !== 'all') {
                filtered = filtered.filter(e => e.line === filterLine);
            }

            // Cấu hình Kỹ năng gốc
            const baseSkillsMap = {
                'lamination': 'LAM', 'gelcoat': 'GEL', 'bonding': 'BON',
                'assembly': 'ASS', 'fitout': 'FIT', 'timber': 'TIM',
                'plumbing': 'PLU', 'fabric': 'FAB', 'maintenance': 'MAI'
            };

            const getTallySvg = (count) => {
                if (!count || count === 0) return '';
                const render5 = () => `
            <svg width="18" height="18" viewBox="0 0 24 24" class="inline-block text-acme-blue">
                <rect x="3" y="3" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" />
                <line x1="3" y1="21" x2="21" y2="3" stroke="currentColor" stroke-width="2.5" />
            </svg>
        `;
                const renderRem = (rem) => {
                    if (rem === 0) return '';
                    let paths = '';
                    if (rem >= 1) paths += '<line x1="3" y1="3" x2="21" y2="3" stroke="currentColor" stroke-width="2.5" />'; // Top
                    if (rem >= 2) paths += '<line x1="21" y1="3" x2="21" y2="21" stroke="currentColor" stroke-width="2.5" />'; // Right
                    if (rem >= 3) paths += '<line x1="3" y1="21" x2="21" y2="21" stroke="currentColor" stroke-width="2.5" />'; // Bottom
                    if (rem >= 4) paths += '<line x1="3" y1="3" x2="3" y2="21" stroke="currentColor" stroke-width="2.5" />'; // Left
                    return `<svg width="18" height="18" viewBox="0 0 24 24" class="inline-block text-acme-blue">${paths}</svg>`;
                };
                let h = '<div class="flex items-center gap-0.5 justify-center">';
                for (let i = 0; i < Math.floor(count / 5); i++) h += render5();
                h += renderRem(count % 5);
                h += '</div>';
                return h;
            };

            // Dò kỹ năng tùy biến của 1 nhân viên theo khoá định danh (canonical key) thay vì tên nhập
            // tay thô, để 1 kỹ năng liên kết quy trình WI luôn được coi là MỘT cột duy nhất dù được
            // nhập bằng tiếng Việt hay tiếng Anh (đồng bộ với cách Dashboard/Personnel AI Report đang làm).
            const findCustomSkillByKey = (emp, skillKey) => emp.customSkills ? emp.customSkills.find(cs => getCustomSkillCanonicalKey(cs) === skillKey) : null;

            // 0. Nếu bật "Chỉ hiện cột có dữ liệu": bỏ các cột mà TOÀN BỘ danh sách đang lọc đều chưa có điểm
            const hideEmptyColsToggle = document.getElementById('hideEmptySkillCols');
            const hideEmptyCols = hideEmptyColsToggle ? hideEmptyColsToggle.checked : false;
            const skillHasAnyData = (skillKey) => filtered.some(emp => {
                let val;
                if (baseSkillsMap[skillKey]) { val = emp[skillKey]; }
                else {
                    let found = findCustomSkillByKey(emp, skillKey);
                    val = found ? found.val : undefined;
                }
                if (val === undefined || val === null) return false;
                if (typeof val === 'object') return true;
                return val === 'PASS' || val === 'FAIL';
            });
            const effectiveSkills = hideEmptyCols ? selectedHeatmapSkills.filter(skillHasAnyData) : selectedHeatmapSkills;

            // 1. TẠO TIÊU ĐỀ CỘT (HEADERS) CHỈ CHO CÁC CỘT ĐƯỢC CHỌN
            let dynamicHeaders = '';
            effectiveSkills.forEach(skillKey => {
                let isCustom = !baseSkillsMap[skillKey];
                let label = baseSkillsMap[skillKey] || skillKey;
                if (isCustom) {
                    // Kỹ năng tùy biến: tìm 1 bản ghi đại diện theo khoá định danh để lấy tên hiển thị
                    // song ngữ đã chuẩn hoá (giống hồ sơ cá nhân), tránh phụ thuộc vào tên gõ tay thô.
                    let repCs = null;
                    for (const e of employeeList) {
                        repCs = findCustomSkillByKey(e, skillKey);
                        if (repCs) break;
                    }
                    if (repCs) label = getSkillDisplayLabel(repCs);
                }
                let headerColor = isCustom ? 'bg-emerald-50 text-emerald-800' : '';
                dynamicHeaders += `<th class="p-2 border border-slate-300 w-12 ${headerColor}" title="${label}">${label}</th>`;
            });

            // Thêm Cột Đa Nhiệm
            const polyLabel = isVi ? 'Đa Nhiệm' : 'Polyvalence';
            dynamicHeaders += `<th class="p-2 border border-slate-300 w-24 bg-blue-50 text-acme-blue text-[10px]" title="Tổng số kỹ năng Thợ Chính">${polyLabel}</th>`;

            headersRow.innerHTML = `
        <th class="p-2 border border-slate-300 w-16">ID</th>
        <th class="p-2 border border-slate-300 text-left min-w-[150px] sticky left-0 bg-slate-100 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">${isVi ? 'Tên Nhân viên' : 'Employee Name'}</th>
        <th class="p-2 border border-slate-300 min-w-[120px]">Line</th>
        ${dynamicHeaders}
    `;

            let colTotals = {};
            effectiveSkills.forEach(sk => colTotals[sk] = { master: 0, assist: 0 });

            // Hàm tạo ô kết quả (Cell)
            const getCell = (val, skillKey) => {
                let isMaster = false; let isAssistant = false; let isFail = false;
                let titleAttr = "";

                if (typeof val === 'object' && val !== null) {
                    let avg = (val.theory + val.practice) / 2;
                    isMaster = avg >= 8;
                    isAssistant = avg >= 5 && avg < 8;
                    isFail = avg >= 0 && avg < 5;
                    titleAttr = currentLang === 'en'
                        ? ` title="Score: ${avg} (Th: ${val.theory} | Pr: ${val.practice})"`
                        : ` title="Điểm TB: ${avg} (LT: ${val.theory} | TH: ${val.practice})"`;
                } else {
                    isMaster = val === 'PASS';
                    isFail = val === 'FAIL';
                }

                if (isMaster) { colTotals[skillKey].master++; return { html: `<td class="p-2 border border-slate-300 bg-emerald-500 text-white font-bold cursor-help hover:bg-emerald-600 transition" ${titleAttr}><i data-lucide="check" class="w-4 h-4 mx-auto"></i></td>`, isMaster: true }; }
                if (isAssistant) { colTotals[skillKey].assist++; return { html: `<td class="p-2 border border-slate-300 bg-amber-500 text-white font-bold cursor-help hover:bg-amber-600 transition" ${titleAttr}><i data-lucide="star" class="w-4 h-4 mx-auto"></i></td>`, isMaster: false }; }
                if (isFail) return { html: `<td class="p-2 border border-slate-300 bg-rose-500 text-white font-bold cursor-help hover:bg-rose-600 transition" ${titleAttr}><i data-lucide="x" class="w-4 h-4 mx-auto"></i></td>`, isMaster: false };
                return { html: `<td class="p-2 border border-slate-300 bg-slate-100 text-slate-400 font-medium">-</td>`, isMaster: false };
            };

            // 2. TẠO HÀNG DỮ LIỆU (BODY)
            tbody.innerHTML = filtered.map(emp => {
                let dynamicCells = '';
                let masterCount = 0;

                effectiveSkills.forEach(skillKey => {
                    let val;
                    if (baseSkillsMap[skillKey]) { val = emp[skillKey]; }
                    else {
                        let found = findCustomSkillByKey(emp, skillKey);
                        val = found ? found.val : undefined;
                    }
                    let cellData = getCell(val, skillKey);
                    dynamicCells += cellData.html;
                    if (cellData.isMaster) masterCount++;
                });

                // Thêm ô đếm Tally cho Đa nhiệm
                dynamicCells += `<td class="p-2 border border-slate-300 text-center bg-blue-50/50" title="${masterCount} ${isVi ? 'Kỹ năng' : 'Skills'}">${getTallySvg(masterCount)}</td>`;

                return `
        <tr class="hover:bg-blue-50/50 transition-colors bg-white">
            <td class="p-2 border border-slate-300 font-medium">${emp.empId}</td>
            <td class="p-2 border border-slate-300 text-left font-bold text-slate-800 sticky left-0 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">${emp.name}</td>
            <td class="p-2 border border-slate-300 text-[10px] text-slate-500 font-bold">${emp.line || 'N/A'}</td>
            ${dynamicCells}
        </tr>
    `}).join('');

            // 3. TẠO HÀNG TỔNG KẾT (SUMMARY ROW)
            let summaryCells = '';
            effectiveSkills.forEach(sk => {
                let tM = colTotals[sk].master;
                let tA = colTotals[sk].assist;
                if (tM > 0 || tA > 0) {
                    summaryCells += `
                <td class="p-2 border border-slate-300 text-center bg-slate-50">
                    <div class="flex flex-col gap-1 items-center justify-center">
                        <div class="${tM > 0 ? 'text-emerald-600 bg-emerald-100' : 'text-slate-300'} text-[10px] font-bold px-1.5 rounded-full flex items-center justify-center min-w-[20px]" title="${tM} Thợ Chính">${tM > 0 ? tM : '-'}</div>
                        <div class="${tA > 0 ? 'text-amber-600 bg-amber-100' : 'text-slate-300'} text-[10px] font-bold px-1.5 rounded-full flex items-center justify-center min-w-[20px]" title="${tA} Thợ Phụ">${tA > 0 ? tA : '-'}</div>
                    </div>
                </td>
            `;
                } else {
                    summaryCells += `<td class="p-2 border border-slate-300 text-center bg-slate-50 text-slate-300 text-[10px]">-</td>`;
                }
            });
            // Add empty cell for Polyvalence column
            summaryCells += `<td class="p-2 border border-slate-300 bg-slate-50"></td>`;

            tbody.innerHTML += `
        <tr class="bg-slate-100 font-bold sticky bottom-0 z-10 shadow-[0_-2px_5px_-2px_rgba(0,0,0,0.1)]">
            <td colspan="3" class="p-2 border border-slate-300 text-right uppercase text-slate-600 sticky left-0 bg-slate-100 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">${isVi ? 'Tổng Kết / Summary' : 'Group Summary'}</td>
            ${summaryCells}
        </tr>
    `;

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function openHeatmapModal() {
            // 1. Lọc danh sách Line
            const lines = [...new Set(employeeList.map(e => e.line).filter(l => l))];
            const filterEl = document.getElementById('heatmapLineFilter');
            filterEl.innerHTML = `<option value="all">${currentLang === 'vi' ? '-- Tất cả Chuyền (All Lines) --' : '-- All Lines --'}</option>` +
                lines.map(l => `<option value="${l}">${l}</option>`).join('');

            // 2. Quét TẤT CẢ kỹ năng (Mặc định + Tùy biến)
            const baseSkills = [
                { key: 'lamination', label: 'LAM' }, { key: 'gelcoat', label: 'GEL' },
                { key: 'bonding', label: 'BON' }, { key: 'assembly', label: 'ASS' },
                { key: 'fitout', label: 'FIT' }, { key: 'timber', label: 'TIM' },
                { key: 'plumbing', label: 'PLU' }, { key: 'fabric', label: 'FAB' },
                { key: 'maintenance', label: 'MAI' }
            ];

            let allAvailableSkills = [...baseSkills];
            let uniqueCustom = [];

            employeeList.forEach(emp => {
                if (emp.customSkills) {
                    emp.customSkills.forEach(cs => {
                        // Gộp theo khoá định danh (mã quy trình WI nếu có liên kết) thay vì tên nhập tay,
                        // tránh 1 kỹ năng bị tách thành 2 cột khi nhập bằng 2 ngôn ngữ khác nhau.
                        const canonicalKey = getCustomSkillCanonicalKey(cs);
                        if (!uniqueCustom.includes(canonicalKey)) {
                            uniqueCustom.push(canonicalKey);
                            allAvailableSkills.push({ key: canonicalKey, label: getSkillDisplayLabel(cs), isCustom: true });
                        }
                    });
                }
            });

            // Nếu mảng được chọn đang rỗng (mở lần đầu), chọn tất cả mặc định
            if (selectedHeatmapSkills.length === 0) {
                selectedHeatmapSkills = allAvailableSkills.map(s => s.key);
            }

            // 3. Đổ dữ liệu vào Checklist Dropdown
            const checklistContainer = document.getElementById('skillChecklistContainer');
            checklistContainer.innerHTML = allAvailableSkills.map(skill => {
                const isChecked = selectedHeatmapSkills.includes(skill.key) ? 'checked' : '';
                const badgeCustom = skill.isCustom ? `<span class="ml-auto text-[8px] bg-emerald-100 text-emerald-700 px-1 rounded">Tùy biến</span>` : '';
                // skill.label đã là tên hiển thị song ngữ chuẩn hoá (getSkillDisplayLabel) tại lúc gom nhóm ở trên.
                const displayLabel = skill.label;
                return `
            <label class="flex items-center gap-2 p-1.5 hover:bg-slate-100 rounded cursor-pointer transition-colors">
                <input type="checkbox" value="${skill.key}" ${isChecked} onchange="updateSelectedSkills()" class="w-3.5 h-3.5 text-acme-blue rounded border-slate-300 focus:ring-acme-blue">
                <span class="text-xs font-semibold text-slate-700 truncate w-32" title="${displayLabel}">${displayLabel}</span>
                ${badgeCustom}
            </label>
        `;
            }).join('');

            document.getElementById('heatmapModal').classList.remove('hidden');
            renderHeatmap(); // Gọi render vẽ bảng
            // Bá»" SUNG TRACKING
            trackAcmeAction("VIEW_HEATMAP", "Mở xem Bảng Heatmap");
        }

        // Hàm cập nhật mảng selected mỗi khi người dùng tick/bỏ tick
        function updateSelectedSkills() {
            const checkboxes = document.querySelectorAll('#skillChecklistContainer input[type="checkbox"]');
            selectedHeatmapSkills = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value);
            renderHeatmap(); // Render lại bảng ngay lập tức
        }

        // Hàm Chọn hết / Bỏ chọn hết
        function selectAllSkills(forceCheck = false) {
            const checkboxes = document.querySelectorAll('#skillChecklistContainer input[type="checkbox"]');
            checkboxes.forEach(cb => cb.checked = forceCheck);
            updateSelectedSkills();
        }

        // --- THÊM MỚI: Hàm dọn dẹp và ẩn khung phân tích AI (ĐÃ VÁ LỖI MEMORY LEAK) ---
        function resetHeatmapAI() {
            const aiBox = document.getElementById('heatmapAiSummary');
            if (aiBox) {
                aiBox.classList.add('hidden'); // Giấu khung AI đi

                // Tiêu diệt triệt để biểu đồ cũ trong bộ nhớ của Chart.js trước khi xóa HTML
                if (typeof heatmapAiChartInst !== 'undefined' && heatmapAiChartInst !== null) {
                    heatmapAiChartInst.destroy();
                    heatmapAiChartInst = null;
                }

                aiBox.innerHTML = ''; // Xóa sạch dữ liệu text và biểu đồ cũ
            }
        }

        // Cập nhật lại hàm Đóng Modal
        function closeHeatmapModal(event) {
            if (!event || event.target === event.currentTarget) {
                document.getElementById('heatmapModal').classList.add('hidden');
                resetHeatmapAI(); // Dọn dẹp AI mỗi khi đóng bảng
            }
        }

