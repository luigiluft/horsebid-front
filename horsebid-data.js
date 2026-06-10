/* ============================================================
   horsebid-data.js — camada de dados REAL (Supabase de produção)
   Lê o backend oficial do HorseBid via anon key PÚBLICA (a mesma
   embutida no app de produção; vai pro client por design).
   READ-ONLY nesta fase ("tudo menos o backend").
   Dual-target: browser (window.HB) + node (module.exports) p/ testar.
   ============================================================ */
(function () {
  'use strict';

  const SB_URL  = 'https://vqxihdcilgkvojcxsjgd.supabase.co';
  const SB_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZxeGloZGNpbGdrdm9qY3hzamdkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI0NzA0MjgsImV4cCI6MjA4ODA0NjQyOH0.yxff-A9LLoTkltQ74zw8cgRuYtSeL1_FqKAIuV2IJjw'; // anon pública — substituída no build
  const HDRS = { apikey: SB_ANON, Authorization: 'Bearer ' + SB_ANON };

  async function rest(path) {
    const r = await fetch(SB_URL + '/rest/v1/' + path, { headers: HDRS });
    if (!r.ok) throw new Error('Supabase ' + r.status + ' em ' + path);
    return r.json();
  }

  const fmtBRL = (n) => 'R$ ' + Number(n || 0).toLocaleString('pt-BR');

  // status do backend → estado visual do front (sold|live|upcoming|available)
  const mapState = (s) => ({
    SOLD: 'sold', LIVE: 'live', REPASSE: 'available', UNSOLD: 'available',
  }[s] || 'upcoming');

  const SEX = { egua: 'Égua', femea: 'Égua', macho: 'Garanhão', castrado: 'Castrado' };
  const httpImg = (s) => (/^https?:/.test(s || '') ? s : '');

  // lot real → formato que o front (H{}/COL{}) já espera (agora com pedigree+specs reais)
  function lotToHorse(lot) {
    const price = lot.current_price || lot.start_price || 0;
    const sold  = lot.status === 'SOLD';
    const dam   = lot.dam || '';
    return {
      id:    lot.id,
      key:   lot.id,
      img:   lot.image_url || '',
      gallery: Array.isArray(lot.gallery_images) ? lot.gallery_images.filter(Boolean) : [],
      name:  lot.name || ('Lote ' + lot.lot_number),
      ped:   lot.sire ? (lot.sire + (dam ? ' × ' + dam : ' × —')) : '',
      sire:  lot.sire || '', dam,
      psire: lot.paternal_grandsire || '', pdam: lot.paternal_granddam || '',
      msire: lot.maternal_grandsire || '', mdam: lot.maternal_granddam || '',
      breeder: lot.breeder || '',
      lote:  String(lot.lot_number != null ? lot.lot_number : ''),
      price: fmtBRL(price),
      priceNum: price,
      sex:   SEX[lot.gender] || lot.gender || '',
      breed: lot.breed || '',
      disc:  lot.modality || lot.region || '',
      region: lot.region || '',
      coat:  lot.color || '',
      height: lot.height ? (String(lot.height).replace('.', ',') + ' m') : '',
      birth: lot.birth_date || '',
      abcch: lot.registration_number || '',
      desc:  lot.description || '',
      state: mapState(lot.status),
      val:   sold ? fmtBRL(price) : undefined,
    };
  }

  // imagem de capa do evento (banner real > cover http > nada)
  const eventImg = (ev) => httpImg(ev.banner_url) || httpImg(ev.cover_image) || '';

  const LOT_COLS =
    'id,lot_number,name,breed,gender,region,current_price,start_price,reserve_price,' +
    'min_increment,status,image_url,end_time,sire,dam,paternal_grandsire,paternal_granddam,' +
    'maternal_grandsire,maternal_granddam,breeder,birth_date,height,color,modality,' +
    'description,gallery_images,registration_number';

  const api = {
    SB_URL, eventImg,
    fetchEvents:     () => rest('events?select=id,title,status,start_time,end_time,cover_image,banner_url,description,rules,commission,installments&order=start_time.desc'),
    fetchLots:       (eventId) => rest('lots?select=' + LOT_COLS + '&event_id=eq.' + eventId + '&order=lot_number'),
    fetchRepasse:    () => rest('lots?select=' + LOT_COLS + '&status=eq.REPASSE&order=lot_number'),
    fetchAllLots:    (limit) => rest('lots?select=' + LOT_COLS + ',event_id,reserve_price&order=current_price.desc&limit=' + (limit || 1000)),
    fetchLatestBids: (limit) => rest('public_bids?select=lot_id,amount,bidder_name,created_at&order=created_at.desc&limit=' + (limit || 20)),
    // maior lance REAL por lote → { lot_id: {amount, bidder_name, created_at} }
    async topBidsByLot(limit) {
      const bids = await rest('public_bids?select=lot_id,amount,bidder_name,created_at&order=created_at.desc&limit=' + (limit || 200));
      const top = {};
      for (const b of bids) if (!top[b.lot_id] || b.amount > top[b.lot_id].amount) top[b.lot_id] = b;
      return top;
    },
    lotToHorse, fmtBRL, mapState,
  };

  if (typeof window !== 'undefined') window.HB = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
