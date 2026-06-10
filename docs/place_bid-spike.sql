-- ============================================================
-- HorseBid rebuild — SPIKE do núcleo (schema + motor de leilão)
-- Objetivo: validar se a parte "difícil" (multi-propriedade +
-- lance atômico + incremento por parcela + anti-sniping) é
-- realmente simples. Postgres / Supabase.
-- ============================================================

-- ---------- PROFILES (espelha auth.users) ----------
create table profiles (
  id              uuid primary key references auth.users on delete cascade,
  full_name       text,
  cpf_cnpj        text,
  abcch_id        text,                         -- registro do dono na ABCCH
  role            text not null default 'bidder'
                    check (role in ('bidder','seller','admin')),
  habilitado      boolean not null default false, -- aprovação manual p/ dar lance
  created_at      timestamptz not null default now()
);

-- ---------- HORSES ----------
create table horses (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  abcch_number     text,                        -- registro do animal
  breed            text,                         -- Quarto de Milha, Mangalarga...
  coat             text,                         -- pelagem
  birth_date       date,
  sex              text check (sex in ('macho','femea','castrado')),
  legal_owner_abcch text,                        -- dono legal segundo ABCCH (validação)
  status           text not null default 'draft'
                     check (status in ('draft','pending_curation','approved','rejected')),
  created_by       uuid references profiles(id),
  created_at       timestamptz not null default now()
);

-- ---------- MULTI-PROPRIEDADE (até 4 donos, soma % = 100, anuência) ----------
create table horse_owners (
  id              uuid primary key default gen_random_uuid(),
  horse_id        uuid not null references horses(id) on delete cascade,
  owner_id        uuid not null references profiles(id),
  ownership_pct   numeric(5,2) not null check (ownership_pct > 0 and ownership_pct <= 100),
  consent_status  text not null default 'pending'
                    check (consent_status in ('pending','granted','declined')),
  consent_at      timestamptz,
  unique (horse_id, owner_id)
);

-- regra: máx 4 donos + soma não passa de 100 (validação à medida que cadastra)
create or replace function check_horse_owners() returns trigger
language plpgsql as $$
declare v_count int; v_sum numeric;
begin
  select count(*), coalesce(sum(ownership_pct),0) into v_count, v_sum
  from horse_owners where horse_id = coalesce(new.horse_id, old.horse_id);
  if v_count > 4 then raise exception 'MAX_4_OWNERS'; end if;
  if v_sum > 100.0 then raise exception 'OWNERSHIP_EXCEEDS_100 (soma=%)', v_sum; end if;
  return null;
end; $$;

create constraint trigger trg_horse_owners
  after insert or update or delete on horse_owners
  deferrable initially deferred
  for each row execute function check_horse_owners();

-- ---------- EVENTS (pregão) ----------
create table events (
  id                    uuid primary key default gen_random_uuid(),
  title                 text not null,
  status                text not null default 'draft'
                          check (status in ('draft','upcoming','live','closed')),
  starts_at             timestamptz,
  lot_duration_seconds  int not null default 60,
  anti_sniping_seconds  int not null default 180,  -- auto-extensão no fim
  created_at            timestamptz not null default now()
);

-- ---------- LOTS (cavalo dentro de um evento) ----------
create table lots (
  id                            uuid primary key default gen_random_uuid(),
  event_id                      uuid not null references events(id) on delete cascade,
  horse_id                      uuid not null references horses(id),
  lot_number                    int not null,
  installments                  int not null default 50,    -- ex.: 50x
  min_bid_total                 numeric(12,2) not null,      -- lance mínimo (preço inicial)
  min_increment_per_installment numeric(10,2) not null default 100, -- incremento POR PARCELA
  current_bid_total             numeric(12,2),
  current_winner_id             uuid references profiles(id),
  state                         text not null default 'upcoming'
                                  check (state in ('upcoming','live','sold','unsold')),
  closes_at                     timestamptz,
  unique (event_id, lot_number)
);

-- ---------- BIDS ----------
create table bids (
  id                     uuid primary key default gen_random_uuid(),
  lot_id                 uuid not null references lots(id) on delete cascade,
  bidder_id              uuid not null references profiles(id),
  amount_total           numeric(12,2) not null,
  amount_per_installment numeric(10,2) not null,
  created_at             timestamptz not null default now()
);
create index on bids (lot_id, created_at desc);

-- ============================================================
-- O CORAÇÃO: place_bid — lance atômico
--   • trava a linha do lote (for update) → sem corrida
--   • valida estado/janela/habilitação/não-é-dono
--   • incremento medido POR PARCELA (pedido do Piva, 03/06)
--   • anti-sniping: estende o fim se faltam < N segundos
-- ============================================================
create or replace function place_bid(p_lot_id uuid, p_amount_total numeric)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_bidder            uuid := auth.uid();
  v_lot               lots%rowtype;
  v_anti              int;
  v_per_inst          numeric;
  v_cur_per_inst      numeric;
  v_min_next_per_inst numeric;
begin
  if v_bidder is null then raise exception 'AUTH_REQUIRED'; end if;

  -- trava o lote: dois lances simultâneos serializam aqui
  select * into v_lot from lots where id = p_lot_id for update;
  if not found then raise exception 'LOT_NOT_FOUND'; end if;
  if v_lot.state <> 'live'        then raise exception 'LOT_NOT_LIVE'; end if;
  if now() >= v_lot.closes_at     then raise exception 'LOT_CLOSED'; end if;

  if not coalesce((select habilitado from profiles where id = v_bidder), false)
    then raise exception 'BIDDER_NOT_HABILITADO'; end if;

  if exists (select 1 from horse_owners
             where horse_id = v_lot.horse_id and owner_id = v_bidder)
    then raise exception 'OWNER_CANNOT_BID'; end if;

  v_per_inst := p_amount_total / v_lot.installments;

  if v_lot.current_bid_total is null then
    if p_amount_total < v_lot.min_bid_total then raise exception 'BELOW_MIN_BID'; end if;
  else
    v_cur_per_inst      := v_lot.current_bid_total / v_lot.installments;
    v_min_next_per_inst := v_cur_per_inst + v_lot.min_increment_per_installment;
    if v_per_inst < v_min_next_per_inst then
      raise exception 'INCREMENT_TOO_LOW (parcela atual %, mínimo próximo %)',
        round(v_cur_per_inst,2), round(v_min_next_per_inst,2);
    end if;
  end if;

  insert into bids(lot_id, bidder_id, amount_total, amount_per_installment)
  values (p_lot_id, v_bidder, p_amount_total, v_per_inst);

  select anti_sniping_seconds into v_anti from events where id = v_lot.event_id;

  update lots set
    current_bid_total = p_amount_total,
    current_winner_id = v_bidder,
    closes_at = case
      when closes_at - now() < make_interval(secs => v_anti)
      then now() + make_interval(secs => v_anti)
      else closes_at end
  where id = p_lot_id
  returning * into v_lot;

  return jsonb_build_object(
    'lot_id', v_lot.id,
    'current_bid_total', v_lot.current_bid_total,
    'per_installment', round(v_lot.current_bid_total / v_lot.installments, 2),
    'installments', v_lot.installments,
    'winner_id', v_lot.current_winner_id,
    'closes_at', v_lot.closes_at
  );
end; $$;

-- ============================================================
-- RLS essencial (leitura pública do catálogo; lance só via RPC)
-- ============================================================
alter table horses  enable row level security;
alter table lots    enable row level security;
alter table bids    enable row level security;
alter table events  enable row level security;

create policy "catálogo público"  on horses for select using (status = 'approved');
create policy "eventos públicos"   on events for select using (status in ('upcoming','live','closed'));
create policy "lotes públicos"     on lots   for select using (true);
create policy "lances visíveis"    on bids   for select using (true);
-- INSERT em bids NÃO tem policy → só a função place_bid (security definer) escreve.

-- ============================================================
-- COMO TESTAR CONCORRÊNCIA (o que valida "não é complexo"):
--   2 sessões psql dão place_bid no mesmo lote no mesmo instante.
--   O 'for update' garante que uma espera a outra: nunca dois
--   vencedores, nunca lance abaixo do incremento. Sem isso, é o
--   bug "lote duplicando" que o Felipe já tinha. Esse é o teste.
-- ============================================================
