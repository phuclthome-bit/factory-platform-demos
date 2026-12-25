        // ==========================================================================
        // THUYỀN TRƯỞNG AI — bấm vào con thuyền để chat. Gợi ý cổng phù hợp (Gemini qua /api/portal-chat).
        // Không chứa khóa API: khóa nằm ở backend. Nếu AI không sẵn sàng, rơi về gợi ý theo từ khóa (không cần mạng AI).
        // ==========================================================================
        (function () {
            const API = '/api/portal-chat/message';
            const MAX_TURNS = 8;
            let panel, body, input, sendBtn, bubble;
            let history = [];          // [{role:'user'|'assistant', content}]
            let busy = false;
            let opened = false;

            const t = () => translations[currentLang] || translations.en;
            const tx = k => (t()[k] !== undefined ? t()[k] : translations.en[k]);

            // Từ khóa -> id thẻ, dùng khi AI không trả lời được (không dấu, chữ thường)
            const KEYWORDS = {
                2: ['sop', 'wi', 'tds', 'msds', 'dao tao', 'training', 'egitim', 'quy trinh', 'procedure', 'tai lieu', 'document', 'belge', 'kien thuc', 'knowledge', 'bilgi', 'ky nang', 'skill'],
                6: ['san xuat', 'production', 'uretim', 'mes', 'qc', 'vat lieu', 'material', 'malzeme', 'tien do', 'tracking', 'takip'],
                7: ['thay doi', 'change request', 'cid', 'degisiklik', 'cr ', 'kiem toan', 'audit', 'kpi'],
                8: ['nghi phep', 'xin nghi', 'leave', 'izin', 'ra cong', 'gate pass', 'kapi', 'nhan su', 'hr', 'cham cong', 'attendance'],
                9: ['ban ve', 'drawing', 'cizim', 'design', 'tasarim', 'revision', 'cad']
            };
            const norm = s => String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');

            const SOCIAL = ['facebook', 'instagram', 'linkedin', 'youtube', 'mang xa hoi', 'social', 'sosyal'];
            function localSocial(text) { const q = norm(text); return SOCIAL.some(k => q.includes(k)) ? ['facebook', 'instagram', 'linkedin', 'youtube'] : []; }

            function localSuggest(text) {
                const q = ' ' + norm(text) + ' ';
                const hits = [];
                Object.keys(KEYWORDS).forEach(id => {
                    if (KEYWORDS[id].some(k => q.includes(k))) hits.push(parseInt(id));
                });
                return hits.slice(0, 3);
            }

            function portalById(id) { return (t().portals || []).find(p => p.id === id); }

            function el(tag, cls, text) {
                const e = document.createElement(tag);
                if (cls) e.className = cls;
                if (text !== undefined) e.textContent = text;
                return e;
            }

            function scrollDown() { body.scrollTop = body.scrollHeight; }

            // Văn bản thuần: bỏ ký tự markdown model lỡ sinh ra
            function clean(s) { return String(s || '').replace(/\*\*?/g, '').replace(/^#+\s*/gm, '').trim(); }

            function addMsg(role, text) {
                const m = el('div', 'chat-msg ' + (role === 'user' ? 'user' : 'bot'), clean(text));
                body.appendChild(m);
                scrollDown();
                return m;
            }

            function focusCard(id) {
                activeCardId = id;
                if (typeof updateActiveCardClasses === 'function') updateActiveCardClasses();
                if (typeof updateGlobalShipPosition === 'function') setTimeout(updateGlobalShipPosition, 60);
                const card = document.querySelector('.portal-card[data-id="' + id + '"]');
                if (card && window.innerWidth < 1024) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                trackEvent('portal_chat_card_focus', id, portalLabelById(id));
            }

            function addCards(ids) {
                const wrap = el('div', 'chat-cards');
                ids.forEach(id => {
                    const p = portalById(id);
                    if (!p) return;
                    const row = el('div', 'chat-card-row');
                    row.dataset.id = id;
                    const show = el('button', 'chat-card-btn', p.title.split('\n')[0]);
                    show.type = 'button';
                    show.title = tx('chatShow');
                    show.addEventListener('click', () => focusCard(id));
                    const go = el('button', 'chat-go-btn', tx('chatGo') + ' →');
                    go.type = 'button';
                    go.addEventListener('click', e => { focusCard(id); handlePortalClick(e, id, p.link); });
                    row.appendChild(show); row.appendChild(go);
                    wrap.appendChild(row);
                });
                if (wrap.children.length) { body.appendChild(wrap); scrollDown(); }
            }

            // Liên kết ngoài do bot gợi ý (khóa nằm trong danh sách cố định ở backend; frontend chỉ nhận URL https của các khóa đã biết)
            const LINK_URLS = {
                facebook: 'https://example.com/social', instagram: 'https://example.com/social',
                linkedin: 'https://example.com/social', youtube: 'https://example.com/social',
                website: 'https://example.org/', about: 'https://example.org/about-us/', dealers: 'https://example.org/find-a-dealer/'
            };
            const LINK_LABELS = {
                facebook: { all: 'Facebook' }, instagram: { all: 'Instagram' }, linkedin: { all: 'LinkedIn' }, youtube: { all: 'YouTube' }, website: { all: 'example.org' },
                about: { vi: 'Giới thiệu Acme Marine', en: 'About Acme Marine', tr: 'Acme Marine Hakkında' }, dealers: { vi: 'Tìm đại lý', en: 'Find a dealer', tr: 'Bayi bul' }
            };
            function addLinks(keys) {
                const wrap = el('div', 'chat-suggest');
                keys.forEach(k => {
                    const url = LINK_URLS[k]; if (!url) return;
                    const lab = LINK_LABELS[k]; const a = el('a', 'chat-chip', '↗ ' + (lab.all || lab[currentLang] || lab.en));
                    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.textDecoration = 'none';
                    a.addEventListener('click', () => trackEvent('portal_chat_link', 'chat', k));
                    wrap.appendChild(a);
                });
                if (wrap.children.length) { body.appendChild(wrap); scrollDown(); }
            }

            function addSuggestions() {
                const wrap = el('div', 'chat-suggest');
                (tx('chatSuggestions') || []).forEach(s => {
                    const c = el('button', 'chat-chip', s);
                    c.type = 'button';
                    c.addEventListener('click', () => { wrap.remove(); send(s); });
                    wrap.appendChild(c);
                });
                body.appendChild(wrap);
            }

            async function send(text) {
                text = String(text || '').trim().slice(0, 500);
                if (!text || busy) return;
                busy = true; sendBtn.disabled = true; input.value = '';
                addMsg('user', text);
                trackEvent('portal_chat_send', 'chat', currentLang);
                const typing = el('div', 'chat-msg bot chat-typing', tx('chatThinking'));
                body.appendChild(typing); scrollDown();
                let reply = '', cards = [], links = [], ok = false;
                try {
                    const r = await fetch(API, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ message: text, history: history.slice(-MAX_TURNS * 2), lang: currentLang })
                    });
                    if (r.ok) {
                        const j = await r.json();
                        ok = !!j.ok; reply = j.reply || ''; cards = Array.isArray(j.cards) ? j.cards : [];
                        links = Array.isArray(j.links) ? j.links.map(l => l && l.key).filter(Boolean) : [];
                    } else if (r.status === 429) {
                        reply = '⏳ ' + (currentLang === 'vi' ? 'Bạn hỏi nhanh quá, đợi một chút nhé.' : currentLang === 'tr' ? 'Çok hızlı soruyorsunuz, biraz bekleyin.' : 'You are asking too fast — please wait a moment.');
                    }
                } catch (e) { /* mạng lỗi -> gợi ý theo từ khóa */ }
                typing.remove();
                if (ok) {
                    history.push({ role: 'user', content: text }, { role: 'assistant', content: reply });
                    addMsg('bot', reply);
                    addCards(cards);
                    addLinks(links);
                } else {
                    const ids = localSuggest(text);
                    const soc = localSocial(text);
                    addMsg('bot', reply || (ids.length || soc.length ? tx('chatOffline') : tx('chatNoMatch')));
                    addCards(ids); addLinks(soc);
                }
                busy = false; sendBtn.disabled = false; input.focus();
            }

            function open() {
                if (!panel) return;
                panel.classList.add('show'); opened = true;
                bubble && bubble.classList.remove('show');
                if (!body.children.length) { addMsg('bot', tx('chatHello')).dataset.greet = '1'; addSuggestions(); }
                trackEvent('portal_chat_open', 'chat', currentLang);
                setTimeout(() => input.focus(), 250);
            }
            function close() { panel.classList.remove('show'); opened = false; }

            function applyLang() {
                if (!panel) return;
                panel.querySelector('.chat-head-title').textContent = tx('chatTitle');
                panel.querySelector('.chat-head-sub').textContent = tx('chatSub');
                input.placeholder = tx('chatPlaceholder');
                sendBtn.textContent = tx('chatSend');
                panel.querySelector('.chat-close').title = tx('chatClose');
                if (bubble) bubble.textContent = tx('chatBubble');
                // Lời chào + gợi ý nhanh: nếu chưa bắt đầu hội thoại thì vẽ lại theo ngôn ngữ mới
                if (body && !history.length && !body.querySelector('.chat-msg.user') && body.children.length) {
                    body.innerHTML = ''; addMsg('bot', tx('chatHello')).dataset.greet = '1'; addSuggestions();
                }
                // Lời chào (nội dung tĩnh, không do AI sinh) luôn theo ngôn ngữ hiện tại, kể cả khi đã trò chuyện
                if (body) body.querySelectorAll('[data-greet]').forEach(m => { m.textContent = clean(tx('chatHello')); });
                // Nút thẻ trong các câu trả lời cũ: đổi tên thẻ + nhãn nút theo ngôn ngữ mới (nội dung câu trả lời AI giữ nguyên ngôn ngữ lúc hỏi)
                if (body) body.querySelectorAll('.chat-card-row').forEach(row => {
                    const p = portalById(parseInt(row.dataset.id));
                    if (!p) return;
                    const show = row.querySelector('.chat-card-btn'), go = row.querySelector('.chat-go-btn');
                    if (show) { show.textContent = p.title.split('\n')[0]; show.title = tx('chatShow'); }
                    if (go) go.textContent = tx('chatGo') + ' →';
                });
                const ship = document.getElementById('ship-model');
                if (ship) ship.setAttribute('aria-label', tx('chatTitle'));
            }

            function build() {
                panel = el('div', 'chat-panel');
                panel.setAttribute('role', 'dialog');
                panel.innerHTML =
                    '<div class="chat-head"><div class="chat-avatar"><img src="acme_catamaran_real.png" alt=""></div>' +
                    '<div class="chat-head-text"><div class="chat-head-title"></div><div class="chat-head-sub"></div></div>' +
                    '<button type="button" class="chat-icon-btn chat-close" aria-label="close"><i data-lucide="x" style="width:18px;height:18px"></i></button></div>' +
                    '<div class="chat-body" aria-live="polite"></div>' +
                    '<form class="chat-form"><input class="chat-input" type="text" maxlength="500" autocomplete="off">' +
                    '<button class="chat-send" type="submit"></button></form>';
                document.body.appendChild(panel);
                body = panel.querySelector('.chat-body');
                input = panel.querySelector('.chat-input');
                sendBtn = panel.querySelector('.chat-send');
                panel.querySelector('.chat-close').addEventListener('click', close);
                panel.querySelector('.chat-form').addEventListener('submit', e => { e.preventDefault(); send(input.value); });
                document.addEventListener('keydown', e => { if (e.key === 'Escape' && opened) close(); });

                const ship = document.getElementById('ship-model');
                const wrapper = document.getElementById('global-ship');
                if (ship) {
                    ship.setAttribute('role', 'button'); ship.setAttribute('tabindex', '0');
                    ship.addEventListener('click', e => { e.stopPropagation(); opened ? close() : open(); });
                    ship.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opened ? close() : open(); } });
                }
                if (wrapper) {
                    bubble = el('div', 'ship-bubble');
                    bubble.addEventListener('click', open);
                    wrapper.appendChild(bubble);
                    // Bong bóng chào: hiện mỗi lần mở trang (sau 2 giây, giữ 12 giây) và nhắc lại mỗi 50 giây nếu chưa mở chat; rê chuột vào thuyền cũng hiện
                    const pop = (ms) => { if (opened) return; bubble.classList.add('show'); setTimeout(() => bubble.classList.remove('show'), ms); };
                    setTimeout(() => pop(12000), 2000);
                    setInterval(() => { if (!document.hidden) pop(8000); }, 50000);
                    if (ship) ship.addEventListener('mouseenter', () => pop(6000));
                }
                applyLang();
                if (window.lucide) lucide.createIcons();
            }

            // Ghép vào renderApp để đổi ngôn ngữ thì khung chat đổi theo
            const baseRender = renderApp;
            renderApp = function () { baseRender(); applyLang(); };
            window.portalChatApplyLang = applyLang;

            document.addEventListener('DOMContentLoaded', () => setTimeout(build, 0));
        })();
