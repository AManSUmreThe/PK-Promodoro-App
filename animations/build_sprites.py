#!/usr/bin/env python3
"""
build_sprites.py - turn ONE ROW of a sprite sheet into a clean, transparent,
equal-size horizontal strip (and, optionally, a preview GIF to check the loop).

Install:   pip install pillow numpy

Typical use
  1. Look at what the script can see in the sheet:
       python build_sprites.py sheet.png --probe
  2. Export a row:
       python build_sprites.py sheet.png strip.png --rows 3 --row 1 --cols 5 \
              --height 96 --preview preview.gif
  3. If frames touch or overlap a little (gap mode fails), use cc mode. It picks
     each sprite out as a whole shape, so nothing is cut off:
       python build_sprites.py sheet.png strip.png --split cc --box X0,Y0,X1,Y1 \
              --rows 1 --row 0 --cols 5 --pad 4

Split modes
  gap   frames are found by the blank columns between them. Each frame is
        re-aligned (see --align). Best for sheets with visible gaps.
  grid  frames are cut on equal-width cells, so the sheet's own alignment is
        kept. Cells are only --pitch wide, so any sprite wider than the pitch
        is clipped. Prefer cc for walk cycles.
  cc    each sprite is found as a connected shape (needs scipy), so sprites that
        touch or overlap in x are still separated and never clipped. The sheet's
        own spacing is kept, so the walk does not jitter.
"""
import argparse
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageOps

ALPHA_MIN = 8  # alpha values at or below this count as "empty"


def die(msg):
    print(f"error: {msg}", file=sys.stderr)
    sys.exit(1)


def remove_background(img, tol):
    """Make the sheet's background transparent by flood-filling from the corners.

    Only pixels connected to a corner are removed, so white areas that are
    sealed inside a dark outline (e.g. the white half of a ball) are kept.
    """
    img = img.convert("RGBA")
    if img.getchannel("A").getextrema()[0] < 255:
        return img  # the sheet already has transparency
    w, h = img.size
    for seed in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if img.getpixel(seed)[3] != 0:
            ImageDraw.floodfill(img, seed, (0, 0, 0, 0), thresh=tol)
    return img


def content_mask(img):
    return np.array(img.getchannel("A")) > ALPHA_MIN


def alpha_bbox(img):
    return img.getchannel("A").point(lambda v: 255 if v > ALPHA_MIN else 0).getbbox()


def bands(flags, min_gap, min_size):
    """Runs of True values -> [(start, end), ...]; small gaps merge, tiny runs drop."""
    runs, start = [], None
    for i, f in enumerate(list(flags) + [False]):
        if f and start is None:
            start = i
        elif not f and start is not None:
            runs.append([start, i])
            start = None
    merged = []
    for s, e in runs:
        if merged and s - merged[-1][1] < min_gap:
            merged[-1][1] = e
        else:
            merged.append([s, e])
    return [(int(s), int(e)) for s, e in merged if e - s >= min_size]


def main():
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument("src", help="sprite sheet image")
    ap.add_argument("out", nargs="?", help="output strip PNG")
    ap.add_argument("--probe", action="store_true", help="print the rows/columns found, then exit")
    ap.add_argument("--box", help="x0,y0,x1,y1 - only look inside this region (skips icons etc.)")
    ap.add_argument("--rows", type=int, default=1, help="rows of frames inside the region")
    ap.add_argument("--row", type=int, default=0, help="row to export, 0 = top")
    ap.add_argument("--cols", type=int, default=5, help="frames in the row")
    ap.add_argument("--split", choices=("gap", "grid", "cc"), default="gap")
    ap.add_argument("--pitch", type=float, help="grid mode: distance between frames, in px")
    ap.add_argument("--align", choices=("center", "ground"), default="center",
                    help="gap mode: 'center' centres each frame both ways; 'ground' centres "
                         "horizontally but keeps vertical position (feet stay on the baseline)")
    ap.add_argument("--tol", type=int, default=60, help="background colour tolerance")
    ap.add_argument("--min-gap", type=int, default=3, help="blank pixels that separate two bands")
    ap.add_argument("--min-size", type=int, default=6, help="ignore specks smaller than this")
    ap.add_argument("--height", type=int, help="resize frames to this height in px")
    ap.add_argument("--nearest", action="store_true", help="nearest-neighbour resize (hard pixels)")
    ap.add_argument("--pad", type=int, default=1, help="transparent padding around each frame")
    ap.add_argument("--preview", help="write a preview GIF here")
    ap.add_argument("--fps", type=float, default=8, help="preview speed")
    a = ap.parse_args()

    img = remove_background(Image.open(a.src), a.tol)
    W, H = img.size
    m = content_mask(img)

    if a.box:
        try:
            x0, y0, x1, y1 = (int(v) for v in a.box.split(","))
        except ValueError:
            die("--box must look like x0,y0,x1,y1")
    else:
        ys, xs = np.where(m)
        if len(xs) == 0:
            die("no visible pixels found - try a lower --tol")
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()) + 1, int(ys.min()), int(ys.max()) + 1

    sub = m[y0:y1, x0:x1]
    row_b = bands(sub.any(axis=1), a.min_gap, a.min_size)

    if a.probe:
        print(f"image {W}x{H}; looking at x {x0}-{x1}, y {y0}-{y1}")
        for i, (rs, re_) in enumerate(row_b):
            print(f"row {i}: y {y0 + rs}-{y0 + re_}")
            for j, (cs, ce) in enumerate(bands(sub[rs:re_].any(axis=0), a.min_gap, a.min_size)):
                print(f"    col {j}: x {x0 + cs}-{x0 + ce}  ({ce - cs}px wide)")
        return

    if not a.out:
        ap.error("an output path is required unless --probe is used")
    if len(row_b) != a.rows:
        die(f"found {len(row_b)} row(s) but --rows is {a.rows}. Run --probe and adjust --rows/--box.")
    if not 0 <= a.row < a.rows:
        die("--row must be between 0 and rows-1")

    rs, re_ = row_b[a.row]
    ry0, ry1 = y0 + rs, y0 + re_

    if a.split == "gap":
        col_b = bands(sub[rs:re_].any(axis=0), a.min_gap, a.min_size)
        if len(col_b) != a.cols:
            die(f"found {len(col_b)} column band(s) but --cols is {a.cols}: {col_b}\n"
                "Frames may be touching. Try --split grid --pitch N, or change --min-gap.")
        parts = []
        for cs, ce in col_b:
            crop = img.crop((x0 + cs, ry0, x0 + ce, ry1))
            parts.append((crop, alpha_bbox(crop)))
        fw = max(bb[2] - bb[0] for _, bb in parts)
        fh = max(bb[3] - bb[1] for _, bb in parts) if a.align == "center" else (ry1 - ry0)
        frames = []
        for crop, bb in parts:
            piece = crop.crop(bb)
            canvas = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
            x = (fw - piece.width) // 2
            y = (fh - piece.height) // 2 if a.align == "center" else bb[1]
            canvas.paste(piece, (x, y))
            frames.append(canvas)
    elif a.split == "cc":
        try:
            from scipy import ndimage as ndi
        except ImportError:
            die("cc mode needs scipy: pip install scipy")
        region = m[ry0:ry1, x0:x1]
        lab, n = ndi.label(region, structure=np.ones((3, 3)))
        areas = ndi.sum(region, lab, range(1, n + 1))
        objs = ndi.find_objects(lab)
        keep = [i for i in range(n) if areas[i] >= max(50, 0.2 * areas.max())]
        keep.sort(key=lambda i: objs[i][1].start)
        if len(keep) != a.cols:
            die(f"found {len(keep)} sprite shape(s) but --cols is {a.cols}. "
                "Tighten --box so it excludes icons, or change --cols.")
        lefts = [objs[i][1].start for i in keep]
        pitch = a.pitch or (lefts[-1] - lefts[0]) / (a.cols - 1)
        rgba = np.array(img)
        frames_raw = []
        for k, i in enumerate(keep):
            sl = objs[i]
            mask = lab == (i + 1)
            cut = rgba[ry0:ry1, x0:x1].copy()
            cut[~mask] = 0                     # drop pixels of neighbouring sprites
            off = int(round(lefts[k] - (lefts[0] + k * pitch)))  # sheet's own drift
            frames_raw.append((Image.fromarray(cut), off, sl))
        fw = int(max(sl[1].stop - sl[1].start - min(o, 0) + max(o, 0) for _, o, sl in frames_raw))
        top = min(sl[0].start for _, _, sl in frames_raw)
        bot = max(sl[0].stop for _, _, sl in frames_raw)
        frames = []
        for im_, off, sl in frames_raw:
            canvas = Image.new("RGBA", (fw + 8, bot - top), (0, 0, 0, 0))
            piece = im_.crop((sl[1].start, top, sl[1].stop, bot))
            canvas.paste(piece, (4 + max(off, 0), 0))
            frames.append(canvas.crop((4, 0, 4 + fw, bot - top)))
    else:
        pitch = a.pitch or (x1 - x0) / a.cols
        cw = int(round(pitch))
        cells = []
        for i in range(a.cols):
            xa = int(round(x0 + i * pitch))
            cells.append(img.crop((xa, ry0, xa + cw, ry1)))
        union = None
        for c in cells:
            bb = alpha_bbox(c)
            if bb is None:
                continue
            union = bb if union is None else (
                min(union[0], bb[0]), min(union[1], bb[1]),
                max(union[2], bb[2]), max(union[3], bb[3]))
        if union is None:
            die("the grid cells are empty - check --box and --pitch")
        frames = [c.crop(union) for c in cells]  # same crop for all: alignment is kept

    if a.pad:
        frames = [ImageOps.expand(f, border=a.pad, fill=(0, 0, 0, 0)) for f in frames]

    if a.height:
        scale = a.height / frames[0].height
        size = (max(1, round(frames[0].width * scale)), a.height)
        method = Image.NEAREST if a.nearest else Image.LANCZOS
        frames = [f.resize(size, method) for f in frames]

    fw, fh = frames[0].size
    strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        strip.paste(f, (i * fw, 0))
    strip.save(a.out, optimize=True)

    if a.preview:
        scale = 3
        pics = []
        for f in frames:
            canvas = Image.new("RGBA", f.size, (58, 58, 82, 255))
            canvas.alpha_composite(f)
            pics.append(canvas.resize((f.width * scale, f.height * scale), Image.NEAREST).convert("RGB"))
        pics[0].save(a.preview, save_all=True, append_images=pics[1:],
                     duration=max(20, int(1000 / a.fps)), loop=0)

    print(f"wrote {a.out}: {len(frames)} frames of {fw}x{fh}px (strip {strip.width}x{strip.height})")
    print(f"CSS: --w: {fw}px; --h: {fh}px; frames: {len(frames)}")


if __name__ == "__main__":
    main()
