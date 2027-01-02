#!/usr/bin/env python3
"""Atualiza data.json: Ascensão Studios, só leitura e só números reais.

Roda todo dia no GitHub Actions. Se uma rede bloquear a leitura,
mantém o último número conhecido em vez de apagar.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

FUSO_BRASIL = ZoneInfo("America/Sao_Paulo")


def agora_brasil(instante=None):
    """Instante atual no fuso de São Paulo (o GitHub Actions roda em UTC)."""
    if instante is None:
        instante = datetime.now(timezone.utc)
    elif instante.tzinfo is None:
        instante = instante.replace(tzinfo=timezone.utc)
    return instante.astimezone(FUSO_BRASIL)


ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data.json"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "pt-BR,pt;q=0.9",
}


def fetch(url):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_count(text):
    """Converte '1,2 mil', '3.4K', '1.767' etc. para número aproximado."""
    if text is None:
        return None
    t = str(text).strip().lower().replace("\xa0", " ")
    mult = 1
    if "milh" in t or t.endswith("m"):
        mult = 1_000_000
    elif "mil" in t or t.endswith("k"):
        mult = 1_000
    t = re.sub(r"[^0-9.,]", "", t)
    if not t:
        return None
    if mult > 1:
        t = t.replace(".", "").replace(",", ".")
        try:
            return int(round(float(t) * mult))
        except ValueError:
            return None
    t = t.replace(".", "").replace(",", "")
    return int(t) if t.isdigit() else None


def update_youtube(data):
    html = fetch("https://www.youtube.com/@ascensao.studios")
    m = re.search(r'"subscriberCountText":\{"simpleText":"([^"]+)"', html)
    if m:
        n = parse_count(m.group(1))
        if n is not None:
            data["youtube"]["inscritos"] = n
    m = re.search(r'"videosCountText":\{"runs":\[\{"text":"([\d.,]+)"', html)
    if m:
        n = parse_count(m.group(1))
        if n is not None:
            data["youtube"]["videos"] = n


def update_tiktok(data):
    html = fetch("https://www.tiktok.com/@ascensao.studios")
    m = re.search(r'"followerCount":(\d+)', html)
    if m:
        data["tiktok"]["seguidores"] = int(m.group(1))
    m = re.search(r'"heartCount":(\d+)', html)
    if m:
        data["tiktok"]["curtidas"] = int(m.group(1))


def update_instagram(data):
    # Endpoint público do perfil; pode ser bloqueado sem login.
    url = "https://www.instagram.com/api/v1/users/web_profile_info/?username=ascensao.studios"
    req = urllib.request.Request(url, headers={**HEADERS, "x-ig-app-id": "936619743392459"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8", "ignore"))
    user = payload["data"]["user"]
    data["instagram"]["seguidores"] = user["edge_followed_by"]["count"]
    data["instagram"]["publicacoes"] = user["edge_owner_to_timeline_media"]["count"]


def update_instagram_oficial(data):
    """Insights oficiais via API da Meta, usando a chave guardada
    no cofre do GitHub (Secret IG_ACCESS_TOKEN). Sem a chave, não faz nada."""
    token = os.environ.get("IG_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("sem chave oficial configurada")
    base = "https://graph.instagram.com/v26.0"

    def api(path, params):
        qs = urllib.parse.urlencode({**params, "access_token": token})
        req = urllib.request.Request(f"{base}{path}?{qs}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8", "ignore"))

    me = api("/me", {"fields": "user_id,username,followers_count,media_count"})
    if me.get("followers_count") is not None:
        data["instagram"]["seguidores"] = me["followers_count"]
    if me.get("media_count") is not None:
        data["instagram"]["publicacoes"] = me["media_count"]

    ig_id = me.get("user_id") or "me"
    agora = int(time.time())
    metricas = "views,reach,accounts_engaged,total_interactions,likes,comments,shares,saves,profile_links_taps"
    resp = api(f"/{ig_id}/insights", {
        "metric": metricas, "period": "day", "metric_type": "total_value",
        "since": agora - 30 * 86400, "until": agora,
    })
    valores = {}
    for item in resp.get("data", []):
        total = (item.get("total_value") or {}).get("value")
        if total is not None:
            valores[item.get("name")] = total
    if valores:
        fim = agora_brasil().date()
        ini = fim - timedelta(days=30)
        antigo = data["instagram"].get("ultimos_30_dias", {})
        data["instagram"]["ultimos_30_dias"] = {
            "periodo": f"{ini.strftime('%d/%m')} a {fim.strftime('%d/%m/%Y')}",
            "views": valores.get("views", antigo.get("views")),
            "viewers": valores.get("reach", antigo.get("viewers")),
            "interacoes": valores.get("total_interactions", antigo.get("interacoes")),
            "curtidas": valores.get("likes", antigo.get("curtidas")),
            "comentarios": valores.get("comments", antigo.get("comentarios")),
            "compartilhamentos": valores.get("shares", antigo.get("compartilhamentos")),
            "salvos": valores.get("saves", antigo.get("salvos")),
            "novos_seguidores": antigo.get("novos_seguidores"),
            "visitas_perfil": valores.get("profile_links_taps", antigo.get("visitas_perfil")),
        }


def update_youtube_oficial(data):
    """Números oficiais do YouTube via API do Google, usando a chave
    guardada no cofre do GitHub (Secret YT_API_KEY)."""
    key = os.environ.get("YT_API_KEY", "").strip()
    if not key:
        raise RuntimeError("sem chave oficial configurada")

    def api(endpoint, params):
        qs = urllib.parse.urlencode({**params, "key": key})
        req = urllib.request.Request(
            f"https://www.googleapis.com/youtube/v3/{endpoint}?{qs}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8", "ignore"))

    payload = api("channels", {
        "part": "statistics,contentDetails", "forHandle": "@ascensao.studios",
    })
    items = payload.get("items") or []
    if not items:
        raise RuntimeError("canal não encontrado pela API")
    canal = items[0]
    stats = canal.get("statistics", {})
    if stats.get("subscriberCount") is not None:
        data["youtube"]["inscritos"] = int(stats["subscriberCount"])
    if stats.get("videoCount") is not None:
        data["youtube"]["videos"] = int(stats["videoCount"])
    if stats.get("viewCount") is not None:
        data["youtube"]["visualizacoes"] = int(stats["viewCount"])

    # Comentários: a API do canal não traz o total; somamos o
    # commentCount oficial de cada vídeo da playlist de envios.
    uploads = (((canal.get("contentDetails") or {}).get("relatedPlaylists") or {})
               .get("uploads"))
    if not uploads:
        raise RuntimeError("playlist de vídeos não encontrada pela API")
    video_ids, page_token = [], None
    while True:
        params = {"part": "contentDetails", "playlistId": uploads, "maxResults": 50}
        if page_token:
            params["pageToken"] = page_token
        pagina = api("playlistItems", params)
        for item in pagina.get("items") or []:
            vid = (item.get("contentDetails") or {}).get("videoId")
            if vid:
                video_ids.append(vid)
        page_token = pagina.get("nextPageToken")
        if not page_token:
            break

    total_comentarios, videos_lidos = 0, 0
    for i in range(0, len(video_ids), 50):
        lote = api("videos", {
            "part": "statistics", "id": ",".join(video_ids[i:i + 50]),
        })
        for video in lote.get("items") or []:
            contagem = (video.get("statistics") or {}).get("commentCount")
            if contagem is not None:  # ausente = comentários desativados
                total_comentarios += int(contagem)
                videos_lidos += 1
    if video_ids and not videos_lidos:
        raise RuntimeError("API não retornou comentários dos vídeos")
    data["youtube"]["comentarios"] = total_comentarios
    data["youtube"]["comentarios_status"] = "oficial via API do YouTube"


def _fb_valor_insight(payload, nomes):
    """Primeiro valor numérico, na ordem de preferência, sem somar
    métricas equivalentes (post_media_view x plays de reel, etc.)."""
    achados = {}
    for metrica in (payload or {}).get("data") or []:
        valores = metrica.get("values") or []
        if valores and isinstance(valores[-1].get("value"), (int, float)):
            achados[metrica.get("name")] = int(valores[-1]["value"])
    for nome in nomes:
        if nome in achados:
            return achados[nome]
    return None

def _facebook_views_publicacao(api, post, page_token):
    """Visualizações reais de uma publicação. Tenta em lote e, se a
    Meta recusar alguma métrica para o tipo do conteúdo, tenta uma a
    uma. Retorna None quando nada foi lido (nunca inventa zero)."""
    metricas = ["fb_reels_total_plays", "blue_reels_play_count",
                "post_media_view", "post_video_views"]
    alvos = [post.get("id")]
    # Vídeo/reel: o objeto do vídeo pode ter insights próprios.
    for anexo in ((post.get("attachments") or {}).get("data") or []):
        alvo = ((anexo.get("target") or {}).get("id"))
        if alvo and alvo not in alvos:
            alvos.append(alvo)
    if post.get("object_id") and post["object_id"] not in alvos:
        alvos.append(post["object_id"])
    for alvo in alvos:
        if not alvo:
            continue
        try:
            lote = api(f"/{alvo}/insights",
                       {"metric": ",".join(metricas), "period": "lifetime"},
                       tok=page_token)
            valor = _fb_valor_insight(lote, metricas + ["total_video_views"])
            if valor is not None:
                return valor
        except Exception:
            pass
        for metrica in metricas + ["total_video_views"]:
            try:
                um = api(f"/{alvo}/insights",
                         {"metric": metrica, "period": "lifetime"},
                         tok=page_token)
                valor = _fb_valor_insight(um, [metrica])
                if valor is not None:
                    return valor
            except Exception:
                continue
    return None

def _facebook_totais(api, page_id, page_token):
    total_reacoes = total_comentarios = total_views = 0
    posts_lidos = views_lidos = 0
    caminho = f"/{page_id}/published_posts"
    params = {
        "fields": ("id,object_id,attachments{target{id}},"
                   "reactions.limit(0).summary(true),"
                   "comments.limit(0).summary(true)"),
        "limit": 100,
    }
    while caminho:
        lote = api(caminho, params, tok=page_token)
        for post in lote.get("data") or []:
            posts_lidos += 1
            total_reacoes += int(((post.get("reactions") or {}).get("summary") or {}).get("total_count") or 0)
            total_comentarios += int(((post.get("comments") or {}).get("summary") or {}).get("total_count") or 0)
            views = _facebook_views_publicacao(api, post, page_token)
            if views is not None:
                total_views += views
                views_lidos += 1
        proxima = ((lote.get("paging") or {}).get("next") or "")
        if not proxima:
            break
        parsed = urllib.parse.urlparse(proxima)
        caminho = parsed.path.replace("/v26.0", "", 1)
        params = dict(urllib.parse.parse_qsl(parsed.query))
        params.pop("access_token", None)
    completo = posts_lidos and views_lidos == posts_lidos
    return {
        "publicacoes": posts_lidos,
        "reacoes": total_reacoes if posts_lidos else None,
        "comentarios": total_comentarios if posts_lidos else None,
        # Só exibe total geral se leu views de todas; parcial seria número errado.
        "visualizacoes": total_views if completo else None,
        "metricas_status": (
            "oficial via API da Meta (totais gerais)" if completo
            else "curtidas/comentários oficiais; visualizações aguardando leitura completa"),
    }

def update_facebook_oficial(data):
    """Seguidores da Página do Facebook via API da Meta, usando a chave
    guardada no cofre do GitHub (Secret FB_ACCESS_TOKEN)."""
    token = os.environ.get("FB_ACCESS_TOKEN", "").strip()
    if not token:
        raise RuntimeError("sem chave oficial configurada")

    def api(path, params, tok=token):
        qs = urllib.parse.urlencode({**params, "access_token": tok})
        req = urllib.request.Request(
            f"https://graph.facebook.com/v26.0{path}?{qs}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8", "ignore"))

    contas = api("/me/accounts", {"fields": "id,name,access_token,followers_count,fan_count"})
    paginas = contas.get("data") or []
    pagina = next((p for p in paginas if "ascens" in (p.get("name") or "").lower()),
                  paginas[0] if paginas else None)
    if not pagina:
        raise RuntimeError("nenhuma Página encontrada para esta chave")
    seguidores = pagina.get("followers_count", pagina.get("fan_count"))
    if seguidores is None and pagina.get("access_token"):
        detalhe = api(f"/{pagina['id']}", {"fields": "followers_count,fan_count"},
                      tok=pagina["access_token"])
        seguidores = detalhe.get("followers_count", detalhe.get("fan_count"))
    if seguidores is not None:
        data["facebook"]["seguidores"] = int(seguidores)
    if pagina.get("name"):
        data["facebook"]["usuario"] = pagina["name"]

    # Totais gerais da Página: soma de TODAS as publicações publicadas
    # (posts, fotos, vídeos e reels), paginando até acabar. Curtidas =
    # reações totais; comentários = summary oficial; visualizações =
    # insights por publicação, sem somar métricas equivalentes do mesmo
    # conteúdo (evita duplicar reel/vídeo).
    totais = _facebook_totais(api, pagina["id"], page_token)
    if totais["publicacoes"]:
        data["facebook"].update(totais)


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    data.pop("vendas", None)  # aba comercial removida em 02/01/2027
    for name, fn in [("youtube", update_youtube), ("tiktok", update_tiktok),
                     ("instagram", update_instagram), ("instagram oficial", update_instagram_oficial), ("youtube oficial", update_youtube_oficial), ("facebook oficial", update_facebook_oficial)]:
        try:
            fn(data)
            print(f"{name}: atualizado")
        except Exception as exc:  # mantém último número conhecido
            print(f"{name}: não foi possível ler agora ({exc}); mantendo número anterior")

    agora = agora_brasil()
    today = agora.date().isoformat()
    # Data e hora completas, com o fuso de São Paulo explícito (-03:00),
    # para o painel nunca mostrar o dia seguinte por causa do UTC.
    data["atualizado_em"] = agora.isoformat(timespec="seconds")
    # Histórico diário p/ gráficos detalhados: seguidores por rede,
    # visualizações e engajamento. Só o que foi lido de verdade (None =
    # sem leitura, vira buraco no gráfico; passado não é inventado).
    ig30 = data["instagram"].get("ultimos_30_dias") or {}
    entry = {
        "data": today,
        "instagram_seguidores": data["instagram"].get("seguidores"),
        "youtube_inscritos": data["youtube"].get("inscritos"),
        "tiktok_seguidores": data["tiktok"].get("seguidores"),
        "facebook_seguidores": data["facebook"].get("seguidores"),
        "instagram_views_30d": ig30.get("views"),
        "instagram_interacoes_30d": ig30.get("interacoes"),
        "youtube_visualizacoes": data["youtube"].get("visualizacoes"),
        "facebook_visualizacoes": data["facebook"].get("visualizacoes"),
        "facebook_reacoes": data["facebook"].get("reacoes"),
        "facebook_comentarios": data["facebook"].get("comentarios"),
        "youtube_comentarios": data["youtube"].get("comentarios"),
        "tiktok_curtidas": data["tiktok"].get("curtidas"),
    }
    # Limpa o histórico: remove datas futuras (erro antigo de UTC, quando o
    # robô gravava o dia seguinte), duplicadas do mesmo dia e ordena.
    por_data = {}
    for h in data.get("historico", []):
        d = h.get("data") or ""
        if d and d <= today:
            por_data[d] = h
    por_data[today] = entry
    data["historico"] = [por_data[d] for d in sorted(por_data)][-365:]
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("data.json salvo")


if __name__ == "__main__":
    main()
