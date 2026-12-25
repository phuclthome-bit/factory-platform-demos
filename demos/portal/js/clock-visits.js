        // ==========================================================================
        // ĐỒNG HỒ HAI NHÀ MÁY + BỘ ĐẾM TRUY CẬP (footer)
        // ==========================================================================
        function updateDualClock() {
            const el = document.getElementById('dual-clock');
            if (!el) return;
            const fmt = tz => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date());
            el.innerText = `Site A  ${fmt('Asia/Ho_Chi_Minh')}\nSite B  ${fmt('Europe/Istanbul')}`;
        }

        let portalVisits = null;
        function loadVisitCounter() {
            fetch('/api/portal-visits').then(r => r.json()).then(d => {
                portalVisits = d.views;
                updateVisitCounter();
            }).catch(() => {});
        }

        function updateVisitCounter() {
            const el = document.getElementById('visit-counter');
            if (!el) return;
            const t = translations[currentLang];
            el.innerText = (portalVisits === null || portalVisits === undefined)
                ? '--'
                : `${Number(portalVisits).toLocaleString()} ${t.visitsLabel}`;
        }

