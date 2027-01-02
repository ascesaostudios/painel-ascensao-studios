# Manutenção e publicação

## Rodar local
```
cd painel-github && python3 -m http.server 8000
# abrir http://localhost:8000
node testes/testar.mjs        # suíte completa local
python3 -m py_compile scripts/atualizar.py
```

## Publicar (só com aprovação do Chefinho)
1. Rodar a suíte de testes — tudo verde.
2. Commit na `main` do repo `ascesaostudios/painel-ascensao-studios`
   preservando `data.json` e `.github/workflows` vivos (o robô commita
   `data.json` a cada 10 min; não sobrescrever com cópia antiga).
3. Conferir o painel ao vivo: duas áreas, cronômetro, data em Brasília.
4. Rollback: reverter o commit.

## Pendências conhecidas (não são defeitos escondidos)
- Conectar Kiwify, Google Ads, Analytics do site e Instagram Digitall.
- Histórico local curto até o robô acumular dias; entrada futura duplicada
  no histórico ao vivo (02/01 UTC) a remover numa manutenção de dados.
- Calendário editorial/roteiros e desempenho por ebook: entram quando
  houver dados reais — sem telas decorativas.
- Renovar chave da Meta por volta de 26/02/2027 se os insights pararem.
