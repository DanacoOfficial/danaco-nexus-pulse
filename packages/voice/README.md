<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/voice/README.md -->
<!-- Responsibility:   Describes the voice package: recording with silence detection, PCM streaming, playback queue and spectrum analysis. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          0.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# packages/voice (@nexus-pulse/voice) — klient audio

## Cel

Nagrywanie mikrofonu, VAD, strumieniowanie do backendu, analiza poziomu i widma głosu dla wizualizatora, odtwarzanie strumienia TTS.

## Kto korzysta

Aplikacja `apps/web`.

## Wykaz

| Plik/katalog   | Rola                                                       | Kto tworzy     | Trwały |
| -------------- | ---------------------------------------------------------- | -------------- | ------ |
| `package.json` | manifest pakietu                                           | konto projektu | tak    |
| `README.md`    | ten opis                                                   | konto projektu | tak    |
| `src/`         | kod klienta audio: nagrywanie, odtwarzanie i analiza widma | konto projektu | tak    |

## Sprzątanie

Wynik budowy poza repozytorium (`.gitignore`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
