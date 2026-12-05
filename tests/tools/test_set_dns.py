# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/tools/test_set_dns.py
# Responsibility:   Unit tests of the set-dns.py configuration: defaults, required variables, validation and argument override.
# Dependencies:     none
# Author:           Danaco Official
# Version:          0.1.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Testy konfiguracji tools/dns/set-dns.py: wymagane zmienne, wartości domyślne, walidacja, pierwszeństwo argumentów."""

import importlib.util
import pathlib
import sys
import unittest

MODULE_PATH = pathlib.Path(__file__).resolve().parents[2] / "tools" / "dns" / "set-dns.py"
SPECIFICATION = importlib.util.spec_from_file_location("set_dns", MODULE_PATH)
assert SPECIFICATION is not None and SPECIFICATION.loader is not None
set_dns = importlib.util.module_from_spec(SPECIFICATION)
sys.modules["set_dns"] = set_dns
SPECIFICATION.loader.exec_module(set_dns)

PREFIX = "DANACO_NEXUS_PULSE_DNS_"
MINIMAL = {PREFIX + "ZONE": "example.test", PREFIX + "NAME": "pulse", PREFIX + "IPV4": "192.0.2.10"}


class ConfigurationTest(unittest.TestCase):
    def test_minimal_environment_uses_defaults(self) -> None:
        configuration = set_dns.load_configuration(MINIMAL)
        self.assertEqual(configuration.zone, "example.test")
        self.assertEqual(configuration.ipv4, "192.0.2.10")
        self.assertEqual(configuration.ipv6, "")
        self.assertEqual(configuration.ttl, 300)
        self.assertEqual(configuration.credentials_file, "/etc/danaco/secrets/api/ovh.env")

    def test_missing_required_variables_lists_every_problem(self) -> None:
        with self.assertRaises(set_dns.ConfigurationError) as caught:
            set_dns.load_configuration({})
        message = str(caught.exception)
        for name in ("ZONE", "NAME", "IPV4"):
            self.assertIn(f"{PREFIX}{name}: brak wymaganej zmiennej", message)
        self.assertIn("liczba problemów: 3", message)

    def test_invalid_values_are_rejected(self) -> None:
        environment = {
            PREFIX + "ZONE": "x",
            PREFIX + "NAME": "Zła",
            PREFIX + "IPV4": "1.2.3",
            PREFIX + "IPV6": "nie-adres",
            PREFIX + "TTL": "5",
            PREFIX + "CREDENTIALS_FILE": "wzgledna",
        }
        with self.assertRaises(set_dns.ConfigurationError) as caught:
            set_dns.load_configuration(environment)
        self.assertEqual(len(caught.exception.problems), 6)

    def test_arguments_override_environment(self) -> None:
        configuration = set_dns.load_configuration(MINIMAL, {"zone": "other.test", "ttl": 600, "ipv6": "2001:db8::1"})
        self.assertEqual((configuration.zone, configuration.ttl, configuration.ipv6), ("other.test", 600, "2001:db8::1"))

    def test_timeouts_default_and_validation(self) -> None:
        configuration = set_dns.load_configuration(MINIMAL)
        self.assertEqual((configuration.time_timeout, configuration.request_timeout), (20, 30))
        configuration = set_dns.load_configuration({**MINIMAL, PREFIX + "REQUEST_TIMEOUT_S": "60"})
        self.assertEqual(configuration.request_timeout, 60)
        with self.assertRaises(set_dns.ConfigurationError) as caught:
            set_dns.load_configuration({**MINIMAL, PREFIX + "TIME_TIMEOUT_S": "0", PREFIX + "REQUEST_TIMEOUT_S": "x"})
        self.assertEqual(len(caught.exception.problems), 2)

    def test_old_variable_names_are_not_read(self) -> None:
        with self.assertRaises(set_dns.ConfigurationError):
            set_dns.load_configuration({"NEXUS_PULSE_DNS_ZONE": "example.test"})


if __name__ == "__main__":
    unittest.main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
