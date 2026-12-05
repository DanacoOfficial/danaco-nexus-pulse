#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/dns/set-dns.py
# Responsibility:   Reconciles A and AAAA records of one name in an OVH DNS domain with the configured addresses; prints the plan or applies it and refreshes the domain.
# Dependencies:     none
# Author:           Danaco Official
# Version:          0.1.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rekordy DNS Nexus Pulse w domenie OVH (idempotentnie): A (i AAAA, gdy podano) dla nazw etapu bieżącego.

Konfiguracja wyłącznie ze zmiennych DANACO_NEXUS_PULSE_DNS_* (opis w .env.example) albo z argumentów, które mają pierwszeństwo:
  DANACO_NEXUS_PULSE_DNS_CREDENTIALS_FILE  plik poświadczeń API OVH (OVH_ENDPOINT, OVH_AK, OVH_AS, OVH_CK); domyślnie /etc/danaco/secrets/api/ovh.env
  DANACO_NEXUS_PULSE_DNS_ZONE              strefa (wymagana, nazwy-ok)
  DANACO_NEXUS_PULSE_DNS_NAME              nazwa rekordu w strefie (wymagana)
  DANACO_NEXUS_PULSE_DNS_IPV4              adres IPv4 serwera (wymagany)
  DANACO_NEXUS_PULSE_DNS_IPV6              adres IPv6; pusty = brak rekordu AAAA
  DANACO_NEXUS_PULSE_DNS_TTL               TTL w sekundach (60-86400), domyślnie 300
  DANACO_NEXUS_PULSE_DNS_TIME_TIMEOUT_S    limit czasu pobrania czasu serwera OVH (1-300 s), domyślnie 20
  DANACO_NEXUS_PULSE_DNS_REQUEST_TIMEOUT_S limit czasu żądania do API OVH (1-300 s), domyślnie 30
Wyrównuje rekordy wyłącznie w obrębie podanej nazwy i typu (nie dotyka innych rekordów strefy).

Użycie: set-dns.py [--check] [--zone STREFA] [--name NAZWA] [--ipv4 ADRES] [--ipv6 ADRES] [--ttl N] (nazwy-ok)
"""
from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
import re
import sys
import urllib.request
from collections.abc import Mapping
from dataclasses import dataclass

PREFIX = "DANACO_NEXUS_PULSE_DNS_"
DEFAULT_CREDENTIALS_FILE = "/etc/danaco/secrets/api/ovh.env"
ENDPOINTS = {"ovh-eu": "https://eu.api.ovh.com/1.0", "ovh-ca": "https://ca.api.ovh.com/1.0", "ovh-us": "https://api.us.ovhcloud.com/1.0"}
LABEL = re.compile(r"^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")
ZONE = re.compile(r"^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$")


class ConfigurationError(Exception):
    """Błędna konfiguracja środowiska; komunikat wymienia wszystkie problemy."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__("Błędna konfiguracja środowiska (tools/dns/set-dns.py), liczba problemów: " + str(len(problems)) + "\n" + "\n".join(" - " + p for p in problems))
        self.problems = problems


@dataclass(frozen=True)
class Configuration:
    credentials_file: str
    zone: str
    name: str
    ipv4: str
    ipv6: str
    ttl: int
    time_timeout: int
    request_timeout: int


def load_configuration(environment: Mapping[str, str] | None = None, overrides: Mapping[str, str | int | None] | None = None) -> Configuration:
    """Odczytuje zmienne środowiskowe w jednym miejscu: typ, wartość domyślna albo wymagana, walidacja przy starcie."""
    source = os.environ if environment is None else environment
    given = overrides or {}
    problems: list[str] = []

    def value(name: str, default: str | None) -> str | None:
        override = given.get(name.lower())
        if override not in (None, ""):
            return str(override)
        raw = source.get(PREFIX + name, "")
        return raw if raw != "" else default

    def required(name: str) -> str:
        found = value(name, None)
        if found is None:
            problems.append(f"{PREFIX}{name}: brak wymaganej zmiennej (można podać argument --{name.lower()})")
            return ""
        return found

    credentials_file = value("CREDENTIALS_FILE", DEFAULT_CREDENTIALS_FILE) or DEFAULT_CREDENTIALS_FILE
    if not credentials_file.startswith("/"):
        problems.append(f"{PREFIX}CREDENTIALS_FILE: ścieżka [{credentials_file}] nie jest bezwzględna")
    zone = required("ZONE")
    if zone and not ZONE.match(zone):
        problems.append(f"{PREFIX}ZONE: wartość [{zone}] nie jest nazwą strefy DNS")
    name = required("NAME")
    if name and not LABEL.match(name):
        problems.append(f"{PREFIX}NAME: wartość [{name}] nie jest poprawną etykietą DNS")
    ipv4 = required("IPV4")
    if ipv4:
        try:
            ipaddress.IPv4Address(ipv4)
        except ValueError:
            problems.append(f"{PREFIX}IPV4: wartość [{ipv4}] nie jest adresem IPv4")
    ipv6 = value("IPV6", "") or ""
    if ipv6:
        try:
            ipaddress.IPv6Address(ipv6)
        except ValueError:
            problems.append(f"{PREFIX}IPV6: wartość [{ipv6}] nie jest adresem IPv6")
    ttl_text = value("TTL", "300") or "300"
    ttl = 0
    if not re.fullmatch(r"\d+", ttl_text) or not 60 <= int(ttl_text) <= 86400:
        problems.append(f"{PREFIX}TTL: wartość [{ttl_text}] nie jest liczbą całkowitą z zakresu 60-86400")
    else:
        ttl = int(ttl_text)
    timeouts = []
    for variable, default in (("TIME_TIMEOUT_S", "20"), ("REQUEST_TIMEOUT_S", "30")):
        text = value(variable, default) or default
        if not re.fullmatch(r"\d+", text) or not 1 <= int(text) <= 300:
            problems.append(f"{PREFIX}{variable}: wartość [{text}] nie jest liczbą całkowitą z zakresu 1-300")
            timeouts.append(0)
        else:
            timeouts.append(int(text))
    if problems:
        raise ConfigurationError(problems)
    return Configuration(credentials_file, zone, name, ipv4, ipv6, ttl, timeouts[0], timeouts[1])


def read_credentials(credentials_file: str) -> dict[str, str]:
    values = {}
    with open(credentials_file, encoding="utf-8") as file:
        for line in file:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip('"')
    return values


class Ovh:
    def __init__(self, credentials_file: str, time_timeout: int, request_timeout: int) -> None:
        self.time_timeout = time_timeout
        self.request_timeout = request_timeout
        data = read_credentials(credentials_file)
        self.url = ENDPOINTS.get(data["OVH_ENDPOINT"], data["OVH_ENDPOINT"])
        self.app_key, self.app_secret, self.consumer_key = data["OVH_AK"], data["OVH_AS"], data["OVH_CK"]

    def __call__(self, method: str, path: str, body: object | None = None):
        address = self.url + path
        payload = json.dumps(body) if body is not None else ""
        with urllib.request.urlopen(self.url + "/auth/time", timeout=self.time_timeout) as response:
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
        with urllib.request.urlopen(request, timeout=self.request_timeout) as response:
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
    parser.add_argument("--zone")
    parser.add_argument("--name")
    parser.add_argument("--ipv4")
    parser.add_argument("--ipv6")
    parser.add_argument("--ttl", type=int)
    args = parser.parse_args()
    try:
        configuration = load_configuration(overrides=vars(args))
    except ConfigurationError as error:
        print(error, file=sys.stderr)
        return 2
    ovh = Ovh(configuration.credentials_file, configuration.time_timeout, configuration.request_timeout)
    ttl = configuration.ttl
    changed = reconcile(ovh, configuration.zone, configuration.name, "A", configuration.ipv4, ttl, args.check)
    changed |= reconcile(ovh, configuration.zone, configuration.name, "AAAA", configuration.ipv6 or None, ttl, args.check)
    if changed and not args.check:
        ovh("POST", f"/domain/zone/{configuration.zone}/refresh")
        print("strefa odświeżona")
    return 0


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
