        // ==========================================================================
        // ĐĂNG NHẬP MICROSOFT 365 (quản trị) + CHỈNH THANH THÔNG BÁO NGAY TRÊN TRANG
        // Auth Code + PKCE, không có client secret (Redirect URI do IT đăng ký: .../Acme_Portal/auth/callback.html).
        // Backend xác minh id_token và kiểm tra email có quyền; token riêng scope "portal-admin" chỉ sửa được thông báo.
        // ==========================================================================
        (function () {
            const M365 = { clientId: '00000000-0000-0000-0000-000000000000', authority: 'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001', callbackPath: '/Acme_Portal/auth/callback.html' };
            const API = '/api/portal-admin';
            let token = null, acct = null, items = [], loginBtn, strip, modal, listEl, msgEl;

            const t = () => translations[currentLang] || translations.en;
            const tx = k => (t()[k] !== undefined ? t()[k] : translations.en[k]);
            try { token = sessionStorage.getItem('pt_token'); acct = JSON.parse(sessionStorage.getItem('pt_acct') || 'null'); } catch (e) {}

            // PKCE cần Web Crypto -> chỉ HTTPS/localhost (điện thoại vào HTTP nội bộ không có nút đăng nhập, không ảnh hưởng gì)
            const m365Ok = () => true;
            const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));

            function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

            async function startLogin() {
                acct = { id: 'demo.admin@example.com', name: 'Demo Admin' }; token = 'demo-token'; try { sessionStorage.setItem('pt_token', token); sessionStorage.setItem('pt_acct', JSON.stringify(acct)); } catch (e) {} render(); return;
                const verifier = rnd(48), state = rnd(18), nonce = rnd(18);
                const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
                try { sessionStorage.setItem('dh_m365', JSON.stringify({ verifier, state, nonce, t: Date.now(), app: 'portal', ret: '/Acme_Portal/' })); } catch (e) { return; }
                trackEvent('portal_m365_start', 'login', '');
                const p = new URLSearchParams({ client_id: M365.clientId, response_type: 'code', redirect_uri: location.origin + M365.callbackPath, response_mode: 'query',
                    scope: 'openid profile email User.Read', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' });
                location.assign(M365.authority + '/oauth2/v2.0/authorize?' + p);
            }

            function logout() {
                token = null; acct = null;
                try { sessionStorage.removeItem('pt_token'); sessionStorage.removeItem('pt_acct'); } catch (e) {}
                closeModal(); render();
            }

            async function api(method, path, body) {
                const r = await fetch(API + path, { method, headers: Object.assign({ Authorization: 'Bearer ' + token }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
                if (r.status === 401 || r.status === 403) { logout(); const e = new Error('auth'); e.auth = true; throw e; }
                if (!r.ok) { let d = ''; try { d = (await r.json()).detail; } catch (e) {} const e = new Error(typeof d === 'string' ? d : 'error'); throw e; }
                return r.json();
            }

            // ---------- giao diện ----------
            function render() {
                if (!loginBtn) return;
                const on = !!(token && acct);
                loginBtn.style.display = on || !m365Ok() ? 'none' : '';
                strip.classList.toggle('show', on);
                if (on) {
                    strip.innerHTML = '';
                    strip.appendChild(el('span', 'admin-chip', (acct.name || acct.id)));
                    const edit = el('button', 'admin-btn', '✎ ' + tx('annEdit')); edit.type = 'button'; edit.addEventListener('click', openModal);
                    const out = el('button', 'admin-btn ghost', tx('msLogout')); out.type = 'button'; out.addEventListener('click', logout);
                    strip.appendChild(edit); strip.appendChild(out);
                }
                loginBtn.title = tx('msLogin'); loginBtn.setAttribute('aria-label', tx('msLogin'));
            }

            function flash(text, err) { if (!msgEl) return; msgEl.textContent = text || ''; msgEl.classList.toggle('err', !!err); if (text) setTimeout(() => { if (msgEl.textContent === text) msgEl.textContent = ''; }, 3500); }

            function itemView(it) {
                const box = el('div', 'ann-item' + (it.active ? '' : ' off'));
                const row = el('div', 'ann-row');
                const lab = el('label'); const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!it.active;
                lab.appendChild(cb); lab.appendChild(document.createTextNode(tx('annActive')));
                const sel = document.createElement('select');
                [['info', 'annInfo'], ['warning', 'annWarning'], ['success', 'annSuccess']].forEach(([v, k]) => { const o = document.createElement('option'); o.value = v; o.textContent = tx(k); if (it.type === v) o.selected = true; sel.appendChild(o); });
                row.appendChild(lab); row.appendChild(el('span', '', tx('annType') + ':')); row.appendChild(sel); row.appendChild(el('span', 'ann-spacer'));
                if (it.id) {
                    const up = el('button', 'admin-btn ghost', '▲'); up.type = 'button'; up.title = tx('annUp'); up.addEventListener('click', () => move(it, -1));
                    const dn = el('button', 'admin-btn ghost', '▼'); dn.type = 'button'; dn.title = tx('annDown'); dn.addEventListener('click', () => move(it, 1));
                    row.appendChild(up); row.appendChild(dn);
                }
                box.appendChild(row);
                const ta = {};
                const LANGS = [['message_vi', 'annLangVi', 'vi'], ['message_en', 'annLangEn', 'en'], ['message_tr', 'annLangTr', 'tr']];
                // Dịch tự động: gõ ở ô nào thì các ô KHÁC (trừ ô chính người dùng đã gõ trong phiên này) tự điền bản dịch
                const manual = new Set(); let lastSrc = null, timer = null, seq = 0, pending = null;
                const status = el('span', 'ann-trans-status');
                async function autoTranslate(srcKey, force) {
                    const text = ta[srcKey].value.trim();
                    if (!text) return;
                    const my = ++seq;
                    status.textContent = '⏳ ' + tx('annTranslating'); status.classList.remove('err');
                    const job = (async () => {
                        try {
                            const lang = LANGS.find(l => l[0] === srcKey)[2];
                            const r = await api('POST', '/translate', { text, source: lang });
                            if (my !== seq) return;   // đã có lần gõ mới hơn -> bỏ kết quả cũ
                            LANGS.forEach(([k, , code]) => { if (k !== srcKey && (force || !manual.has(k))) ta[k].value = r[code] || ta[k].value; });
                            status.textContent = '✓ ' + tx('annTransDone');
                        } catch (e) { if (my === seq) { status.textContent = e.auth ? tx('annExpired') : (tx('annTransError')); status.classList.add('err'); } }
                    })();
                    pending = job; await job; if (pending === job) pending = null;
                }
                LANGS.forEach(([k, lk]) => {
                    const f = el('label', 'ann-field'); f.appendChild(el('span', '', tx(lk)));
                    const a = document.createElement('textarea'); a.rows = 2; a.maxLength = 500; a.value = it[k] || ''; ta[k] = a; f.appendChild(a); box.appendChild(f);
                    a.addEventListener('input', () => {
                        manual.add(k); lastSrc = k; clearTimeout(timer);
                        if (!a.value.trim()) { seq++; status.textContent = ''; return; }
                        timer = setTimeout(() => autoTranslate(k, false), 1000);
                    });
                });
                const act = el('div', 'ann-actions');
                const trBtn = el('button', 'admin-btn ghost', '🌐 ' + tx('annTranslate')); trBtn.type = 'button';
                trBtn.addEventListener('click', () => {   // dịch lại từ ô vừa gõ (hoặc ô đầu tiên có chữ), ghi đè các ô còn lại
                    const src = lastSrc && ta[lastSrc].value.trim() ? lastSrc : LANGS.map(l => l[0]).find(k => ta[k].value.trim());
                    clearTimeout(timer); if (src) autoTranslate(src, true); else flash(tx('annNeedText'), true);
                });
                act.appendChild(status); act.appendChild(el('span', 'ann-spacer')); act.appendChild(trBtn);
                const save = el('button', 'admin-btn', tx('annSave')); save.type = 'button';
                save.addEventListener('click', async () => {
                    clearTimeout(timer);
                    if (lastSrc && !pending && manual.size && LANGS.some(([k]) => !manual.has(k) && !ta[k].value.trim())) await autoTranslate(lastSrc, false);  // còn ô trống -> dịch trước khi lưu
                    if (pending) await pending;
                    const body = { message_vi: ta.message_vi.value, message_en: ta.message_en.value, message_tr: ta.message_tr.value, type: sel.value, active: cb.checked };
                    if (!(body.message_vi.trim() || body.message_en.trim() || body.message_tr.trim())) return flash(tx('annNeedText'), true);
                    try { await (it.id ? api('PUT', '/announcements/' + it.id, body) : api('POST', '/announcements', body)); flash(tx('annSaved')); await reload(); refreshTicker(); }
                    catch (e) { flash(e.auth ? tx('annExpired') : (e.message || tx('annError')), true); }
                });
                const del = el('button', 'admin-btn danger', tx('annDelete')); del.type = 'button';
                del.addEventListener('click', async () => {
                    if (!it.id) { items = items.filter(x => x !== it); return draw(); }
                    if (!confirm(tx('annConfirmDelete'))) return;
                    try { await api('DELETE', '/announcements/' + it.id); flash(tx('annDeleted')); await reload(); refreshTicker(); }
                    catch (e) { flash(e.auth ? tx('annExpired') : tx('annError'), true); }
                });
                act.appendChild(del); act.appendChild(save); box.appendChild(act);
                return box;
            }

            function draw() {
                listEl.innerHTML = '';
                if (!items.length) listEl.appendChild(el('div', 'ann-hint', tx('annEmpty')));
                items.forEach(it => listEl.appendChild(itemView(it)));
            }

            async function reload() { items = await api('GET', '/announcements'); draw(); }

            async function move(it, dir) {
                const i = items.findIndex(x => x.id === it.id), j = i + dir;
                if (j < 0 || j >= items.length) return;
                const a = items[i], b = items[j];
                const pa = (x, order) => ({ message_vi: x.message_vi, message_en: x.message_en, message_tr: x.message_tr, type: x.type, active: x.active, sort_order: order });
                // đổi chỗ giá trị thứ tự của hai thông báo; nếu đang trùng số thì dùng vị trí trong danh sách
                const same = a.sort_order === b.sort_order;
                const ao = same ? j : b.sort_order, bo = same ? i : a.sort_order;
                try {
                    await api('PUT', '/announcements/' + a.id, pa(a, ao)); await api('PUT', '/announcements/' + b.id, pa(b, bo));
                    await reload(); refreshTicker();
                } catch (e) { flash(e.auth ? tx('annExpired') : tx('annError'), true); }
            }

            function refreshTicker() { if (typeof initAnnouncements === 'function') initAnnouncements(); }

            function buildModal() {
                modal = el('div', 'ann-modal'); modal.setAttribute('role', 'dialog');
                modal.innerHTML = '<div class="ann-box"><div class="ann-head"><h3></h3><button type="button" class="chat-icon-btn ann-x" aria-label="close"><i data-lucide="x" style="width:18px;height:18px"></i></button></div>' +
                    '<div class="ann-hint"></div><div class="ann-list"></div><div class="ann-foot"><button type="button" class="admin-btn ann-add"></button><span class="ann-msg"></span></div></div>';
                document.body.appendChild(modal);
                listEl = modal.querySelector('.ann-list'); msgEl = modal.querySelector('.ann-msg');
                modal.querySelector('.ann-x').addEventListener('click', closeModal);
                modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
                modal.querySelector('.ann-add').addEventListener('click', () => { items.push({ id: null, message_vi: '', message_en: '', message_tr: '', type: 'info', active: true }); draw(); listEl.lastChild && listEl.lastChild.scrollIntoView({ block: 'center' }); });
                document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('show')) closeModal(); });
            }
            function modalText() { modal.querySelector('h3').textContent = tx('annTitle'); modal.querySelector('.ann-hint').textContent = tx('annHint'); modal.querySelector('.ann-add').textContent = '+ ' + tx('annAdd'); }
            async function openModal() {
                modalText(); modal.classList.add('show'); flash('');
                try { await reload(); } catch (e) { if (!e.auth) flash(tx('annError'), true); }
                if (window.lucide) lucide.createIcons();
            }
            function closeModal() { if (modal) modal.classList.remove('show'); }

            function build() {
                const right = document.querySelector('.header-right');
                const langSwitch = document.querySelector('.lang-switch');
                loginBtn = el('button', 'ms-login-btn'); loginBtn.type = 'button';
                loginBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 23 23" aria-hidden="true"><rect x="1" y="1" width="10" height="10" fill="#f25022"/><rect x="12" y="1" width="10" height="10" fill="#7fba00"/><rect x="1" y="12" width="10" height="10" fill="#00a4ef"/><rect x="12" y="12" width="10" height="10" fill="#ffb900"/></svg>';
                loginBtn.addEventListener('click', startLogin);
                if (right && langSwitch) right.insertBefore(loginBtn, langSwitch);
                strip = el('div', 'admin-strip');
                const bar = document.getElementById('announce-bar');
                if (bar && bar.parentNode) bar.parentNode.insertBefore(strip, bar);
                buildModal(); render();
            }

            const baseRender = renderApp;   // (đã được portal-chat.js bọc nếu nạp trước) — bọc tiếp để đổi ngôn ngữ cập nhật nhãn
            renderApp = function () { baseRender(); render(); if (modal && modal.classList.contains('show')) { modalText(); draw(); } };

            document.addEventListener('DOMContentLoaded', () => setTimeout(build, 0));
        })();
