// Cronômetro de 10 minutos + botão "Atualizar agora".
// O botão dispara o Worker público que agenda o workflow; nenhuma chave no navegador.
const CHAVE = "painel-proxima-atualizacao";
const WORKER = "https://painel-ascensao.mayconbari1.workers.dev/";
function proximoMarco() {
  const a = new Date(); a.setSeconds(0, 0);
  a.setMinutes(a.getMinutes() + (10 - a.getMinutes() % 10));
  return a.getTime();
}
export function iniciarCronometro(elContador, elBotao) {
  let alvo = 0;
  try { alvo = Number(localStorage.getItem(CHAVE)) || 0; } catch (e) {}
  if (!alvo || alvo < Date.now()) alvo = proximoMarco();
  function tique() {
    let falta = Math.max(0, Math.round((alvo - Date.now()) / 1000));
    if (falta === 0) {
      alvo = proximoMarco();
      try { localStorage.removeItem(CHAVE); } catch (e) {}
      falta = Math.round((alvo - Date.now()) / 1000);
    }
    elContador.textContent = String(Math.floor(falta / 60)).padStart(2, "0") + ":" + String(falta % 60).padStart(2, "0");
  }
  tique(); setInterval(tique, 1000);
  elBotao.onclick = function () {
    alvo = Date.now() + 10 * 60 * 1000; // clicar reinicia a contagem do início
    try { localStorage.setItem(CHAVE, String(alvo)); } catch (e) {}
    tique();
    const b = this; b.disabled = true; b.textContent = "⏳ Atualizando…";
    fetch(WORKER, {method: "POST", mode: "no-cors"})
      .catch(() => {})
      .finally(() => setTimeout(() => { b.disabled = false; b.textContent = "🔄 Atualizar agora"; }, 4000));
  };
}
