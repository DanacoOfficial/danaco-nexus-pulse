# deploy/systemd — źródła jednostek aplikacji danaco-nexus-ziko

## Cel
Źródła jednostek systemd usług projektu. Krok `deploy/steps/activate` instaluje je jako pochodne w
`/etc/danaco/system/` z nagłówkiem „wygenerowane z …", podstawiając `@PROJECT_DIR@` (katalog projektu) i `@STAGE@`
(etap). Jednostki wskazują kod przez `environments/<etap>/current`, więc ich treść nie zależy od wydania.

## Kto korzysta
`deploy/steps/activate` (instalacja i restart), administrator przy przeglądzie.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | konto projektu | tak |
| `danaco-nexus-ziko-api.service` | backend API/WebSocket (produkcja) | konto projektu | tak |
| `danaco-nexus-ziko-api-staging.service` | backend API/WebSocket (staging) | konto projektu | tak |
| `danaco-nexus-ziko-auth.service` | konta i logowanie (produkcja) | konto projektu | tak |
| `danaco-nexus-ziko-auth-staging.service` | konta i logowanie (staging) | konto projektu | tak |

## Sprzątanie
Nic nie przyrasta.
