// Camada de dados: lê somente o data.json gerado pelo robô (scripts/atualizar.py).
// Nenhum token ou chave fica no frontend.
export async function carregarDados() {
  const r = await fetch("data.json?v=" + Date.now());
  if (!r.ok) throw new Error("data.json HTTP " + r.status);
  const d = await r.json();
  if (!d || typeof d !== "object") throw new Error("data.json inválido");
  return d;
}
