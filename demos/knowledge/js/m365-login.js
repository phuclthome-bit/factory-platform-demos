/* Đăng nhập Microsoft 365 cho Acme Knowledge (Auth Code + PKCE, không client secret) — mở cửa sổ popup để KHÔNG mất trạng thái đang làm
   (loginTarget: tắt màn hình xưởng, nhập liệu...). Lần đầu: liên kết email Microsoft với tài khoản Knowledge (nhập ID + mật khẩu 1 lần).
   Backend: POST /api/acme-m365-login, /api/acme-m365-link (xác minh ID token ở server). */
// Bật (true) SAU KHI IT đã đăng ký Redirect URI https://hub.example.com/Acme_Knowledge/auth/callback.html và backend đã chạy bản mới.
const M365K_ENABLED = true;
const M365K = { clientId: '00000000-0000-0000-0000-000000000000', authority: 'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001', callbackPath: '/Acme_Knowledge/auth/callback.html', pending: null, popup: null };
window.__m365Pending = null; // {idToken, nonce, email} khi email chưa liên kết → lần bấm "Đăng Nhập" kế tiếp sẽ liên kết

function m365KAvailable() {
    return M365K_ENABLED && window.isSecureContext && !!(window.crypto && crypto.subtle) && ['hub.example.com', 'localhost'].includes(location.hostname);
}
const m365KB64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const m365KRnd = (n) => m365KB64u(crypto.getRandomValues(new Uint8Array(n)));

function m365KShowError(text, isInfo) {
    const box = document.getElementById('loginError'), txt = document.getElementById('loginErrorText');
    if (!box || !txt) { alert(text); return; }
    txt.innerText = text;
    box.classList.toggle('bg-blue-50', !!isInfo); box.classList.toggle('text-blue-700', !!isInfo); box.classList.toggle('border-blue-100', !!isInfo);
    box.classList.toggle('bg-red-50', !isInfo); box.classList.toggle('text-red-500', !isInfo); box.classList.toggle('border-red-100', !isInfo);
    box.classList.remove('hidden');
}

async function startM365KnowledgeLogin() {
    if (!m365KAvailable()) return;
    window.__m365Pending = null;
    const popup = window.open('', 'm365login', 'width=520,height=700'); // mở ngay trong lúc bấm chuột để không bị chặn popup
    if (!popup) { m365KShowError(currentLang === 'vi' ? 'Trình duyệt đã chặn cửa sổ đăng nhập — hãy cho phép popup cho trang này rồi thử lại.' : 'The browser blocked the sign-in window — allow pop-ups for this site and try again.'); return; }
    const verifier = m365KRnd(48), state = m365KRnd(18), nonce = m365KRnd(18);
    const challenge = m365KB64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    M365K.pending = { verifier, state, nonce, t: Date.now() }; M365K.popup = popup;
    const p = new URLSearchParams({ client_id: M365K.clientId, response_type: 'code', redirect_uri: location.origin + M365K.callbackPath, response_mode: 'query', scope: 'openid profile email User.Read', state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account' });
    popup.location.href = M365K.authority + '/oauth2/v2.0/authorize?' + p;
}

window.addEventListener('message', async (ev) => {
    const d = ev.data || {};
    if (d.type !== 'm365-callback' || ev.origin !== location.origin || !M365K.pending || ev.source !== M365K.popup) return;
    const pend = M365K.pending; M365K.pending = null;
    try { M365K.popup.close(); } catch (e) { /* đã đóng */ }
    const vi = currentLang === 'vi';
    if (d.error) { m365KShowError((vi ? 'Đăng nhập Microsoft không thành công: ' : 'Microsoft sign-in did not complete: ') + d.error); return; }
    if (!d.code || d.state !== pend.state || Date.now() - pend.t > 15 * 60 * 1000) { m365KShowError(vi ? 'Phiên đăng nhập Microsoft không hợp lệ, vui lòng thử lại.' : 'Invalid Microsoft sign-in session, please try again.'); return; }
    let idToken = '';
    try {
        const r = await fetch(M365K.authority + '/oauth2/v2.0/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: M365K.clientId, grant_type: 'authorization_code', code: d.code, redirect_uri: location.origin + M365K.callbackPath, code_verifier: pend.verifier, scope: 'openid profile email User.Read' }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.id_token) { m365KShowError((vi ? 'Không lấy được thông tin đăng nhập từ Microsoft: ' : 'Could not get the sign-in token from Microsoft: ') + String(j.error_description || j.error || r.status).split('\r')[0].slice(0, 200)); return; }
        idToken = j.id_token;
    } catch (e) { m365KShowError(vi ? 'Không kết nối được Microsoft (cần truy cập được login.microsoftonline.com).' : 'Cannot reach Microsoft (login.microsoftonline.com must be reachable).'); return; }
    const res = await m365KPost('acme-m365-login', { idToken, nonce: pend.nonce });
    if (res.ok) { await completeAdminLogin({ id: res.data.id, foundAccount: { id: res.data.id, role: res.data.role, name: res.data.name, line: res.data.line }, acmeToken: res.data.token, loginErrorMsg: null }); return; }
    if (res.status === 403 && res.data && res.data.code === 'not_linked') {
        window.__m365Pending = { idToken, nonce: pend.nonce, email: res.data.email };
        m365KShowError((vi ? `Email ${res.data.email} chưa liên kết với tài khoản Knowledge. Nhập ID + mật khẩu Knowledge của bạn bên dưới rồi bấm "Đăng Nhập" (chỉ cần làm một lần).` : `Email ${res.data.email} is not linked to a Knowledge account yet. Enter your Knowledge ID + password below and click "Login" (one time only).`), true);
        const idEl = document.getElementById('adminId'); if (idEl) idEl.focus();
        return;
    }
    m365KShowError((res.data && typeof res.data.detail === 'string') ? res.data.detail : (vi ? 'Đăng nhập Microsoft không thành công.' : 'Microsoft sign-in failed.'));
});

async function m365KPost(endpoint, body) {
    const urls = (typeof getBackendApiUrls === 'function') ? getBackendApiUrls(endpoint) : [];
    for (const url of urls) {
        try {
            const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            const data = await r.json().catch(() => ({}));
            if (r.status !== 404 && r.status < 500) return { ok: r.ok, status: r.status, data };
        } catch (e) { /* thử đường dẫn dự phòng tiếp theo */ }
    }
    return { ok: false, status: 0, data: null };
}

/* Gọi từ verifyAdmin(): nếu đang chờ liên kết (email Microsoft chưa gắn tài khoản) thì dùng ID + mật khẩu vừa nhập để liên kết rồi đăng nhập. Trả true nếu đã xử lý. */
async function m365KTryLink() {
    const pend = window.__m365Pending;
    if (!pend) return false;
    const id = document.getElementById('adminId').value.trim(), rawPass = document.getElementById('adminPass').value.trim();
    const vi = currentLang === 'vi';
    if (!id || !rawPass) { m365KShowError(vi ? 'Nhập ID và mật khẩu Knowledge để liên kết.' : 'Enter your Knowledge ID and password to link.'); return true; }
    const res = await m365KPost('acme-m365-link', { idToken: pend.idToken, nonce: pend.nonce, id, passwordHash: await hashPassword(rawPass) });
    if (res.ok) {
        window.__m365Pending = null;
        await completeAdminLogin({ id: res.data.id, foundAccount: { id: res.data.id, role: res.data.role, name: res.data.name, line: res.data.line }, acmeToken: res.data.token, loginErrorMsg: null });
        return true;
    }
    m365KShowError((res.data && typeof res.data.detail === 'string') ? res.data.detail : (vi ? 'Không liên kết được, thử lại.' : 'Could not link, please try again.'));
    return true;
}

document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('m365KBox');
    if (box) box.classList.toggle('hidden', !m365KAvailable());
});

window.startM365KnowledgeLogin = function () { alert('Demo: Microsoft 365 sign-in is disabled. Use any ID and password.'); };
