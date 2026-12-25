        // ==========================================================================
        // TRACKING TRAFFIC (giống Acme Marine_Knowledge): sendBeacon -> /tracking
        // -> FastAPI log JSON -> Promtail/Loki -> Grafana (lọc appName=Acme MarineLandingPage)
        // ==========================================================================
        const TRACK_URL = '/tracking';
        const TRACK_APP = 'Acme MarineLandingPage';

        function getDeviceId() {
            let id = localStorage.getItem('sw_portal_device_id');
            if (!id) {
                id = 'dev-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
                localStorage.setItem('sw_portal_device_id', id);
            }
            return id;
        }

        function getDeviceType() {
            return /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
        }

        function getBrowser() {
            const ua = navigator.userAgent;
            if (ua.includes('Edg/')) return 'Edge';
            if (ua.includes('Chrome/')) return 'Chrome';
            if (ua.includes('Firefox/')) return 'Firefox';
            if (ua.includes('Safari/')) return 'Safari';
            return 'Other';
        }

        function trackEvent(message, cardId, cardLabel) {
            try {
                const payload = JSON.stringify({
                    message: message,
                    card_id: String(cardId || 'unknown'),
                    card_label: String(cardLabel || ''),
                    device_id: getDeviceId(),
                    device_type: getDeviceType(),
                    browser: getBrowser(),
                    appName: TRACK_APP,
                    userLang: currentLang
                });
                if (navigator.sendBeacon) {
                    navigator.sendBeacon(TRACK_URL, new Blob([payload], { type: 'application/json' }));
                } else {
                    fetch(TRACK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true });
                }
            } catch (e) { /* tracking không được phép làm hỏng trang */ }
        }

        document.addEventListener('DOMContentLoaded', () => {
            renderApp();
            setTimeout(updateGlobalShipPosition, 200);
            window.addEventListener('resize', updateGlobalShipPosition);
            trackEvent('portal_page_view', 'page', document.referrer || 'direct');

            // Thông báo nội bộ + trạng thái cổng + đồng hồ + bộ đếm truy cập
            initAnnouncements();
            // Khi chữ chạy hết một vòng (đang ở ngoài màn hình) thì thay tin kế tiếp — chuyển tin không giật
            document.getElementById('announce-text').addEventListener('animationiteration', () => {
                if (announcements.length > 1) {
                    announceIdx = (announceIdx + 1) % announcements.length;
                    renderAnnouncement();
                }
            });
            loadVisitCounter();
            setInterval(updateDualClock, 30000);         // đồng hồ cập nhật mỗi 30s
            setInterval(updateCardStatuses, 300000);     // trạng thái cổng mỗi 5 phút
            setInterval(initAnnouncements, 600000);      // thông báo mới mỗi 10 phút
        });

        // Ẩn Menu Mạng xã hội nếu người dùng click ra vùng khác
        document.addEventListener('click', (e) => {
            const menu = document.getElementById('social-menu');
            const communityBtn = document.getElementById('btn-community');
            if (menu && menu.classList.contains('show')) {
                if (!menu.contains(e.target) && !communityBtn.contains(e.target)) {
                    menu.classList.remove('show');
                }
            }
        });

        function setLanguage(lang) {
            if (currentLang === lang) return;
            currentLang = lang;
            trackEvent('portal_lang_switch', 'lang', lang);
            try { localStorage.setItem('sw_portal_lang', lang); } catch (e) {}
            syncLangButtons();

            renderApp();
            setTimeout(updateGlobalShipPosition, 200);
            updateMapTexts();
        }

        // Đồng bộ nút VI/EN/TR + thuộc tính lang của trang với ngôn ngữ hiện tại
        function syncLangButtons() {
            document.documentElement.lang = currentLang;
            document.querySelectorAll('.lang-btn').forEach(btn => {
                btn.classList.toggle('active', btn.innerText.trim().toLowerCase() === currentLang);
            });
        }

        function renderApp() {
            const t = translations[currentLang];
            syncLangButtons();

            document.getElementById('text-author').innerText = t.author;
            document.getElementById('text-dept').innerText = t.department;
            document.getElementById('text-about').innerText = t.about;
            document.getElementById('text-subtitle').innerText = t.subtitle;
            document.getElementById('text-title-1').innerText = t.titleLine1;
            document.getElementById('text-title-2').innerText = t.titleLine2;
            document.getElementById('text-desc').innerText = t.desc;
            document.getElementById('text-choose-portal').innerText = t.choosePortal;
            document.getElementById('text-quote-1').innerText = t.quote1;
            document.getElementById('text-quote-2').innerText = t.quote2;
            document.getElementById('text-quote-3').innerText = t.quote3;

            document.getElementById('modal-title-text').innerText = t.modalTitle;
            document.getElementById('modal-desc-text').innerText = t.modalDesc;
            document.getElementById('modal-btn-cancel').innerText = t.modalCancel;
            document.getElementById('modal-btn-login').innerText = t.modalLogin;

            document.getElementById('text-globe-hint').innerText = t.globeHint;
            document.getElementById('text-compass-hint').innerText = t.compassHint;
            document.getElementById('text-dealer-title').innerText = t.dealerTitle;

            // Update UI text for Feedback modal
            document.getElementById('text-btn-feedback').innerText = t.btnFeedback;
            document.getElementById('text-fb-title').innerText = t.fbTitle;
            document.getElementById('text-fb-type').innerText = t.fbType;
            document.getElementById('text-fb-email').innerText = t.fbEmail;
            document.getElementById('text-fb-desc').innerText = t.fbDesc;
            document.getElementById('text-fb-btn').innerText = t.fbBtnSubmit;
            document.getElementById('text-fb-attach').innerText = t.fbAttach;
            document.getElementById('text-fb-attach-btn').innerText = t.fbAttachBtn;
            document.getElementById('text-fb-attach-hint').innerText = t.fbAttachHint;
            document.getElementById('emailInput').placeholder = t.fbPlaceholderEmail;
            document.getElementById('feedbackInput').placeholder = t.fbPlaceholderDesc;
            document.getElementById('fb-opt-feedback').innerText = t.fbOptFeedback;
            document.getElementById('fb-opt-issue').innerText = t.fbOptIssue;
            document.getElementById('fb-opt-other').innerText = t.fbOptOther;
            document.getElementById('widget-dealer').title = t.compassHint;
            document.getElementById('widget-location').title = t.globeHint;

            document.getElementById('text-legacy-title').innerText = t.legacyTitle;
            document.getElementById('text-legacy-since').innerText = t.legacySince;
            document.getElementById('text-legacy-timeline').innerText = t.legacyTimeline;
            document.getElementById('text-legacy-website').innerText = t.legacyWebsite;
            // Nếu modal legacy đang mở thì vẽ lại slide theo ngôn ngữ mới
            if (document.getElementById('legacy-modal').classList.contains('show')) {
                renderLegacyTrack();
                showLegacySlide(legacyIndex);
            }

            updateMapTexts();
            renderPortals(t);
            renderCardQRCodes(t);
            renderFooter(t);
            renderAnnouncement();
            updateCardStatuses();

            lucide.createIcons();
            attachCardEvents();
        }

        function renderPortals(t) {
            const container = document.getElementById('portals-container');
            const existingShip = document.getElementById('global-ship'); // Lấy lại con thuyền 2D

            container.innerHTML = '';
            if(existingShip) container.appendChild(existingShip);

            t.portals.forEach((portal, idx) => {
                const isActive = activeCardId === portal.id;
                const shortTitle = portal.title.split('\n')[0];
                const indexLabel = 'N° ' + String(idx + 1).padStart(2, '0');

                const cardHTML = `
                    <div class="portal-card ${isActive ? 'active' : ''}" data-id="${portal.id}" data-link="${portal.link}">

                        <!-- THÊM DÒNG NÀY: Gọi CSS và Link ảnh đã khai báo -->
                        <div class="card-bg-image" style="background-image: url('${portal.image}')"></div>

                        <div class="card-bg-overlay"></div>

                        <!-- Vệt quét kỹ thuật chạy dọc card, tạo cảm giác "sinh động" liên tục -->
                        <div class="card-scanline"></div>

                        <!-- Đèn trạng thái online/offline (backend ping link định kỳ) -->
                        <span class="status-dot" data-status-link="${portal.statusLink || portal.link}"></span>

                        <!-- Số thứ tự dạng readout kỹ thuật, góc dưới phải -->
                        <span class="card-index">${indexLabel}</span>

                        <!-- QR động sinh từ portal.link — đổi link là QR tự đổi -->
                        <div class="card-qr">
                            <div class="card-qr-code" id="qr-code-${portal.id}"></div>
                            <span class="card-qr-label">${t.qrLabel}</span>
                        </div>

                        <div class="card-inactive-content">
                            <div class="icon-circle sm">
                                <i data-lucide="${portal.icon}" class="icon-inactive"></i>
                            </div>
                            <span class="title-mobile">${shortTitle}</span>
                            <span class="title-desktop">${shortTitle}</span>
                            <div class="card-hint"><i data-lucide="chevron-down"></i></div>
                        </div>

                        <div class="card-active-content">
                            <div class="icon-circle lg">
                                <i data-lucide="${portal.icon}" class="icon-active"></i>
                            </div>
                            <div class="content-bottom">
                                <h4>${portal.title}</h4>
                                <p>${portal.desc}</p>
                                <a class="portal-link" onclick="handlePortalClick(event, ${portal.id}, '${portal.link}')">
                                    ${t.enterPortal}
                                    <i data-lucide="arrow-right"></i>
                                </a>
                            </div>
                        </div>
                    </div>
                `;
                container.insertAdjacentHTML('beforeend', cardHTML);
            });
        }

        // Sinh mã QR cho từng card từ chính portal.link — không dùng ảnh QR cố định,
        // nên đổi link trong mảng translations là QR tự cập nhật (kể cả link VI/EN khác nhau)
        function renderCardQRCodes(t) {
            if (typeof qrcode === 'undefined') return; // thư viện chưa tải được thì bỏ qua, không làm hỏng trang
            t.portals.forEach(portal => {
                const el = document.getElementById(`qr-code-${portal.id}`);
                if (!el) return;
                try {
                    const qr = qrcode(0, 'M'); // type 0 = tự chọn version theo độ dài link
                    qr.addData(new URL(portal.link, location.href).href);
                    qr.make();
                    el.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
                } catch (e) { el.innerHTML = ''; }
            });
        }

        function renderFooter(t) {
            const container = document.getElementById('footer-features-container');
            container.innerHTML = t.footer.map(item => {
                // Nhận diện mục "Cộng Đồng" để gắn tính năng click trỏ Menu Mạng xã hội
                if (item.id === 'community') {
                    return `
                        <div class="feature-item" id="btn-community" style="position: relative; cursor: pointer;">
                            <div class="feature-icon-wrapper">
                                <i data-lucide="${item.icon}" class="feature-icon" stroke-width="1.5"></i>
                            </div>
                            <span class="feature-text">${item.text}</span>

                            <!-- BẢNG DROPDOWN NỀN TẢNG (SỬ DỤNG DIRECT SVG ĐỂ HIỂN THỊ 100%) -->
                            <div class="social-dropdown" id="social-menu">
                                <a href="https://example.com/social" target="_blank" class="social-link" onclick="event.stopPropagation()">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="rgba(24, 119, 242, 0.15)" stroke="#1877F2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
                                    Facebook
                                </a>
                                <a href="https://example.com/social" target="_blank" class="social-link" onclick="event.stopPropagation()">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="rgba(228, 64, 95, 0.15)" stroke="#E4405F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
                                    Instagram
                                </a>
                                <a href="https://example.com/social" target="_blank" class="social-link" onclick="event.stopPropagation()">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="rgba(10, 102, 194, 0.15)" stroke="#0A66C2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>
                                    LinkedIn
                                </a>
                                <a href="https://example.com/social" target="_blank" class="social-link" onclick="event.stopPropagation()">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="rgba(255, 0, 0, 0.15)" stroke="#FF0000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon></svg>
                                    YouTube
                                </a>
                            </div>
                        </div>
                    `;
                }

                return `
                    <div class="feature-item">
                        <div class="feature-icon-wrapper">
                            <i data-lucide="${item.icon}" class="feature-icon" stroke-width="1.5"></i>
                        </div>
                        <span class="feature-text">${item.text}</span>
                    </div>
                `;
            }).join('') + `
                <div class="feature-item">
                    <div class="feature-icon-wrapper">
                        <i data-lucide="clock" class="feature-icon" stroke-width="1.5"></i>
                    </div>
                    <span class="feature-text" id="dual-clock">--:--</span>
                </div>
                <div class="feature-item">
                    <div class="feature-icon-wrapper">
                        <i data-lucide="eye" class="feature-icon" stroke-width="1.5"></i>
                    </div>
                    <span class="feature-text" id="visit-counter">--</span>
                </div>`;

            updateDualClock();
            updateVisitCounter();
        }

        function toggleSocialMenu(e) {
            e.stopPropagation();
            const menu = document.getElementById('social-menu');
            if (menu) {
                menu.classList.toggle('show');
            }
        }

        function portalLabelById(portalId) {
            const p = translations[currentLang].portals.find(x => x.id === portalId);
            return p ? p.title.split('\n')[0] : String(portalId);
        }

        function handlePortalClick(event, portalId, link) {
            event.preventDefault();
            event.stopPropagation();
            trackEvent('portal_card_click', portalId, portalLabelById(portalId));
            window.open(link, '_blank');
        }

        function copyEmail(event, email) {
            event.preventDefault();
            const tempInput = document.createElement("input");
            tempInput.value = email;
            document.body.appendChild(tempInput);
            tempInput.select();
            document.execCommand("copy");
            document.body.removeChild(tempInput);

            const toast = document.getElementById('toast-msg');
            document.getElementById('toast-text').innerText = translations[currentLang].toastCopy;
            toast.classList.add('show');

            setTimeout(() => { toast.classList.remove('show'); }, 3000);
            setTimeout(() => { window.location.href = "mailto:" + email; }, 500);
        }

        function attachCardEvents() {
            const cards = document.querySelectorAll('.portal-card');
            cards.forEach(card => {
                card.addEventListener('mousemove', (e) => {
                    const rect = card.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    card.style.setProperty('--x', `${x}%`);
                    card.style.setProperty('--y', `${y}%`);
                });

                const handleActivate = () => {
                    const id = parseInt(card.getAttribute('data-id'));
                    if (activeCardId !== id) {
                        activeCardId = id;
                        updateActiveCardClasses();
                    }
                };

                card.addEventListener('mouseenter', handleActivate);

                card.addEventListener('click', (e) => {
                    if (e.target.closest('.portal-link')) return;

                    const id = parseInt(card.getAttribute('data-id'));
                    if (activeCardId !== id) {
                        activeCardId = id;
                        updateActiveCardClasses();
                    } else {
                        const link = card.getAttribute('data-link');
                        if (link) {
                            trackEvent('portal_card_click', id, portalLabelById(id));
                            window.open(link, '_blank');
                        }
                    }
                });
            });
        }

        function updateActiveCardClasses() {
            const cards = document.querySelectorAll('.portal-card');
            cards.forEach(card => {
                const id = parseInt(card.getAttribute('data-id'));
                if (id === activeCardId) {
                    card.classList.add('active');
                } else {
                    card.classList.remove('active');
                }
            });
            updateGlobalShipPosition();
        }

        // HÀM ĐIỀU HƯỚNG CON TÀU (BOAT) BÊN NGOÀI
        function updateGlobalShipPosition() {
            const shipWrapper = document.getElementById('global-ship');
            const shipModel = document.getElementById('ship-model');
            const activeCard = document.querySelector('.portal-card.active');
            const container = document.getElementById('portals-container');

            if (!shipWrapper || !shipModel || !activeCard || !container) return;

            const cardLeft = activeCard.offsetLeft;
            const cardTop = activeCard.offsetTop;
            const cardWidth = activeCard.offsetWidth;

            const isDesktop = window.innerWidth >= 1024;

            const targetX = cardLeft + (cardWidth / 2);
            const targetY = isDesktop ? 0 : cardTop;

            const diffX = targetX - shipLastX;
            let currentScaleX = parseFloat(shipModel.getAttribute('data-scale')) || 1;

            if (diffX < -5) {
                currentScaleX = -1;
            } else if (diffX > 5) {
                currentScaleX = 1;
            }

            shipLastX = targetX;
            shipModel.setAttribute('data-scale', currentScaleX);

            shipWrapper.style.transform = `translate(${targetX}px, ${targetY}px)`;

            const baseScale = isDesktop ? 1 : 0.8;
            shipModel.style.transform = `scaleX(${currentScaleX * baseScale}) scaleY(${baseScale})`;
        }

