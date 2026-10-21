# Nexus Ziko — księga marki i znaku (produkt w rodzinie Danaco Nexus)

| | |
|---|---|
| Produkt | Nexus Ziko — głosowy asystent AI z żywą twarzą |
| Rodzaj | Księga marki: pozycjonowanie, znak w rodzinie, paleta, typografia, ton |
| Wersja | 1.0 (znak zatwierdzony przez Danaco Official 2026-10-21) |
| Data | 2026-10-21 |
| Autor | Danaco Agent |

## 1. Istota marki
Nexus Ziko to Twoja AI, która ma twarz i głos: animowana twarz 3D patrzy, słucha, myśli i mówi w czasie
rzeczywistym. Nie okno czatu, lecz obecność, z którą się rozmawia. Pytaj o co chcesz — odpowie, poradzi, sprawdzi
w sieci, pomoże w pracy i w domu. Hasło: **„Nexus, powiedz mi…"**; wywołanie: „Hej Nexus".

## 2. Miejsce w rodzinie Danaco Nexus
Ziko dziedziczy gramatykę rodziny (znak macierzysty Danaco Nexus, rodzeństwo Nexus One): kafel-superelipsa
n = 4,6, biały glif jedną linią o grubości 12 j. z zakończeniami półkolistymi, blask 30% z lewego górnego rogu,
gradient 135°, punkt rodziny **„Twoja AI"**, logotyp Figtree („nexus" Medium + nazwa produktu Bold). Zmienne
własne: glif z idei produktu, własny gradient, nazwa.

## 3. Znak „Spojrzenie"
**Idea (jedno zdanie):** litera „z" zakreślona wokół Twojej AI — kropka w samym środku rozmowy patrzy na Ciebie
i mówi. Rodzic: łuk wokół AI („Twoja AI pod Twoim dachem"); Ziko: „z" wokół AI („Twoja AI w środku rozmowy").

| Element | Forma | Znaczenie |
|---|---|---|
| litera „z" | górna kreska, przekątna przerwana, dolna kreska; linia 12 j. | rozmowa: Ty → przez środek → odpowiedź; skrót nazwy |
| kropka | r 7,5 j. w środku kafla; przekątna przerwana w odstępie 15 j. od środka | Twoja AI — patrzy, słucha, mówi |
| kafel | superelipsa n = 4,6, 84 j. w siatce 96 | ikona aplikacji od pierwszego dnia |
| gradient | Grafit-cyjan 135° | zimny, techniczny głos AI — odrębny od ciepła rodzica i teal One |

Konstrukcja (siatka 96, środek 0;0): kreski na y = ±19, x od −18 do 18; przekątna od (18; −19) do (−18; 19),
przerwana symetrycznie 15 j. od środka; kropka (0; 0) r 7,5. Favicon 32/16 px to osobne rysunki (16 px: przekątna
ciągła, kropka z pierścieniem-wycięciem). Źródło prawdy geometrii: `docs/marka/znak/generuj.py`.

## 4. Paleta
| Nazwa | HEX | Rola |
|---|---|---|
| Lód | `#7FEFFF` | przystanek 1 gradientu; sygnatura „nasłuch" i „mowa" |
| Cyjan | `#3FB6C9` | przystanek 2; sygnatura „bezczynny" |
| Stal | `#3C5A66` | przystanek 3 |
| Antracyt | `#141B22` | przystanek 4 (noc) |
| Iris (rodzina) | `#7B5CFF` | akcent interfejsu; sygnatura „myślenie" |
| Neutralne rodziny | `#0D0F17` … `#F9FAFE` | tła i tekst (tokeny Danaco Nexus) |
Dyscyplina: gradient wyłącznie w znaku, ikonie i ekranie startowym; w interfejsie jeden akcent (Iris) i
sygnatura świetlna stanów (Lód/Cyjan).

## 5. Typografia
Figtree (jak w rodzinie): logotyp „nexus" 500 + „ziko" 700, letter-spacing −2,5%; hasło 500 z +2%.
Interfejs: Figtree (zapas Inter); dane: JetBrains Mono.

## 6. Ton i osobowość
Męski, niski, wyraźny głos; rzeczowy, konkretny, pomocny; forma „Ty"; agent mówi w 1. osobie czasu
teraźniejszego, bez rodzaju w czasie przeszłym (jak rodzina). „Bez tematów tabu" = odpowiada na każde pytanie
odpowiedzialnie; bez porad groźnych dla życia, zdrowia i prawa. Bez wykrzykników i emoji.

## 7. Sygnatura świetlna stanów (twarz 3D i interfejs)
| Stan | Światło | Kolor |
|---|---|---|
| `bezczynny` | wolny oddech | Cyjan, 30% |
| `nasluch` | jaśniej, reaguje na głos | Lód, 70% |
| `myslenie` | impulsy po siatce | Iris, 80% |
| `mowa` | puls z amplitudą mowy | Lód, 100% |

## 8. Decyzje Danaco Official (2026-10-21)
Znak „Spojrzenie" (wariant W3) — wybrany po dwóch matrycach kierunków; „Dialog" (kropka kończy odpowiedź) w
rezerwie. Paleta Grafit-cyjan — wybrana spośród Stal lodowa / Jadeit / Grafit-cyjan po odrzuceniu palet zbyt
bliskich rodzinie. Hasło „Nexus, powiedz mi…".

## Podsumowanie dla budowy
Tokeny: `packages/ui/src/tokens.ts` i `tokens.css`; znak i ikony: `apps/web/public/brand`, `apps/web/public/ikony`
(generowane z `docs/marka/znak/generuj.py`); ekran wejścia i stany twarzy biorą kolory z `stanySwiatla`.
