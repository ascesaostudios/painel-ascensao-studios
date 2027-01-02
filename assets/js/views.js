// Views da Ascensão Studios. Só dados reais; null vira "aguardando conexão".
import {fmt, esc} from "./utils.js";
function card(titulo,valor,unidade,sub,extra=""){
  return `<div class="card"><h3>${titulo}</h3><div class="big">${valor}${unidade?` <small>${unidade}</small>`:""}</div>${sub?`<div class="sub">${sub}</div>`:""}${extra}</div>`;
}
function aguardando(status){return `<div class="aguardando">⏳ ${esc(status||"aguardando conexão")}</div>`;}
export function renderViews(D, periodo){
  const ig=D.instagram||{},tt=D.tiktok||{},yt=D.youtube||{},fb=D.facebook||{},m=ig.ultimos_30_dias||{};
  const totalSeg=[ig.seguidores,tt.seguidores,yt.inscritos,fb.seguidores].filter(x=>x!=null).reduce((a,b)=>a+b,0);
  const conv=(m.views&&m.novos_seguidores)?(100*m.novos_seguidores/m.views):null;
  const eng=(m.views&&m.interacoes)?(100*m.interacoes/m.views):null;
  const home=`
  <div class="grid">
    <div class="card entrada" data-ir="studios" role="button" tabindex="0"><h3>🎬 ASCENSÃO STUDIOS</h3><div class="big">${fmt(totalSeg)} <small>seguidores somados</small></div><div class="sub">Instagram ${fmt(ig.seguidores)} · TikTok ${fmt(tt.seguidores)} · YouTube ${fmt(yt.inscritos)} · Facebook ${fmt(fb.seguidores)}</div><div class="sub" style="color:var(--gold2)">Entrar →</div></div>
  </div>
  <div class="grid">
    ${card("👀 Visualizações Instagram (30 dias)",fmt(m.views),"",esc(m.periodo||""))}
    ${card("❤️ Interações Instagram (30 dias)",fmt(m.interacoes),"",eng!=null?eng.toFixed(1).replace(".",",")+"% das visualizações":"")}
  </div>`;
  const linhasRedes=[
    ["Instagram",ig.usuario,ig.seguidores,m.views,m.curtidas,m.comentarios,ig.url],
    ["TikTok",tt.usuario,tt.seguidores,null,tt.curtidas,null,tt.url],
    ["YouTube",yt.usuario,yt.inscritos,yt.visualizacoes,null,yt.comentarios,yt.url],
    ["Facebook",fb.usuario,fb.seguidores,fb.visualizacoes,fb.reacoes,fb.comentarios,fb.url]
  ].map(r=>`<tr><td>${r[6]?`<a href="${esc(r[6])}" target="_blank" rel="noopener">${r[0]}</a>`:r[0]}</td><td>${esc(r[1]||"")}</td><td class="num">${fmt(r[2])}</td><td class="num">${fmt(r[3])}</td><td class="num">${fmt(r[4])}</td><td class="num">${fmt(r[5])}</td></tr>`).join("");
  const insightsStudios=[];
  if(m.views)insightsStudios.push(`Nos últimos 30 dias (${esc(m.periodo||"")}), o Instagram teve <b>${fmt(m.views)} visualizações</b> e <b>${fmt(m.novos_seguidores)} novos seguidores</b>${conv!=null?` — conversão de <b>${conv.toFixed(1).replace(".",",")}%</b> de visualização para seguidor`:""}.`);
  if(eng!=null)insightsStudios.push(`Engajamento de <b>${eng.toFixed(1).replace(".",",")}%</b> sobre as visualizações (${fmt(m.curtidas)} curtidas, ${fmt(m.comentarios)} comentários, ${fmt(m.compartilhamentos)} compartilhamentos, ${fmt(m.salvos)} salvos).`);
  if(ig.seguidores&&totalSeg)insightsStudios.push(`O Instagram concentra <b>${(100*ig.seguidores/totalSeg).toFixed(0)}%</b> dos seguidores somados — é a rede principal hoje; TikTok, YouTube e Facebook ainda estão no começo.`);
  if(!insightsStudios.length)insightsStudios.push("Sem dados suficientes ainda para análise.");
  const studios=`
  <div class="grid">
    ${card("📸 Instagram — seguidores",fmt(ig.seguidores),"",esc(ig.usuario||"")+" · "+fmt(ig.publicacoes)+" publicações")}
    ${card("🎵 TikTok — seguidores",fmt(tt.seguidores),"",esc(tt.usuario||"")+" · "+fmt(tt.curtidas)+" curtidas")}
    ${card("▶️ YouTube — inscritos",fmt(yt.inscritos),"",fmt(yt.videos)+" vídeos · "+fmt(yt.visualizacoes)+" visualizações · "+fmt(yt.comentarios)+" comentários",yt.comentarios==null?aguardando(yt.comentarios_status):"")}
    ${card("👍 Facebook — seguidores",fmt(fb.seguidores),"",esc(fb.usuario||""),fb.seguidores==null?aguardando(fb.metricas_status):"")}
  </div>
  <h2 class="sec">👍 Facebook — geral (todas as publicações)</h2>
  <div class="grid">
    ${card("👀 Facebook — visualizações geral",fmt(fb.visualizacoes),"",fb.publicacoes?fmt(fb.publicacoes)+" publicações somadas":"",fb.visualizacoes==null?aguardando(fb.metricas_status):"")}
    ${card("❤️ Facebook — curtidas geral",fmt(fb.reacoes),"","reações de todas as publicações",fb.reacoes==null?aguardando(fb.metricas_status):"")}
    ${card("💬 Facebook — comentários geral",fmt(fb.comentarios),"","comentários de todas as publicações",fb.comentarios==null?aguardando(fb.metricas_status):"")}
  </div>
  <h2 class="sec">📈 Gráficos detalhados</h2>
  <div class="filtros" role="group" aria-label="Período do histórico">
    ${[7,30,90,0].map(p=>`<button data-periodo="${p}" class="${periodo===p?"ativo":""}">${p===0?"Tudo":p+" dias"}</button>`).join("")}
  </div>
  <div class="card grafico-card">
    <h3>👥 Seguidores por rede (histórico)</h3>
    <div class="legenda" id="legenda-seguidores"></div>
    <div class="grafico-wrap"><canvas id="grafico-seguidores" aria-label="Gráfico de seguidores por rede no histórico"></canvas></div>
    <div class="sub" id="nota-seguidores"></div>
  </div>
  <div class="grid-graficos">
    <div class="card grafico-card">
      <h3>👀 Visualizações (histórico)</h3>
      <div class="legenda" id="legenda-views"></div>
      <div class="grafico-wrap"><canvas id="grafico-views" aria-label="Gráfico de visualizações no histórico"></canvas></div>
      <div class="sub" id="nota-views"></div>
    </div>
    <div class="card grafico-card">
      <h3>❤️ Engajamento Instagram (30 dias)</h3>
      <div class="grafico-wrap"><canvas id="grafico-engajamento" aria-label="Gráfico de engajamento do Instagram nos últimos 30 dias"></canvas></div>
      <div class="sub" id="nota-engajamento"></div>
    </div>
  </div>
  <h2 class="sec">📊 Redes sociais</h2>
  <div class="card" style="overflow-x:auto"><table><thead><tr><th>Rede</th><th>Perfil</th><th class="num">Seguidores</th><th class="num">Visualizações</th><th class="num">Curtidas</th><th class="num">Comentários</th></tr></thead><tbody>${linhasRedes}</tbody></table>
  <div class="sub">Instagram: visualizações/curtidas/comentários dos últimos 30 dias. Demais redes: totais lidos. “—” = ainda sem leitura oficial.</div></div>
  <h2 class="sec">🤖 Análise automática (local, só com os dados acima)</h2>
  ${insightsStudios.map(i=>`<div class="insight">${i}</div>`).join("")}
  <div class="sub">👀 Visitas ao site Studios: <img src="https://hits.sh/ascesaostudios.github.io/visitas-v2.svg?style=flat-square&label=total&color=c8a45d&labelColor=12233d" alt="contador de visitas" style="vertical-align:-4px;height:20px"></div>`;
  return `<section class="view" id="view-home">${home}</section>`+
    `<section class="view" id="view-studios">${studios}</section>`;
}
