'use strict';
/* Giám sát khói/cháy — camera Parking Driveway. GIAI ĐOẠN 1: chỉ ghi log, KHÔNG gửi cảnh báo cho ai.
   Dữ liệu do dịch vụ fire-watch ghi; trang này đọc, hiện khung hình hiện tại, danh sách sự kiện nghi ngờ và cho HSE đánh giá (đúng / báo nhầm). */
HSE.pages.fire = async function (view) {
  let timer = null;
  const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
  const draw = async (first) => {
    const d = await api('GET', '/fire/status?days=7');
    const st = d.status || {}, sm = d.summary, today = new Date().toISOString().slice(0, 10);
    const age = st.t ? Math.max(0, Math.round(Date.now() / 1000 - st.t)) : null;
    const hours = (d.stats.find(x => x.day === today) || { hours: {} }).hours;
    const top = Object.values(hours).reduce((m, v) => Math.max(m, v[1] || 0), 0);
    const banner = h('div', { class: 'card', style: { borderLeft: '4px solid var(--gold, #c9a227)', padding: '12px 16px' } },
      h('b', { text: t('Phase 1 — log only') }), h('span', { text: ' · ' + t('No alert is sent to anyone (test mode: the admin gets a trial Zalo message). This camera view is used only to detect smoke / fire, not to identify people. It supplements — never replaces — the certified fire detection system.') }));
    const tiles = h('div', { class: 'tiles' },
      tile(t('Service'), d.alive ? t('Running') : t('Stopped'), { text: age == null ? '' : t('last frame {n}s ago', { n: age }) }, { cls: d.alive ? 'ok' : 'bad' }),
      tile(t('Suspect events (7 days)'), sm.events, { text: t('{n} reviewed', { n: sm.reviewed }) }),
      tile(t('Test detections (7 days)'), sm.test || 0, { text: t('single frame, lower threshold') }, { cls: sm.test ? 'warn' : '' }),
      tile(t('Marked false alarm'), sm.false, { text: sm.reviewed ? Math.round(100 * sm.false / sm.reviewed) + '% ' + t('of reviewed') : t('none reviewed yet') }, { cls: sm.false > 0 ? 'warn' : '' }),
      tile(t('Confirmed real'), sm.real, null, { cls: sm.real ? 'bad' : 'ok' }),
      tile(t('Highest score today'), top ? top.toFixed(2) : '0.00', { text: st.cfg ? t('suspect threshold {n}', { n: st.cfg.score_suspect }) : '' }));
    const liveImg = h('img', { alt: t('Current frame'), style: { width: '100%', maxWidth: '720px', borderRadius: '8px', display: 'block' }, src: d.has_live ? `${API}/fire/live.jpg?t=${Date.now()}` : '' });
    const liveCard = card(t('Current frame'), d.has_live ? h('div', {}, liveImg, h('div', { class: 'muted small', text: t('Refreshes about every 10 seconds. Camera: Parking Driveway (sub-stream).') })) : empty(t('No frame yet')));
    const verdictBtns = (e) => {
      const set = async (v) => { try { await api('PUT', `/fire/events/${e.id}/review`, { verdict: v }); toast(t('Saved')); draw(false).catch(fail); } catch (x) { fail(x); } };
      return h('span', { class: 'nowrap' },
        h('button', { class: 'btn sm' + (e.review && e.review.verdict === 'false' ? ' gold' : ''), onclick: () => set('false') }, t('False alarm')), ' ',
        h('button', { class: 'btn sm' + (e.review && e.review.verdict === 'real' ? ' gold' : ''), onclick: () => set('real') }, t('Real')), ' ',
        h('button', { class: 'btn sm' + (e.review && e.review.verdict === 'unsure' ? ' gold' : ''), onclick: () => set('unsure') }, t('Not sure')));
    };
    const VL = { false: ['False alarm', 'info'], real: ['Real', 'bad'], unsure: ['Not sure', 'warn'] };
    const cols = [
      { label: t('Time'), cls: 'nowrap', render: e => `${fmtDate(e.day)} ${e.time}` },
      { label: t('Image'), render: e => h('img', { src: `${API}/fire/img/${e.id}.jpg`, alt: '', loading: 'lazy', style: { width: '150px', borderRadius: '6px', cursor: 'zoom-in' },
          onclick: () => modal(`${fmtDate(e.day)} ${e.time} · ${t('Score')} ${e.score.toFixed(2)}`, h('img', { src: `${API}/fire/img/${e.id}.jpg`, alt: '', style: { width: '100%' } }), { wide: true }) }) },
      { label: t('Score'), cls: 'num', render: e => e.score.toFixed(2) },
      { label: t('Type'), render: e => e.mode === 'test' ? pill(t('Test (1 frame)'), 'warn') : pill(t('Confirmed pattern'), 'bad') },
      { label: t('Review'), render: e => e.review ? pill(t(VL[e.review.verdict][0]), VL[e.review.verdict][1]) : pill(t('Not reviewed'), '') },
      { label: '', render: e => can('fire.review') ? verdictBtns(e) : '' }];
    const evCard = card(t('Suspect events'), d.events.length ? table(cols, d.events) : empty(t('No suspect event in the last 7 days'), t('That is normal — the system only records when smoke-like patterns persist across several frames (test mode also records single frames above the test threshold).')));
    const hrs = Object.keys(hours).sort();
    const hourCard = card(t('Today by hour'), hrs.length ? table(
      [{ label: t('Hour'), render: r => r[0] + ':00' }, { label: t('Frames checked'), cls: 'num', render: r => String(r[1][0]) }, { label: t('Frames with a weak signal'), cls: 'num', render: r => String(r[1][2]) },
        { label: t('Highest score'), cls: 'num', render: r => r[1][1].toFixed(2) }, { label: t('Events'), cls: 'num', render: r => String(r[1][3]) }], hrs.map(k => [k, hours[k]])) : empty(t('No data yet today')));
    if (first) mount(view, banner, tiles, h('div', { class: 'grid g-13' }, h('div', { id: 'fw-left' }), h('div', { id: 'fw-right' })));
    else { mount($('#fw-left', view)); mount($('#fw-right', view)); const b = $('.card', view); if (b) b.replaceWith(banner); const tl = $('.tiles', view); if (tl) tl.replaceWith(tiles); }
    mount($('#fw-left', view), evCard); mount($('#fw-right', view), liveCard, hourCard);
  };
  mount(view, loading());
  await draw(true);
  timer = setInterval(() => { if (!document.body.contains(view)) return stop(); if (document.querySelector('.backdrop')) return; draw(false).catch(() => {}); }, 15000);
};
