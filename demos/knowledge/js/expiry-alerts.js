/**
 * js/expiry-alerts.js
 * Daily scan for certifications nearing/past expiry; sends Telegram + email notifications to line managers and super admin.
 * Part of the Acme Knowledge Portal — split from the original monolithic index.html.
 */
        // =========================================================
        // HÀM TỰ ĐỘNG QUÉT VÀ GỬI CẢNH BÁO HẾT HẠN (TELEGRAM & GOOGLE SCRIPT EMAIL)
        // =========================================================
        function checkAndSendExpiryAlerts() {
            // 1. Lấy ngày hôm nay (VD: 25/10/2026)
            const todayStr = new Date().toLocaleDateString('en-GB');

            // 2. CHỐT CHẶN SPAM TOÀN CẦU: Nếu Database ghi nhận hôm nay đã gửi rồi thì DỪNG LẠI NGAY
            if (globalLastAlertDate === todayStr) {
                console.log("Hệ thống đã gửi cảnh báo hôm nay. Đã bỏ qua để chống Spam.");
                return;
            }

            let newAlerts = [];
            const standardSkills = [
                { k: 'lamination', d: 'lamDate', name: 'Lamination' }, { k: 'gelcoat', d: 'gelDate', name: 'Gelcoat' },
                { k: 'bonding', d: 'bonDate', name: 'Bonding' }, { k: 'assembly', d: 'assDate', name: 'Assembly' },
                { k: 'fitout', d: 'fitDate', name: 'FitOut' }, { k: 'timber', d: 'timDate', name: 'Timber' },
                { k: 'plumbing', d: 'pluDate', name: 'Plumbing' }, { k: 'fabric', d: 'fabDate', name: 'Fabric' },
                { k: 'maintenance', d: 'maiDate', name: 'Maintenance' }
            ];

            employeeList.forEach(emp => {
                if (emp.resigned) return;
                let skillsToCheck = [];
                standardSkills.forEach(sk => skillsToCheck.push({ val: emp[sk.k], date: emp[sk.d], name: sk.name }));

                if (emp.customSkills && Array.isArray(emp.customSkills)) {
                    emp.customSkills.forEach(cs => skillsToCheck.push({ val: cs.val, date: cs.date, name: cs.label }));
                }

                skillsToCheck.forEach(sk => {
                    let isPass = false;
                    if (typeof sk.val === 'object' && sk.val !== null) {
                        isPass = ((sk.val.theory + sk.val.practice) / 2) >= 5;
                    } else {
                        isPass = (sk.val === 'PASS' || sk.val === 'MASTER' || sk.val === 'ASSISTANT');
                    }

                    if (isPass && sk.date && sk.date !== 'N/A') {
                        const info = getSkillExpiryInfo(sk.date);

                        // Lấy chứng chỉ CÒN HẠN TỪ 0 ĐẾN 7 NGÀY
                        if (info && info.days >= 0 && info.days <= 7) {
                            newAlerts.push({
                                empName: emp.name, empId: emp.empId, dept: getEmployeeDeptDisplay(emp, true),
                                line: emp.line || 'Chưa phân chuyền', // <--- THÊM DÒNG NÀY
                                skillName: sk.name, daysLeft: info.days, expiryDate: sk.date
                            });
                        }
                    }
                });
            });

            // 3. Nếu có người sắp hết hạn thì gửi, và cập nhật ngày lên Cloud
            if (newAlerts.length > 0) {
                sendExpiryNotifications(newAlerts);

                // Cập nhật ngày và đồng bộ lên máy chủ để báo cho các máy khác
                globalLastAlertDate = todayStr;
                syncDatabaseToCloud();
            } else {
                // Nếu quét không có ai hết hạn, cũng đánh dấu là hôm nay đã kiểm tra rồi
                globalLastAlertDate = todayStr;
                syncDatabaseToCloud();
            }
        }

        async function sendExpiryNotifications(alerts) {
            if (!alerts || alerts.length === 0) return;

            // ==========================================
            // 1. KHOÁ LUỒNG NGAY LẬP TỨC (SỬA LỖI GỬI NHIỀU LẦN)
            // ==========================================
            const todayStr = new Date().toISOString().split('T')[0]; // Chuẩn định dạng YYYY-MM-DD
            const lastSentDate = localStorage.getItem('lastExpiryAlertDate');

            if (lastSentDate === todayStr) {
                console.log("✅ Alert sent today. Blocking duplicate.");
                return;
            }
            // LƯU NGAY LẬP TỨC! Vừa gọi hàm là lưu luôn để chặn các lệnh F5 tiếp theo
            localStorage.setItem('lastExpiryAlertDate', todayStr);

            const sendToProxy = async (payload, typeName) => {
                try {
                    await fetch(GAS_WEB_APP_URL, {
                        method: 'POST',
                        mode: 'no-cors',
                        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                        body: JSON.stringify(payload)
                    });
                    console.log(`Successfully dispatched [${typeName}] command`);
                    await new Promise(resolve => setTimeout(resolve, 2000));
                } catch (e) {
                    console.log(`Error sending [${typeName}]:`, e);
                }
            };

            // ==========================================
            // 2. BẮN TELEGRAM (Dịch sang Tiếng Anh)
            // ==========================================
            let teleMessage = `🚨 ALERT: CERTIFICATIONS EXPIRING SOON 🚨\n\n`;
            teleMessage += `The system has recorded the following personnel with expired or soon-to-expire skill certifications:\n\n`;

            alerts.forEach((alert, index) => {
                let statusText = alert.daysLeft < 0 ? `EXPIRED ${Math.abs(alert.daysLeft)} days ago` : `${alert.daysLeft} days left`;
                teleMessage += `${index + 1}. ${alert.empName} (ID: ${alert.empId})\n`;
                teleMessage += ` ├ Line: ${alert.line}\n`;
                teleMessage += ` ├ Skill: ${alert.skillName}\n`;
                teleMessage += ` â"" Status: ${statusText} (Expiry: ${alert.expiryDate})\n\n`;
            });

            await sendToProxy({ actionType: 'telegram', message: teleMessage }, "Telegram Master");

            // ==========================================
            // 3. KHAI BÁO EMAIL VÀ HÀM TẠO GIAO DIỆN (Dịch HTML sang Tiếng Anh)
            // ==========================================
            const managerEmails = {
                "Line 1160XL - Mr Mel": "user@example.com",
                "Line 1270 - Mr Noel": "user@example.com",
                "Line 1370 - Mr Pat": "user@example.com",
                "Line 1600 - Mr Pat": "user@example.com",
                "Trimaran - Mr Lee": "user@example.com",
                "Lamination - Mr Dana": "user@example.com",
                "Timber - Mr Kevin": "user@example.com"
            };
            const superAdminEmail = "user@example.com";

            const buildEmailHtml = (alertList, recipientTitle) => {
                let rowsHtml = '';
                alertList.forEach((alert, index) => {
                    let daysText = alert.daysLeft < 0 ? `Expired ${Math.abs(alert.daysLeft)} days ago` : `${alert.daysLeft} days left`;
                    let daysColor = alert.daysLeft < 0 ? '#e11d48' : '#d97706';

                    rowsHtml += `
                        <tr>
                            <td style="padding: 10px; border: 1px solid #cbd5e1; text-align: center;">${index + 1}</td>
                            <td style="padding: 10px; border: 1px solid #cbd5e1;">
                                <strong style="color: #1e293b; font-size: 14px;">${alert.empName}</strong><br>
                                <span style="color: #64748b; font-size: 12px;">ID: ${alert.empId}</span>
                            </td>
                            <td style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">${alert.line}</td>
                            <td style="padding: 10px; border: 1px solid #cbd5e1; color: #0284c7; font-weight: bold; font-size: 13px;">${alert.skillName}</td>
                            <td style="padding: 10px; border: 1px solid #cbd5e1;">
                                <strong style="color: ${daysColor}; font-size: 13px;">${daysText}</strong><br>
                                <span style="font-size: 11px; color: #94a3b8;">(Expiry: ${alert.expiryDate})</span>
                            </td>
                        </tr>
                    `;
                });

                return `
                <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; font-family: Arial, sans-serif; padding: 20px;">
                    <tr>
                        <td align="center">
                            <table width="700" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; text-align: left;">
                                <tr>
                                    <td style="background-color: #ef4444; padding: 20px; text-align: center;">
                                        <h2 style="margin: 0; color: #ffffff; font-size: 20px; text-transform: uppercase;">⚠️ PERSONNEL RETRAINING ALERT</h2>
                                        <p style="margin: 5px 0 0 0; color: #fee2e2; font-size: 14px;">Dear: ${recipientTitle}</p>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 20px;">
                                        <p style="color: #334155; font-size: 14px; margin-top: 0;">The Acme Knowledge Portal system would like to notify you: The following personnel have skill certifications that are <strong>EXPIRED</strong> or <strong>EXPIRING SOON</strong>.</p>
                                        
                                        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-top: 15px;">
                                            <thead>
                                                <tr style="background-color: #f1f5f9;">
                                                    <th style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">No.</th>
                                                    <th style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">Personnel</th>
                                                    <th style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">Line</th>
                                                    <th style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">Skill</th>
                                                    <th style="padding: 10px; border: 1px solid #cbd5e1; color: #475569; font-size: 13px;">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${rowsHtml}
                                            </tbody>
                                        </table>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
                `;
            };

            // ==========================================
            // 4. GỬI EMAIL TỔNG TRƯỚC (Dịch Tiêu đề Email)
            // ==========================================
            const superAdminHtml = buildEmailHtml(alerts, "Super Admin / Management Team");
            await sendToProxy({
                actionType: 'email',
                to: superAdminEmail,
                subject: "🚨 [MASTER REPORT] Factory-wide Personnel Retraining Alert",
                message: superAdminHtml
            }, "Email Super Admin");

            // ==========================================
            // 5. GỬI EMAIL THEO TỪNG LINE (Dịch Tiêu đề Email)
            // ==========================================
            let alertsByLine = {};
            alerts.forEach(alert => {
                if (!alertsByLine[alert.line]) alertsByLine[alert.line] = [];
                alertsByLine[alert.line].push(alert);
            });

            for (const [lineName, lineAlerts] of Object.entries(alertsByLine)) {
                if (managerEmails[lineName]) {
                    const managerHtml = buildEmailHtml(lineAlerts, `${lineName} Manager`);
                    await sendToProxy({
                        actionType: 'email',
                        to: managerEmails[lineName],
                        subject: `⚠️ [${lineName}] Personnel Retraining Alert`,
                        message: managerHtml
                    }, `Email ${lineName}`);
                }
            }
            console.log("🎉 All notification cycles completed.");
        }

        // ĐỒNG BỘ NHÃN CHỨC VỤ CŨ: "Đốc Công" -> "Quản Đốc" cho các hồ sơ đã lưu trước đó
        async function migratePositionLabel_DocCongToQuanDoc() {
            if (!Array.isArray(employeeList) || employeeList.length === 0) return;
            let changedCount = 0;
            employeeList.forEach(emp => {
                if (emp && emp.position === 'Đốc Công') {
                    emp.position = 'Quản Đốc';
                    changedCount++;
                }
            });
            if (changedCount > 0) {
                console.log(`[Migration] Đã đồng bộ ${changedCount} hồ sơ từ chức vụ "Đốc Công" sang "Quản Đốc".`);
                try {
                    await syncDatabaseToCloud(true); // đồng bộ ngầm lên máy chủ, không hiện popup
                } catch (e) {
                    console.warn('[Migration] Đồng bộ chức vụ lên máy chủ thất bại, sẽ tự thử lại ở lần tải trang kế tiếp:', e && e.message);
                }
            }
        }

        // Init (Khởi chạy khi mở trang web)
        window.onload = async function () {
            // Trình duyệt (Chrome) đôi khi VẪN tự động điền lại giá trị cũ vào ô tìm kiếm Cột 1
            // (thường là tên đăng nhập admin đã gõ ở form khác trên cùng trang, VD "demoadmin") dù đã
            // có autocomplete="off" — thuộc tính này không chặn được triệt để mọi kiểu autofill của
            // Chrome. Ép về rỗng ngay khi trang tải xong để chắc chắn, không phụ thuộc hành vi
            // autofill của từng trình duyệt (lỗi thực tế phát hiện 2026-09-28, autocomplete="off"
            // riêng lẻ không đủ).
            const _searchInputEl = document.getElementById('searchInput');
            if (_searchInputEl) _searchInputEl.value = '';

            // === QR SCAN TRACKING: nếu mở từ mã QR thì ghi nhận lượt quét rồi chuyển tới nội dung ===
            const _qp = new URLSearchParams(window.location.search);
            if (_qp.get('qr') === '1') {
                const _qurl = _qp.get('qurl') || '';
                const _qid = _qp.get('qid') || '';
                const _qn = _qp.get('qn') || '';
                try {
                    const _payload = JSON.stringify({
                        message: "sop_card_click",
                        card_id: "QR_SCAN",
                        card_label: (_qid && _qn) ? (_qid + ': ' + _qn) : (_qn || _qid || 'QR_SCAN'),
                        device_id: swDeviceId,
                        device_type: swDeviceType,
                        browser: swBrowser,
                        appName: "AcmePortal",
                        userLang: 'vi'
                    });
                    // sendBeacon để chắc chắn gửi xong trước khi trang chuyển hướng
                    if (navigator.sendBeacon) {
                        navigator.sendBeacon(GRAFANA_API_URL, new Blob([_payload], { type: 'application/json' }));
                    } else {
                        fetch(GRAFANA_API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: _payload, keepalive: true });
                    }
                } catch (e) { }
                if (_qurl) { window.location.replace(decodeURIComponent(_qurl)); }
                return; // Dừng, không chạy phần khởi tạo nặng của portal khi chỉ là lượt quét QR
            }

            // --- KIỂM TRA F5 TỰ ĐỘNG HOẶC F5 TỪ EXTENSION KIOSK SAU 15 PHÚT KHÔNG HOẠT ĐỘNG ---
            // Nếu trang được tải lại tự động (sessionStorage) hoặc Kiosk để trống không ai chạm vào > 14 phút trước đó,
            // tạm thời KHÔNG ghi nhận PAGE_VIEW và KHÔNG đếm lượt truy cập để tránh spam qua đêm.
            const isAutoIdleReload = sessionStorage.getItem('sw_auto_reloaded_idle') === 'true';
            const lastHumanTime = Number(localStorage.getItem('sw_last_human_interaction') || 0);
            const isLongInactive = (lastHumanTime > 0) && (Date.now() - lastHumanTime > 14 * 60 * 1000);

            if (isAutoIdleReload || isLongInactive) {
                sessionStorage.removeItem('sw_auto_reloaded_idle');
                const onFirstTouchAfterIdle = () => {
                    localStorage.setItem('sw_last_human_interaction', Date.now().toString());
                    trackAcmeAction("PAGE_VIEW", "Truy cập trang chủ (Sau F5 tự động)");
                    if (typeof trackAndDisplayVisits === 'function') trackAndDisplayVisits();
                    ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'scroll'].forEach(evt => window.removeEventListener(evt, onFirstTouchAfterIdle));
                };
                ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'scroll'].forEach(evt => window.addEventListener(evt, onFirstTouchAfterIdle, { once: true }));
            } else {
                localStorage.setItem('sw_last_human_interaction', Date.now().toString());
                trackAcmeAction("PAGE_VIEW", "Truy cập trang chủ");
                if (typeof trackAndDisplayVisits === 'function') trackAndDisplayVisits();
            }

            // Khởi chạy cơ chế tự động làm mới và đặt lại trang sau 15 phút không sử dụng (thay thế tool bên ngoài của Kiosk)
            if (typeof initInactivityAutoReload === 'function') initInactivityAutoReload();
            // Lắng nghe đồng bộ liên tab/cửa sổ realtime (BroadcastChannel & StorageEvent)
            try {
                const _syncCh = new BroadcastChannel('acme_portal_sync');
                _syncCh.onmessage = function (ev) {
                    if (ev && ev.data && ev.data.type === 'TOOLBOX_TALK_UPDATE' && ev.data.data) {
                        toolboxTalkBulletin = ev.data.data;
                        localStorage.setItem('toolboxTalkBulletin', JSON.stringify(toolboxTalkBulletin));
                        if (typeof renderToolboxTalkBulletin === 'function') renderToolboxTalkBulletin();
                    } else if (ev && ev.data && ev.data.type === 'VISIT_COUNT_UPDATE' && ev.data.data) {
                        localStorage.setItem('sw_daily_visits', JSON.stringify(ev.data.data));
                        if (typeof updateSevenDaysVisitCount === 'function') updateSevenDaysVisitCount();
                    }
                };
            } catch (e) { }
            window.addEventListener('storage', function (ev) {
                if (ev.key === 'toolboxTalkBulletin' && ev.newValue) {
                    try {
                        toolboxTalkBulletin = JSON.parse(ev.newValue);
                        if (typeof renderToolboxTalkBulletin === 'function') renderToolboxTalkBulletin();
                    } catch (e) { }
                } else if (ev.key === 'sw_daily_visits' && ev.newValue) {
                    if (typeof updateSevenDaysVisitCount === 'function') updateSevenDaysVisitCount();
                }
            });

            // ══════════════════════════════════════════════════════
            // BƯỚC ĐẦU TIÊN: Dọn auth hết hạn NGAY LẬP TỨC khi load
            // Không chờ setInterval 60s — đảm bảo nút SỬA không bao giờ
            // hiện với người chưa đăng nhập ngay khi mở trang.
            // ══════════════════════════════════════════════════════
            (function cleanStaleAuthImmediately() {
                const _today = new Date().toLocaleDateString('en-GB');
                const _savedDate = localStorage.getItem('factoryAuthDate');
                // Xóa factory auth nếu ngày không khớp
                if (_savedDate && _savedDate !== _today) {
                    localStorage.removeItem('isFactoryMgrAuthed');
                    localStorage.removeItem('factoryAuthDate');
                }
                // Ẩn nút SỬA THÔNG BÁO ngay lập tức (trước khi JS render)
                const _editBtn = document.getElementById('btnEditToolboxTalk');
                if (_editBtn) {
                    const _secToken = btoa('SW_ADMIN_' + _today);
                    const _isAdminNow = (sessionStorage.getItem('sw_admin_token') === _secToken
                        || (localStorage.getItem('isFactoryMgrAuthed') === 'true'
                            && localStorage.getItem('factoryAuthDate') === _today))
                        && (sessionStorage.getItem('sw_is_superadmin') === 'true'
                            || localStorage.getItem('sw_is_superadmin') === 'true');
                    if (!_isAdminNow) {
                        _editBtn.classList.add('hidden');
                        _editBtn.style.display = 'none';
                    }
                }
            })();

            // 1. TRẠM GÁC TỰ ĐỘNG KHÓA MÀN HÌNH (tiếp tục kiểm tra mỗi 60 giây)
            setInterval(() => {
                if (!isFactoryMode) {
                    const todayStr = new Date().toLocaleDateString('en-GB');
                    const savedDate = localStorage.getItem('factoryAuthDate');
                    if (savedDate && savedDate !== todayStr) {
                        localStorage.removeItem('isFactoryMgrAuthed');
                        localStorage.removeItem('factoryAuthDate');
                        executeToggleFactory();
                    }
                }
            }, 60000);

            // Đã bỏ màn hình chờ toàn trang "ĐANG ĐỒNG BỘ MÁY CHỦ" (chặn thao tác tới 10 giây mỗi
            // lần tải trang/F5, người dùng phản ánh mất thời gian, 2026-09-26) — dữ liệu vẫn tải
            // ngầm bên dưới như cũ, giao diện hiện ngay (dùng dữ liệu mặc định/localStorage trước,
            // tự cập nhật lại khi backend trả về xong), không còn màn trắng chặn giữa đường nữa.

            // Render tạm từ localStorage trước khi fetch
            renderToolboxTalkBulletin();
            try {
                // Bước 1: Kéo dữ liệu backend (employees, PDF, quiz...) — có timeout 10s
                const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 10000));
                await Promise.race([fetchDatabaseFromCloud(), timeoutPromise]);
            } catch (err) {
                console.warn("Backend load:", err.message);
            } finally {
                // Bước 2: Kéo Toolbox Talk và Lịch huấn luyện từ máy chủ (PostgreSQL) ở NỀN, chạy song song — nguồn riêng luôn thắng bản trong dữ liệu tổng
                // (các hàm này tự render lại giao diện khi có dữ liệu mới)
                Promise.allSettled([
                    fetchToolboxTalkFromServer(),
                    (typeof fetchWeeklyTrainingFromServer === 'function') ? fetchWeeklyTrainingFromServer() : Promise.resolve()
                ]).catch(e => console.warn("Server fetch:", e && e.message));
            }

            // Đã bỏ backup tự động qua trình duyệt (setupDailyServerBackup) — máy chủ đã tự
            // backup định kỳ hằng ngày lên Google Drive, không cần qua trình duyệt nữa.

            // KIỂM TRA XEM CÓ PHẢI LÀ QUÉT MÃ QR KHÔNG
            const urlParams = new URLSearchParams(window.location.search);
            const viewEmpId = urlParams.get('viewEmp');

            // ĐÃ TẮT: video hướng dẫn KHÔNG còn tự động bật mỗi lần truy cập nữa (đã có Trợ Lý AI/chatbot
            // hướng dẫn thay thế) — người dùng muốn xem vẫn tự bấm nút "Video Hướng Dẫn" để mở thủ công
            // qua openIntroVideo().

            // TỰ ĐỘNG ĐỒNG BỘ NHÃN CHỨC VỤ CŨ (Đốc Công -> Quản Đốc) TRƯỚC KHI VẼ GIAO DIỆN
            await migratePositionLabel_DocCongToQuanDoc();

            // GỌI CÁC HÀM RENDER ĐỂ VẼ DỮ LIỆU LÊN GIAO DIỆN
            renderList(pdfFiles);
            renderTdsMsdsList(tdsMsdsFiles);
            renderMediaUI();
            renderQuizList();
            renderReportList();
            renderEmployeeList();

            updateAnnouncement();
            renderToolboxTalkBulletin();
            initNotifications();
            updateRetrainAlerts();

            // BẬT BẢNG CHỌN NGÔN NGỮ NẾU NGƯỜI DÙNG QUÉT MÃ QR
            if (viewEmpId) {
                setTimeout(() => { showQrLanguageSelector(viewEmpId); }, 300);
            }

            if (typeof lucide !== 'undefined') lucide.createIcons();
            initPremiumDatepickers();
            if (typeof scheduleChatbotGreeting === 'function') scheduleChatbotGreeting();

            // Khôi phục ngôn ngữ đã chọn lần trước (VI mặc định) — nhất là TR cho nhà máy Thổ Nhĩ Kỳ
            try {
                const savedLang = localStorage.getItem('sw_ui_lang');
                if (savedLang && savedLang !== 'vi' && !viewEmpId && typeof setUiLanguage === 'function') setUiLanguage(savedLang);
            } catch (e) { }
        }

