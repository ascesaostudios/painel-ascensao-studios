// Views das duas operações independentes. Só dados reais; null vira "aguardando conexão".
import {fmt, esc, moeda} from "./utils.js";
function card(titulo,valor,unidade,sub,extra=""){
  return `<div class="card"><h3>${titulo}</h3><div class="big">${valor}${unidade?` <small>${unidade}</small>`:""}</div>${sub?`<div class="sub">${sub}</div>`:""}${extra}</div>`;
}
function aguardando(status){return `<div class="aguardando">⏳ ${esc(status||"aguardando conexão")}</div>`;}
export function renderViews(D, periodo){
  const ig=D.instagram||{},tt=D.tiktok||{},yt=D.youtube||{},fb=D.facebook||{},m=ig.ultimos_30_dias||{};
  const v=D.vendas||{},ads=v.google_ads||{},kw=v.kiwify||{},site=v.site||{},igd=v.instagram_digitall||{};
  // Cards Ads (cliques, impressões, saldo investido, saldo gasto): o card
  // sempre aparece, mas o VALOR só se o robô leu número real; sem leitura,
  // "—" + aguardando. Nunca estimar pelo Pix nem aceitar texto como valor.
  const numReal=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
  const adsCliques=numReal(ads.cliques),adsImpressoes=numReal(ads.impressoes);
  const adsInvestido=numReal(ads.investido);
  const adsSaldoGasto=numReal(ads.saldo_gasto)??numReal(ads.gasto);
  const adsSaldoRestante=numReal(ads.saldo);
  const temSaldoAds=adsSaldoRestante!=null;
  const adsPeriodo=esc(ads.periodo||"últimos 30 dias");
  const totalSeg=[ig.seguidores,tt.seguidores,yt.inscritos,fb.seguidores].filter(x=>x!=null).reduce((a,b)=>a+b,0);
  const conv=(m.views&&m.novos_seguidores)?(100*m.novos_seguidores/m.views):null;
  const eng=(m.views&&m.interacoes)?(100*m.interacoes/m.views):null;
  const home=`
  <div class="grid">
    <div class="card entrada" data-ir="studios" role="button" tabindex="0"><h3>🎬 ASCENSÃO STUDIOS</h3><div class="big">${fmt(totalSeg)} <small>seguidores somados</small></div><div class="sub">Instagram ${fmt(ig.seguidores)} · TikTok ${fmt(tt.seguidores)} · YouTube ${fmt(yt.inscritos)} · Facebook ${fmt(fb.seguidores)}</div><div class="sub" style="color:var(--gold2)">Entrar →</div></div>
    <div class="card entrada" data-ir="digitall" role="button" tabindex="0"><h3>🛒 ASCENSÃO DIGITALL</h3><div class="big">${kw.vendas==null?"—":fmt(kw.vendas)} <small>ebooks vendidos</small></div>${kw.vendas==null?aguardando(kw.status):""}<div class="sub" style="color:var(--gold2)">Entrar →</div></div>
  </div>
  <div class="grid">
    ${card("👀 Visualizações Instagram (30 dias)",fmt(m.views),"",esc(m.periodo||""))}
    ${card("❤️ Interações Instagram (30 dias)",fmt(m.interacoes),"",eng!=null?eng.toFixed(1).replace(".",",")+"% das visualizações":"")}
    ${card("👆 Google Ads — cliques",fmt(adsCliques),"",adsCliques==null?"":adsPeriodo,adsCliques==null?aguardando(ads.status):"")}
    ${card("🌐 Site Digitall — visitas",fmt(site.visitas),"","",site.visitas==null?aguardando(site.status):"")}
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
  const insightsDigitall=[];
  if(kw.vendas==null)insightsDigitall.push("Kiwify ainda sem conexão de leitura: não dá para afirmar vendas, faturamento ou lucro. Assim que conectar, a análise usa só os números reais.");
  if(adsCliques==null)insightsDigitall.push("Google Ads ainda sem leitura automática no painel: cliques, impressões, saldo investido e saldo gasto ficam aguardando para não inventar número.");
  if(site.visitas==null)insightsDigitall.push("Site de vendas sem Analytics conectado: visitas e produtos clicados aguardando conexão.");
  if(!insightsDigitall.length)insightsDigitall.push("Dados comerciais conectados — análise detalhada na próxima atualização.");
  const digitall=`
  <div class="grid">
    ${card("🧾 Kiwify — ebooks vendidos",fmt(kw.vendas),"","",kw.vendas==null?aguardando(kw.status):"")}
    ${card("🌐 Site — visitas",fmt(site.visitas),"",site.produtos_clicados==null?"":fmt(site.produtos_clicados)+" produtos clicados",site.visitas==null?aguardando(site.status):"")}
    ${card("📸 Instagram Digitall — seguidores",fmt(igd.seguidores),"",esc(igd.usuario||"")+(igd.publicacoes!=null?" · "+fmt(igd.publicacoes)+" publicações":""),igd.seguidores==null?aguardando(igd.status):"")}
  </div>
  <h2 class="sec">📢 Google Ads</h2>
  <div class="grid">
    ${card("👆 Google Ads — cliques",fmt(adsCliques),"",adsCliques==null?"":adsPeriodo,adsCliques==null?aguardando(ads.status):"")}
    ${card("👀 Google Ads — impressões",fmt(adsImpressoes),"",adsImpressoes==null?"":adsPeriodo,adsImpressoes==null?aguardando(ads.status):"")}
    ${card("💰 Google Ads — saldo investido",moeda(adsInvestido),"",adsInvestido==null?"":(temSaldoAds?"saldo restante "+moeda(adsSaldoRestante)+" · lido pelo robô":"limite aprovado lido pelo robô"),adsInvestido==null?aguardando("aguardando leitura do saldo investido"):"")}
    ${card("💸 Google Ads — saldo gasto",moeda(adsSaldoGasto),"",adsSaldoGasto==null?"":adsPeriodo,adsSaldoGasto==null?aguardando(ads.status):"")}
  </div>
  <h2 class="sec">📦 Operação comercial</h2>
  <div class="card" style="overflow-x:auto"><table><thead><tr><th>Frente</th><th>Estado</th><th class="num">Número real</th></tr></thead><tbody>
    <tr><td>Kiwify (vendas)</td><td>${esc(kw.status||"conectado")}</td><td class="num">${fmt(kw.vendas)}</td></tr>
    <tr><td>Google Ads (cliques)</td><td>${esc(ads.status||"conectado")}</td><td class="num">${fmt(adsCliques)}</td></tr>
    <tr><td>Google Ads (impressões)</td><td>${esc(ads.status||"conectado")}</td><td class="num">${fmt(adsImpressoes)}</td></tr>
    <tr><td>Google Ads (saldo investido)</td><td>${adsInvestido==null?"aguardando leitura do saldo investido":esc(ads.status||"conectado")}</td><td class="num">${moeda(adsInvestido)}</td></tr>
    <tr><td>Google Ads (saldo gasto)</td><td>${esc(ads.status||"conectado")}</td><td class="num">${moeda(adsSaldoGasto)}</td></tr>
    ${temSaldoAds?`<tr><td>Google Ads (saldo restante)</td><td>${esc(ads.status||"conectado")}</td><td class="num">${moeda(adsSaldoRestante)}</td></tr>`:""}
    <tr><td>Site (visitas)</td><td>${esc(site.status||"conectado")}</td><td class="num">${fmt(site.visitas)}</td></tr>
    <tr><td>Instagram Digitall (seguidores)</td><td>${esc(igd.status||"conectado")}</td><td class="num">${fmt(igd.seguidores)}</td></tr>
  </tbody></table>
  <div class="sub">Faturamento, lucro, reembolsos, ticket médio e ROAS só aparecem quando houver conexão real — nada simulado.</div></div>
  <h2 class="sec">🤖 Análise automática (local, só com os dados acima)</h2>
  ${insightsDigitall.map(i=>`<div class="insight">${i}</div>`).join("")}`;
  return `<section class="view" id="view-home">${home}</section>`+
    `<section class="view" id="view-studios">${studios}</section>`+
    `<section class="view" id="view-digitall">${digitall}</section>`;
}
