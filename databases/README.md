# databases — schematy i konfiguracja baz Nexus Pulse

## Cel

Schemat i migracje PostgreSQL (konta, rozmowy), konfiguracja Valkey (stan sesji, limity) i Qdrant (pamięć rozmów,
funkcja za flagą). Same definicje — dane baz leżą w `environments/<etap>/databases/` projektu, nigdy w git.

## Kto korzysta

`services/api`, `services/accounts`, narzędzie migracji wydania (`deploy/steps/build`/aktywacja).

## Wykaz

| Plik/katalog  | Rola                                | Kto tworzy     | Trwały |
| ------------- | ----------------------------------- | -------------- | ------ |
| `README.md`   | ten opis                            | konto projektu | tak    |
| `postgresql/` | `schema/`, `migrations/`, `seeds/`  | konto projektu | tak    |
| `valkey/`     | konfiguracja i przeznaczenie kluczy | konto projektu | tak    |
| `qdrant/`     | definicje kolekcji pamięci (flaga)  | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta; dane baz poza repozytorium.
