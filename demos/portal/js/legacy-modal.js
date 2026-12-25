        // ==========================================================================
        // LEGACY MODAL — EVOLUTION OF ACME MARINE (1982 -> NAY)
        // Dữ liệu mốc lịch sử: sửa/thêm mốc mới chỉ cần chỉnh mảng này
        // ==========================================================================
        const LEGACY_IMG = "img"; // ảnh lịch sử đã tải về serve nội bộ trong Acme_Portal/img/
        const legacyMilestones = [
            { year: "1988", icon: "anchor", image: `${LEGACY_IMG}/h01.jpg`,
              title: { vi: "Xưởng đầu tiên", en: "The First Workshop" },
              desc: { vi: "Một nhà kho ba người bên cửa sông: những người sáng lập tự tay đắp những chiếc catamaran bãi biển đầu tiên.",
                      en: "A three-person shed on a quiet estuary: the founders hand-lay the first small beach cats and sell them to local sailors." } },
            { year: "1994", icon: "flag", image: `${LEGACY_IMG}/h02.jpg`,
              title: { vi: "Thành lập Acme Marine", en: "Acme Marine Is Founded" },
              desc: { vi: "Công ty chính thức thành lập và mẫu 24 ft ra mắt, trở thành lựa chọn quen thuộc của các gia đình đi biển.",
                      en: "The company is incorporated and the 24-footer launches, becoming a regional favourite for family cruising." } },
            { year: "1999", icon: "sailboat", image: `${LEGACY_IMG}/h03.jpg`,
              title: { vi: "Cabin không gian mở", en: "The Open-Plan Cabin" },
              desc: { vi: "Phòng khách mở rộng với cửa xếp xóa ranh giới giữa buồng lái và cabin, trở thành dấu ấn thương hiệu.",
                      en: "A wide-open saloon with a fold-away door erases the line between cockpit and cabin and becomes the brand signature." } },
            { year: "2003", icon: "trophy", image: `${LEGACY_IMG}/h04.jpg`,
              title: { vi: "Giải thưởng đầu tiên", en: "First Industry Award" },
              desc: { vi: "Một mẫu cruiser cỡ vừa giành giải quốc gia đầu tiên về thiết kế và chất lượng đóng.",
                      en: "A mid-size cruiser wins its first national award for design and build quality." } },
            { year: "2008", icon: "handshake", image: `${LEGACY_IMG}/h05.jpg`,
              title: { vi: "Hợp nhất", en: "Joining Forces" },
              desc: { vi: "Hai xưởng nhỏ hợp nhất dưới một mái nhà, kết hợp kinh nghiệm đi biển với kỹ thuật composite.",
                      en: "Two small yards merge under one roof, combining sailing know-how with composite engineering." } },
            { year: "2011", icon: "map-pin", image: `${LEGACY_IMG}/h06.jpg`,
              title: { vi: "Cơ sở thứ hai", en: "A Second Site" },
              desc: { vi: "Sản xuất chuyển sang nhà máy lớn hơn, có xưởng đắp composite và xưởng sơn riêng.",
                      en: "Production grows into a larger, purpose-built facility with its own lamination hall and paint shop." } },
            { year: "2014", icon: "layers", image: `${LEGACY_IMG}/h07.jpg`,
              title: { vi: "Nhẹ hơn, cứng hơn, nhanh hơn", en: "Lighter, Stiffer, Faster" },
              desc: { vi: "Công nghệ hút chân không giảm một phần năm khối lượng mà vẫn giữ độ cứng; dòng sản phẩm có thêm mẫu nhẹ.",
                      en: "Infusion moulding cuts weight by a fifth without losing stiffness, and the range gets a lighter sister model." } },
            { year: "2017", icon: "ship", image: `${LEGACY_IMG}/h08.jpg`,
              title: { vi: "Flagship 52", en: "Flagship 52" },
              desc: { vi: "Mẫu flagship 52 ft được công bố và nhận đơn đặt hàng nhiều tháng trước khi thân đầu tiên rời khuôn.",
                      en: "The 52-foot flagship is announced and orders open months before the first hull leaves the mould." } },
            { year: "2020", icon: "trending-up", image: `${LEGACY_IMG}/h09.jpg`,
              title: { vi: "Số hóa", en: "Going Digital" },
              desc: { vi: "Bản vẽ, hướng dẫn công việc và yêu cầu thay đổi chuyển từ thư mục và bảng tính sang một bộ công cụ nội bộ kết nối.",
                      en: "Drawings, work instructions and change requests move from folders and spreadsheets to one connected set of internal tools." } },
            { year: "2023", icon: "factory", image: `${LEGACY_IMG}/h10.jpg`,
              title: { vi: "Dây chuyền thứ hai", en: "Second Production Line" },
              desc: { vi: "Dây chuyền thứ hai nhân đôi năng lực, các bước kiểm tra được ghi nhận thống nhất trên cả hai.",
                      en: "A second line doubles capacity, and the same checks are now recorded the same way on both." } },
            { year: "2025", icon: "globe", image: `${LEGACY_IMG}/h11.jpg`,
              title: { vi: "Một nền tảng cho xưởng", en: "One Platform for the Floor" },
              desc: { vi: "Ứng dụng di động, trợ lý chat và bảng điều khiển trực tiếp đưa dữ liệu nhà máy vào tay mọi giám sát viên.",
                      en: "A mobile app, a chat assistant and live dashboards put the plant's data in every supervisor's pocket." } },
            { year: "2026", icon: "rocket", image: `${LEGACY_IMG}/h12.jpg`,
              title: { vi: "Thân tàu kế tiếp", en: "The Next Hull" },
              desc: { vi: "Thế hệ thiết kế mới bắt đầu phát triển, vẽ 3D và rà soát ngay trên cùng một nền tảng từ ngày đầu.",
                      en: "A new generation of designs enters development, drawn in 3D and reviewed on the same platform from day one." } },
        ];

        const LEGACY_SLIDE_MS = 5000;
        const LEGACY_STOP_W = 170; // phải khớp width .legacy-stop trong CSS
        let legacyIndex = 0;
        let legacyTimer = null;

        function openLegacyModal() {
            document.getElementById('legacy-modal').classList.add('show');
            trackEvent('portal_modal_open', 'legacy', 'About Acme Marine Timeline');
            legacyIndex = 0;
            renderLegacyTrack();
            showLegacySlide(0);
            startLegacyAutoplay();
            lucide.createIcons();
        }

        function closeLegacyModal() {
            document.getElementById('legacy-modal').classList.remove('show');
            stopLegacyAutoplay();
        }

        function startLegacyAutoplay() {
            stopLegacyAutoplay();
            legacyTimer = setInterval(() => {
                if (legacyIndex < legacyMilestones.length - 1) {
                    showLegacySlide(legacyIndex + 1);
                } else {
                    stopLegacyAutoplay(); // dừng ở mốc hiện tại, người xem tự điều hướng tiếp
                }
            }, LEGACY_SLIDE_MS);
        }

        function stopLegacyAutoplay() {
            if (legacyTimer) { clearInterval(legacyTimer); legacyTimer = null; }
            document.getElementById('legacy-progress-bar').classList.remove('running');
        }

        function legacyNav(delta) {
            const next = Math.min(Math.max(legacyIndex + delta, 0), legacyMilestones.length - 1);
            showLegacySlide(next);
            startLegacyAutoplay(); // thao tác tay thì reset đồng hồ auto-play
        }

        function legacyJump(i) {
            showLegacySlide(i);
            startLegacyAutoplay();
        }

        function showLegacySlide(i) {
            legacyIndex = i;
            const m = legacyMilestones[i];
            const lang = currentLang;

            document.getElementById('legacy-slide-title').innerText = `${m.year}: ${legacyText(m, 'title')}`;
            document.getElementById('legacy-slide-desc').innerText = legacyText(m, 'desc');
            document.getElementById('legacy-slide-year').innerText = m.year;

            // Ảnh minh họa mốc (nếu có), fallback về icon + năm giữa khung
            const visualBox = document.getElementById('legacy-visual');
            const imgLayer = document.getElementById('legacy-visual-img');
            if (m.image) {
                visualBox.classList.add('has-image');
                imgLayer.style.backgroundImage = `url('${m.image}')`;
            } else {
                visualBox.classList.remove('has-image');
                imgLayer.style.backgroundImage = 'none';
            }
            // Preload ảnh mốc kế tiếp để chuyển slide không bị khựng
            const nextM = legacyMilestones[i + 1];
            if (nextM && nextM.image) { new Image().src = nextM.image; }

            // Thay icon lucide theo mốc
            const iconEl = document.getElementById('legacy-slide-icon');
            iconEl.parentElement.innerHTML = `<i id="legacy-slide-icon" data-lucide="${m.icon}" class="icon-active"></i>`;
            lucide.createIcons();

            document.getElementById('legacy-counter-num').innerText = `${i + 1}/${legacyMilestones.length}`;

            // Re-trigger animation trượt vào của 2 panel
            const card = document.getElementById('legacy-card');
            const visual = document.getElementById('legacy-visual');
            card.classList.remove('anim-in-left'); visual.classList.remove('anim-in-right');
            void card.offsetWidth; // ép reflow để animation chạy lại
            card.classList.add('anim-in-left'); visual.classList.add('anim-in-right');

            // Thanh tiến trình của slide (chỉ chạy khi chưa phải mốc cuối)
            const bar = document.getElementById('legacy-progress-bar');
            bar.classList.remove('running');
            void bar.offsetWidth;
            if (i < legacyMilestones.length - 1) {
                bar.style.setProperty('--slide-ms', LEGACY_SLIDE_MS + 'ms');
                bar.classList.add('running');
            } else {
                bar.style.width = '100%';
            }
            if (i < legacyMilestones.length - 1) bar.style.width = '';

            // Trượt dải timeline để mốc active nằm giữa
            const wrap = document.getElementById('legacy-track-wrap');
            const track = document.getElementById('legacy-track');
            const trackW = legacyMilestones.length * LEGACY_STOP_W;
            let offset = wrap.clientWidth / 2 - (i * LEGACY_STOP_W + LEGACY_STOP_W / 2);
            offset = Math.min(0, Math.max(offset, wrap.clientWidth - trackW));
            track.style.transform = `translateX(${offset}px)`;

            track.querySelectorAll('.legacy-stop').forEach((el, idx) => {
                el.classList.toggle('active', idx === i);
            });
        }

        function renderLegacyTrack() {
            const track = document.getElementById('legacy-track');
            track.innerHTML = legacyMilestones.map((m, i) => `
                <div class="legacy-stop ${i === legacyIndex ? 'active' : ''}" onclick="legacyJump(${i})">
                    <div class="s-year">${m.year}</div>
                    <div class="s-dot"></div>
                    <div class="s-title">${legacyText(m, 'title')}</div>
                </div>
            `).join('');
        }

