// Ponto de entrada: navegação entre as duas operações + carregamento dos dados.
import {$, formatarAtualizado} from "./utils.js";
import {carregarDados} from "./dados.js";
import {renderViews} from "./views.js";
import {desenharGraficos} from "./grafico.js";
import {iniciarCronometro} from "./cronometro.js";

let D = null, periodo = 30;
const titulos = {
  home: ["Visão geral", "As duas operações, separadas."],
  studios: ["🎬 Ascensão Studios", "Conteúdo, redes sociais e desempenho."],
  digitall: ["🛒 Ascensão Digitall", "Vendas, anúncios e produtos digitais."]
};
function mostrar(v) {
  document.querySelectorAll(".view").forEach(e => e.classList.toggle("ativa", e.id === "view-" + v));
  document.querySelectorAll(".nav button").forEach(b => {
    b.classList.toggle("ativo", b.dataset.view === v);
    b.setAttribute("aria-current", b.dataset.view === v ? "page" : "false");
  });
  $("#titulo").textContent = titulos[v][0];
  $("#subtitulo").textContent = titulos[v][1];
  if (location.hash !== "#" + v) history.replaceState(null, "", "#" + v);
  if (v === "studios") requestAnimationFrame(() => desenharGraficos(D, periodo));
}
function render() {
  $("#conteudo").innerHTML = renderViews(D, periodo);
  document.querySelectorAll("[data-periodo]").forEach(b => b.onclick = () => { periodo = Number(b.dataset.periodo); render(); mostrar("studios"); });
  document.querySelectorAll("[data-ir]").forEach(el => {
    el.onclick = () => mostrar(el.dataset.ir);
    el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); mostrar(el.dataset.ir); } };
  });
  const ini = (location.hash || "#home").slice(1);
  mostrar(titulos[ini] ? ini : "home");
}
document.querySelectorAll(".nav button").forEach(b => b.onclick = () => mostrar(b.dataset.view));
let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (document.querySelector("#view-studios.ativa")) desenharGraficos(D, periodo);
  }, 180);
});
iniciarCronometro($("#contador"), $("#atualizar-agora"));
carregarDados()
  .then(d => { D = d; $("#atualizado").textContent = formatarAtualizado(d.atualizado_em); render(); })
  .catch(() => { $("#conteudo").innerHTML = '<div class="erro">Não consegui carregar os dados agora. Recarregue a página em alguns minutos.</div>'; });
