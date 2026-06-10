# HorseBid — Front novo (referência de design)

Front-end novo do HorseBid em vanilla HTML/CSS/JS, **lendo dados reais** do Supabase do projeto via anon key (read-only).

**🔗 Demo ao vivo:** https://horsebid-deploy.vercel.app

| Tela | URL |
|---|---|
| Vitrine (home → collection → detail) | [/](https://horsebid-deploy.vercel.app) |
| Painel Admin | [/horsebid-admin.html](https://horsebid-deploy.vercel.app/horsebid-admin.html) |
| Painel Gestor | [/horsebid-gestor.html](https://horsebid-deploy.vercel.app/horsebid-gestor.html) |
| Painel Conta | [/horsebid-conta.html](https://horsebid-deploy.vercel.app/horsebid-conta.html) |

## Propósito deste repo

Servir de **fonte de verdade visual e funcional** para replicar este design dentro do projeto Lovable existente do HorseBid. As instruções completas para o agente Lovable estão em **[LOVABLE-BRIEFING.md](./LOVABLE-BRIEFING.md)** — inclui também as regras novas de backend definidas na reunião de 03/06/2026 com o Milan Horses.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html` / `horsebid-home.html` | Shell da vitrine (3 views: home, collection, detail) |
| `horsebid.css` | Design system base (tokens, tipografia, hero, portas) |
| `horsebid-hub.css` | Collection + detail + morph de transição |
| `horsebid-hub.js` | Motor da vitrine: views, morph FLIP, polling de lances |
| `horsebid-data.js` | Camada de dados read-only (REST Supabase + anon key pública) |
| `horsebid-console.css/js` | Design system + motor dos 3 painéis (roteamento por hash) |
| `horsebid-{admin,gestor,conta}.html` | Entradas dos painéis |
| `horsebid-assets/` | Fotos de fallback (as reais vêm do backend) |
| `docs/place_bid-spike.sql` | Spike do motor de leilão atômico (referência p/ backend) |
| `docs/backend-map.md` | Mapa do backend atual (tabelas, RPCs, realtime, queries prontas) |

## Rodar local

Sem build, sem dependência:

```bash
npx serve .
# ou simplesmente abrir index.html no browser
```

Query params úteis: `?motion=on` força animações; `?v=N` é cache-bust dos assets.

> A anon key em `horsebid-data.js` é a chave pública do Supabase (mesma exposta no bundle do app Lovable) — por design ela só permite leitura do catálogo público via RLS.
