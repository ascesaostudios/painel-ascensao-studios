# Painel Ascensão Studios

Painel das redes sociais da **Ascensão Studios**, hospedado no GitHub e atualizado sozinho todo dia às 9h (horário de Brasília).

## Redes

- Instagram: [@ascensao.studios](https://instagram.com/ascensao.studios)
- TikTok: [@ascensao.studios](https://tiktok.com/@ascensao.studios)
- YouTube: [@ascensao.studios](https://youtube.com/@ascensao.studios)
- Facebook: [Ascensão Studios](https://www.facebook.com/share/1EsaWCxYW9/)
- Todas as redes: [linktr.ee/ascensao.studios](https://linktr.ee/ascensao.studios)

## Como funciona

- `index.html` — a página do painel (GitHub Pages)
- `data.json` — os números mostrados no painel, com histórico dia a dia
- `scripts/atualizar.py` — busca os números públicos das redes
- `.github/workflows/atualizar.yml` — robô do GitHub Actions que roda o script todo dia e salva a atualização

Se uma rede bloquear a leitura num dia, o painel mantém o último número conhecido em vez de apagar.
