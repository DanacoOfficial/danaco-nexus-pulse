#!/usr/bin/env python3
"""Generator pakietu znaku Nexus Ziko (produkt w rodzinie Danaco Nexus) — jedno źródło prawdy geometrii.

Znak „Spojrzenie": litera „z” jedną linią (grubość 12 j., zakończenia półkoliste) zakreślona wokół punktu
rodziny („Twoja AI”, kropka r 7,5 j. w środku, przekątna przerwana w odstępie 15 j. od środka). Kafel-superelipsa
n = 4,6 (84 j. w siatce 96), gradient Grafit-cyjan 135°, blask 30% z lewego górnego rogu. Logotyp Figtree:
„nexus” Medium + „ziko” Bold; hasło „Nexus, powiedz mi…”.

Uruchomienie z korzenia repozytorium:
    python3 docs/marka/znak/generuj.py
Wymaga: resvg (render PNG). Wynik: apps/web/public/brand/ (SVG, PNG), apps/web/public/ikony/ (PWA, favicon),
docs/marka/znak/plansza-znaku.png.
"""
from __future__ import annotations

import math
import subprocess
import sys
from pathlib import Path

ZNAK = Path(__file__).resolve().parent
REPO = ZNAK.parents[2]
BRAND = REPO / "apps" / "web" / "public" / "brand"
IKONY = REPO / "apps" / "web" / "public" / "ikony"

# --- paleta (tokeny marki Ziko) -------------------------------------------------
GRAFIT_CYJAN = [(0, "#7FEFFF"), (0.32, "#3FB6C9"), (0.66, "#3C5A66"), (1, "#141B22")]
WHITE, INK, NIGHT, CREAM = "#FFFFFF", "#1D1B22", "#0D0F17", "#FBF9F7"
N400, N500 = "#9A9EA9", "#787B87"
KOLORY = {
    "on-light": {"nexus": N500, "ziko": INK, "haslo": "#595D69"},
    "on-dark": {"nexus": N400, "ziko": "#F9FAFE", "haslo": N400},
    "mono-white": {"nexus": WHITE, "ziko": WHITE, "haslo": WHITE},
    "mono-dark": {"nexus": INK, "ziko": INK, "haslo": INK},
}
HASLO = "Nexus, powiedz mi…"

# --- geometria (siatka 96, kafel 84, środek 0;0) ----------------------------------
KAFEL, KAFEL_N = 84, 4.6
LINIA, KROPKA, ODSTEP = 12, 7.5, 15
POL_SZER, POL_WYS = 18, 19
FAVICON = {
    32: dict(n=4.0, w=5, half=8, tall=7.5, dot=3.5, gap=6),
    16: dict(n=3.6, w=2.5, half=4.5, tall=4, dot=2.5, ring=1.2),
}


def f(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def superelipsa(cx, cy, r, n=KAFEL_N, kroki=192) -> str:
    p = []
    for i in range(kroki):
        t = 2 * math.pi * i / kroki
        c, s = math.cos(t), math.sin(t)
        p.append(f"{f(cx + r * math.copysign(abs(c) ** (2 / n), c))} {f(cy + r * math.copysign(abs(s) ** (2 / n), s))}")
    return "M" + "L".join(p) + "Z"


def kolo(cx, cy, r) -> str:
    return f"M{f(cx-r)} {f(cy)}A{f(r)} {f(r)} 0 1 0 {f(cx+r)} {f(cy)}A{f(r)} {f(r)} 0 1 0 {f(cx-r)} {f(cy)}Z"


def stroke(d, w, kolor=WHITE) -> str:
    return (f'<path fill="none" stroke="{kolor}" stroke-width="{f(w)}" stroke-linecap="round" '
            f'stroke-linejoin="round" d="{d}"/>')


def znak(cx, cy, k=1.0, kolor=WHITE) -> str:
    """Litera z wokół kropki; k = skala (1 = kafel 84 j.)."""
    w = LINIA * k
    x0, x1 = cx - POL_SZER * k, cx + POL_SZER * k
    yt, yb = cy - POL_WYS * k, cy + POL_WYS * k
    dx, dy = (x0 - x1), (yb - yt)
    L = math.hypot(dx, dy)
    ux, uy = dx / L, dy / L
    g = ODSTEP * k
    ax, ay = cx - ux * g, cy - uy * g
    bx, by = cx + ux * g, cy + uy * g
    return (stroke(f'M{f(x0)} {f(yt)} L{f(x1)} {f(yt)} L{f(ax)} {f(ay)}', w, kolor)
            + stroke(f'M{f(bx)} {f(by)} L{f(x0)} {f(yb)} L{f(x1)} {f(yb)}', w, kolor)
            + f'<path fill="{kolor}" d="{kolo(cx, cy, KROPKA * k)}"/>')


def gradient(gid) -> str:
    s = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in GRAFIT_CYJAN)
    return f'<linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1">{s}</linearGradient>'


def blask(gid) -> str:
    return (f'<radialGradient id="{gid}" cx="0.25" cy="0.12" r="0.75">'
            f'<stop offset="0" stop-color="{WHITE}" stop-opacity="0.3"/>'
            f'<stop offset="1" stop-color="{WHITE}" stop-opacity="0"/></radialGradient>')


def svg(w, h, tresc, tytul="Nexus Ziko") -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{f(w)}" height="{f(h)}" viewBox="0 0 {f(w)} {f(h)}" '
            f'role="img" aria-label="{tytul}"><title>{tytul}</title>{tresc}</svg>\n')


def kafel(x, y, rozmiar, pid="k", mono=None, z_blaskiem=True) -> tuple[str, str]:
    cx, cy, r = x + rozmiar / 2, y + rozmiar / 2, rozmiar / 2
    k = rozmiar / KAFEL
    obrys = superelipsa(cx, cy, r)
    if mono:
        tlo, zn = mono
        return "", f'<path fill="{tlo}" d="{obrys}"/>' + znak(cx, cy, k, zn)
    defs = gradient(pid + "a") + (blask(pid + "b") if z_blaskiem else "")
    el = f'<path fill="url(#{pid}a)" d="{obrys}"/>'
    if z_blaskiem:
        el += f'<path fill="url(#{pid}b)" d="{obrys}"/>'
    return defs, el + znak(cx, cy, k)


def napis(x, baza, st, schemat, anchor="start") -> str:
    k = KOLORY[schemat]
    return (f'<text x="{f(x)}" y="{f(baza)}" font-family="Figtree" font-size="{st}" letter-spacing="{-0.025 * st:.2f}" '
            f'text-anchor="{anchor}"><tspan font-weight="500" fill="{k["nexus"]}">nexus </tspan>'
            f'<tspan font-weight="700" fill="{k["ziko"]}">ziko</tspan></text>')


def haslo(x, baza, st, schemat, anchor="start") -> str:
    return (f'<text x="{f(x)}" y="{f(baza)}" font-family="Figtree" font-weight="500" font-size="{st}" '
            f'letter-spacing="{0.02 * st:.2f}" fill="{KOLORY[schemat]["haslo"]}" text-anchor="{anchor}">{HASLO}</text>')


def favicon_svg(rozmiar: int) -> str:
    g = FAVICON[rozmiar]
    s = rozmiar
    cx = cy = s / 2
    obrys = superelipsa(cx, cy, s / 2, n=g["n"])
    el = f'<defs>{gradient("f")}</defs><path fill="url(#f)" d="{obrys}"/>'
    x0, x1, yt, yb = cx - g["half"], cx + g["half"], cy - g["tall"], cy + g["tall"]
    if rozmiar == 32:
        dx, dy = (x0 - x1), (yb - yt)
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        ax, ay = cx - ux * g["gap"], cy - uy * g["gap"]
        bx, by = cx + ux * g["gap"], cy + uy * g["gap"]
        el += stroke(f'M{f(x0)} {f(yt)} L{f(x1)} {f(yt)} L{f(ax)} {f(ay)}', g["w"])
        el += stroke(f'M{f(bx)} {f(by)} L{f(x0)} {f(yb)} L{f(x1)} {f(yb)}', g["w"])
        el += f'<path fill="{WHITE}" d="{kolo(cx, cy, g["dot"])}"/>'
    else:
        el += stroke(f'M{f(x0)} {f(yt)} L{f(x1)} {f(yt)} L{f(x0)} {f(yb)} L{f(x1)} {f(yb)}', g["w"])
        el += f'<path fill="url(#f)" d="{kolo(cx, cy, g["dot"] + g["ring"])}"/><path fill="{WHITE}" d="{kolo(cx, cy, g["dot"])}"/>'
    return svg(s, s, el)


# --- wersje -----------------------------------------------------------------------
def sygnet(schemat=None) -> str:
    if schemat == "mono-white":
        return svg(KAFEL, KAFEL, kafel(0, 0, KAFEL, mono=(INK, WHITE))[1])
    if schemat == "mono-dark":
        return svg(KAFEL, KAFEL, kafel(0, 0, KAFEL, mono=(WHITE, INK))[1])
    d, el = kafel(0, 0, KAFEL)
    return svg(KAFEL, KAFEL, f"<defs>{d}</defs>{el}")


def monogram(kolor=WHITE) -> str:
    w, h = 2 * POL_SZER + LINIA, 2 * POL_WYS + LINIA
    return svg(w, h, znak(w / 2, h / 2, 1.0, kolor), tytul="Nexus Ziko — monogram")


def logo_poziome(schemat) -> str:
    d, el = kafel(0, 0, KAFEL, pid="p")
    if schemat.startswith("mono"):
        _, el = kafel(0, 0, KAFEL, mono=(INK, WHITE) if schemat == "mono-white" else (WHITE, INK))
        d = ""
    t = napis(KAFEL + 22, 52, 56, schemat) + haslo(KAFEL + 24, 76, 15, schemat)
    return svg(KAFEL + 22 + 300, KAFEL, (f"<defs>{d}</defs>" if d else "") + el + t, tytul="Nexus Ziko — " + HASLO)


def logo_pionowe(schemat) -> str:
    w = 260
    d, el = kafel((w - KAFEL) / 2, 0, KAFEL, pid="v")
    if schemat.startswith("mono"):
        _, el = kafel((w - KAFEL) / 2, 0, KAFEL, mono=(INK, WHITE) if schemat == "mono-white" else (WHITE, INK))
        d = ""
    t = napis(w / 2, KAFEL + 22 + 30, 40, schemat, "middle") + haslo(w / 2, KAFEL + 22 + 56, 14, schemat, "middle")
    return svg(w, KAFEL + 22 + 66, (f"<defs>{d}</defs>" if d else "") + el + t, tytul="Nexus Ziko — " + HASLO)


def ikona_pwa(rozmiar, maskable=False) -> str:
    if maskable:
        d, el = kafel(0, 0, rozmiar, pid="m", z_blaskiem=True)
        # kwadrat pełny w gradiencie + znak skalowany do 70% (strefa bezpieczna)
        k = rozmiar * 0.70 / KAFEL
        el = (f'<rect width="{rozmiar}" height="{rozmiar}" fill="url(#ma)"/>'
              f'<rect width="{rozmiar}" height="{rozmiar}" fill="url(#mb)"/>' + znak(rozmiar / 2, rozmiar / 2, k))
        return svg(rozmiar, rozmiar, f"<defs>{d}</defs>{el}")
    margines = rozmiar * 6 / 96
    d, el = kafel(margines, margines, rozmiar - 2 * margines, pid="i")
    return svg(rozmiar, rozmiar, f"<defs>{d}</defs>{el}")


def plansza() -> str:
    W, H = 1200, 560
    defs, body = "", f'<rect width="{W}" height="{H}" fill="{NIGHT}"/><rect x="600" width="600" height="{H}" fill="{CREAM}"/>'
    d, el = kafel(50, 50, 200, "a"); defs += d; body += el
    body += napis(280, 150, 52, "on-dark") + haslo(282, 180, 16, "on-dark")
    d, el = kafel(650, 50, 200, "b"); defs += d; body += el
    body += napis(880, 150, 52, "on-light") + haslo(882, 180, 16, "on-light")
    _, el = kafel(50, 300, 100, mono=(INK, WHITE)); body += el
    body += f'<g transform="translate(170 300)">{znak(50, 50, 100 / KAFEL, WHITE)}</g>'
    _, el = kafel(650, 300, 100, mono=(WHITE, INK)); body += el
    body += f'<g transform="translate(770 300)">{znak(50, 50, 100 / KAFEL, INK)}</g>'
    sx = 300
    for sz in (96, 48, 24):
        d, el = kafel(sx, 300 + (96 - sz), sz, f"s{sz}"); defs += d; body += el
        sx += sz + 12
    body += f'<text x="50" y="470" fill="{N400}" font-family="Figtree" font-size="13">mono · monogram · 96 · 48 · 24</text>'
    body += f'<text x="50" y="520" fill="{WHITE}" font-family="Figtree" font-weight="700" font-size="18">Nexus Ziko — znak „Spojrzenie”, paleta Grafit-cyjan</text>'
    return svg(W, H, f"<defs>{defs}</defs>{body}", tytul="Plansza znaku Nexus Ziko")


# --- zapis i render --------------------------------------------------------------------
def zapisz(sciezka: Path, tresc: str) -> None:
    sciezka.parent.mkdir(parents=True, exist_ok=True)
    sciezka.write_text(tresc)


def render(src: Path, dst: Path, w: int | None = None) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = ["resvg", "--sans-serif-family", "Figtree"]
    if w:
        cmd += ["-w", str(w)]
    subprocess.run(cmd + [str(src), str(dst)], check=True, capture_output=True)


def main() -> None:
    for s in ("on-light", "on-dark", "mono-white", "mono-dark"):
        zapisz(BRAND / "svg" / f"logo-horizontal-{s}.svg", logo_poziome(s))
        zapisz(BRAND / "svg" / f"logo-vertical-{s}.svg", logo_pionowe(s))
    zapisz(BRAND / "svg" / "symbol.svg", sygnet())
    zapisz(BRAND / "svg" / "symbol-mono-white.svg", sygnet("mono-white"))
    zapisz(BRAND / "svg" / "symbol-mono-dark.svg", sygnet("mono-dark"))
    zapisz(BRAND / "svg" / "mark-white.svg", monogram(WHITE))
    zapisz(BRAND / "svg" / "mark-dark.svg", monogram(INK))
    for nazwa in ("symbol", "logo-horizontal-on-dark", "logo-horizontal-on-light", "logo-vertical-on-dark"):
        render(BRAND / "svg" / f"{nazwa}.svg", BRAND / "png" / f"{nazwa}-1024.png", w=1024)
    # PWA i favicon
    zapisz(IKONY / "sygnet.svg", sygnet())
    zapisz(IKONY / "favicon.svg", favicon_svg(32))
    zapisz(IKONY / "favicon-16.svg", favicon_svg(16))
    render(IKONY / "favicon.svg", IKONY / "favicon-32.png", w=32)
    render(IKONY / "favicon-16.svg", IKONY / "favicon-16.png", w=16)
    for r in (192, 512):
        zapisz(IKONY / f"ikona-{r}.svg", ikona_pwa(r))
        render(IKONY / f"ikona-{r}.svg", IKONY / f"ikona-{r}.png", w=r)
    zapisz(IKONY / "ikona-maskable-512.svg", ikona_pwa(512, maskable=True))
    render(IKONY / "ikona-maskable-512.svg", IKONY / "ikona-maskable-512.png", w=512)
    render(IKONY / "ikona-512.svg", IKONY / "apple-touch-icon.png", w=180)
    # plansza
    zapisz(ZNAK / "plansza-znaku.svg", plansza())
    render(ZNAK / "plansza-znaku.svg", ZNAK / "plansza-znaku.png", w=1200)
    print("gotowe")


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    main()
