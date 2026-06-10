/* ============================================================
   HORSEBID — HUB + immersive cinematic morphs
   home (3 rooms) → collection (horses) → detail (lote)
   Same WAAPI "explode into the room" morph across both levels.
   ============================================================ */
(() => {
  'use strict';
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = (n) => n.toLocaleString('pt-BR');
  const pad = (n) => String(n).padStart(2, '0');
  const A = 'horsebid-assets/';
  const IMG = (s) => (/^(https?:|data:)/.test(s || '') ? s : A + (s || ''));   // real URL vs local asset
  const num = (price) => String(price).replace('R$ ', '');

  const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SHIELD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l8 4v6c0 5-3.5 8-8 10-4.5-2-8-5-8-10V6l8-4z" stroke-linejoin="round"/><path d="M9 12l2 2 4-5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const VET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 9V6a2 2 0 00-2-2H7a2 2 0 00-2 2v3" stroke-linecap="round"/><path d="M3 13a4 4 0 014-4h10a4 4 0 014 4v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4z" stroke-linejoin="round"/><path d="M12 13v3M10.5 14.5h3" stroke-linecap="round"/></svg>';
  const DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---- horses ---- (mock = fallback; sobrescrito por dados reais no boot)
  let H = {
    quartetto:{img:'live-quartetto.jpg',name:'Quartetto MV',ped:'Quintender × Walesca MV',lote:'07',price:'R$ 230.000',sex:'Garanhão',breed:'Holsteiner',disc:'Salto 1,45m',coat:'Castanho'},
    valentina:{img:'queue-valentina.jpg',name:'Valentina du Rouet',ped:'Vagabond × Roula du Rouet',lote:'08',price:'R$ 120.000',sex:'Égua',breed:'BWP',disc:'Adestramento',coat:'Castanho'},
    cassiano: {img:'queue-cassiano.jpg', name:'Cassiano HB',     ped:'Casall × Brisa HB',          lote:'09',price:'R$ 240.000',sex:'Garanhão',breed:'Hannover',disc:'Salto',coat:'Alazão'},
    imperador:{img:'queue-imperador.jpg',name:'Imperador da Lagoa',ped:'Favacho Garanhão × Dama',   lote:'10',price:'R$ 95.000', sex:'Garanhão',breed:'Mangalarga',disc:'Marcha',coat:'Castanho-escuro'},
    baloubet: {img:'lot-baloubet.jpg',   name:'Baloubet Z',      ped:'Baloubet du Rouet × Quibelle Z',lote:'14',price:'R$ 460–520k',sex:'Garanhão',breed:'Zangersheide',disc:'Salto 1,45m',coat:'Tordilho'},
    estrela:  {img:'lot-estrela.jpg',    name:'Estrela do Vale', ped:'Vale Real × Donna QM',       lote:'15',price:'R$ 78.000', sex:'Égua',breed:'Quarto de Milha',disc:'Trabalho',coat:'Alazão'},
    lordcalido:{img:'lot-lordcalido.jpg',name:'Lord Calido',     ped:'Calido I × Lordana',         lote:'16',price:'R$ 310.000',sex:'Garanhão',breed:'Holsteiner',disc:'Salto',coat:'Palomino'},
    donnabela:{img:'lot-donnabela.jpg',  name:'Donna Bela',      ped:'Favacho Imperador × Lua',    lote:'17',price:'R$ 110.000',sex:'Égua',breed:'Mangalarga',disc:'Marcha',coat:'Alazão'},
    quintero: {img:'lot-quintero.jpg',   name:'Quintero AS',     ped:'Quintero × Aletta AS',       lote:'18',price:'R$ 280.000',sex:'Garanhão',breed:'Oldenburg',disc:'Salto',coat:'Alazão'},
    furst:    {img:'lot-furst.jpg',      name:'Fürst Romancier', ped:'Fürst Heinrich × Romance GP',lote:'19',price:'R$ 540–600k',sex:'Garanhão',breed:'Hannover',disc:'Adestramento GP',coat:'Castanho-escuro'},
  };
  const pick = (...keys) => keys.map(k => ({ ...H[k], key:k }));

  const L = (k, state, val) => ({ ...H[k], key:k, state, val });   // state: sold|live|upcoming|available
  let COL = {
    live: {eye:'Ao vivo agora', title:'Pregão de Outono', sub:'em transmissão ao vivo', kind:'live',
           img:'live-quartetto.jpg', cta:'Dar lance', countLabel:'12 lotes no pregão',
           horses:[ L('cassiano','sold','R$ 285.000'), L('imperador','sold','R$ 110.000'),
                    L('quartetto','live'), L('valentina','upcoming'), L('baloubet','upcoming'), L('furst','upcoming') ]},
    next: {eye:'Próximo pregão', title:'Leilão de Inverno', sub:'Haras Milan Horses · Itu — SP · 14 jun, 20h', kind:'next',
           img:'event-pregao.jpg', cta:'Pré-lance', countLabel:'24 lotes confirmados',
           horses:['baloubet','lordcalido','quintero','furst','cassiano','estrela'].map(k => L(k,'upcoming'))},
    repasse:{eye:'Repasse · disponíveis', title:'Cavalos de repasse', sub:'Não vendidos em pregão · compra direta', kind:'repasse',
           img:'hero-craque.jpg', cta:'Fazer proposta', countLabel:'8 disponíveis agora',
           horses:['estrela','donnabela','lordcalido','imperador'].map(k => L(k,'available'))},
  };

  // ---- live hero (lance REAL + poll; nunca inventa lance) ----
  let bid = 235000, ends = 108;          // bid = fallback até o lance real chegar
  let liveLotId = null;                  // lote em foco no hero
  const paintLive = () => {
    $$('.js-tile-bid').forEach(e => e.textContent = fmt(bid));
    $$('.js-live-bid').forEach(e => e.textContent = 'R$ ' + fmt(bid));
    const m = Math.floor(ends/60), s = ends%60;
    $$('.js-tile-clock').forEach(e => e.textContent = `${pad(m)}:${pad(s)}`);
  };
  const bumpBid = () => {
    const amt = document.querySelector('.js-bid-amt');
    if (amt) { amt.classList.remove('bump'); void amt.offsetWidth; amt.classList.add('bump'); }
    const fl = document.getElementById('hlFlash');
    if (fl) { fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); }
    $$('.js-live-bid').forEach(e => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); });
  };
  // countdown só visual (não move o lance)
  setInterval(() => { ends = ends>0 ? ends-1 : 108; paintLive(); }, 1000);
  paintLive();

  // seed do hero com o maior lance/preço REAL do evento em destaque
  const seedLive = (lotId, amount) => { if (amount > 0) { liveLotId = lotId; bid = amount; paintLive(); } };

  // poll dos lances reais (5s): se um lote recebeu lance maior, reflete + bump
  async function pollBids() {
    if (typeof window === 'undefined' || !window.HB) return;
    try {
      const top = await window.HB.topBidsByLot();
      if (liveLotId && top[liveLotId] && top[liveLotId].amount > bid) { bid = top[liveLotId].amount; paintLive(); bumpBid(); }
      for (const id in top) if (H[id] && top[id].amount > (H[id].priceNum || 0)) {
        H[id].priceNum = top[id].amount; H[id].price = window.HB.fmtBRL(top[id].amount);
      }
    } catch (e) { /* offline → mantém último estado */ }
  }
  setInterval(pollBids, 5000);

  // ---- next countdown ----
  const TARGET = new Date('2026-06-14T20:00:00-03:00').getTime();
  const tickCD = () => {
    const d = TARGET - Date.now(); if (d<=0) return;
    $('.js-cd-d') && ($('.js-cd-d').textContent = Math.floor(d/864e5));
    $('.js-cd-h') && ($('.js-cd-h').textContent = pad(Math.floor((d%864e5)/36e5)));
    $('.js-cd-m') && ($('.js-cd-m').textContent = pad(Math.floor((d%36e5)/6e4)));
  };
  tickCD(); setInterval(tickCD, 1000);

  // ---- entrance choreography (once, on load) ----
  requestAnimationFrame(() => { const h = document.getElementById('home'); if (h) h.classList.add('home-in'); });

  // ============================================================
  //  RENDER — collection
  // ============================================================
  const colEl = $('#collection'), detailEl = $('#detail');
  let activeTile = null, activeKey = null, activeCard = null, busy = false;

  const DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M6 11l6-6 6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const dotClass = (key) => key==='live' ? '' : key==='next' ? 'up' : 're';

  // per-state UI (the macro tracker language)
  const slideBadge = (h) =>
    h.state==='sold'  ? `<span class="fi-state sold">${CHECK} Vendido · ${h.val}</span>` :
    h.state==='live'  ? `<span class="fi-state live"><span class="dot"></span> Ao vivo agora</span>` :
    h.state==='available' ? `<span class="fi-state avail">Disponível</span>` :
                        `<span class="fi-state up">A seguir</span>`;
  const slidePrice = (h) =>
    h.state==='sold'  ? `<div class="fi-price"><span class="k">Arrematado por</span><span class="v">${h.val}</span></div>` :
    h.state==='live'  ? `<div class="fi-price"><span class="k">Lance atual</span><span class="v js-live-bid">${h.price}</span></div>` :
    h.state==='available' ? `<div class="fi-price"><span class="k">Disponível · à vista</span><span class="v">${h.price}</span></div>` :
                        `<div class="fi-price"><span class="k">Estimativa</span><span class="v">${h.price}</span></div>`;
  const slideCta = (h) =>
    h.state==='sold'  ? `<button class="fi-cta ghost">Ver lote ${ARROW}</button>` :
    h.state==='live'  ? `<button class="fi-cta">Dar lance ${ARROW}</button>` :
    h.state==='available' ? `<button class="fi-cta">Fazer proposta ${ARROW}</button>` :
                        `<button class="fi-cta">Pré-lance ${ARROW}</button>`;

  const summary = (c) => {
    const n = (s) => c.horses.filter(h=>h.state===s).length;
    if (c.kind==='live') return `${c.horses.length} lotes · ${n('sold')} vendidos · 1 ao vivo · ${n('upcoming')} a seguir`;
    if (c.kind==='repasse') return `${c.horses.length} cavalos disponíveis · compra direta`;
    return `${c.horses.length} lotes confirmados`;
  };

  const coverSlide = (c, key) => `
    <article class="fi fi-cover" data-pos="0">
      <div class="fi-media"><img class="morph-hero" id="colImg" src="${IMG(c.img)}" alt="${c.title}" fetchpriority="high"></div>
      <div class="fi-grade"></div>
      <div class="fi-cover-body">
        <span class="fi-eye"><span class="dot ${dotClass(key)}"></span> ${c.eye}</span>
        <h1 class="morph-title" id="colTitle">${c.title}</h1>
        <div class="fi-cover-sub">${summary(c)}</div>
      </div>
      <div class="fi-hint">arraste para ver os lotes ${DOWN}</div>
    </article>`;

  const horseSlide = (h, key, n, total) => `
    <article class="fi fi-horse fi-${h.state}" data-horse="${h.key}" data-idx="${n}" data-pos="${n}">
      <div class="fi-media"><img src="${IMG(h.img)}" alt="${h.name}" loading="${n<=2?'eager':'lazy'}"></div>
      <div class="fi-grade"></div>
      <div class="fi-num">Lote ${h.lote} · ${n}/${total}</div>
      ${slideBadge(h)}
      <div class="fi-body">
        <div class="fi-ped">${h.ped}</div>
        <h2 class="fi-name">${h.name}</h2>
        <div class="fi-meta">${h.breed} · ${h.disc} · ${h.sex}</div>
        <div class="fi-foot">${slidePrice(h)}${slideCta(h)}</div>
      </div>
    </article>`;

  // segmented bar (mobile) + lot rail (desktop), both from the same lots+states
  const segHTML = (horses) => horses.map((h,i) =>
    `<button class="seg seg-${h.state}" data-idx="${i+1}" aria-label="Lote ${h.lote} ${h.name}"></button>`).join('');
  const railMini = (h) =>
    h.state==='sold'  ? `<span class="rm sold">${h.val}</span>` :
    h.state==='live'  ? `<span class="rm live"><span class="dot"></span> ao vivo</span>` :
    h.state==='available' ? `<span class="rm avail">disponível</span>` :
                        `<span class="rm up">est. ${h.price}</span>`;
  const railItem = (h, n) => `
    <button class="rail-item ri-${h.state}" data-idx="${n}" data-horse="${h.key}">
      <div class="rail-thumb"><img src="${IMG(h.img)}" alt="" loading="lazy"></div>
      <div class="rail-info">
        <div class="rail-top"><span class="rail-no">Lote ${h.lote}</span> ${railMini(h)}</div>
        <div class="rail-name">${h.name}</div>
      </div>
    </button>`;

  // ---- collection navigation (scroll on mobile, click on desktop) ----
  let feedIO = null, curIdx = 0;
  const isDesktop = () => matchMedia('(min-width:860px)').matches;
  const setActiveUI = (idx) => {
    $('#colIdx').textContent = idx > 0 ? idx : '1';
    $$('#colSeg .seg').forEach((s,i) => s.classList.toggle('on', i+1 === idx));
    $$('#colRail .rail-item').forEach((r,i) => r.classList.toggle('active', i+1 === idx));
  };
  const goTo = (idx, smooth=true) => {
    curIdx = idx;
    const feed = $('#colFeed');
    if (isDesktop()) {
      $$('#colFeed .fi').forEach((el,i) => el.classList.toggle('active', i === idx));
    } else {
      const t = feed.children[idx];
      if (t) feed.scrollTo({ top: t.offsetTop, behavior: smooth ? 'smooth' : 'instant' });
    }
    setActiveUI(idx);
  };
  const setupCollectionNav = (key) => {
    if (feedIO) feedIO.disconnect();
    feedIO = new IntersectionObserver((entries) => {
      if (isDesktop()) return;
      entries.forEach((e) => { if (e.isIntersecting && e.intersectionRatio > 0.55) {
        curIdx = +(e.target.dataset.pos || 0); setActiveUI(curIdx);
      }});
    }, { root: $('#colFeed'), threshold: [0.55] });
    $$('#colFeed .fi').forEach((el) => feedIO.observe(el));
    $$('#colSeg .seg').forEach((s) => s.onclick = () => goTo(+s.dataset.idx));
    $$('#colRail .rail-item').forEach((r) => r.onclick = () => goTo(+r.dataset.idx));
    if (isDesktop()) goTo(0, false); else { curIdx = 0; setActiveUI(0); }
  };

  const renderCollection = (key) => {
    const c = COL[key], total = c.horses.length;
    $('#colTotal').textContent = total;
    $('#colFeed').innerHTML = coverSlide(c, key) + c.horses.map((h,i) => horseSlide(h, key, i+1, total)).join('');
    $('#colSeg').innerHTML = segHTML(c.horses);
    $('#colRail').innerHTML = `<div class="rail-head"><b>${c.title}</b><span>${summary(c)}</span></div>` + c.horses.map((h,i) => railItem(h, i+1)).join('');
    setupCollectionNav(key);
  };

  // ============================================================
  //  RENDER — detail (lote) · genealogia é a protagonista
  // ============================================================
  const SIRES = ['Almé','Galoubet A','Quidam de Revel','Cor de la Bryère','Diamant de Semilly','Baloubet du Rouet',
    'Nimmerdor','Landgraf I','Heartbreaker','Darco','Chin Chin','Capitol I','Casall','Cento','Ramiro Z','Voltaire',
    'Carthago','Contender','Calypso','Ladykiller','Cottage Son','Quick Star','For Pleasure','Acord II'];
  const BORN = ['12/09/2017','03/04/2018','28/05/2019','19/11/2016','07/02/2018','22/08/2019'];
  const COLOR = ['Castanho','Tordilho','Alazão','Preto','Pampa de preta','Baio'];
  const HEIGHT = ['1,62 m','1,66 m','1,68 m','1,70 m','1,64 m','1,72 m'];

  const node = (name, cls, reg) => `<div class="dt-node ${cls}"><div class="nn">${name}</div>${reg?`<div class="nr">${reg}</div>`:''}</div>`;

  const renderDetail = (hk) => {
    const h = H[hk]; if (!h) return;
    const seed = parseInt(h.lote,10) || 3;
    const pk = (n) => SIRES[(seed*5 + n*7) % SIRES.length];
    const [sire, dam] = h.ped.split(' × ');

    $('#dtImg').src = IMG(h.img); $('#dtImg').alt = h.name;
    $('#dtLote').textContent = 'Lote ' + h.lote;
    $('#dtSex').textContent = h.sex;
    $('#dtName').textContent = h.name;
    $('#dtPedline').textContent = h.ped;

    // bid / commercial bar (context = active collection)
    let bidBox;
    if (activeKey === 'live') bidBox = `<div><div class="k">Lance atual</div><div class="amt"><small>R$</small>${num(h.price)}</div></div><div class="bt"><div class="k">Encerra em</div><div class="clk">01:48</div></div>`;
    else if (activeKey === 'repasse') bidBox = `<div><div class="k">Disponível · compra direta</div><div class="amt"><small>R$</small>${num(h.price)}</div></div><div class="bt"><div class="k">Status</div><div class="clk">Repasse</div></div>`;
    else bidBox = `<div><div class="k">Estimativa</div><div class="amt"><small>R$</small>${num(h.price)}</div></div><div class="bt"><div class="k">Pregão</div><div class="clk">14 jun</div></div>`;
    $('#dtBid').innerHTML = bidBox;

    // specs
    const srow = (k,v,ok) => `<div class="dt-srow"><span>${k}</span><b class="${ok?'ok':''}">${v}</b></div>`;
    const born = h.birth ? h.birth.split('-').reverse().join('/') : BORN[seed%6];
    $('#dtSpecs').innerHTML =
      srow('Nascimento', born) + srow('Pelagem', h.coat || COLOR[seed%6]) +
      srow('Altura', h.height || HEIGHT[seed%6]) +
      srow('Raça', h.breed) + srow('Modalidade', h.disc) + srow('Sexo', h.sex) +
      (h.breeder ? srow('Criador', h.breeder) : '') +
      (h.region ? srow('Procedência', h.region) : '') +
      srow('Registro', h.abcch || ('BR-' + born.slice(6) + '-0' + h.lote + '471')) +
      srow('Laudo veterinário', 'Aprovado', true);

    // genealogy — 4 generations (subject hero + Pais/Avós/Bisavós)
    const sireN = h.sire || sire, damN = h.dam || dam;
    const av = [h.psire || pk(1), h.pdam || pk(2), h.msire || pk(3), h.mdam || pk(4)];
    $('#dtTree').innerHTML =
      `<div class="dt-col"><div class="gh">Pais</div>${node(sireN,'sire',h.breed)}${node(damN,'dam','Matriz')}</div>` +
      `<div class="dt-col dt-col-2"><div class="gh">Avós</div>${node(av[0],'sire')}${node(av[1],'sire')}${node(av[2],'dam')}${node(av[3],'dam')}</div>` +
      `<div class="dt-col dt-col-3"><div class="gh">Bisavós</div>${[5,6,7,8,9,10,11,12].map((n,i)=>node(pk(n),i<4?'sire':'dam')).join('')}</div>`;
    $('#dtBlood').innerHTML =
      `<span class="dt-blood-tag"><b>${sireN}</b> · linha paterna</span>` +
      (h.breeder ? `<span class="dt-blood-tag">Criação <b>${h.breeder}</b></span>` : `<span class="dt-blood-tag">Cruzamento <b>internacional</b></span>`) +
      `<span class="dt-blood-tag"><b>${av[2]}</b> · avô materno</span>`;

    // procedência
    $('#dtProc').innerHTML =
      `<div class="dt-proc-row"><div class="ic">${SHIELD}</div><div><h4>Genealogia verificada (ABCCH)</h4><p>Registro de linhagem completo, confirmado junto à associação de raça antes do pregão.</p></div></div>` +
      `<div class="dt-proc-row"><div class="ic">${VET}</div><div><h4>Laudo veterinário completo</h4><p>Exames clínicos e radiográficos auditados por veterinário independente, disponíveis para consulta.</p></div></div>` +
      `<a class="dt-laudo" href="#">${DL} Baixar laudo veterinário (PDF)</a>`;

    // gallery
    const gimgs = (h.gallery && h.gallery.length) ? h.gallery
      : [h.img, 'live-quartetto.jpg', 'event-pregao.jpg', 'proc-horse.jpg', 'hero-craque.jpg', 'lot-furst.jpg'];
    $('#dtGallery').innerHTML = gimgs.slice(0,6).map(im => `<div class="g"><img src="${IMG(im)}" alt="" loading="lazy"></div>`).join('');

    // sticky CTA
    const ctaLabel = activeKey==='live' ? 'Dar lance' : activeKey==='repasse' ? 'Fazer proposta' : 'Pré-lance';
    $('#dtCta').innerHTML =
      `<div class="info"><div class="k">${activeKey==='repasse'?'Valor':'Lance atual'}</div><div class="v">${h.price}</div></div>` +
      `<button class="btn btn-gold btn-lg">${ctaLabel} ${ARROW}</button>`;
  };

  // ============================================================
  //  CINEMATIC MORPH (custom WAAPI timeline)
  // ============================================================
  const reduce  = matchMedia('(prefers-reduced-motion: reduce)').matches && !/motion=on/.test(location.search);
  const EASE_IN   = 'cubic-bezier(.62,0,.16,1)';
  const EASE_OUT  = 'cubic-bezier(.16,1,.3,1)';
  const EASE_BACK = 'cubic-bezier(.34,1.42,.5,1)';
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const anim = (el, kf, opt) => el.animate(kf, { fill:'both', ...opt });

  // generic "explode into the room" — used by both collection & detail
  async function morphExpand({ srcMedia, srcTitle, imgUrl, titleText, view, flyerZ, fadeHome, reveal }) {
    busy = true;
    document.documentElement.classList.add('morphing');
    const vw = innerWidth, vh = innerHeight;
    const r0 = srcMedia.getBoundingClientRect();
    const t0 = srcTitle.getBoundingClientRect();

    view.hidden = false; view.classList.add('animating'); view.scrollTop = 0;

    const titleEl = view.querySelector('.morph-title');
    const tF = titleEl.getBoundingClientRect();
    const fsTo = parseFloat(getComputedStyle(titleEl).fontSize);
    const fsFrom = parseFloat(getComputedStyle(srcTitle).fontSize);
    titleEl.style.opacity = '0';

    // FLIP: flyer lives at its FINAL fullscreen box. We animate a GPU transform
    // from "shrunk to source rect" → identity. The image counter-scales so it
    // never distorts. transform/opacity only → no layout per frame → buttery.
    const sx = r0.width / vw, sy = r0.height / vh;
    const tx = (r0.left + r0.width/2) - vw/2;
    const ty = (r0.top + r0.height/2) - vh/2;

    const flyer = document.createElement('div');
    flyer.className = 'flyer';
    flyer.style.cssText = `z-index:${flyerZ};top:0;left:0;width:${vw}px;height:${vh}px;transform-origin:50% 50%`;
    flyer.innerHTML = `<img class="flyer-img" src="${imgUrl}" alt=""><div class="flyer-scrim"></div>`;
    document.body.appendChild(flyer);
    const fimg = flyer.querySelector('.flyer-img'), fscrim = flyer.querySelector('.flyer-scrim');
    srcMedia.style.opacity = '0';
    // paint the source state inline first (no fullscreen flash before the anim)
    flyer.style.transform = `translate(${tx}px,${ty}px) scale(${sx},${sy})`;
    fimg.style.transform = `scale(${1/sx},${1/sy})`;
    flyer.getBoundingClientRect();

    const tFly = document.createElement('p');
    tFly.className = 'flyer-title'; tFly.style.zIndex = flyerZ + 1; tFly.textContent = titleText;
    Object.assign(tFly.style, { left:t0.left+'px', top:t0.top+'px', fontSize:fsFrom+'px' });
    document.body.appendChild(tFly);
    srcTitle.style.opacity = '0';

    const D = 780, E = 'cubic-bezier(.45,0,.15,1)';

    const expand = anim(flyer, [
      { transform:`translate(${tx}px,${ty}px) scale(${sx},${sy})` },
      { transform:'translate(0px,0px) scale(1,1)' }
    ], { duration:D, easing:E });
    anim(fimg, [{ transform:`scale(${1/sx},${1/sy})` }, { transform:'scale(1,1)' }], { duration:D, easing:E });
    anim(fscrim, [{ opacity:0 }, { opacity:1 }], { duration:D, easing:'ease-out' });
    if (fadeHome) {
      anim($('#home'), [{ opacity:1 }, { opacity:0 }], { duration:380, delay:40, easing:'ease-out' });
      anim($('.hub-bar'), [{ opacity:1 }, { opacity:0 }], { duration:300, easing:'ease-out' });
    }

    // title continuity FLIP (same smooth curve)
    const dx = tF.left - t0.left, dy = tF.top - t0.top, sc = fsTo / fsFrom;
    anim(tFly, [{ transform:'translate(0px,0px) scale(1)' }, { transform:`translate(${dx}px,${dy}px) scale(${sc})` }], { duration:D, easing:E });

    const revealDone = reveal();

    await expand.finished;
    if (revealDone) await revealDone;

    titleEl.style.opacity = '1';
    anim(tFly, [{ opacity:1 }, { opacity:0 }], { duration:160, easing:'ease-out' });
    if (fadeHome) { $('#home').hidden = true; $('#home').style.opacity = ''; }
    view.classList.remove('animating');
    document.documentElement.classList.remove('morphing');
    await wait(110);
    tFly.remove(); flyer.remove();
    busy = false;
  }

  // generic shrink-back — reverse morph
  async function morphShrink({ view, flyerZ, heroSel, imgSrc, dstMedia, dstTitle, restoreHome, panelSel, ctaSel }) {
    busy = true;
    document.documentElement.classList.add('morphing');
    if (restoreHome) { $('#home').hidden = false; $('#home').style.opacity = '0'; }
    const heroEl = view.querySelector(heroSel);
    const hero = heroEl ? heroEl.getBoundingClientRect() : { left:0, top:0, width:innerWidth, height:innerHeight };
    const dst = dstMedia.getBoundingClientRect();

    // flyer final box = destination (tile/card) rect; FLIP to hero rect, animate to identity
    const sx = hero.width / dst.width, sy = hero.height / dst.height;
    const tx = (hero.left + hero.width/2) - (dst.left + dst.width/2);
    const ty = (hero.top + hero.height/2) - (dst.top + dst.height/2);

    const flyer = document.createElement('div');
    flyer.className = 'flyer';
    flyer.style.cssText = `z-index:${flyerZ};top:${dst.top}px;left:${dst.left}px;width:${dst.width}px;height:${dst.height}px;transform-origin:50% 50%`;
    flyer.innerHTML = `<img class="flyer-img" src="${imgSrc}" alt=""><div class="flyer-scrim" style="opacity:1"></div>`;
    document.body.appendChild(flyer);
    const fimg = flyer.querySelector('.flyer-img');
    flyer.style.transform = `translate(${tx}px,${ty}px) scale(${sx},${sy})`;
    fimg.style.transform = `scale(${1/sx},${1/sy})`;
    flyer.getBoundingClientRect();
    view.classList.add('animating');

    const D = 600, E = 'cubic-bezier(.4,0,.2,1)';
    if (panelSel) anim($(panelSel), [{ transform:'none', opacity:1 }, { transform:'translateY(46px)', opacity:0 }], { duration:260, easing:'ease-in' });
    if (ctaSel && $(ctaSel)) anim($(ctaSel), [{ opacity:1 }, { opacity:0 }], { duration:200, easing:'ease-in' });
    if (restoreHome) {
      anim($('#home'), [{ opacity:0 }, { opacity:1 }], { duration:360, delay:200, easing:'ease-out' });
      anim($('.hub-bar'), [{ opacity:0 }, { opacity:1 }], { duration:360, delay:240, easing:'ease-out' });
    }

    const shrink = anim(flyer, [
      { transform:`translate(${tx}px,${ty}px) scale(${sx},${sy})` },
      { transform:'translate(0px,0px) scale(1,1)' }
    ], { duration:D, easing:E });
    anim(fimg, [{ transform:`scale(${1/sx},${1/sy})` }, { transform:'scale(1,1)' }], { duration:D, easing:E });

    await shrink.finished;
    view.hidden = true; view.classList.remove('animating');
    document.documentElement.classList.remove('morphing');
    if (dstMedia) dstMedia.style.opacity = '';
    if (dstTitle) dstTitle.style.opacity = '';
    if (restoreHome) { $('#home').style.opacity = ''; $('.hub-bar').style.opacity = ''; }
    flyer.remove();
    busy = false;
  }

  // ---- reveal choreographies ----
  const SOFT = 'cubic-bezier(.22,1,.36,1)';   // smooth, no overshoot (Apple-ish)
  function revealCollection() {
    // feed fades in (the cover photo == the flyer, so it's seamless), bar + cover copy cascade
    const fade = anim($('#colFeed'), [{ opacity:0 }, { opacity:1 }], { duration:440, delay:280, easing:'ease-out' });
    anim($('#colBar'), [{ opacity:0, transform:'translateY(-14px)' }, { opacity:1, transform:'none' }], { duration:480, delay:440, easing:'ease-out' });
    [$('#colFeed .fi-eye'), $('#colFeed .fi-cover-sub'), $('#colFeed .fi-cover .fi-hint')].forEach((el,i) =>
      el && anim(el, [{ opacity:0, transform:'translateY(20px)' }, { opacity:1, transform:'none' }], { duration:540, delay:440+i*90, easing:SOFT }));
    if (isDesktop()) anim($('#colRail'), [{ opacity:0, transform:'translateX(44px)' }, { opacity:1, transform:'none' }], { duration:580, delay:400, easing:SOFT });
    return fade.finished;
  }

  function revealDetail() {
    const panelEl = $('#dtPanel');
    const start = innerHeight - panelEl.getBoundingClientRect().top + 28;
    const p = anim(panelEl, [{ transform:`translateY(${start}px)` }, { transform:'none' }], { duration:620, delay:320, easing:SOFT });
    [$('#dtLote'), $('#dtSex'), $('#dtPedline'), $('#dtBack')].forEach((el,i) =>
      el && anim(el, [{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'none' }], { duration:500, delay:420+i*55, easing:'ease-out' }));
    let last;
    $$('#dtPanel .sect').forEach((sec,i) => { last = anim(sec, [
      { opacity:0, transform:'translateY(40px)' }, { opacity:1, transform:'none' }
    ], { duration:540, delay:560+i*80, easing:SOFT }); });
    anim($('#dtCta'), [{ opacity:0, transform:'translateY(20px)' }, { opacity:1, transform:'none' }], { duration:460, delay:820, easing:'ease-out' });
    return Promise.all([p.finished, last?last.finished:Promise.resolve()]);
  }

  // ============================================================
  //  OPEN / CLOSE
  // ============================================================
  function instantOpen(view, scrollEl) { view.hidden = false; if (scrollEl) scrollEl.scrollTop = 0; }

  async function openCollection(key, tile) {
    if (busy || !colEl.hidden) return;
    activeTile = tile; activeKey = key;
    history.pushState({ lvl:'col', key }, '', '#' + key);
    renderCollection(key);
    if (reduce) { $('#home').hidden = true; instantOpen(colEl, colEl); return; }
    await morphExpand({
      srcMedia: tile.querySelector('.tile-media'), srcTitle: tile.querySelector('.tile-title'),
      imgUrl: IMG(COL[key].img), titleText: COL[key].title,
      view: colEl, flyerZ:50, fadeHome:true, reveal: revealCollection,
    });
  }

  async function closeCollection(fromPop) {
    if (busy || colEl.hidden) return;
    if (!fromPop) history.pushState({}, '', location.pathname + location.search);
    if (reduce || !activeTile) { colEl.hidden = true; $('#home').hidden = false; activeTile && (activeTile.querySelector('.tile-media').style.opacity=''); return; }
    $('#colFeed').scrollTop = 0; // snap back to the cover for a consistent reverse morph
    await morphShrink({
      view: colEl, flyerZ:50, heroSel:'.fi-cover .fi-media', imgSrc:$('#colImg').src,
      dstMedia: activeTile.querySelector('.tile-media'), dstTitle: activeTile.querySelector('.tile-title'),
      restoreHome:true, panelSel:null,
    });
  }

  async function openDetail(hk, card) {
    if (busy || !detailEl.hidden || colEl.hidden) return;
    activeCard = card;
    history.pushState({ lvl:'detail', key:activeKey, horse:hk }, '', '#' + activeKey + '/' + hk);
    renderDetail(hk);
    if (reduce) { instantOpen(detailEl, detailEl); return; }
    await morphExpand({
      srcMedia: card.querySelector('.fi-media'), srcTitle: card.querySelector('.fi-name'),
      imgUrl: IMG(H[hk].img), titleText: H[hk].name,
      view: detailEl, flyerZ:100, fadeHome:false, reveal: revealDetail,
    });
  }

  async function closeDetail(fromPop) {
    if (busy || detailEl.hidden) return;
    if (!fromPop) history.pushState({ lvl:'col', key:activeKey }, '', '#' + activeKey);
    if (reduce || !activeCard) { detailEl.hidden = true; return; }
    await morphShrink({
      view: detailEl, flyerZ:100, heroSel:'#dtHero', imgSrc:$('#dtImg').src,
      dstMedia: activeCard.querySelector('.fi-media'), dstTitle: activeCard.querySelector('.fi-name'),
      restoreHome:false, panelSel:'#dtPanel', ctaSel:'#dtCta',
    });
  }

  // ============================================================
  //  WIRING
  // ============================================================
  $$('.tile').forEach((tile) => tile.addEventListener('click', () => openCollection(tile.dataset.col, tile)));
  $('#colBack').addEventListener('click', () => closeCollection(false));
  $('#dtBack').addEventListener('click', () => closeDetail(false));
  $('#colFeed').addEventListener('click', (e) => {
    const item = e.target.closest('.fi-horse'); if (item) openDetail(item.dataset.horse, item);
  });
  window.addEventListener('popstate', () => {
    if (!detailEl.hidden) closeDetail(true);
    else if (!colEl.hidden) closeCollection(true);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!detailEl.hidden) closeDetail(false);
    else if (!colEl.hidden) closeCollection(false);
  });

  // ---- re-sync collection layout when crossing the mobile↔desktop breakpoint ----
  // desktop shows only .fi.active (others opacity:0); mobile uses scroll-snap.
  // Crossing mid-session leaves the desktop focus blank, so re-apply the active
  // state (and scroll position) for the new layout. Only fires on a real cross.
  let wasDesktop = isDesktop(), rzT;
  window.addEventListener('resize', () => {
    clearTimeout(rzT);
    rzT = setTimeout(() => {
      const nowDesktop = isDesktop();
      if (nowDesktop === wasDesktop) return;
      wasDesktop = nowDesktop;
      if (!colEl.hidden && !busy) goTo(curIdx || 0, false);
    }, 160);
  });

  // ============================================================
  //  DADOS REAIS — popula H/COL do Supabase de produção (fallback = mock)
  // ============================================================
  function updateHomeTiles() {
    const { live, next, repasse } = COL;
    const heroT = $('.hero-live .hl-title'); if (heroT && live) heroT.textContent = live.title;
    const heroImg = $('.hero-live .tile-media img'); if (heroImg && live && live.img) heroImg.src = IMG(live.img);
    const doors = $$('.door');
    if (next && doors[0]) {
      const t = doors[0].querySelector('.door-title'); if (t) t.textContent = next.title;
      const im = doors[0].querySelector('.tile-media img'); if (im && next.img) im.src = IMG(next.img);
    }
    if (repasse && doors[1]) {
      const m = doors[1].querySelector('.door-meta'); if (m) m.innerHTML = `<b>${repasse.horses.length} cavalos</b> · compra direta`;
      const im = doors[1].querySelector('.tile-media img'); if (im && repasse.img) im.src = IMG(repasse.img);
    }
  }

  async function applyRealData() {
    if (typeof window === 'undefined' || !window.HB) return;
    try {
      const events = await window.HB.fetchEvents();
      const active = events.find(e => e.status === 'ACTIVE' || e.status === 'LIVE');
      const next   = events.find(e => e.status === 'UPCOMING');
      const realH = {};
      const add = (lots) => lots.map(l => { const h = window.HB.lotToHorse(l); realH[h.key] = h; return h; });
      const newCOL = {};
      if (active) { const hs = add(await window.HB.fetchLots(active.id));
        newCOL.live = { eye:'Ao vivo agora', title:active.title, sub:'em transmissão ao vivo', kind:'live',
          img: window.HB.eventImg(active) || (hs[0] && hs[0].img), cta:'Dar lance', countLabel:`${hs.length} lotes no pregão`, horses:hs }; }
      if (next) { const hs = add(await window.HB.fetchLots(next.id));
        newCOL.next = { eye:'Próximo pregão', title:next.title, sub:'Haras Milan Horses · Itu — SP', kind:'next',
          img: window.HB.eventImg(next) || (hs[0] && hs[0].img), cta:'Pré-lance', countLabel:`${hs.length} lotes confirmados`, horses:hs }; }
      const rep = await window.HB.fetchRepasse();
      if (rep.length) { const hs = add(rep);
        newCOL.repasse = { eye:'Repasse · disponíveis', title:'Cavalos de repasse', sub:'Não vendidos em pregão · compra direta',
          kind:'repasse', img: hs[0] && hs[0].img, cta:'Fazer proposta', countLabel:`${hs.length} disponíveis agora`, horses:hs }; }
      if (Object.keys(realH).length) H = { ...H, ...realH };
      COL = { ...COL, ...newCOL };
      updateHomeTiles();
      // seed do hero "ao vivo" com o maior lance/preço REAL do evento em destaque
      const focus = newCOL.live || newCOL.next;
      if (focus && focus.horses.length) {
        const top = focus.horses.reduce((a, b) => (b.priceNum || 0) > (a.priceNum || 0) ? b : a);
        seedLive(top.id, top.priceNum || 0);
        const eye = $('.hero-live .hl-eye');
        if (eye) eye.innerHTML = `<span class="dot"></span> ${newCOL.live ? 'Ao vivo agora' : 'Próximo'} · ${top.name}`;
      }
      pollBids();
    } catch (e) { /* rede falhou → mantém o mock */ }
  }
  applyRealData();

  // deep-link on load: #key  or  #key/horse
  const parts = location.hash.replace('#','').split('/');
  if (COL[parts[0]]) {
    activeKey = parts[0]; activeTile = $(`.tile[data-col="${parts[0]}"]`);
    renderCollection(parts[0]); $('#home').hidden = true; instantOpen(colEl, colEl);
    if (parts[1] && H[parts[1]]) { renderDetail(parts[1]); instantOpen(detailEl, detailEl); }
  }
})();
