# Nexus Ziko — księga marki i identyfikacji

| | |
|---|---|
| Produkt | Nexus Ziko — głosowy asystent AI |
| Rodzaj | Księga marki, identyfikacja wizualna, pozycjonowanie |
| Wersja | 1.0 |
| Data | 2026-10-21 |
| Autor | Danaco Agent |

## 1. Istota marki
Nexus Ziko to żywy, głosowy asystent sztucznej inteligencji o twarzy — animowana twarz 3D, która patrzy, słucha,
myśli i mówi. Przekaz jest prosty i oryginalny zarazem: nie okno czatu, lecz obecność, z którą się rozmawia.
Można zapytać ją dosłownie o wszystko — odpowie, poradzi, sprawdzi w sieci, wyszuka, pomoże w pracy, szkole i
obowiązkach, i porozmawia o każdej porze.

## 2. Pozycjonowanie
- **Kategoria:** osobisty asystent głosowy z twarzą AI, dostępny w przeglądarce i na telefonie (PWA).
- **Dla kogo:** każdy, kto woli zapytać głosem niż pisać — w pracy, szkole, w domu, w drodze.
- **Problem:** klasyczne asystenty są bezosobowe, wolne albo ograniczone tematycznie.
- **Obietnica:** natychmiastowa, żywa rozmowa z asystentem, który rozumie, sprawdza w internecie i nie ucieka od
  tematów.
- **Wyróżnik:** twarz. Rozpoznawalna, animowana postać AI i jeden charakterystyczny męski głos budują relację i
  pamięć marki — tego nie daje pole tekstowe.

## 3. Osobowość i ton
- **Archetyp:** Mędrzec z rysem Twórcy — spokojny, kompetentny, czujny, bez protekcjonalności.
- **Głos marki:** męski, niski, wyraźny, pewny, ciepły w tonie, szybki w reakcji. Jeden głos = sygnatura dźwiękowa.
- **Ton wypowiedzi:** rzeczowy, konkretny, pomocny; krótkie zdania w mowie; bez żargonu, gdy nie trzeba.
- **Zasada „bez tematów tabu":** odpowiada na każde pytanie w sposób odpowiedzialny — nie moralizuje i nie ucieka,
  ale nie udziela porad groźnych dla życia, zdrowia ani prawa.

## 4. Nazwa i hasła
- **Nazwa:** „Nexus Ziko". „Nexus" — węzeł, punkt połączenia wiedzy; „Ziko" — krótka, dźwięczna, osobowa końcówka,
  łatwa do wywołania głosem („Hej Ziko", „Hej Nexus").
- **Hasła wiodące:**
  - „Nexus, powiedz mi…"
  - „Hej Nexus"
  - „Pytaj o co chcesz — nie ma tematów tabu."
- **Mikrokopia (przykłady):** „Słucham." · „Już sprawdzam w sieci…" · „Mów śmiało." · „Powiedz, czego potrzebujesz."

## 5. Znak
Znakiem marki jest **twarz** — stylizowana, męska głowa sztucznej inteligencji: półprzezroczysta „szklana" skóra,
pod nią świetlne obwody i siatka neuronowa, świecące oczy. W zastosowaniach małych (favicon, ikona PWA) znak
redukuje się do **sygnetu**: zarys głowy z dwoma świecącymi oczami i węzłem sieci między nimi. Znak żyje — jego
elementy świetlne pulsują zależnie od stanu rozmowy.

## 6. Kolorystyka
Paleta czerpie z wzorów referencyjnych: zimny błękit jako baza, ciepły amber jako akcent życia i uwagi.

| Rola | Nazwa | HEX |
|---|---|---|
| Tło główne (głęboka noc danych) | `nexus-void` | `#05070D` |
| Tło panelu | `nexus-abyss` | `#0A1120` |
| Błękit podstawowy (cyan AI) | `nexus-cyan` | `#36E6FF` |
| Błękit głęboki | `nexus-blue` | `#1E6CFF` |
| Akcent — bursztyn/pomarańcz (oczy, uwaga) | `nexus-amber` | `#FF7A1A` |
| Akcent — żar (alarm, mowa) | `nexus-ember` | `#FF3B2F` |
| Tekst podstawowy | `nexus-ice` | `#E6F4FF` |
| Tekst drugorzędny | `nexus-mist` | `#8FA6C4` |
| Powodzenie | `nexus-ok` | `#38E8A0` |

Dominanta błękit/cyan (ok. 70%), akcent amber/ember (ok. 20%), neutralne (ok. 10%).

## 7. Typografia
- **Nagłówki / marka:** krój bezszeryfowy o technicznym, geometrycznym charakterze (np. „Space Grotesk" / „Orbitron"
  dla logotypu). Zmienna: `--nexus-font-display`.
- **Interfejs i tekst:** czytelny groteskowy UI font (np. „Inter"). Zmienna: `--nexus-font-sans`.
- **Dane / kod:** monospace („JetBrains Mono"). Zmienna: `--nexus-font-mono`.

## 8. Sygnatura świetlna stanów (wspólna dla twarzy i UI)
Stany rozmowy sterują świeceniem (oczy, obwody, siatka, pasek stanu):

| Stan | Zachowanie światła | Kolor wiodący |
|---|---|---|
| `bezczynny` | wolny, miękki oddech (puls ~0,2 Hz) | `nexus-cyan` przygaszony |
| `nasluch` | jaśniejszy, lekkie drżenie reagujące na głos użytkownika | `nexus-cyan` |
| `myslenie` | wędrujące impulsy po siatce neuronowej | `nexus-blue` + `nexus-amber` iskry |
| `mowa` | pulsowanie zsynchronizowane z amplitudą mowy; usta w ruchu | `nexus-amber` |

## 9. Model sprzedażowy (szkic)
- **Darmowy:** rozmowa głosowa i tekstowa z dziennym limitem, bez konta albo z kontem.
- **Konto Nexus:** historia rozmów, pamięć, wyższe limity, instalacja PWA, synchronizacja.
- **Plan Pro (docelowo):** priorytet, dłuższe rozmowy, dodatkowe narzędzia internetowe.
- **Kanały:** strona produktu (`nexus-ziko.com`), PWA w telefonie, materiały wideo z żywą twarzą jako główny nośnik.

## Podsumowanie dla budowy (F2/F3)
Marka dostarcza: paletę i typografię → tokeny projektowe (`packages/ui`), sygnaturę świetlną stanów → sterowanie
twarzą 3D i UI, ton i mikrokopię → teksty interfejsu i persona głosu (męski, jeden głos Chirp 3 HD), model kont →
`services/accounts` i plany.
