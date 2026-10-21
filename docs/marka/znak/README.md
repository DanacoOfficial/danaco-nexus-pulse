# docs/marka/znak — generator pakietu znaku Nexus Ziko

## Cel
Jedno źródło prawdy geometrii znaku „Spojrzenie" (litera „z" wokół punktu „Twoja AI", kafel-superelipsa, gradient
Grafit-cyjan, logotyp Figtree, hasło „Nexus, powiedz mi…"). Poprawka trafia do generatora, nie do plików
wynikowych; pakiet odtwarza się jednym poleceniem z korzenia repozytorium: `python3 docs/marka/znak/generuj.py`
(wymaga `resvg` i kroju Figtree w fontconfig).

## Kto korzysta
Sesje rozwoju przy zmianie znaku; `apps/web` czyta wyniki z `public/brand` i `public/ikony`.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `generuj.py` | generator: sygnet, logotypy (poziomy, pionowy; on-light, on-dark, mono), monogram, favicon 16/32 (osobne rysunki), ikony PWA 192/512/maskable, apple-touch-icon, plansza | konto projektu | tak |
| `plansza-znaku.svg`, `plansza-znaku.png` | plansza kontrolna znaku (ciemne i jasne tło, mono, skala) | `generuj.py` | nie |

## Sprzątanie
Pliki wynikowe nadpisuje generator; nic nie przyrasta.
