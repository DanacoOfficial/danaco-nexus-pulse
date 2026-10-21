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
    p.add_argument("--tekstura", default="", help="portret PNG z alfą rzutowany frontalnie jako tekstura (UV planarne)")
    p.add_argument("--nos", default="", help="czubek nosa w portrecie X,Y (piksele, początek w lewym dolnym rogu; punkty-twarzy.py)")
    return p.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])


def rzutuj_portret(ob: bpy.types.Object, sciezka: str, nos: str = "") -> None:
    """UV planarne z przodu (Blender: przód = -Y; u z X, v z Z) i materiał z portretem. Siatka hunyuan3d powstała z tego
    samego portretu, więc obrys alfy obrazu odpowiada obrysowi siatki — mapowanie po obwiedniach obu."""
    me = ob.data
    img = bpy.data.images.load(os.path.abspath(sciezka))
    w, h = img.size
    px = list(img.pixels)
    xs, ys = [], []
    for j in range(h):
        for i in range(w):
            if px[(j * w + i) * 4 + 3] > 0.5:
                xs.append(i)
                ys.append(j)
    ix0, ix1, iy0 = min(xs), max(xs), min(ys)
    wsp = [ob.matrix_world @ v.co for v in me.vertices]
    minx, maxx = min(c.x for c in wsp), max(c.x for c in wsp)
    minz = min(c.z for c in wsp)
    # skala jednolita z szerokości (obrys siatki ↔ obrys alfy); hunyuan3d dopowiada czubek głowy i podstawę popiersia
    # poza kadrem, więc pion kotwiczy czubek nosa: w portrecie z RetinaFace (--nos), w siatce najbardziej wysunięty
    # wierzchołek przodu (Blender: przód = -Y) w środkowym pasie szerokości
    px_na_j = (ix1 - ix0) / (maxx - minx)
    if nos:
        nx, ny = (float(v) for v in nos.split(","))
        cx = (minx + maxx) / 2
        pas = [c for c in wsp if abs(c.x - cx) < 0.12 * (maxx - minx)]
        czubek = min(pas, key=lambda c: c.y)
        kotwica_x, kotwica_z, kot_px_x, kot_px_y = czubek.x, czubek.z, nx, ny
    else:
        kotwica_x, kotwica_z, kot_px_x, kot_px_y = minx, minz, ix0, iy0
    uv = me.uv_layers.new(name="portret")
    for poly in me.polygons:
        for li in poly.loop_indices:
            c = wsp[me.loops[li].vertex_index]
            uv.data[li].uv = ((kot_px_x + (c.x - kotwica_x) * px_na_j) / w, (kot_px_y + (c.z - kotwica_z) * px_na_j) / h)
    mat = bpy.data.materials.new("portret")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    me.materials.clear()
    me.materials.append(mat)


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
    if a.tekstura:
        rzutuj_portret(ob, a.tekstura, a.nos)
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
