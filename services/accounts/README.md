# services/accounts — konta i logowanie Nexus Ziko

## Cel
Rejestracja, logowanie, sesje i profile użytkowników. Wydzielalny moduł (docelowo jednostka danaco-nexus-ziko-auth na osobnym koncie, wzór Danaco Lex/Nexus 2.0).

## Kto korzysta
Aplikacja `apps/web`, `services/api`, PostgreSQL.

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `package.json` | manifest pakietu | konto projektu | tak |
| `README.md` | ten opis | konto projektu | tak |
| `src/` | kod pakietu (tworzony w fazie F2/F3) | konto projektu | tak |

## Sprzątanie
Wynik budowy poza repozytorium (`.gitignore`).
