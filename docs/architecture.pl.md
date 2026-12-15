# Nexus Pulse: Przegląd architektury

Schemat pokazuje główne części produktu i kierunek żądań. Pomija hosty, adresy i szczegóły realizacji. Opis części zawiera [wersja angielska](architecture.md).

```mermaid
flowchart LR
    U([Użytkownik])
    C0["Aplikacja webowa"]
    C1["API czasu rzeczywistego"]
    C2["Konta"]
    U --> C0
    C0 --> C1
    C0 --> C2
```

Części produktu:

- Aplikacja webowa
- API czasu rzeczywistego
- Konta
