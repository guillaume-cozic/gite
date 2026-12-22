#!/usr/bin/env python3
"""Fabrique public/assets/mobile/ : les mêmes images que public/assets/, réduites pour les téléphones.
La version ordinateur s'en sert aussi pour les images dont la finesse ne se voit pas (isMinorImage, src/profile.js).

À relancer après tout ajout ou changement de texture : python3 scripts/mobile-assets.py (demande Pillow).
Une image occupe largeur × hauteur × 4 octets en mémoire graphique, quel que soit le poids du fichier :
diviser les côtés par deux divise la mémoire par quatre.
"""
import re
import shutil
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent.parent / 'public' / 'assets'
OUT = SRC / 'mobile'


def shrink(path, factor):
    out = OUT / path.relative_to(SRC)
    out.parent.mkdir(parents=True, exist_ok=True)
    img = Image.open(path)
    size = (img.width // factor, img.height // factor)
    if path.suffix == '.png':
        if img.mode == 'RGBA':
            # Couleur prémultipliée le temps du calcul : sinon le contour des feuilles prend un liseré.
            img = img.convert('RGBa').resize(size, Image.BOX).convert('RGBA')
        else:
            img = img.resize(size, Image.LANCZOS)
        img.save(out, optimize=True)
    else:
        img.resize(size, Image.LANCZOS).save(out, quality=85, optimize=True)


def read_hdr(path):
    """Lit un fichier Radiance RGBE et renvoie (largeur, hauteur, lignes de pixels (r, v, b) linéaires)."""
    data = path.read_bytes()
    head = re.search(rb'-Y (\d+) \+X (\d+)\n', data)
    h, w, p = int(head[1]), int(head[2]), head.end()
    rows = []
    for _ in range(h):
        if data[p] == 2 and data[p + 1] == 2 and (data[p + 2] << 8 | data[p + 3]) == w:
            p += 4
            planes = []
            for _ in range(4):
                line = bytearray()
                while len(line) < w:
                    n = data[p]
                    if n > 128:
                        line += data[p + 1:p + 2] * (n - 128)
                        p += 2
                    else:
                        line += data[p + 1:p + 1 + n]
                        p += 1 + n
                planes.append(line)
            px = zip(*planes)
        else:
            raw = data[p:p + 4 * w]
            p += 4 * w
            px = zip(raw[0::4], raw[1::4], raw[2::4], raw[3::4])
        rows.append([tuple(c * 2.0 ** (e - 136) if e else 0.0 for c in (r, g, b)) for r, g, b, e in px])
    return w, h, rows


def rgbe(c):
    from math import frexp
    m = max(c)
    if m < 1e-32:
        return bytes(4)
    f, e = frexp(m)
    k = f * 256 / m
    return bytes([min(255, int(v * k)) for v in c] + [e + 128])


def shrink_hdr(path):
    w, h, rows = read_hdr(path)
    out = OUT / path.relative_to(SRC)
    out.parent.mkdir(parents=True, exist_ok=True)
    body = bytearray()
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            four = (rows[y][x], rows[y][x + 1], rows[y + 1][x], rows[y + 1][x + 1])
            body += rgbe([sum(p[i] for p in four) / 4 for i in range(3)])
    out.write_bytes(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (h // 2, w // 2) + body)


shutil.rmtree(OUT, ignore_errors=True)
for f in sorted([*(SRC / 'tex').rglob('*.*'), *(SRC / 'models').rglob('*.jpg')]):
    if f.suffix in ('.jpg', '.png'):
        # Au quart : ce que seul le téléphone utilise et qui supporte d'être flou (relief des matières, couleur des
        # petits modèles). Safari garde plusieurs copies de chaque image : le gain y compte double ou triple.
        quarter = f.name == 'nor.jpg' or f.stem.endswith('_diff_1k')
        shrink(f, 4 if quarter else 2)
shrink(SRC / 'sky' / 'sky_8k.jpg', 2)
shrink_hdr(SRC / 'sky' / 'env_1k.hdr')
print(f"{sum(f.stat().st_size for f in OUT.rglob('*.*') if f.is_file()) / 1e6:.1f} Mo dans {OUT}")
