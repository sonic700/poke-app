"""Smart center-top crop & compress all 33 new v3.6.0 portraits to 360x480 RGB JPG (q=82)."""
from pathlib import Path
from PIL import Image

ARTIFACT_DIR = Path(r"C:\Users\hsy\.gemini\antigravity\brain\67f2f4b3-4752-4159-b2bf-ba0e761e709b")
OUT_DIR = Path(r"h:\git\agy\poke-app\public\portraits")

TARGET_W, TARGET_H = 360, 480
TARGET_RATIO = TARGET_W / TARGET_H  # 0.75 (3:4)

MAPPING = {
    # 10 new female legends (Elite Four & Heroines)
    "kanto_e4_lorelei": "crimson_conservatory_ssr_portrait_1798727332188.jpg",
    "johto_e4_karen": "ssr_moonlit_gacha_portrait_v2_1798727352726.jpg",
    "hoenn_hero_may": "ssr_idol_girl_portrait_1798727331824.jpg",
    "hoenn_e4_phoebe": "ssr_tropical_character_portrait_1798727330939.jpg",
    "hoenn_zinnia": "anime_gacha_ssr_adventurer_portrait_1798727343785.jpg",
    "sinnoh_hero_dawn": "ssr_winter_idol_portrait_v2_1798727353910.jpg",
    "unova_e4_caitlin": "gacha_ssr_princess_portrait_1798727334320.jpg",
    "unova_hero_hilda": "ssr_sporty_ponytail_girl_1798727355622.jpg",
    "unova_hero_rosa": "sunny_idol_ssr_portrait_1798727335673.jpg",
    "kalos_hero_serena": "parisian_ssr_anime_girl_1798727391083.jpg",
    # 23 Lv.3 Bond Alt Outfits
    "kanto_g2_alt": "seaside_ssr_character_1798727338644.jpg",
    "kanto_g4_alt": "kyoto_sakura_furisode_ssr_1798727365279.jpg",
    "kanto_g6_alt": "ssr_cosmic_observatory_portrait_1798727375377.jpg",
    "johto_g3_alt": "pink_patisserie_ssr_portrait_1798727389262.jpg",
    "johto_g6_alt": "coastal_lighthouse_ssr_portrait_1798727366465.jpg",
    "johto_g8_alt": "dragon_gala_ssr_portrait_1798727374541.jpg",
    "hoenn_g1_alt": "scholar_anime_ssr_portrait_1798727370789.jpg",
    "hoenn_g4_alt": "crimson_yukata_ssr_portrait_1798727391380.jpg",
    "hoenn_g6_alt": "ssr_sky_maiden_portrait_1798727497319.jpg",
    "sinnoh_g2_alt": "ssr_spring_meadow_portrait_1798727366715.jpg",
    "sinnoh_g3_alt": "sakura_dojo_gacha_ssr_portrait_1798727390324.jpg",
    "sinnoh_g5_alt": "opera_diva_masquerade_ssr_1798727391205.jpg",
    "sinnoh_g7_alt": "winter_gacha_ssr_portrait_1798727385582.jpg",
    "sinnoh_league_alt": "champion_ssr_gala_portrait_1798727396648.jpg",
    "unova_g2_alt": "ssr_cafe_owner_portrait_1798727385025.jpg",
    "unova_g4_alt": "ssr_diva_portrait_1798727387021.jpg",
    "unova_g6_alt": "ssr_summer_girl_portrait_1798727390570.jpg",
    "unova_league_alt": "ssr_starlight_princess_portrait_1798727485884.jpg",
    "kalos_g1_alt": "parisian_botanical_ssr_portrait_1798727399263.jpg",
    "kalos_g3_alt": "ssr_seaside_skater_portrait_1798727401954.jpg",
    "kalos_g6_alt": "gacha_ssr_fashion_designer_1798727397500.jpg",
    "kalos_g7_alt": "astral_gacha_ssr_portrait_1798727408706.jpg",
    "kalos_league_alt": "ssr_movie_star_portrait_1798727404046.jpg",
}


def crop_3_4(im: Image.Image) -> Image.Image:
    im = im.convert("RGB")
    w, h = im.size
    ratio = w / h
    if abs(ratio - TARGET_RATIO) < 0.01:
        cropped = im
    elif ratio > TARGET_RATIO:
        new_w = int(round(h * TARGET_RATIO))
        left = (w - new_w) // 2
        cropped = im.crop((left, 0, left + new_w, h))
    else:
        new_h = int(round(w / TARGET_RATIO))
        # Center-top bias to preserve head/face framing
        top = int(round((h - new_h) * 0.2))
        cropped = im.crop((0, top, w, top + new_h))
    return cropped.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for key, src_name in MAPPING.items():
        src = ARTIFACT_DIR / src_name
        if not src.exists():
            raise FileNotFoundError(f"Missing source image for {key}: {src}")
        out = OUT_DIR / f"{key}.jpg"
        with Image.open(src) as im:
            res = crop_3_4(im)
            res.save(out, format="JPEG", quality=82, optimize=True)
        print(f"OK {key:20s} -> {out.stat().st_size:6d} B")

    all_jpgs = sorted(OUT_DIR.glob("*.jpg"))
    total_bytes = sum(p.stat().st_size for p in all_jpgs)
    bad = []
    for p in all_jpgs:
        with Image.open(p) as im:
            if im.format != "JPEG" or im.mode != "RGB" or im.size != (TARGET_W, TARGET_H):
                bad.append((p.name, im.format, im.mode, im.size))
    print(f"\nTOTAL_PORTRAITS={len(all_jpgs)} TOTAL_MB={total_bytes / 1048576:.2f} BAD={len(bad)}")
    if bad:
        raise RuntimeError(f"Bad portrait files: {bad}")
    if len(all_jpgs) != 60:
        raise RuntimeError(f"Expected 60 portraits, found {len(all_jpgs)}")


if __name__ == "__main__":
    main()
