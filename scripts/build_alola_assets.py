"""
Builds Gen 7 Alola (#722..#809, 88 species) data and offline-ready 64x64 sprite sheets.
Reads local .cache_sprites/ CSVs, downloads missing normal & shiny sprites from PokeAPI mirrors,
packs public/sprites/alola_normal.png and public/sprites/alola_shiny.png (16x6, tile=64),
and idempotently updates src/data/pokedex.ts without touching MEGA_LIST or SPRITE_SHEETS.mega/forms.
"""
from __future__ import annotations

import csv
import io
import json
import math
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from fetch_pokemon_assets import TYPE_ID_MAP, normalize_tile  # noqa: E402

ROOT = SCRIPT_DIR.parent
SPRITES_DIR = ROOT / "public" / "sprites"
DATA_DIR = ROOT / "src" / "data"
CACHE_DIR = ROOT / ".cache_sprites"

ALOLA_START = 722
ALOLA_END = 809
COLS = 16
ROWS = 6
TILE = 64

NORMAL_MIRRORS = [
    "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/{pid}.png",
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{pid}.png",
]
SHINY_MIRRORS = [
    "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/shiny/{pid}.png",
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/{pid}.png",
    "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/home/shiny/{pid}.png",
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/{pid}.png",
]


def fetch_bytes(urls: list[str], timeout: int = 20) -> tuple[bytes, str]:
    last_err: Exception | None = None
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PokeCatchIdleBuilder/4.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
                if data:
                    return data, url
        except Exception as e:
            last_err = e
    raise RuntimeError(f"Failed all mirrors for {urls[0]}: {last_err}")


def fetch_alola_sprite(pid: int, shiny: bool) -> tuple[int, Image.Image, str]:
    sub = "shiny" if shiny else "normal"
    cache_path = CACHE_DIR / f"{sub}_{pid}.png"
    if cache_path.exists() and cache_path.stat().st_size > 0:
        return pid, Image.open(cache_path).convert("RGBA"), "cache"

    urls = [u.format(pid=pid) for u in (SHINY_MIRRORS if shiny else NORMAL_MIRRORS)]
    try:
        data, used_url = fetch_bytes(urls, timeout=20)
        img = Image.open(io.BytesIO(data)).convert("RGBA")
        cache_path.write_bytes(data)
        return pid, img, used_url
    except Exception as err:
        if shiny:
            print(f"  [WARN] Shiny sprite #{pid} failed all mirrors ({err}); falling back to normal sprite!", flush=True)
            _, normal_img, _ = fetch_alola_sprite(pid, False)
            return pid, normal_img, "fallback_normal"
        raise


def build_alola_sheet(name: str, ids: list[int], shiny: bool) -> None:
    sheet = Image.new("RGBA", (COLS * TILE, ROWS * TILE), (0, 0, 0, 0))
    images: dict[int, Image.Image] = {}
    fallbacks: list[int] = []
    home_fallbacks: list[int] = []

    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = {pool.submit(fetch_alola_sprite, pid, shiny): pid for pid in ids}
        for fut in as_completed(futs):
            pid, img, src = fut.result()
            images[pid] = img
            if src == "fallback_normal":
                fallbacks.append(pid)
            elif "other/home/shiny" in src:
                home_fallbacks.append(pid)

    empty_tiles: list[int] = []
    for idx, pid in enumerate(ids):
        c = idx % COLS
        r = idx // COLS
        tile_img = normalize_tile(images[pid], TILE)
        if not tile_img.getbbox():
            empty_tiles.append(pid)
        sheet.paste(tile_img, (c * TILE, r * TILE), tile_img)

    out_path = SPRITES_DIR / f"{name}.png"
    sheet.save(out_path, format="PNG", optimize=True)
    size_kb = out_path.stat().st_size / 1024
    print(
        f"  [sheet] {out_path.name}: {len(ids)} sprites ({COLS}x{ROWS}) -> {size_kb:.1f} KB "
        f"(home_fallback={sorted(home_fallbacks)}, normal_fallback={sorted(fallbacks)}, empty={empty_tiles})",
        flush=True,
    )
    if empty_tiles:
        raise RuntimeError(f"Empty tiles detected in {out_path.name}: {empty_tiles}")


def read_local_csv(filename: str) -> list[dict[str, str]]:
    path = CACHE_DIR / filename
    if not path.exists():
        raise FileNotFoundError(f"Missing required cached CSV: {path}")
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def build_alola_species() -> list[dict]:
    species_rows = read_local_csv("pokemon_species.csv")
    names_rows = read_local_csv("pokemon_species_names.csv")
    types_rows = read_local_csv("pokemon_types.csv")
    stats_rows = read_local_csv("pokemon_stats.csv")
    evo_rows = read_local_csv("pokemon_evolution.csv")

    zh_names: dict[int, str] = {}
    en_names: dict[int, str] = {}
    for r in names_rows:
        sid = int(r["pokemon_species_id"])
        if not (ALOLA_START <= sid <= ALOLA_END):
            continue
        lang = int(r["local_language_id"])
        if lang == 12:
            zh_names[sid] = r["name"]
        elif lang == 9:
            en_names[sid] = r["name"]

    types_by_pid: dict[int, list[str]] = {}
    for r in sorted(types_rows, key=lambda x: int(x["slot"])):
        pid = int(r["pokemon_id"])
        if not (ALOLA_START <= pid <= ALOLA_END):
            continue
        tid = int(r["type_id"])
        if tid in TYPE_ID_MAP:
            types_by_pid.setdefault(pid, []).append(TYPE_ID_MAP[tid])

    stats_by_pid: dict[int, dict[int, int]] = {}
    for r in stats_rows:
        pid = int(r["pokemon_id"])
        if not (ALOLA_START <= pid <= ALOLA_END):
            continue
        stats_by_pid.setdefault(pid, {})[int(r["stat_id"])] = int(r["base_stat"])

    evo_detail_by_child: dict[int, dict] = {}
    for r in evo_rows:
        child = int(r["evolved_species_id"])
        if not (ALOLA_START <= child <= ALOLA_END):
            continue
        min_lv = int(r["minimum_level"]) if r["minimum_level"] else None
        trigger = int(r["evolution_trigger_id"]) if r["evolution_trigger_id"] else 1
        # Keep earliest/lowest minimum_level if multiple rows exist for one species
        prev = evo_detail_by_child.get(child)
        if prev is None or (prev["minLevel"] is None and min_lv is not None):
            evo_detail_by_child[child] = {"minLevel": min_lv, "trigger": trigger}

    evolves_to_map: dict[int, list[dict]] = {}
    for r in species_rows:
        sid = int(r["id"])
        if not (ALOLA_START <= sid <= ALOLA_END):
            continue
        parent = int(r["evolves_from_species_id"]) if r["evolves_from_species_id"] else None
        if parent and ALOLA_START <= parent <= ALOLA_END:
            det = evo_detail_by_child.get(sid, {})
            lv = det.get("minLevel")
            if lv is None:
                lv = 32 if det.get("trigger") in (2, 3) else 28
            evolves_to_map.setdefault(parent, []).append({"to": sid, "level": lv})

    alola_species: list[dict] = []
    for r in species_rows:
        sid = int(r["id"])
        if not (ALOLA_START <= sid <= ALOLA_END):
            continue
        st = stats_by_pid.get(sid, {})
        base_stats = [
            st.get(1, 50),
            st.get(2, 50),
            st.get(3, 50),
            st.get(4, 50),
            st.get(5, 50),
            st.get(6, 50),
        ]
        parent = int(r["evolves_from_species_id"]) if r["evolves_from_species_id"] else None
        alola_species.append({
            "id": sid,
            "name": zh_names.get(sid, en_names.get(sid, f"#{sid}")),
            "enName": en_names.get(sid, f"Pokemon{sid}"),
            "gen": 7,
            "types": types_by_pid.get(sid, ["normal"]),
            "stats": base_stats,
            "bst": sum(base_stats),
            "catchRate": int(r["capture_rate"] or 45),
            "isLegendary": r["is_legendary"] == "1",
            "isMythical": r["is_mythical"] == "1",
            "evolvesFrom": parent if (parent and ALOLA_START <= parent <= ALOLA_END) else None,
            "evolvesTo": sorted(evolves_to_map.get(sid, []), key=lambda x: x["to"]),
        })

    alola_species.sort(key=lambda x: x["id"])
    assert len(alola_species) == (ALOLA_END - ALOLA_START + 1), f"Expected 88 species, got {len(alola_species)}"
    return alola_species


def update_pokedex_ts(alola_species: list[dict]) -> None:
    pokedex_path = DATA_DIR / "pokedex.ts"
    raw = pokedex_path.read_text(encoding="utf-8")

    # 1. Update PokemonSpecies.gen union type to include 7
    gen_pat = re.compile(r"gen:\s*1 \| 2 \| 3 \| 4 \| 5 \| 6(?:\s*\|\s*7)?;")
    if not gen_pat.search(raw):
        raise RuntimeError("Could not find PokemonSpecies.gen union type in pokedex.ts")
    raw = gen_pat.sub("gen: 1 | 2 | 3 | 4 | 5 | 6 | 7;", raw, count=1)

    # 2. Idempotently replace Gen 7 entries in POKEDEX_LIST without touching MEGA_LIST
    list_pat = re.compile(r"(export const POKEDEX_LIST: PokemonSpecies\[\] = )(\[.*\])(;)")
    m_list = list_pat.search(raw)
    if not m_list:
        raise RuntimeError("Could not locate POKEDEX_LIST in pokedex.ts")
    existing_list = json.loads(m_list.group(2))
    filtered = [p for p in existing_list if int(p["id"]) < ALOLA_START]
    merged_list = filtered + alola_species
    new_list_json = json.dumps(merged_list, ensure_ascii=False, separators=(",", ":"))
    raw = raw[: m_list.start(2)] + new_list_json + raw[m_list.end(2) :]

    # 3. Idempotently add alola to SPRITE_SHEETS.regions without touching mega/forms
    sheets_pat = re.compile(r"(export const SPRITE_SHEETS = )(\{.*\})( as const;)")
    m_sheets = sheets_pat.search(raw)
    if not m_sheets:
        raise RuntimeError("Could not locate SPRITE_SHEETS in pokedex.ts")
    sheets = json.loads(m_sheets.group(2))
    sheets["regions"]["alola"] = {
        "startId": ALOLA_START,
        "endId": ALOLA_END,
        "cols": COLS,
        "rows": ROWS,
    }
    new_sheets_json = json.dumps(sheets, ensure_ascii=False)
    raw = raw[: m_sheets.start(2)] + new_sheets_json + raw[m_sheets.end(2) :]

    # 4. Update top header comment lightly
    raw = re.sub(
        r"^// Auto-generated from official PokeAPI Gen 1-6 dataset.*$",
        "// Auto-generated from official PokeAPI Gen 1-7 dataset (1..809 + 50 Mega Evolutions + 18 Special Forms)",
        raw,
        count=1,
        flags=re.MULTILINE,
    )

    pokedex_path.write_text(raw, encoding="utf-8")
    print(
        f"  [ts] Updated {pokedex_path.name}: {len(filtered)} base (1..721) + {len(alola_species)} alola (722..809) = {len(merged_list)} total; "
        f"SPRITE_SHEETS.mega={sheets['mega']}, forms={sheets['forms']}",
        flush=True,
    )


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    ids = list(range(ALOLA_START, ALOLA_END + 1))
    assert math.ceil(len(ids) / COLS) == ROWS

    print("[1/3] Parsing local CSVs for Gen 7 Alola (#722..#809)...", flush=True)
    alola_species = build_alola_species()
    print(f"  Parsed {len(alola_species)} species.", flush=True)

    print("[2/3] Fetching & packing alola_normal.png and alola_shiny.png (16x6, tile=64)...", flush=True)
    build_alola_sheet("alola_normal", ids, shiny=False)
    build_alola_sheet("alola_shiny", ids, shiny=True)

    print("[3/3] Updating src/data/pokedex.ts idempotently...", flush=True)
    update_pokedex_ts(alola_species)
    print("DONE!", flush=True)


if __name__ == "__main__":
    main()
