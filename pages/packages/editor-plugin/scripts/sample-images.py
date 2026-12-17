#!/usr/bin/env python3
"""
Draws the sample pictures that ship with the page templates (avatars, a cover, product and hero
images) and writes them, with a TypeScript module that embeds them, into src/samples/.

They are original flat illustrations, drawn here with Pillow: no photographs, no real people,
no brands. Run from this package:  python3 scripts/sample-images.py
Every shape is drawn at 4x and scaled down, so edges are smooth.
"""
import base64
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

S = 4  # supersampling
OUT = Path(__file__).resolve().parent.parent / "src" / "samples"
IMG = OUT / "img"


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Canvas:
    def __init__(self, w, h, top, bottom=None, angle_vertical=True):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * S, h * S))
        top, bottom = hexc(top), hexc(bottom or top)
        px = ImageDraw.Draw(self.img)
        n = h * S if angle_vertical else w * S
        for i in range(n):
            c = lerp(top, bottom, i / max(1, n - 1))
            if angle_vertical:
                px.line([(0, i), (w * S, i)], fill=c)
            else:
                px.line([(i, 0), (i, h * S)], fill=c)
        self.d = ImageDraw.Draw(self.img, "RGBA")

    def _s(self, v):
        return [x * S for x in v]

    def ellipse(self, box, fill):
        self.d.ellipse(self._s(box), fill=hexc(fill) if isinstance(fill, str) else fill)

    def rect(self, box, fill, r=0):
        f = hexc(fill) if isinstance(fill, str) else fill
        if r:
            self.d.rounded_rectangle(self._s(box), radius=r * S, fill=f)
        else:
            self.d.rectangle(self._s(box), fill=f)

    def poly(self, pts, fill):
        self.d.polygon([(x * S, y * S) for x, y in pts], fill=hexc(fill) if isinstance(fill, str) else fill)

    def line(self, pts, fill, width=2):
        self.d.line([(x * S, y * S) for x, y in pts], fill=hexc(fill) if isinstance(fill, str) else fill, width=int(width * S), joint="curve")

    def arc(self, box, start, end, fill, width=2):
        self.d.arc(self._s(box), start, end, fill=hexc(fill) if isinstance(fill, str) else fill, width=int(width * S))

    def save(self, name, quality=80):
        out = self.img.resize((self.w, self.h), Image.LANCZOS)
        path = IMG / f"{name}.webp"
        out.save(path, "WEBP", quality=quality, method=6)
        return path, self.w, self.h


def alpha(hexcolour, a):
    return hexc(hexcolour) + (a,)


# ---- avatars: 256 x 256 --------------------------------------------------------------------


def avatar(name, bg1, bg2, skin, shirt, hair, hair_style, extras=()):
    c = Canvas(256, 256, bg1, bg2)
    shade = lerp(hexc(skin), (0, 0, 0), 0.12)
    # soft backdrop shapes
    c.ellipse((-40, 150, 120, 310), alpha("#FFFFFF", 40))
    c.ellipse((150, -50, 320, 120), alpha("#FFFFFF", 36))
    # hair behind the head
    if hair_style == "afro":
        c.ellipse((58, 28, 198, 158), hair)
    elif hair_style == "long":
        c.rect((74, 70, 182, 190), hair, r=40)
    elif hair_style == "bun":
        c.ellipse((104, 22, 152, 66), hair)
    # shoulders and neck
    c.ellipse((20, 176, 236, 400), shirt)
    c.rect((110, 140, 146, 190), skin, r=10)
    c.rect((110, 160, 146, 190), shade, r=10)
    # collar
    c.poly([(104, 186), (128, 214), (152, 186), (128, 196)], alpha("#FFFFFF", 150))
    # head
    c.ellipse((82, 58, 174, 168), skin)
    c.ellipse((76, 100, 90, 128), skin)
    c.ellipse((166, 100, 180, 128), skin)
    # hair on top
    if hair_style == "afro":
        c.ellipse((80, 40, 176, 112), hair)
    elif hair_style == "short":
        c.ellipse((80, 44, 176, 118), hair)
        c.rect((80, 90, 176, 112), skin)
        c.ellipse((82, 84, 174, 110), skin)
        c.ellipse((80, 44, 176, 100), hair)
    elif hair_style == "long":
        c.ellipse((80, 46, 176, 112), hair)
        c.rect((76, 84, 96, 178), hair, r=10)
        c.rect((160, 84, 180, 178), hair, r=10)
        c.ellipse((88, 76, 168, 112), skin)
        c.ellipse((80, 46, 176, 100), hair)
    elif hair_style == "bun":
        c.ellipse((80, 46, 176, 108), hair)
        c.ellipse((88, 78, 168, 112), skin)
        c.ellipse((80, 46, 176, 98), hair)
    # face
    c.ellipse((107, 106, 117, 118), "#2B1B14")
    c.ellipse((139, 106, 149, 118), "#2B1B14")
    c.arc((108, 120, 148, 152), 25, 155, "#7A3B2A", width=3)
    c.ellipse((98, 124, 112, 134), alpha("#E4572E", 50))
    c.ellipse((144, 124, 158, 134), alpha("#E4572E", 50))
    for extra in extras:
        if extra == "beard":
            c.ellipse((88, 118, 168, 180), hair)
            c.ellipse((98, 112, 158, 160), skin)
            c.arc((108, 126, 148, 152), 25, 155, "#F5D5C8", width=3)
            c.ellipse((107, 106, 117, 118), "#2B1B14")
            c.ellipse((139, 106, 149, 118), "#2B1B14")
        if extra == "glasses":
            c.ellipse((100, 101, 124, 123), (0, 0, 0, 0))
            c.d.ellipse([100 * S, 101 * S, 124 * S, 123 * S], outline=hexc("#1F2937"), width=3 * S)
            c.d.ellipse([132 * S, 101 * S, 156 * S, 123 * S], outline=hexc("#1F2937"), width=3 * S)
            c.line([(124, 112), (132, 112)], "#1F2937", 3)
    return c.save(f"avatar-{name}", 82)


# ---- cover: 900 x 300 ----------------------------------------------------------------------


def cover_dawn():
    c = Canvas(900, 300, "#FDE68A", "#34D399")
    c.ellipse((600, 40, 740, 180), alpha("#FFF7ED", 235))
    c.ellipse((580, 20, 760, 200), alpha("#FFF7ED", 60))
    for i, (col, base, amp, ph) in enumerate([("#10B981", 210, 36, 0.0), ("#059669", 240, 30, 1.6), ("#047857", 270, 24, 3.1)]):
        pts = [(0, 300)] + [(x, base + amp * math.sin(x / 120 + ph)) for x in range(0, 901, 10)] + [(900, 300)]
        c.poly(pts, col)
    # a few acacia-style trees
    for x, y in [(160, 214), (300, 226), (770, 232)]:
        c.rect((x - 2, y, x + 2, y + 26), "#064E3B")
        c.ellipse((x - 26, y - 12, x + 26, y + 6), "#065F46")
    return c.save("cover-dawn", 78)


# ---- products and heroes: 640 x 480 --------------------------------------------------------


def product_scarf():
    c = Canvas(640, 480, "#FED7AA", "#FDBA74")
    c.ellipse((90, 380, 550, 440), alpha("#7C2D12", 40))
    stripes = ["#B91C1C", "#F59E0B", "#065F46", "#F59E0B", "#B91C1C"]
    # folded scarf: three stacked bands, slightly offset
    for i, y in enumerate((120, 190, 260)):
        off = (-14, 10, -6)[i]
        c.rect((110 + off, y, 530 + off, y + 80), "#FFF7ED", r=14)
        for j, col in enumerate(stripes):
            c.rect((140 + off + j * 16, y, 154 + off + j * 16, y + 80), col)
            c.rect((470 + off - j * 16, y, 484 + off - j * 16, y + 80), col)
        for k in range(0, 420, 8):
            c.line([(110 + off + k, y + 80), (110 + off + k, y + 96)], "#FFF7ED", 3)
    return c.save("product-scarf", 80)


def product_basket():
    c = Canvas(640, 480, "#FDE68A", "#FCD34D")
    c.ellipse((130, 400, 510, 450), alpha("#78350F", 45))
    # mesob: woven pedestal with a domed lid
    c.poly([(210, 250), (430, 250), (470, 410), (170, 410)], "#B45309")
    # woven rows: horizontal bands that follow the sides of the base
    for i, y in enumerate(range(262, 410, 18)):
        t = (y - 250) / 160
        left, right = 210 - 40 * t, 430 + 40 * t
        c.line([(left + 3, y), (right - 3, y)], "#78350F", 3)
        for x in range(int(left) + 8 + (i % 2) * 10, int(right) - 6, 20):
            c.line([(x, y), (x, y + 18)], "#D97706", 3)
    c.rect((160, 232, 480, 262), "#92400E", r=12)
    c.ellipse((190, 90, 450, 250), "#F59E0B")
    c.ellipse((190, 90, 450, 250), alpha("#FFFFFF", 0))
    for k in range(7):
        c.arc((190 + k * 16, 90, 450 - k * 16, 250), 180, 360, "#B45309", width=3)
    c.ellipse((300, 70, 340, 100), "#92400E")
    return c.save("product-basket", 80)


def product_cups():
    c = Canvas(640, 480, "#E7E5E4", "#D6D3D1")
    c.ellipse((70, 370, 570, 440), alpha("#292524", 40))
    for i, x in enumerate((110, 250, 390)):
        col = ("#C2410C", "#9A3412", "#B45309")[i]
        c.poly([(x, 250), (x + 120, 250), (x + 104, 350), (x + 16, 350)], col)
        c.ellipse((x, 238, x + 120, 266), "#44403C")
        c.ellipse((x + 6, 242, x + 114, 262), "#78350F")
        c.ellipse((x - 10, 340, x + 130, 372), "#F5F5F4")
        c.arc((x + 100, 262, x + 150, 322), 270, 90, col, width=7)
    for x in (170, 310, 450):
        c.arc((x - 18, 150, x + 18, 230), 90, 270, alpha("#FFFFFF", 150), width=5)
    return c.save("product-cups", 80)


def product_gift():
    c = Canvas(640, 480, "#FBCFE8", "#F9A8D4")
    c.ellipse((130, 390, 510, 440), alpha("#831843", 40))
    c.rect((170, 220, 470, 410), "#9D174D", r=10)
    c.rect((150, 170, 490, 240), "#BE185D", r=10)
    c.rect((300, 170, 340, 410), "#FDE68A")
    c.poly([(320, 170), (230, 100), (210, 150)], "#FDE68A")
    c.poly([(320, 170), (410, 100), (430, 150)], "#FDE68A")
    c.ellipse((298, 150, 342, 194), "#FBBF24")
    # scarf peeking out
    c.rect((190, 200, 280, 226), "#065F46", r=8)
    return c.save("product-gift", 80)


def hero_cafe():
    c = Canvas(640, 480, "#FEF3C7", "#FCD34D")
    c.ellipse((120, 360, 520, 440), alpha("#78350F", 45))
    c.ellipse((130, 330, 510, 420), "#FFFBEB")
    c.rect((190, 190, 450, 380), "#B45309", r=40)
    c.ellipse((190, 160, 450, 230), "#92400E")
    c.ellipse((204, 168, 436, 222), "#451A03")
    c.arc((420, 220, 520, 320), 270, 90, "#B45309", width=14)
    for x, y in ((250, 60), (320, 40), (390, 60)):
        c.arc((x - 22, y, x + 22, y + 110), 90, 270, alpha("#B45309", 150), width=8)
    for x, y in ((90, 350), (540, 370), (80, 130), (560, 120)):
        c.ellipse((x - 16, y - 24, x + 16, y + 24), "#78350F")
        c.line([(x - 12, y - 6), (x + 12, y + 6)], "#FDE68A", 3)
    return c.save("hero-cafe", 80)


def hero_phone():
    c = Canvas(640, 480, "#1E3A8A", "#0B1B3A")
    for x, y, r in ((90, 100, 6), (540, 70, 4), (570, 300, 7), (70, 380, 5), (300, 40, 3)):
        c.ellipse((x - r, y - r, x + r, y + r), alpha("#FBBF24", 200))
    c.ellipse((470, 330, 590, 450), "#F59E0B")
    c.ellipse((486, 346, 574, 434), "#FBBF24")
    c.rect((220, 40, 420, 450), "#0F172A", r=34)
    c.rect((232, 56, 408, 434), "#EFF6FF", r=24)
    c.rect((270, 78, 370, 94), "#CBD5E1", r=8)
    c.ellipse((290, 140, 350, 200), "#10B981")
    c.line([(306, 170), (318, 182), (336, 158)], "#FFFFFF", 6)
    c.rect((262, 230, 378, 246), "#1E3A8A", r=8)
    c.rect((282, 258, 358, 270), "#94A3B8", r=6)
    for i in range(3):
        y = 296 + i * 42
        c.rect((252, y, 388, y + 32), "#DBEAFE", r=10)
        c.ellipse((260, y + 6, 280, y + 26), "#FBBF24")
        c.rect((290, y + 11, 350, y + 21), "#93C5FD", r=5)
    c.ellipse((100, 280, 170, 350), "#FBBF24")
    c.ellipse((112, 292, 158, 338), "#F59E0B")
    return c.save("hero-phone", 80)


def hero_event():
    c = Canvas(640, 480, "#831843", "#1E1B4B")
    # spotlight cones
    c.poly([(120, 0), (60, 340), (260, 340)], alpha("#FBCFE8", 46))
    c.poly([(520, 0), (380, 340), (580, 340)], alpha("#FDE68A", 46))
    c.poly([(320, 0), (230, 340), (410, 340)], alpha("#FFFFFF", 36))
    # stage
    c.rect((0, 330, 640, 480), "#312E81")
    c.rect((0, 330, 640, 348), "#4C1D95")
    # performer silhouette with a microphone
    c.ellipse((298, 200, 342, 246), "#0F0A1F")
    c.poly([(290, 250), (350, 250), (366, 332), (274, 332)], "#0F0A1F")
    c.line([(352, 272), (386, 232)], "#0F0A1F", 7)
    c.ellipse((380, 222, 396, 238), "#FBBF24")
    # crowd
    for i in range(14):
        x = 20 + i * 46 + (12 if i % 2 else 0)
        y = 410 + (10 if i % 2 else 0)
        c.ellipse((x - 20, y - 20, x + 20, y + 20), "#0F0A1F")
        c.ellipse((x - 30, y + 14, x + 30, y + 80), "#0F0A1F")
    # confetti and notes
    for x, y, col in ((90, 120, "#FBBF24"), (560, 140, "#F472B6"), (210, 80, "#A78BFA"), (450, 60, "#FDE68A"), (600, 250, "#FBBF24"), (40, 270, "#F472B6")):
        c.ellipse((x - 6, y - 6, x + 6, y + 6), col)
    return c.save("hero-event", 80)


# ---- the sample ids the templates use ------------------------------------------------------


def main():
    IMG.mkdir(parents=True, exist_ok=True)
    made = {
        "tpl_avatar_selam": avatar("selam", "#BBF7D0", "#6EE7B7", "#8D5A3C", "#0E7C66", "#1B1210", "long"),
        "tpl_avatar_dawit": avatar("dawit", "#C4B5FD", "#7C3AED", "#6B3F28", "#5EEAD4", "#120B08", "afro", ("beard",)),
        "tpl_avatar_hanna": avatar("hanna", "#BFDBFE", "#93C5FD", "#A9724A", "#1F3A93", "#1B1210", "bun"),
        "tpl_avatar_yonas": avatar("yonas", "#E7E5E4", "#D6D3D1", "#7A4B30", "#44403C", "#120B08", "short", ("glasses",)),
        "tpl_avatar_tigist": avatar("tigist", "#FED7AA", "#FDBA74", "#92603F", "#C2410C", "#1B1210", "long"),
        "tpl_cover_dawn": cover_dawn(),
        "tpl_product_scarf": product_scarf(),
        "tpl_product_basket": product_basket(),
        "tpl_product_cups": product_cups(),
        "tpl_product_gift": product_gift(),
        "tpl_hero_cafe": hero_cafe(),
        "tpl_hero_phone": hero_phone(),
        "tpl_hero_event": hero_event(),
    }
    entries = {}
    for sample_id, (path, w, h) in made.items():
        data = path.read_bytes()
        entries[sample_id] = {"name": path.name, "type": "image/webp", "width": w, "height": h, "data": base64.b64encode(data).decode()}
        print(f"{sample_id:22} {w}x{h} {len(data) / 1024:5.1f} KB")
    ts = (
        "// Generated by scripts/sample-images.py: do not edit. Original illustrations for the page templates.\n"
        "export interface SampleImage { name: string; type: string; width: number; height: number; data: string }\n"
        f"export const SAMPLE_IMAGES: Record<string, SampleImage> = {json.dumps(entries, indent=1)};\n"
    )
    (OUT / "images.generated.ts").write_text(ts)


if __name__ == "__main__":
    main()
