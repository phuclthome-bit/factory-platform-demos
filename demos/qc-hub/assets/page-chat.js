'use strict';
/* ───────────────────────── QC Assistant: chatbot nổi ở góc phải (giống CID Assistant) ─────────────────────────
   Hỏi đáp về phiếu phản hồi, tài liệu, tàu, dashboard và cách dùng các màn hình. Chỉ đọc: câu trả lời lấy từ dữ liệu thật qua công cụ phía server;
   khi người dùng muốn tạo phiếu, trợ lý chỉ soạn BẢN NHÁP rồi mở vào biểu mẫu để người dùng xem lại và tự gửi. */
QC.chat = (function () {
  const MAX_STORED = 30;
  const st = { open: false, busy: false, msgs: [], loaded: false, seen: false, pending: [] };  // pending = ảnh đang đính kèm (chưa gửi)
  const MAX_IMG = 3;
  const key = () => 'qc_chat_' + ((QC.me && QC.me.email) || '');
  function load() {
    if (st.loaded) return; st.loaded = true;
    try { st.msgs = JSON.parse(localStorage.getItem(key()) || '[]').filter(m => m && m.role && typeof m.content === 'string'); st.seen = !!localStorage.getItem('qc_chat_seen'); } catch (e) { st.msgs = []; }
  }
  function save() { try { localStorage.setItem(key(), JSON.stringify(st.msgs.slice(-MAX_STORED).map(m => ({ role: m.role, content: m.content, draft: m.draft || null, images: m.images || null, nimg: m.imgs ? m.imgs.length : (m.nimg || 0) })))); } catch (e) { /* bỏ qua */ } }

  /* ảnh đính kèm: thu nhỏ ≤1280px, JPEG — giữ File (để chuyển sang biểu mẫu khi tạo phiếu) + base64 (để gửi cho trợ lý) */
  async function prepImage(file) {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    return { file: new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }), dataUrl };
  }
  async function addFiles(list) {
    for (const f of [...list]) {
      if (st.pending.length >= MAX_IMG) { toast(t('At most {n} photos per message', { n: MAX_IMG })); break; }
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast(t('Only JPG, PNG or WebP photos')); continue; }
      try { st.pending.push(await prepImage(f)); } catch (e) { toast(t('Cannot read this photo')); }
    }
    strip();
  }
  function strip() {
    const e = ui(); clear(e.strip); e.strip.classList.toggle('hidden', !st.pending.length);
    st.pending.forEach((x, i) => e.strip.append(h('span', { class: 'qc-att' }, h('img', { src: x.dataUrl, alt: '' }), h('button', { type: 'button', 'aria-label': t('Remove'), onclick: () => { st.pending.splice(i, 1); strip(); } }, '✕'))));
  }

  /* màn hình đang xem → gửi kèm để trợ lý trả lời đúng ngữ cảnh */
  function context() {
    const parts = (location.hash.replace(/^#/, '') || '/').split('?')[0].split('/').filter(Boolean), k = parts[0] || 'home';
    const c = { page: k };
    if (k === 'reports') { if (parts[1] === 'new') c.page = 'reportNew'; else if (parts[1]) { c.page = 'reportDetail'; c.reportCode = (QC.ctx && QC.ctx.reportCode) || undefined; } else c.tab = (QC.state.reports && QC.state.reports.view) || 'all'; }
    if (k === 'boats' && parts[1]) { c.page = 'boatDetail'; c.boat = decodeURIComponent(parts[1]); }
    if (k === 'dashboard') c.tab = (QC.state.dash && QC.state.dash.tab) || 'quality';
    if (k === 'docs') c.tab = (QC.state.docs && QC.state.docs.tab) || 'active';
    return c;
  }

  function robot(size) {
    const s = sv('svg', { viewBox: '0 0 64 64', width: size, height: size, 'aria-hidden': 'true' });
    s.append(sv('circle', { cx: 32, cy: 32, r: 31, fill: '#e8f0ff' }), sv('line', { x1: 32, y1: 8, x2: 32, y2: 15, stroke: '#1d4ed8', 'stroke-width': 2.2, 'stroke-linecap': 'round' }), sv('circle', { cx: 32, cy: 7, r: 3.2, fill: '#67e8f9', stroke: '#1d4ed8', 'stroke-width': 1 }),
      sv('circle', { cx: 11, cy: 28, r: 4.2, fill: '#1d4ed8' }), sv('circle', { cx: 53, cy: 28, r: 4.2, fill: '#1d4ed8' }), sv('rect', { x: 14, y: 14, width: 36, height: 28, rx: 11, fill: '#fff', stroke: '#1d4ed8', 'stroke-width': 3 }),
      sv('rect', { x: 19, y: 20, width: 26, height: 15, rx: 6.5, fill: '#0b1b3a' }), sv('circle', { cx: 26, cy: 27.5, r: 2.8, fill: '#67e8f9' }), sv('circle', { cx: 38, cy: 27.5, r: 2.8, fill: '#67e8f9' }),
      sv('rect', { x: 19, y: 44, width: 26, height: 14, rx: 6, fill: '#1d4ed8' }), sv('text', { x: 32, y: 54.2, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 800, fill: '#fff', 'font-family': 'Arial, sans-serif' }, 'QC'));
    return s;
  }

  const CODE_RE = /\b(SW\d{3,4}-[A-Z0-9]+-(?:\d{3}|R\d+)|TRI-[A-Z0-9]+-(?:\d{3}|R\d+)|QFR-\d{4}-\d{6}|Acme-[A-Z]{2,6}-[A-Z]{2,6}-\d{1,3}(?:-[A-Z0-9]{2,8})*)\b/g;
  /* văn bản → DOM an toàn: xuống dòng, **đậm**, gạch đầu dòng; mã phiếu thành liên kết mở danh sách phiếu đúng mã đó */
  function render(text) {
    const wrap = h('div', { class: 'qc-msg-t' });
    String(text).split('\n').forEach((line, i) => {
      if (i) wrap.append(h('br'));
      line.split(/(\*\*[^*]+\*\*)/).forEach(seg => {
        const bold = /^\*\*[^*]+\*\*$/.test(seg), s = bold ? seg.slice(2, -2) : seg;
        const host = bold ? h('b') : wrap;
        let last = 0, m; CODE_RE.lastIndex = 0;
        while ((m = CODE_RE.exec(s))) {
          if (m.index > last) host.append(document.createTextNode(s.slice(last, m.index)));
          host.append(/^(SW|TRI|QFR)/.test(m[0]) ? h('a', { href: '#/reports?q=' + encodeURIComponent(m[0]), text: m[0] }) : h('span', { class: 'code-tag', text: m[0] }));
          last = m.index + m[0].length;
        }
        if (last < s.length) host.append(document.createTextNode(s.slice(last)));
        if (bold) wrap.append(host);
      });
    });
    return wrap;
  }

  const SUGGEST = () => QC.lang === 'en'
    ? ['How many open reports does boat SC635 have?', 'Top 5 causes of defects this year', 'Find the AM1370 handover checklist', 'What is waiting for me?', 'How do I see the photos of a report?']
    : ['Tàu SC635 có bao nhiêu phiếu đang mở?', 'Top 5 nguyên nhân gây lỗi năm nay', 'Tìm checklist bàn giao AM1370', 'Việc nào đang chờ tôi xử lý?', 'Làm sao xem ảnh của một phiếu?'];

  let els = null;
  function ui() {
    if (els && els.root.isConnected) return els;
    load();
    const list = h('div', { class: 'qc-chat-list', 'aria-live': 'polite' });
    const input = h('textarea', { rows: 1, maxlength: 2000, 'aria-label': t('Ask QC Assistant'), placeholder: t('Ask about reports, documents, boats…') });
    const send = h('button', { type: 'button', class: 'qc-chat-send', 'aria-label': t('Send') }, icon('send', 18));
    const fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, class: 'hidden', 'aria-hidden': 'true', tabindex: -1 });
    const attach = h('button', { type: 'button', class: 'qc-chat-attach', 'aria-label': t('Attach a photo'), title: t('Attach a photo'), onclick: () => fileIn.click() }, icon('image', 18));
    const stripEl = h('div', { class: 'qc-att-strip hidden' });
    fileIn.addEventListener('change', () => { addFiles(fileIn.files); fileIn.value = ''; });
    input.addEventListener('paste', ev => { const fs = [...(ev.clipboardData ? ev.clipboardData.files : [])].filter(f => f.type.startsWith('image/')); if (fs.length) { ev.preventDefault(); addFiles(fs); } });
    const panel = h('div', { class: 'qc-chat-panel' + (st.open ? '' : ' hidden'), role: 'dialog', 'aria-label': 'QC Assistant' },
      h('div', { class: 'qc-chat-h' }, h('span', { class: 'qc-chat-av' }, robot(32)), h('div', { class: 'qc-chat-title' }, h('b', { text: 'QC Assistant' }), h('div', { class: 'small', text: t('Reports · documents · boats · how-to') })),
        h('button', { type: 'button', class: 'icon-btn qc-chat-ic', 'aria-label': t('Clear conversation'), title: t('Clear conversation'), onclick: () => { st.msgs = []; save(); paint(); } }, icon('trash', 16)),
        h('button', { type: 'button', class: 'icon-btn qc-chat-ic', 'aria-label': t('Close'), onclick: () => toggle(false) }, '✕')), list,
      h('div', { class: 'qc-chat-f' }, stripEl, h('div', { class: 'qc-chat-row' }, attach, input, send), fileIn));
    panel.addEventListener('dragover', ev => ev.preventDefault()); panel.addEventListener('drop', ev => { ev.preventDefault(); if (ev.dataTransfer && ev.dataTransfer.files.length) addFiles(ev.dataTransfer.files); });
    const fab = h('button', { type: 'button', class: 'qc-chat-fab', 'aria-label': t('Open QC Assistant'), title: 'QC Assistant', onclick: () => toggle() }, robot(48));
    const tip = h('div', { class: 'qc-chat-tip' + (st.seen || st.open ? ' hidden' : ''), text: t('Ask me!') });
    const root = h('div', { class: 'qc-chat no-print' }, panel, tip, fab);
    send.addEventListener('click', () => ask(input.value, input));
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input.value, input); } });
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 96) + 'px'; });
    els = { root, panel, list, input, tip, send, strip: stripEl };
    return els;
  }

  function paint() {
    const e = ui(); clear(e.list);
    if (!st.msgs.length) {
      e.list.append(h('div', { class: 'qc-chat-empty' }, h('span', { class: 'qc-chat-av big' }, robot(54)), h('p', { text: t('Hi! I can look up feedback reports, documents, boats and statistics, and explain how to use QC Hub.') }),
        h('div', { class: 'qc-chat-sug' }, SUGGEST().map(q => h('button', { type: 'button', class: 'chip-btn', onclick: () => ask(q) }, q)))));
    }
    st.msgs.forEach(m => {
      const b = h('div', { class: 'qc-msg ' + m.role });
      if (m.imgs && m.imgs.length) b.append(h('div', { class: 'qc-msg-imgs' }, m.imgs.map(u => h('img', { src: u, alt: '' }))));
      else if (m.nimg) b.append(h('div', { class: 'muted small', text: '📎 ' + t('{n} photo(s)', { n: m.nimg }) }));
      b.append(render(m.content));
      if (m.images && m.images.length) b.append(h('div', { class: 'qc-msg-imgs click' }, m.images.map((g, i) => h('button', { type: 'button', class: 'qc-img-btn', 'aria-label': g.title, onclick: () => lightbox(m.images.map(x => ({ src: `${API}/${x.full}`, title: x.title })), i) }, h('img', { src: `${API}/${g.thumb}`, alt: g.title, loading: 'lazy' })))));
      if (m.draft) b.append(h('button', { type: 'button', class: 'btn sm primary', onclick: () => { QC.state.reportDraft = m.draft; QC.state.reportDraftFiles = m.files || null; toggle(false); location.hash = '#/reports/new'; } }, icon('edit', 14), t('Open the draft in the form')));
      e.list.append(b);
    });
    if (st.busy) e.list.append(h('div', { class: 'qc-msg assistant' }, h('span', { class: 'spin' })));
    e.list.scrollTop = e.list.scrollHeight;
  }

  async function ask(text, input) {
    text = String(text || '').trim(); const att = st.pending.splice(0); if ((!text && !att.length) || st.busy) { st.pending.push(...att); return; }
    if (input) { input.value = ''; input.style.height = 'auto'; }
    strip();
    const history = st.msgs.slice(-12).map(m => ({ role: m.role, content: m.content }));
    st.msgs.push({ role: 'user', content: text || t('(photo)'), imgs: att.map(x => x.dataUrl) }); st.busy = true; paint();
    try {
      const r = await api('POST', '/chatbot/message', { message: text, images: att.map(x => ({ mime: 'image/jpeg', data: x.dataUrl.split(',')[1] })), history, lang: QC.lang, pageContext: context() });
      st.msgs.push({ role: 'assistant', content: r.reply, draft: r.draftReport || null, images: r.images && r.images.length ? r.images : null, files: att.length && r.draftReport ? att.map(x => x.file) : null });
    } catch (e) { st.msgs.push({ role: 'assistant', content: e.status === 429 ? t('You are asking too fast — please wait a moment.') : (e.message || t('The assistant is not available right now.')) }); }
    st.busy = false; save(); paint();
  }

  function toggle(on) {
    const e = ui(); st.open = on == null ? !st.open : on;
    e.panel.classList.toggle('hidden', !st.open);
    if (st.open) { st.seen = true; try { localStorage.setItem('qc_chat_seen', '1'); } catch (x) { /* bỏ qua */ } e.tip.classList.add('hidden'); paint(); setTimeout(() => e.input.focus(), 50); }
  }

  /* gắn vào trang (gọi lại sau mỗi lần shell() dựng lại <body>) */
  function mountChat() {
    if (!QC.me) return;
    const e = ui(); if (!document.body.contains(e.root)) document.body.append(e.root);
    if (st.open) paint();
  }
  return { mount: mountChat, open: () => toggle(true) };
})();
