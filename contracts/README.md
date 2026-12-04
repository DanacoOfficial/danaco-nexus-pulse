# contracts (@nexus-pulse/contracts) — kontrakt komunikatów i API

## Cel

Jedno źródło prawdy typów klient↔serwer: koperta komunikatu WebSocket, komunikaty klienta i serwera (tor głosowy
i tekstowy), wizemy do synchronizacji ust, kody błędów i typy API. Zmiana typu, komunikatu albo kodu błędu zaczyna
się tutaj; aplikacja i usługi importują z tego pakietu.

## Kto korzysta

`apps/web`, `services/api`, `services/accounts`, pakiety `voice` i `viz`.

## Wykaz

| Plik/katalog   | Rola                                                                  | Kto tworzy     | Trwały |
| -------------- | --------------------------------------------------------------------- | -------------- | ------ |
| `package.json` | manifest pakietu                                                      | konto projektu | tak    |
| `README.md`    | ten opis                                                              | konto projektu | tak    |
| `src/index.ts` | definicje kontraktu (wersja, koperta, komunikaty, wizemy, błędy, API) | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta.
