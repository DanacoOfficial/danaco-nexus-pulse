# docs/marka/twarz — potok budowy twarzy 3D Nexus Ziko

## Cel
Droga od portretu referencyjnego męskiej głowy do modelu glTF z kluczami kształtu, który animuje aplikacja:
1. portret referencyjny (generator obrazu Z-Image w studiu projektowym; front, neutralny, ciemne tło),
2. wycięcie tła (`rembg`), 3. model z UV i teksturą (`sf3d`), 4. klucze kształtu `jawOpen`, `mouthSmile`, `browUp`
(`shape-keys.py` w `python-bpy`), 5. optymalizacja pod przeglądarkę (`gltf-transform`, Draco + WebP),
6. zasób `apps/web/public/face/glowa.glb` (poza gitem; artefakt w `build/face-3d` projektu).
„Szklaną" skórę, siatkę neuronową i świecenie daje materiał w `packages/face/src/GltfFace.tsx`, nie tekstura.

## Kto korzysta
Sesje budowy twarzy (studio `design-studio-3d`), `packages/face`, `deploy/steps/build` (kopiuje artefakt).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `shape-keys.py` | skrypt bpy: klucze kształtu i eksport GLB z morph targets | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta; modele i rendery leżą w `build/face-3d` projektu.
