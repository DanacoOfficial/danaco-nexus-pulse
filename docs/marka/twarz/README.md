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

Metadane modelu obok pliku (`glowa.json`, `glowa-k.json`): UV źrenic i nosa z portretu (`punkty-twarzy.py`, układ
glTF: u = x/1536, v = 1 − y/1536) — powieki (mruganie) i poświata tęczówek w kolorze nastroju liczone w shaderze.
Nastrój rozmowy rozpoznaje `services/api/src/providers/nastroj.ts` (komunikat `emocja`), ekspresję twarzy (gesty
głowy, brwi, uśmiech, mruganie, oddech) prowadzi `packages/face/src/ekspresja.ts`.

## Kto korzysta
Sesje budowy twarzy (studio `design-studio-3d`), `packages/face`, `deploy/steps/build` (kopiuje artefakt).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `shape-keys.py` | skrypt bpy: decymacja, projekcja portretu (UV z kotwicą na czubku nosa, `--tekstura`, `--nos`), klucze kształtu i eksport GLB z morph targets | konto projektu | tak |
| `punkty-twarzy.py` | czubek nosa i oczy portretu (RetinaFace, `danaco-twarze`) do kotwicy projekcji i metadanych modelu | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta; modele i rendery leżą w `build/face-3d` projektu.
