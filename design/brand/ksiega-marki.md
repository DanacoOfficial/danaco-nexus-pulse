# Nexus Pulse — księga marki i znaku (produkt w rodzinie Danaco Nexus)

|         |                                                                                        |
| ------- | -------------------------------------------------------------------------------------- |
| Produkt | Nexus Pulse — głosowy asystent AI z żywą animacją głosu                                |
| Rodzaj  | Księga marki: pozycjonowanie, znak w rodzinie, paleta, typografia, ton                 |
| Wersja  | 2.0 (zmiana kierunku: z twarzy 3D na wizualizację głosu; dawna nazwa robocza usunięta) |
| Data    | 2026-10-23                                                                             |
| Autor   | Danaco Agent                                                                           |

## 1. Istota marki

Nexus Pulse to rozmowa, którą widać. Nie okno czatu i nie twarz, lecz żywy puls: czerwony rdzeń „nagrywania”
słucha, a pierścienie fali oddychają w rytm Twojego głosu i odpowiedzi. Pytaj o co chcesz — odpowie, poradzi,
sprawdzi w sieci. Hasło: **„Twój głos. Żywa odpowiedź.”**

## 2. Miejsce w rodzinie Danaco Nexus

Pulse dziedziczy gramatykę rodziny: kafel, logotyp Figtree („nexus” Medium + nazwa produktu ExtraBold),
neutralne granatowo-grafitowe tła i akcent Iris. Zmienne własne: sygnet z idei produktu, własny gradient, nazwa.

## 3. Nazwa

„Pulse” (puls): krótka, brzmi tak samo w polskim i angielskim, niesie dwa znaczenia — puls nagrywania (rec) i puls
żywej rozmowy. Odrzucone: „Nexus Voice” (opisowa, zbyt ogólna, brak własnej idei), „Echo” (zajęta przez
istniejące produkty głosowe), „Nexus Wave” (kojarzy się z falą radiową, nie z rozmową).

## 4. Znak „Puls głosu”

**Idea (jedno zdanie):** kropka nagrywania w środku pierścienia słupków, których długość układa się jak obwiednia
mowy — znak, który wygląda jak zatrzymana klatka rozmowy.

| Element   | Forma                                              | Znaczenie                                 |
| --------- | -------------------------------------------------- | ----------------------------------------- |
| rdzeń     | kropka nagrywania w kolorze rec                    | Twój głos jest nagrywany i słyszany       |
| pierścień | 32 zaokrąglone słupki, długość 3 + 21·obwiednia    | fala mowy zamknięta w okręgu              |
| obwiednia | szczyty gaussowskie 24/78/140/200/262/318°, σ = 24 | rytm zdania: wdech, akcent, pauza         |
| gradient  | bursztyn → czerwień → iris                         | ciepło głosu przechodzi w rodzinny akcent |
| kafel     | ciemny, zaokrąglony                                | ikona aplikacji                           |

Źródło prawdy geometrii: `design/brand/znak/generuj.py`; ten sam rysunek w interfejsie: `BrandMark.tsx`
(słupki pulsują, rdzeń oddycha). Favicon i ikony małe to osobne rysunki z mniejszą liczbą słupków.

## 5. Paleta

| Nazwa                                                                                                           | HEX                   | Rola                                          |
| --------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------- |
| Rec                                                                                                             | `#FF3D5A`             | rdzeń, stan „nasłuch”, wypełnienia akcji      |
| Iris                                                                                                            | `#7B5CFF`             | akcent rodziny, stan „myślenie” i „bezczynny” |
| Lód                                                                                                             | `#4DDCFF`             | stan „mowa”                                   |
| Bursztyn                                                                                                        | `#FFB14A`             | początek gradientu, ciepły akcent             |
| Neutralne rodziny                                                                                               | `#0D0F17` … `#F9FAFE` | tła i tekst (tokeny Danaco Nexus)             |
| Dyscyplina: gradient znaku w znaku, ikonie i ekranie wejścia; wypełnienia w interfejsie to gradient `--nz-fill` |
| (#e11d48 → #6d4aff) z białym tekstem (kontrast ≥ 4,5:1).                                                        |

## 6. Typografia

Figtree: logotyp „nexus” 500 + „pulse” 800; hasło 500 z +2%. Interfejs: Figtree (zapas Inter); dane: JetBrains Mono.

## 7. Wizualizacja stanów

Jedna animacja WebGL (`packages/viz`) pokazuje cztery stany; przejścia są płynne (wygładzone wagi stanów).

| Stan                                                                                                        | Ruch                                                               | Kolor |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----- |
| `bezczynny`                                                                                                 | wolny oddech, pył świetlny                                         | Iris  |
| `nasluch`                                                                                                   | rdzeń rośnie z poziomem mikrofonu, pierścienie falują według widma | Rec   |
| `myslenie`                                                                                                  | pierścienie rozpadają się na obracające się łuki                   | Iris  |
| `mowa`                                                                                                      | fale rozchodzą się od rdzenia z amplitudą odpowiedzi               | Lód   |
| Bez WebGL działa animacja CSS o tym samym motywie; przy preferencji ograniczenia ruchu ruch jest wyciszony. |

## 8. Ton i osobowość

Rzeczowy, konkretny, pomocny; forma „Ty”; asystent mówi w 1. osobie czasu teraźniejszego. Jeden głos, bez
wyboru płci. „Bez tematów tabu” = odpowiada na każde pytanie odpowiedzialnie. Bez wykrzykników i emoji.

## Podsumowanie dla budowy

Tokeny: `packages/ui/src/tokens.ts` i `tokens.css`; znak i ikony: `apps/web/public/brand`, `apps/web/public/ikony`
(generowane z `design/brand/znak/generuj.py`); wizualizacja i ekran wejścia biorą kolory z `stanySwiatla`.
