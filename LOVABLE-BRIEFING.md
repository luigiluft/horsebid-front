# Briefing — Replicar o front novo do HorseBid no projeto Lovable

> **Como usar este documento (Felipe):** cole cada FASE como uma mensagem separada no Lovable,
> de preferência com **plan mode ligado** na primeira mensagem de cada fase (o agente propõe o
> plano antes de mexer no código). Espere o preview rebuildar e confira o critério de aceite da
> fase antes de mandar a próxima. Não cole o documento inteiro de uma vez.

## Contexto (cole junto com a Fase 1)

O HorseBid tem um front-end novo aprovado, construído como protótipo estático e publicado em
**https://horsebid-deploy.vercel.app** (código-fonte neste repositório). Ele já lê dados REAIS
deste mesmo projeto Supabase (events, lots, public_bids) via anon key.

Sua tarefa é **replicar este design dentro do projeto Lovable existente** (React + Tailwind +
shadcn/ui), substituindo o visual atual, e em seguida implementar as **regras novas de backend**
definidas com o cliente em 03/06/2026. O backend atual já funciona (evento → lance → arremate →
contrato ClickSign → cobrança Asaas → baixa) — NÃO reescreva o que funciona; altere apenas o que
cada fase pede.

Referências visuais que o cliente aprovou: o próprio protótipo (fonte de verdade), e como
benchmark de simplicidade leilaonextgeneration.com.br e lpgprojetos.com.br. Diretriz nº 1 do
cliente: **simples, fluido, menos botão, menos tela**.

---

## FASE 1 — Design system

Replicar os tokens de `horsebid.css` e `horsebid-console.css` deste repo como tema do projeto:

- **Paleta:** cream (fundo claro), ink (texto/superfícies escuras), dourado-sela (acento),
  verde-turfe (secundário). Extrair os hex exatos das custom properties no topo de `horsebid.css`.
- **Tipografia:** Fraunces (display/serif — números grandes, títulos) + Inter (UI/body).
  Tracking negativo em display (~-0.022em), peso 600 em headings (não 700).
- **Motion:** easings `cubic-bezier(.4,0,.6,1)` para transições e `cubic-bezier(.25,.1,.3,1)`
  para reveals; reveals staggered na troca de view; **sempre** com guard de
  `prefers-reduced-motion`.
- **Valores monetários:** locale pt-BR (`R$ 1.620,00`), fonte com `font-variant-numeric: tabular-nums`
  para preços que atualizam ao vivo.

### Critério de aceite — Fase 1
1. Tema aplicado globalmente sem regressão nas rotas existentes.
2. Um componente de amostra (card de lote) renderiza com paleta, Fraunces e tabular-nums corretos.

---

## FASE 2 — Vitrine pública (home → collection → detail)

Replicar as 3 telas do protótipo (ver demo ao vivo e `horsebid-hub.js` para o comportamento):

- **HOME:** hero do leilão AO VIVO (evento ativo com maior lance real subindo via realtime +
  cronômetro) + 2 "portas": Próximo leilão e Repasse. Imagem do hero = `events.cover_image`.
- **COLLECTION:** no mobile, feed vertical 1-cavalo-por-tela (estilo Instagram) com barra
  segmentada de estados (vendido / ao vivo / a seguir); no desktop, lote em foco + trilha lateral
  estilo "transmissão".
- **DETAIL:** página do lote com **árvore genealógica de 4 gerações como protagonista**
  (sire/dam/avós de `lots`), specs (altura, pelagem, modalidade, nascimento, criador, região,
  registro), galeria (`photo_urls`), box de lance.
- **Transições:** o protótipo usa morph FLIP entre views. Em React, use View Transitions API ou
  animação de layout equivalente — o requisito é a *sensação* de fluidez, não a técnica.
- **Dados:** usar as tabelas/canais que o app já usa — `get_hot_lots`, `lots` + join `events`,
  realtime em `public_bids` (canal `latest-bids-rt`). Nomenclatura do schema ATUAL
  (`current_price`, `start_price`, `min_increment`, `end_time`). Queries prontas em
  `docs/backend-map.md`.
- **Regra de exibição (pedido do cliente):** TODO valor de lance/preço parcelado mostra o
  formato `Nx R$ valor` (ex.: `50x R$ 1.620`), usando o número REAL de parcelas do evento
  (`events.installments`) — número de parcelas sempre visível junto do valor. Venda à vista
  mostra só o valor. Regra geral para qualquer campo de valor.
- **Lance direto do card** na collection (sem abrir o detail), com checkbox "li e aceito as
  condições do leilão" na primeira vez — feature aprovada pelo cliente. Persistir o aceite na
  tabela `event_terms_acceptances` que já existe (user_id, event_id, terms_hash), nunca só em
  localStorage.

### Critério de aceite — Fase 2
1. Home abre com evento ativo real no hero e lance atualizando via realtime.
2. Collection mobile = 1 cavalo por tela; desktop = foco + trilha.
3. Detail mostra árvore genealógica 4 gerações com dados reais de um lote existente.
4. Todo valor parcelado exibe `Nx R$ valor`.
5. Lance pode ser dado direto do card.
6. `prefers-reduced-motion` desliga as animações.

---

## FASE 3 — Painéis (admin / gestor / conta)

Replicar os 3 painéis do protótipo (`horsebid-console.js` — demo: /horsebid-admin.html etc.),
integrados ao auth existente:

- **Admin** (role admin): Visão geral (KPI-herói GMV + sparkline + KPIs menores), Leilões,
  Lotes (grid com foto + filtro de status), Financeiro, Usuários, Curadoria.
- **Gestor** (cliente/comercial): Resultados, Meus leilões, Curadoria, Comissões por evento,
  Vendedores. KPI-herói = Comissão.
- **Conta** (mobile-first): Painel com toggle Comprador/Vendedor, Meus lances, Meus cavalos,
  Pagamentos, Notificações.
- Padrões do protótipo: KPI-herói por persona com count-up (guardado por reduced-motion),
  sidebar ink, navegação por teclado (focus-visible), dados gated por permissão mostram
  estado bloqueado intencional (cadeado), não skeleton infinito.
- **Autorização no BACKEND, não só na UI:** o acesso aos dados de cada painel deve ser
  garantido por RLS + RPC `has_role` (já existe). Esconder rota no front não é controle de
  acesso — um gestor acessando a URL do admin direto não pode receber dados de admin.
- Definições dos KPIs (para não divergir): GMV = soma de `current_price` dos lotes com status
  vendido; comissão = 6% do GMV; conversão = lotes vendidos ÷ lotes ofertados.

### Critério de aceite — Fase 3
1. Cada painel acessível só pelo role correto, **validado no backend** (acessar a URL de outro
   painel sem o role não retorna dados).
2. KPIs calculados de dados reais (GMV, comissão, conversão) conforme as definições acima.
3. Subpáginas navegáveis com deep-link (URL reflete a view).

---

## FASE 4 — Regras novas de backend (reunião de 03/06/2026 com o cliente)

> Mudanças de schema e fluxo. Fazer em plan mode, UMA regra por mensagem quando envolver
> migration. O ciclo atual (evento → lance → contrato → cobrança → baixa) deve continuar
> funcionando após cada mudança.

### 4.1 — Lance atômico (corrige bug conhecido)
Hoje o lance é INSERT direto em `bids` — sem lock, dois lances simultâneos causam estado
inconsistente ("lote duplicando"). Criar RPC `place_bid` (SECURITY DEFINER) com `SELECT ... FOR
UPDATE` no lote, validações e anti-sniping, e fazer o front chamar só a RPC. **Referência pronta
em `docs/place_bid-spike.sql`** — adaptar os nomes ao schema atual. Remover policy de INSERT
direto em `bids`.

### 4.2 — Incremento de lance POR PARCELA
Hoje o incremento mínimo é sobre o valor total — errado. A regra do mercado: incremento mínimo
**por parcela** (ex.: +R$ 100/parcela em um lote de 50x). Um lance de +R$ 8 no total não pode
cobrir o anterior. Campo `min_increment` passa a ser por parcela; validação dentro do
`place_bid`. O número de parcelas é **fixo por lote** (definido no evento): o lance informa o
valor TOTAL e a parcela deriva dele — o comprador não escolhe quantas parcelas.

### 4.3 — Multi-propriedade (até 4 donos)
- Cadastro do cavalo aceita até **4 proprietários**, cada um com **% de propriedade** (soma = 100).
- A composição segue a vida do animal na plataforma.
- Venda exige **anuência dos 4**: termo de anuência assinado por todos os sócios no momento da
  aprovação do anúncio (ou procuração de representação). Sócio não cadastrado recebe link de
  cadastro/login quando a curadoria aprova o cavalo — aprovar o cavalo aprova os sócios juntos.
  Enquanto faltar anuência de qualquer sócio, o lote fica **pendente na curadoria** e não entra
  em leilão (estado visível pro vendedor: quem já assinou, quem falta).
- O arremate gera **N contratos distintos no ClickSign** (um por sócio, com a % e o valor
  proporcional daquele sócio), todos com testemunhas.
- Schema de referência (tabela `horse_owners` + trigger de validação) em
  `docs/place_bid-spike.sql`.

### 4.4 — Pagamento simplificado (decisão central da reunião)
A plataforma **deixa de cobrar as ~50 parcelas** pelo Asaas. Novo fluxo:
- A plataforma cobra **um único pagamento: 1ª parcela + comissão** (somadas se possível).
- Pagamento no **cartão em até 10–12x com juros por conta do comprador** (repassar taxa Asaas),
  ou à vista (PIX/boleto). **Boleto não parcela.**
- As demais parcelas ficam direto entre comprador e vendedor (o cliente tem financeira própria).
  O contrato de venda continua registrando o valor total e o fluxo completo de parcelas.
- Comissão = **6% do valor total** (5% pessoal + 1% software), **paga pelo COMPRADOR, sempre
  além do valor arrematado, nunca extraída da parcela** (arrematou R$ 100k → comprador paga
  R$ 100k + R$ 6k de comissão; o vendedor recebe o valor cheio). Corrigir texto atual que diz
  que o saldo da comissão é diluído nas parcelas.
- Simplificar/remover a geração dos grupos de cobrança de 50 meses no Asaas.

### 4.5 — Contrato: testemunhas fixas
Não pedir testemunha ao comprador/vendedor. Usar **2 testemunhas fixas da casa** (funcionários
com cadastro na plataforma, que assinam de fato no ClickSign). Fluxo: pagou → libera assinatura
do comprador → vendedor assina → testemunhas fixas assinam → contrato concluído → libera contato
entre as partes.

### 4.6 — Validação de propriedade ABCCH
- O vendedor precisa ser o **proprietário legal na ABCCH**. Comparar o dado do cadastro com o
  registro; se não bater, **barrar o anúncio** até subir uma **procuração** assinada
  (modelo Word fornecido pelo cliente; assinatura autenticada via app Gov.br; upload no cadastro
  do animal, área de documentos, com download do modelo).

### 4.7 — Lance mínimo = preço do vendedor
O preço pedido pelo vendedor (valor TOTAL) É o lance inicial/mínimo. Sem "preço de defesa"
oculto acima do anunciado. Se a expectativa do vendedor for irreal, a curadoria recusa o lote.

### 4.9 — Falhas de integração nunca silenciosas
Toda chamada a ClickSign / Asaas / geração de PDF deve registrar o resultado real (não assumir
sucesso pelo retorno da SDK): se a API falhar ou retornar erro, o registro fica com status de
erro visível no painel admin e a operação pode ser retentada — nunca marcar contrato/cobrança
como concluído sem confirmação da API.

### 4.8 — Curadoria: árvore genealógica completa
Bug apontado ao vivo: a página de curadoria não mostra a árvore genealógica inteira do cavalo.
Exibir as 4 gerações também na curadoria.

### Critério de aceite — Fase 4
1. Dois lances simultâneos no mesmo lote nunca produzem dois vencedores (testar a RPC).
2. Lance abaixo do incremento-por-parcela é rejeitado com mensagem clara.
3. Cavalo com 2+ donos só vai a leilão com termo de anuência de todos assinado.
4. Arremate de cavalo com N donos gera N contratos no ClickSign, cada um com % e valor corretos.
5. Checkout cobra exatamente 1ª parcela + comissão (cartão parcelado com juros pro comprador);
   nenhuma cobrança recorrente das demais parcelas é criada no Asaas.
6. Contrato sai com as 2 testemunhas fixas, sem input do cliente.
7. Anúncio sem proprietário legal ABCCH compatível e sem procuração é bloqueado.
8. Curadoria mostra árvore genealógica completa.
9. Fluxo atual completo (evento → lance → arremate → contrato → pagamento → baixa) segue
   funcionando de ponta a ponta.

---

## Fora de escopo (não fazer agora)
- Notificações push, chat pós-venda (estrutura já existe em `lot_conversations`), integração
  ABCCH automática via API.
- Qualquer reescrita do backend que não esteja listada na Fase 4.
