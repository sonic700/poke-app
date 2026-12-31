"""
Fetches authentic Gen 1-6 (1..721 + 28 Mega Evolutions) Pokemon data from PokeAPI CSVs
and builds compact, offline-ready 64x64 pixel-art regional sprite sheets (Normal + Shiny).
"""
from __future__ import annotations

import csv
import io
import json
import math
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "public" / "sprites"
DATA_DIR = ROOT / "src" / "data"
CACHE_DIR = ROOT / ".cache_sprites"

CSV_BASES = [
    "https://cdn.jsdelivr.net/gh/PokeAPI/pokeapi@master/data/v2/csv",
    "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv",
]
SPRITE_BASES = [
    "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon",
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon",
]

REGIONS = [
    ("kanto", 1, 151),
    ("johto", 152, 251),
    ("hoenn", 252, 386),
    ("sinnoh", 387, 493),
    ("unova", 494, 649),
    ("kalos", 650, 721),
]

# 28 iconic Gen 1-6 Mega Evolutions: (mega_key, base_species_id, pokeapi_pokemon_id, zh_name, stone_name, is_legendary_mega)
MEGA_FORMS = [
    ("mega_venusaur", 3, 10033, "超级妙蛙花", "妙蛙花进化石", False),
    ("mega_charizard_x", 6, 10034, "超级喷火龙X", "喷火龙进化石X", False),
    ("mega_charizard_y", 6, 10035, "超级喷火龙Y", "喷火龙进化石Y", False),
    ("mega_blastoise", 9, 10036, "超级水箭龟", "水箭龟进化石", False),
    ("mega_pidgeot", 18, 10073, "超级大比鸟", "大比鸟进化石", False),
    ("mega_alakazam", 65, 10037, "超级胡地", "胡地进化石", False),
    ("mega_slowbro", 80, 10071, "超级呆壳兽", "呆壳兽进化石", False),
    ("mega_gengar", 94, 10038, "超级耿鬼", "耿鬼进化石", False),
    ("mega_gyarados", 130, 10041, "超级暴鲤龙", "暴鲤龙进化石", False),
    ("mega_aerodactyl", 142, 10042, "超级化石翼龙", "化石翼龙进化石", False),
    ("mega_mewtwo_x", 150, 10043, "超级超梦X", "超梦进化石X", True),
    ("mega_mewtwo_y", 150, 10044, "超级超梦Y", "超梦进化石Y", True),
    ("mega_ampharos", 181, 10045, "超级电龙", "电龙进化石", False),
    ("mega_scizor", 212, 10046, "超级巨钳螳螂", "巨钳螳螂进化石", False),
    ("mega_tyranitar", 248, 10049, "超级班基拉斯", "班基拉斯进化石", False),
    ("mega_sceptile", 254, 10065, "超级蜥蜴王", "蜥蜴王进化石", False),
    ("mega_blaziken", 257, 10050, "超级火焰鸡", "火焰鸡进化石", False),
    ("mega_swampert", 260, 10064, "超级巨沼怪", "巨沼怪进化石", False),
    ("mega_gardevoir", 282, 10051, "超级沙奈朵", "沙奈朵进化石", False),
    ("mega_aggron", 306, 10053, "超级波士可多拉", "波士可多拉进化石", False),
    ("mega_salamence", 373, 10089, "超级暴飞龙", "暴飞龙进化石", False),
    ("mega_metagross", 376, 10076, "超级巨金怪", "巨金怪进化石", False),
    ("mega_latias", 380, 10062, "超级拉帝亚斯", "拉帝亚斯进化石", True),
    ("mega_latios", 381, 10063, "超级拉帝欧斯", "拉帝欧斯进化石", True),
    ("mega_rayquaza", 384, 10079, "超级烈空坐", "画龙点睛石", True),
    ("mega_garchomp", 445, 10058, "超级烈咬陆鲨", "烈咬陆鲨进化石", False),
    ("mega_lucario", 448, 10059, "超级路卡利欧", "路卡利欧进化石", False),
    ("mega_abomasnow", 460, 10060, "超级暴雪王", "暴雪王进化石", False),
    ("mega_gallade", 475, 10068, "超级艾路雷朵", "艾路雷朵进化石", False),
    ("mega_diancie", 719, 10075, "超级蒂安希", "蒂安希进化石", True),
]

TYPE_ID_MAP = {
    1: "normal",
    2: "fighting",
    3: "flying",
    4: "poison",
    5: "ground",
    6: "rock",
    7: "bug",
    8: "ghost",
    9: "steel",
    10: "fire",
    11: "water",
    12: "grass",
    13: "electric",
    14: "psychic",
    15: "ice",
    16: "dragon",
    17: "dark",
    18: "fairy",
}


def fetch_bytes(urls: list[str], timeout: int = 20) -> bytes:
    last_err = None
    for url in urls:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PokeCatchIdleBuilder/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as e:
            last_err = e
    raise RuntimeError(f"Failed all mirrors for {urls[0]}: {last_err}")


def fetch_csv(filename: str) -> list[dict[str, str]]:
    cache_path = CACHE_DIR / filename
    if cache_path.exists():
        raw = cache_path.read_text(encoding="utf-8")
    else:
        data = fetch_bytes([f"{b}/{filename}" for b in CSV_BASES])
        raw = data.decode("utf-8")
        cache_path.write_text(raw, encoding="utf-8")
    return list(csv.DictReader(io.StringIO(raw)))


def fetch_sprite(poke_id: int, shiny: bool) -> Image.Image:
    sub = "shiny" if shiny else "normal"
    cache_path = CACHE_DIR / f"{sub}_{poke_id}.png"
    if cache_path.exists():
        return Image.open(cache_path).convert("RGBA")
    rel = f"shiny/{poke_id}.png" if shiny else f"{poke_id}.png"
    try:
        data = fetch_bytes([f"{b}/{rel}" for b in SPRITE_BASES], timeout=18)
    except Exception:
        if shiny:
            # Fallback to normal sprite if shiny variant is missing
            return fetch_sprite(poke_id, False)
        raise
    cache_path.write_bytes(data)
    return Image.open(io.BytesIO(data)).convert("RGBA")


def normalize_tile(img: Image.Image, tile_size: int = 64) -> Image.Image:
    # Crop transparent border, then fit neatly inside tile_size keeping crisp pixel art!
    bbox = img.getbbox()
    if not bbox:
        return Image.new("RGBA", (tile_size, tile_size), (0, 0, 0, 0))
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    max_dim = tile_size - 4
    if cw > max_dim or ch > max_dim:
        scale = min(max_dim / cw, max_dim / ch)
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        cropped = cropped.resize((nw, nh), Image.Resampling.NEAREST)
    out = Image.new("RGBA", (tile_size, tile_size), (0, 0, 0, 0))
    ox = (tile_size - cropped.width) // 2
    oy = tile_size - cropped.height - 2
    out.paste(cropped, (ox, max(0, oy)), cropped)
    return out


def build_sheet(name: str, ids: list[int], shiny: bool, cols: int = 16, tile: int = 64) -> dict[int, tuple[int, int]]:
    rows = math.ceil(len(ids) / cols)
    sheet = Image.new("RGBA", (cols * tile, rows * tile), (0, 0, 0, 0))
    coords: dict[int, tuple[int, int]] = {}

    images: dict[int, Image.Image] = {}
    with ThreadPoolExecutor(max_workers=24) as pool:
        futs = {pool.submit(fetch_sprite, pid, shiny): pid for pid in ids}
        for fut in as_completed(futs):
            pid = futs[fut]
            images[pid] = fut.result()

    for idx, pid in enumerate(ids):
        c = idx % cols
        r = idx // cols
        t = normalize_tile(images[pid], tile)
        sheet.paste(t, (c * tile, r * tile), t)
        coords[pid] = (c, r)

    out_path = SPRITES_DIR / f"{name}.png"
    sheet.save(out_path, format="PNG", optimize=True)
    size_kb = out_path.stat().st_size / 1024
    print(f"  [sheet] {out_path.name}: {len(ids)} sprites ({cols}x{rows}) -> {size_kb:.1f} KB", flush=True)
    return coords


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    print("[1/3] Fetching authentic PokeAPI Gen 1-6 CSV datasets...", flush=True)
    species_rows = fetch_csv("pokemon_species.csv")
    names_rows = fetch_csv("pokemon_species_names.csv")
    types_rows = fetch_csv("pokemon_types.csv")
    stats_rows = fetch_csv("pokemon_stats.csv")
    evo_rows = fetch_csv("pokemon_evolution.csv")

    zh_names: dict[int, str] = {}
    en_names: dict[int, str] = {}
    for r in names_rows:
        sid = int(r["pokemon_species_id"])
        if sid > 721:
            continue
        lang = int(r["local_language_id"])
        if lang == 12:  # zh-Hans
            zh_names[sid] = r["name"]
        elif lang == 9:  # en
            en_names[sid] = r["name"]

    types_by_pid: dict[int, list[str]] = {}
    for r in sorted(types_rows, key=lambda x: int(x["slot"])):
        pid = int(r["pokemon_id"])
        tid = int(r["type_id"])
        if tid in TYPE_ID_MAP:
            types_by_pid.setdefault(pid, []).append(TYPE_ID_MAP[tid])

    stats_by_pid: dict[int, dict[int, int]] = {}
    for r in stats_rows:
        pid = int(r["pokemon_id"])
        stats_by_pid.setdefault(pid, {})[int(r["stat_id"])] = int(r["base_stat"])

    # Evolution details keyed by evolved_species_id
    evo_detail_by_child: dict[int, dict] = {}
    for r in evo_rows:
        child = int(r["evolved_species_id"])
        if child > 721:
            continue
        min_lv = int(r["minimum_level"]) if r["minimum_level"] else None
        trigger = int(r["evolution_trigger_id"]) if r["evolution_trigger_id"] else 1
        evo_detail_by_child[child] = {"minLevel": min_lv, "trigger": trigger}

    evolves_to_map: dict[int, list[dict]] = {}
    species_data: list[dict] = []
    for r in species_rows:
        sid = int(r["id"])
        if sid < 1 or sid > 721:
            continue
        parent = int(r["evolves_from_species_id"]) if r["evolves_from_species_id"] else None
        if parent and parent <= 721:
            det = evo_detail_by_child.get(sid, {})
            lv = det.get("minLevel")
            if lv is None:
                # Stone / friendship / trade evolutions become accessible cleanly via level milestone (Lv.32 / 36)
                lv = 32 if det.get("trigger") in (2, 3) else 28
            evolves_to_map.setdefault(parent, []).append({"to": sid, "level": lv})

    for r in species_rows:
        sid = int(r["id"])
        if sid < 1 or sid > 721:
            continue
        st = stats_by_pid.get(sid, {})
        base_stats = [
            st.get(1, 50),  # hp
            st.get(2, 50),  # atk
            st.get(3, 50),  # def
            st.get(4, 50),  # spa
            st.get(5, 50),  # spd
            st.get(6, 50),  # spe
        ]
        gen = int(r["generation_id"])
        parent = int(r["evolves_from_species_id"]) if r["evolves_from_species_id"] else None
        species_data.append({
            "id": sid,
            "name": zh_names.get(sid, en_names.get(sid, f"#{sid}")),
            "enName": en_names.get(sid, f"Pokemon{sid}"),
            "gen": gen,
            "types": types_by_pid.get(sid, ["normal"]),
            "stats": base_stats,
            "bst": sum(base_stats),
            "catchRate": int(r["capture_rate"] or 45),
            "isLegendary": r["is_legendary"] == "1",
            "isMythical": r["is_mythical"] == "1",
            "evolvesFrom": parent if (parent and parent <= 721) else None,
            "evolvesTo": evolves_to_map.get(sid, []),
        })

    species_data.sort(key=lambda x: x["id"])

    mega_data: list[dict] = []
    for key, base_id, pid, zh_name, stone_name, is_leg_mega in MEGA_FORMS:
        st = stats_by_pid.get(pid, stats_by_pid.get(base_id, {}))
        base_stats = [
            st.get(1, 80),
            st.get(2, 120),
            st.get(3, 100),
            st.get(4, 120),
            st.get(5, 100),
            st.get(6, 100),
        ]
        mega_data.append({
            "id": key,
            "baseSpeciesId": base_id,
            "spritePid": pid,
            "name": zh_name,
            "stoneName": stone_name,
            "types": types_by_pid.get(pid, types_by_pid.get(base_id, ["normal"])),
            "stats": base_stats,
            "bst": sum(base_stats),
            "isLegendaryMega": is_leg_mega,
        })

    print(f"[2/3] Downloading & packing 721x2 + {len(mega_data)}x2 pixel sprite sheets...", flush=True)
    sheet_meta: dict[str, dict] = {}
    for reg_key, lo, hi in REGIONS:
        ids = list(range(lo, hi + 1))
        cols = 16
        rows = math.ceil(len(ids) / cols)
        build_sheet(f"{reg_key}_normal", ids, shiny=False, cols=cols)
        build_sheet(f"{reg_key}_shiny", ids, shiny=True, cols=cols)
        sheet_meta[reg_key] = {"startId": lo, "endId": hi, "cols": cols, "rows": rows}

    mega_pids = [m["spritePid"] for m in mega_data]
    mega_cols = 8
    mega_rows = math.ceil(len(mega_pids) / mega_cols)
    build_sheet("mega_normal", mega_pids, shiny=False, cols=mega_cols)
    build_sheet("mega_shiny", mega_pids, shiny=True, cols=mega_cols)

    print("[3/3] Writing TypeScript Pokédex & Sprite Manifest...", flush=True)
    ts_lines = [
        "// Auto-generated from official PokeAPI Gen 1-6 dataset (1..721 + 30 Mega Evolutions)",
        "import type { PokemonType } from '../types/game';",
        "",
        "export interface EvolutionTarget {",
        "  to: number;",
        "  level: number;",
        "}",
        "",
        "export interface PokemonSpecies {",
        "  id: number;",
        "  name: string;",
        "  enName: string;",
        "  gen: 1 | 2 | 3 | 4 | 5 | 6;",
        "  types: PokemonType[];",
        "  /** [hp, atk, def, spa, spd, spe] */",
        "  stats: [number, number, number, number, number, number];",
        "  bst: number;",
        "  catchRate: number;",
        "  isLegendary: boolean;",
        "  isMythical: boolean;",
        "  evolvesFrom: number | null;",
        "  evolvesTo: EvolutionTarget[];",
        "}",
        "",
        "export interface MegaFormDef {",
        "  id: string;",
        "  baseSpeciesId: number;",
        "  spriteIndex: number;",
        "  name: string;",
        "  stoneName: string;",
        "  types: PokemonType[];",
        "  stats: [number, number, number, number, number, number];",
        "  bst: number;",
        "  isLegendaryMega: boolean;",
        "}",
        "",
        "export const POKEDEX_LIST: PokemonSpecies[] = " + json.dumps(species_data, ensure_ascii=False, separators=(",", ":")) + ";",
        "",
        "export const POKEDEX: Record<number, PokemonSpecies> = Object.fromEntries(POKEDEX_LIST.map((p) => [p.id, p]));",
        "",
        "export const MEGA_LIST: MegaFormDef[] = " + json.dumps(
            [
                {
                    "id": m["id"],
                    "baseSpeciesId": m["baseSpeciesId"],
                    "spriteIndex": idx,
                    "name": m["name"],
                    "stoneName": m["stoneName"],
                    "types": m["types"],
                    "stats": m["stats"],
                    "bst": m["bst"],
                    "isLegendaryMega": m["isLegendaryMega"],
                }
                for idx, m in enumerate(mega_data)
            ],
            ensure_ascii=False,
            separators=(",", ":"),
        ) + ";",
        "",
        "export const MEGA_FORMS: Record<string, MegaFormDef> = Object.fromEntries(MEGA_LIST.map((m) => [m.id, m]));",
        "export const MEGA_BY_SPECIES: Record<number, MegaFormDef[]> = {};",
        "for (const m of MEGA_LIST) {",
        "  (MEGA_BY_SPECIES[m.baseSpeciesId] ??= []).push(m);",
        "}",
        "",
        "export const SPRITE_SHEETS = " + json.dumps(
            {
                "regions": sheet_meta,
                "mega": {"cols": mega_cols, "rows": mega_rows, "count": len(mega_data)},
                "tileSize": 64,
            },
            ensure_ascii=False,
        ) + " as const;",
        "",
    ]
    (DATA_DIR / "pokedex.ts").write_text("\n".join(ts_lines), encoding="utf-8")

    total_kb = sum(p.stat().st_size for p in SPRITES_DIR.glob("*.png")) / 1024
    print(f"DONE! 721 species + {len(mega_data)} Megas generated. Total sprite sheets size: {total_kb:.1f} KB ({total_kb/1024:.2f} MB)", flush=True)


if __name__ == "__main__":
    main()
