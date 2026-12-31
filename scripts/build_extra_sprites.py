"""
Builds extra offline-ready 64x64 pixel-art sprite sheets for:
  - 50 Mega Evolutions & Primal Reversions (mega_normal.png, mega_shiny.png; 8x7 = 512x448 px)
  - 18 Special Forms excluding Arceus plate forms (forms_normal.png, forms_shiny.png; 6x3 = 384x192 px)

Reads MEGA_LIST directly from src/data/pokedex.ts so tile indices 0..49 match 1-to-1.
Does NOT modify src/data/pokedex.ts or overwrite any hand-curated fields.
"""
from __future__ import annotations

import io
import json
import math
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "public" / "sprites"
POKEDEX_TS = ROOT / "src" / "data" / "pokedex.ts"
CACHE_DIR = ROOT / ".cache_sprites"

SPRITE_BASES = [
    "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon",
    "https://raw.githubusercontent.com/PokeAPI/sprites@master/sprites/pokemon",
]

MEGA_PID_MAP: dict[str, int] = {
    # Existing 30
    "mega_venusaur": 10033,
    "mega_charizard_x": 10034,
    "mega_charizard_y": 10035,
    "mega_blastoise": 10036,
    "mega_pidgeot": 10073,
    "mega_alakazam": 10037,
    "mega_slowbro": 10071,
    "mega_gengar": 10038,
    "mega_gyarados": 10041,
    "mega_aerodactyl": 10042,
    "mega_mewtwo_x": 10043,
    "mega_mewtwo_y": 10044,
    "mega_ampharos": 10045,
    "mega_scizor": 10046,
    "mega_tyranitar": 10049,
    "mega_sceptile": 10065,
    "mega_blaziken": 10050,
    "mega_swampert": 10064,
    "mega_gardevoir": 10051,
    "mega_aggron": 10053,
    "mega_salamence": 10089,
    "mega_metagross": 10076,
    "mega_latias": 10062,
    "mega_latios": 10063,
    "mega_rayquaza": 10079,
    "mega_garchomp": 10058,
    "mega_lucario": 10059,
    "mega_abomasnow": 10060,
    "mega_gallade": 10068,
    "mega_diancie": 10075,
    # 20 newly indexed
    "primal_groudon": 10078,
    "primal_kyogre": 10077,
    "mega_beedrill": 10090,
    "mega_kangaskhan": 10039,
    "mega_pinsir": 10040,
    "mega_steelix": 10072,
    "mega_heracross": 10047,
    "mega_houndoom": 10048,
    "mega_sableye": 10066,
    "mega_mawile": 10052,
    "mega_medicham": 10054,
    "mega_manectric": 10055,
    "mega_sharpedo": 10070,
    "mega_camerupt": 10087,
    "mega_altaria": 10067,
    "mega_banette": 10056,
    "mega_absol": 10057,
    "mega_glalie": 10074,
    "mega_lopunny": 10088,
    "mega_audino": 10069,
}

SPECIAL_FORM_ENTRIES: list[tuple[str, int]] = [
    ("kyurem_black", 10022),
    ("kyurem_white", 10023),
    ("giratina_origin", 10007),
    ("deoxys_attack", 10001),
    ("deoxys_defense", 10002),
    ("deoxys_speed", 10003),
    ("hoopa_unbound", 10086),
    ("shaymin_sky", 10006),
    ("keldeo_resolute", 10024),
    ("meloetta_pirouette", 10018),
    ("tornadus_therian", 10019),
    ("thundurus_therian", 10020),
    ("landorus_therian", 10021),
    ("rotom_heat", 10008),
    ("rotom_wash", 10009),
    ("rotom_frost", 10010),
    ("rotom_fan", 10011),
    ("rotom_mow", 10012),
]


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


def fetch_sprite(poke_id: int, shiny: bool) -> Image.Image:
    sub = "shiny" if shiny else "normal"
    cache_path = CACHE_DIR / f"{sub}_{poke_id}.png"
    if cache_path.exists():
        img = Image.open(cache_path).convert("RGBA")
        if not img.getbbox():
            raise RuntimeError(f"Cached sprite {cache_path} is blank/all-transparent!")
        return img
    rel = f"shiny/{poke_id}.png" if shiny else f"{poke_id}.png"
    try:
        data = fetch_bytes([f"{b}/{rel}" for b in SPRITE_BASES], timeout=20)
    except Exception as primary_err:
        if shiny:
            alt_rel = f"other/home/shiny/{poke_id}.png"
            print(
                f"  [warn] Primary shiny sprite missing for {poke_id} ({primary_err}); trying {alt_rel}",
                flush=True,
            )
            data = fetch_bytes([f"{b}/{alt_rel}" for b in SPRITE_BASES], timeout=20)
        else:
            raise
    img = Image.open(io.BytesIO(data)).convert("RGBA")
    if not img.getbbox():
        raise RuntimeError(f"Downloaded sprite {rel} is blank/all-transparent!")
    cache_path.write_bytes(data)
    return img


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


def parse_mega_list() -> list[dict]:
    text = POKEDEX_TS.read_text(encoding="utf-8")
    m = re.search(r"export const MEGA_LIST:\s*MegaFormDef\[\]\s*=\s*(\[.*?\]);", text, re.DOTALL)
    if not m:
        raise RuntimeError(f"Could not parse MEGA_LIST from {POKEDEX_TS}")
    data = json.loads(m.group(1))
    if not isinstance(data, list) or len(data) != 50:
        raise RuntimeError(f"Expected 50 entries in MEGA_LIST, got {len(data) if isinstance(data, list) else type(data)}")
    return data


def build_sheet(name: str, entries: list[tuple[str, int]], shiny: bool, cols: int, rows: int, tile: int = 64) -> None:
    assert len(entries) <= cols * rows, f"Too many entries ({len(entries)}) for {cols}x{rows} sheet"
    sheet = Image.new("RGBA", (cols * tile, rows * tile), (0, 0, 0, 0))

    unique_pids = sorted({pid for _, pid in entries})
    images: dict[int, Image.Image] = {}
    with ThreadPoolExecutor(max_workers=16) as pool:
        futs = {pool.submit(fetch_sprite, pid, shiny): pid for pid in unique_pids}
        for fut in as_completed(futs):
            pid = futs[fut]
            images[pid] = fut.result()

    for idx, (label, pid) in enumerate(entries):
        c = idx % cols
        r = idx // cols
        t = normalize_tile(images[pid], tile)
        if not t.getbbox():
            raise RuntimeError(f"Normalized tile for [{idx}] {label} (pid={pid}, shiny={shiny}) is blank!")
        sheet.paste(t, (c * tile, r * tile), t)

    out_path = SPRITES_DIR / f"{name}.png"
    sheet.save(out_path, format="PNG", optimize=True)
    size_bytes = out_path.stat().st_size
    print(
        f"  [sheet] {out_path.name}: {len(entries)} sprites ({cols}x{rows}, {cols*tile}x{rows*tile}px) -> {size_bytes} bytes ({size_bytes/1024:.1f} KB)",
        flush=True,
    )


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)

    mega_list = parse_mega_list()
    unmapped = [entry["id"] for entry in mega_list if entry["id"] not in MEGA_PID_MAP]
    if unmapped:
        raise RuntimeError(f"Unmapped MEGA_LIST IDs: {unmapped}")

    mega_entries = [(entry["id"], MEGA_PID_MAP[entry["id"]]) for entry in mega_list]
    print(f"[1/2] Building mega sprite sheets ({len(mega_entries)} entries, 8x7)...", flush=True)
    build_sheet("mega_normal", mega_entries, shiny=False, cols=8, rows=7, tile=64)
    build_sheet("mega_shiny", mega_entries, shiny=True, cols=8, rows=7, tile=64)

    print(f"[2/2] Building special form sprite sheets ({len(SPECIAL_FORM_ENTRIES)} entries, 6x3)...", flush=True)
    if len(SPECIAL_FORM_ENTRIES) != 18:
        raise RuntimeError(f"Expected 18 special form entries, got {len(SPECIAL_FORM_ENTRIES)}")
    build_sheet("forms_normal", SPECIAL_FORM_ENTRIES, shiny=False, cols=6, rows=3, tile=64)
    build_sheet("forms_shiny", SPECIAL_FORM_ENTRIES, shiny=True, cols=6, rows=3, tile=64)

    print("DONE! All 4 extra sprite sheets built and verified non-empty.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr, flush=True)
        sys.exit(1)
