        // ==========================================================================
        // THANH THÔNG BÁO NỘI BỘ — đọc Google Sheet tab "Announcements" qua backend
        // ==========================================================================
        let announcements = [];
        let announceIdx = 0;

        function initAnnouncements() {
            fetch('/api/portal-announcements').then(r => r.json()).then(list => {
                announcements = Array.isArray(list) ? list.filter(a => a.vi || a.en || a.tr) : [];
                announceIdx = 0;
                renderAnnouncement();
            }).catch(() => { /* backend lỗi thì đơn giản không hiện bar */ });
        }

        function renderAnnouncement() {
            const bar = document.getElementById('announce-bar');
            const txt = document.getElementById('announce-text');
            const cnt = document.getElementById('announce-count');
            if (!announcements.length) { bar.classList.remove('show'); return; }
            const a = announcements[announceIdx % announcements.length];
            const msg = currentLang === 'vi' ? (a.vi || a.en)
                : currentLang === 'tr' ? (a.tr || a.en || a.vi)
                : (a.en || a.vi);
            bar.className = 'announce-bar show' + (a.type === 'warning' ? ' warning' : a.type === 'success' ? ' success' : '');
            // Restart animation từ đầu mỗi lần đổi tin/đổi ngôn ngữ: đổi innerText/duration
            // giữa chừng animation làm Chrome giữ lớp vẽ cũ → chữ tin cũ chồng lên tin mới
            txt.style.animation = 'none';
            txt.innerText = msg;
            void txt.offsetWidth; // ép reflow để trình duyệt reset animation về giây 0
            txt.style.animation = '';
            // Tốc độ marquee tỉ lệ độ dài tin: tin ngắn ~14s, tin dài chạy chậm lại cho kịp đọc
            txt.style.animationDuration = Math.max(14, Math.round(msg.length * 0.28)) + 's';
            cnt.innerText = announcements.length > 1 ? `${(announceIdx % announcements.length) + 1}/${announcements.length}` : '';
        }

        // ==========================================================================
        // ĐÈN TRẠNG THÁI CARD — backend ping link, cache 2 phút
        // ==========================================================================
        function updateCardStatuses() {
            const dots = document.querySelectorAll('.status-dot');
            const links = [...new Set([...dots].map(d => d.getAttribute('data-status-link')))];
            if (!links.length) return;
            fetch('/api/portal-status', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ links })
            }).then(r => r.json()).then(map => {
                document.querySelectorAll('.status-dot').forEach(d => {
                    const ok = map[d.getAttribute('data-status-link')];
                    d.classList.toggle('online', ok === true);
                    d.classList.toggle('offline', ok === false);
                });
            }).catch(() => { /* giữ màu xám trung tính khi không kiểm tra được */ });
        }

