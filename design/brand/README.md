# design/brand — marka i identyfikacja Nexus Pulse

## Cel

Dokumenty marki produktu w rodzinie Danaco Nexus: księga marki (pozycjonowanie, znak „Spojrzenie", paleta
Grafit-cyjan, typografia Figtree, ton, sygnatura stanów) oraz generator pakietu znaku — jedno źródło prawdy
geometrii, z którego powstają pliki w `apps/web/public/brand` i `apps/web/public/ikony`.

## Kto korzysta

Sesje rozwoju (tokeny `packages/ui`, ekran wejścia, ikony PWA), Danaco Official (decyzje o znaku), rodzina
Danaco Nexus (gramatyka rodziny).

## Wykaz

| Plik/katalog      | Rola                                                      | Kto tworzy     | Trwały |
| ----------------- | --------------------------------------------------------- | -------------- | ------ |
| `README.md`       | ten opis                                                  | konto projektu | tak    |
| `ksiega-marki.md` | księga marki i znaku (decyzje Danaco Official 2026-10-21) | konto projektu | tak    |
| `znak/`           | generator pakietu znaku i plansza; opis `znak/README.md`  | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta; pliki wynikowe znaku regeneruje `znak/generuj.py`.
