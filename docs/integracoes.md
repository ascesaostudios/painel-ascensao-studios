# Integrações — estado real

| Frente | Fonte | Estado |
|---|---|---|
| Instagram Studios | Graph API oficial (`IG_ACCESS_TOKEN`) | ativa no robô |
| YouTube Studios | Data API v3 (`YT_API_KEY`), inclui comentários | ativa no robô |
| Facebook Studios | Graph API da Página (`FB_ACCESS_TOKEN`) | ativa no robô |
| TikTok Studios | leitura pública | ativa, frágil |


## Facebook — totais gerais

O robô pagina todas as `published_posts` da Página e soma reações (curtidas) e comentários pelos summaries oficiais. Visualizações vêm dos insights de cada publicação (`fb_reels_total_plays`/`blue_reels_play_count` para reels, `post_media_view`/`post_video_views`/`total_video_views` para demais), escolhendo uma métrica por conteúdo para não duplicar. Se alguma publicação não devolver views, o total geral fica `null`/aguardando — nunca parcial disfarçado de total.
