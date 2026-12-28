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
    # Visualizações totais: soma o playCount de cada vídeo do perfil,
    # lido do JSON embutido na página (sem repetir o mesmo vídeo).
    vistos = {}

    def walk(node):
        if isinstance(node, dict):
            stats = node.get("stats")
            vid = node.get("id")
            if isinstance(stats, dict) and stats.get("playCount") is not None and vid:
                try:
                    vistos[str(vid)] = int(stats["playCount"])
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
        data["tiktok"]["visualizacoes"] = sum(vistos.values())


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

    # Visualizações totais: soma as views de todas as mídias publicadas,
    # uma a uma, pelos insights oficiais de cada mídia.
    try:
        total_views = 0
        contadas = 0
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
                    ins = api(f"/{mid}/insights", {"metric": "views"})
                except Exception:
                    continue
                for item in ins.get("data", []):
                    if item.get("name") != "views":
                        continue
                    val = (item.get("total_value") or {}).get("value")
                    if val is None:
                        vals = item.get("values") or []
                        val = vals[0].get("value") if vals else None
                    if val is not None:
                        total_views += int(val)
                        contadas += 1
            proxima = (pagina_midias.get("paging") or {}).get("next")
        if contadas:
            data["instagram"]["visualizacoes_totais"] = total_views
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

    # Visualizações totais: soma as views de todos os vídeos da Página,
    # uma a uma, pelos insights oficiais de cada vídeo.
    page_token = pagina.get("access_token") or token
    try:
        total_views = 0
        contados = 0
        vids = api(f"/{pagina['id']}/videos",
                   {"fields": "id", "limit": "100"}, tok=page_token)
        for v in vids.get("data", []):
            vid = v.get("id")
            if not vid:
                continue
            try:
                ins = api(f"/{vid}/insights",
                          {"metric": "total_video_views"}, tok=page_token)
            except Exception:
                continue
            for item in ins.get("data", []):
                if item.get("name") != "total_video_views":
                    continue
                vals = item.get("values") or []
                if vals and vals[0].get("value") is not None:
                    total_views += int(vals[0]["value"])
                    contados += 1
        if contados:
            data["facebook"]["visualizacoes"] = total_views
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

    today = date.today().isoformat()
    data["atualizado_em"] = today
    entry = {
        "data": today,
        "instagram_seguidores": data["instagram"].get("seguidores"),
        "youtube_inscritos": data["youtube"].get("inscritos"),
        "tiktok_seguidores": data["tiktok"].get("seguidores"),
        "visualizacoes_totais": data.get("visualizacoes_totais"),
        "seguidores_totais": data.get("seguidores_totais"),
    }
    hist = [h for h in data.get("historico", []) if h.get("data") != today]
    hist.append(entry)
    data["historico"] = hist[-365:]
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("data.json salvo")


if __name__ == "__main__":
    main()
