import unittest
from collector.swiri_collector import classify_linux_event

class LinuxClassificationTests(unittest.TestCase):
    def test_failed_ssh_login_is_medium(self):
        self.assertEqual(classify_linux_event("sshd","Failed password for invalid user root"),("endpoint.linux.ssh_auth_failure","medium"))

    def test_successful_ssh_message_is_ignored(self):
        self.assertIsNone(classify_linux_event("sshd","Accepted publickey for admin"))

    def test_sudo_activity_is_medium(self):
        self.assertEqual(classify_linux_event("sudo","admin : COMMAND=/usr/bin/id"),("endpoint.linux.privileged_activity","medium"))

    def test_audit_failure_is_high(self):
        self.assertEqual(classify_linux_event("auditd","type=USER_AUTH res=failed"),("endpoint.linux.audit_event","high"))

    def test_audit_event_without_failure_is_low(self):
        self.assertEqual(classify_linux_event("audit","type=USER_LOGIN res=success"),("endpoint.linux.audit_event","low"))


    def test_linux_cycle_checkpoints_each_success_before_later_failure(self):
        from unittest.mock import patch
        from pathlib import Path
        from collector import swiri_collector as module
        state = {}
        items = [
            {"cursor":"cursor-1","type":"endpoint.linux.ssh_auth_failure","severity":"medium","time":"2026-12-09T00:00:00Z","host":"host","ident":"sshd","priority":"4","message":"failed"},
            {"cursor":"cursor-2","type":"endpoint.linux.ssh_auth_failure","severity":"medium","time":"2026-12-09T00:00:01Z","host":"host","ident":"sshd","priority":"4","message":"failed"}
        ]
        with patch.object(module, "linux_events", return_value=(items,"cursor-2")), \
             patch.object(module, "send_linux", side_effect=[None,RuntimeError("simulated HTTP 429")]), \
             patch.object(module, "save_state") as save, \
             patch.object(module.platform, "system", return_value="Linux"):
            with self.assertRaises(RuntimeError):
                module.cycle({},state,Path("state.json"))
        self.assertEqual(state["linux_cursor"],"cursor-1")
        save.assert_called_once()

    def test_unrelated_journal_identifier_is_ignored(self):
        self.assertIsNone(classify_linux_event("nginx","GET /index.html"))

if __name__ == "__main__":
    unittest.main()
