#!/usr/bin/env python3
"""Generator pakietu znaku Nexus Pulse — jedno źródło prawdy geometrii.

Znak „Puls": kropka nagrywania (rdzeń) otoczona pierścieniem, którego grubość przebiega jak obwiednia mowy
(fala dźwiękowa zwinięta w okrąg), oraz zewnętrzny pierścień sygnału z przerwami. Jedna idea: nagrywany głos.
Gradient znaku: czerwień nagrywania → fiolet rodziny. Logotyp Figtree: „nexus" Medium + „pulse" Bold.

Uruchomienie z korzenia repozytorium:  python3 design/brand/znak/generuj.py
Wymaga: rsvg-convert (render PNG). Wynik: apps/web/public/brand/, apps/web/public/ikony/, plansza-znaku.png.
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
BRAND = REPO / "apps" / "web" / "public" / "brand"
IKONY = REPO / "apps" / "web" / "public" / "ikony"

REC, IRIS, AMBER = "#FF3D5A", "#7B5CFF", "#FFB14A"
INK, NIGHT, WHITE = "#14121C", "#0A0B12", "#FFFFFF"
MUTED_DARK, MUTED_LIGHT = "#9A9EA9", "#6B6F7B"

# obwiednia mowy: kąty szczytów (stopnie), amplitudy
SZCZYTY = [(24, 0.55), (78, 1.0), (140, 0.45), (200, 0.85), (262, 0.3), (318, 0.7)]
SIGMA = 24.0


def f(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def obwiednia(theta_deg: float) -> float:
    v = 0.0
    for kat, amp in SZCZYTY:
        d = (theta_deg - kat + 180) % 360 - 180
        v += amp * math.exp(-(d * d) / (2 * SIGMA * SIGMA))
    return min(1.0, v)


def paski(kolor: str | None, liczba: int = 32, r0: float = 25.0, grubosc: float = 4.4) -> str:
    """Pierścień kresek: długość każdej kreski wynika z obwiedni mowy (fala dźwiękowa zwinięta w okrąg)."""
    stroke = kolor or "url(#g)"
    out = []
    for i in range(liczba):
        deg = 360 * i / liczba
        th = math.radians(deg - 90)
        dl = 3.0 + 21.0 * obwiednia(deg)
        x0, y0 = 64 + r0 * math.cos(th), 64 + r0 * math.sin(th)
        x1, y1 = 64 + (r0 + dl) * math.cos(th), 64 + (r0 + dl) * math.sin(th)
        out.append(f"M{f(x0)} {f(y0)}L{f(x1)} {f(y1)}")
    return f'<path d="{"".join(out)}" stroke="{stroke}" stroke-width="{grubosc}" stroke-linecap="round" fill="none"/>'


def defs(prefix: str = "") -> str:
    return (
        f'<defs><linearGradient id="g" x1="14" y1="10" x2="116" y2="118" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{AMBER}"/><stop offset="0.32" stop-color="{REC}"/><stop offset="1" stop-color="{IRIS}"/></linearGradient>'
        f'<radialGradient id="d" cx="0.38" cy="0.34" r="0.8"><stop offset="0" stop-color="#FF8A9B"/><stop offset="0.55" stop-color="{REC}"/><stop offset="1" stop-color="#E0183F"/></radialGradient></defs>'
    )


def znak_pelny(kolor: str | None = None, uproszczony: bool = False) -> str:
    """Zawartość znaku w siatce 128: rdzeń „nagrywania" i pierścień kresek mowy. `kolor` = jednolity (mono)."""
    fill_dot = kolor or "url(#d)"
    pasek = paski(kolor, liczba=24 if uproszczony else 32, grubosc=6.0 if uproszczony else 4.4)
    return f'{pasek}<circle cx="64" cy="64" r="{15 if uproszczony else 14}" fill="{fill_dot}"/>'


def svg_znak(kolor: str | None = None, uproszczony: bool = False, viewbox: str = "0 0 128 128") -> str:
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" fill="none">{defs()}{znak_pelny(kolor, uproszczony)}</svg>'


def kafel(rozmiar: int, tlo: str, skala: float, maskable: bool = False, uproszczony: bool = False) -> str:
    """Ikona aplikacji: ciemny kafel z lekką poświatą i znakiem; maskable = pełne tło i mniejszy znak."""
    rx = 0 if maskable else rozmiar * 0.225
    s = skala * rozmiar / 128
    off = (rozmiar - 128 * s) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {rozmiar} {rozmiar}" fill="none">{defs()}'
        f'<defs><radialGradient id="p" cx="0.5" cy="0.5" r="0.62"><stop offset="0" stop-color="#2A1230"/><stop offset="1" stop-color="{tlo}"/></radialGradient></defs>'
        f'<rect width="{rozmiar}" height="{rozmiar}" rx="{f(rx)}" fill="url(#p)"/>'
        f'<g transform="translate({f(off)} {f(off)}) scale({f(s)})">{znak_pelny(None, uproszczony)}</g></svg>'
    )


def logotyp_poziomy(tlo_kolor: str, nexus: str, pulse: str, mono: str | None = None) -> str:
    w, h = 560, 128
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" fill="none">{defs()}'
        f'<g>{znak_pelny(mono)}</g>'
        f'<text x="150" y="82" font-family="Figtree, Inter, system-ui, sans-serif" font-size="58" letter-spacing="-1.5">'
        f'<tspan font-weight="500" fill="{nexus}">nexus</tspan><tspan font-weight="800" fill="{pulse}" dx="12">pulse</tspan></text></svg>'
    )


def logotyp_pionowy(nexus: str, pulse: str, mono: str | None = None) -> str:
    w, h = 360, 280
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" fill="none">{defs()}'
        f'<g transform="translate(116 0)">{znak_pelny(mono)}</g>'
        f'<text x="180" y="205" text-anchor="middle" font-family="Figtree, Inter, system-ui, sans-serif" font-size="56" letter-spacing="-1.5">'
        f'<tspan font-weight="500" fill="{nexus}">nexus</tspan><tspan font-weight="800" fill="{pulse}" dx="12">pulse</tspan></text>'
        f'<text x="180" y="250" text-anchor="middle" font-family="Figtree, Inter, system-ui, sans-serif" font-size="20" font-weight="500" fill="{nexus}" letter-spacing="3">TWÓJ GŁOS. ŻYWA ODPOWIEDŹ.</text></svg>'
    )


def zapisz(path: Path, tresc: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(tresc, encoding="utf-8")


def png(svg: Path, out: Path, w: int, h: int | None = None, tlo: str | None = None) -> None:
    cmd = ["rsvg-convert", "-w", str(w)]
    if h:
        cmd += ["-h", str(h)]
    if tlo:
        cmd += ["-b", tlo]
    cmd += ["-o", str(out), str(svg)]
    subprocess.run(cmd, check=True)


def main() -> None:
    # znak i warianty jednobarwne
    zapisz(BRAND / "svg" / "symbol.svg", svg_znak())
    zapisz(BRAND / "svg" / "symbol-mono-dark.svg", svg_znak(INK))
    zapisz(BRAND / "svg" / "symbol-mono-white.svg", svg_znak(WHITE))
    zapisz(BRAND / "svg" / "mark-dark.svg", svg_znak(INK, True))
    zapisz(BRAND / "svg" / "mark-white.svg", svg_znak(WHITE, True))
    zapisz(IKONY / "sygnet.svg", svg_znak())
    # logotypy
    zapisz(BRAND / "svg" / "logo-horizontal-on-dark.svg", logotyp_poziomy(NIGHT, MUTED_DARK, WHITE))
    zapisz(BRAND / "svg" / "logo-horizontal-on-light.svg", logotyp_poziomy("#FFFFFF", MUTED_LIGHT, INK))
    zapisz(BRAND / "svg" / "logo-horizontal-mono-dark.svg", logotyp_poziomy("#FFFFFF", INK, INK, INK))
    zapisz(BRAND / "svg" / "logo-horizontal-mono-white.svg", logotyp_poziomy(NIGHT, WHITE, WHITE, WHITE))
    zapisz(BRAND / "svg" / "logo-vertical-on-dark.svg", logotyp_pionowy(MUTED_DARK, WHITE))
    zapisz(BRAND / "svg" / "logo-vertical-on-light.svg", logotyp_pionowy(MUTED_LIGHT, INK))
    zapisz(BRAND / "svg" / "logo-vertical-mono-dark.svg", logotyp_pionowy(INK, INK, INK))
    zapisz(BRAND / "svg" / "logo-vertical-mono-white.svg", logotyp_pionowy(WHITE, WHITE, WHITE))
    # ikony aplikacji i favicony
    zapisz(IKONY / "ikona-192.svg", kafel(192, NIGHT, 0.80))
    zapisz(IKONY / "ikona-512.svg", kafel(512, NIGHT, 0.80))
    zapisz(IKONY / "ikona-maskable-512.svg", kafel(512, NIGHT, 0.62, maskable=True))
    zapisz(IKONY / "favicon.svg", kafel(64, NIGHT, 0.92, uproszczony=True))
    zapisz(IKONY / "favicon-16.svg", kafel(16, NIGHT, 0.98, uproszczony=True))
    # rastry
    png(BRAND / "svg" / "symbol.svg", BRAND / "png" / "symbol-1024.png", 1024, 1024, NIGHT)
    png(BRAND / "svg" / "logo-horizontal-on-dark.svg", BRAND / "png" / "logo-horizontal-on-dark-1024.png", 1024, None, NIGHT)
    png(BRAND / "svg" / "logo-horizontal-on-light.svg", BRAND / "png" / "logo-horizontal-on-light-1024.png", 1024, None, "#FFFFFF")
    png(BRAND / "svg" / "logo-vertical-on-dark.svg", BRAND / "png" / "logo-vertical-on-dark-1024.png", 1024, None, NIGHT)
    png(IKONY / "ikona-192.svg", IKONY / "ikona-192.png", 192)
    png(IKONY / "ikona-512.svg", IKONY / "ikona-512.png", 512)
    png(IKONY / "ikona-maskable-512.svg", IKONY / "ikona-maskable-512.png", 512)
    png(IKONY / "favicon.svg", IKONY / "favicon-32.png", 32)
    png(IKONY / "favicon-16.svg", IKONY / "favicon-16.png", 16)
    zapisz(HERE / "apple-touch.svg", kafel(180, NIGHT, 0.80, maskable=True))
    png(HERE / "apple-touch.svg", IKONY / "apple-touch-icon.png", 180)
    (HERE / "apple-touch.svg").unlink()
    # plansza znaku
    plansza = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 640">'
        f'<rect width="1200" height="640" fill="{NIGHT}"/>'
        f'<g transform="translate(60 60) scale(3.6)">{defs()}{znak_pelny()}</g>'
        f'<g transform="translate(560 60)"><svg width="560" height="128" viewBox="0 0 560 128">{logotyp_poziomy(NIGHT, MUTED_DARK, WHITE)[logotyp_poziomy(NIGHT, MUTED_DARK, WHITE).index(">") + 1:-6]}</svg></g>'
        f'<g transform="translate(560 220)"><rect width="1" height="1" fill="none"/></g>'
        '</svg>'
    )
    zapisz(HERE / "plansza-znaku.svg", plansza)
    png(HERE / "plansza-znaku.svg", HERE / "plansza-znaku.png", 1200)


if __name__ == "__main__":
    main()
