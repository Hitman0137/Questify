#!/usr/bin/env python3
"""Deterministic pixel-art asset preparation pipeline for Questify."""

import argparse
import json
import math
import os
import random
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

# ---------------------------------------------------------------------------
# W1 Palette (16 sprite colours + 3 heart-only colours)
# ---------------------------------------------------------------------------
W1_SPRITE_PALETTE: Dict[str, str] = {
    "outline": "#1B1F1A",
    "dark_olive": "#2F3A25",
    "olive": "#4F5E32",
    "light_olive": "#7C8C4A",
    "sand": "#C9B77A",
    "cream": "#EFE6C0",
    "orange": "#E8742A",
    "light_orange": "#F5A04A",
    "dark_orange": "#A8481B",
    "steel_dark": "#3A4048",
    "steel": "#6B7480",
    "steel_light": "#A5AEB8",
    "skin": "#E0A97A",
    "skin_shade": "#B87C55",
    "visor_cyan": "#5FD3E8",
    "white": "#FFFFFF",
}

W1_HEART_EXTRA: Dict[str, str] = {
    "red": "#D9344A",
    "dark_red": "#8E1F34",
    "highlight": "#FF8FA3",
}


def hex_to_rgb(h: str) -> Tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def rgb_to_lab_array(rgb: np.ndarray) -> np.ndarray:
    """Convert uint8 RGB array (..., 3) to CIE Lab (float64)."""
    srgb = rgb.astype(np.float64) / 255.0
    mask = srgb <= 0.04045
    lin = np.where(mask, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    r, g, b = lin[..., 0], lin[..., 1], lin[..., 2]
    x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
    y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b) / 1.00000
    z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883

    def f(t: np.ndarray) -> np.ndarray:
        return np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16.0 / 116.0)

    fx, fy, fz = f(x), f(y), f(z)
    L = 116.0 * fy - 16.0
    a = 500.0 * (fx - fy)
    b_val = 200.0 * (fy - fz)
    return np.stack([L, a, b_val], axis=-1)


def snap_to_palette_lab(rgba: np.ndarray, palette_rgb: np.ndarray) -> np.ndarray:
    """Snap opaque pixels (alpha == 255) to nearest palette colour in CIE Lab."""
    out = rgba.copy()
    mask = out[..., 3] == 255
    if not np.any(mask):
        return out
    px_lab = rgb_to_lab_array(out[mask, :3])
    pal_lab = rgb_to_lab_array(palette_rgb)
    # (N, 1, 3) - (1, P, 3)
    dists = np.sum((px_lab[:, None, :] - pal_lab[None, :, :]) ** 2, axis=-1)
    nearest_idx = np.argmin(dists, axis=-1)
    out[mask, :3] = palette_rgb[nearest_idx]
    return out


def cleanup_pixel_grid(rgba: np.ndarray, outline_rgb: Tuple[int, int, int]) -> np.ndarray:
    """Cleanup pass: fill 1px holes, remove isolated single pixels, ensure 1px outline where missing."""
    h, w = rgba.shape[:2]
    out = rgba.copy()
    alpha = out[..., 3] == 255
    rgb = out[..., :3].copy()

    # 1. Fill 1px transparent holes surrounded by 4 opaque 4-neighbors
    padded_a = np.pad(alpha, 1, mode="constant", constant_values=False)
    holes = (
        (~alpha)
        & padded_a[:-2, 1:-1]
        & padded_a[2:, 1:-1]
        & padded_a[1:-1, :-2]
        & padded_a[1:-1, 2:]
    )
    ys, xs = np.where(holes)
    for y, x in zip(ys, xs):
        nbrs = [tuple(rgb[y - 1, x]), tuple(rgb[y + 1, x]), tuple(rgb[y, x - 1]), tuple(rgb[y, x + 1])]
        best = max(set(nbrs), key=nbrs.count)
        rgb[y, x] = best
        alpha[y, x] = True

    # 2. Replace isolated single pixels where all 4-neighbors differ and >= 3 agree
    rgb_next = rgb.copy()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if not alpha[y, x]:
                continue
            cur = tuple(rgb[y, x])
            nbr_coords = [(y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)]
            if not all(alpha[ny, nx] for ny, nx in nbr_coords):
                continue
            nbrs = [tuple(rgb[ny, nx]) for ny, nx in nbr_coords]
            if cur in nbrs:
                continue
            best = max(set(nbrs), key=nbrs.count)
            if nbrs.count(best) >= 3:
                rgb_next[y, x] = best
    rgb = rgb_next

    # 3. Add 1px outline where opaque non-outline, non-bright-FX pixel touches transparency
    # (Skip bright orange/white/cyan FX pixels so sparks/flashes don't get boxed in)
    fx_colors = {
        hex_to_rgb("#E8742A"),
        hex_to_rgb("#F5A04A"),
        hex_to_rgb("#FFFFFF"),
        hex_to_rgb("#5FD3E8"),
        hex_to_rgb("#EFE6C0"),
    }
    add_outline = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if alpha[y, x]:
                continue
            # Check 4-neighbors
            touches_body = False
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if alpha[ny, nx]:
                    c = tuple(rgb[ny, nx])
                    if c != outline_rgb and c not in fx_colors:
                        touches_body = True
                        break
            if touches_body:
                add_outline.append((y, x))
    for y, x in add_outline:
        alpha[y, x] = True
        rgb[y, x] = outline_rgb

    out[..., :3] = np.where(alpha[..., None], rgb, 0)
    out[..., 3] = np.where(alpha, 255, 0)
    return out


def remove_bg_and_fringe(rgba: np.ndarray, alpha_thresh: int = 128) -> np.ndarray:
    """Convert semi-transparent AI sheet to hard 0/255 alpha and strip 1px fringe."""
    out = rgba.copy()
    a = out[..., 3]
    # Hard alpha threshold
    mask = a >= alpha_thresh
    # Strip isolated 1px semi-transparent fringe specks (4-neighbors all transparent)
    padded = np.pad(mask, 1, mode="constant", constant_values=False)
    nbr_count = (
        padded[:-2, 1:-1].astype(int)
        + padded[2:, 1:-1].astype(int)
        + padded[1:-1, :-2].astype(int)
        + padded[1:-1, 2:].astype(int)
    )
    mask = mask & (nbr_count > 0)
    out[..., 3] = np.where(mask, 255, 0)
    out[~mask, :3] = 0
    return out


def split_segment_by_minima(col_ink: np.ndarray, start: int, end: int, n_parts: int) -> List[Tuple[int, int]]:
    """Split a wide contiguous segment [start, end] into n_parts at local minima of col_ink."""
    if n_parts <= 1:
        return [(start, end)]
    cuts = [start]
    total_w = end - start + 1
    for i in range(1, n_parts):
        approx = start + int(round(i * total_w / n_parts))
        win = max(6, total_w // (n_parts * 4))
        lo = max(cuts[-1] + 10, approx - win)
        hi = min(end - 10, approx + win)
        if lo >= hi:
            cut = approx
        else:
            local = col_ink[lo : hi + 1]
            cut = lo + int(np.argmin(local))
        cuts.append(cut)
    cuts.append(end + 1)
    return [(cuts[i], cuts[i + 1] - 1) for i in range(n_parts)]


def slice_character_frames(
    rgba_crop: np.ndarray, expected_count: int, alpha_thresh: int = 128
) -> List[Tuple[int, int]]:
    """Detect frame X-segments from a cropped sprite row (watermark already excluded)."""
    a = rgba_crop[..., 3] > alpha_thresh
    col_ink = a.sum(axis=0)
    col_has = col_ink > 0

    segs: List[Tuple[int, int]] = []
    in_seg = False
    start = 0
    for x in range(len(col_has)):
        if col_has[x] and not in_seg:
            in_seg = True
            start = x
        elif not col_has[x] and in_seg:
            in_seg = False
            if x - start > 3:
                segs.append((start, x - 1))
    if in_seg and len(col_has) - start > 3:
        segs.append((start, len(col_has) - 1))

    if len(segs) == expected_count:
        return segs

    # Iteratively split widest segment into 2 at its deepest ink valley until expected_count
    while len(segs) < expected_count:
        idx = max(range(len(segs)), key=lambda i: segs[i][1] - segs[i][0] + 1)
        s, e = segs[idx]
        w = e - s + 1
        margin = min(35, max(12, w // 4))
        lo = s + margin
        hi = e - margin
        if lo >= hi:
            cut = (s + e) // 2
        else:
            cut = lo + int(np.argmin(col_ink[lo : hi + 1]))
        segs = segs[:idx] + [(s, cut - 1), (cut, e)] + segs[idx + 1 :]
    return segs


def save_png(im: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, format="PNG", optimize=False, compress_level=6)


def make_labeled_sheet(frames: List[np.ndarray], out_path: Path, scale: int = 3) -> None:
    """Write _prep/<file>_labeled.png with frames numbered at 3x nearest neighbour."""
    if not frames:
        return
    pad = 8
    max_h = max(f.shape[0] for f in frames)
    total_w = sum(f.shape[1] + pad for f in frames) + pad
    canvas = Image.new("RGBA", (total_w, max_h + 20), (32, 36, 42, 255))
    draw = ImageDraw.Draw(canvas)
    x_cur = pad
    for idx, f in enumerate(frames):
        fh, fw = f.shape[:2]
        im_f = Image.fromarray(f, "RGBA")
        y_pos = 16 + (max_h - fh)
        canvas.paste(im_f, (x_cur, y_pos), im_f)
        draw.rectangle([x_cur, y_pos, x_cur + fw - 1, y_pos + fh - 1], outline=(95, 211, 232, 180))
        draw.text((x_cur, 2), str(idx), fill=(255, 255, 255, 255))
        x_cur += fw + pad
    scaled = canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST)
    save_png(scaled, out_path)


def make_before_after_strip(
    raw_frames: List[np.ndarray], final_frames: List[np.ndarray], out_path: Path, scale: int = 3
) -> None:
    """Write 3x before/after comparison strip to _prep."""
    n = min(len(raw_frames), len(final_frames))
    if n == 0:
        return
    cell_w = max(max(f.shape[1] for f in raw_frames), max(f.shape[1] for f in final_frames)) + 4
    raw_h = max(f.shape[0] for f in raw_frames) + 4
    fin_h = max(f.shape[0] for f in final_frames) + 4
    canvas = Image.new("RGBA", (n * cell_w, raw_h + fin_h + 4), (40, 44, 52, 255))
    for i in range(n):
        rf = Image.fromarray(raw_frames[i], "RGBA")
        ff = Image.fromarray(final_frames[i], "RGBA")
        canvas.paste(rf, (i * cell_w + (cell_w - rf.width) // 2, raw_h - rf.height), rf)
        canvas.paste(ff, (i * cell_w + (cell_w - ff.width) // 2, raw_h + 4 + fin_h - ff.height), ff)
    scaled = canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST)
    save_png(scaled, out_path)


def save_anim_gif(frames: List[Image.Image], out_path: Path, scale: int = 4, fps: int = 10) -> None:
    """Save animated GIF at 4x nearest neighbour and 10 fps."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    scaled_frames = []
    for f in frames:
        bg = Image.new("RGBA", f.size, (27, 31, 26, 255))
        comp = Image.alpha_composite(bg, f)
        big = comp.resize((f.width * scale, f.height * scale), Image.Resampling.NEAREST).convert("P", palette=Image.Palette.ADAPTIVE)
        scaled_frames.append(big)
    duration_ms = int(round(1000 / fps))
    scaled_frames[0].save(
        out_path,
        save_all=True,
        append_images=scaled_frames[1:],
        duration=duration_ms,
        loop=0,
    )


def process_character(
    ref_path: Path,
    out_path: Path,
    sidecar_path: Path,
    prep_dir: Path,
    layout: Dict[str, int],
    nominal_h: int,
    palette_rgb: np.ndarray,
    outline_rgb: Tuple[int, int, int],
    char_key: str,
) -> dict:
    """Process one character sprite sheet end-to-end."""
    raw_im = Image.open(ref_path).convert("RGBA")
    raw_arr = np.array(raw_im)
    # Exclude watermark region (y >= 550)
    row_arr = raw_arr[:550, :, :].copy()
    total_frames = sum(layout.values())

    segs = slice_character_frames(row_arr, total_frames, alpha_thresh=128)
    assert len(segs) == total_frames, f"{char_key}: expected {total_frames} frames, got {len(segs)}"

    # Extract tight frame arrays
    raw_frames: List[np.ndarray] = []
    for s, e in segs:
        sub = row_arr[:, s : e + 1, :]
        ys = np.where((sub[..., 3] > 16).any(axis=1))[0]
        y0, y1 = int(ys.min()), int(ys.max())
        raw_frames.append(sub[y0 : y1 + 1, :, :].copy())

    make_labeled_sheet(raw_frames, prep_dir / f"{out_path.stem}_labeled.png", scale=3)

    # Measure median standing height (from idle frames)
    idle_count = layout["idle"]
    idle_heights = [raw_frames[i].shape[0] for i in range(idle_count)]
    median_h = float(np.median(idle_heights))

    # Determine integer scale factor
    if 0.7 * nominal_h <= median_h <= 1.3 * nominal_h:
        scale_factor = 1.0
        scale_desc = "1:1 natural (area+cleanup)"
    else:
        best_div = max(1, int(round(median_h / nominal_h)))
        scale_factor = 1.0 / best_div
        scale_desc = f"1/{best_div}x area+cleanup"

    # Resample, clean alpha, snap to palette, cleanup grid
    proc_frames: List[np.ndarray] = []
    for rf in raw_frames:
        fh, fw = rf.shape[:2]
        if scale_factor < 1.0:
            tw = max(1, int(round(fw * scale_factor)))
            th = max(1, int(round(fh * scale_factor)))
            im_r = Image.fromarray(rf, "RGBA").resize((tw, th), Image.Resampling.BOX)
            arr_r = np.array(im_r)
        else:
            arr_r = rf.copy()
        arr_clean = remove_bg_and_fringe(arr_r, alpha_thresh=112)
        arr_pal = snap_to_palette_lab(arr_clean, palette_rgb)
        arr_grid = cleanup_pixel_grid(arr_pal, outline_rgb)
        # Trim empty border after cleanup
        ys = np.where((arr_grid[..., 3] == 255).any(axis=1))[0]
        xs = np.where((arr_grid[..., 3] == 255).any(axis=0))[0]
        proc_frames.append(arr_grid[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1, :])

    # Determine cell size: smallest multiple of 16 fitting widest/tallest frame + 2px margin
    max_fw = max(f.shape[1] for f in proc_frames)
    max_fh = max(f.shape[0] for f in proc_frames)
    cell_w = int(math.ceil((max_fw + 2) / 16.0) * 16)
    cell_h = int(math.ceil((max_fh + 6) / 16.0) * 16)
    baseline_y = cell_h - (6 if cell_h >= 96 else 4)
    pivot_x = cell_w // 2

    # Anchor frames into cells
    scaled_median_h = median_h * scale_factor
    cells: List[Image.Image] = []
    idle_centroids_x: List[float] = []

    for idx, pf in enumerate(proc_frames):
        fh, fw = pf.shape[:2]
        cell = np.zeros((cell_h, cell_w, 4), dtype=np.uint8)
        is_lying = fh < 0.65 * scaled_median_h

        if is_lying:
            dx = pivot_x - (fw // 2)
        else:
            # Centroid of lower half
            lower = pf[fh // 2 :, :, 3] == 255
            ys_l, xs_l = np.where(lower)
            cx = float(xs_l.mean()) if len(xs_l) > 0 else fw / 2.0
            dx = int(round(pivot_x - cx))
            if idx < idle_count:
                idle_centroids_x.append(dx + cx)

        dy = baseline_y - fh
        # Clamp inside cell
        dx = max(0, min(cell_w - fw, dx))
        dy = max(0, min(cell_h - fh, dy))
        cell[dy : dy + fh, dx : dx + fw] = pf
        cells.append(Image.fromarray(cell, "RGBA"))

    # Horizontal jitter between consecutive idle frames
    if len(idle_centroids_x) >= 2:
        jitter = max(abs(idle_centroids_x[i + 1] - idle_centroids_x[i]) for i in range(len(idle_centroids_x) - 1))
    else:
        jitter = 0.0

    # Assemble 1-row sprite sheet
    sheet = Image.new("RGBA", (cell_w * total_frames, cell_h), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        sheet.paste(c, (i * cell_w, 0))
    save_png(sheet, out_path)

    # Before/after strip & GIFs
    make_before_after_strip(raw_frames, [np.array(c) for c in cells], prep_dir / f"{out_path.stem}_before_after.png", scale=3)

    anims_meta = {}
    cur = 0
    for anim_name, count in layout.items():
        anims_meta[anim_name] = {"start": cur, "count": count}
        save_anim_gif(cells[cur : cur + count], prep_dir / "gif" / f"{char_key}_{anim_name}.gif", scale=4, fps=10)
        cur += count

    sidecar = {
        "file": out_path.name,
        "frameWidth": cell_w,
        "frameHeight": cell_h,
        "frameCount": total_frames,
        "pivot": {"x": pivot_x, "y": baseline_y},
        "fps": 10,
        "layoutStatus": "UNVERIFIED",
        "animations": anims_meta,
    }
    sidecar_path.parent.mkdir(parents=True, exist_ok=True)
    sidecar_path.write_text(json.dumps(sidecar, indent=2) + "\n", encoding="utf-8")

    return {
        "path": str(out_path.as_posix()),
        "width": sheet.width,
        "height": sheet.height,
        "frames": total_frames,
        "cellWidth": cell_w,
        "cellHeight": cell_h,
        "pivot": {"x": pivot_x, "y": baseline_y},
        "jitterPx": round(jitter, 2),
        "pathTaken": scale_desc,
        "layoutStatus": "UNVERIFIED",
        "sidecar": str(sidecar_path.as_posix()),
        "idleFrame": cells[0],
    }


def draw_ground_assets(assets_dir: Path, manifest_dir: Path) -> Tuple[Image.Image, List[dict]]:
    """Draw 32x32 tileable ground tile and 480x70 ground band in W1 palette."""
    C = {k: hex_to_rgb(v) for k, v in W1_SPRITE_PALETTE.items()}
    rng = random.Random(101)

    # 32x32 tileable ground tile (rows 0-31 of the band -> y=200..231)
    tile = Image.new("RGBA", (32, 32), C["olive"] + (255,))
    px = tile.load()

    # Row 0: 1px outline #1B1F1A (flat walking line at y=200)
    for x in range(32):
        px[x, 0] = C["outline"] + (255,)

    # Rows 1-3: sand #C9B77A with cream #EFE6C0 highlight on row 1
    for x in range(32):
        px[x, 1] = (C["cream"] if (x % 5 != 0) else C["sand"]) + (255,)
        px[x, 2] = C["sand"] + (255,)
        px[x, 3] = (C["sand"] if (x % 7 != 3) else C["light_olive"]) + (255,)

    # Row 4: dark_olive shadow seam under sand lip
    for x in range(32):
        px[x, 4] = C["dark_olive"] + (255,)

    # Rows 5-31: olive strata, light_olive moss patches, dark_olive deep layers
    for y in range(5, 32):
        base = C["olive"] if y < 19 else C["dark_olive"]
        for x in range(32):
            px[x, y] = base + (255,)

    # Horizontal strata bands & moss patches (wrapping mod 32)
    for mx, my, mw in ((2, 6, 6), (16, 7, 5), (25, 11, 5), (9, 14, 6)):
        for dx in range(mw):
            px[(mx + dx) % 32, my] = C["light_olive"] + (255,)
            if dx < mw - 1:
                px[(mx + dx) % 32, my + 1] = C["olive"] + (255,)

    for cx, cy, cw in ((0, 17, 9), (14, 18, 10), (22, 23, 8), (5, 26, 11)):
        for dx in range(cw):
            px[(cx + dx) % 32, cy] = C["dark_olive"] + (255,)

    # Sparse steel pebbles (lit from top-left)
    for sx, sy in ((6, 10), (21, 13), (12, 22), (28, 27)):
        px[sx % 32, sy] = C["steel_light"] + (255,)
        px[(sx + 1) % 32, sy] = C["steel"] + (255,)
        px[sx % 32, sy + 1] = C["steel"] + (255,)
        px[(sx + 1) % 32, sy + 1] = C["outline"] + (255,)

    # Sparse 1px orange circuit-line cracks (Glitch Outpost theme)
    for ox, oy, olen in ((14, 9, 3), (3, 20, 4), (24, 16, 3)):
        for dx in range(olen):
            px[(ox + dx) % 32, oy] = C["orange"] + (255,)
        px[(ox + olen - 1) % 32, oy + 1] = C["orange"] + (255,)

    tile_path = assets_dir / "backgrounds" / "tile_w1_ground.png"
    save_png(tile, tile_path)

    # 480x70 ground band built from 32x32 tile + deeper rows (32..69 -> y=232..269)
    band = Image.new("RGBA", (480, 70), C["dark_olive"] + (255,))
    for tx in range(0, 480, 32):
        band.paste(tile, (tx, 0))

    # Tileable 32x38 deeper earth pattern
    deep = Image.new("RGBA", (32, 38), C["dark_olive"] + (255,))
    dpx = deep.load()
    for y in range(38):
        for x in range(32):
            if (y in (5, 6, 16, 28)) and ((x + y) % 9 < 5):
                dpx[x, y] = C["olive"] + (255,)
            elif rng.random() < 0.04:
                dpx[x, y] = C["olive"] + (255,)
    for sx, sy in ((4, 10), (19, 14), (10, 25), (27, 31)):
        dpx[sx % 32, sy] = C["steel"] + (255,)
        dpx[(sx + 1) % 32, sy] = C["outline"] + (255,)
    for ox, oy, olen in ((8, 19, 3), (22, 8, 2)):
        for dx in range(olen):
            dpx[(ox + dx) % 32, oy] = C["orange"] + (255,)
    for tx in range(0, 480, 32):
        band.paste(deep, (tx, 32))

    band_path = assets_dir / "backgrounds" / "bg_w1_ground.png"
    save_png(band, band_path)

    tile_sc = {"file": "tile_w1_ground.png", "frameWidth": 32, "frameHeight": 32, "frameCount": 1, "fps": 10}
    band_sc = {"file": "bg_w1_ground.png", "frameWidth": 480, "frameHeight": 70, "frameCount": 1, "fps": 10}
    (manifest_dir / "tile_w1_ground.json").write_text(json.dumps(tile_sc, indent=2) + "\n", encoding="utf-8")
    (manifest_dir / "bg_w1_ground.json").write_text(json.dumps(band_sc, indent=2) + "\n", encoding="utf-8")

    meta = [
        {
            "path": "backgrounds/tile_w1_ground.png",
            "width": 32,
            "height": 32,
            "sidecar": "manifest/tile_w1_ground.json",
            "pathTaken": "code-drawn",
        },
        {
            "path": "backgrounds/bg_w1_ground.png",
            "width": 480,
            "height": 70,
            "sidecar": "manifest/bg_w1_ground.json",
            "pathTaken": "code-drawn",
        },
    ]
    return band, meta


def build_base_background(ref_path: Path) -> Image.Image:
    """Crop watermark from bg_w1.png, area-resample to 480x270, quantize <=32 colours, majority filter."""
    im = Image.open(ref_path).convert("RGB")
    cropped = im.crop((0, 0, 1195, 672))
    resized = cropped.resize((480, 270), Image.Resampling.BOX)
    quant = resized.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")

    arr = np.array(quant)
    h, w = arr.shape[:2]
    packed = (arr[..., 0].astype(np.int32) << 16) | (arr[..., 1].astype(np.int32) << 8) | arr[..., 2].astype(np.int32)
    out_packed = packed.copy()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            patch = packed[y - 1 : y + 2, x - 1 : x + 2].ravel()
            vals, counts = np.unique(patch, return_counts=True)
            best_idx = int(np.argmax(counts))
            if counts[best_idx] >= 5 and vals[best_idx] != packed[y, x]:
                out_packed[y, x] = vals[best_idx]
    cleaned = np.stack(
        [(out_packed >> 16) & 0xFF, (out_packed >> 8) & 0xFF, out_packed & 0xFF], axis=-1
    ).astype(np.uint8)
    far_rgba = np.dstack([cleaned, np.full((h, w), 255, dtype=np.uint8)])
    return Image.fromarray(far_rgba, "RGBA")


def shift_background(base_far: Image.Image, shift_s: int) -> Image.Image:
    """Translate scenery UP by shift_s px and add 3px dark contact strip at y=197..199."""
    C_dark = hex_to_rgb(W1_SPRITE_PALETTE["dark_olive"])
    C_out = hex_to_rgb(W1_SPRITE_PALETTE["outline"])
    out = Image.new("RGBA", (480, 270), C_dark + (255,))
    cropped = base_far.crop((0, shift_s, 480, 270))
    out.paste(cropped, (0, 0))
    d = ImageDraw.Draw(out)
    # 3px dark contact strip at join between scenery (above y=200) and ground (y=200..269)
    d.line([0, 197, 479, 197], fill=C_dark + (255,))
    d.line([0, 198, 479, 198], fill=C_dark + (255,))
    d.line([0, 199, 479, 199], fill=C_out + (255,))
    return out


def process_background(ref_path: Path, out_dir: Path, shift_s: int = 56) -> List[dict]:
    """Build shifted bg_w1_far.png and empty transparent mid/near layers."""
    base_far = build_base_background(ref_path)
    far_im = shift_background(base_far, shift_s)
    far_path = out_dir / "bg_w1_far.png"
    save_png(far_im, far_path)

    empty_im = Image.new("RGBA", (480, 270), (0, 0, 0, 0))
    mid_path = out_dir / "bg_w1_mid.png"
    near_path = out_dir / "bg_w1_near.png"
    save_png(empty_im, mid_path)
    save_png(empty_im, near_path)

    return [
        {"path": str(far_path.as_posix()), "width": 480, "height": 270, "pathTaken": f"crop(1195x672)+area+adaptive32+majority+shift({shift_s})"},
        {"path": str(mid_path.as_posix()), "width": 480, "height": 270, "pathTaken": "code-drawn (transparent)"},
        {"path": str(near_path.as_posix()), "width": 480, "height": 270, "pathTaken": "code-drawn (transparent)"},
    ]


# ---------------------------------------------------------------------------
# Code-drawn UI & FX in W1 palette
# ---------------------------------------------------------------------------
def draw_bolt(draw: ImageDraw.ImageDraw, ox: int, oy: int, fill: Tuple[int, int, int], outline: Tuple[int, int, int]) -> None:
    """Draw crisp 7x10 pixel lightning bolt."""
    pts = [
        (ox + 4, oy + 0), (ox + 5, oy + 0),
        (ox + 3, oy + 1), (ox + 4, oy + 1),
        (ox + 2, oy + 2), (ox + 3, oy + 2),
        (ox + 1, oy + 3), (ox + 2, oy + 3), (ox + 3, oy + 3), (ox + 4, oy + 3), (ox + 5, oy + 3),
        (ox + 3, oy + 4), (ox + 4, oy + 4),
        (ox + 2, oy + 5), (ox + 3, oy + 5),
        (ox + 1, oy + 6), (ox + 2, oy + 6),
        (ox + 1, oy + 7),
    ]
    for px, py in pts:
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            draw.point((px + dx, py + dy), fill=outline)
    for px, py in pts:
        draw.point((px, py), fill=fill)


def draw_ui_and_fx(assets_dir: Path, manifest_dir: Path) -> List[dict]:
    """Draw all UI and FX sprites in code using exact W1 palette."""
    C = {k: hex_to_rgb(v) for k, v in W1_SPRITE_PALETTE.items()}
    H = {k: hex_to_rgb(v) for k, v in W1_HEART_EXTRA.items()}
    rng = random.Random(42)
    results = []

    def emit(rel_path: str, im: Image.Image, fw: int, fh: int, count: int) -> None:
        out_p = assets_dir / rel_path
        save_png(im, out_p)
        sc_p = manifest_dir / f"{out_p.stem}.json"
        sc = {"file": out_p.name, "frameWidth": fw, "frameHeight": fh, "frameCount": count, "fps": 10}
        sc_p.write_text(json.dumps(sc, indent=2) + "\n", encoding="utf-8")
        results.append({
            "path": str(out_p.as_posix()),
            "width": im.width,
            "height": im.height,
            "frames": count,
            "cellWidth": fw,
            "cellHeight": fh,
            "sidecar": str(sc_p.as_posix()),
            "pathTaken": "code-drawn",
        })

    # 1. ui_meter.png: 8 frames of 64x16 (512x16)
    meter = Image.new("RGBA", (512, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(meter)
    for f in range(8):
        fx = f * 64
        # Outer 1px outline & steel_dark body
        d.rectangle([fx + 1, 1, fx + 62, 14], fill=C["steel_dark"] + (255,), outline=C["outline"] + (255,))
        d.rectangle([fx + 2, 2, fx + 61, 13], outline=C["steel"] + (255,))
        # Frame 6 & 7: cyan outline; frame 7 shifts outline corners by 1px
        if f >= 6:
            d.rectangle([fx + 1, 1, fx + 62, 14], outline=C["visor_cyan"] + (255,))
            if f == 7:
                for cx, cy in ((fx + 1, 1), (fx + 62, 1), (fx + 1, 14), (fx + 62, 14)):
                    d.point((cx, cy), fill=(0, 0, 0, 0))
                for cx, cy in ((fx + 0, 0), (fx + 63, 0), (fx + 0, 15), (fx + 63, 15)):
                    d.point((cx, cy), fill=C["visor_cyan"] + (255,))
        # Lightning icon on left
        draw_bolt(d, fx + 5, 4, C["orange"] if f > 0 else C["steel_light"], C["outline"])
        # 5 segments (6x8 px, 1px gaps) starting at x = 18
        filled = min(5, f)
        for s in range(5):
            sx = fx + 18 + s * 8
            if s < filled:
                d.rectangle([sx, 4, sx + 5, 11], fill=C["orange"] + (255,))
                d.line([sx, 4, sx + 5, 4], fill=C["light_orange"] + (255,))
                d.line([sx, 11, sx + 5, 11], fill=C["dark_orange"] + (255,))
            else:
                d.rectangle([sx, 4, sx + 5, 11], fill=C["dark_olive"] + (255,))
    emit("ui/ui_meter.png", meter, 64, 16, 8)

    # 2. ui_special_button.png: 3 frames of 64x24 (192x24)
    btn = Image.new("RGBA", (192, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(btn)
    for f in range(3):
        fx = f * 64
        y_off = 2 if f == 2 else 0
        body = C["steel"] if f == 0 else (C["orange"] if f == 1 else C["dark_orange"])
        top = C["steel_light"] if f == 0 else (C["visor_cyan"] if f == 1 else C["orange"])
        bot = C["steel_dark"] if f == 0 else (C["dark_orange"] if f == 1 else C["outline"])
        d.rectangle([fx + 2, 2 + y_off, fx + 61, 21], fill=body + (255,), outline=C["outline"] + (255,))
        d.line([fx + 3, 3 + y_off, fx + 60, 3 + y_off], fill=top + (255,))
        d.line([fx + 3, 20, fx + 60, 20], fill=bot + (255,))
        bolt_c = C["steel_light"] if f == 0 else (C["cream"] if f == 1 else C["light_orange"])
        draw_bolt(d, fx + 29, 8 + y_off, bolt_c, C["outline"])
    emit("ui/ui_special_button.png", btn, 64, 24, 3)

    # 3. ui_question_panel.png: 48x48 (9-slice border 8px)
    panel = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(panel)
    d.rectangle([0, 0, 47, 47], fill=C["steel_dark"] + (255,), outline=C["outline"] + (255,))
    d.rectangle([1, 1, 46, 46], outline=C["steel"] + (255,))
    d.rectangle([7, 7, 40, 40], fill=C["steel_dark"] + (255,), outline=C["outline"] + (255,))
    # Cyan line inside top border
    d.line([10, 3, 37, 3], fill=C["visor_cyan"] + (255,))
    # Orange corner studs
    for sx, sy in ((3, 3), (43, 3), (3, 43), (43, 43)):
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=C["orange"] + (255,))
    emit("ui/ui_question_panel.png", panel, 48, 48, 1)

    # 4. ui_heart.png: 2 frames of 16x16 (32x16)
    heart_mask = [
        "....OOO..OOO....",
        "...ORRRRORRRO...",
        "..ORHHRRORRRRO..",
        ".ORHHRRRRRRRRRO.",
        ".ORHRRRRRRRRRRO.",
        ".ORRRRRRRRRRRRO.",
        ".ORRRRRRRRRDDRO.",
        "..ORRRRRRRDDDO..",
        "...ORRRRRDDDO...",
        "....ORRRDDDO....",
        ".....ORDDDO.....",
        "......ORDO......",
        ".......OO.......",
    ]
    heart = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    for frame in range(2):
        ox = frame * 16
        for ry, row in enumerate(heart_mask):
            for rx, ch in enumerate(row):
                if ch == ".":
                    continue
                if frame == 0:
                    col = {"O": C["outline"], "R": H["red"], "D": H["dark_red"], "H": H["highlight"]}[ch]
                else:
                    col = C["outline"] if ch == "O" else C["dark_olive"]
                heart.putpixel((ox + rx, ry + 1), col + (255,))
    emit("ui/ui_heart.png", heart, 16, 16, 2)

    # 5. fx_special_byte_proj.png: 4 frames of 24x12 (96x12)
    proj = Image.new("RGBA", (96, 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(proj)
    for f in range(4):
        fx = f * 24
        # Trail
        trail_len = 5 + f * 2
        d.line([fx + 14 - trail_len, 5, fx + 14, 5], fill=C["orange"] + (255,))
        d.line([fx + 16 - trail_len, 6, fx + 14, 6], fill=C["light_orange"] + (255,))
        # Semicolon-shaped bullet head on right
        d.rectangle([fx + 15, 2, fx + 19, 6], fill=C["orange"] + (255,), outline=C["outline"] + (255,))
        d.rectangle([fx + 16, 3, fx + 18, 5], fill=C["cream"] + (255,))
        d.polygon([(fx + 17, 7), (fx + 19, 7), (fx + 16, 10), (fx + 15, 10)], fill=C["orange"] + (255,))
    emit("fx/fx_special_byte_proj.png", proj, 24, 12, 4)

    # 6. fx_special_byte_hit.png: 6 frames of 64x64 (384x64)
    hit = Image.new("RGBA", (384, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(hit)
    for f in range(6):
        cx, cy = f * 64 + 32, 32
        if f == 0:
            # Flash star
            d.polygon([(cx, cy - 14), (cx + 4, cy - 4), (cx + 14, cy), (cx + 4, cy + 4), (cx, cy + 14), (cx - 4, cy + 4), (cx - 14, cy), (cx - 4, cy - 4)], fill=C["cream"] + (255,), outline=C["orange"] + (255,))
        elif f == 1:
            # Ring
            d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], outline=C["orange"] + (255,), width=3)
            d.ellipse([cx - 12, cy - 12, cx + 12, cy + 12], outline=C["cream"] + (255,), width=1)
        elif f == 2:
            # Ring + semicolon shards
            d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], outline=C["orange"] + (255,), width=2)
            for ang in range(0, 360, 60):
                rad = math.radians(ang)
                sx, sy = int(round(cx + 22 * math.cos(rad))), int(round(cy + 22 * math.sin(rad)))
                d.rectangle([sx - 1, sy - 2, sx + 1, sy + 1], fill=C["light_orange"] + (255,), outline=C["outline"] + (255,))
        elif f == 3:
            # Shards spread
            for ang in range(0, 360, 45):
                rad = math.radians(ang + 15)
                sx, sy = int(round(cx + 25 * math.cos(rad))), int(round(cy + 25 * math.sin(rad)))
                d.rectangle([sx - 2, sy - 2, sx + 1, sy + 1], fill=C["orange"] + (255,), outline=C["outline"] + (255,))
        elif f == 4:
            # Few dots
            for ang in range(0, 360, 60):
                rad = math.radians(ang + 25)
                sx, sy = int(round(cx + 27 * math.cos(rad))), int(round(cy + 27 * math.sin(rad)))
                d.rectangle([sx, sy, sx + 1, sy + 1], fill=C["light_orange"] + (255,))
        else:
            # Tiny dots
            for ang in range(0, 360, 90):
                rad = math.radians(ang + 40)
                sx, sy = int(round(cx + 29 * math.cos(rad))), int(round(cy + 29 * math.sin(rad)))
                d.point((sx, sy), fill=C["dark_orange"] + (255,))
    emit("fx/fx_special_byte_hit.png", hit, 64, 64, 6)

    # 7. fx_hit_spark.png: 4 frames of 32x32 (128x32)
    spark = Image.new("RGBA", (128, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(spark)
    for f in range(4):
        cx, cy = f * 32 + 16, 16
        r = [6, 11, 13, 14][f]
        if f < 2:
            d.polygon([(cx, cy - r), (cx + 2, cy - 2), (cx + r, cy), (cx + 2, cy + 2), (cx, cy + r), (cx - 2, cy + 2), (cx - r, cy), (cx - 2, cy - 2)], fill=C["cream"] + (255,), outline=C["orange"] + (255,))
        else:
            for ang in range(0, 360, 45):
                rad = math.radians(ang)
                sx, sy = int(round(cx + r * math.cos(rad))), int(round(cy + r * math.sin(rad)))
                sz = 1 if f == 2 else 0
                d.rectangle([sx, sy, sx + sz, sy + sz], fill=C["light_orange"] + (255,))
    emit("fx/fx_hit_spark.png", spark, 32, 32, 4)

    # 8. fx_smoke_puff.png: 4 frames of 32x32 (128x32, bottom-centre)
    smoke = Image.new("RGBA", (128, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(smoke)
    for f in range(4):
        cx, by = f * 32 + 16, 28
        blobs = 3 + f
        for b in range(blobs):
            bx = cx + rng.randint(-5 - f * 2, 5 + f * 2)
            ry = by - 5 - rng.randint(0, 6 + f * 3)
            rad = max(2, 6 - f)
            col = C["sand"] if f < 2 else C["steel_light"]
            d.ellipse([bx - rad, ry - rad, bx + rad, ry + rad], fill=col + (255,), outline=C["outline"] + (255,))
    emit("fx/fx_smoke_puff.png", smoke, 32, 32, 4)

    # 9. fx_shockwave.png: 4 frames of 64x32 (256x32)
    wave = Image.new("RGBA", (256, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(wave)
    for f in range(4):
        cx, cy = f * 64 + 32, 18
        rx = 10 + f * 6
        ry = 4 + f * 2
        col = C["cream"] if f == 0 else (C["light_orange"] if f == 1 else (C["orange"] if f == 2 else C["dark_orange"]))
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], outline=C["outline"] + (255,), width=3)
        d.ellipse([cx - rx + 1, cy - ry + 1, cx + rx - 1, cy + ry - 1], outline=col + (255,), width=1)
    emit("fx/fx_shockwave.png", wave, 64, 32, 4)

    return results


def build_preview_html(assets_dir: Path, char_sidecars: List[dict], ui_sidecars: List[dict]) -> None:
    """Write standalone file:// preview.html in _prep/."""
    embedded = {
        "characters": char_sidecars,
        "ui": ui_sidecars,
    }
    data_json = json.dumps(embedded, indent=2)
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Questify World 1 Asset Preview</title>
<style>
  body {{ background: #181c20; color: #efe6c0; font-family: monospace; margin: 16px; }}
  .tabs {{ display: flex; gap: 8px; margin-bottom: 12px; }}
  button {{ background: #3a4048; color: #efe6c0; border: 1px solid #6b7480; padding: 6px 10px; cursor: pointer; font-family: monospace; }}
  button.active {{ background: #e8742a; color: #1b1f1a; font-weight: bold; }}
  .card {{ border: 1px solid #3a4048; padding: 12px; margin-bottom: 16px; background: #20252a; }}
  canvas {{ image-rendering: pixelated; border: 1px solid #6b7480; display: block; margin: 8px 0; }}
  .controls {{ display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px; }}
  .bg-checker {{ background-image: linear-gradient(45deg, #2a2f36 25%, transparent 25%), linear-gradient(-45deg, #2a2f36 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a2f36 75%), linear-gradient(-45deg, transparent 75%, #2a2f36 75%); background-size: 16px 16px; background-position: 0 0, 0 8px, 8px -8px, -8px 0px; }}
</style>
</head>
<body>
<h2>Questify — World 1 Asset Preview</h2>
<div class="tabs">
  <button id="tab-chars" class="active" onclick="showTab('chars')">Characters</button>
  <button id="tab-scene" onclick="showTab('scene')">Scene (480x270)</button>
</div>
<div id="view-chars"></div>
<div id="view-scene" style="display:none">
  <div class="card">
    <div class="controls">
      <button id="scene-walk-btn" onclick="toggleWalkAll()">Walk all: OFF</button>
      <button id="scene-shadow-btn" class="active" onclick="toggleShadows()">Shadows: ON</button>
      <button id="scene-scroll-btn" onclick="toggleGroundScroll()">Ground scroll: OFF</button>
      <span id="scene-info">Ground band y=200..269 (all feet on y=200)</span>
    </div>
    <canvas id="scene-canvas" width="960" height="540"></canvas>
    <div>Hero (left), Slime, Bug &amp; Golem (right) with feet on y=200 of 480x270 stage (2x). SpecialMeter &amp; Heart below.</div>
  </div>
</div>
<script>
const DATA = {data_json};
const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const bgImg = new Image(); bgImg.src = '../backgrounds/bg_w1_far.png';
const groundImg = new Image(); groundImg.src = '../backgrounds/bg_w1_ground.png';
const meterImg = new Image(); meterImg.src = '../ui/ui_meter.png';
const heartImg = new Image(); heartImg.src = '../ui/ui_heart.png';

function showTab(name) {{
  document.getElementById('view-chars').style.display = name === 'chars' ? 'block' : 'none';
  document.getElementById('view-scene').style.display = name === 'scene' ? 'block' : 'none';
  document.getElementById('tab-chars').classList.toggle('active', name === 'chars');
  document.getElementById('tab-scene').classList.toggle('active', name === 'scene');
}}

// Code-driven movement step for enemies/boss (whole-pixel offsets, facing LEFT)
const MOVE_PROFILES = {{
  'enemy_w1_nan_slime.png': {{
    baseSpeed: 33.3,
    step: (state, speedMult) => {{
      const hopY = [0, -3, -5, -3, 0, 0];
      const hopDx = [-4, -4, -4, -4, -4, 0];
      const phase = state.step % 6;
      state.x += hopDx[phase] * speedMult;
      state.yOff = hopY[phase];
      state.forceIdle0 = (phase === 5);
      state.shake = 0;
    }}
  }},
  'enemy_w1_typo_bug.png': {{
    baseSpeed: 66.7,
    step: (state, speedMult) => {{
      state.x -= 6.67 * speedMult;
      state.yOff = (state.step % 2 === 1) ? -1 : 0;
      state.forceIdle0 = false;
      state.shake = 0;
    }}
  }},
  'boss_w1_syntax_golem.png': {{
    baseSpeed: 16.7,
    step: (state, speedMult) => {{
      const phase = state.step % 6;
      state.x -= 1.67 * speedMult;
      state.yOff = (phase === 5) ? 1 : 0;
      state.forceIdle0 = false;
      if (phase === 5) state.shakeTimer = 2;
      state.shake = state.shakeTimer > 0 ? 1 : 0;
      if (state.shakeTimer > 0) state.shakeTimer--;
    }}
  }}
}};

const charContainer = document.getElementById('view-chars');
const charStates = [];

DATA.characters.forEach((sc) => {{
  const card = document.createElement('div');
  card.className = 'card';
  const animNames = Object.keys(sc.animations);
  let curAnim = animNames[0];
  let moveMode = false;
  let speedMult = 1.0;
  let frame = 0;
  let playing = !reducedMotion;
  let fps = sc.fps || 10;
  let bgMode = 'dark';
  const moveState = {{ x: 400, yOff: 0, step: 0, forceIdle0: false, shake: 0, shakeTimer: 0 }};
  const hasMove = Object.prototype.hasOwnProperty.call(MOVE_PROFILES, sc.file);

  const title = document.createElement('div');
  title.textContent = `${{sc.file}} (${{sc.frameWidth}}x${{sc.frameHeight}}, ${{sc.frameCount}} frames, status: ${{sc.layoutStatus}})`;
  card.appendChild(title);

  const ctrl = document.createElement('div');
  ctrl.className = 'controls';
  animNames.forEach(an => {{
    const b = document.createElement('button');
    b.textContent = an;
    b.onclick = () => {{ curAnim = an; moveMode = false; frame = 0; updateCanvasSize(); }};
    ctrl.appendChild(b);
  }});
  if (hasMove) {{
    const moveBtn = document.createElement('button');
    moveBtn.textContent = 'Move';
    moveBtn.onclick = () => {{
      moveMode = !moveMode;
      curAnim = 'idle';
      moveState.x = 400;
      moveState.step = 0;
      moveState.shakeTimer = 0;
      moveBtn.classList.toggle('active', moveMode);
      updateCanvasSize();
    }};
    ctrl.appendChild(moveBtn);

    const spdSlider = document.createElement('input');
    spdSlider.type = 'range'; spdSlider.min = 0.5; spdSlider.max = 2.0; spdSlider.step = 0.1; spdSlider.value = 1.0;
    const spdLbl = document.createElement('span');
    const updateSpd = () => {{
      const pxs = Math.round(MOVE_PROFILES[sc.file].baseSpeed * speedMult * (fps / 10));
      spdLbl.textContent = `Speed: ${{pxs}} px/s`;
    }};
    spdSlider.oninput = () => {{ speedMult = Number(spdSlider.value); updateSpd(); }};
    updateSpd();
    ctrl.appendChild(spdSlider); ctrl.appendChild(spdLbl);
  }}

  const playBtn = document.createElement('button');
  playBtn.textContent = playing ? 'Pause' : 'Play';
  playBtn.onclick = () => {{ playing = !playing; playBtn.textContent = playing ? 'Pause' : 'Play'; }};
  ctrl.appendChild(playBtn);

  const fpsSlider = document.createElement('input');
  fpsSlider.type = 'range'; fpsSlider.min = 4; fpsSlider.max = 12; fpsSlider.value = fps;
  const fpsLbl = document.createElement('span'); fpsLbl.textContent = `FPS: ${{fps}}`;
  fpsSlider.oninput = () => {{ fps = Number(fpsSlider.value); fpsLbl.textContent = `FPS: ${{fps}}`; }};
  ctrl.appendChild(fpsSlider); ctrl.appendChild(fpsLbl);

  const bgBtn = document.createElement('button');
  bgBtn.textContent = 'BG: dark';
  bgBtn.onclick = () => {{
    bgMode = bgMode === 'dark' ? 'bg' : (bgMode === 'bg' ? 'checker' : 'dark');
    bgBtn.textContent = 'BG: ' + bgMode;
    canvas.className = bgMode === 'checker' ? 'bg-checker' : '';
  }};
  ctrl.appendChild(bgBtn);

  const counter = document.createElement('span');
  ctrl.appendChild(counter);
  card.appendChild(ctrl);

  const canvas = document.createElement('canvas');
  function updateCanvasSize() {{
    canvas.width = moveMode ? 960 : sc.frameWidth * 4;
    canvas.height = moveMode ? 540 : sc.frameHeight * 4;
    ctx.imageSmoothingEnabled = false;
  }}
  card.appendChild(canvas);
  charContainer.appendChild(card);

  const img = new Image();
  img.src = '../' + sc.relPath;
  const ctx = canvas.getContext('2d');
  updateCanvasSize();

  let last = 0;
  function tick(ts) {{
    if (playing && ts - last >= 1000 / fps) {{
      const anim = sc.animations[curAnim];
      frame = (frame + 1) % anim.count;
      if (moveMode && hasMove) {{
        MOVE_PROFILES[sc.file].step(moveState, speedMult);
        moveState.step++;
        if (moveState.x < -sc.frameWidth) moveState.x = 480;
      }}
      last = ts;
    }}
    const anim = sc.animations[curAnim];
    const idleIdx = (moveMode && moveState.forceIdle0) ? 0 : (frame % anim.count);
    const absFrame = anim.start + idleIdx;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (bgMode === 'bg' && bgImg.complete) {{
      ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
    }} else if (bgMode === 'dark') {{
      ctx.fillStyle = '#1b1f1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }}
    if (img.complete) {{
      if (moveMode) {{
        const shakeY = (!reducedMotion && moveState.shake) ? 1 : 0;
        const dx = Math.round(moveState.x - sc.pivot.x) * 2;
        const dy = Math.round(200 - sc.pivot.y + moveState.yOff + shakeY) * 2;
        ctx.strokeStyle = 'rgba(95,211,232,0.7)';
        ctx.beginPath(); ctx.moveTo(0, (200 + shakeY) * 2); ctx.lineTo(960, (200 + shakeY) * 2); ctx.stroke();
        ctx.drawImage(img, absFrame * sc.frameWidth, 0, sc.frameWidth, sc.frameHeight, dx, dy, sc.frameWidth * 2, sc.frameHeight * 2);
      }} else {{
        ctx.drawImage(img, absFrame * sc.frameWidth, 0, sc.frameWidth, sc.frameHeight, 0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(95,211,232,0.6)';
        ctx.beginPath();
        ctx.moveTo(0, sc.pivot.y * 4); ctx.lineTo(canvas.width, sc.pivot.y * 4);
        ctx.moveTo(sc.pivot.x * 4, 0); ctx.lineTo(sc.pivot.x * 4, canvas.height);
        ctx.stroke();
      }}
    }}
    counter.textContent = moveMode
      ? `Move x=${{Math.round(moveState.x)}} y=${{200 + Math.round(moveState.yOff)}}`
      : `Frame ${{frame + 1}}/${{anim.count}} (#${{absFrame}})`;
    requestAnimationFrame(tick);
  }}
  requestAnimationFrame(tick);
  charStates.push({{ sc, img }});
}});

// Scene tab
const sCanvas = document.getElementById('scene-canvas');
const sCtx = sCanvas.getContext('2d');
sCtx.imageSmoothingEnabled = false;
let sFrame = 0, sLast = 0, walkAll = false, showShadows = true, groundScroll = false, groundOffset = 0;
const sceneActors = [
  {{ file: 'hero_w1_sergeant.png', x: 72, startX: 72, yOff: 0, step: 0, forceIdle0: false, shake: 0, shakeTimer: 0, shadowW: 28 }},
  {{ file: 'enemy_w1_nan_slime.png', x: 240, startX: 240, yOff: 0, step: 0, forceIdle0: false, shake: 0, shakeTimer: 0, shadowW: 24 }},
  {{ file: 'enemy_w1_typo_bug.png', x: 315, startX: 315, yOff: 0, step: 0, forceIdle0: false, shake: 0, shakeTimer: 0, shadowW: 24 }},
  {{ file: 'boss_w1_syntax_golem.png', x: 405, startX: 405, yOff: 0, step: 0, forceIdle0: false, shake: 0, shakeTimer: 0, shadowW: 54 }}
];
function toggleWalkAll() {{
  walkAll = !walkAll;
  const btn = document.getElementById('scene-walk-btn');
  btn.textContent = 'Walk all: ' + (walkAll ? 'ON' : 'OFF');
  btn.classList.toggle('active', walkAll);
  if (!walkAll) {{
    sceneActors.forEach(a => {{ a.x = a.startX; a.yOff = 0; a.step = 0; a.forceIdle0 = false; a.shake = 0; a.shakeTimer = 0; }});
  }}
}}
function toggleShadows() {{
  showShadows = !showShadows;
  const btn = document.getElementById('scene-shadow-btn');
  btn.textContent = 'Shadows: ' + (showShadows ? 'ON' : 'OFF');
  btn.classList.toggle('active', showShadows);
}}
function toggleGroundScroll() {{
  groundScroll = !groundScroll;
  const btn = document.getElementById('scene-scroll-btn');
  btn.textContent = 'Ground scroll: ' + (groundScroll ? 'ON' : 'OFF');
  btn.classList.toggle('active', groundScroll);
}}
function tickScene(ts) {{
  if (!reducedMotion && ts - sLast >= 100) {{
    sFrame++;
    if (groundScroll) groundOffset = (groundOffset + 3) % 32;
    if (walkAll) {{
      sceneActors.forEach(a => {{
        const prof = MOVE_PROFILES[a.file];
        if (!prof) return;
        prof.step(a, 1.0);
        a.step++;
        const st = charStates.find(c => c.sc.file === a.file);
        if (st && a.x < -st.sc.frameWidth) a.x = 480;
      }});
    }}
    sLast = ts;
  }}
  const shakeY = (!reducedMotion && walkAll && sceneActors.some(a => a.shake > 0)) ? 1 : 0;
  sCtx.clearRect(0, 0, 960, 540);
  if (bgImg.complete) sCtx.drawImage(bgImg, 0, shakeY * 2, 960, 540);
  if (groundImg.complete) {{
    const gx = Math.round(groundOffset) * 2;
    sCtx.drawImage(groundImg, -gx, (200 + shakeY) * 2, 960, 140);
    if (gx > 0) sCtx.drawImage(groundImg, 0, 0, 32, 70, 960 - gx, (200 + shakeY) * 2, 64, 140);
  }}
  sceneActors.forEach(a => {{
    const st = charStates.find(c => c.sc.file === a.file);
    if (!st || !st.img.complete) return;
    if (showShadows) {{
      const sw = a.shadowW;
      const sx = Math.round(a.x - sw / 2) * 2;
      const sy = (200 + shakeY) * 2;
      sCtx.fillStyle = '#2F3A25';
      sCtx.fillRect(sx + 2, sy, (sw - 2) * 2, 2);
      sCtx.fillRect(sx, sy + 2, sw * 2, 2);
    }}
    const anim = st.sc.animations.idle;
    const fOff = a.forceIdle0 ? 0 : (sFrame % anim.count);
    const fIdx = anim.start + fOff;
    const dx = Math.round(a.x - st.sc.pivot.x) * 2;
    const dy = Math.round(200 - st.sc.pivot.y + a.yOff + shakeY) * 2;
    sCtx.drawImage(st.img, fIdx * st.sc.frameWidth, 0, st.sc.frameWidth, st.sc.frameHeight, dx, dy, st.sc.frameWidth * 2, st.sc.frameHeight * 2);
  }});
  if (meterImg.complete) sCtx.drawImage(meterImg, (sFrame % 8) * 64, 0, 64, 16, 20, 480, 128, 32);
  if (heartImg.complete) sCtx.drawImage(heartImg, 0, 0, 16, 16, 160, 480, 32, 32);
  requestAnimationFrame(tickScene);
}}
requestAnimationFrame(tickScene);
</script>
</body>
</html>
"""
    (assets_dir / "_prep" / "preview.html").write_text(html, encoding="utf-8")


def generate_previews(assets_dir: Path, prep_dir: Path, manifest_dir: Path) -> None:
    """Regenerate _prep/stacked_preview.png, _prep/gif/scene_move.gif, and _prep/preview.html from final assets."""
    char_files = [
        ("heroes/hero_w1_sergeant.png", "hero_w1_sergeant.json"),
        ("enemies/enemy_w1_nan_slime.png", "enemy_w1_nan_slime.json"),
        ("enemies/enemy_w1_typo_bug.png", "enemy_w1_typo_bug.json"),
        ("bosses/boss_w1_syntax_golem.png", "boss_w1_syntax_golem.json"),
    ]
    char_sidecars = []
    sheets = {}
    for rel, sc_name in char_files:
        sc = json.loads((manifest_dir / sc_name).read_text(encoding="utf-8"))
        sc["relPath"] = rel
        char_sidecars.append(sc)
        sheets[sc["file"]] = (sc, Image.open(assets_dir / rel).convert("RGBA"))

    bg_im = Image.open(assets_dir / "backgrounds" / "bg_w1_far.png").convert("RGBA")
    ground_path = assets_dir / "backgrounds" / "bg_w1_ground.png"
    ground_im = Image.open(ground_path).convert("RGBA") if ground_path.exists() else None
    ground_y = 200
    placements = [
        ("hero_w1_sergeant.png", 72, 28),
        ("enemy_w1_nan_slime.png", 240, 24),
        ("enemy_w1_typo_bug.png", 315, 24),
        ("boss_w1_syntax_golem.png", 405, 54),
    ]

    # Shift variants in _prep (40, 56, 70) + 2x composites
    ref_bg = assets_dir / "_reference" / "w1" / "bg_w1.png"
    if ref_bg.exists() and ground_im is not None:
        base_far = build_base_background(ref_bg)
        for s_val in (40, 56, 70):
            sh_im = shift_background(base_far, s_val)
            save_png(sh_im, prep_dir / f"bg_far_shift{s_val}.png")
            comp = sh_im.copy()
            comp.paste(ground_im, (0, ground_y))
            for fname, px, sw in placements:
                sc, sheet_im = sheets[fname]
                fw, fh = sc["frameWidth"], sc["frameHeight"]
                idle0 = sheet_im.crop((0, 0, fw, fh))
                comp.paste(idle0, (int(round(px - sc["pivot"]["x"])), int(round(ground_y - sc["pivot"]["y"]))), idle0)
            save_png(comp.resize((960, 540), Image.Resampling.NEAREST), prep_dir / f"bg_far_shift{s_val}_comp.png")

    # Grounded stacked_preview.png (2x) + feet-vs-ground pixel verification
    stage = bg_im.copy()
    if ground_im is not None:
        stage.paste(ground_im, (0, ground_y))
    else:
        ImageDraw.Draw(stage).line([0, ground_y, 479, ground_y], fill=(239, 230, 192, 255))

    sd = ImageDraw.Draw(stage)
    feet_report = {}
    for fname, px, sw in placements:
        sc, sheet_im = sheets[fname]
        fw, fh = sc["frameWidth"], sc["frameHeight"]
        idle0 = sheet_im.crop((0, 0, fw, fh))
        arr0 = np.array(idle0)
        ys_opaque = np.where((arr0[..., 3] == 255).any(axis=1))[0]
        local_bottom = int(ys_opaque.max())
        paste_x = int(round(px - sc["pivot"]["x"]))
        paste_y = int(round(ground_y - sc["pivot"]["y"]))
        # 1-tone contact shadow (#2F3A25, 2px tall, on ground row)
        sx = int(round(px - sw / 2))
        sd.rectangle([sx + 1, ground_y, sx + sw - 2, ground_y], fill=(47, 58, 37, 255))
        sd.rectangle([sx, ground_y + 1, sx + sw - 1, ground_y + 1], fill=(47, 58, 37, 255))
        stage.paste(idle0, (paste_x, paste_y), idle0)
        feet_report[fname] = {
            "lowestOpaqueRow": paste_y + local_bottom,
            "groundTopRow": ground_y,
            "pivotY": paste_y + sc["pivot"]["y"],
        }
    stacked_2x = stage.resize((960, 540), Image.Resampling.NEAREST)
    save_png(stacked_2x, prep_dir / "stacked_preview.png")

    # scene_move.gif (2x, 10 fps, 40 frames = 4.0s loop)
    actors = {
        "enemy_w1_nan_slime.png": {"x": 240.0, "y_off": 0, "shake_t": 0},
        "enemy_w1_typo_bug.png": {"x": 315.0, "y_off": 0, "shake_t": 0},
        "boss_w1_syntax_golem.png": {"x": 405.0, "y_off": 0, "shake_t": 0},
    }
    hop_y = [0, -3, -5, -3, 0, 0]
    hop_dx = [-4, -4, -4, -4, -4, 0]
    gif_frames = []
    for t in range(40):
        phase = t % 6
        actors["enemy_w1_nan_slime.png"]["x"] += hop_dx[phase]
        actors["enemy_w1_nan_slime.png"]["y_off"] = hop_y[phase]
        actors["enemy_w1_typo_bug.png"]["x"] -= 6.67
        actors["enemy_w1_typo_bug.png"]["y_off"] = -1 if (t % 2 == 1) else 0
        actors["boss_w1_syntax_golem.png"]["x"] -= 1.67
        actors["boss_w1_syntax_golem.png"]["y_off"] = 1 if (phase == 5) else 0
        if phase == 5:
            actors["boss_w1_syntax_golem.png"]["shake_t"] = 2
        shake_y = 1 if actors["boss_w1_syntax_golem.png"]["shake_t"] > 0 else 0
        if actors["boss_w1_syntax_golem.png"]["shake_t"] > 0:
            actors["boss_w1_syntax_golem.png"]["shake_t"] -= 1

        frame_im = Image.new("RGBA", (480, 270), (27, 31, 26, 255))
        frame_im.paste(bg_im, (0, shake_y))
        if ground_im is not None:
            frame_im.paste(ground_im, (0, ground_y + shake_y))
        fd = ImageDraw.Draw(frame_im)

        for fname, start_px, sw in placements:
            sc, sheet_im = sheets[fname]
            fw, fh = sc["frameWidth"], sc["frameHeight"]
            idle_cnt = sc["animations"]["idle"]["count"]
            if fname == "hero_w1_sergeant.png":
                px, y_off, f_idx = start_px, 0, t % idle_cnt
            else:
                st = actors[fname]
                if st["x"] < -fw:
                    st["x"] = 480.0
                px = st["x"]
                y_off = st["y_off"]
                f_idx = 0 if (fname == "enemy_w1_nan_slime.png" and phase == 5) else (t % idle_cnt)
            sx = int(round(px - sw / 2))
            fd.rectangle([sx + 1, ground_y + shake_y, sx + sw - 2, ground_y + shake_y], fill=(47, 58, 37, 255))
            fd.rectangle([sx, ground_y + shake_y + 1, sx + sw - 1, ground_y + shake_y + 1], fill=(47, 58, 37, 255))
            cell = sheet_im.crop((f_idx * fw, 0, (f_idx + 1) * fw, fh))
            frame_im.paste(cell, (int(round(px - sc["pivot"]["x"])), int(round(ground_y - sc["pivot"]["y"] + y_off + shake_y))), cell)

        big = frame_im.resize((960, 540), Image.Resampling.NEAREST).convert("P", palette=Image.Palette.ADAPTIVE)
        gif_frames.append(big)

    gif_frames[0].save(
        prep_dir / "gif" / "scene_move.gif",
        save_all=True,
        append_images=gif_frames[1:],
        duration=100,
        loop=0,
    )

    build_preview_html(assets_dir, char_sidecars, [])
    print("FEET_VS_GROUND:", json.dumps(feet_report))


def main() -> None:
    parser = argparse.ArgumentParser(description="Questify pixel-art asset prep")
    parser.add_argument("--world", default="w1", help="World id (default: w1)")
    parser.add_argument("--preview-only", action="store_true", help="Regenerate _prep previews without touching final assets")
    parser.add_argument("--ground-only", action="store_true", help="Rebuild ground tile/band, shifted bg_w1_far, manifest, and previews without touching character sheets")
    parser.add_argument("--shift", type=int, default=56, help="Vertical upward shift S for bg_w1_far (default: 56)")
    args = parser.parse_args()
    if args.world != "w1":
        raise SystemExit(f"Unsupported world: {args.world}")

    repo_root = Path(__file__).resolve().parents[2]
    assets_dir = repo_root / "client" / "public" / "assets"
    ref_dir = assets_dir / "_reference" / "w1"
    prep_dir = assets_dir / "_prep"
    manifest_dir = assets_dir / "manifest"
    palettes_dir = assets_dir / "palettes"

    for d in (prep_dir, prep_dir / "gif", manifest_dir, palettes_dir):
        d.mkdir(parents=True, exist_ok=True)

    if args.preview_only:
        generate_previews(assets_dir, prep_dir, manifest_dir)
        return

    if args.ground_only:
        draw_ground_assets(assets_dir, manifest_dir)
        process_background(ref_dir / "bg_w1.png", assets_dir / "backgrounds", shift_s=args.shift)
        w1_manifest = json.loads((manifest_dir / "w1.json").read_text(encoding="utf-8"))
        existing_paths = {a["path"] for a in w1_manifest["assets"]}
        for new_entry in (
            {"path": "backgrounds/tile_w1_ground.png", "width": 32, "height": 32, "sidecar": "manifest/tile_w1_ground.json"},
            {"path": "backgrounds/bg_w1_ground.png", "width": 480, "height": 70, "sidecar": "manifest/bg_w1_ground.json"},
        ):
            if new_entry["path"] not in existing_paths:
                w1_manifest["assets"].append(new_entry)
        (manifest_dir / "w1.json").write_text(json.dumps(w1_manifest, indent=2) + "\n", encoding="utf-8")
        generate_previews(assets_dir, prep_dir, manifest_dir)
        return

    # Save palette JSON
    pal_json = {"world": "w1", "sprite": W1_SPRITE_PALETTE, "heartExtra": W1_HEART_EXTRA}
    (palettes_dir / "w1.json").write_text(json.dumps(pal_json, indent=2) + "\n", encoding="utf-8")

    palette_rgb = np.array([hex_to_rgb(v) for v in W1_SPRITE_PALETTE.values()], dtype=np.uint8)
    outline_rgb = hex_to_rgb(W1_SPRITE_PALETTE["outline"])

    # Layout source (R5): declared layout.json if present, else proposed
    layout_file = ref_dir / "layout.json"
    proposed_layouts = {
        "hero_w1": {"idle": 4, "run": 5, "attack": 4, "ultimate": 5, "hurt": 2, "die": 5},
        "boss_w1": {"idle": 3, "attack": 2, "hurt": 2, "die": 3, "taunt": 3},
        "enemy_w1_nan_slime": {"idle": 4, "attack": 4, "hurt": 2, "die": 4},
        "enemy_w1_typo_bug": {"idle": 4, "attack": 4, "hurt": 2, "die": 4},
    }
    if layout_file.exists():
        layouts = json.loads(layout_file.read_text(encoding="utf-8"))
    else:
        layouts = proposed_layouts
        (prep_dir / "layout_proposed.json").write_text(json.dumps(layouts, indent=2) + "\n", encoding="utf-8")

    chars_spec = [
        ("hero_w1.png", "heroes/hero_w1_sergeant.png", "hero_w1", 64, "sergeant"),
        ("boss_w1.png", "bosses/boss_w1_syntax_golem.png", "boss_w1", 128, "syntax_golem"),
        ("enemy_w1_nan_slime.png", "enemies/enemy_w1_nan_slime.png", "enemy_w1_nan_slime", 36, "nan_slime"),
        ("enemy_w1_typo_bug.png", "enemies/enemy_w1_typo_bug.png", "enemy_w1_typo_bug", 36, "typo_bug"),
    ]

    char_results = []
    sources_used = []
    char_sidecars_for_html = []

    for ref_name, out_rel, lkey, nom_h, ckey in chars_spec:
        ref_p = ref_dir / ref_name
        out_p = assets_dir / out_rel
        sc_p = manifest_dir / f"{out_p.stem}.json"
        res = process_character(ref_p, out_p, sc_p, prep_dir, layouts[lkey], nom_h, palette_rgb, outline_rgb, ckey)
        char_results.append(res)
        sources_used.append(f"{out_rel} <- client/public/assets/_reference/w1/{ref_name}")
        sc_data = json.loads(sc_p.read_text(encoding="utf-8"))
        sc_data["relPath"] = out_rel
        char_sidecars_for_html.append(sc_data)

    bg_results = process_background(ref_dir / "bg_w1.png", assets_dir / "backgrounds")
    sources_used.append("backgrounds/bg_w1_far.png <- client/public/assets/_reference/w1/bg_w1.png")
    sources_used.append("backgrounds/bg_w1_mid.png <- code-drawn (transparent)")
    sources_used.append("backgrounds/bg_w1_near.png <- code-drawn (transparent)")

    ui_results = draw_ui_and_fx(assets_dir, manifest_dir)
    for u in ui_results:
        rel = Path(u["path"]).relative_to(assets_dir).as_posix()
        sources_used.append(f"{rel} <- code-drawn (tools/asset-prep/build_assets.py)")

    # _prep/sources_used.txt
    (prep_dir / "sources_used.txt").write_text("\n".join(sources_used) + "\n", encoding="utf-8")

    # manifest/w1.json
    w1_manifest = {
        "world": "w1",
        "palette": "palettes/w1.json",
        "assets": [],
    }
    for cr in char_results:
        rel = Path(cr["path"]).relative_to(assets_dir).as_posix()
        sc_rel = Path(cr["sidecar"]).relative_to(assets_dir).as_posix()
        w1_manifest["assets"].append({"path": rel, "width": cr["width"], "height": cr["height"], "sidecar": sc_rel})
    for br in bg_results:
        rel = Path(br["path"]).relative_to(assets_dir).as_posix()
        w1_manifest["assets"].append({"path": rel, "width": br["width"], "height": br["height"], "sidecar": None})
    for ur in ui_results:
        rel = Path(ur["path"]).relative_to(assets_dir).as_posix()
        sc_rel = Path(ur["sidecar"]).relative_to(assets_dir).as_posix()
        w1_manifest["assets"].append({"path": rel, "width": ur["width"], "height": ur["height"], "sidecar": sc_rel})

    (manifest_dir / "w1.json").write_text(json.dumps(w1_manifest, indent=2) + "\n", encoding="utf-8")

    # Grounded stacked_preview.png, scene_move.gif, and preview.html
    generate_previews(assets_dir, prep_dir, manifest_dir)

    # Print summary JSON for build verification
    summary = {
        "characters": [{k: v for k, v in r.items() if k != "idleFrame"} for r in char_results],
        "backgrounds": bg_results,
        "ui_fx": ui_results,
    }
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
