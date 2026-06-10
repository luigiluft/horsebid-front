/* ============================================================
   horsebid-console.js — motor dos painéis admin / gestor / conta
   Roteamento por menu (views) + deep-link via hash. Dados reais do
   catálogo público (window.HB) + estrutura pronta pros blocos RLS-gated.
   ============================================================ */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const brl = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const brlShort = (n) => { n = Number(n || 0); return n >= 1e6 ? 'R$ ' + (n / 1e6).toFixed(2).replace('.', ',') + ' mi' : brl(n); };
  const num = (n) => Number(n || 0).toLocaleString('pt-BR');
  const fmtDate = (iso) => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' }); };
  const pct = (n) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  const tc = (s) => String(s || '').replace(/\S+/g, w => /[A-Z]/.test(w) ? w : (w.charAt(0).toUpperCase() + w.slice(1)));
  const lotImg = (l) => (l && l.image_url && /^https?:/.test(l.image_url)) ? l.image_url : '';

  const I = {
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    gavel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 4l6 6M11 7l6 6M4 20h8M9 12l-5 5 2 2 5-5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    horse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 21c-1-4 .5-7 3-9 1.6-1.3 2-2.4 1.6-4.1-.2-.9.3-1.6 1.2-1.5.7.1 1 .6 1.4 1.3.5.9 1.4 1.2 2.4 1.2 1.6 0 2.4.9 2.4 2.3 0 2.2-1.6 3.2-3.4 3.6-2.2.5-3.6 1.7-4.3 3.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 2.7-5 6-5s6 2 6 5M16 5a3 3 0 010 6M21 20c0-2.4-1.5-4-3.5-4.6" stroke-linecap="round"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 2h8l4 4v16H6z" stroke-linejoin="round"/><path d="M14 2v4h4M9 13h6M9 17h6" stroke-linecap="round"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 9a6 6 0 1112 0c0 5 2 6 2 6H4s2-1 2-6M10 21h4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 13l5 5L20 6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3" stroke-linecap="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14" stroke-linecap="round"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round"/></svg>',
  };
  const MARK = '<svg class="mk" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="15" stroke="currentColor" stroke-opacity=".3"/><path d="M11 23c-1-4 .5-7 3-9 1.6-1.3 2-2.4 1.6-4.1-.2-.9.3-1.6 1.2-1.5.7.1 1 .6 1.4 1.3.5.9 1.4 1.2 2.4 1.2 1.6 0 2.4.9 2.4 2.3 0 2.2-1.6 3.2-3.4 3.6-2.2.5-3.6 1.7-4.3 3.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const ST = {
    SOLD: { c: 'sold', t: 'Vendido' }, LIVE: { c: 'live', t: 'Ao vivo' }, ACTIVE: { c: 'live', t: 'Ativo' },
    UPCOMING: { c: 'up', t: 'Em breve' }, REPASSE: { c: 'repasse', t: 'Repasse' }, UNSOLD: { c: 'dim', t: 'Sem lance' },
    PENDING: { c: 'dim', t: 'Curadoria' }, FINISHED: { c: 'dim', t: 'Encerrado' }, DRAFT: { c: 'dim', t: 'Rascunho' },
  };
  const stT = (s) => (ST[s] || { t: s }).t;
  const badge = (s) => { const x = ST[s] || { c: 'dim', t: s }; return `<span class="badge ${x.c}">${x.c === 'live' ? '<span class="dot"></span>' : ''}${x.t}</span>`; };

  // ---------- render helpers ----------
  const kpi = (k, v, d, cls) => `<div class="kpi ${cls || ''}"><div class="k">${k}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ''}</div>`;
  const ARRUP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M12 19V6M6 12l6-6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const delta = (txt) => `<span class="delta up">${ARRUP}${txt}</span>`;
  const heroKpi = (k, v, d, spark, cls, countTo) => `<div class="kpi hero ${cls || 'turf'}"><div class="k">${k}</div><div class="v"${countTo ? ` data-count="${countTo}"` : ''}>${v}</div>${d ? `<div class="d">${d}</div>` : ''}${spark || ''}</div>`;
  function runCountUps(wrap) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    wrap.querySelectorAll('.v[data-count]').forEach(el => {
      const to = parseFloat(el.dataset.count); if (!to) return;
      const t0 = performance.now(), dur = 680, ease = (t) => 1 - Math.pow(1 - t, 3);
      const tick = (now) => { const p = Math.min((now - t0) / dur, 1); el.textContent = brlShort(to * ease(p)); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }
  function sparkline(values) {
    if (!values || values.length < 2) return '';
    const w = 240, h = 38, max = Math.max(...values), min = Math.min(...values), rng = (max - min) || 1;
    const X = (i) => (i / (values.length - 1) * w), Y = (v) => (h - ((v - min) / rng) * (h - 5) - 3);
    const pts = values.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
    const line = 'M' + pts.join(' L'), area = line + ` L${w},${h} L0,${h} Z`;
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path class="sa" d="${area}"/><path class="sl" d="${line}"/></svg>`;
  }
  const sec = (t, hint) => `<div class="csec-h"><h2>${t}</h2>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  const panel = (head, body, meta) => `<div class="panel"><div class="panel-head"><h3>${head}</h3>${meta ? `<span class="meta">${meta}</span>` : ''}</div><div class="panel-body">${body}</div></div>`;
  const lockedNote = (txt) => `<div class="locked-note">${I.lock}<span>${txt}</span></div>`;
  const lockedRows = (n) => `<div class="locked-rows">${Array.from({ length: n }, () => `<div class="locked-row"><div class="sk" style="width:34px;height:34px;border-radius:8px"></div><div class="sk" style="flex:1;max-width:200px"></div><div class="sk" style="width:80px"></div><div class="sk" style="width:60px"></div></div>`).join('')}</div>`;
  const gated = (head, note, n, meta) => panel(head, `<div class="gated-block"><div class="gated-ic">${I.lock}</div><div class="gated-tx">${note}</div></div>`, meta || 'protegido');
  const previewKpi = (k, hint) => `<div class="kpi locked"><div class="k">${k}</div><div class="locked-v">${I.lock}</div>${hint ? `<div class="d">${hint}</div>` : ''}</div>`;

  function distro(byStatus, total) {
    const seg = [['SOLD', 'var(--turf)', 'Vendidos'], ['REPASSE', 'var(--saddle)', 'Repasse'], ['UNSOLD', 'var(--muted-2)', 'Sem lance'], ['PENDING', 'var(--gold)', 'Curadoria'], ['LIVE', '#9a3a2e', 'Ao vivo'], ['UPCOMING', 'var(--gold-bright)', 'Em breve']];
    const bars = seg.map(([k, c]) => { const v = byStatus[k] || 0; return v ? `<span style="width:${(v / total * 100).toFixed(1)}%;background:${c}"></span>` : ''; }).join('');
    const leg = seg.filter(([k]) => byStatus[k]).map(([k, c, lbl]) => `<span><i style="background:${c}"></i>${lbl} <b>${byStatus[k]}</b></span>`).join('');
    return `<div style="padding:16px 18px"><div class="distro">${bars}</div><div class="distro-legend">${leg}</div></div>`;
  }

  // status filter bar (chips) + helper to wire it
  function fbar(counts, total) {
    const order = ['SOLD', 'UNSOLD', 'REPASSE', 'PENDING', 'UPCOMING', 'LIVE', 'ACTIVE', 'FINISHED', 'DRAFT'];
    const chips = [`<button class="fchip on" data-val="all">Todos <b>${total}</b></button>`]
      .concat(order.filter(s => counts[s]).map(s => `<button class="fchip" data-val="${s}">${stT(s)} <b>${counts[s]}</b></button>`));
    return `<div class="fbar">${chips.join('')}</div>`;
  }
  function wireFilters(wrap) {
    wrap.querySelectorAll('.fbar').forEach(bar => {
      const chips = bar.querySelectorAll('.fchip');
      chips.forEach(c => c.onclick = () => {
        chips.forEach(x => x.classList.toggle('on', x === c));
        const val = c.dataset.val;
        wrap.querySelectorAll('[data-fval]').forEach(el => { el.style.display = (val === 'all' || el.dataset.fval === val) ? '' : 'none'; });
      });
    });
  }

  const lotcard = (l, eventMap) => `
    <div class="lotcard" data-fval="${l.status}">
      <div class="ph">${lotImg(l) ? `<img src="${lotImg(l)}" loading="lazy" alt="">` : ''}${badge(l.status)}</div>
      <div class="bd">
        <div class="lt">Lote ${l.lot_number} · ${eventMap[l.event_id] || ''}</div>
        <h4>${tc(l.name) || '—'}</h4>
        <div class="br">${l.breed || ''}${l.gender ? ' · ' + l.gender : ''}</div>
        <div class="pr">${brl(l.current_price || l.start_price)}</div>
      </div>
    </div>`;

  // ---------- shell (sidebar + topbar + router wiring) ----------
  function shell({ role, title, sub, user, nav }) {
    const navHTML = nav.map(n => `<a class="cnav-item" data-nav="${n.key}" tabindex="0" role="button">${I[n.icon] || ''}<span>${n.label}</span></a>`).join('');
    const av = user.avatar ? `<img src="${user.avatar}" alt="">` : (user.name || '?').trim()[0].toUpperCase();
    document.body.className = 'console';
    document.body.innerHTML = `
      <div class="cscrim" id="cscrim"></div>
      <div class="console-shell">
        <aside class="cside" id="cside">
          <div class="cside-brand">${MARK}<b>Horse<span class="lt">Bid</span></b></div>
          <div class="cside-role">${role}</div>
          <nav class="cnav" id="cnav">${navHTML}</nav>
          <div class="cside-foot">HorseBid · painel ${role.toLowerCase()}<br>dados ao vivo · ${new Date().getFullYear()}</div>
        </aside>
        <div class="cmain">
          <header class="ctopbar">
            <div style="display:flex;align-items:center;gap:14px">
              <button class="cmenu" id="cmenu" aria-label="Menu">${I.menu}</button>
              <div><h1 id="ctitle">${title}</h1><div class="sub" id="csub">${sub || ''}</div></div>
            </div>
            <div class="ctop-right"><div class="cuser"><div class="av">${av}</div><div class="meta"><b>${user.name}</b><span>${user.tag}</span></div></div></div>
          </header>
          <main class="cwrap" id="cwrap"><div class="csec-h"><h2>Carregando dados reais…</h2></div></main>
        </div>
      </div>`;
    const side = $('#cside'), scrim = $('#cscrim');
    const toggle = (open) => { side.classList.toggle('open', open); scrim.classList.toggle('show', open); };
    $('#cmenu').onclick = () => toggle(!side.classList.contains('open'));
    scrim.onclick = () => toggle(false);
    return {
      wrap: $('#cwrap'),
      setActive(key, label, sub) { $$nav(key); if (label) $('#ctitle').textContent = label; if (sub !== undefined) $('#csub').textContent = sub; toggle(false); },
      onNav(go) { $('#cnav').querySelectorAll('.cnav-item').forEach(a => { a.onclick = () => go(a.dataset.nav); a.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(a.dataset.nav); } }; }); },
    };
    function $$nav(key) { $('#cnav').querySelectorAll('.cnav-item').forEach(a => a.classList.toggle('on', a.dataset.nav === key)); }
  }

  // ---------- metrics + bundle ----------
  function metrics(events, lots, bids) {
    const sold = lots.filter(l => l.status === 'SOLD');
    const gmv = sold.reduce((s, l) => s + (l.current_price || 0), 0);
    const byStatus = {}; lots.forEach(l => byStatus[l.status] = (byStatus[l.status] || 0) + 1);
    const evByStatus = {}; events.forEach(e => evByStatus[e.status] = (evByStatus[e.status] || 0) + 1);
    const perEvent = events.map(e => {
      const els = lots.filter(l => l.event_id === e.id);
      const es = els.filter(l => l.status === 'SOLD');
      return { id: e.id, title: e.title, status: e.status, start_time: e.start_time, lots: els.length, sold: es.length, gmv: es.reduce((s, l) => s + (l.current_price || 0), 0) };
    }).sort((a, b) => b.gmv - a.gmv);
    return {
      gmv, commission: Math.round(gmv * 0.06), sold: sold.length, lotsTotal: lots.length,
      conversion: lots.length ? (sold.length / lots.length * 100) : 0, ticket: sold.length ? gmv / sold.length : 0,
      maxBid: bids.length ? Math.max(...bids.map(b => b.amount)) : 0,
      bidders: new Set(bids.map(b => b.bidder_name)).size, bidCount: bids.length,
      byStatus, evByStatus, perEvent, topSales: [...sold].sort((a, b) => b.current_price - a.current_price).slice(0, 8),
      gmvTrend: (() => {
        const chron = [...events].sort((a, b) => new Date(a.start_time || 0) - new Date(b.start_time || 0));
        let acc = 0; const series = chron.map(e => { acc += lots.filter(l => l.event_id === e.id && l.status === 'SOLD').reduce((s, l) => s + (l.current_price || 0), 0); return acc; });
        const first = series.findIndex(v => v > 0); return first < 0 ? [] : series.slice(first);
      })(),
    };
  }
  function biddersBoard(bids) {
    const m = {}; bids.forEach(b => { const k = b.bidder_name || '?'; (m[k] = m[k] || { name: k, count: 0, max: 0, last: b.created_at }); m[k].count++; m[k].max = Math.max(m[k].max, b.amount); });
    return Object.values(m).sort((a, b) => b.max - a.max);
  }
  async function loadBundle() {
    const [events, lots, bids] = await Promise.all([window.HB.fetchEvents(), window.HB.fetchAllLots(1000), window.HB.fetchLatestBids(300)]);
    const eventMap = {}; events.forEach(e => eventMap[e.id] = e.title);
    return { events, lots, bids, eventMap, m: metrics(events, lots, bids) };
  }

  // ---------- reusable view blocks ----------
  const eventsTable = (perEvent, withCommission) => `<table class="ctable"><thead><tr><th>Leilão</th><th class="hide-sm">Data</th><th>Status</th><th>Lotes</th><th>Vend.</th><th>GMV</th>${withCommission ? '<th>Comissão</th>' : ''}</tr></thead><tbody>${perEvent.map(e => `<tr data-fval="${e.status}"><td class="lead">${e.title}</td><td class="hide-sm" style="color:var(--muted)">${fmtDate(e.start_time)}</td><td>${badge(e.status)}</td><td class="num">${e.lots}</td><td class="num">${e.sold}</td><td class="num">${brlShort(e.gmv)}</td>${withCommission ? `<td class="num" style="color:var(--turf)">${brlShort(Math.round(e.gmv * 0.06))}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  const lotsTable = (lots, eventMap) => `<table class="ctable"><thead><tr><th>Lote</th><th class="hide-sm">Leilão</th><th>Status</th><th>Preço</th></tr></thead><tbody>${lots.map(l => `<tr data-fval="${l.status}"><td class="cell-h">${lotImg(l) ? `<img class="thumb" src="${lotImg(l)}" loading="lazy">` : '<div class="thumb"></div>'}<div><div class="lead">${tc(l.name) || '—'}</div><div style="font-size:11px;color:var(--muted)">${l.breed || ''} · Lote ${l.lot_number}</div></div></td><td class="hide-sm" style="color:var(--muted)">${eventMap[l.event_id] || '—'}</td><td>${badge(l.status)}</td><td class="num">${brl(l.current_price || l.start_price)}</td></tr>`).join('')}</tbody></table>`;
  const finbars = (perEvent, max) => perEvent.filter(e => e.gmv > 0).map(e => `<div class="finbar-row"><div class="nm">${e.title}</div><div class="val">${brlShort(e.gmv)}</div><div class="track"><i style="width:${(e.gmv / max * 100).toFixed(1)}%"></i></div></div>`).join('');

  // ============================================================
  //  ADMIN (dev)
  // ============================================================
  async function initAdmin() {
    const ui = shell({
      role: 'Administrador', title: 'Visão geral', sub: 'Operação da plataforma',
      user: { name: 'Luigi Luft', tag: 'Dev · acesso total' },
      nav: [
        { key: 'overview', icon: 'grid', label: 'Visão geral' }, { key: 'leiloes', icon: 'gavel', label: 'Leilões' },
        { key: 'lotes', icon: 'horse', label: 'Lotes' }, { key: 'financeiro', icon: 'cash', label: 'Financeiro' },
        { key: 'usuarios', icon: 'users', label: 'Usuários' }, { key: 'curadoria', icon: 'check', label: 'Curadoria' },
      ],
    });
    let B;
    try { B = await loadBundle(); } catch (e) { ui.wrap.innerHTML = sec('Erro ao carregar', e.message); return; }
    const m = B.m;
    const maxGmv = Math.max(...m.perEvent.map(e => e.gmv), 1);
    const views = {
      overview: () => sec('Visão geral', 'números reais · ' + new Date().toLocaleDateString('pt-BR')) +
        `<div class="kpi-hero-row">${heroKpi('GMV acumulado', brlShort(m.gmv), `${m.sold} vendas em ${m.perEvent.length} leilões · pico ${brlShort(m.maxBid)}`, sparkline(m.gmvTrend), 'turf', m.gmv)}<div class="kpi-mini">${kpi('Comissão (6%)', brlShort(m.commission), 'receita da plataforma')}${kpi('Conversão', pct(m.conversion), m.sold + ' de ' + m.lotsTotal + ' lotes')}${kpi('Ticket médio', brlShort(m.ticket), 'por lote vendido', 'ink')}${kpi('Lances', num(m.bidCount), m.bidders + ' compradores')}${kpi('Maior lance', brlShort(m.maxBid), 'recorde')}</div></div>` +
        sec('Leilões & distribuição') +
        `<div class="grid-2">${panel('Top leilões por GMV', eventsTable(m.perEvent.slice(0, 8), false), m.perEvent.length + ' leilões')}<div>${panel('Distribuição de lotes', distro(m.byStatus, m.lotsTotal), m.lotsTotal + ' lotes')}${panel('Lances recentes', `<table class="ctable"><thead><tr><th>Lance</th><th>Comprador</th><th class="hide-sm">Quando</th></tr></thead><tbody>${B.bids.slice(0, 6).map(b => `<tr><td class="num">${brl(b.amount)}</td><td>${b.bidder_name}</td><td class="hide-sm" style="color:var(--muted)">${fmtDate(b.created_at)}</td></tr>`).join('')}</tbody></table>`, 'ao vivo')}</div></div>`,
      leiloes: () => sec('Leilões', m.perEvent.length + ' no total') + fbar(m.evByStatus, m.perEvent.length) + panel('Todos os leilões', eventsTable(m.perEvent, true)),
      lotes: () => sec('Lotes', m.lotsTotal + ' cadastrados') + fbar(m.byStatus, m.lotsTotal) + `<div class="lots-grid">${B.lots.map(l => lotcard(l, B.eventMap)).join('')}</div>`,
      financeiro: () => sec('Financeiro', 'receita derivada de vendas reais') +
        `<div class="kpi-grid">${kpi('GMV acumulado', brlShort(m.gmv), '', 'turf')}${kpi('Comissão (6%)', brlShort(m.commission), 'receita da plataforma')}${kpi('Ticket médio', brlShort(m.ticket), 'por arremate', 'ink')}</div>` +
        sec('Receita por leilão') + panel('GMV por evento', `<div style="padding:6px 0">${finbars(m.perEvent, maxGmv)}</div>`, 'real') +
        sec('Liquidação') + `<div class="grid-2">${gated('Pagamentos & parcelas', 'Status de pagamento por arremate (Asaas) exige sessão admin — RLS protege.')}${gated('Repasses a vendedores', 'Valores líquidos por vendedor abrem com sessão autenticada.', 2)}</div>`,
      usuarios: () => { const bb = biddersBoard(B.bids); return sec('Usuários', 'compradores ativos (de lances públicos)') +
        `<div class="kpi-grid">${kpi('Compradores ativos', num(bb.length), 'deram ao menos 1 lance', 'ink')}${kpi('Lances totais', num(m.bidCount), 'na plataforma')}${kpi('Maior lance', brlShort(m.maxBid), 'individual')}</div>` +
        sec('Ranking de compradores') + panel('Por maior lance', `<table class="ctable"><thead><tr><th>#</th><th>Comprador</th><th>Lances</th><th>Maior lance</th></tr></thead><tbody>${bb.slice(0, 12).map((b, i) => `<tr><td style="color:var(--muted)">${i + 1}</td><td class="lead">${b.name}</td><td class="num">${b.count}</td><td class="num">${brl(b.max)}</td></tr>`).join('')}</tbody></table>`, 'público · sem PII') +
        sec('Perfis completos') + gated('Usuários & habilitação', 'Nomes, e-mails, CPF e status de habilitação exigem sessão admin (RLS). Bind automático ao logar.', 4); },
      curadoria: () => { const pend = B.lots.filter(l => l.status === 'PENDING'); return sec('Curadoria', pend.length + ' lotes aguardando') +
        panel('Aguardando aprovação', pend.length ? lotsTable(pend, B.eventMap) : `<div class="empty">${I.check}<div>Nenhum lote pendente de curadoria.</div></div>`, pend.length + ' lotes (status real)') +
        sec('Cadastros de vendedores') + gated('Fila de seller_registrations', 'Cadastros em rascunho/análise com docs (ABCCH, fotos, laudo) exigem sessão admin — RLS protege os dados do vendedor.', 4); },
    };
    router(ui, views, { overview: 'Visão geral', leiloes: 'Leilões', lotes: 'Lotes', financeiro: 'Financeiro', usuarios: 'Usuários', curadoria: 'Curadoria' }, 'Operação da plataforma');
  }

  // ============================================================
  //  GESTOR (Piva)
  // ============================================================
  async function initGestor() {
    const ui = shell({
      role: 'Gestor da plataforma', title: 'Resultados', sub: 'Milan Horses · operação comercial',
      user: { name: 'Piva', tag: 'Milan Horses' },
      nav: [
        { key: 'overview', icon: 'chart', label: 'Resultados' }, { key: 'leiloes', icon: 'gavel', label: 'Meus leilões' },
        { key: 'curadoria', icon: 'check', label: 'Curadoria' }, { key: 'comissoes', icon: 'cash', label: 'Comissões' },
        { key: 'vendedores', icon: 'users', label: 'Vendedores' },
      ],
    });
    let B; try { B = await loadBundle(); } catch (e) { ui.wrap.innerHTML = sec('Erro ao carregar', e.message); return; }
    const m = B.m; const maxGmv = Math.max(...m.perEvent.map(e => e.gmv), 1);
    const newBtn = `<a class="cbtn gold" style="font-size:12px">${I.plus} Novo leilão</a>`;
    const views = {
      overview: () => sec('Resultados', 'dados reais da sua operação') +
        `<div class="kpi-hero-row">${heroKpi('Comissão a receber', brlShort(m.commission), `6% sobre ${brlShort(m.gmv)} transacionado · ${m.sold} vendas`, sparkline(m.gmvTrend.map(v => Math.round(v * 0.06))), 'turf', m.commission)}<div class="kpi-mini">${kpi('GMV transacionado', brlShort(m.gmv), m.sold + ' cavalos vendidos')}${kpi('Ticket médio', brlShort(m.ticket), 'por arremate')}${kpi('Conversão', pct(m.conversion), 'lance vencedor', 'ink')}</div></div>` +
        sec('Destaques') + `<div class="grid-2">${panel('Top arremates', `<table class="ctable"><tbody>${m.topSales.slice(0, 6).map((l, i) => `<tr><td style="color:var(--muted)">${i + 1}</td><td class="cell-h">${lotImg(l) ? `<img class="thumb" src="${lotImg(l)}">` : ''}<span class="lead">${tc(l.name)}</span></td><td class="num">${brl(l.current_price)}</td></tr>`).join('')}</tbody></table>`, 'recordes')}<div>${panel('Distribuição', distro(m.byStatus, m.lotsTotal), m.lotsTotal + ' lotes')}${panel('Operação', `<div style="padding:4px 0">${[['Curadoria pendente', B.lots.filter(l => l.status === 'PENDING').length], ['Leilões ativos / próximos', (m.evByStatus.UPCOMING || 0) + (m.evByStatus.ACTIVE || 0)], ['Compradores ativos', m.bidders]].map(([k, v]) => `<div class="finbar-row" style="border-bottom:1px solid var(--line)"><div class="nm">${k}</div><div class="val">${v}</div></div>`).join('')}</div>`, 'agora')}</div></div>`,
      leiloes: () => sec('Meus leilões', m.perEvent.length + ' eventos') + fbar(m.evByStatus, m.perEvent.length) + panel('Leilões · comissão por evento', eventsTable(m.perEvent, true), newBtn),
      curadoria: () => { const pend = B.lots.filter(l => l.status === 'PENDING'); return sec('Curadoria', pend.length + ' aguardando aprovação') +
        panel('Aguardando sua aprovação', pend.length ? lotsTable(pend, B.eventMap) : `<div class="empty">${I.check}<div>Fila de curadoria vazia.</div></div>`, pend.length + ' lotes') +
        gated('Cadastros recebidos', 'Cavalos cadastrados por vendedores (genealogia ABCCH, fotos, laudo) aparecem aqui ao logar como gestor.', 3); },
      comissoes: () => sec('Comissões', '6% sobre o GMV transacionado') +
        `<div class="kpi-grid">${kpi('Total a receber', brlShort(m.commission), 'comissão acumulada', 'turf')}${kpi('GMV base', brlShort(m.gmv), 'vendas confirmadas')}${kpi('Eventos com venda', num(m.perEvent.filter(e => e.gmv > 0).length), 'geraram comissão', 'ink')}</div>` +
        sec('Comissão por leilão') + panel('Detalhamento', eventsTable(m.perEvent.filter(e => e.gmv > 0), true), 'real') +
        gated('Repasses a vendedores', 'Valores líquidos a repassar por vendedor (após comissão) abrem com sessão autenticada.', 2),
      vendedores: () => { const bb = biddersBoard(B.bids); return sec('Participantes', 'atividade pública de lances') +
        panel('Compradores mais ativos', `<table class="ctable"><thead><tr><th>#</th><th>Comprador</th><th>Lances</th><th>Maior</th></tr></thead><tbody>${bb.slice(0, 10).map((b, i) => `<tr><td style="color:var(--muted)">${i + 1}</td><td class="lead">${b.name}</td><td class="num">${b.count}</td><td class="num">${brl(b.max)}</td></tr>`).join('')}</tbody></table>`, 'público') +
        sec('Vendedores cadastrados') + gated('Base de vendedores', 'Dados de vendedores (contato, cavalos, repasses) exigem sessão de gestor — RLS protege.', 4); },
    };
    router(ui, views, { overview: 'Resultados', leiloes: 'Meus leilões', curadoria: 'Curadoria', comissoes: 'Comissões', vendedores: 'Vendedores' }, 'Milan Horses · operação comercial');
  }

  // ============================================================
  //  CONTA (comprador / vendedor) — mobile-first
  // ============================================================
  async function initConta() {
    const ui = shell({
      role: 'Minha conta', title: 'Painel', sub: 'Comprador & vendedor',
      user: { name: 'Visitante', tag: 'pré-visualização' },
      nav: [
        { key: 'painel', icon: 'grid', label: 'Painel' }, { key: 'lances', icon: 'gavel', label: 'Meus lances' },
        { key: 'cavalos', icon: 'horse', label: 'Meus cavalos' }, { key: 'pagamentos', icon: 'doc', label: 'Pagamentos' },
        { key: 'notificacoes', icon: 'bell', label: 'Notificações' },
      ],
    });
    let B; try { B = await loadBundle(); } catch (e) { ui.wrap.innerHTML = sec('Erro ao carregar', e.message); return; }
    const watch = B.lots.filter(l => ['UPCOMING', 'ACTIVE', 'REPASSE'].includes(l.status)).slice(0, 6);
    const repasse = B.lots.filter(l => l.status === 'REPASSE');
    const lotRow = (l, tag) => `<div class="lot-row">${lotImg(l) ? `<img src="${lotImg(l)}" loading="lazy">` : '<div style="width:52px;height:52px;border-radius:10px;background:var(--sand)"></div>'}<div class="info"><b>${tc(l.name)}</b><span>${l.breed || ''} · Lote ${l.lot_number}</span></div><div class="amt"><b>${brl(l.current_price || l.start_price)}</b><span>${tag || stT(l.status)}</span></div></div>`;
    const notifs = [['Você foi coberto', 'Outro comprador cobriu seu lance', 'agora'], ['Leilão começa em breve', '"Leilão Friends" abre em poucos dias', '2h'], ['Documento pronto', 'Contrato de arremate p/ assinatura', 'ontem'], ['Cavalo aprovado', 'Seu cadastro passou na curadoria', '2d']]
      .map(([t, d, w]) => `<div class="lot-row"><div style="width:38px;height:38px;border-radius:10px;background:var(--gold-soft);display:grid;place-items:center;color:var(--gold-deep)">${I.bell}</div><div class="info"><b>${t}</b><span>${d}</span></div><div class="amt"><span>${w}</span></div></div>`).join('');
    const acctHero = `<div class="acct-hero"><div class="av">L</div><div class="ah-main"><h2>Bem-vindo de volta</h2><div class="role">Comprador · Vendedor</div></div><span class="ah-badge">Pré-visualização</span></div>`;
    const views = {
      painel: () => acctHero +
        `<div class="seg" id="acctSeg"><button class="on" data-t="comprador">Comprador</button><button data-t="vendedor">Vendedor</button></div><div id="acctBody"></div>`,
      lances: () => sec('Meus lances') +
        `<div class="kpi-grid" style="margin-bottom:16px">${previewKpi('Ativos', 'lances em aberto')}${previewKpi('Vencendo', 'maior lance é seu')}${previewKpi('Arremates', 'comprados')}</div>` +
        panel('Acompanhando agora', watch.map(l => lotRow(l)).join(''), 'lotes reais') +
        gated('Histórico de lances', 'Seus lances, lotes onde está vencendo e arremates aparecem ao entrar com sua conta (RLS protege seus dados).', 3),
      cavalos: () => sec('Meus cavalos') +
        panel('Cadastrar cavalo', `<div style="padding:18px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap"><div style="font-size:13px;color:var(--ink-2);max-width:420px">Anuncie num próximo leilão ou repasse — genealogia ABCCH, fotos e laudo.</div><a class="cbtn gold">${I.plus} Novo cavalo</a></div>`) +
        sec('Mercado de repasse', repasse.length + ' disponíveis · compra direta') +
        panel('Disponíveis agora', repasse.slice(0, 6).map(l => lotRow(l, 'Repasse')).join(''), 'real') +
        gated('Meus cadastros & curadoria', 'Seus cavalos, status de curadoria e repasses abrem ao entrar como vendedor.', 3),
      pagamentos: () => sec('Pagamentos & contratos') +
        `<div class="kpi-grid" style="margin-bottom:16px">${previewKpi('A pagar', 'parcelas em aberto')}${previewKpi('Pago', 'quitado')}${previewKpi('A receber', 'repasses de venda')}</div>` +
        gated('Parcelas & boletos', 'Suas cobranças (Asaas), parcelas e status de pagamento abrem com sua conta.', 3) +
        gated('Contratos', 'Contratos de arremate e venda (ClickSign) p/ assinatura aparecem aqui.', 2),
      notificacoes: () => sec('Notificações') + panel('Recentes', notifs, ''),
    };
    router(ui, views, { painel: 'Painel', lances: 'Meus lances', cavalos: 'Meus cavalos', pagamentos: 'Pagamentos', notificacoes: 'Notificações' }, 'Comprador & vendedor', () => wirePainel());
    function wirePainel() {
      const seg = $('#acctSeg'); if (!seg) return;
      const body = $('#acctBody');
      const comprador = `<div class="kpi-grid" style="margin-bottom:18px">${previewKpi('Lances ativos', 'entre para ver')}${previewKpi('Arremates', 'histórico de compras')}${previewKpi('A pagar', 'parcelas em aberto')}</div>` + panel('Acompanhando agora', watch.map(l => lotRow(l)).join(''), 'lotes reais') + gated('Meus pagamentos & contratos', 'Seus lances, arremates e contratos aparecem ao <b>entrar na sua conta</b>.', 3) + panel('Notificações', notifs, '');
      const vendedor = `<div class="kpi-grid" style="margin-bottom:18px">${previewKpi('Cavalos ativos', 'seus anúncios')}${previewKpi('Vendidos', 'arrematados')}${previewKpi('A receber', 'repasses líquidos')}</div>` + panel('Mercado de repasse', repasse.slice(0, 4).map(l => lotRow(l, 'Repasse')).join(''), 'real') + gated('Meus cavalos & curadoria', 'Seus cadastros e repasses abrem ao <b>entrar como vendedor</b>.', 3);
      const paint = (t) => body.innerHTML = (t === 'vendedor' ? vendedor : comprador);
      paint('comprador');
      seg.querySelectorAll('button').forEach(b => b.onclick = () => { seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); paint(b.dataset.t); });
    }
  }

  // ---------- view mount with staggered reveal (fluid, Apple-ish) ----------
  function mountView(wrap, html) {
    wrap.innerHTML = html;
    const units = [], FLAT = new Set(['kpi-grid', 'grid-2', 'kpi-hero-row', 'kpi-mini']);
    const collect = (parent) => Array.from(parent.children).forEach(el => { if (FLAT.has(el.classList[0])) collect(el); else units.push(el); });
    collect(wrap);
    units.forEach((el, i) => { el.classList.add('reveal-unit'); el.style.animationDelay = Math.min(i * 45, 430) + 'ms'; });
    runCountUps(wrap);
  }

  // ---------- router ----------
  function router(ui, views, titles, baseSub, afterRender) {
    const go = (key) => {
      if (!views[key]) key = Object.keys(views)[0];
      window.scrollTo(0, 0);
      mountView(ui.wrap, views[key]());
      ui.setActive(key, titles[key], baseSub);
      wireFilters(ui.wrap);
      if (afterRender) afterRender(key);
      try { history.replaceState(null, '', '#' + key); } catch (e) {}
    };
    ui.onNav(go);
    const initial = (location.hash || '').replace('#', '');
    go(views[initial] ? initial : Object.keys(views)[0]);
    window.addEventListener('hashchange', () => { const k = (location.hash || '').replace('#', ''); if (views[k]) go(k); });
  }

  window.HBC = { initAdmin, initGestor, initConta };
})();
