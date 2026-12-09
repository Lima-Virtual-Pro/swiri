import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from collector import swiri_collector as c

class LinuxClassificationTests(unittest.TestCase):
    def test_failed_ssh_login_is_medium(self):
        self.assertEqual(c.classify_linux_event("sshd","Failed password for invalid user root"),("endpoint.linux.ssh_auth_failure","medium"))
    def test_ssh_bruteforce_signal_is_high(self):
        self.assertEqual(c.classify_linux_event("sshd","maximum authentication attempts exceeded"),("endpoint.linux.ssh_auth_failure","high"))
    def test_successful_ssh_is_not_incident(self):
        self.assertIsNone(c.classify_linux_event("sshd","Accepted publickey for admin"))
    def test_sudo_command_is_medium(self):
        self.assertEqual(c.classify_linux_event("sudo","admin : COMMAND=/usr/bin/id"),("endpoint.linux.privileged_activity","medium"))
    def test_sudo_auth_failure_is_high(self):
        self.assertEqual(c.classify_linux_event("sudo","authentication failure; user=root"),("endpoint.linux.privileged_auth_failure","high"))
    def test_su_session_open_is_medium(self):
        self.assertEqual(c.classify_linux_event("su","session opened for user root"),("endpoint.linux.privileged_activity","medium"))
    def test_audit_failure_is_high(self):
        self.assertEqual(c.classify_linux_event("auditd","type=USER_AUTH res=failed"),("endpoint.linux.audit_event","high"))
    def test_audit_success_is_low(self):
        self.assertEqual(c.classify_linux_event("audit","type=USER_LOGIN res=success"),("endpoint.linux.audit_event","low"))
    def test_irrelevant_audit_record_is_ignored(self):
        self.assertIsNone(c.classify_linux_event("auditd","kernel: unrelated message"))
    def test_unrelated_identifier_is_ignored(self):
        self.assertIsNone(c.classify_linux_event("nginx","GET /index.html"))

class ConfigValidationTests(unittest.TestCase):
    def _write(self, obj, path):
        path.write_text(json.dumps(obj),encoding="utf-8")
        return c.load_config(path)
    def test_valid_config_defaults(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"config.json"
            cfg=self._write({"ingest_url":"https://example.supabase.co/functions/v1/swiri-ingest/event","token":"swiri_test"},p)
            self.assertEqual(cfg["poll_seconds"],15)
            self.assertFalse(cfg["include_message_excerpt"])
    def test_rejects_http(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"config.json"
            with self.assertRaises(ValueError): self._write({"ingest_url":"http://example.com","token":"swiri_test"},p)
    def test_rejects_token_whitespace(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"config.json"
            with self.assertRaises(ValueError): self._write({"ingest_url":"https://example.com","token":"swiri_bad token"},p)
    def test_rejects_invalid_poll_interval(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"config.json"
            with self.assertRaises(ValueError): self._write({"ingest_url":"https://example.com","token":"swiri_test","poll_seconds":1},p)
    def test_rejects_non_boolean_excerpt(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"config.json"
            with self.assertRaises(ValueError): self._write({"ingest_url":"https://example.com","token":"swiri_test","include_message_excerpt":"yes"},p)

class StateTests(unittest.TestCase):
    def test_corrupt_state_does_not_crash_and_returns_empty(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"state.json"; p.write_text("{broken",encoding="utf-8")
            self.assertEqual(c.read_state(p),{})
    def test_state_save_round_trip(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"nested"/"state.json"; state={"windows_record_id":42,"linux_cursor":"abc"}
            c.save_state(p,state)
            self.assertEqual(c.read_state(p),state)
            self.assertFalse(p.with_suffix(".json.tmp").exists())

if __name__=="__main__":
    unittest.main()
