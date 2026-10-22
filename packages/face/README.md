# packages/face (@nexus-ziko/face) — sterowanie twarzą 3D

## Cel
Ładowanie modelu glTF, morph-targety wizemów, ruch głowy, sygnatura świetlna stanów rozmowy, synchronizacja ust.

## Kto korzysta
Aplikacja `apps/web` (React Three Fiber).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `package.json` | manifest pakietu | konto projektu | tak |
| `README.md` | ten opis | konto projektu | tak |
| `src/` | kod pakietu (tworzony w fazie F2/F3) | konto projektu | tak |
| `src/AwatarArkit.tsx` | twarz ARKit: TalkingHead (MIT) w trybie avatarOnly, wizemy z harmonogramu, reakcje, kadr | konto projektu | tak |
| `src/harmonogram.ts`, `src/lipsync-pl.ts` | lip-sync PL z tekstu (wizemy, czas z dźwięku albo tempo tekstowe) + testy | konto projektu | tak |
| `src/szklo.ts` | materiał „szklanej AI” (PBR, sieć jako emisja na krawędziach, rozpad popiersia, tęczówki) | konto projektu | tak |
| `src/KadrKamery.tsx` | kadr: głowa ~55% wysokości, oczy w górnej 1/3, cała głowa także na telefonie + test | konto projektu | tak |
| `src/GltfFace.tsx`, `src/skora.ts` | zapasowa twarz glTF (tryb `gltf` i błąd wczytania ARKit) | konto projektu | tak |
| `src/talkinghead.d.ts` | typy używanej części TalkingHead | konto projektu | tak |

Modele ARKit (`ona-arkit.glb`, `on-arkit.glb`) są artefaktami `build/face-3d/dist` projektu (źródła i licencje:
`build/face-3d/arkit/README.md`), nie częścią repozytorium.

## Sprzątanie
Wynik budowy poza repozytorium (`.gitignore`).
