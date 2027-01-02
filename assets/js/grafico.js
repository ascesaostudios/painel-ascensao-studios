// Gráficos detalhados (canvas, sem biblioteca) a partir só de dados reais:
// 1) seguidores por rede no histórico; 2) visualizações no histórico;
// 3) engajamento do Instagram (30 dias) em barras.
// null = sem leitura: vira buraco na linha, nunca zero inventado.
import {fmt, historicoValido, formatarDataCurta} from "./utils.js";

export const REDES = [
  {chave: "instagram_seguidores", nome: "Instagram", cor: "#e6c98a"},
  {chave: "tiktok_seguidores", nome: "TikTok", cor: "#7dd3fc"},
  {chave: "youtube_inscritos", nome: "YouTube", cor: "#f87171"},
  {chave: "facebook_seguidores", nome: "Facebook", cor: "#93c5fd"},
];
export const VIEWS = [
  {chave: "instagram_views_30d", nome: "Instagram (30 dias)", cor: "#e6c98a"},
  {chave: "youtube_visualizacoes", nome: "YouTube (total)", cor: "#f87171"},
  {chave: "facebook_visualizacoes", nome: "Facebook (total)", cor: "#93c5fd"},
];
const num = v => (typeof v === "number" && Number.isFinite(v)) ? v : null;
const ocultasPorGrafico = {};

export function filtrarHistorico(hist, periodo, hojeMs = Date.now()) {
  const limpo = historicoValido(hist);
  if (!periodo) return limpo;
  const corte = hojeMs - periodo * 864e5;
  return limpo.filter(h => new Date(h.data + "T12:00:00-03:00").getTime() >= corte);
}
// Séries prontas p/ desenhar: [{nome, cor, pontos:[{data, valor|null}]}]
// Série sem nenhum valor real sai fora (não vira linha de zeros).
export function montarSeries(hist, defs) {
  return defs.map(d => ({
    nome: d.nome, cor: d.cor,
    pontos: hist.map(h => ({data: h.data, valor: num(h[d.chave])})),
  })).filter(s => s.pontos.some(p => p.valor != null));
}
export function engajamentoAtual(D) {
  const m = (D && D.instagram && D.instagram.ultimos_30_dias) || {};
  return [
    {nome: "Curtidas", valor: num(m.curtidas), cor: "#e6c98a"},
    {nome: "Comentários", valor: num(m.comentarios), cor: "#7dd3fc"},
    {nome: "Compartilhamentos", valor: num(m.compartilhamentos), cor: "#a7f3d0"},
    {nome: "Salvos", valor: num(m.salvos), cor: "#f0abfc"},
  ].filter(b => b.valor != null);
}

function prepararCanvas(c) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const largura = c.clientWidth || 900, altura = c.clientHeight || 280;
  c.width = largura * dpr; c.height = altura * dpr;
  const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {ctx, W: largura, H: altura};
}
function legenda(el, series, ocultas, aoAlternar) {
  if (!el) return;
  el.innerHTML = series.map((s, i) =>
    `<button type="button" class="legenda-item${ocultas.has(i) ? " oculta" : ""}" data-serie="${i}" aria-pressed="${!ocultas.has(i)}" title="Mostrar/ocultar ${s.nome}"><span class="legenda-cor" style="background:${s.cor}"></span>${s.nome}</button>`
  ).join("");
  el.querySelectorAll("[data-serie]").forEach(b => b.onclick = () => aoAlternar(Number(b.dataset.serie)));
}
function tooltipDe(c) {
  let tip = c.parentElement.querySelector(".grafico-tooltip");
  if (!tip) { tip = document.createElement("div"); tip.className = "grafico-tooltip"; tip.hidden = true; c.parentElement.appendChild(tip); }
  return tip;
}
const posX = (ev, c) => (ev.touches ? ev.touches[0].clientX : ev.clientX) - c.getBoundingClientRect().left;

// Gráfico de linhas multi-série com grade, eixos, tooltip e legenda clicável.
function linhas(idCanvas, idLegenda, idNota, series, notaBase) {
  const c = document.querySelector("#" + idCanvas);
  if (!c) return;
  const nota = document.querySelector("#" + idNota);
  const ocultas = ocultasPorGrafico[idCanvas] || (ocultasPorGrafico[idCanvas] = new Set());
  legenda(document.querySelector("#" + idLegenda), series, ocultas, i => {
    ocultas.has(i) ? ocultas.delete(i) : ocultas.add(i);
    linhas(idCanvas, idLegenda, idNota, series, notaBase);
  });
  const visiveis = series.filter((_, i) => !ocultas.has(i));
  const datas = [...new Set(series.flatMap(s => s.pontos.map(p => p.data)))].sort();
  const valores = visiveis.flatMap(s => s.pontos.map(p => p.valor)).filter(v => v != null);
  const {ctx, W, H} = prepararCanvas(c);
  ctx.clearRect(0, 0, W, H);
  if (!valores.length || !datas.length) {
    if (nota) nota.textContent = "Ainda sem leitura real para este gráfico — aparece conforme o robô acumula dias.";
    ctx.fillStyle = "#9db0cc"; ctx.font = "14px system-ui";
    ctx.fillText("⏳ Aguardando dados reais…", 16, H / 2);
    return;
  }
  let min = Math.min(...valores), max = Math.max(...valores);
  const folga = Math.max(1, (max - min) * 0.15); min = Math.max(0, min - folga); max += folga;
  const padL = 58, padR = 14, padT = 14, padB = 30;
  const X = i => datas.length === 1 ? (padL + W - padR) / 2 : padL + (W - padL - padR) * i / (datas.length - 1);
  const Y = v => H - padB - (H - padT - padB) * (v - min) / (max - min || 1);
  ctx.font = "11px system-ui";
  for (let i = 0; i <= 4; i++) {
    const v = min + (max - min) * i / 4, y = Y(v);
    ctx.strokeStyle = "#22365a"; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillStyle = "#9db0cc"; ctx.textAlign = "right"; ctx.fillText(fmt(Math.round(v)), padL - 6, y + 4);
  }
  ctx.textAlign = "center"; ctx.fillStyle = "#9db0cc";
  const passo = Math.max(1, Math.ceil(datas.length / 6));
  datas.forEach((d, i) => { if (i % passo === 0 || i === datas.length - 1) ctx.fillText(formatarDataCurta(d).slice(0, 5), X(i), H - 10); });
  for (const s of visiveis) {
    ctx.strokeStyle = s.cor; ctx.lineWidth = 2.5; ctx.lineJoin = "round";
    let aberto = false;
    ctx.beginPath();
    s.pontos.forEach(p => {
      if (p.valor == null) { aberto = false; return; }
      const x = X(datas.indexOf(p.data)), y = Y(p.valor);
      aberto ? ctx.lineTo(x, y) : ctx.moveTo(x, y); aberto = true;
    });
    ctx.stroke();
    for (const p of s.pontos) if (p.valor != null) {
      ctx.beginPath(); ctx.arc(X(datas.indexOf(p.data)), Y(p.valor), 3.5, 0, 7);
      ctx.fillStyle = s.cor; ctx.fill(); ctx.strokeStyle = "#0a1424"; ctx.lineWidth = 1; ctx.stroke();
    }
  }
  if (nota) nota.textContent = notaBase + (datas.length < 2
    ? ` Histórico com ${datas.length} dia real — a linha cresce conforme o robô acumula dias.`
    : ` ${datas.length} dias reais (${formatarDataCurta(datas[0])} a ${formatarDataCurta(datas[datas.length - 1])}). Passe o dedo/mouse para detalhes; toque na legenda para mostrar/ocultar.`);
  const tip = tooltipDe(c);
  const mostrarTip = ev => {
    const px = posX(ev, c);
    let idx = 0, melhor = 1e9;
    datas.forEach((_, i) => { const d = Math.abs(X(i) - px); if (d < melhor) { melhor = d; idx = i; } });
    const linhasTip = visiveis.map(s => {
      const p = s.pontos.find(p => p.data === datas[idx]);
      return p && p.valor != null ? `<div><span class="legenda-cor" style="background:${s.cor}"></span>${s.nome}: <b>${fmt(p.valor)}</b></div>` : "";
    }).join("");
    tip.innerHTML = `<b>${formatarDataCurta(datas[idx])}</b>${linhasTip}`;
    tip.hidden = false;
    tip.style.left = Math.min(c.clientWidth - 180, Math.max(0, X(idx) + 12)) + "px";
    tip.style.top = "8px";
  };
  c.onmousemove = mostrarTip; c.ontouchstart = mostrarTip; c.ontouchmove = mostrarTip;
  c.onmouseleave = () => { tip.hidden = true; };
}

// Barras do engajamento atual (Instagram 30 dias), com valor e % das interações.
function barras(idCanvas, idNota, dados, totalInteracoes, periodoTxt) {
  const c = document.querySelector("#" + idCanvas);
  if (!c) return;
  const nota = document.querySelector("#" + idNota);
  const {ctx, W, H} = prepararCanvas(c);
  ctx.clearRect(0, 0, W, H);
  if (!dados.length) {
    if (nota) nota.textContent = "Engajamento aguardando leitura oficial do Instagram.";
    ctx.fillStyle = "#9db0cc"; ctx.font = "14px system-ui"; ctx.fillText("⏳ Aguardando dados reais…", 16, H / 2);
    return;
  }
  const max = Math.max(...dados.map(b => b.valor)) * 1.18 || 1;
  const padL = 58, padR = 14, padT = 22, padB = 34;
  ctx.font = "11px system-ui";
  for (let i = 0; i <= 4; i++) {
    const v = max * i / 4, y = H - padB - (H - padT - padB) * i / 4;
    ctx.strokeStyle = "#22365a"; ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillStyle = "#9db0cc"; ctx.textAlign = "right"; ctx.fillText(fmt(Math.round(v)), padL - 6, y + 4);
  }
  const slot = (W - padL - padR) / dados.length, larg = Math.min(90, slot * 0.55);
  const areas = [];
  dados.forEach((b, i) => {
    const x = padL + slot * i + (slot - larg) / 2;
    const h = (H - padT - padB) * b.valor / max, y = H - padB - h;
    const grad = ctx.createLinearGradient(0, y, 0, H - padB);
    grad.addColorStop(0, b.cor); grad.addColorStop(1, b.cor + "55");
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, larg, h, [8, 8, 0, 0]); else ctx.rect(x, y, larg, h);
    ctx.fill();
    ctx.fillStyle = "#eef2f8"; ctx.textAlign = "center"; ctx.font = "bold 13px system-ui";
    ctx.fillText(fmt(b.valor), x + larg / 2, y - 7);
    ctx.fillStyle = "#9db0cc"; ctx.font = "11px system-ui";
    ctx.fillText(b.nome, x + larg / 2, H - 12);
    areas.push({x, larg, b});
  });
  if (nota) nota.textContent = `Instagram, últimos 30 dias${periodoTxt ? " (" + periodoTxt + ")" : ""}` +
    (totalInteracoes ? ` · ${fmt(totalInteracoes)} interações no total. Passe o dedo/mouse numa barra para a porcentagem.` : ".");
  const tip = tooltipDe(c);
  const mostrarTip = ev => {
    const px = posX(ev, c);
    const a = areas.find(a => px >= a.x - 6 && px <= a.x + a.larg + 6);
    if (!a) { tip.hidden = true; return; }
    const pct = totalInteracoes ? ` (${(100 * a.b.valor / totalInteracoes).toFixed(1).replace(".", ",")}% das interações)` : "";
    tip.innerHTML = `<b>${a.b.nome}</b><div>${fmt(a.b.valor)}${pct}</div>`;
    tip.hidden = false;
    tip.style.left = Math.min(c.clientWidth - 200, Math.max(0, a.x + a.larg + 8)) + "px"; tip.style.top = "8px";
  };
  c.onmousemove = mostrarTip; c.ontouchstart = mostrarTip; c.ontouchmove = mostrarTip;
  c.onmouseleave = () => { tip.hidden = true; };
}

export function desenharGraficos(D, periodo) {
  if (!D) return;
  const hist = filtrarHistorico(D.historico, periodo);
  linhas("grafico-seguidores", "legenda-seguidores", "nota-seguidores",
    montarSeries(hist, REDES), "Seguidores por rede.");
  linhas("grafico-views", "legenda-views", "nota-views",
    montarSeries(hist, VIEWS), "Visualizações — Instagram é janela de 30 dias; YouTube/Facebook são totais acumulados (não somar).");
  const m = (D.instagram || {}).ultimos_30_dias || {};
  barras("grafico-engajamento", "nota-engajamento", engajamentoAtual(D), num(m.interacoes), m.periodo || "");
}
// Compatibilidade com o nome antigo.
export const desenharGrafico = desenharGraficos;
