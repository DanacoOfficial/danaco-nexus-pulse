#!/usr/bin/env danaco-twarze
"""Punkty charakterystyczne portretu (RetinaFace z facexlib): czubek nosa i oczy w pikselach.
Wynik: wiersz `nos=X,Y oczy=X1,Y1;X2,Y2` — współrzędne z początkiem w LEWYM DOLNYM rogu (jak bpy image.pixels),
do kotwicy projekcji w shape-keys.py (--nos). Uruchomienie: danaco-twarze punkty-twarzy.py portret.png
"""
import os
import sys

import cv2
import torch
from facexlib.detection import init_detection_model


def main() -> None:
    sciezka = sys.argv[1]
    obraz = cv2.imread(sciezka, cv2.IMREAD_COLOR)
    if obraz is None:
        raise SystemExit("nie można wczytać obrazu")
    h = obraz.shape[0]
    # wagi z dysku (katalog nakładki danaco-twarze), bez pobierania
    wagi = os.environ.get("FACEXLIB_CACHE_DIR") or "/danaco-nexus/danaco-programs/modele/twarze"
    det = init_detection_model("retinaface_resnet50", half=False, device="cpu", model_rootpath=wagi)
    with torch.no_grad():
        wynik = det.detect_faces(obraz, 0.8)
    if len(wynik) == 0:
        raise SystemExit("brak twarzy")
    twarz = max(wynik, key=lambda r: (r[2] - r[0]) * (r[3] - r[1]))
    # układ: [x0,y0,x1,y1,score, le_x,le_y, re_x,re_y, nose_x,nose_y, lm_x,lm_y, rm_x,rm_y]
    le = (twarz[5], h - 1 - twarz[6])
    re = (twarz[7], h - 1 - twarz[8])
    nos = (twarz[9], h - 1 - twarz[10])
    print(f"nos={nos[0]:.1f},{nos[1]:.1f} oczy={le[0]:.1f},{le[1]:.1f};{re[0]:.1f},{re[1]:.1f}")


if __name__ == "__main__":
    main()
