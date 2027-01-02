# Integrações — estado real

| Frente | Fonte | Estado |
|---|---|---|
| Instagram Studios | Graph API oficial (`IG_ACCESS_TOKEN`) | ativa no robô |
| YouTube Studios | Data API v3 (`YT_API_KEY`), inclui comentários por vídeo | ativa no robô |
| Facebook Studios | Graph API da Página (`FB_ACCESS_TOKEN`): seguidores, visualizações, reações, comentários por publicação | ativa no robô |
| TikTok Studios | leitura pública da página | ativa, frágil (pode falhar; mantém número anterior) |
| Visitas site Studios | contador hits.sh (chave visitas-v2) | ativa |
| Botão Atualizar agora | Worker Cloudflare público que dispara o workflow | ativo; clicar reinicia o cronômetro |
| Kiwify (vendas) | — | **aguardando conexão** (só quantidade vendida quando conectar) |
| Google Ads (gasto/cliques/saldo) | — | **aguardando conexão** (saldo só aparece se o robô ler valor real; sem leitura, oculto) |
| Site Digitall (visitas/cliques) | — | **aguardando Analytics** |
| Instagram Digitall | — | **aguardando leitura** |

Regras: falha de leitura mantém o último número real e registra status;
integração só é anunciada como ativa depois de rodar de verdade.
Segredos vivem apenas nos Secrets do GitHub — nunca no código ou no frontend.
A chave da Meta dura ~60 dias; renovar por volta de 26/02/2027 se parar.
