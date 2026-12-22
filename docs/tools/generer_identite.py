"""Genere les icones et le logo Karbur (pastille sauge, goutte et repere de station).

Usage : python docs/tools/generer_identite.py   (depuis la racine du depot)

Produit :
  - mobile/web/favicon.png, icons/Icon-{192,512}.png, icons/Icon-maskable-{192,512}.png
  - mobile/android/app/src/main/res/mipmap-*/ic_launcher.png
  - admin/public/favicon.png, admin/public/apple-touch-icon.png, admin/public/logo-karbur.png
  - docs/logo-karbur.png (illustration pour le rapport)
Le dessin reprend exactement le trace du logo SVG (brand.jsx / common.dart).
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
S = 4  # suréchantillonnage pour un rendu lisse
UNIT = 64


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size):
    start, end = (0x6F, 0x9B, 0x86), (0x2F, 0x5D, 0x4A)
    small = Image.new("RGB", (UNIT, UNIT))
    px = small.load()
    for y in range(UNIT):
        for x in range(UNIT):
            px[x, y] = lerp(start, end, (x + y) / (2 * (UNIT - 1)))
    return small.resize((size, size), Image.BICUBIC)


def bezier(p0, p1, p2, p3, steps=36):
    points = []
    for i in range(steps + 1):
        t = i / steps
        mt = 1 - t
        x = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        points.append((x, y))
    return points


def droplet_points(offset=(0, 0), scale=1.0):
    curves = [
        ((32, 13), (23.2, 13), (16, 20.2), (16, 29)),
        ((16, 29), (16, 39.6), (32, 51), (32, 51)),
        ((32, 51), (32, 51), (48, 39.6), (48, 29)),
        ((48, 29), (48, 20.2), (40.8, 13), (32, 13)),
    ]
    points = []
    for curve in curves:
        points.extend(bezier(*curve))
    return [((x - offset[0]) * scale + offset[0], (y - offset[1]) * scale + offset[1]) for x, y in points]


def inner_droplet_points():
    curves = [
        ((32, 22.6), (30.4, 25), (28.6, 27), (28.6, 29.4)),
        ((28.6, 29.4), (28.6, 31.3), (30.1, 32.8), (32, 32.8)),
        ((32, 32.8), (33.9, 32.8), (35.4, 31.3), (35.4, 29.4)),
        ((35.4, 29.4), (35.4, 27), (33.6, 25), (32, 22.6)),
    ]
    points = []
    for curve in curves:
        points.extend(bezier(*curve))
    return points


def render(size, maskable=False, rounded=True):
    canvas_size = size * S
    scale = canvas_size / UNIT
    base = gradient(canvas_size).convert("RGBA")

    # Masque de la pastille (carre plein pour les icones maskables).
    if maskable or not rounded:
        mask = Image.new("L", (canvas_size, canvas_size), 255)
    else:
        mask = Image.new("L", (canvas_size, canvas_size), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, canvas_size - 1, canvas_size - 1], radius=18 * scale, fill=255
        )

    # Halo blanc translucide en haut a gauche (opacite 0,12).
    overlay = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).ellipse(
        [(16 - 20) * scale, (12 - 20) * scale, (16 + 20) * scale, (12 + 20) * scale],
        fill=(255, 255, 255, 31),
    )
    base = Image.alpha_composite(base, overlay)

    draw = ImageDraw.Draw(base)
    draw.polygon([(x * scale, y * scale) for x, y in droplet_points()], fill=(255, 255, 255, 255))
    cx, cy, r = 32 * scale, 29 * scale, 8.4 * scale
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(0x28, 0x4F, 0x41, 255))
    draw.polygon([(x * scale, y * scale) for x, y in inner_droplet_points()], fill=(255, 255, 255, 255))

    result = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    result.paste(base, (0, 0), mask)
    return result.resize((size, size), Image.LANCZOS)


def save(image, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)
    print(f"OK {path.relative_to(ROOT)} ({image.size[0]}x{image.size[1]})")


def main():
    # Web mobile
    web = ROOT / "mobile" / "web"
    save(render(48), web / "favicon.png")
    save(render(192), web / "icons" / "Icon-192.png")
    save(render(512), web / "icons" / "Icon-512.png")
    save(render(192, maskable=True), web / "icons" / "Icon-maskable-192.png")
    save(render(512, maskable=True), web / "icons" / "Icon-maskable-512.png")

    # Android
    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    res = ROOT / "mobile" / "android" / "app" / "src" / "main" / "res"
    for density, size in densities.items():
        save(render(size), res / f"mipmap-{density}" / "ic_launcher.png")
    # Textures de demarrage Android (logo centre sur fond vert profond).
    for density, size in {"mdpi": 120, "hdpi": 180, "xhdpi": 240, "xxhdpi": 360, "xxxhdpi": 480}.items():
        save(render(size), res / f"drawable-{density}" / "splash_karbur.png")
    # Version ronde pour les lanceurs Android 7+.
    for density, size in densities.items():
        save(render(size, rounded=False), res / f"mipmap-{density}" / "ic_launcher_round.png")

    # Administration web
    public = ROOT / "admin" / "public"
    save(render(48), public / "favicon.png")
    save(render(180), public / "apple-touch-icon.png")
    save(render(512), public / "logo-karbur.png")

    # Rapport / documentation
    docs = ROOT / "docs"
    save(render(512), docs / "logo-karbur.png")


if __name__ == "__main__":
    main()
