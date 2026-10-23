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

## Tryb „portret” (2,5D)
Zamiast modelu 3D: portret AI (Z-Image 1344×768 (16:9), powiększony siecią Real-ESRGAN x4 i zapisany jako WebP 2688 px; fotorealistyczna twarz z naturalną skórą i oczami z tęczówką, pomarańczowe obwody wtopione w skórę połowy twarzy i szyi oraz pomarańczowa sieć węzłów wokół głowy, granatowe tło z matrycą obwodów, jak we wzorach 2 i 4) + mapa głębi (`glebia
plik.png --16bit`) + shader `packages/face/src/RobotPortrait.tsx` (paralaksa, wypaczenie ust i powiek, sieć Woronoja, poświata
obwodów z koloru). Włączany zmienną `NEXT_PUBLIC_NEXUS_ZIKO_FACE_MODE=portret`. Zasoby: `apps/web/public/face/{portret,glebia}-{m,k}.webp`
(WebP po `magick -unsharp 0x1.2+1.0+0`). Położenie oczu i ust każdego portretu: `PORTRAIT_MARKS` w `SceneTwarz.tsx`.

Przepływ światła po obwodach (światłowód): `apps/web/public/face/przeplyw-{m,k}.png` to mapa liczona z obrazu skryptem
`flowmap.py` (R: odległość wzdłuż śladu obwodu od jego źródła, G: maska cienkich linii obwodów, B: maska postaci).
Shader przesuwa po śladach impulsy jaśniejszego światła i dodaje iskry w tle; prędkość i siła zależą od stanu asystenta
(spoczynek wolno, nasłuch, myślenie szybko, mowa z akcentem w rytmie mowy). Tło i popiersie z szyją pochodzą z wcześniejszych
portretów szerokich (`szeroki-*`): tło po usunięciu postaci (LaMa), postać z poprawionego portretu iteracji 8 (druty nad głową
usunięte), złożone według maski postaci (rembg).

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

## Kadrowanie, usta i korona (v21)

- Tło dopasowuje się do szerokości ekranu (cover), a głowa przy ekranach szerszych niż obraz źródłowy do wysokości (`fitUv` w `RobotPortrait.tsx`), dzięki czemu na ekranie 2,63:1 czubek głowy nie wypada z kadru.
- Usta (v20): odtwarzana sekwencja 48 klatek wypowiedzi z LivePortrait (atlas 8x6, ping-pong, 12,5 klatki/s), widoczna tylko gdy gra głos (bramka z poziomu dźwięku). Atlas buduje `tools/twarz/atlas-sekwencji-ust.py`. Ruch nie zależy od głosek. Wcześniejsze podejścia (odkształcenie zdjęcia, szczelina w shaderze, wybór klatek wg głośności) odrzucone jako nienaturalne; szczelina została w shaderze jako kod rezerwowy przy `uMouth`.
- Czubek głowy męskiej był ucięty w obrazie źródłowym. Od v21 korona to prawdziwe włosy dorysowane inpaintingiem (Z-Image-Turbo w studiu projektowym, maska na górnym pasie 220 wierszy nad kadrem), a `tools/twarz/korona-wlosow.py` wkleja ten pas nad oryginał: płynne przejście, kompresja pionowa 14 proc., aby czubek mieścił się w kadrze, alfa z rembg. Położenie twarzy nie zmienia się, więc znaczniki i atlasy ust i oczu pozostają ważne. Wersja żeńska bez zmian.
- Tryby podglądu bez backendu: `?demo` (mowa na przemian), `?demo=talk` (stała mowa), `?demo=open` (usta stale otwarte).
