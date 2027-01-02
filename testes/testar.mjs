// Suíte local do Painel Ascensão: node testes/testar.mjs
import {readFileSync, existsSync, readdirSync, statSync} from "node:fs";
import {execSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import path from "node:path";
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = p => readFileSync(path.join(raiz, p), "utf8");
let ok = 0, falhas = [];
const t = (nome, cond) => cond ? ok++ : falhas.push(nome);

// Estrutura modular
for (const f of ["index.html","assets/css/painel.css","assets/js/app.js","assets/js/views.js",
  "assets/js/grafico.js","assets/js/cronometro.js","assets/js/dados.js","assets/js/utils.js",
  "data.json","scripts/atualizar.py","docs/arquitetura.md","docs/integracoes.md",
  "docs/seguranca.md","docs/manutencao.md"])
  t("existe " + f, existsSync(path.join(raiz, f)));

const html = ler("index.html");
t("html sem <style> embutido", !html.includes("<style>"));
t("html sem script embutido", !/<script>(?!<\/)/.test(html.replace(/<script type="module"[^>]*><\/script>/, "")));
t("html liga css modular", html.includes("assets/css/painel.css"));
t("html liga app modular", html.includes("assets/js/app.js"));
t("sidebar duas operações", html.includes("Ascensão Studios") && html.includes("Ascensão Digitall"));
t("aviso sem login honesto", html.includes("sem login"));
t("noindex", html.includes("noindex"));
t("logo na sidebar", html.includes('src="assets/img/logo-ascensao.jpg"'));
t("favicon logo", html.includes('rel="icon"') && html.includes("assets/img/logo-ascensao.jpg"));
t("arquivo da logo existe", existsSync(path.join(raiz, "assets/img/logo-ascensao.jpg")));

// Sintaxe JS de todos os módulos
for (const f of readdirSync(path.join(raiz, "assets/js"))) {
  try { execSync(`node --check ${path.join(raiz, "assets/js", f)}`, {stdio: "pipe"}); ok++; }
  catch { falhas.push("sintaxe JS " + f); }
}
// Sintaxe Python do robô
try { execSync(`python3 -m py_compile ${path.join(raiz, "scripts/atualizar.py")}`, {stdio: "pipe"}); ok++; }
catch { falhas.push("sintaxe Python atualizar.py"); }

// data.json: esquema e honestidade (null = aguardando, nunca inventado)
const D = JSON.parse(ler("data.json"));
for (const k of ["instagram","tiktok","youtube","facebook","historico","vendas"])
  t("data.json tem " + k, k in D);
t("historico é lista", Array.isArray(D.historico));
t("vendas separadas da audiência", !("vendas" in (D.instagram || {})));
const kw = D.vendas?.kiwify || {};
t("kiwify sem valor inventado", kw.vendas === null || typeof kw.vendas === "number");

// Views: duas áreas, cards Ads só com valor real, sem autenticação falsa
const views = ler("assets/js/views.js");
t("view studios", views.includes('id="view-studios"'));
t("view digitall", views.includes('id="view-digitall"'));
// Render real: os 4 cards Ads sempre aparecem; sem leitura, valor "—" e
// nenhum R$ inventado. Com leitura real, os 4 valores aparecem.
const {renderViews} = await import(path.join(raiz, "assets/js/views.js"));
const semAds = renderViews(structuredClone(D), 30);
for (const rotulo of ["Google Ads — cliques","Google Ads — impressões","Google Ads — saldo investido","Google Ads — saldo gasto"])
  t("card Ads " + rotulo, semAds.includes(rotulo));
t("Ads sem leitura sem valor inventado", !semAds.includes("R$ 40,00") && semAds.includes("aguardando leitura do saldo investido"));
const DcomAds = structuredClone(D);
Object.assign(DcomAds.vendas.google_ads, {cliques: 7, impressoes: 123, investido: 40, saldo_gasto: 5, gasto: 5, saldo: 35, periodo: "últimos 30 dias", status: "oficial via Google Ads API"});
const comAds = renderViews(DcomAds, 30);
t("Ads cliques/impressões reais", comAds.includes('<div class="big">7</div>') && comAds.includes('<div class="big">123</div>'));
t("Ads saldo investido/gasto reais", comAds.includes("R$ 40,00") && comAds.includes("R$ 5,00"));
t("Ads saldo restante real", comAds.includes("saldo restante R$ 35,00"));
const DadsTexto = structuredClone(D);
Object.assign(DadsTexto.vendas.google_ads, {cliques: "7", impressoes: "123", investido: "40", saldo_gasto: "5", gasto: "5", saldo: "35"});
const adsTexto = renderViews(DadsTexto, 30);
t("Ads texto não vira valor", !adsTexto.includes("R$ 40,00") && !adsTexto.includes("R$ 5,00") && !adsTexto.includes("saldo restante"));
t("aguardando conexão presente", views.includes("aguardando"));
const tudo = ["index.html","assets/js/app.js","assets/js/views.js","assets/js/dados.js","assets/js/cronometro.js"].map(ler).join("\n");
t("sem tela de login falsa", !/type="password"|faça login/i.test(tudo));

// Datas no fuso de Brasília e histórico sem futuro/duplicado
const {formatarAtualizado, historicoValido, hojeBrasil} = await import(path.join(raiz, "assets/js/utils.js"));
t("UTC vira Brasília", formatarAtualizado("2027-01-02T02:32:04Z") === "01/01/2027 às 23:32");
t("sem fuso é Brasília", formatarAtualizado("2027-01-01T23:41:32") === "01/01/2027 às 23:41");
t("só data sem hora inventada", formatarAtualizado("2026-12-28") === "28/12/2026");
t("hoje Brasil perto da meia-noite UTC", hojeBrasil(new Date("2027-01-02T02:30:00Z")) === "2027-01-01");
const histLimpo = historicoValido([
  {data: "2027-01-02", instagram_seguidores: 1},
  {data: "2027-01-01", instagram_seguidores: 2},
  {data: "2027-01-01", instagram_seguidores: 3},
  {data: "2026-12-31", instagram_seguidores: 4},
], "2027-01-01");
t("histórico sem futuro e sem duplicar", histLimpo.length === 2 && histLimpo[0].data === "2026-12-31" && histLimpo[1].instagram_seguidores === 3);
const py = ler("scripts/atualizar.py");
t("robô remove histórico futuro", py.includes("d <= today") && py.includes("ZoneInfo"));

// Gráficos detalhados: séries reais, null sem virar zero, filtro de período
const graf = await import(path.join(raiz, "assets/js/grafico.js"));
const histTeste = [
  {data: "2026-12-20", instagram_seguidores: 100, tiktok_seguidores: 1, youtube_inscritos: 1, facebook_seguidores: null, instagram_views_30d: 500, youtube_visualizacoes: 10, facebook_visualizacoes: null},
  {data: "2026-12-27", instagram_seguidores: 150, tiktok_seguidores: 2, youtube_inscritos: 1, facebook_seguidores: 6, instagram_views_30d: 900, youtube_visualizacoes: 36, facebook_visualizacoes: null},
  {data: "2027-01-01", instagram_seguidores: 200, tiktok_seguidores: 2, youtube_inscritos: 51, facebook_seguidores: 6, instagram_views_30d: 19454, youtube_visualizacoes: 17204, facebook_visualizacoes: null},
];
const seriesSeg = graf.montarSeries(histTeste, graf.REDES);
t("gráfico seguidores 4 redes", seriesSeg.length === 4 && seriesSeg[0].nome === "Instagram" && seriesSeg[3].nome === "Facebook");
t("null vira buraco, não zero", seriesSeg[3].pontos[0].valor === null && seriesSeg[3].pontos[1].valor === 6);
const seriesViews = graf.montarSeries(histTeste, graf.VIEWS);
t("views sem leitura sai fora", seriesViews.length === 2 && !seriesViews.some(s => s.nome.includes("Facebook")));
const filtrado7 = graf.filtrarHistorico(histTeste, 7, new Date("2027-01-01T15:00:00-03:00").getTime());
t("filtro 7 dias", filtrado7.length === 2 && filtrado7[0].data === "2026-12-27");
t("filtro tudo", graf.filtrarHistorico(histTeste, 0).length === 3);
const eng = graf.engajamentoAtual(D);
t("engajamento barras reais", eng.length === 4 && eng[0].nome === "Curtidas" && eng[0].valor === D.instagram.ultimos_30_dias.curtidas);
t("engajamento sem dados vazio", graf.engajamentoAtual({}).length === 0);
const studiosHtml = renderViews(structuredClone(D), 30);
for (const id of ["grafico-seguidores","grafico-views","grafico-engajamento","legenda-seguidores","legenda-views"])
  t("canvas/legenda " + id, studiosHtml.includes('id="' + id + '"'));
for (const rotulo of ["Facebook — visualizações geral","Facebook — curtidas geral","Facebook — comentários geral"])
  t("card " + rotulo, studiosHtml.includes(rotulo));
t("filtro 90 dias presente", studiosHtml.includes('data-periodo="90"'));
const grafJs = ler("assets/js/grafico.js");
t("tooltip e legenda clicável", grafJs.includes("grafico-tooltip") && grafJs.includes("aria-pressed"));
t("robô grava histórico detalhado", py.includes("facebook_seguidores") && py.includes("instagram_views_30d") && py.includes("youtube_visualizacoes"));

// Cronômetro preservado
const cron = ler("assets/js/cronometro.js");
t("cronômetro 10 min", cron.includes("10 * 60 * 1000") && cron.includes("10 - a.getMinutes() % 10"));
t("clique reinicia contagem", cron.includes("localStorage.setItem"));

// Segurança: nenhum segredo no código
const segredo = /(sk-[A-Za-z0-9]{16,}|EAAB[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{20,}|-----BEGIN)/;
function varrer(dir) {
  for (const nome of readdirSync(dir)) {
    const p = path.join(dir, nome);
    if (statSync(p).isDirectory()) { if (nome !== "__pycache__") varrer(p); }
    else if (/\.(html|js|css|py|json|md|yml)$/.test(nome))
      t("sem segredo em " + path.relative(raiz, p), !segredo.test(readFileSync(p, "utf8")));
  }
}
varrer(raiz);

// Workflow: cron 10 min + segredos só via env
const wf = ler(".github/workflows/atualizar.yml");
t("workflow cron */10", wf.includes('cron: "*/10 * * * *"'));
t("workflow segredos via secrets", wf.includes("secrets.IG_ACCESS_TOKEN") && wf.includes("secrets.YT_API_KEY") && wf.includes("secrets.FB_ACCESS_TOKEN"));

// Responsivo
const css = ler("assets/css/painel.css");
t("css responsivo celular", css.includes("@media(max-width:820px)"));
t("css identidade dourado", css.includes("--gold:#c8a45d"));

console.log(`\n${ok} passaram, ${falhas.length} falharam`);
if (falhas.length) { console.log("FALHAS:\n- " + falhas.join("\n- ")); process.exit(1); }
