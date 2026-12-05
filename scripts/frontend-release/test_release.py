import fcntl
import io
import json
import os
import tarfile
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import connect
import release


class FrontendReleaseTest(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.current = self.directory / "hbuilds/current"
        self.root = self.current.parent / "version-1/nodejs/workspace-ui"
        self.candidate = self.directory / "dist"
        self.private = self.directory / "private"
        self.private.mkdir()
        (self.private / release.SHARED_LOCK).touch()
        self.path = self.current / "nodejs/workspace-ui"
        self.build(self.root, "AAAAAAAA")
        self.build(self.candidate, "BBBBBBBB")
        self.current.symlink_to("version-1")
        state = patch.multiple(release, LIVE=self.path, PRIVATE=self.private,
                               public_file=self.public_file)
        state.start()
        self.addCleanup(state.stop)
        self.sha = "a" * 40
        self.archive = self.directory / "frontend.tar.gz"

    def build(self, root, suffix):
        (root / "assets").mkdir(parents=True)
        (root / "index.html").write_text(
            f'<script type="module" src="/assets/index-{suffix}.js"></script>'
            f'<link rel="stylesheet" href="/assets/index-{suffix}.css">')
        (root / "assets" / f"index-{suffix}.js").write_text(f"// {suffix}")
        (root / "assets" / f"index-{suffix}.css").write_text(
            ":root { --workspace-header-clearance: 55px }")
        (root / "manifest.webmanifest").write_text("{}")
        (root / "service-worker.js").write_text(f"// worker {suffix}")

    def public_file(self, route):
        if route in {"/", "/index.html"}:
            return b'<meta name="description" content="Injected">' + (self.path / "index.html").read_bytes()
        return (self.path / route[1:]).read_bytes()

    def operate(self, operation, run="1", selected="", lock=release.SHARED_LOCK):
        data = self.archive.read_bytes() if operation == "deploy" else b""
        previous_umask = os.umask(0o077)
        try:
            with patch.object(release.sys, "stdin", SimpleNamespace(buffer=io.BytesIO(data))):
                release.operate(operation, self.sha, run, "1", selected, str(self.path), release.ORIGIN, lock)
        finally:
            os.umask(previous_umask)

    def test_deploy_and_rollback_preserve_hashed_assets_and_modes(self):
        (self.root / "index.html").chmod(0o640)
        (self.candidate / ".DS_Store").touch()
        release.pack(self.candidate, self.archive)
        self.operate("preflight")
        self.assertEqual([release.SHARED_LOCK], [path.name for path in self.private.iterdir()])
        self.operate("deploy")
        self.assertIn("BBBBBBBB", (self.root / "index.html").read_text())
        self.assertTrue((self.root / "assets/index-AAAAAAAA.js").exists())
        self.assertEqual((self.root / "index.html").stat().st_mode & 0o777, 0o640)
        backup = f"backup-{self.sha}-1-1"
        self.operate("rollback", "2", backup)
        self.assertIn("AAAAAAAA", (self.root / "index.html").read_text())
        self.assertTrue((self.root / "assets/index-BBBBBBBB.js").exists())
        self.assertFalse((self.root / ".DS_Store").exists())

    def test_failed_public_verification_restores_mutable_files(self):
        release.pack(self.candidate, self.archive)
        previous = release.files(self.root)

        def stale_public_asset(route):
            if route == "/service-worker.js":
                return b"// worker AAAAAAAA"
            return self.public_file(route)

        with patch.object(release, "public_file", stale_public_asset), patch.object(release.time, "sleep"):
            with self.assertRaisesRegex(release.ReleaseError, "previous frontend restored"):
                self.operate("deploy")
        self.assertTrue(previous.items() <= release.files(self.root).items())
        self.assertFalse((self.private / "frontend-deploy.pending").exists())

    def test_changed_current_aborts_and_restores_original_version(self):
        release.pack(self.candidate, self.archive)
        next_root = self.current.parent / "version-2/nodejs/workspace-ui"
        self.build(next_root, "CCCCCCCC")
        old = release.files(self.root)
        other = release.files(next_root)
        original_copy = release.atomic_copy

        def switch_after_copy(source, destination, root):
            original_copy(source, destination, root)
            replacement = self.current.with_name("replacement")
            replacement.symlink_to("version-2")
            replacement.replace(self.current)

        with patch.object(release, "atomic_copy", switch_after_copy):
            with self.assertRaisesRegex(release.ReleaseError, "public recovery needs confirmation"):
                self.operate("deploy")
        self.assertTrue(old.items() <= release.files(self.root).items())
        self.assertEqual(other, release.files(next_root))
        self.assertTrue((self.private / "frontend-deploy.pending").exists())

    def test_rejects_tampered_release_before_publish(self):
        release.pack(self.candidate, self.archive)
        manifest = release.files(self.candidate)
        (self.candidate / "assets/index-BBBBBBBB.js").write_text("tampered")
        raw = json.dumps(manifest).encode()
        with tarfile.open(self.archive, "w:gz") as archive:
            member = tarfile.TarInfo("manifest.json")
            member.size = len(raw)
            archive.addfile(member, io.BytesIO(raw))
            for name in manifest:
                archive.add(self.candidate / name, arcname="frontend/" + name)
        old = release.files(self.root)
        with self.assertRaisesRegex(release.ReleaseError, "checksum verification failed"):
            self.operate("deploy")
        self.assertEqual(old, release.files(self.root))

    def test_shared_lock_blocks_publish(self):
        release.pack(self.candidate, self.archive)
        with (self.private / release.SHARED_LOCK).open("r+") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            for operation in ("preflight", "deploy", "rollback"):
                selected = f"backup-{self.sha}-2-1" if operation == "rollback" else ""
                with self.subTest(operation=operation), self.assertRaisesRegex(release.ReleaseError, "holds the lock"):
                    self.operate(operation, selected=selected)

    def test_shared_lock_is_required_and_must_exist(self):
        with self.assertRaisesRegex(release.ReleaseError, "must be publish.lock"):
            self.operate("preflight", lock="")
        lock = self.private / release.SHARED_LOCK
        lock.unlink()
        with self.assertRaisesRegex(release.ReleaseError, "Cannot open the publish.lock"):
            self.operate("preflight")
        self.assertFalse(lock.exists())
        lock.symlink_to(self.root / "index.html")
        with self.assertRaisesRegex(release.ReleaseError, "Cannot open the publish.lock"):
            self.operate("preflight")

    def test_runner_rejects_missing_or_wrong_lock_before_connecting(self):
        values = {
            "HOSTINGER_SSH_PRIVATE_KEY": "test placeholder",
            "HOSTINGER_SSH_HOST": "example.com",
            "HOSTINGER_SSH_PORT": "22",
            "HOSTINGER_SSH_USER": "test",
            "HOSTINGER_SSH_KNOWN_HOSTS": "test placeholder",
            "HOSTINGER_FRONTEND_PATH": str(connect.LIVE),
            "PRODUCTION_BASE_URL": connect.ORIGIN,
            "GITHUB_REF": "refs/heads/main",
            "GITHUB_SHA": self.sha,
            "GITHUB_RUN_ID": "1",
            "GITHUB_RUN_ATTEMPT": "1",
            "OPERATION": "preflight",
            "ROLLBACK_ID": "",
        }
        with patch.dict(os.environ, values, clear=True):
            with self.assertRaisesRegex(release.ReleaseError, "Missing.*HOSTINGER_DEPLOY_LOCK"):
                connect.main()
        with patch.dict(os.environ, dict(values, HOSTINGER_DEPLOY_LOCK="wrong.lock"), clear=True):
            with self.assertRaisesRegex(release.ReleaseError, "must be publish.lock"):
                connect.main()

    def test_rollback_id_cannot_select_arbitrary_path(self):
        with self.assertRaisesRegex(release.ReleaseError, "Invalid operation or rollback ID"):
            self.operate("rollback", selected="../frontend")


if __name__ == "__main__":
    unittest.main()
