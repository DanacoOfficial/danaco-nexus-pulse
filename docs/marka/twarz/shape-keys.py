#!/usr/bin/env python-bpy
"""Dodaje do modelu głowy (GLB z sf3d) klucze kształtu sterowane w czasie rzeczywistym i eksportuje GLB z morph targets.

Klucze: `jawOpen` (opuszczenie żuchwy — przednia dolna część głowy, miękki spadek), `mouthSmile` (lekkie
uniesienie kącików — przód, pas ust), `browUp` (uniesienie brwi — przód, pas czoła). Dobór regionów po
współrzędnych względem obwiedni (model bez topologii twarzy), więc parametry są proporcjonalne do wysokości.

Uruchomienie (w piaskownicy studia albo na serwerze):
    HOME="$PWD/home" python-bpy shape-keys.py --wejscie glowa.glb --wyjscie glowa-morph.glb
"""
from __future__ import annotations

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector


def argumenty() -> argparse.Namespace:
    p = argparse.ArgumentParser()
    p.add_argument("--wejscie", required=True)
    p.add_argument("--wyjscie", required=True)
    p.add_argument("--jaw", type=float, default=0.09, help="opuszczenie żuchwy jako ułamek wysokości głowy")
    p.add_argument("--sciany", type=int, default=0, help="decymacja do tylu ścian (0 = bez; gęste siatki hunyuan3d)")
    p.add_argument("--wygladz", type=int, default=0, help="iteracje wygładzania po decymacji")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])


def uprosc(ob: bpy.types.Object, sciany: int, wygladz: int) -> None:
    """Decymacja (collapse) i wygładzenie przed kluczami kształtu — siatka hunyuan3d ma ~700 tys. ścian."""
    bpy.context.view_layer.objects.active = ob
    if sciany and len(ob.data.polygons) > sciany:
        m = ob.modifiers.new("decymacja", "DECIMATE")
        m.ratio = sciany / len(ob.data.polygons)
        bpy.ops.object.modifier_apply(modifier=m.name)
    if wygladz:
        m = ob.modifiers.new("wygladzenie", "SMOOTH")
        m.iterations = wygladz
        m.factor = 0.5
        bpy.ops.object.modifier_apply(modifier=m.name)
    for poly in ob.data.polygons:
        poly.use_smooth = True


def glowna_siatka() -> bpy.types.Object:
    siatki = [o for o in bpy.data.objects if o.type == "MESH"]
    if not siatki:
        raise SystemExit("brak siatki w modelu")
    return max(siatki, key=lambda o: len(o.data.vertices))


def falloff(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 0.5 - 0.5 * math.cos(math.pi * t)


def main() -> None:
    a = argumenty()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(a.wejscie))
    ob = glowna_siatka()
    uprosc(ob, a.sciany, a.wygladz)
    me = ob.data
    wsp = [ob.matrix_world @ v.co for v in me.vertices]
    # Układ Blendera po imporcie glTF: Z w górę, przód głowy = -Y (ku widzowi).
    xs, ys, zs = [c.x for c in wsp], [c.y for c in wsp], [c.z for c in wsp]
    minx, maxx, miny, maxy, minz, maxz = min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)
    h = maxz - minz
    przod = miny  # najmniejsze y = przód (Blender: -Y patrzy na widza)
    gl = maxy - miny

    if not me.shape_keys:
        ob.shape_key_add(name="Basis", from_mix=False)

    def dodaj(nazwa, przesuniecie):
        sk = ob.shape_key_add(name=nazwa, from_mix=False)
        for i, v in enumerate(me.vertices):
            c = wsp[i]
            d = przesuniecie(c)
            if d is not None:
                sk.data[i].co = v.co + ob.matrix_world.inverted().to_3x3() @ d

    # jawOpen: dolna przednia część (z < minz + 0.42 h), waga rośnie ku dołowi i ku przodowi
    def jaw(c):
        tz = (minz + 0.42 * h - c.z) / (0.42 * h)
        ty = 1.0 - (c.y - przod) / (0.6 * gl)
        if tz <= 0 or ty <= 0:
            return None
        return Vector((0, 0, -a.jaw * h * falloff(tz) * falloff(ty)))

    # mouthSmile: pas ust (0.28–0.40 h), kąciki w górę i na boki
    def smile(c):
        band = 1.0 - abs((c.z - (minz + 0.34 * h)) / (0.06 * h))
        ty = 1.0 - (c.y - przod) / (0.35 * gl)
        if band <= 0 or ty <= 0:
            return None
        sx = (c.x - (minx + maxx) / 2) / ((maxx - minx) / 2)
        return Vector((0.01 * h * sx, 0, 0.02 * h * abs(sx))) * falloff(band) * falloff(ty)

    # browUp: pas czoła (0.68–0.80 h) do góry
    def brow(c):
        band = 1.0 - abs((c.z - (minz + 0.74 * h)) / (0.06 * h))
        ty = 1.0 - (c.y - przod) / (0.35 * gl)
        if band <= 0 or ty <= 0:
            return None
        return Vector((0, 0, 0.02 * h)) * falloff(band) * falloff(ty)

    dodaj("jawOpen", jaw)
    dodaj("mouthSmile", smile)
    dodaj("browUp", brow)

    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(a.wyjscie),
        export_format="GLB",
        export_morph=True,
        export_morph_normal=False,
        export_apply=False,
    )
    print(f"GOTOWE: {a.wyjscie} wierzcholkow={len(me.vertices)} klucze={[k.name for k in me.shape_keys.key_blocks]}")


if __name__ == "__main__":
    main()
