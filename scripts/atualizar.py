#!/usr/bin/env python3
"""Atualiza data.json com números públicos das redes da Ascensão Studios.

Roda todo dia no GitHub Actions. Se uma rede bloquear a leitura,
mantém o último número conhecido em vez de apagar.
"""
import json
import re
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


def update_instagram(data):
    # Endpoint público do perfil; pode ser bloqueado sem login.
    url = "https://www.instagram.com/api/v1/users/web_profile_info/?username=ascensao.studios"
    req = urllib.request.Request(url, headers={**HEADERS, "x-ig-app-id": "936619743392459"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8", "ignore"))
    user = payload["data"]["user"]
    data["instagram"]["seguidores"] = user["edge_followed_by"]["count"]
    data["instagram"]["publicacoes"] = user["edge_owner_to_timeline_media"]["count"]


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    for name, fn in [("youtube", update_youtube), ("tiktok", update_tiktok),
                     ("instagram", update_instagram)]:
        try:
            fn(data)
            print(f"{name}: atualizado")
        except Exception as exc:  # mantém último número conhecido
            print(f"{name}: não foi possível ler agora ({exc}); mantendo número anterior")

    today = date.today().isoformat()
    data["atualizado_em"] = today
    entry = {
        "data": today,
        "instagram_seguidores": data["instagram"].get("seguidores"),
        "youtube_inscritos": data["youtube"].get("inscritos"),
        "tiktok_seguidores": data["tiktok"].get("seguidores"),
    }
    hist = [h for h in data.get("historico", []) if h.get("data") != today]
    hist.append(entry)
    data["historico"] = hist[-365:]
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("data.json salvo")


if __name__ == "__main__":
    main()
