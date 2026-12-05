"""GitHub runner entry point. Keep SSH credentials out of arguments and output."""

import json
import os
import re
import shlex
import subprocess
import sys
import tempfile
from pathlib import Path

from release import IDENTIFIER, LIVE, ORIGIN, ReleaseError, require


def main():
    names = ("HOSTINGER_SSH_PRIVATE_KEY", "HOSTINGER_SSH_HOST", "HOSTINGER_SSH_PORT",
             "HOSTINGER_SSH_USER", "HOSTINGER_SSH_KNOWN_HOSTS", "HOSTINGER_FRONTEND_PATH",
             "PRODUCTION_BASE_URL")
    values = {name: os.environ.get(name, "") for name in names}
    missing = [name for name, value in values.items() if not value.strip()]
    require(not missing, "Missing GitHub production settings: " + ", ".join(missing))
    key, host, port, user, known_hosts, live, origin = values.values()
    lock = os.environ.get("HOSTINGER_DEPLOY_LOCK", "")
    operation = os.environ["OPERATION"]
    selected = os.environ["ROLLBACK_ID"]
    sha = os.environ["GITHUB_SHA"]
    run, attempt = os.environ["GITHUB_RUN_ID"], os.environ["GITHUB_RUN_ATTEMPT"]

    require(os.environ["GITHUB_REF"] == "refs/heads/main", "Use the main branch.")
    require(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.-]{0,252}", host) and
            re.fullmatch(r"[0-9]{1,5}", port) and 1 <= int(port) <= 65535 and
            re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_-]{0,63}", user),
            "Invalid SSH host, port or username.")
    require(live == str(LIVE) and origin == ORIGIN, "Unexpected production path or origin.")
    require(not lock or re.fullmatch(r"[a-zA-Z0-9_.-]+\.lock", lock)
            and lock != "frontend-deploy.lock", "Invalid shared lock filename.")
    require(operation in {"preflight", "deploy", "rollback"} and
            (IDENTIFIER.fullmatch(selected) if operation == "rollback" else not selected),
            "Use an issued rollback ID only for rollback.")
    require(re.fullmatch("[0-9a-f]{40}", sha) and run.isdecimal() and attempt.isdecimal(),
            "Invalid GitHub run identity.")
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    require(head == sha, "Workflow checkout differs from the dispatched main commit.")

    lookup = host if port == "22" else f"[{host}]:{port}"
    for line in known_hosts.splitlines():
        fields = line.split()
        require(len(fields) == 3 and fields[0] == lookup and
                fields[1] in {"ssh-ed25519", "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384",
                              "ecdsa-sha2-nistp521", "ssh-rsa"} and
                re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", fields[2]),
                "Use exact independently verified known_hosts entries.")
    remote = Path(__file__).with_name("release.py").read_text()
    args = ["python3", "-c", remote, "remote", operation, sha, run, attempt, selected, live, origin, lock]
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as folder:
        directory = Path(folder)
        identity = directory / "identity"
        hosts = directory / "known_hosts"
        identity.write_text(key.rstrip() + "\n")
        hosts.write_text(known_hosts.rstrip() + "\n")
        command = [
            "ssh", "-F", "/dev/null", "-T", "-p", port, "-i", str(identity),
            "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes",
            "-o", "PreferredAuthentications=publickey", "-o", "IdentityAgent=none",
            "-o", "StrictHostKeyChecking=yes", "-o", "UpdateHostKeys=no",
            "-o", "GlobalKnownHostsFile=/dev/null", "-o", f"UserKnownHostsFile={hosts}",
            "-o", "ConnectTimeout=15", "-o", "ServerAliveInterval=15",
            "-o", "ServerAliveCountMax=3", f"{user}@{host}", shlex.join(args),
        ]
        archive = Path("frontend.tar.gz") if operation == "deploy" else Path("/dev/null")
        with archive.open("rb") as stream:
            result = subprocess.run(command, stdin=stream, capture_output=True, text=True, check=False)
        if result.returncode == 255:
            raise ReleaseError("SSH connection failed. Check Hostinger access, user, key and pinned host identity.")
        if result.returncode:
            # Only relay messages emitted by the release program. Never echo SSH or shell diagnostics.
            messages = [line.removeprefix("VIOLA_RELEASE_ERROR ") for line in result.stderr.splitlines()
                        if line.startswith("VIOLA_RELEASE_ERROR ")]
            raise ReleaseError(" ".join(messages) or "Hostinger could not run the release program. Check Python and shell access.")
        data = json.loads(result.stdout)
        require(data["operation"] == operation, "Invalid remote release receipt.")
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print("## Workspace frontend", file=summary)
            print(f"\n- Operation: {operation}\n- Workflow run: {run} (attempt {attempt})", file=summary)
            print(f"- Workflow commit: `{sha}`\n- UTC timestamp: {data['timestamp']}", file=summary)
            if operation != "preflight":
                print(f"- Deployed commit: `{data['commit'] or 'unknown baseline'}`", file=summary)
                print(f"- Source: `{data['source']}`\n- Backup: `{data['backup']}`", file=summary)
            print(f"- Verification: {data['verification']}", file=summary)


if __name__ == "__main__":
    try:
        main()
    except (ReleaseError, OSError, ValueError, KeyError) as error:
        message = str(error) if isinstance(error, ReleaseError) else "Release runner could not validate its inputs or receipt."
        print(message, file=sys.stderr)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
                print("## Workspace frontend operation failed\n\n" + message, file=summary)
        sys.exit(1)
