/**
 * js/qr-print-registration.js
 * Batch QR competency-card printing by line/department org chart, self-service manager account registration, and page bootstrap (window.onload, QR-scan redirect).
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // =========================================================================
        // TÍNH NĂNG IN NHANH THẺ QR HỒ SƠ NĂNG LỰC THEO SƠ ĐỒ CHUYỀN / BỘ PHẬN
        // =========================================================================
        function _cleanLineName(str) {
            if (!str) return 'N/A';
            let s = String(str).trim();
            if (/^line\s+/i.test(s)) {
                s = s.replace(/^line\s+/i, 'SW');
            }
            return s;
        }

        function openQrPrintModal() {
            const modal = document.getElementById('qrPrintModal');
            if (!modal) return;

            const lineSelect = document.getElementById('qrPrintLineSelect');
            if (lineSelect && typeof employeeList !== 'undefined') {
                const currentLine = lineSelect.value;
                const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
                lineSelect.innerHTML = `<option value="">-- ${isEn ? 'All Lines / Tất cả Chuyền' : 'Tất cả Chuyền / All Lines'} --</option>`;
                const lines = [...new Set(employeeList.filter(e => e && !e.resigned).map(e => e.line))].filter(Boolean);
                lines.forEach(l => {
                    lineSelect.innerHTML += `<option value="${l}" ${l === currentLine ? 'selected' : ''}>${l}</option>`;
                });
            }

            if (typeof applyLanguage === 'function') {
                applyLanguage(typeof currentLang !== 'undefined' ? currentLang : 'vi');
            }
            onQrPrintLineChange();
            modal.classList.remove('hidden');
            if (typeof lucide !== 'undefined') lucide.createIcons();
            if (typeof trackAcmeAction === 'function') trackAcmeAction("OPEN_QR_PRINT", "Mở bảng In thẻ QR hàng loạt theo sơ đồ");
        }

        function closeQrPrintModal(event) {
            if (event && event.target !== event.currentTarget) return;
            const modal = document.getElementById('qrPrintModal');
            if (modal) modal.classList.add('hidden');
        }

        function onQrPrintLineChange() {
            const lineSelect = document.getElementById('qrPrintLineSelect');
            const deptSelect = document.getElementById('qrPrintDeptSelect');
            const selectedLine = lineSelect ? lineSelect.value : '';

            if (deptSelect && typeof employeeList !== 'undefined') {
                const currentDept = deptSelect.value;
                const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
                deptSelect.innerHTML = `<option value="">-- ${isEn ? 'All Depts / Tất cả Bộ phận' : 'Tất cả Bộ phận / All Depts'} --</option>`;

                let empsForDept = employeeList.filter(e => e && !e.resigned);
                if (selectedLine) {
                    empsForDept = empsForDept.filter(e => e.line === selectedLine);
                }
                const depts = [...new Set(empsForDept.map(e => e.department))].filter(Boolean);
                depts.forEach(d => {
                    deptSelect.innerHTML += `<option value="${d}" ${d === currentDept ? 'selected' : ''}>${d}</option>`;
                });
            }
            updateQrPrintPreview();
        }

        function _getEmpRankLevel(emp) {
            if (!emp) return 3;
            const pos = typeof _normVN === 'function' ? _normVN(String(emp.position || emp.role || '')).trim() : String(emp.position || emp.role || '').toLowerCase();
            if (pos.includes('doc cong') || pos.includes('quan doc') || pos.includes('foreman') || pos.includes('fm') || pos.includes('supervisor') || pos.includes('đốc') || pos.includes('quản')) {
                return 1; // Quản Đốc (FM)
            }
            if (pos.includes('nhom truong') || pos.includes('team leader') || pos.includes('leader') || pos.includes('tl') || pos.includes('truong') || pos.includes('trưởng')) {
                return 2; // Nhóm Trưởng (TL)
            }
            return 3; // Công Nhân (Worker)
        }

        function updateQrPrintPreview() {
            if (typeof employeeList === 'undefined') return;
            const selectedLine = document.getElementById('qrPrintLineSelect')?.value || '';
            const selectedDept = document.getElementById('qrPrintDeptSelect')?.value || '';
            const includeFm = document.getElementById('qrPrintIncludeFm')?.checked ?? true;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';

            let baseEmps = employeeList.filter(e => e && e.empId && !e.resigned);
            if (selectedLine) baseEmps = baseEmps.filter(e => e.line === selectedLine);

            let filtered = baseEmps;
            if (selectedDept) {
                // Bao gồm cả FM của Chuyền/Xưởng đó nếu tùy chọn Include FM được bật
                filtered = baseEmps.filter(e => e.department === selectedDept || (includeFm && _getEmpRankLevel(e) === 1));
            }

            if (!includeFm) {
                filtered = filtered.filter(e => _getEmpRankLevel(e) !== 1);
            }

            const fms = filtered.filter(e => _getEmpRankLevel(e) === 1);
            const tls = filtered.filter(e => _getEmpRankLevel(e) === 2);
            const workers = filtered.filter(e => _getEmpRankLevel(e) === 3);

            const totalEl = document.getElementById('qrPrintTotalCount');
            const previewEl = document.getElementById('qrPrintPreviewText');

            if (totalEl) totalEl.innerText = `${filtered.length} ${isEn ? 'cards / thẻ' : 'thẻ / cards'}`;
            if (previewEl) {
                const lineFormatted = _cleanLineName(selectedLine);
                const headerText = selectedLine && selectedDept
                    ? `LINE: ${lineFormatted} | BỘ PHẬN / DEPT: ${selectedDept}`
                    : (selectedLine ? `LINE: ${lineFormatted} (Tất cả bộ phận / All Depts)`
                        : (selectedDept ? `BỘ PHẬN / DEPT: ${selectedDept} (Tất cả chuyền / All Lines)`
                            : `TOÀN BỘ XƯỞNG / ENTIRE FACTORY`));

                previewEl.innerHTML = `
                    <p class="font-bold text-cyan-800 mb-1.5">📌 Đề mục in / Print Title: <span class="text-slate-900">${headerText}</span></p>
                    <div class="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border border-slate-200 text-center font-bold">
                        <div class="text-amber-600 border-r border-slate-100">
                            <p class="text-[10px] uppercase text-slate-400">Quản Đốc / Foreman (FM)</p>
                            <p class="text-sm">${includeFm ? fms.length : '0 (Ẩn / Hidden)'}</p>
                        </div>
                        <div class="text-blue-600 border-r border-slate-100">
                            <p class="text-[10px] uppercase text-slate-400">Nhóm Trưởng / Team Leader (TL)</p>
                            <p class="text-sm">${tls.length}</p>
                        </div>
                        <div class="text-slate-700">
                            <p class="text-[10px] uppercase text-slate-400">Công Nhân / Workers</p>
                            <p class="text-sm">${workers.length}</p>
                        </div>
                    </div>
                `;
            }
        }

        function _renderQrCardHtml(emp) {
            const empId = String(emp.empId || '');
            const name = String(emp.name || emp.fullname || empId);
            const dept = String(emp.department || emp.section || getEmployeeDeptDisplay(emp, true));
            const lineName = _cleanLineName(emp.line);
            const avatarSrc = emp.avatar || `${__avt(encodeURIComponent(name))}`;

            const rank = _getEmpRankLevel(emp);
            const posVi = String(emp.position || emp.role || 'Công Nhân');
            let posEn = 'Worker';
            if (rank === 1) posEn = 'Foreman';
            else if (rank === 2) posEn = 'Team Leader';
            else if (/qc|kiểm/i.test(posVi)) posEn = 'QC Inspector';
            const posBilingual = `${posVi} / ${posEn}`;

            const badgeClass = rank === 1 ? 'pos-fm' : (rank === 2 ? 'pos-tl' : 'pos-worker');

            // LUÔN cố định http://...:8088 — thẻ in ra để dán/phát cho nhân viên quét, không theo
            // giao thức trang admin đang xem lúc in (cùng lý do đã sửa ở employee-profile.js,
            // 2026-09-25).
            let baseUrl = "http://hub.example.com:8088/Acme_Knowledge/"; // dấu "/" cuối: tránh nginx 301 làm mất ?viewEmp
            const profileUrl = `${baseUrl}?q=Acme+Catamarans&viewEmp=${empId}&lang=${typeof currentLang !== 'undefined' ? currentLang : 'vi'}`;
            const qrUrl = `img/zalo-qr.jpg?d=${encodeURIComponent(profileUrl)}&margin=1`;

            return `
                <div class="card">
                    <img src="img/logo-acme-catamarans.png" class="card-logo" alt="Acme Logo">
                    <div class="avatar-container">
                        <img src="${avatarSrc}" class="avatar" onerror="this.src='${__avt(encodeURIComponent(name))}'">
                    </div>
                    <h3>${name}</h3>
                    <p class="id">ID: ${empId}</p>
                    <p class="pos-badge ${badgeClass}">${posBilingual}</p>
                    <p class="dept-line">
                        <b>Bộ phận / Dept:</b> ${dept}<br>
                        <b>Chuyền / Line:</b> ${lineName}
                    </p>
                    <img src="${qrUrl}" class="qr" alt="QR Code" />
                    <p class="hint">QUÉT ĐỂ XEM HỒ SƠ NĂNG LỰC<br>(SCAN TO VIEW SKILL PROFILE)</p>
                </div>
            `;
        }

        function executeQrPrint() {
            if (typeof employeeList === 'undefined') return;
            const selectedLine = document.getElementById('qrPrintLineSelect')?.value || '';
            const selectedDept = document.getElementById('qrPrintDeptSelect')?.value || '';
            const includeFm = document.getElementById('qrPrintIncludeFm')?.checked ?? true;
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';

            let baseEmps = employeeList.filter(e => e && e.empId && !e.resigned);
            if (selectedLine) baseEmps = baseEmps.filter(e => e.line === selectedLine);

            let filtered = baseEmps;
            if (selectedDept) {
                filtered = baseEmps.filter(e => e.department === selectedDept || (includeFm && _getEmpRankLevel(e) === 1));
            }
            if (!includeFm) {
                filtered = filtered.filter(e => _getEmpRankLevel(e) !== 1);
            }

            if (filtered.length === 0) {
                alert(isEn ? 'No employee matches the selected criteria / Không có nhân sự nào khớp để in.' : 'Không có nhân sự nào khớp với lựa chọn để in / No employee matches criteria.');
                return;
            }

            const lineFormatted = _cleanLineName(selectedLine);
            const headerTitle = selectedLine && selectedDept
                ? `LINE: ${lineFormatted} | BỘ PHẬN / DEPT: ${selectedDept}`
                : (selectedLine ? `LINE: ${lineFormatted} (Tất cả bộ phận / All Depts)`
                    : (selectedDept ? `BỘ PHẬN / DEPT: ${selectedDept} (Tất cả chuyền / All Lines)`
                        : `TOÀN BỘ XƯỞNG / ENTIRE FACTORY ACME MARINE`));

            let bodyContentHtml = '';

            const renderOrgChartForGroup = (fms, tls, workers) => {
                let html = '<div class="org-tree-container">';

                // Tầng 1: Quản Đốc / Foreman
                if (fms.length > 0) {
                    html += `
                        <div class="org-tier tier-fm">
                            <div class="role-title">👑 TẦNG 1: QUẢN ĐỐC / TIER 1: FOREMAN (${fms.length})</div>
                            <div class="tier-cards-wrapper justify-center">${fms.map(_renderQrCardHtml).join('')}</div>
                        </div>
                    `;
                    if (tls.length > 0 || workers.length > 0) {
                        html += `
                            <div class="tree-connector-wrapper">
                                <div class="tree-vert-line"></div>
                                <div class="tree-horiz-line"></div>
                            </div>
                        `;
                    }
                }

                // Tầng 2: Nhóm Trưởng / Team Leader
                if (tls.length > 0) {
                    html += `
                        <div class="org-tier tier-tl">
                            <div class="role-title">🏷️ TẦNG 2: NHÓM TRƯỞNG / TIER 2: TEAM LEADER (${tls.length})</div>
                            <div class="tier-cards-wrapper justify-center">${tls.map(_renderQrCardHtml).join('')}</div>
                        </div>
                    `;
                    if (workers.length > 0) {
                        html += `
                            <div class="tree-connector-wrapper">
                                <div class="tree-vert-line"></div>
                                <div class="tree-horiz-line"></div>
                            </div>
                        `;
                    }
                }

                // Tầng 3: Công Nhân / Workers
                if (workers.length > 0) {
                    html += `
                        <div class="org-tier tier-worker">
                            <div class="role-title">👷 TẦNG 3: CÔNG NHÂN / TIER 3: WORKERS (${workers.length})</div>
                            <div class="tier-cards-wrapper justify-center">${workers.map(_renderQrCardHtml).join('')}</div>
                        </div>
                    `;
                }

                html += '</div>';
                return html;
            };

            const sortEmps = (arr) => arr.sort((a, b) => {
                const deptA = String(a.department || '').toLowerCase();
                const deptB = String(b.department || '').toLowerCase();
                if (deptA < deptB) return -1;
                if (deptA > deptB) return 1;
                const nameA = String(a.empName || '').toLowerCase();
                const nameB = String(b.empName || '').toLowerCase();
                if (nameA < nameB) return -1;
                if (nameA > nameB) return 1;
                return 0;
            });

            if (!selectedDept && !selectedLine) {
                // In TOÀN XƯỞNG -> Chia theo từng Department
                const depts = [...new Set(filtered.map(e => e.department || 'Bộ Phận Khác'))].filter(Boolean).sort();
                depts.forEach(deptName => {
                    const deptEmps = filtered.filter(e => (e.department || 'Bộ Phận Khác') === deptName);
                    if (deptEmps.length === 0) return;

                    const fms = sortEmps(deptEmps.filter(e => _getEmpRankLevel(e) === 1));
                    const tls = sortEmps(deptEmps.filter(e => _getEmpRankLevel(e) === 2));
                    const workers = sortEmps(deptEmps.filter(e => _getEmpRankLevel(e) === 3));

                    bodyContentHtml += `
                        <div class="dept-section">
                            <div class="dept-title">🏗️ BỘ PHẬN / DEPT: ${deptName.toUpperCase()} (${deptEmps.length} nhân sự / staff)</div>
                            ${renderOrgChartForGroup(fms, tls, workers)}
                        </div>
                    `;
                });
            } else {
                // Đã chọn 1 Line CỤ THỂ hoặc 1 Bộ phận CỤ THỂ -> Gộp chung lại 1 khối duy nhất (Sơ đồ xuyên suốt)
                const fms = sortEmps(filtered.filter(e => _getEmpRankLevel(e) === 1));
                const tls = sortEmps(filtered.filter(e => _getEmpRankLevel(e) === 2));
                const workers = sortEmps(filtered.filter(e => _getEmpRankLevel(e) === 3));

                let sectionTitle = '';
                if (selectedDept && selectedLine) {
                    sectionTitle = `🏗️ LINE: ${lineFormatted} - BỘ PHẬN / DEPT: ${selectedDept.toUpperCase()} (${filtered.length} nhân sự / staff)`;
                } else if (selectedDept) {
                    sectionTitle = `🏗️ BỘ PHẬN / DEPT: ${selectedDept.toUpperCase()} (${filtered.length} nhân sự / staff)`;
                } else if (selectedLine) {
                    sectionTitle = `🏗️ TOÀN BỘ LINE / ENTIRE LINE: ${lineFormatted} (${filtered.length} nhân sự / staff)`;
                }

                bodyContentHtml += `
                    <div class="dept-section">
                        ${sectionTitle ? `<div class="dept-title">${sectionTitle}</div>` : ''}
                        ${renderOrgChartForGroup(fms, tls, workers)}
                    </div>
                `;
            }

            const printWindow = window.open('', '_blank');
            printWindow.document.write(`
                <html>
                <head>
                    <title>In Thẻ QR Sơ Đồ Tổ Chức - ${headerTitle}</title>
                    <style>
                        @media print { @page { margin: 0; } }
                        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 25px; background: #f8fafc; color: #1e293b; }
                        .header-banner { text-align: center; border-bottom: 3.5px solid #0055b8; padding-bottom: 16px; margin-bottom: 32px; background: #fff; padding: 20px; border-radius: 14px; box-shadow: 0 2px 10px rgba(0,0,0,0.04); }
                        .header-banner img.logo { height: 46px; margin-bottom: 10px; }
                        .header-banner h1 { font-size: 24px; font-weight: 950; color: #0055b8; margin: 0; text-transform: uppercase; letter-spacing: 0.5px; }
                        .header-banner h2 { font-size: 16px; font-weight: 800; color: #475569; margin: 4px 0 0 0; letter-spacing: 0.3px; }
                        .header-banner p { font-size: 15px; font-weight: 850; color: #0f172a; margin: 10px 0 0 0; background: #e0f2fe; display: inline-block; padding: 6px 18px; border-radius: 99px; border: 1.5px solid #38bdf8; }
                        
                        .dept-section { margin-bottom: 50px; background: #fff; padding: 24px; border-radius: 18px; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(0,0,0,0.03); }
                        .dept-title { font-size: 18px; font-weight: 900; background: #f1f5f9; border-left: 6px solid #0055b8; padding: 12px 18px; margin-bottom: 28px; color: #0f172a; text-transform: uppercase; border-radius: 0 10px 10px 0; display: flex; items-center; justify-content: space-between; }
                        
                        .org-tree-container { display: flex; flex-direction: column; align-items: center; width: 100%; }
                        .org-tier { width: 100%; display: flex; flex-direction: column; align-items: center; margin-bottom: 10px; }
                        .role-title { font-size: 15px; font-weight: 900; color: #0055b8; margin: 0 auto 18px auto; padding: 6px 20px; background: #f0fdf4; border: 1.5px solid #bbf7d0; border-radius: 99px; text-transform: uppercase; text-align: center; display: inline-block; box-shadow: 0 2px 6px rgba(0,0,0,0.03); }
                        .tier-fm .role-title { background: #fef3c7; border-color: #fde68a; color: #b45309; }
                        .tier-tl .role-title { background: #e0f2fe; border-color: #bae6fd; color: #0284c7; }
                        .tier-worker .role-title { background: #f1f5f9; border-color: #e2e8f0; color: #334155; }
                        
                        .tier-cards-wrapper { display: flex; flex-wrap: wrap; gap: 26px; width: 100%; }
                        .tier-cards-wrapper.justify-center { justify-content: center; }
                        
                        /* Đường line nối cây sơ đồ tổ chức (Org Tree Connectors) */
                        .tree-connector-wrapper { display: flex; flex-direction: column; align-items: center; width: 100%; margin: 12px 0 16px 0; }
                        .tree-vert-line { width: 4px; height: 32px; background: #0055b8; border-radius: 2px; }
                        .tree-horiz-line { width: 60%; height: 4px; background: #0055b8; border-radius: 2px; position: relative; }
                        .tree-horiz-line::before, .tree-horiz-line::after { content: ''; position: absolute; top: 0; width: 4px; height: 16px; background: #0055b8; }
                        .tree-horiz-line::before { left: 0; }
                        .tree-horiz-line::after { right: 0; }

                        .card { border: 3px solid #0055b8; padding: 18px 16px; text-align: center; border-radius: 16px; width: 280px; box-sizing: border-box; background: #fff; page-break-inside: avoid; break-inside: avoid; display: flex; flex-direction: column; align-items: center; justify-content: space-between; box-shadow: 0 4px 15px rgba(0,0,0,0.06); position: relative; }
                        .tier-fm .card { border-color: #d97706; background: #fffbeb; }
                        .tier-tl .card { border-color: #0284c7; background: #f0f9ff; }
                        .tier-worker .card { border-color: #475569; background: #fff; }
                        
                        .card .card-logo { height: 26px; margin-bottom: 12px; }
                        .card .avatar-container { margin: 0 auto 10px auto; width: 80px; height: 80px; border-radius: 50%; border: 3px solid #0ea5e9; padding: 2px; background: #fff; }
                        .card .avatar { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
                        .card h3 { margin: 0; font-size: 17px; color: #1e293b; text-transform: uppercase; font-weight: 900; line-height: 1.25; width: 100%; }
                        .card p.id { margin: 5px 0 0 0; font-size: 14px; font-weight: bold; color: #0055b8; }
                        .card p.pos-badge { margin: 6px 0 0 0; display: inline-block; padding: 3px 12px; border-radius: 99px; font-size: 11px; font-weight: 800; text-transform: uppercase; }
                        .card p.pos-fm { background: #fef3c7; color: #d97706; border: 1px solid #f59e0b; }
                        .card p.pos-tl { background: #e0f2fe; color: #0284c7; border: 1px solid #38bdf8; }
                        .card p.pos-worker { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
                        .card p.dept-line { margin: 6px 0 0 0; font-size: 12px; font-weight: 650; color: #334155; line-height: 1.45; }
                        
                        .card img.qr { width: 180px; height: 180px; margin: 12px 0; border: 1px solid #ddd; border-radius: 8px; padding: 5px; background: #fff; }
                        .card p.hint { font-size: 10px; margin: 0; font-weight: bold; color: #ef4444; background: #fef2f2; padding: 6px 8px; border-radius: 6px; border: 1px dashed #f87171; width: 100%; box-sizing: border-box; line-height: 1.35; }
                        
                        @media print {
                            body { padding: 0; background: #fff; }
                            .dept-section { border: none; box-shadow: none; padding: 0; margin-bottom: 30px; }
                            .tier-cards-wrapper { display: flex; flex-wrap: wrap; justify-content: center; gap: 20px; }
                            .card { border: 2.5px solid #000 !important; box-shadow: none; break-inside: avoid; page-break-inside: avoid; background: #fff !important; }
                            .card .avatar-container { border-color: #000; }
                            .header-banner { break-inside: avoid; page-break-inside: avoid; border-radius: 0; box-shadow: none; padding: 10px 0; }
                            .role-title { break-after: avoid; page-break-after: avoid; border: 1.5px solid #000 !important; background: #fff !important; color: #000 !important; }
                            .dept-title { break-after: avoid; page-break-after: avoid; }
                            .tree-vert-line, .tree-horiz-line, .tree-horiz-line::before, .tree-horiz-line::after { background: #000 !important; }
                        }
                    </style>
                </head>
                <body>
                    <div class="header-banner">
                        <img src="img/logo-acme-catamarans.png" class="logo" alt="Logo">
                        <h1>SƠ ĐỒ THẺ QR HỒ SƠ NĂNG LỰC</h1>
                        <h2>ORGANIZATIONAL HIERARCHY & COMPETENCY QR PROFILE CARDS</h2>
                        <p>📍 ${headerTitle}</p>
                    </div>
                    ${bodyContentHtml}
                </body>
                </html>
            `);
            printWindow.document.close();
            setTimeout(() => {
                printWindow.print();
            }, 1200);
        }
        // ==========================================
        // TÍNH NĂNG TỰ ĐĂNG KÝ TÀI KHOẢN MANAGER
        // ==========================================
        function openRegisterModal() {
            closeAdminLoginModal(); // Đóng bảng login
            document.getElementById('registerManagerModal').classList.remove('hidden');
            lucide.createIcons();
        }

        function closeRegisterModal() {
            document.getElementById('registerManagerModal').classList.add('hidden');
            // Mở lại bảng login
            document.getElementById('adminLoginModal').classList.remove('hidden');
        }

        function toggleRegForeign() {
            const f = document.getElementById('regForeign').checked;
            document.getElementById('regEmpBox').classList.toggle('hidden', f);
            if (f) document.getElementById('regEmp').value = '';
        }

        // Con mắt hiện/ẩn mật khẩu cho ô đăng nhập + đăng ký
        function addPasswordEye(id) {
            const inp = document.getElementById(id);
            if (!inp || inp.dataset.eye) return;
            inp.dataset.eye = '1';
            const w = document.createElement('div'); w.style.position = 'relative';
            inp.parentNode.insertBefore(w, inp); w.appendChild(inp); inp.style.paddingRight = '42px';
            const on = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
            const off = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.9 10.9 0 0 1 12 19c-7 0-11-7-11-7a19.8 19.8 0 0 1 5.06-5.94M9.9 4.24A10.9 10.9 0 0 1 12 4c7 0 11 7 11 7a19.9 19.9 0 0 1-3.17 4.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/></svg>';
            const b = document.createElement('button'); b.type = 'button'; b.innerHTML = on;
            b.style.cssText = 'position:absolute;right:6px;top:50%;transform:translateY(-50%);width:32px;height:32px;display:grid;place-items:center;background:none;border:0;color:#64748b;cursor:pointer';
            const lbl = () => (currentLang === 'vi' ? (inp.type === 'password' ? 'Hiện mật khẩu' : 'Ẩn mật khẩu') : (inp.type === 'password' ? 'Show password' : 'Hide password'));
            b.title = b.ariaLabel = lbl();
            b.addEventListener('click', () => { inp.type = inp.type === 'password' ? 'text' : 'password'; b.innerHTML = inp.type === 'password' ? on : off; b.title = b.ariaLabel = lbl(); inp.focus(); });
            w.appendChild(b);
        }
        document.addEventListener('DOMContentLoaded', () => { addPasswordEye('regPass'); addPasswordEye('adminPass'); });

        async function submitRegisterRequest() {
            const foreign = document.getElementById('regForeign').checked; // quản lý nước ngoài: không MSNV, server đối chiếu danh sách tên
            const empId = foreign ? '' : document.getElementById('regEmp').value.trim();
            const name = document.getElementById('regName').value.trim();
            const dept = document.getElementById('regDept').value.trim();
            const reqId = document.getElementById('regId').value.trim();
            const rawPass = document.getElementById('regPass').value.trim();
            const vi = currentLang === 'vi';

            if ((!foreign && !empId) || !name || !dept || !reqId || !rawPass) {
                alert(vi ? 'Vui lòng điền đầy đủ thông tin (kể cả mã nhân viên) và mật khẩu!' : 'Please fill all fields including employee ID and password!');
                return;
            }
            if (!/^[A-Za-z0-9._-]{3,30}$/.test(reqId)) {
                alert(vi ? 'ID chỉ gồm chữ, số, dấu . _ - (3–30 ký tự).' : 'ID may only contain letters, digits and . _ - (3–30 characters).');
                return;
            }

            const btn = document.getElementById('btnSubmitRegister');
            const originHtml = btn.innerHTML;
            btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> <span data-vi="Đang tạo tài khoản..." data-en="Creating account...">Đang tạo tài khoản...</span>`;
            btn.disabled = true;
            lucide.createIcons();

            // SERVER tự kiểm tra: mã nhân viên + họ tên phải khớp danh sách nhân sự công ty (chỉ nhân viên mới tự tạo được tài khoản),
            // chặn trùng ID, rồi thêm ĐÚNG 1 tài khoản (quyền "Quản lý Xưởng"). Trước đây trang tự lưu cả bộ dữ liệu — không còn chạy
            // được khi chưa đăng nhập. Tài khoản dùng chung với trang Design Hub.
            const hashedPass = await hashPassword(rawPass);
            let outcome = null, errMsg = null;
            const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls('acme-register') : [];
            for (const url of urls) {
                try {
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: reqId, passwordHash: hashedPass, name, dept, empId })
                    });
                    if (res.ok) { outcome = await res.json(); break; }
                    let detail = null;
                    try { const b = await res.json(); detail = b && b.detail; } catch (e) { }
                    errMsg = (typeof detail === 'string') ? detail : (res.status === 429 ? (vi ? 'Thao tác quá nhiều lần, vui lòng thử lại sau.' : 'Too many attempts, please try again later.') : null);
                    if (res.status >= 400 && res.status < 500) break; // lỗi do dữ liệu nhập — không thử URL dự phòng
                } catch (e) { /* thử URL dự phòng kế tiếp */ }
            }

            btn.innerHTML = originHtml;
            btn.disabled = false;

            if (outcome) {
                if (typeof sendSystemLogAlert === 'function') { /* server đã báo Super Admin qua Telegram */ }
                // Tải lại dữ liệu mới nhất (có tài khoản vừa tạo + dataVersion mới) để lần lưu sau không bị xung đột/ghi đè
                if (typeof fetchDatabaseFromCloud === 'function') { try { await fetchDatabaseFromCloud(); } catch (e) { } }
                document.getElementById('regEmp').value = '';
                document.getElementById('regForeign').checked = false; toggleRegForeign();
                document.getElementById('regName').value = '';
                document.getElementById('regDept').value = '';
                document.getElementById('regId').value = '';
                document.getElementById('regPass').value = '';
                closeRegisterModal();

                // Đăng nhập luôn ngay tại chỗ (loginTarget giữ nguyên hành động người dùng định làm, VD 'factory-toggle')
                document.getElementById('adminId').value = reqId;
                document.getElementById('adminPass').value = rawPass;
                if (typeof verifyAdmin === 'function') {
                    await verifyAdmin();
                }
                document.getElementById('adminPass').value = '';
            } else {
                alert('❌ ' + (errMsg || (vi ? 'Tạo tài khoản thất bại. Vui lòng thử lại!' : 'Failed to create account. Please try again!')));
            }
        }
        // ==========================================
        function showQrLanguageSelector(empId) {
            const modal = document.getElementById('qrLangSelectModal');
            modal.classList.remove('hidden');

            // Người dùng chọn Tiếng Việt
            document.getElementById('btnSelectVi').onclick = function () {
                setUiLanguage('vi'); // Đổi ngôn ngữ hệ thống
                modal.classList.add('hidden'); // Tắt bảng chọn
                openEmployeeDetailModal(empId); // Mở hồ sơ
            };

            // Người dùng chọn Tiếng Anh
            document.getElementById('btnSelectEn').onclick = function () {
                setUiLanguage('en');
                modal.classList.add('hidden');
                openEmployeeDetailModal(empId);
            };

            // Người dùng chọn Türkçe
            const btnTr = document.getElementById('btnSelectTr');
            if (btnTr) btnTr.onclick = function () {
                setUiLanguage('tr');
                modal.classList.add('hidden');
                openEmployeeDetailModal(empId);
            };
            lucide.createIcons();
        }
        // ==================== HAM FULLSCREEN MODAL TÀI LIỆU ====================
        function toggleDocumentModalFullscreen(event) {
            if (event) {
                event.preventDefault();
                event.stopPropagation();
            }
            const modal = document.getElementById('documentIframeModal');
            const container = document.getElementById('documentModalContainer');
            const icon = document.getElementById('btnDocFsIcon');
            const text = document.getElementById('btnDocFsText');
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';

            if (!window._isDocumentFullscreen) {
                // Phóng to
                window._isDocumentFullscreen = true;
                if (modal) {
                    modal.classList.remove('p-4');
                    modal.classList.add('p-0');
                }
                if (container) {
                    container.classList.remove('md:w-[70%]', 'h-[85vh]', 'rounded-2xl');
                    container.classList.add('w-full', 'h-full', 'rounded-none');
                }
                if (icon) icon.setAttribute('data-lucide', 'minimize-2');
                if (text) text.innerText = isEn ? 'Exit Fullscreen' : 'Thu Nhỏ';
            } else {
                // Thu nhỏ
                resetDocumentModalFullscreen();
            }
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        function resetDocumentModalFullscreen() {
            window._isDocumentFullscreen = false;
            const modal = document.getElementById('documentIframeModal');
            const container = document.getElementById('documentModalContainer');
            const icon = document.getElementById('btnDocFsIcon');
            const text = document.getElementById('btnDocFsText');
            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';

            if (modal) {
                modal.classList.add('p-4');
                modal.classList.remove('p-0');
            }
            if (container) {
                container.classList.add('md:w-[70%]', 'h-[85vh]', 'rounded-2xl');
                container.classList.remove('w-full', 'h-full', 'rounded-none');
            }
            if (icon) icon.setAttribute('data-lucide', 'maximize-2');
            if (text) text.innerText = isEn ? 'Fullscreen' : 'Toàn Màn Hình';
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }

        // ==================== HÀM MỞ/ĐÓNG MODAL TÀI LIỆU (ĐÃ SỬA LỖI & NÂNG CẤP) ====================
        function openDocumentModal(url, customDocName = null, actionType = "VIEW_DOC") {
            let finalUrl = url;
            // Nếu url là # hoặc không phải link hợp lệ (chỉ là tên mã procedure), thử tra cứu trong pdfFiles và allResources
            if (!finalUrl || finalUrl === '#' || finalUrl === 'undefined' || (!finalUrl.includes('/') && !finalUrl.includes('.') && !finalUrl.includes('http') && !finalUrl.includes('file:'))) {
                const searchName = String(customDocName || url || '').trim().toLowerCase();
                if (typeof pdfFiles !== 'undefined' && Array.isArray(pdfFiles)) {
                    const found = pdfFiles.find(f => f && (
                        String(f.code || '').toLowerCase() === searchName ||
                        String(f.vi || '').toLowerCase() === searchName ||
                        String(f.en || '').toLowerCase() === searchName ||
                        (f.code && searchName.includes(String(f.code).toLowerCase())) ||
                        (f.vi && searchName.includes(String(f.vi).toLowerCase())) ||
                        (f.en && searchName.includes(String(f.en).toLowerCase()))
                    ));
                    if (found && (found.path || found.url || found.link)) {
                        finalUrl = found.path || found.url || found.link;
                    }
                }
            }

            let docName = customDocName || (finalUrl && finalUrl !== '#' ? finalUrl.split('/').pop().split('?')[0] : "Tài liệu");
            trackAcmeAction(actionType, docName);

            // WI do hệ thống Yêu cầu WI công bố (link .../wi/#pdf=MÃ): cần đăng nhập Microsoft 365 nên không nhúng được trong khung → mở NGAY trong trang này (màn hình xưởng không có tab mới); nút Đóng quay lại đây
            if (finalUrl && /\/wi\/#pdf=/i.test(finalUrl)) { window.location.href = finalUrl + '&BACK=1'; return; }

            const modal = document.getElementById('documentIframeModal');
            const iframe = document.getElementById('docIframe');
            const loader = document.getElementById('iframeLoader');
            const fallbackUI = document.getElementById('notebookFallback');
            const btnOpenNotebook = document.getElementById('btnOpenNotebook');
            const ytWarning = document.getElementById('youtubeWarning');

            if (typeof resetDocumentModalFullscreen === 'function') resetDocumentModalFullscreen();
            modal.classList.remove('hidden');

            // Tạo mã QR động từ URL để công nhân quét xem trên điện thoại cá nhân
            const _docQR = document.getElementById('docModalQR');
            if (_docQR) {
                const _docQrUrl = buildQrTrackUrl((finalUrl && finalUrl !== '#' ? finalUrl : window.location.href), actionType, docName);
                _docQR.src = 'img/zalo-qr.jpg?d=' + encodeURIComponent(_docQrUrl) + '&margin=2';
                _docQR.dataset.copyUrl = _docQrUrl;
            }

            // Nếu không có link file hợp lệ (chỉ có tên procedure mà chưa có file đính kèm)
            if (!finalUrl || finalUrl === '#' || finalUrl === 'undefined' || (!finalUrl.includes('/') && !finalUrl.includes('.') && !finalUrl.includes('http') && !finalUrl.includes('file:'))) {
                iframe.classList.add('hidden');
                loader.classList.add('hidden');
                if (ytWarning) ytWarning.classList.add('hidden');
                fallbackUI.classList.remove('hidden');
                fallbackUI.innerHTML = `
                    <div class="text-center p-8 max-w-md mx-auto space-y-4">
                        <div class="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600 shadow-inner">
                            <i data-lucide="file-question" class="w-8 h-8"></i>
                        </div>
                        <h3 class="text-lg font-black text-slate-800">${docName}</h3>
                        <p class="text-xs md:text-sm text-slate-600 leading-relaxed">
                            ${typeof currentLang !== 'undefined' && currentLang === 'en'
                        ? 'No PDF/document link attached to this procedure yet. Please contact Super Admin or Factory Manager to upload and attach the document!'
                        : 'Tài liệu này hiện chưa được đính kèm đường dẫn file PDF/Word. Vui lòng liên hệ Quản lý xưởng hoặc Super Admin để cập nhật link tài liệu vào hệ thống!'}
                        </p>
                    </div>
                `;
                const qrWrapper = document.getElementById('docModalQrHeaderWrapper');
                if (qrWrapper) qrWrapper.classList.add('hidden');
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }

            // SharePoint embed.aspx links are embeddable directly in iframe
            const isSharePointEmbed = finalUrl.toLowerCase().includes('sharepoint.com') &&
                (finalUrl.toLowerCase().includes('embed.aspx') || finalUrl.toLowerCase().includes('embedupload'));

            const blockedDomains = ['notebooklm.google.com', 'onedrive.live.com', 'microsoftonline.com'];
            // SharePoint non-embed links are also blocked (but embed.aspx ones are allowed)
            const isNonEmbedSharePoint = finalUrl.toLowerCase().includes('sharepoint.com') && !isSharePointEmbed;
            const isBlockedDomain = blockedDomains.some(domain => finalUrl.toLowerCase().includes(domain)) || isNonEmbedSharePoint;

            if (isBlockedDomain && !isSharePointEmbed) {
                iframe.classList.add('hidden');
                iframe.src = '';
                loader.classList.add('hidden');
                if (ytWarning) ytWarning.classList.add('hidden');
                const qrWrapper = document.getElementById('docModalQrHeaderWrapper');
                if (qrWrapper) qrWrapper.classList.add('hidden');

                const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
                const _docQrUrl = typeof buildQrTrackUrl === 'function' ? buildQrTrackUrl((finalUrl && finalUrl !== '#' ? finalUrl : window.location.href), actionType, docName) : (finalUrl && finalUrl !== '#' ? finalUrl : window.location.href);
                const qrImgUrl = 'img/zalo-qr.jpg?d=' + encodeURIComponent(_docQrUrl) + '&margin=2';

                const isNotebook = finalUrl.includes('notebooklm.google.com');
                const iconName = isNotebook ? 'bot' : 'external-link';

                // TỰ ĐỘNG MỞ POPUP NGAY (không cần người dùng bấm chọn)
                setTimeout(() => {
                    if (typeof openExternalKioskPopup === 'function') {
                        openExternalKioskPopup(finalUrl);
                    }
                }, 300);

                // Hiển thị modal gọn: thông báo đã mở popup + QR để xem trên ĐT
                fallbackUI.innerHTML = `
                    <div class="flex flex-col items-center justify-center h-full p-6 gap-5 max-w-sm mx-auto text-center">
                        
                        <!-- Status: đang mở popup -->
                        <div class="flex flex-col items-center gap-2">
                            <div class="w-14 h-14 rounded-full flex items-center justify-center shadow-lg"
                                 style="background: linear-gradient(135deg,#6366f1,#8b5cf6);">
                                <i data-lucide="${iconName}" class="w-7 h-7 text-white ${isNotebook ? 'animate-bounce' : ''}"></i>
                            </div>
                            <h3 class="text-base font-black text-slate-800 leading-tight">${docName}</h3>
                            <div class="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-full">
                                <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
                                <span class="text-[11px] font-bold text-emerald-700">
                                    ${isEn ? 'Opening in popup window...' : 'Đang mở cửa sổ tài liệu...'}
                                </span>
                            </div>
                        </div>

                        <!-- Divider -->
                        <div class="w-full flex items-center gap-3">
                            <div class="flex-1 h-px bg-slate-200"></div>
                            <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                ${isEn ? 'Or scan to view on phone' : 'Hoặc quét để xem trên ĐT'}
                            </span>
                            <div class="flex-1 h-px bg-slate-200"></div>
                        </div>

                        <!-- QR Code -->
                        <div class="flex flex-col items-center gap-2">
                            <div class="bg-white p-2.5 rounded-2xl border-2 border-slate-200 shadow-md">
                                <img src="${qrImgUrl}" alt="QR" class="w-40 h-40 rounded-lg object-contain">
                            </div>
                            <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                                <i data-lucide="smartphone" class="w-3.5 h-3.5 text-emerald-500 animate-pulse"></i>
                                ${isEn ? 'Scan with Camera / Zalo' : 'Quét bằng Camera / Zalo'}
                            </div>
                        </div>

                        <!-- Re-open popup button -->
                        <button id="btnReopenPopup"
                            onclick="openExternalKioskPopup(decodeURIComponent('${encodeURIComponent(finalUrl)}'))"
                            class="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white transition shadow-md"
                            style="background: linear-gradient(135deg,#6366f1,#8b5cf6);">
                            <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                            ${isEn ? 'Re-open Popup Window' : 'Mở Lại Cửa Sổ'}
                        </button>

                        <p class="text-[10px] text-slate-400 italic">
                            ${isEn ? '💡 Press [X] button above to close this view.' : '💡 Bấm nút [X] phía trên để đóng khung này.'}
                        </p>
                    </div>
                `;
                fallbackUI.classList.remove('hidden');
                if (typeof lucide !== 'undefined') lucide.createIcons();
            } else {
                fallbackUI.classList.add('hidden');
                iframe.classList.remove('hidden');
                loader.classList.remove('hidden');
                const qrWrapper = document.getElementById('docModalQrHeaderWrapper');
                if (qrWrapper) qrWrapper.classList.remove('hidden');

                if (finalUrl.includes('youtube.com') || finalUrl.includes('youtube-nocookie.com') || finalUrl.includes('youtu.be')) {
                    if (ytWarning) ytWarning.classList.remove('hidden');

                    finalUrl = finalUrl.replace('autoplay=1', 'autoplay=0');
                    if (finalUrl.includes('?')) {
                        finalUrl += '&origin=https://example.com';
                    } else {
                        finalUrl += '?origin=https://example.com';
                    }
                } else {
                    if (ytWarning) ytWarning.classList.add('hidden');
                }

                iframe.src = finalUrl;
            }

            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
        // Mở trang MES trong cửa sổ popup (hub.example.com) để tổ trưởng chọn task điểm danh ngay tại kiosk xưởng.
        // Dùng window.open (không nhúng iframe) vì MES có thể chuyển sang trang đăng nhập — trang đăng nhập không cho nhúng khung.
        // Bấm lại nút khi popup đang mở thì chỉ đưa popup lên trước (không mở trùng).
        function openMesPopup() {
            // MES chạy ở tên miền riêng hub.example.com (đường dẫn /mes). Không dùng window.location.origin: trên cổng https của
            // hub.example.com, /mes là trang khác (404). ?kiosk=1 -> trang đăng nhập MES tự bật bàn phím ảo cho màn kiosk.
            const url = '../mes-hub/';
            const w = Math.min(1280, Math.floor(window.screen.width * 0.92));
            const h = Math.min(860, Math.floor(window.screen.height * 0.92));
            const left = Math.floor((window.screen.width - w) / 2);
            const top = Math.floor((window.screen.height - h) / 2);
            let pop = window.open(url, 'AcmeMES', `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
            if (!pop) pop = window.open(url, '_blank');
            if (pop) { try { pop.focus(); } catch (e) { } }
            else alert(currentLang === 'vi' ? 'Trình duyệt đang chặn cửa sổ popup. Hãy cho phép popup cho trang này rồi bấm lại.' : 'The browser blocked the popup window. Please allow popups for this page and try again.');
            if (typeof trackAcmeAction === 'function') trackAcmeAction('OPEN_MES', 'MES Attendance popup');
        }

        function openExternalKioskPopup(url) {
            if (!url || url === '#' || url === 'undefined') return;
            const w = Math.min(1366, Math.floor(window.screen.width * 0.88));
            const h = Math.min(850, Math.floor(window.screen.height * 0.88));
            const left = Math.floor((window.screen.width - w) / 2);
            const top = Math.floor((window.screen.height - h) / 2);

            const popupName = 'AcmeExternalDoc_Singleton';
            let popup = window.open(url, popupName, `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes,status=yes,toolbar=yes,menubar=no,location=yes`);

            if (!popup) {
                popup = window.open(url, popupName);
            }

            if (popup) {
                window._kioskPopupActive = true;
                window._lastKioskUrl = url;
                window.acmeExternalPopup = popup;
                try { popup.focus(); } catch (e) { }

                const popupOpenTime = Date.now();
                // Theo dõi khi người dùng tự đóng popup
                if (window._kioskPopupTimer) clearInterval(window._kioskPopupTimer);
                window._kioskPopupTimer = setInterval(() => {
                    if (window.acmeExternalPopup && window.acmeExternalPopup.closed) {
                        // Bỏ qua nếu popup vừa mở chưa được 3 giây (tránh lỗi COOP của Google tự động đánh dấu closed=true)
                        if (Date.now() - popupOpenTime < 3000) return;

                        clearInterval(window._kioskPopupTimer);
                        window._kioskPopupActive = false;
                        if (window._notebookCountdownInterval) clearInterval(window._notebookCountdownInterval);
                        if (window._notebookAutoCloseTimer) clearTimeout(window._notebookAutoCloseTimer);
                        // Ẩn thanh đếm ngược khi popup đã đóng thủ công
                        const banner = document.getElementById('notebookCountdownBanner');
                        if (banner) banner.classList.add('hidden');
                    }
                }, 500);

                // === BỘ ĐẾM NGƯỢC 15 PHÚT TỰ ĐỘNG ĐÓNG POPUP ===
                // Mỗi lần mở popup mới, reset countdown về 15 phút
                if (window._notebookAutoCloseTimer) clearTimeout(window._notebookAutoCloseTimer);
                if (window._notebookCountdownInterval) clearInterval(window._notebookCountdownInterval);

                const AUTO_CLOSE_MS = 15 * 60 * 1000; // 15 phút
                let remainingMs = AUTO_CLOSE_MS;

                // Thêm hàm global để đóng nhanh
                window.closeNotebookPopupNow = function () {
                    try {
                        if (window.acmeExternalPopup && !window.acmeExternalPopup.closed) {
                            window.acmeExternalPopup.close();
                        }
                    } catch (e) { }
                    if (window._notebookCountdownInterval) clearInterval(window._notebookCountdownInterval);
                    if (window._notebookAutoCloseTimer) clearTimeout(window._notebookAutoCloseTimer);
                    const banner = document.getElementById('notebookCountdownBanner');
                    if (banner) banner.classList.add('hidden');
                };

                // Hiển thị / cập nhật thanh đếm ngược trong trang chính
                const updateCountdownBanner = () => {
                    let banner = document.getElementById('notebookCountdownBanner');
                    if (!banner) return;
                    const mins = Math.floor(remainingMs / 60000);
                    const secs = Math.floor((remainingMs % 60000) / 1000);
                    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                    const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
                    banner.classList.remove('hidden');
                    banner.innerHTML = `
                        <div class="flex items-center justify-center gap-2 text-[11px] font-bold text-amber-800">
                            <i data-lucide="timer" class="w-3.5 h-3.5 text-amber-600"></i>
                            <span>${isEn ? 'Popup auto-closes in' : 'Cửa sổ AI tự đóng sau'} <span class="text-red-600 font-black">${timeStr}</span></span>
                            <button onclick="window.closeNotebookPopupNow()" class="ml-2 bg-amber-600 hover:bg-amber-700 text-white px-2 py-0.5 rounded text-[10px] font-bold transition">${isEn ? 'Close Now' : 'Đóng Ngay'}</button>
                        </div>
                    `;
                    if (typeof lucide !== 'undefined') lucide.createIcons();
                };

                window._notebookCountdownInterval = setInterval(() => {
                    remainingMs -= 1000;
                    if (remainingMs <= 0) {
                        clearInterval(window._notebookCountdownInterval);
                        return;
                    }
                    updateCountdownBanner();
                }, 1000);

                updateCountdownBanner(); // Hiển thị ngay lập tức

                window._notebookAutoCloseTimer = setTimeout(() => {
                    clearInterval(window._notebookCountdownInterval);
                    // Đóng popup NotebookLM
                    try {
                        if (window.acmeExternalPopup && !window.acmeExternalPopup.closed) {
                            window.acmeExternalPopup.close();
                        }
                    } catch (e) { }
                    window._kioskPopupActive = false;
                    // Ẩn banner đếm ngược
                    const banner = document.getElementById('notebookCountdownBanner');
                    if (banner) banner.classList.add('hidden');
                }, AUTO_CLOSE_MS);
            }
        }

        function showKioskPopupBlockerOverlay() {
            let existingToast = document.getElementById('kioskPopupToast');
            if (existingToast) return;

            const toast = document.createElement('div');
            toast.id = 'kioskPopupToast';
            toast.style.position = 'fixed';
            toast.style.bottom = '40px';
            toast.style.left = '50%';
            toast.style.transform = 'translateX(-50%) translateY(20px)';
            toast.style.opacity = '0';
            toast.style.zIndex = '9999999';
            toast.style.backgroundColor = 'rgba(15, 23, 42, 0.9)';
            toast.style.color = 'white';
            toast.style.padding = '12px 24px';
            toast.style.borderRadius = '30px';
            toast.style.boxShadow = '0 10px 25px rgba(245, 158, 11, 0.3)';
            toast.style.display = 'flex';
            toast.style.alignItems = 'center';
            toast.style.gap = '12px';
            toast.style.fontSize = '14px';
            toast.style.fontWeight = 'bold';
            toast.style.pointerEvents = 'none';
            toast.style.transition = 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';

            const isEn = typeof currentLang !== 'undefined' && currentLang === 'en';
            toast.innerHTML = `
                <i data-lucide="info" class="w-5 h-5 text-amber-400"></i>
                <span>${isEn ? 'Popup window is open! Please click [X] on the top right to close.' : 'Đang mở cửa sổ Popup! Vui lòng ấn nút [X] ở góc trên cùng để đóng.'}</span>
            `;

            document.body.appendChild(toast);
            if (typeof lucide !== 'undefined') lucide.createIcons({ root: toast });

            // Bring the popup back to front if it's hidden behind
            if (window.acmeExternalPopup && !window.acmeExternalPopup.closed) {
                try { window.acmeExternalPopup.focus(); } catch (e) { }
            }

            // Trigger animation in
            setTimeout(() => {
                toast.style.opacity = '1';
                toast.style.transform = 'translateX(-50%) translateY(0)';
            }, 10);

            // Auto hide after 3.5 seconds
            setTimeout(() => {
                if (document.body.contains(toast)) {
                    toast.style.opacity = '0';
                    toast.style.transform = 'translateX(-50%) translateY(20px)';
                    setTimeout(() => {
                        if (document.body.contains(toast)) document.body.removeChild(toast);
                    }, 300);
                }
            }, 3500);
        }

        function closeDocumentModal(event) {
            // N?u click ra ngoi vng n?n den (event.target === currentTarget)
            if (event && event.target === event.currentTarget) {
                // Ki?m tra n?u c popup bn ngoi dang m? th KHNG DU?C T?T MODAL M CH? HI?N THNG BO
                if (window._kioskPopupActive || (window.acmeExternalPopup && !window.acmeExternalPopup.closed)) {
                    if (typeof showKioskPopupBlockerOverlay === 'function') {
                        showKioskPopupBlockerOverlay();
                    }
                    return; // Ch?n vi?c dng modal
                }
            }

            // N?u ngu?i dng ?n nt [X] (event l undefined) HO?C click n?n den (v khng b? ch?n ? trn)
            if (!event || event.target === event.currentTarget) {
                // DNG POPUP EXTERNAL N?U CN M? (Khi ?n X trn modal)
                if (window.acmeExternalPopup && !window.acmeExternalPopup.closed) {
                    try { window.acmeExternalPopup.close(); } catch (e) { }
                }

                window._kioskPopupActive = false;
                if (window._kioskPopupTimer) clearInterval(window._kioskPopupTimer);

                if (typeof resetDocumentModalFullscreen === 'function') resetDocumentModalFullscreen();
                const dropdown = document.getElementById('docModalQrDropdown');
                if (dropdown) dropdown.classList.remove('!opacity-100', '!visible');
                document.getElementById('documentIframeModal').classList.add('hidden');
                document.getElementById('docIframe').src = '';

                const fallback = document.getElementById('notebookFallback');
                if (fallback) fallback.classList.add('hidden');

                const ytWarning = document.getElementById('youtubeWarning');
                if (ytWarning) ytWarning.classList.add('hidden');
            }
        }
    
