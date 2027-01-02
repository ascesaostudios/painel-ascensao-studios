# Integrações — estado real

| Frente | Fonte | Estado |
|---|---|---|
| Instagram Studios | Graph API oficial (`IG_ACCESS_TOKEN`) | ativa no robô |
| YouTube Studios | Data API v3 (`YT_API_KEY`), inclui comentários | ativa no robô |
| Facebook Studios | Graph API da Página (`FB_ACCESS_TOKEN`) | ativa no robô |
| TikTok Studios | leitura pública | ativa, frágil |
| Instagram Digitall | leitura pública `@ascensao.digitall` | **implementada no robô**; ativa após publicar/rodar |
| Kiwify | API oficial `/stats`, escopo só `stats` | código pronto; aguardando secrets |
| Google Ads | Ads API somente leitura, 30 dias | código pronto; aguardando OAuth/developer token |
| Site Digitall | GA4 Data API: sessões + `click_checkout`, 30 dias | código pronto; aguardando GA4/OAuth |

## Regras comerciais
- Kiwify: guardar/exibir **somente quantidade vendida**. O robô descarta valor e reembolsos mesmo se a API devolver.
- Ads (4 cards): cliques, impressões e saldo gasto (custo) dos últimos 30 dias (`metrics.clicks/impressions/cost_micros`); saldo investido = limite ajustado aprovado de `account_budget` e saldo restante = limite − valor servido, só se a API devolver os dois. Sem leitura, valor `null` → card “—/aguardando”. Nunca estimar pelo Pix.
- Site: GA4 só conta após consentimento LGPD do visitante; sem GA4 configurado no site, não há visitas/cliques reais para ler.
- Falha mantém último número real; segredos só nos Secrets do GitHub.

## Secrets que faltam criar (nomes exatos)
Kiwify (Apps > API, chave **só com `stats`**): `KIWIFY_CLIENT_ID`, `KIWIFY_CLIENT_SECRET`, `KIWIFY_ACCOUNT_ID`.
Google OAuth somente leitura (escopos Ads + Analytics readonly): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`.
Ads: `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID`, opcional `GOOGLE_ADS_LOGIN_CUSTOMER_ID`.
GA4: `GA4_PROPERTY_ID` (ID numérico da propriedade) e preencher `GA4_MEASUREMENT_ID` (G-...) no site Digitall.

A chave da Meta dura ~60 dias; renovar por volta de 26/02/2027 se parar.


## Facebook — totais gerais

O robô pagina todas as `published_posts` da Página e soma reações (curtidas) e comentários pelos summaries oficiais. Visualizações vêm dos insights de cada publicação (`fb_reels_total_plays`/`blue_reels_play_count` para reels, `post_media_view`/`post_video_views`/`total_video_views` para demais), escolhendo uma métrica por conteúdo para não duplicar. Se alguma publicação não devolver views, o total geral fica `null`/aguardando — nunca parcial disfarçado de total.
