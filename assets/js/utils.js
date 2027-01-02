// Utilidades puras do Painel Ascensão (sem acesso a rede ou segredos).
export const $ = s => document.querySelector(s);
export const fmt = n => n == null ? "—" : Number(n).toLocaleString("pt-BR");
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export const moeda = n => n == null ? "—" : "R$ " + Number(n).toLocaleString("pt-BR", {minimumFractionDigits: 2});
export const FUSO = "America/Sao_Paulo";
// Data de hoje (AAAA-MM-DD) no fuso de Brasília, nunca no UTC do servidor/navegador.
export function hojeBrasil(agora = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit"}).format(agora);
}
export function formatarAtualizado(s) {
  if (!s) return "—";
  const texto = String(s).trim();
  // Só data (sem hora): mostra só a data, sem inventar meio-dia.
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    const [a, m, d] = texto.split("-");
    return `${d}/${m}/${a}`;
  }
  // Sem fuso no texto = horário de Brasília gravado pelo robô; anexa -03:00
  // para não depender do fuso do aparelho de quem abre o painel.
  const comFuso = /(Z|[+-]\d{2}:?\d{2})$/.test(texto) ? texto : texto.replace(" ", "T") + "-03:00";
  const d = new Date(comFuso);
  if (isNaN(d)) return s;
  return d.toLocaleString("pt-BR", {timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"}).replace(",", " às");
}
// Histórico limpo: sem datas futuras (erro antigo do UTC), sem duplicar o dia,
// ordenado do mais antigo ao mais novo.
export function historicoValido(hist, hoje = hojeBrasil()) {
  const porData = new Map();
  for (const h of hist || []) {
    if (!h || !/^\d{4}-\d{2}-\d{2}$/.test(h.data || "")) continue;
    if (h.data > hoje) continue;
    porData.set(h.data, h);
  }
  return [...porData.values()].sort((a, b) => a.data.localeCompare(b.data));
}
export function formatarDataCurta(iso) {
  const [a, m, d] = String(iso).split("-");
  return d && m && a ? `${d}/${m}/${a}` : iso;
}
