// Utilidades puras do Painel Ascensão (sem acesso a rede ou segredos).
export const $ = s => document.querySelector(s);
export const fmt = n => n == null ? "—" : Number(n).toLocaleString("pt-BR");
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export const moeda = n => n == null ? "—" : "R$ " + Number(n).toLocaleString("pt-BR", {minimumFractionDigits: 2});
export function formatarAtualizado(s) {
  if (!s) return "—";
  const d = new Date(s.length <= 10 ? s + "T12:00:00-03:00" : s);
  if (isNaN(d)) return s;
  return d.toLocaleString("pt-BR", {timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}).replace(",", " às");
}
