<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->

# databases — schematy i konfiguracja baz Nexus Pulse

## Cel

Schemat i migracje PostgreSQL (konta, rozmowy), konfiguracja Valkey (stan sesji, limity) i Qdrant (pamięć rozmów,
funkcja za flagą). Same definicje — dane baz leżą w `data/<etap>/server/databases/` projektu, nigdy w git.

## Kto korzysta

`services/api`, `services/accounts`, narzędzie migracji wydania (`deploy/steps/build-server` kopiuje migracje, `deploy/steps/activate-server` je stosuje).

## Wykaz

| Plik/katalog  | Rola                                | Kto tworzy     | Trwały |
| ------------- | ----------------------------------- | -------------- | ------ |
| `README.md`   | ten opis                            | konto projektu | tak    |
| `postgresql/` | `schema/`, `migrations/`, `seeds/`  | konto projektu | tak    |
| `valkey/`     | konfiguracja i przeznaczenie kluczy | konto projektu | tak    |
| `qdrant/`     | definicje kolekcji pamięci (flaga)  | konto projektu | tak    |

## Sprzątanie

Nic nie przyrasta; dane baz poza repozytorium.
