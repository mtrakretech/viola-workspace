"""Pack and publish the Workspace frontend using only Python's standard library."""

import errno
import fcntl
import hashlib
import json
import os
import re
import shutil
import signal
import stat
import sys
import tarfile
import tempfile
import time
from contextlib import ExitStack
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

LIVE = Path("/home/u621208804/domains/violakrd.com/workspace/hbuilds/current/nodejs/workspace-ui")
PRIVATE = Path("/home/u621208804/.viola-workspace")
ORIGIN = "https://workspace.violakrd.com"
SHARED_LOCK = "publish.lock"
IDENTIFIER = re.compile(r"(?:release|backup)-[0-9a-f]{40}-[0-9]+-[0-9]+")
HASHED = re.compile(r"assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+")
EXTENSIONS = {".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".svg",
              ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".ttf", ".woff",
              ".woff2", ".mp4", ".webm", ".avif", ".wasm", ".txt", ".otf"}
DIRECTORIES = {"assets", "fonts", "images", "media", "previews", "review-google-maps", "seasonal"}
LIMIT = 128 * 1024 * 1024


class ReleaseError(Exception):
    pass


def require(condition, message):
    if not condition:
        raise ReleaseError(message)


def digest(path):
    checksum = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    return checksum.hexdigest()


def asset_path(name):
    path = PurePosixPath(name)
    return (path.as_posix() == name and len(path.parts) > 0
            and all(re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", part) for part in path.parts)
            and path.suffix in EXTENSIONS
            and (len(path.parts) == 1 or path.parts[0] in DIRECTORIES))


def fail_walk(error):
    raise error


def files(root):
    result = {}
    for directory, dirs, names in os.walk(root, onerror=fail_walk):
        for child in dirs:
            folder = Path(directory, child)
            relative = folder.relative_to(root)
            require(not folder.is_symlink() and relative.parts[0] in DIRECTORIES
                    and all(re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", part)
                            for part in relative.parts),
                    "Unexpected directory or link in frontend.")
        for name in names:
            file = Path(directory, name)
            if name == ".DS_Store":
                continue
            relative = file.relative_to(root).as_posix()
            require(asset_path(relative) and stat.S_ISREG(file.lstat().st_mode),
                    "Unexpected frontend file or link.")
            result[relative] = digest(file)
    return result


class Entry(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.refs = set()
        self.bundles = set()
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        url = urlsplit(attrs.get("src" if tag == "script" else "href") or "")
        if url.scheme or url.netloc or not url.path.startswith("/"):
            return
        name = url.path[1:]
        if tag == "script" or (tag == "link" and attrs.get("rel") in {"stylesheet", "modulepreload"}):
            if asset_path(name):
                self.refs.add(name)
                if name.startswith("assets/"):
                    self.bundles.add(name)


def entry(root, manifest, clearance=False):
    require("index.html" in manifest, "Workspace index is missing.")
    parsed = Entry((root / "index.html").read_text())
    require(parsed.refs <= manifest.keys() and
            any(name.endswith(".js") for name in parsed.bundles) and
            any(name.endswith(".css") for name in parsed.bundles),
            "Workspace index must reference existing Vite JavaScript and CSS.")
    if clearance:
        require(any(b"--workspace-header-clearance" in (root / name).read_bytes()
                    for name in parsed.bundles if name.endswith(".css")),
                "Responsive header clearance CSS is missing.")
    require({"manifest.webmanifest", "service-worker.js"} <= manifest.keys(),
            "Workspace manifest or service worker is missing.")
    return parsed


def pack(root, output):
    manifest = files(root)
    entry(root, manifest, clearance=True)
    require(len(manifest) < 2999 and sum((root / name).stat().st_size for name in manifest) < LIMIT,
            "Frontend output exceeds deployment limits.")
    with tempfile.TemporaryDirectory() as tmp:
        checksum = Path(tmp, "manifest.json")
        checksum.write_text(json.dumps(manifest, sort_keys=True))
        with tarfile.open(output, "w:gz") as archive:
            archive.add(checksum, arcname="manifest.json")
            for name in sorted(manifest):
                archive.add(root / name, arcname="frontend/" + name, recursive=False)


def extract(stage):
    frontend = stage / "frontend"
    frontend.mkdir()
    total = 0
    seen = set()
    with tarfile.open(fileobj=sys.stdin.buffer, mode="r|gz") as archive:
        for member in archive:
            name = member.name
            require(member.isfile() and name not in seen and
                    (name == "manifest.json" or name.startswith("frontend/") and asset_path(name[9:])),
                    "Unexpected member in release archive.")
            total += member.size
            require(total <= LIMIT and len(seen) < 3000, "Release archive exceeds limits.")
            seen.add(name)
            target = stage / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)
    return verified_snapshot(stage, clearance=True)


def verified_snapshot(snapshot, clearance=False):
    manifest = json.loads((snapshot / "manifest.json").read_text())
    require(manifest == files(snapshot / "frontend"), "Frontend checksum verification failed.")
    entry(snapshot / "frontend", manifest, clearance)
    return manifest


def resolve_live():
    current = LIVE.parents[1]
    require(current.is_symlink(), "Expected Hostinger current to be a symlink.")
    link = current.lstat()
    version = current.resolve(strict=True)
    require(version.is_relative_to(current.parent.resolve()) and version != current.parent.resolve(),
            "Hostinger current does not resolve below hbuilds.")
    root = LIVE.resolve(strict=True)
    require(root == version / "nodejs/workspace-ui" and root.is_dir(),
            "Unexpected resolved workspace-ui structure.")
    require(root.stat().st_uid == os.getuid(), "SSH user must own the live frontend.")
    return root, (link.st_dev, link.st_ino, link.st_mtime_ns, os.readlink(current))


def check_live(root, identity):
    require(resolve_live() == (root, identity), "Hostinger current changed during deployment.")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def public_file(path):
    request = Request(ORIGIN + path, headers={"Cache-Control": "no-cache", "User-Agent": "Viola-Frontend-Verification/1"})
    with build_opener(NoRedirect).open(request, timeout=15) as response:
        require(response.geturl() == ORIGIN + path and response.status == 200,
                "Unexpected public response or redirect.")
        data = response.read(LIMIT + 1)
        require(len(data) <= LIMIT, "Public response exceeds verification limit.")
        return data


def verify_public(root, manifest, clearance=False):
    expected = entry(root, manifest, clearance)
    for attempt in range(3):
        try:
            for route in ("/", "/index.html"):
                html = Entry(public_file(route).decode())
                require(html.bundles == expected.bundles and expected.refs <= html.refs,
                        "Public entry does not reference the expected frontend assets.")
            routes = {"/" + name: name for name in expected.refs | {"manifest.webmanifest", "service-worker.js"}}
            if "review-google-maps/index.html" in manifest:
                routes["/review-google-maps/"] = "review-google-maps/index.html"
            for route, name in sorted(routes.items()):
                require(hashlib.sha256(public_file(route)).hexdigest() == manifest[name],
                        "Public frontend asset or entry checksum mismatch.")
            return
        except (OSError, ValueError, ReleaseError):
            if attempt == 2:
                raise ReleaseError("Public verification failed after three attempts.") from None
            time.sleep(3)


def private_dir(path):
    path.mkdir(mode=0o700, exist_ok=True)
    info = path.lstat()
    require(stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid() and info.st_mode & 0o022 == 0,
            "Unsafe release or backup directory.")
    return path


def metadata(path, **data):
    with tempfile.NamedTemporaryFile(dir=path, mode="w", delete=False) as output:
        json.dump(data, output, indent=2)
        temp = Path(output.name)
    temp.replace(path / "receipt.json")


def backup_frontend(root, manifest, backup):
    backup.mkdir()
    for name in manifest:
        destination = backup / "frontend" / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(root / name, destination)
    (backup / "manifest.json").write_text(json.dumps(manifest, sort_keys=True))
    verified_snapshot(backup)


def atomic_copy(source, destination, root):
    destination.parent.mkdir(parents=True, exist_ok=True)
    require(destination.parent.resolve() == destination.parent, "Frontend destination traverses a link.")
    template = destination if destination.exists() else root / "index.html"
    info = template.lstat()
    require(stat.S_ISREG(info.st_mode) and info.st_uid == os.getuid(),
            "Unexpected ownership or file type at frontend destination.")
    descriptor, temp_name = tempfile.mkstemp(prefix=".workspace-publish-", dir=destination.parent)
    temp = Path(temp_name)
    try:
        with os.fdopen(descriptor, "wb") as output, source.open("rb") as stream:
            shutil.copyfileobj(stream, output)
            os.fchown(output.fileno(), -1, info.st_gid)
            os.fchmod(output.fileno(), stat.S_IMODE(info.st_mode))
            output.flush()
            os.fsync(output.fileno())
        temp.replace(destination)
    finally:
        temp.unlink(missing_ok=True)


def manifest_digest(manifest):
    return hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def interrupt(_number, _frame):
    raise ReleaseError("Deployment interrupted.")


def acquire_lock(stack, name, flags=0):
    path = PRIVATE / name
    try:
        descriptor = os.open(path, flags | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK, 0o600)
    except OSError:
        raise ReleaseError(f"Cannot open the {name} deployment lock. Check that it exists and is writable.") from None
    stack.callback(os.close, descriptor)
    info = os.fstat(descriptor)
    require(stat.S_ISREG(info.st_mode), "Unexpected deployment lock file type.")
    try:
        fcntl.flock(descriptor, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as error:
        if error.errno in {errno.EAGAIN, errno.EACCES}:
            raise ReleaseError("Another deployment holds the lock.") from None
        raise
    current = path.lstat()
    require((info.st_dev, info.st_ino) == (current.st_dev, current.st_ino),
            "Deployment lock was replaced while acquiring it.")


def operate(operation, sha, run, attempt, selected, configured_live, origin, lock_name):
    require(sys.version_info >= (3, 9), "Hostinger must provide Python 3.9 or newer.")
    require(configured_live == str(LIVE) and origin == ORIGIN, "Unexpected production path or origin.")
    require(lock_name == SHARED_LOCK, "HOSTINGER_DEPLOY_LOCK must be publish.lock.")
    require(re.fullmatch("[0-9a-f]{40}", sha) and run.isdecimal() and attempt.isdecimal(),
            "Invalid GitHub run identity.")
    require((operation == "rollback" and IDENTIFIER.fullmatch(selected)) or
            (operation in {"preflight", "deploy"} and not selected), "Invalid operation or rollback ID.")
    require(PRIVATE.is_dir() and not PRIVATE.is_symlink(), "Private deployment directory is missing or unsafe.")
    with ExitStack() as stack:
        acquire_lock(stack, SHARED_LOCK)
        root, identity = resolve_live()
        require(os.access(root, os.W_OK | os.X_OK), "SSH user cannot write the live frontend.")
        if operation == "preflight":
            require(not (PRIVATE / "frontend-deploy.pending").exists(),
                    "An interrupted frontend deployment needs recovery.")
            baseline = files(root)
            verify_public(root, baseline)
            check_live(root, identity)
            print(json.dumps({"operation": operation, "timestamp": timestamp(),
                              "verification": "Shared lock, live structure, public entry routes and asset hashes verified"}))
            return

        os.umask(0o077)
        private_dir(PRIVATE)
        acquire_lock(stack, "frontend-deploy.lock", os.O_CREAT)
        publish(operation, sha, run, attempt, selected, root, identity)


def publish(operation, sha, run, attempt, selected, root, identity):
    pending = PRIVATE / "frontend-deploy.pending"
    require(not pending.exists(), "An interrupted frontend deployment needs recovery.")
    releases = private_dir(private_dir(PRIVATE / "releases") / "workspace-frontend")
    backups = private_dir(private_dir(PRIVATE / "backups") / "workspace-frontend")
    suffix = f"{sha}-{run}-{attempt}"
    backup = backups / ("backup-" + suffix)
    baseline = files(root)
    verify_public(root, baseline)
    check_live(root, identity)

    if operation == "deploy":
        source = releases / ("release-" + suffix)
        source.mkdir()
        wanted = extract(source)
        deployed_sha = sha
    else:
        folder = releases if selected.startswith("release-") else backups
        source = folder / selected
        require(source.is_dir() and not source.is_symlink(), "Unknown rollback ID.")
        record = json.loads((source / "receipt.json").read_text())
        require(record.get("verified") is True, "Rollback target has no verified receipt.")
        wanted = verified_snapshot(source)
        deployed_sha = record.get("commit")

    for name, value in wanted.items():
        require(not HASHED.fullmatch(name) or name not in baseline or baseline[name] == value,
                "Hash-named asset conflicts with an existing asset.")
    backup_frontend(root, baseline, backup)
    previous = None
    pointer = PRIVATE / "frontend-current.json"
    if pointer.exists():
        record = json.loads(pointer.read_text())
        if record.get("root") == str(root) and record.get("manifest_sha256") == manifest_digest(baseline):
            previous = record
    metadata(backup, verified=True, commit=previous.get("commit") if previous else None,
             previous_release=previous.get("source") if previous else None, timestamp=timestamp())
    pending.mkdir()
    # Keep recovery data private and leave it in place if restoration cannot be verified.
    metadata(pending, root=str(root), identity=identity, backup=backup.name, source=source.name,
             new_mutable=sorted(name for name in wanted.keys() - baseline.keys() if not HASHED.fullmatch(name)))
    modified = []
    try:
        for name in sorted(wanted, key=lambda name: (name == "index.html", name)):
            if wanted[name] == baseline.get(name):
                continue
            check_live(root, identity)
            modified.append(name)
            atomic_copy(source / "frontend" / name, root / name, root)
        check_live(root, identity)
        require(all(digest(root / name) == value for name, value in wanted.items()),
                "Published frontend checksum verification failed.")
        verify_public(root, wanted, clearance=operation == "deploy")
        check_live(root, identity)
        if operation == "deploy":
            metadata(source, verified=True, commit=sha, backup=backup.name,
                     previous_release=previous.get("source") if previous else None, timestamp=timestamp())
        with tempfile.TemporaryDirectory(dir=PRIVATE) as folder:
            temp = Path(folder)
            metadata(temp, root=str(root), commit=deployed_sha, source=source.name,
                     manifest_sha256=manifest_digest(baseline | wanted))
            (temp / "receipt.json").replace(pointer)
    except (Exception, KeyboardInterrupt):
        # Restore only the captured version, even if Hostinger has moved current.
        require(root.is_dir() and root.resolve() == root,
                "Original version is unavailable. Private recovery record retained.")
        for name in sorted(modified, key=lambda name: (name == "index.html", name)):
            if name in baseline:
                atomic_copy(backup / "frontend" / name, root / name, root)
            elif not HASHED.fullmatch(name):
                (root / name).unlink(missing_ok=True)
        require(all(digest(root / name) == value for name, value in baseline.items()),
                "Restoration checksum mismatch. Private recovery record retained.")
        try:
            check_live(root, identity)
            verify_public(root, baseline)
        except ReleaseError:
            raise ReleaseError(
                f"Original files restored, but public recovery needs confirmation. Backup: {backup.name}"
            ) from None
        shutil.rmtree(pending)
        raise ReleaseError(f"Publish failed; previous frontend restored and verified. Backup: {backup.name}") from None

    shutil.rmtree(pending)
    print(json.dumps({"operation": operation, "commit": deployed_sha, "timestamp": timestamp(),
                      "source": source.name, "backup": backup.name,
                      "verification": "Homepage and public entry routes and frontend asset hashes verified"}))


if __name__ == "__main__":
    try:
        if len(sys.argv) == 4 and sys.argv[1] == "pack":
            pack(Path(sys.argv[2]), Path(sys.argv[3]))
        elif len(sys.argv) == 10 and sys.argv[1] == "remote":
            for number in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
                signal.signal(number, interrupt)
            operate(*sys.argv[2:])
        else:
            raise ReleaseError("Invalid release command.")
    except ReleaseError as error:
        print("VIOLA_RELEASE_ERROR " + str(error), file=sys.stderr)
        sys.exit(1)
    except (OSError, ValueError, tarfile.TarError, KeyError, TypeError):
        print("VIOLA_RELEASE_ERROR Release operation failed. Check private recovery records and runtime prerequisites.", file=sys.stderr)
        sys.exit(1)
