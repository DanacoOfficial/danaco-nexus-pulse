#!/usr/bin/env python3
"""Rekordy DNS Nexus Pulse w strefie OVH (idempotentnie): A (i AAAA, gdy podano) dla nazw etapu bieżącego.

Domyślnie: pulse.danaco-nexus.pl → adres danaco-nexus (5.39.69.152). Poświadczenia API OVH:
/etc/danaco/secrets/api/ovh.env (OVH_ENDPOINT, OVH_AK, OVH_AS, OVH_CK; konto admin albo danaco-official).
Wyrównuje rekordy wyłącznie w obrębie podanej nazwy i typu (nie dotyka innych rekordów strefy).

Użycie: deploy/dns/ustaw-dns.py [--sprawdz] [--strefa danaco-nexus.pl] [--nazwa pulse] [--ipv4 ADRES] [--ipv6 ADRES] [--ttl N]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.request

PLIK_POSWIADCZEN = "/etc/danaco/secrets/api/ovh.env"
ENDPOINTY = {"ovh-eu": "https://eu.api.ovh.com/1.0", "ovh-ca": "https://ca.api.ovh.com/1.0", "ovh-us": "https://api.us.ovhcloud.com/1.0"}


def poswiadczenia() -> dict[str, str]:
    wartosci = {}
    with open(PLIK_POSWIADCZEN, encoding="utf-8") as plik:
        for wiersz in plik:
            wiersz = wiersz.strip()
            if wiersz and not wiersz.startswith("#") and "=" in wiersz:
                klucz, wartosc = wiersz.split("=", 1)
                wartosci[klucz.strip()] = wartosc.strip().strip('"')
    return wartosci


class Ovh:
    def __init__(self) -> None:
        dane = poswiadczenia()
        self.url = ENDPOINTY.get(dane["OVH_ENDPOINT"], dane["OVH_ENDPOINT"])
        self.ak, self.as_, self.ck = dane["OVH_AK"], dane["OVH_AS"], dane["OVH_CK"]

    def __call__(self, metoda: str, sciezka: str, tresc: object | None = None):
        adres = self.url + sciezka
        cialo = json.dumps(tresc) if tresc is not None else ""
        with urllib.request.urlopen(self.url + "/auth/time", timeout=20) as odp:
            czas = odp.read().decode().strip()
        podpis = f"{self.as_}+{self.ck}+{metoda}+{adres}+{cialo}+{czas}"
        naglowki = {
            "X-Ovh-Application": self.ak,
            "X-Ovh-Consumer": self.ck,
            "X-Ovh-Timestamp": czas,
            "X-Ovh-Signature": "$1$" + hashlib.sha1(podpis.encode()).hexdigest(),
            "Content-Type": "application/json",
        }
        zadanie = urllib.request.Request(adres, cialo.encode() or None, naglowki, method=metoda)
        with urllib.request.urlopen(zadanie, timeout=30) as odp:
            surowe = odp.read()
        return json.loads(surowe) if surowe else None


def wyrownaj(ovh: Ovh, strefa: str, nazwa: str, typ: str, cel: str | None, ttl: int, sprawdz: bool) -> bool:
    """Jeden rekord nazwa/typ = cel (None = brak rekordów tego typu). Zwraca True, gdy coś zmieniono/trzeba zmienić."""
    ids = ovh("GET", f"/domain/zone/{strefa}/record?fieldType={typ}&subDomain={nazwa}")
    istniejace = [ovh("GET", f"/domain/zone/{strefa}/record/{i}") for i in ids]
    zgodne = [r for r in istniejace if r["target"] == cel]
    zmiana = False
    for r in istniejace:
        if r["target"] != cel:
            print(f"{'plan' if sprawdz else 'usuwam'}: {nazwa}.{strefa} {typ} {r['target']} (id {r['id']})")
            if not sprawdz:
                ovh("DELETE", f"/domain/zone/{strefa}/record/{r['id']}")
            zmiana = True
    if cel and not zgodne:
        print(f"{'plan' if sprawdz else 'zakładam'}: {nazwa}.{strefa} {typ} {cel} ttl {ttl}")
        if not sprawdz:
            ovh("POST", f"/domain/zone/{strefa}/record", {"fieldType": typ, "subDomain": nazwa, "target": cel, "ttl": ttl})
        zmiana = True
    elif cel:
        print(f"zgodny: {nazwa}.{strefa} {typ} {cel}")
    return zmiana


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--sprawdz", action="store_true")
    p.add_argument("--strefa", default="danaco-nexus.pl")
    p.add_argument("--nazwa", default="pulse")
    p.add_argument("--ipv4", default="5.39.69.152")
    p.add_argument("--ipv6", default="")
    p.add_argument("--ttl", type=int, default=300)
    a = p.parse_args()
    ovh = Ovh()
    zmiana = wyrownaj(ovh, a.strefa, a.nazwa, "A", a.ipv4, a.ttl, a.sprawdz)
    zmiana |= wyrownaj(ovh, a.strefa, a.nazwa, "AAAA", a.ipv6 or None, a.ttl, a.sprawdz)
    if zmiana and not a.sprawdz:
        ovh("POST", f"/domain/zone/{a.strefa}/refresh")
        print("strefa odświeżona")
    return 0


if __name__ == "__main__":
    sys.exit(main())
