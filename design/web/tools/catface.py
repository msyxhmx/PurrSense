"""Draws the iOS CatFace (ios/PurrSense/Design/CatFace.swift) as an SVG, so the web mockup shows the same cat.

The geometry is a line-for-line port of CatFace.draw(_:). Usage:
    python3 catface.py out.svg ears eyes muzzle whiskers head [coat]
coat: orange | grey_white | siamese | calico | tuxedo (default orange)
"""
import sys

INK = "#2A211B"
COATS = {
    "orange": ("#EFA863", "#C4702B", "tabby"),
    "grey_white": ("#8B9196", "#FAF5EE", "tuxedo"),
    "tuxedo": ("#4A4542", "#FAF5EE", "tuxedo"),
    "siamese": ("#F0E2CF", "#6B4A36", "points"),
    "calico": ("#F8EEE2", "#D98743", "calico"),
    "grey": ("#B9BCBE", "#83888B", "tabby"),
}


def mix(a, b, s):
    return a + (b - a) * min(max(s, 0), 2) / 2


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def draw(ears, eyes, muzzle, whiskers, head, coat="orange"):
    fur, marks, pattern = COATS[coat]
    out = []
    stroke = f'stroke="{INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'
    drop = mix(0, 20, head)
    body_fill = fur if pattern == "points" else marks if pattern == "calico" else fur
    out.append(f'<path d="M36 204 C44 140 156 140 164 204" fill="{body_fill}" {stroke}/>')
    if pattern == "tuxedo":
        out.append(f'<ellipse cx="100" cy="190" rx="20" ry="30" fill="{marks}"/>')
    out.append(f'<g transform="translate(0 {f(drop)})">')
    for side in (-1, 1):
        def pt(dx, y):
            return (100 + side * dx, y)
        tip = pt(mix(50, 84, ears), mix(20, 62, ears))
        outer, inner = pt(62, 92), pt(16, 62)
        c1 = pt(mix(62, 80, ears), mix(52, 78, ears))
        c2 = pt(mix(30, 46, ears), mix(32, 52, ears))
        ear_fill = marks if pattern == "points" or (pattern == "calico" and side > 0) else fur
        out.append(f'<path d="M{f(outer[0])} {f(outer[1])} Q{f(c1[0])} {f(c1[1])} {f(tip[0])} {f(tip[1])} '
                   f'Q{f(c2[0])} {f(c2[1])} {f(inner[0])} {f(inner[1])}" fill="{ear_fill}" {stroke}/>')
        mid = ((outer[0] + inner[0]) / 2, (outer[1] + inner[1]) / 2)
        def toward(p, k):
            return (mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k)
        a, b, c = toward(outer, .5), toward(tip, .72), toward(inner, .5)
        op = 0.5 if pattern == "points" else 0.8
        out.append(f'<path d="M{f(a[0])} {f(a[1])} L{f(b[0])} {f(b[1])} L{f(c[0])} {f(c[1])} Z" fill="#E9A99A" fill-opacity="{op}"/>')
    head_d = "M100 58 C146 58 168 84 168 114 C168 146 138 164 100 164 C62 164 32 146 32 114 C32 84 54 58 100 58 Z"
    out.append(f'<clipPath id="h"><path d="{head_d}"/></clipPath>')
    out.append(f'<path d="{head_d}" fill="{fur}"/>')
    inside = []
    if pattern == "tabby":
        for x, h in ((84, 20), (100, 26), (116, 20)):
            inside.append(f'<path d="M{x} 60 L{f(100 + (x - 100) * .7)} {60 + h}" stroke="{marks}" stroke-width="6" stroke-linecap="round"/>')
        for side in (-1, 1):
            for y in (112, 126):
                inside.append(f'<path d="M{100 + side * 70} {y} L{100 + side * 52} {y + 2}" stroke="{marks}" stroke-width="4" stroke-linecap="round"/>')
    elif pattern == "tuxedo":
        inside.append(f'<path d="M100 84 Q116 132 152 172 L48 172 Q84 132 100 84 Z" fill="{marks}"/>')
    elif pattern == "calico":
        inside.append(f'<ellipse cx="142" cy="76" rx="38" ry="32" fill="{marks}"/>')
        inside.append('<ellipse cx="42" cy="86" rx="24" ry="24" fill="#5A504A"/>')
    elif pattern == "points":
        inside.append(f'<ellipse cx="100" cy="130" rx="34" ry="34" fill="{marks}" fill-opacity="0.75"/>')
    if inside:
        out.append('<g clip-path="url(#h)">' + "".join(inside) + "</g>")
    out.append(f'<path d="{head_d}" fill="none" {stroke}/>')
    dark = pattern == "tuxedo"
    for side in (-1, 1):
        cx, cy = 100 + side * 28, 106
        h, w = mix(12, 2, eyes), 14
        eye = (f"M{f(cx - w)} {f(cy - side)} Q{f(cx)} {f(cy - h * 1.9)} {f(cx + w)} {f(cy + side)} "
               f"Q{f(cx)} {f(cy + h * 1.7)} {f(cx - w)} {f(cy - side)} Z")
        cid = f"e{side + 1}"
        out.append(f'<clipPath id="{cid}"><path d="{eye}"/></clipPath>')
        out.append(f'<path d="{eye}" fill="#E9D36A"/>')
        glint = f'<ellipse cx="{cx - 1}" cy="{cy - 5}" rx="2" ry="2" fill="#FFFFFF"/>' if eyes < 1.4 else ""
        out.append(f'<g clip-path="url(#{cid})"><ellipse cx="{cx}" cy="{cy}" rx="5" ry="12" fill="{INK}"/>{glint}</g>')
        out.append(f'<path d="{eye}" fill="none" stroke="{"#171210" if dark else INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    mw, mh = mix(22, 30, muzzle), mix(17, 10, muzzle)
    if pattern == "points":
        light, lop = "#8A6750", 1
    else:
        light, lop = "#FFFFFF", 1 if pattern == "tuxedo" else 0.6
    for side in (-1, 1):
        out.append(f'<ellipse cx="{f(100 + side * mw * .62)}" cy="{f(138)}" rx="{f(mw * .76)}" ry="{f(mh)}" fill="{light}" fill-opacity="{lop}"/>')
    out.append('<path d="M91 122 Q100 118 109 122 Q107 130 100 132 Q93 130 91 122 Z" fill="#C8695A"/>')
    for side in (-1, 1):
        out.append(f'<path d="M100 132 L100 138 Q{100 + side * 10} {f(mix(152, 140, muzzle))} {f(100 + side * mix(16, 22, muzzle))} {f(mix(140, 142, muzzle))}" '
                   f'fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
    wcol = "#8B837B" if pattern == "tuxedo" else INK
    for side in (-1, 1):
        for i, dy in enumerate((-6, 0, 6)):
            sx, sy = 100 + side * 30, 136 + dy * .7
            spread = [mix(-4, -6, whiskers), mix(8, 0, whiskers), mix(20, 6, whiskers)][i]
            ex, ey = 100 + side * mix(88, 92, whiskers), 136 + spread + mix(8, -10, whiskers)
            bow = mix(-12, 0, whiskers)
            out.append(f'<path d="M{f(sx)} {f(sy)} Q{f((sx + ex) / 2)} {f((sy + ey) / 2 + bow)} {f(ex)} {f(ey)}" fill="none" stroke="{wcol}" stroke-width="2.4" stroke-linecap="round"/>')
    out.append("</g>")
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">'
            '<g clip-path="url(#frame)"><clipPath id="frame"><rect width="200" height="200"/></clipPath>'
            + "".join(out) + "</g></svg>")


if __name__ == "__main__":
    path = sys.argv[1]
    nums = [int(x) for x in sys.argv[2:7]]
    coat = sys.argv[7] if len(sys.argv) > 7 else "orange"
    open(path, "w").write(draw(*nums, coat=coat))
