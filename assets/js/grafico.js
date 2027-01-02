// Gráfico de crescimento (canvas) a partir do histórico real do data.json.
import {fmt} from "./utils.js";
export function desenharGrafico(D, periodo) {
  const c = document.querySelector("#grafico");
  if (!c || !D) return;
  const hist = (D.historico || []).filter(h => h && h.data);
  const corte = periodo ? Date.now() - periodo * 864e5 : 0;
  const pts = hist.filter(h => new Date(h.data + "T12:00:00-03:00").getTime() >= corte)
    .map(h => ({data: h.data, total: (h.instagram_seguidores || 0) + (h.tiktok_seguidores || 0) + (h.youtube_inscritos || 0)}));
  const nota = document.querySelector("#grafico-nota");
  const ctx = c.getContext("2d"), W = c.width, H = c.height, pad = 44;
  ctx.clearRect(0, 0, W, H);
  if (pts.length < 2) {
    nota.textContent = "Histórico ainda curto (" + pts.length + " registro) — o gráfico aparece conforme o robô acumula dias reais.";
    if (pts.length === 1) { ctx.fillStyle = "#e6c98a"; ctx.font = "16px system-ui"; ctx.fillText(fmt(pts[0].total) + " seguidores em " + pts[0].data, pad, H / 2); }
    return;
  }
  nota.textContent = pts.length + " dias reais de histórico · Instagram + TikTok + YouTube.";
  const max = Math.max(...pts.map(p => p.total)) * 1.15 || 1;
  ctx.strokeStyle = "#22365a"; ctx.fillStyle = "#9db0cc"; ctx.font = "12px system-ui";
  for (let i = 0; i <= 4; i++) {
    const y = pad + (H - 2 * pad) * i / 4;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(W - pad, y); ctx.stroke();
    ctx.fillText(fmt(Math.round(max * (1 - i / 4))), 6, y + 4);
  }
  const X = i => pad + (W - 2 * pad) * i / (pts.length - 1), Y = v => H - pad - (H - 2 * pad) * v / max;
  const grad = ctx.createLinearGradient(0, pad, 0, H - pad);
  grad.addColorStop(0, "rgba(200,164,93,.45)"); grad.addColorStop(1, "rgba(200,164,93,0)");
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p.total)) : ctx.moveTo(X(i), Y(p.total)));
  ctx.lineTo(X(pts.length - 1), H - pad); ctx.lineTo(X(0), H - pad); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(X(i), Y(p.total)) : ctx.moveTo(X(i), Y(p.total)));
  ctx.strokeStyle = "#e6c98a"; ctx.lineWidth = 3; ctx.stroke();
  pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(X(i), Y(p.total), 4, 0, 7); ctx.fillStyle = "#c8a45d"; ctx.fill(); });
  ctx.fillStyle = "#9db0cc"; ctx.fillText(pts[0].data, pad, H - 14);
  const ult = pts[pts.length - 1].data;
  ctx.fillText(ult, W - pad - ctx.measureText(ult).width, H - 14);
}
