# Segurança — relatório

- **Repositório público**: tudo aqui é visível para quem tiver o link.
  Por isso: saldo do Ads só com leitura real do robô (oculto sem leitura),
  sem faturamento/lucro/reembolso exibidos, sem dados
  pessoais além dos perfis públicos das marcas.
- **Segredos**: tokens só nos Secrets do GitHub (`IG_ACCESS_TOKEN`,
  `YT_API_KEY`, `FB_ACCESS_TOKEN`), injetados no robô via `env`.
  A suíte de testes varre o código atrás de padrões de chave/token.
- **Frontend**: nenhum token; lê apenas `data.json`. Textos vindos dos dados
  passam por escape HTML (`utils.esc`) contra XSS. Links externos com
  `rel="noopener"`. Página com `noindex,nofollow`.
- **Autenticação**: não existe (limite do GitHub Pages gratuito) e o painel
  declara isso na sidebar — nenhuma tela de login falsa.
- **Worker do botão atualizar**: endpoint público sem chave no navegador;
  o pior caso é disparar atualizações extras do robô.
- **Rollback**: histórico do Git; publicar = commit na `main`, reverter =
  commit anterior. `data.json` nunca é apagado em migração.
