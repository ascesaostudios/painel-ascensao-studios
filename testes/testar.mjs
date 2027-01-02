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

// Views: duas áreas, saldo Ads só com leitura real, sem autenticação falsa
const views = ler("assets/js/views.js");
t("view studios", views.includes('id="view-studios"'));
t("view digitall", views.includes('id="view-digitall"'));
// Render real: sem leitura (saldo null) o saldo fica oculto; com valor lido, aparece
const {renderViews} = await import(path.join(raiz, "assets/js/views.js"));
const semSaldo = renderViews(structuredClone(D), 30);
t("saldo Ads oculto sem leitura", !/saldo/i.test(semSaldo));
const DcomSaldo = structuredClone(D);
DcomSaldo.vendas.google_ads.saldo = 40;
const comSaldo = renderViews(DcomSaldo, 30);
t("saldo Ads exibido com leitura real", comSaldo.includes("Google Ads — saldo") && comSaldo.includes("R$ 40,00"));
const DsaldoTexto = structuredClone(D);
DsaldoTexto.vendas.google_ads.saldo = "40";
t("saldo Ads oculto se não for número", !/saldo/i.test(renderViews(DsaldoTexto, 30)));
t("aguardando conexão presente", views.includes("aguardando"));
const tudo = ["index.html","assets/js/app.js","assets/js/views.js","assets/js/dados.js","assets/js/cronometro.js"].map(ler).join("\n");
t("sem tela de login falsa", !/type="password"|faça login/i.test(tudo));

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
