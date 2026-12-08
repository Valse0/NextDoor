"""
Cuts the line-art drawings in assets-src/ into transparent sprites and packs them into
public/assets/art/atlas.png + atlas.json (Phaser JSON-hash atlas).

Run: python3 scripts/extract-art.py   (needs Pillow, numpy, scipy)

Each sheet is segmented into ink blobs; SPEC picks blobs by index (same order every run).
Outside of a drawing becomes transparent, enclosed areas stay white, so sprites read on any floor.
"""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src')
OUT = os.path.join(ROOT, 'public', 'assets', 'art')

def segment(path, dil=5, minarea=40):
    a = np.asarray(Image.open(path).convert('L'))
    ink = a < 150
    lab, _ = ndi.label(ndi.binary_dilation(ink, iterations=dil))
    boxes = []
    for i, s in enumerate(ndi.find_objects(lab)):
        if (ink[s] & (lab[s] == i + 1)).sum() < minarea:
            continue
        boxes.append((s[1].start, s[0].start, s[1].stop, s[0].stop))
    boxes.sort(key=lambda b: (b[1] // 40, b[0]))
    return a, boxes

SHEETS = {
    'K': 'Kahramanlar.jpeg',
    'C': 'Canavarlar.png',
    'M': 'Karisik.png',
    'U': 'UI.png',
    'D': 'UI detay.png',
}

# name: (sheet, [blob indices to union], max size px or None)
SPEC = {
    # heroes: big portraits (door choice, menu) and small animation frames
    'hero_wizard': ('K', [0], 150), 'hero_rogue': ('K', [1], 150), 'hero_knight': ('K', [2], 150),
    'hero_archer': ('K', [3], 150), 'hero_healer': ('K', [4], 150), 'hero_barb': ('K', [5], 150),
    'wizard_0': ('K', [6], None), 'wizard_1': ('K', [7], None), 'wizard_2': ('K', [8], None),
    'wizard_a': ('K', [18], None), 'wizard_b': ('K', [19], None),
    'rogue_0': ('K', [13], None), 'rogue_1': ('K', [14], None), 'rogue_2': ('K', [15], None),
    'rogue_a': ('K', [22], None), 'rogue_d': ('K', [23], None), 'rogue_b': ('K', [21], None),
    'knight_0': ('K', [9], None), 'knight_1': ('K', [10], None), 'knight_a': ('K', [24], None), 'knight_b': ('K', [25], None),
    'archer_0': ('K', [16], None), 'archer_1': ('K', [11], None), 'archer_a': ('K', [26], None), 'archer_b': ('K', [27], None),
    'healer_0': ('K', [17], None), 'healer_a': ('K', [28], None),
    'barb_0': ('K', [12], None), 'barb_a': ('K', [29], None),
    # the nameless wanderer (before a hero is chosen in room 1)
    'wander_0': ('M', [0], None), 'wander_1': ('M', [1], None), 'wander_2': ('M', [2], None),
    # monsters (Karisik)
    'bat': ('M', [57], 110), 'eye': ('M', [68], 110), 'demon': ('M', [50], 130), 'slime': ('M', [70, 75, 76], 100),
    'skel_0': ('M', [58], 100), 'skel_1': ('M', [59], 100), 'ghost_0': ('M', [65], 110), 'ghost_1': ('M', [66], 110),
    'spider': ('M', [56], 100), 'spider_1': ('M', [72], 120), 'imp_0': ('M', [53], 90), 'imp_1': ('M', [54], 90), 'imp_2': ('M', [55], 90),
    'cultist': ('M', [67], 110), 'wolf': ('M', [80], 160), 'ogre': ('M', [81], 160), 'fiend': ('M', [82], 170),
    'wisp': ('M', [83, 84], 160), 'banshee': ('M', [85], 170), 'broodmother': ('M', [86], 190),
    # monsters (Canavarlar)
    'zombie': ('C', [18], 120), 'crawler': ('C', [29], 150), 'snake': ('C', [28], 110), 'hornimp': ('C', [25], 120),
    'spiky': ('C', [27], 140), 'keeper': ('C', [17], 220), 'eye2': ('C', [30, 31], 110), 'ghost2': ('C', [26], 130),
    # room pieces
    'arch': ('C', [10], None), 'archdoor': ('C', [11], None),
    # effects
    'fx_dot': ('M', [61], None), 'fx_star': ('M', [51], None), 'fx_comet': ('M', [52], None), 'fx_burst': ('M', [62], None),
    'fx_burst2': ('M', [63], None), 'fx_whoosh': ('M', [64], None), 'fx_puff': ('M', [74], None), 'fx_crescent': ('M', [77], None),
    'fx_crescent2': ('M', [79], None), 'fx_ring': ('M', [73], None), 'fx_magic': ('M', [78], 120), 'fx_spark': ('M', [87], None),
    'fx_boom': ('M', [90], None), 'fx_splash': ('M', [92], None), 'fx_vortex': ('D', [125], None), 'fx_swirl': ('D', [123], None),
    # items
    'i_dagger': ('M', [10], None), 'i_sword': ('M', [8], None), 'i_hammer': ('M', [11], None), 'i_axe': ('M', [12], None),
    'i_mace': ('M', [13], None), 'i_spear': ('M', [9], None), 'i_bow': ('M', [22], None), 'i_bowarrow': ('M', [23], None),
    'i_shield': ('M', [24], None), 'i_armor': ('M', [25], None), 'i_potion': ('M', [26], None), 'i_key': ('M', [27], None),
    'i_scroll': ('M', [28], None), 'i_coin': ('M', [41], None), 'i_chest': ('M', [44], None), 'i_door': ('M', [37], None),
    # ui icons
    'u_sword': ('U', [48], 72), 'u_axe': ('U', [49], 72), 'u_bow': ('U', [50], 72), 'u_mace': ('U', [51], 72),
    'u_potion': ('U', [52], 72), 'u_medkit': ('U', [53], 72), 'u_key': ('U', [54], 72), 'u_chest': ('U', [56], 72),
    'u_door': ('U', [57], 72), 'u_skull': ('U', [62], 72), 'u_star': ('U', [63], 72), 'u_excl': ('U', [64], 72),
    'u_question': ('U', [65], 72), 'u_heart': ('U', [72], 72), 'u_bolt': ('U', [66], 72), 'u_shield': ('U', [67], 72),
    'u_hourglass': ('U', [68], 72), 'u_coin': ('U', [69], 72), 'u_gem': ('U', [70], 72), 'u_x': ('U', [75], 72),
    'u_check': ('U', [76], 72), 'u_pause': ('U', [77], 72), 'u_restart': ('U', [79], 72), 'u_home': ('U', [82], 72),
    'u_crown': ('U', [83], 72), 'u_trophy': ('U', [84], 72), 'u_gear': ('U', [11], 72), 'u_speaker': ('U', [15], 72),
    'u_music': ('U', [23], 72), 'u_play': ('U', [9], 72), 'u_frame': ('U', [74], None),
    'u_fire': ('D', [97], 72), 'u_snow': ('D', [96], 72), 'u_drop': ('D', [95], 72), 'u_heartplus': ('D', [99], 72),
    'u_target': ('D', [58, 66], None),
}

def cut(gray, box, pad=6):
    x0, y0, x1, y1 = box
    h, w = gray.shape
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(w, x1 + pad), min(h, y1 + pad)
    g = gray[y0:y1, x0:x1].astype(np.float32)
    # trim dilation padding: keep only the real ink extent + 3px
    ink = g < 170
    ys, xs = np.where(ink)
    g = g[max(0, ys.min() - 3): ys.max() + 4, max(0, xs.min() - 3): xs.max() + 4]
    ink = g < 170
    wall = ndi.binary_closing(ink, iterations=1) | ink
    lab, _ = ndi.label(~wall)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border))
    # grow "outside" one px into antialiased edge pixels that are light
    darkness = np.clip((235 - g) / 175, 0, 1)
    rgba = np.zeros(g.shape + (4,), np.float32)
    inside = ~outside
    # inside: grayscale as-is, fully opaque (pure white fill, black lines)
    v = np.where(g > 225, 255, g)
    rgba[..., 0] = rgba[..., 1] = rgba[..., 2] = np.where(inside, v, 17)
    rgba[..., 3] = np.where(inside, 255, darkness * 255)
    return Image.fromarray(rgba.clip(0, 255).astype(np.uint8), 'RGBA')

def fit(im, maxs):
    if not maxs or max(im.size) <= maxs:
        return im
    s = maxs / max(im.size)
    pm = im.convert('RGBa').resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    return pm.convert('RGBA')

def pack(images, width=2048, pad=4):
    order = sorted(images, key=lambda k: -images[k].height)
    x = y = pad
    row_h = 0
    pos = {}
    for k in order:
        im = images[k]
        if x + im.width + pad > width:
            x = pad
            y += row_h + pad
            row_h = 0
        pos[k] = (x, y)
        x += im.width + pad
        row_h = max(row_h, im.height)
    height = y + row_h + pad
    h2 = 1
    while h2 < height:
        h2 *= 2
    sheet = Image.new('RGBA', (width, h2), (0, 0, 0, 0))
    frames = {}
    for k, (px, py) in pos.items():
        sheet.paste(images[k], (px, py))
        w, h = images[k].size
        frames[k] = {'frame': {'x': px, 'y': py, 'w': w, 'h': h}, 'rotated': False, 'trimmed': False,
                     'spriteSourceSize': {'x': 0, 'y': 0, 'w': w, 'h': h}, 'sourceSize': {'w': w, 'h': h}}
    return sheet, frames

def main():
    cache = {}
    images = {}
    for name, (sk, idx, maxs) in SPEC.items():
        if sk not in cache:
            cache[sk] = segment(os.path.join(SRC, SHEETS[sk]))
        gray, boxes = cache[sk]
        bs = [boxes[i] for i in idx]
        box = (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))
        images[name] = fit(cut(gray, box), maxs)
    sheet, frames = pack(images)
    os.makedirs(OUT, exist_ok=True)
    # line art is black/white/grey with soft alpha: a 256-colour palette looks identical and is ~5x smaller
    sheet.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(os.path.join(OUT, 'atlas.png'), optimize=True)
    meta = {'frames': frames, 'meta': {'image': 'atlas.png', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}
    with open(os.path.join(OUT, 'atlas.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    print('sprites', len(images), 'atlas', sheet.size)

if __name__ == '__main__':
    main()
