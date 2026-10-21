# docs/marka/twarz — potok budowy twarzy 3D Nexus Ziko

## Cel
Droga od portretu referencyjnego męskiej głowy do modelu glTF z kluczami kształtu, który animuje aplikacja:
1. portret referencyjny (generator obrazu Z-Image w studiu projektowym; front, neutralny, ciemne tło),
2. wycięcie tła (`rembg`), 3. gęsta siatka głowy (`hunyuan3d`, ~350 tys. wierzchołków; `sf3d` dawał spłaszczone
popiersie bez oczu — porzucone), 4. decymacja do 90 tys. ścian, wygładzenie i klucze kształtu `jawOpen`, `mouthSmile`,
`browUp` (`shape-keys.py --sciany 90000 --wygladz 2` w `python-bpy`), 5. kompresja Draco (`gltf-transform`),
6. zasób `apps/web/public/face/glowa.glb` (poza gitem; artefakt w `build/face-3d/dist` projektu, źródła w `v2/`).
Model nie ma tekstur ani UV: „szklaną" skórę, sieć neuronową (komórki Woronoja z impulsami), oświetlenie, oczy i tło
daje kod sceny (`packages/face/src/{skora.ts,GltfFace.tsx,Tlo.tsx,Efekty.tsx}`), spójny z sygnaturą stanów `@nexus-ziko/ui`.

## Kto korzysta
Sesje budowy twarzy (studio `design-studio-3d`), `packages/face`, `deploy/steps/build` (kopiuje artefakt).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `shape-keys.py` | skrypt bpy: klucze kształtu i eksport GLB z morph targets | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta; modele i rendery leżą w `build/face-3d` projektu.
