# Conectar Google Ads ao painel (somente leitura)

O robô já está pronto e os 4 cards estão na aba Digitall: **cliques**, **impressões** e **saldo gasto** (custo) dos últimos 30 dias, e **saldo investido** (limite aprovado de `account_budget`, com o saldo restante = limite − valor servido). Card sempre visível, mas **valor só com leitura real**: sem leitura fica “—/aguardando”, nunca estimado pelo Pix.

## Chaves que faltam (Secrets do GitHub, repo `painel-ascensao-studios`)

Obrigatórias:
1. `GOOGLE_ADS_DEVELOPER_TOKEN`
2. `GOOGLE_ADS_CUSTOMER_ID` — número da conta de anúncios (formato 123-456-7890)
3. `GOOGLE_CLIENT_ID`
4. `GOOGLE_CLIENT_SECRET`
5. `GOOGLE_REFRESH_TOKEN`

Opcional:
- `GOOGLE_ADS_LOGIN_CUSTOMER_ID` — só se o acesso for pela conta administradora (MCC)

## Passo simples

1. **Conta administradora (MCC):** o developer token só existe nela. Se ainda não houver, criar uma e vincular a conta de anúncios atual.
2. **Developer token:** na MCC, Ferramentas → Configuração → Central de API. Preencher o formulário e pedir **Acesso básico** (uso: relatórios/somente leitura). Token novo começa só para contas de teste; conta real exige aprovação do Google.
3. **OAuth:** no Google Cloud Console, ativar a Google Ads API, configurar a tela de consentimento e criar credencial OAuth (app para computador). Isso gera `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.
4. **Refresh token:** autorizar com a conta Google que enxerga o Ads, escopo `https://www.googleapis.com/auth/adwords`, e guardar o refresh token gerado. Não existe escopo separado só-leitura; a proteção é o robô só fazer consultas (`searchStream`) e, se possível, acesso básico restrito a relatórios.
5. **Salvar no GitHub:** repo do painel → Settings → Secrets and variables → Actions → New repository secret, um por nome acima. Nunca colar chave no chat nem no código.
6. **Testar:** Actions → “Atualizar painel a cada 10 minutos” → Run workflow. Conferir no log “google ads: atualizado” e os números no painel.

## Limites honestos

- Sem developer token aprovado, não há leitura da conta real.
- Saldo pré-pago pode não vir em `account_budget`; nesse caso cliques/impressões/saldo gasto aparecem e saldo investido/restante ficam “—/aguardando”.
- Falha mantém o último número real; nada é inventado.
