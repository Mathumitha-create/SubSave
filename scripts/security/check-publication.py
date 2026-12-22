#!/usr/bin/env python3
"""Check only publishable Git content; never print credential values.

Uses pinned Gitleaks with an independently checked release archive checksum.
Default: tracked + non-ignored untracked files. --staged reads index blobs.
--history additionally scans all locally available Git history.
"""
import argparse
import hashlib
import io
import os
from pathlib import Path, PurePosixPath
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
VERSION = "8.30.1"
ARCHIVE_SHA256 = "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
PRIVATE_PARTS = {
    ".git", ".local", ".aws", ".ssh", ".codex", ".agents", ".idea", ".vscode",
    "node_modules", "dist", "target", "coverage", ".cache", ".vite",
    "__pycache__", ".pytest_cache", "test-results", "playwright-report", "blob-report", "secrets", "credentials",
    "uploads", "receipts", "backups",
}
PRIVATE_SUFFIXES = {
    ".pem", ".key", ".p12", ".pfx", ".jks", ".keystore", ".db", ".sqlite",
    ".sqlite3", ".dump", ".backup", ".bak", ".log", ".hprof", ".jfr",
}


def git(*args, check=True):
    return subprocess.run(["git", "-C", str(ROOT), *args], check=check, capture_output=True)


def names(args):
    if args.staged:
        result = git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z")
    elif args.tracked:
        result = git("ls-files", "--cached", "-z")
    else:
        result = git("ls-files", "--cached", "--others", "--exclude-standard", "-z")
    return sorted(set(os.fsdecode(n) for n in result.stdout.split(b"\0") if n))


def unsafe_path(name):
    p = PurePosixPath(name)
    return (
        p.is_absolute() or ".." in p.parts or bool(PRIVATE_PARTS.intersection(p.parts))
        or (p.name.startswith(".env") and p.name != ".env.example")
        or p.name == ".envrc" or p.suffix.lower() in PRIVATE_SUFFIXES
        or p.name.startswith(("id_rsa", "id_ed25519"))
    )


def scanner():
    supplied = os.environ.get("GITLEAKS_BIN")
    if supplied:
        return Path(supplied).resolve()
    if platform.system() != "Linux" or platform.machine() not in ("x86_64", "AMD64"):
        installed = shutil.which("gitleaks")
        if installed:
            return Path(installed)
        raise RuntimeError("Install Gitleaks v" + VERSION + " or set GITLEAKS_BIN on this platform.")
    cache = ROOT / ".local" / "tools" / ("gitleaks-" + VERSION)
    binary = cache / "gitleaks"
    if binary.is_file():
        return binary
    url = ("https://github.com/gitleaks/gitleaks/releases/download/v" + VERSION
           + "/gitleaks_" + VERSION + "_linux_x64.tar.gz")
    print("Downloading pinned Gitleaks v" + VERSION + " from the official release...")
    with urllib.request.urlopen(url, timeout=60) as response:
        archive = response.read(30 * 1024 * 1024)
    if hashlib.sha256(archive).hexdigest() != ARCHIVE_SHA256:
        raise RuntimeError("Scanner archive checksum mismatch; download rejected.")
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as bundle:
        member = next(m for m in bundle.getmembers() if m.name == "gitleaks")
        if not member.isfile():
            raise RuntimeError("Invalid scanner archive.")
        data = bundle.extractfile(member).read()
    cache.mkdir(parents=True, exist_ok=True, mode=0o700)
    binary.write_bytes(data)
    binary.chmod(0o500)
    return binary


def run_scan(binary, mode, folder, extra=()):
    command = [str(binary), mode, str(folder), "--redact=100", "--no-banner",
               "--config", str(ROOT / ".gitleaks.toml"), *extra]
    result = subprocess.run(command)
    if result.returncode:
        raise RuntimeError("Secret scan failed. Review the redacted findings before committing.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--staged", action="store_true")
    group.add_argument("--tracked", action="store_true")
    parser.add_argument("--history", action="store_true")
    args = parser.parse_args()
    if git("rev-parse", "--show-toplevel", check=False).returncode:
        raise RuntimeError("Run git init before checking publishable content.")
    candidates = names(args)
    blocked = [n for n in candidates if unsafe_path(n)]
    if blocked:
        print("Publication blocked: private/generated files are included:", file=sys.stderr)
        for name in blocked:
            print("  " + name, file=sys.stderr)
        raise RuntimeError("Unstage these files and keep them ignored; do not delete your local data.")
    with tempfile.TemporaryDirectory(prefix="subsave-publish-") as scratch:
        scratch = Path(scratch)
        for name in candidates:
            source = ROOT / name
            if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
                raise RuntimeError("Symlink/outside-workspace file rejected: " + name)
            if args.staged:
                staged = git("ls-files", "--stage", "--", name).stdout
                if staged.startswith(b"120000 "):
                    raise RuntimeError("Staged symbolic link rejected: " + name)
                data = git("show", ":" + name).stdout
            elif source.is_file():
                data = source.read_bytes()
            else:
                continue
            if len(data) > 20 * 1024 * 1024:
                raise RuntimeError("Large generated/private file needs review: " + name)
            if PurePosixPath(name).name == ".env.example":
                for line in data.decode().splitlines():
                    stripped = line.strip()
                    if stripped.startswith(("DATABASE_PASSWORD=", "JWT_SECRET=", "SMTP_PASSWORD=", "SMTP_USER=")):
                        if stripped.split("=", 1)[1].strip():
                            raise RuntimeError("Secrets in .env.example must stay empty: " + name)
            destination = scratch / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        binary = scanner()
        run_scan(binary, "dir", scratch)
    if args.history and git("rev-parse", "--verify", "HEAD", check=False).returncode == 0:
        run_scan(binary, "git", ROOT, ("--log-opts=--all",))
    print("Publication checks passed: " + str(len(candidates)) + " files; private paths excluded; no scanner findings.")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, subprocess.CalledProcessError, OSError, StopIteration) as exc:
        print("Publication check failed: " + str(exc), file=sys.stderr)
        sys.exit(1)
