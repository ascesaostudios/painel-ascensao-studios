# Arquitetura — Painel Ascensão

Plataforma estática (GitHub Pages) da **🎬 Ascensão Studios**
(audiência/conteúdo). A aba comercial foi removida em 02/01/2027.

## Estrutura
```
index.html                  casca (sidebar + topo), sem CSS/JS embutidos
assets/css/painel.css       identidade azul-marinho/dourado, responsivo
assets/js/app.js            navegação entre áreas + carregamento
assets/js/views.js          telas: visão geral, Studios
assets/js/grafico.js        gráfico de crescimento (canvas, histórico real)
assets/js/cronometro.js     contagem de 10 min + botão Atualizar agora
assets/js/dados.js          leitura do data.json (única fonte no frontend)
assets/js/utils.js          formatação pt-BR, escape HTML, fuso Brasília
data.json                   dados reais gerados pelo robô (não editar à mão)
scripts/atualizar.py        robô: lê APIs oficiais e regrava data.json
.github/workflows/          GitHub Actions a cada 10 min (cron */10)
testes/testar.mjs           suíte local (node testes/testar.mjs)
docs/                       esta documentação
```

## Fluxo de dados
APIs oficiais → `scripts/atualizar.py` (Actions, segredos só nos Secrets) →
`data.json` → frontend. Campo sem leitura real fica `null` e a tela mostra
“aguardando conexão” — nenhum número é inventado ou simulado.

## Decisões honestas
- **Sem autenticação**: GitHub Pages gratuito não tem login. O painel avisa na
  sidebar que quem tem o link vê. Nada de senha decorativa.
- **Sem banco de dados**: histórico diário vive em `data.json > historico`.
  Banco só se o histórico crescer a ponto de pesar; migração futura sem apagar.
- **Sem aba comercial**: removida em 02/01/2027 junto com as conexões
  de vendas/anúncios/analytics; o robô apaga `vendas` do `data.json`.
