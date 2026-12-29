#!/usr/bin/env python3
"""Atualiza data.json com números públicos das redes da Ascensão Studios.

Roda todo dia no GitHub Actions. Se uma rede bloquear a leitura,
mantém o último número conhecido em vez de apagar.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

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
    m = re.search(r'"videoCount":(\d+)', html)
    if m:
        data["tiktok"]["videos"] = int(m.group(1))
    # Totais por vídeo: soma playCount, comentários e compartilhamentos
    # de cada vídeo do perfil, lidos do JSON embutido na página
    # (sem repetir o mesmo vídeo).
    vistos = {}

    def walk(node):
        if isinstance(node, dict):
            stats = node.get("stats")
            vid = node.get("id")
            if isinstance(stats, dict) and stats.get("playCount") is not None and vid:
                try:
                    vistos[str(vid)] = {
                        "play": int(stats["playCount"]),
                        "comentarios": int(stats.get("commentCount") or 0),
                        "compartilhamentos": int(stats.get("shareCount") or 0),
                        "curtidas": int(stats.get("diggCount") or 0),
                    }
                except (TypeError, ValueError):
                    pass
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    m = re.search(
        r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">(.*?)</script>',
        html, re.S)
    if m:
        try:
            walk(json.loads(m.group(1)))
        except Exception:
            pass
    if vistos:
        data["tiktok"]["visualizacoes"] = sum(v["play"] for v in vistos.values())
        data["tiktok"]["comentarios"] = sum(v["comentarios"] for v in vistos.values())
        data["tiktok"]["compartilhamentos"] = sum(
            v["compartilhamentos"] for v in vistos.values())
        if data["tiktok"].get("curtidas") is None:
            data["tiktok"]["curtidas"] = sum(v["curtidas"] for v in vistos.values())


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
    base = "https://graph.facebook.com/v26.0"

    def api(path, params):
        qs = urllib.parse.urlencode({**params, "access_token": token})
        req = urllib.request.Request(f"{base}{path}?{qs}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8", "ignore"))

    me = api("/17841447903943664", {"fields": "id,username,followers_count,media_count"})
    if me.get("followers_count") is not None:
        data["instagram"]["seguidores"] = me["followers_count"]
    if me.get("media_count") is not None:
        data["instagram"]["publicacoes"] = me["media_count"]

    ig_id = me.get("id") or "me"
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
        from datetime import date, timedelta
        fim = date.today()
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

    # Totais de todas as mídias: soma views, curtidas, comentários e
    # compartilhamentos de todas as publicações, uma a uma, pelos
    # insights oficiais de cada mídia.
    try:
        somas = {"views": 0, "likes": 0, "comments": 0, "shares": 0}
        contadas = {"views": 0, "likes": 0, "comments": 0, "shares": 0}

        def acumula(resp_ins, nomes):
            for item in resp_ins.get("data", []):
                nome = item.get("name")
                if nome not in nomes:
                    continue
                val = (item.get("total_value") or {}).get("value")
                if val is None:
                    vals = item.get("values") or []
                    val = vals[0].get("value") if vals else None
                if val is not None:
                    somas[nome] += int(val)
                    contadas[nome] += 1

        proxima = f"/{ig_id}/media"
        params = {"fields": "id", "limit": "100"}
        while proxima:
            if proxima.startswith("http"):
                # Link de paginação da Meta já vem completo (com a chave).
                req = urllib.request.Request(proxima, headers=HEADERS)
                with urllib.request.urlopen(req, timeout=30) as resp:
                    pagina_midias = json.loads(resp.read().decode("utf-8", "ignore"))
            else:
                pagina_midias = api(proxima, params)
            for midia in pagina_midias.get("data", []):
                mid = midia.get("id")
                if not mid:
                    continue
                try:
                    acumula(api(f"/{mid}/insights", {"metric": "views"}), {"views"})
                except Exception:
                    pass
                try:
                    acumula(api(f"/{mid}/insights",
                                {"metric": "likes,comments,shares"}),
                            {"likes", "comments", "shares"})
                except Exception:
                    try:
                        acumula(api(f"/{mid}/insights",
                                    {"metric": "likes,comments"}),
                                {"likes", "comments"})
                    except Exception:
                        pass
            proxima = (pagina_midias.get("paging") or {}).get("next")
        if contadas["views"]:
            data["instagram"]["visualizacoes_totais"] = somas["views"]
        if contadas["likes"]:
            data["instagram"]["curtidas_totais"] = somas["likes"]
        if contadas["comments"]:
            data["instagram"]["comentarios_totais"] = somas["comments"]
        if contadas["shares"]:
            data["instagram"]["compartilhamentos_totais"] = somas["shares"]
    except Exception:
        pass


def update_youtube_oficial(data):
    """Números oficiais do YouTube via API do Google, usando a chave
    guardada no cofre do GitHub (Secret YT_API_KEY)."""
    key = os.environ.get("YT_API_KEY", "").strip()
    if not key:
        raise RuntimeError("sem chave oficial configurada")
    qs = urllib.parse.urlencode({
        "part": "statistics", "forHandle": "@ascensao.studios", "key": key,
    })
    req = urllib.request.Request(
        f"https://www.googleapis.com/youtube/v3/channels?{qs}", headers=HEADERS)
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8", "ignore"))
    items = payload.get("items") or []
    if not items:
        raise RuntimeError("canal não encontrado pela API")
    stats = items[0].get("statistics", {})
    if stats.get("subscriberCount") is not None:
        data["youtube"]["inscritos"] = int(stats["subscriberCount"])
    if stats.get("videoCount") is not None:
        data["youtube"]["videos"] = int(stats["videoCount"])
    if stats.get("viewCount") is not None:
        data["youtube"]["visualizacoes"] = int(stats["viewCount"])

    # Curtidas e comentários totais: soma as estatísticas de cada vídeo.
    try:
        canal_id = items[0].get("id")
        qs = urllib.parse.urlencode({
            "part": "contentDetails", "id": canal_id, "key": key})
        req = urllib.request.Request(
            f"https://www.googleapis.com/youtube/v3/channels?{qs}", headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            detalhes = json.loads(resp.read().decode("utf-8", "ignore"))
        uploads = (detalhes["items"][0]["contentDetails"]
                   ["relatedPlaylists"]["uploads"])
        qs = urllib.parse.urlencode({
            "part": "contentDetails", "playlistId": uploads,
            "maxResults": "50", "key": key})
        req = urllib.request.Request(
            f"https://www.googleapis.com/youtube/v3/playlistItems?{qs}",
            headers=HEADERS)
        with urllib.request.urlopen(req, timeout=30) as resp:
            lista = json.loads(resp.read().decode("utf-8", "ignore"))
        ids = [it["contentDetails"]["videoId"]
               for it in lista.get("items", [])]
        if ids:
            qs = urllib.parse.urlencode({
                "part": "statistics", "id": ",".join(ids), "key": key})
            req = urllib.request.Request(
                f"https://www.googleapis.com/youtube/v3/videos?{qs}",
                headers=HEADERS)
            with urllib.request.urlopen(req, timeout=30) as resp:
                vids = json.loads(resp.read().decode("utf-8", "ignore"))
            curt = 0
            com = 0
            tem_curt = False
            tem_com = False
            for v in vids.get("items", []):
                st = v.get("statistics", {})
                if st.get("likeCount") is not None:
                    curt += int(st["likeCount"])
                    tem_curt = True
                if st.get("commentCount") is not None:
                    com += int(st["commentCount"])
                    tem_com = True
            if tem_curt:
                data["youtube"]["curtidas"] = curt
            if tem_com:
                data["youtube"]["comentarios"] = com
    except Exception:
        pass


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

    # Totais dos vídeos da Página: soma views, curtidas e comentários
    # de todos os vídeos, um a um.
    page_token = pagina.get("access_token") or token
    try:
        total_views = 0
        total_curt = 0
        total_com = 0
        contados = 0
        tem_curt = False
        tem_com = False
        vids = api(f"/{pagina['id']}/videos",
                   {"fields": "id", "limit": "100"}, tok=page_token)
        # "Vídeos" do cartão = publicações de vídeo já publicadas.
        # A lista de vídeos da API também conta itens que não aparecem
        # no feed (rascunho, vídeo de capa etc.), por isso a contagem
        # oficial é pelas publicações da Página.
        try:
            posts = api(f"/{pagina['id']}/published_posts",
                        {"fields": "attachments{media_type}", "limit": "100"},
                        tok=page_token)
            n_videos = 0
            for post in posts.get("data", []):
                for att in (post.get("attachments") or {}).get("data", []):
                    if att.get("media_type") == "video":
                        n_videos += 1
                        break
            data["facebook"]["videos"] = n_videos
        except Exception:
            data["facebook"]["videos"] = len(vids.get("data", []))
        for v in vids.get("data", []):
            vid = v.get("id")
            if not vid:
                continue
            try:
                ins = api(f"/{vid}/insights",
                          {"metric": "total_video_views"}, tok=page_token)
                for item in ins.get("data", []):
                    if item.get("name") != "total_video_views":
                        continue
                    vals = item.get("values") or []
                    if vals and vals[0].get("value") is not None:
                        total_views += int(vals[0]["value"])
                        contados += 1
            except Exception:
                pass
            try:
                det = api(f"/{vid}", {
                    "fields": "likes.summary(true).limit(0),"
                              "comments.summary(true).limit(0)"},
                    tok=page_token)
                lk = ((det.get("likes") or {}).get("summary") or {}).get("total_count")
                if lk is not None:
                    total_curt += int(lk)
                    tem_curt = True
                cm = ((det.get("comments") or {}).get("summary") or {}).get("total_count")
                if cm is not None:
                    total_com += int(cm)
                    tem_com = True
            except Exception:
                pass
        if contados:
            data["facebook"]["visualizacoes"] = total_views
        if tem_curt:
            data["facebook"]["curtidas"] = total_curt
        if tem_com:
            data["facebook"]["comentarios"] = total_com
    except Exception:
        pass


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    for name, fn in [("youtube", update_youtube), ("tiktok", update_tiktok),
                     ("instagram", update_instagram), ("instagram oficial", update_instagram_oficial), ("youtube oficial", update_youtube_oficial), ("facebook oficial", update_facebook_oficial)]:
        try:
            fn(data)
            print(f"{name}: atualizado")
        except Exception as exc:  # mantém último número conhecido
            print(f"{name}: não foi possível ler agora ({exc}); mantendo número anterior")

    # Visualizações totais somando as 4 redes (só entra na soma a rede
    # que conseguiu entregar o número; as outras mantêm o valor anterior).
    partes = [data["instagram"].get("visualizacoes_totais"),
              data["tiktok"].get("visualizacoes"),
              data["youtube"].get("visualizacoes"),
              data["facebook"].get("visualizacoes")]
    partes = [p for p in partes if isinstance(p, int)]
    if partes:
        data["visualizacoes_totais"] = sum(partes)

    # Seguidores somados das 4 redes.
    segs = [data["instagram"].get("seguidores"),
            data["tiktok"].get("seguidores"),
            data["youtube"].get("inscritos"),
            data["facebook"].get("seguidores")]
    segs = [s for s in segs if isinstance(s, int)]
    if segs:
        data["seguidores_totais"] = sum(segs)

    # Curtidas, comentários e compartilhamentos somados das 4 redes
    # (entra na soma a rede que entrega aquele número).
    def soma_total(*vals):
        vs = [v for v in vals if isinstance(v, int)]
        return sum(vs) if vs else None

    curtidas = soma_total(data["instagram"].get("curtidas_totais"),
                          data["tiktok"].get("curtidas"),
                          data["youtube"].get("curtidas"),
                          data["facebook"].get("curtidas"))
    if curtidas is not None:
        data["curtidas_totais"] = curtidas
    comentarios = soma_total(data["instagram"].get("comentarios_totais"),
                             data["tiktok"].get("comentarios"),
                             data["youtube"].get("comentarios"),
                             data["facebook"].get("comentarios"))
    if comentarios is not None:
        data["comentarios_totais"] = comentarios
    compartilhamentos = soma_total(
        data["instagram"].get("compartilhamentos_totais"),
        data["tiktok"].get("compartilhamentos"))
    if compartilhamentos is not None:
        data["compartilhamentos_totais"] = compartilhamentos

    today = date.today().isoformat()
    data["atualizado_em"] = today
    entry = {
        "data": today,
        "instagram_seguidores": data["instagram"].get("seguidores"),
        "youtube_inscritos": data["youtube"].get("inscritos"),
        "tiktok_seguidores": data["tiktok"].get("seguidores"),
        "visualizacoes_totais": data.get("visualizacoes_totais"),
        "seguidores_totais": data.get("seguidores_totais"),
        "curtidas_totais": data.get("curtidas_totais"),
        "comentarios_totais": data.get("comentarios_totais"),
        "compartilhamentos_totais": data.get("compartilhamentos_totais"),
    }
    hist = [h for h in data.get("historico", []) if h.get("data") != today]
    hist.append(entry)
    data["historico"] = hist[-365:]
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("data.json salvo")


if __name__ == "__main__":
    main()
