"""Exercise publication protections in disposable repos, using fake test data only."""
import importlib.util
import os
import random
import string
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("publication", ROOT / "scripts/security/check-publication.py")
publication = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publication)


class PublicationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scanner = str(publication.scanner())

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="subsave-security-test-")
        self.repo = Path(self.temp.name)
        target = self.repo / "scripts/security"
        target.mkdir(parents=True)
        shutil.copy(ROOT / "scripts/security/check-publication.py", target)
        for file in (".gitignore", ".gitleaks.toml"):
            shutil.copy(ROOT / file, self.repo)
        self.git("init", "-b", "main")

    def tearDown(self):
        self.temp.cleanup()

    def git(self, *args):
        return subprocess.run(["git", "-C", str(self.repo), *args], capture_output=True, check=True)

    def check(self, *args):
        return subprocess.run(
            [sys.executable, str(self.repo / "scripts/security/check-publication.py"), *args],
            capture_output=True, text=True,
            env={**os.environ, "GITLEAKS_BIN": self.scanner},
        )

    def test_local_data_and_keys_stay_ignored(self):
        for name in (".env", "backend/.env", "frontend/.env.local", ".local/jwt-secret",
                     ".local/postgres/base/123", "uploads/receipt.pdf", "private.pem"):
            self.assertEqual(0, self.git("check-ignore", name).returncode)

    def test_force_staged_env_is_blocked_without_printing_values(self):
        value = "not-a-real-test-password"
        (self.repo / ".env").write_text("DATABASE_PASSWORD=" + value)
        self.git("add", "-f", ".env")
        result = self.check("--staged")
        self.assertNotEqual(0, result.returncode)
        self.assertIn(".env", result.stderr)
        self.assertNotIn(value, result.stderr + result.stdout)

    def test_staged_blob_is_scanned_even_if_worktree_is_cleaned(self):
        fake = "ghp_" + "".join(random.Random(47201).choices(string.ascii_letters + string.digits, k=36))
        path = self.repo / "fixture.txt"
        path.write_text("credential=" + fake)
        self.git("add", "fixture.txt")
        path.write_text("safe working tree")
        result = self.check("--staged")
        self.assertNotEqual(0, result.returncode)
        self.assertNotIn(fake, result.stdout + result.stderr)
        self.assertEqual(0, self.check().returncode)

    def test_example_env_cannot_contain_nonempty_secrets(self):
        (self.repo / ".env.example").write_text("JWT_SECRET=example-must-not-have-a-value")
        result = self.check()
        self.assertNotEqual(0, result.returncode)
        (self.repo / ".env.example").write_text("JWT_SECRET=\nDATABASE_PASSWORD=\nSMTP_PASSWORD=\nSMTP_USER=\n")
        self.assertEqual(0, self.check().returncode)

    def test_symlinks_are_rejected(self):
        (self.repo / "outside.txt").symlink_to(ROOT / ".env.example")
        self.assertNotEqual(0, self.check().returncode)


if __name__ == "__main__":
    unittest.main()
