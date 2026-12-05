#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Rekordy DNS Nexus Pulse w domenie OVH (idempotentnie): A (i AAAA, gdy podano) dla nazw etapu bieżącego.

Domyślnie rekord pulse.danaco-nexus.pl wskazuje adres serwera (5.39.69.152). Poświadczenia API OVH:
/etc/danaco/secrets/api/ovh.env (OVH_ENDPOINT, OVH_AK, OVH_AS, OVH_CK; konto admin albo danaco-official).
Wyrównuje rekordy wyłącznie w obrębie podanej nazwy i typu (nie dotyka innych rekordów strefy).

Użycie: set-dns.py [--check] [--zone danaco-nexus.pl] [--name pulse] [--ipv4 ADRES] [--ipv6 ADRES] [--ttl N]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.request

CREDENTIALS_FILE = "/etc/danaco/secrets/api/ovh.env"
ENDPOINTS = {"ovh-eu": "https://eu.api.ovh.com/1.0", "ovh-ca": "https://ca.api.ovh.com/1.0", "ovh-us": "https://api.us.ovhcloud.com/1.0"}


def read_credentials() -> dict[str, str]:
    values = {}
    with open(CREDENTIALS_FILE, encoding="utf-8") as file:
        for line in file:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip('"')
    return values


class Ovh:
    def __init__(self) -> None:
        data = read_credentials()
        self.url = ENDPOINTS.get(data["OVH_ENDPOINT"], data["OVH_ENDPOINT"])
        self.app_key, self.app_secret, self.consumer_key = data["OVH_AK"], data["OVH_AS"], data["OVH_CK"]

    def __call__(self, method: str, path: str, body: object | None = None):
        address = self.url + path
        payload = json.dumps(body) if body is not None else ""
        with urllib.request.urlopen(self.url + "/auth/time", timeout=20) as response:
            timestamp = response.read().decode().strip()
        signed = f"{self.app_secret}+{self.consumer_key}+{method}+{address}+{payload}+{timestamp}"
        headers = {
            "X-Ovh-Application": self.app_key,
            "X-Ovh-Consumer": self.consumer_key,
            "X-Ovh-Timestamp": timestamp,
            "X-Ovh-Signature": "$1$" + hashlib.sha1(signed.encode()).hexdigest(),
            "Content-Type": "application/json",
        }
        request = urllib.request.Request(address, payload.encode() or None, headers, method=method)
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
        return json.loads(raw) if raw else None


def reconcile(ovh: Ovh, zone: str, name: str, record_type: str, target: str | None, ttl: int, check: bool) -> bool:
    """Doprowadza rekordy podanej nazwy i typu do wartości target, a przy target równym None usuwa wszystkie rekordy tego typu. Zwraca True, gdy rekordy zostały zmienione albo wymagają zmiany."""
    ids = ovh("GET", f"/domain/zone/{zone}/record?fieldType={record_type}&subDomain={name}")
    existing = [ovh("GET", f"/domain/zone/{zone}/record/{i}") for i in ids]
    matching = [r for r in existing if r["target"] == target]
    changed = False
    for record in existing:
        if record["target"] != target:
            print(f"{'plan' if check else 'usuwam'}: {name}.{zone} {record_type} {record['target']} (id {record['id']})")
            if not check:
                ovh("DELETE", f"/domain/zone/{zone}/record/{record['id']}")
            changed = True
    if target and not matching:
        print(f"{'plan' if check else 'zakładam'}: {name}.{zone} {record_type} {target} ttl {ttl}")
        if not check:
            ovh("POST", f"/domain/zone/{zone}/record", {"fieldType": record_type, "subDomain": name, "target": target, "ttl": ttl})
        changed = True
    elif target:
        print(f"zgodny: {name}.{zone} {record_type} {target}")
    return changed


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--zone", default="danaco-nexus.pl")
    parser.add_argument("--name", default="pulse")
    parser.add_argument("--ipv4", default="5.39.69.152")
    parser.add_argument("--ipv6", default="")
    parser.add_argument("--ttl", type=int, default=300)
    args = parser.parse_args()
    ovh = Ovh()
    changed = reconcile(ovh, args.zone, args.name, "A", args.ipv4, args.ttl, args.check)
    changed |= reconcile(ovh, args.zone, args.name, "AAAA", args.ipv6 or None, args.ttl, args.check)
    if changed and not args.check:
        ovh("POST", f"/domain/zone/{args.zone}/refresh")
        print("strefa odświeżona")
    return 0


if __name__ == "__main__":
    sys.exit(main())
