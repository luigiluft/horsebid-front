# HorseBid — mapa do backend ATUAL (extraído do bundle de horsebid.lovable.app)

> Supabase projeto `vqxihdcilgkvojcxsjgd` (conta do Felipe). Anon key pública está no bundle.
> Use isto pra construir o front novo (Fase A) consumindo o que JÁ existe.
> Capturado 2026-06-08 via parsing do bundle (não é introspecção de schema — colunas são as que o app referencia, pode haver mais).
>
> **⚠ DESATUALIZADO acima da linha** — ver seção "Atualização 2026-08-23" no fim deste arquivo (schema até a migration `20260821144928`). O snapshot de junho não cobre ~140 migrations posteriores nem o inventário real de edge functions.

## Tabelas e colunas observadas

| Tabela | Colunas vistas | Uso |
|--------|----------------|-----|
| `events` | id, title, status, start_time, end_time, cover_image, installments, payment_plan, rules, modality | pregões |
| `lots` | id, event_id, lot_number, name, breed, sire, region, gender, height, current_price, start_price, reserve_price, min_increment, status, image_url, photo_urls, pedigree_achievements, end_time, buyer_name | cavalo no leilão |
| `bids` | id, lot_id, bidder_id, bidder_name, amount, created_at, user_id | lances (com PII) |
| `public_bids` | lot_id, amount, bidder_name, created_at | **view pública p/ realtime (sem PII)** |
| `profiles` | id, user_id, email, approval_status | perfil |
| `seller_registrations` | id, horse_name, breed, status, start_price, reserve_price, photo_urls, last_saved_phase, approval_status, lot_id, created_at | curadoria/cadastro vendedor |
| `sale_documents` | id, lot_id, buyer_email, seller_email, buyer_signed_at, seller_signed_at, witnesses, terms_hash, horse_name | contratos ClickSign |
| `payments` | id, lot_id, total_amount, commission_amount, seller_payout, installments_count, status, buyer_email, created_at | financeiro |
| `payment_installments` | id, amount, status, payment_group, is_first_payment, includes_upfront, due_date, installment_number, scheduled_for | parcelas |
| `payment_charges` | lot_id, amount, status, scheduled_for | cobranças Asaas |
| `seller_payouts` | lot_id, seller_payout, amount, status | repasse vendedor |
| `lot_conversations` | id, lot_id, buyer_id, seller_id, unlocked, delivery_status, buyer_confirmed_at, seller_confirmed_at | **chat pós-venda (já existe!)** |
| `lot_messages` | conversation_id, ... | mensagens do chat |
| `event_terms_acceptances` | user_id, event_id, accepted_at, terms_hash | aceite de regulamento |
| `event_alerts` | event_id, alert_type, scheduled_for, status | alertas de evento |
| `user_notifications` | id, user_id, type, title, body, link, metadata, read_at, created_at | notificações |
| `avatars` | (+ bucket storage `avatars`) | fotos de perfil |

## RPCs (funções)
- `get_hot_lots` — lotes em destaque (home)
- `get_document_verification` — verificação de doc
- `has_role` — checa papel do usuário
- `update_profile_on_signup` — popula perfil no signup

## Edge functions
- `clicksign-create-document` — gera contrato no ClickSign
- `create-payment-charge` — cria cobrança (Asaas)
- `render-pdf-pdfshift` — gera PDF (pdfshift)

## Storage buckets
- `avatars` · `payment-receipts`

## Realtime channels
- `latest-bids-rt` → escuta `public_bids` (feed de lances ao vivo)
- `hero-event-status` → status do evento em destaque (home)
- `outbid-notifications` → avisa quando o usuário é coberto

## Queries prontas pro front novo (supabase-js)

```ts
// catálogo da home — lotes quentes
const { data: hot } = await supabase.rpc('get_hot_lots')

// evento + seus lotes
const { data: lot } = await supabase.from('lots')
  .select('id, lot_number, name, breed, gender, region, image_url, start_price, current_price, min_increment, end_time, pedigree_achievements, events:event_id(title, installments, payment_plan)')
  .eq('event_id', eventId).order('lot_number')

// feed de lances AO VIVO (realtime, sem PII)
supabase.channel('latest-bids-rt')
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'public_bids' },
      payload => { /* novo lance: payload.new.amount, bidder_name, lot_id */ })
  .subscribe()
```

## ⚠️ 3 ACHADOS CRÍTICOS (mudam a Fase A)

1. **NÃO existe RPC `place_bid`.** O lance no app atual é INSERT direto em `bids` (sem lock atômico) → é a causa provável do bug "lote duplicando" que o Felipe relatou. O front novo, pra dar lance, replica o insert atual. **Corrigir isso = Fase B** (subir o `place_bid` do meu spike, exige acesso editor).
2. **NÃO há multi-propriedade.** `lots.buyer_name` e `sale_documents.buyer_email/seller_email` são SINGULARES. Confirma: os 4-donos+anuência+N-contratos que o Piva pediu = Fase B (mudança de schema).
3. **Nomenclatura difere do meu spike.** Backend atual: `current_price/start_price/min_increment/end_time`. Meu spike: `current_bid_total/min_bid_total/closes_at`. Na Fase A o front segue o nome do backend ATUAL. Na Fase B a gente reconcilia.

---

# Atualização 2026-08-23

> Fonte: migrations `supabase/migrations/` de 11–21/08 e `supabase/functions/` do repo `app` (HEAD `b267f60b`). Migrations de 09/06→10/08 (~120 arquivos) seguem sem documentação individual aqui.

## Novas tabelas (11/08)

| Tabela | Colunas | Uso |
|--------|---------|-----|
| `support_tickets` | id, lot_id, event_id, opened_by, opener_role ('BUYER' default), reason, description, attachments jsonb, status ('OPEN' default), created_at, updated_at | mediação/suporte entre comprador e vendedor |

## Colunas novas

- `seller_registrations`: `listing_type` text ('ANIMAL' default; aceita 'EMBRYO'), `donor_mare`, `recipient_mare`, `expected_birth_date` date — **cadastro de embrião** · `finasil_management` boolean
- `profiles`: `display_name`
- `events`: `stagger_minutes` integer (SELECT público desde 21/08) · `buy_it_now_deadline`, `buy_it_now_days` (referências do backfill de compra direta)

## Regras de negócio (triggers / RPC / RLS)

- **Validação de envio** — `validate_seller_registration_required()`: EMBRYO exige sire + donor_mare + expected_birth_date (nome autogerado "Embrião \<sire\> x \<donor_mare\>"; dam = donor_mare se vazia); ANIMAL mantém horse_name/sire/dam/maternal_grandsire obrigatórios.
- **RLS `seller_registrations`**: dono edita em DRAFT/PENDING/REJECTED (WITH CHECK limita recriação a DRAFT/PENDING).
- **RPC `change_event_status(uuid, text)`** (21/08): troca DRAFT↔UPCOMING↔ACTIVE↔FINISHED exigindo papel admin/gestor; valida lotes ativos/pendentes/em repasse antes da troca; SECURITY INVOKER + SELECT explícito de colunas (hardening em 2 passes).
- **Storage**: gestor tem SELECT nos buckets `seller-documents` e `seller-videos`; admin/gestor gerenciam `platform_witnesses`; revogada execução anônima de `can_access_ticket(uuid)`.
- **Compra direta** (backfill 12/08): eventos FINISHED com lotes REPASSE ganham `buy_it_now_deadline = end_time + max(1, buy_it_now_days ?? 7) dias`; REPASSE com prazo vencido → status `UNSOLD`.
- ⚠ **Criada e revertida no mesmo dia (11/08)**: comissão de vendedor por evento (`events.seller_commission` + trigger no payout). Não existe mais — comissão é sempre do comprador.

## Edge functions — inventário real (o mapa de junho listava só 3)

- **Leilão/agenda:** `activate-scheduled-events` · `close-expired-lots` · `check-alerts` · `cleanup-orphan-lot-media`
- **Asaas:** `create-payment-charge` · `asaas-webhook` (+ `-reprocess`, `-selftest`) · `asaas-charge-{cancel, fetch, receive-in-cash, refetch-qr, refund, resend-notification, simulate-pay, sync}` · `asaas-customer-recreate` · `asaas-pending-catchup` · `asaas-payments-list` · `asaas-finance-balance` · `asaas-account-info` · `asaas-env-info` · `asaas-notifications-audit` · `finance-asaas-audit`
- **Pagamentos/lembretes:** `confirm-first-payment` · `cron-payment-reminders` · `send-payment-reminder` · `payment-charge-cancel-mine`
- **Clicksign/documentos/relatórios:** `clicksign-create-document` · `clicksign-webhook` · `generate-sale-documents` · `render-pdf-pdfshift` · `generate-catalog` · `generate-sales-report` · `send-post-auction-email` · `send-post-auction-emails`
- **Cadastro/ABCCH:** `import-abcch-animal` · `parse-abcch-pdf` · `notify-seller-selection`
- **Admin/QA:** `set-user-role` · `get-security-scan` · `tmp-qa-reset` (descartável, QA)

## Lacuna conhecida

Migrations 09/06→10/08 não detalhadas neste doc incluem, pelos nomes: onda1a_hardening, h2_pii_rpcs/revoke, asaas_refund_revert, payment_calc_alignment, cron_versioning, qa_campaign_hardening, buy_now_guards, installment_update_guard, admin_metrics_gate_entrada, drop_payments_commission_columns, neutralize_legacy_payouts, lot_bucket_hardening, notify_bid_owners_gestor_drop_reserve, buy_now_single_price, edital_terms_freshness_gate (+ ~100 uuid-named). Detalhar sob demanda.
