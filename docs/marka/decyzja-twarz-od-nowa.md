# DECYZJA Danaco Official — twarz 3D / znak marki do zrobienia OD NOWA

| | |
|---|---|
| Rodzaj | Decyzja Danaco Official (wiążąca) |
| Data | 2026-10-21 |
| Dotyczy | `packages/face/NexusFace.tsx`, znak/logo marki, `apps/web` warstwa twarzy |

## Rozstrzygnięcie
Obecna propozycja twarzy 3D / znaku — **proceduralna „szklana elipsoida" na shaderach** — jest **ODRZUCONA**.
Robić **OD NOWA**. Reszta budowy jest w porządku (API + WebSocket, konta, PWA, tokeny, przepływ głosu) — **nie ruszać**;
zmiana dotyczy wyłącznie twarzy i wyprowadzonego z niej znaku/loga.

## Wymagany kierunek (wiążący, wg decyzji D1 i wzorów referencyjnych)
- Realistyczna, **MĘSKA** humanoidalna głowa AI o **kinowej jakości** — nie abstrakcyjna bryła, nie rysy kobiece.
- Półprzezroczysta „szklana" skóra z widocznymi pod spodem obwodami/układami scalonymi i punktami świetlnymi;
  na skórze świetlna siatka/neuronowa „pajęczyna" z jaśniejącymi węzłami.
- Świecące oczy biało-pomarańczowe (klimat „Skynet") jako punkt skupienia; ścieżki obwodów na twarzy, czaszce i szyi;
  świecące pomarańczowe „żyły" i węzły wokół głowy.
- Paleta: dominanta błękit/cyan + akcenty pomarańcz/amber; tło „cyfrowej matrycy / sieci neuronowej".

## Technika (nie placeholder)
- Zbudować model 3D głowy w **Blenderze** w studiu `design-studio-3d` (pula `design-studio-3d`), eksport do **glTF
  zoptymalizowanego** (`gltfpack` / `gltf-transform`, kategoria `3d`), materiały PBR; render o jakości wzorów.
- W React Three Fiber sterować **realnym modelem glTF**: sygnatura świetlna stanów (`bezczynny`/`nasluch`/`myslenie`/`mowa`),
  usta z amplitudy mowy + wizemy, subtelny ruch głowy i oczu, mruganie. Ścieżka glTF w `NexusFace.tsx` ma być **główna**;
  proceduralny shader zostawić najwyżej jako awaryjny fallback, nie jako produkt.
- Znak/sygnet marki (logo) wyprowadzić z tej twarzy (charakterystyczne ujęcie), w tej samej jakości — też od nowa.

## Wzory referencyjne
Forma i jakość (twarz MĘSKA, nie kopiować rysów kobiecych):
`robocze/wzory-twarzy/` → `1.webp`, `2.png`, `3.webp`, `4.jpg`, `5-wireframe.avif`
(pełna ścieżka: `/danaco-nexus/danaco-users/danaco-official/danaco-official/sessions/danaco-nexus-server/2026-10-21-924dd984/robocze/wzory-twarzy/`).

## Kolejność
Najpierw model w Blenderze (studio), potem podmiana renderu w kliencie. Przed renderem — krótki plan twarzy 3D do akceptacji.
