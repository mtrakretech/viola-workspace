# Viola Workspace from your phone

Use [the repository](https://github.com/mtrakretech/viola-workspace), [pull requests](https://github.com/mtrakretech/viola-workspace/pulls), [frontend CI](https://github.com/mtrakretech/viola-workspace/actions/workflows/frontend-ci.yml), [production workflow](https://github.com/mtrakretech/viola-workspace/actions/workflows/deploy-workspace-frontend.yml), and [the live site](https://workspace.violakrd.com).

## Request, review, merge

1. In the ChatGPT app or mobile web, open Codex, select the Viola Workspace cloud environment and the repository's latest `main` branch, and describe the change and expected checks. Ask Codex to work on a new `codex/...` branch, make a commit, push it, and open a PR. The cloud environment checks out the project for the task. Your Mac can be off.
2. Open the PR in GitHub. Review **Files changed**, then **Checks**. Workspace frontend CI runs npm from the committed lockfile on Node 24 and checks types, the shared header, the production build and release packaging. Open the failing step for details. A PR build is a review artifact. The production workflow builds a fresh artifact for its exact `main` commit.
3. Merge the reviewed PR. Pushing or merging updates GitHub. Publishing the frontend takes a separate production workflow run.

In a cloud terminal, from `/workspace/viola-workspace`, run:

```sh
npm ci --no-audit --no-fund
npm run lint
node scripts/check-shared-utility-header.cjs
npm run build:web
npm run dev:web
```

The standalone Vite shell compiles and serves local modules, and shared request tests can exercise mocked HTTP. Authentication, Calendar/Laravel, notifications, AI, Logo Brief, Branding, Reports and Bio Link require their own backends and data. Keep cloud fixtures isolated. The repository's general local instructions call for refreshing production data. The owner waived that refresh for this infrastructure work. Use isolated services and synthetic data for future cloud checks that need backends.

## One-time production access

1. In [Hostinger hPanel](https://hpanel.hostinger.com/), open **Websites → Dashboard → SSH Access** for the correct hosting plan. Copy the actual SSH hostname, port and username displayed there. The Mac alias `viola` applies only to the Mac. The release scripts support Python 3.9 and were tested on Python 3.9.25, the version reported by the hosting administrator. The SSH account must own the live frontend and reach the public HTTPS site. Preflight acquires the existing `~/.viola-workspace/publish.lock` with POSIX `flock` and resolves Hostinger's current symlink on the server. All publishers must use the same lock file and leave its inode in place. Avoid overlapping hPanel builds that bypass it.
2. In an owner-controlled terminal that keeps the private key local, generate a dedicated Ed25519 automation key with `ssh-keygen -t ed25519 -f ./viola-frontend-actions -C viola-frontend-github-actions -N ''`. The empty passphrase permits unattended Actions use. Under **SSH Access → SSH keys**, add **only** the contents of the `.pub` file. Compare its fingerprint shown by `ssh-keygen -lf ./viola-frontend-actions.pub -E sha256` with the installed key when hPanel shows a fingerprint. Prefer a dedicated account scoped to this frontend where the plan permits it. The current path and ownership checks expect the existing hosting account layout. If Hostinger only offers that account's shared shell, its key can access other resources owned by that account. The workflow's frontend restrictions do not limit what someone holding a copy of that key could do. Use account separation where available and restrict forwarding and PTY for the key through Hostinger-supported controls when available.
3. Get the SSH server host key or its SHA-256 fingerprint from an independent trusted channel such as Hostinger support or an already verified administrator session. If you collect a candidate with `ssh-keyscan -p PORT HOST`, compare its fingerprint, computed with `ssh-keygen -lf candidate_known_hosts -E sha256`, against that independent source. Save only the verified line. Use `HOST ssh-ed25519 BASE64` on port 22 and `[HOST]:PORT ssh-ed25519 BASE64` on other ports, using the verified key's actual type. A host-key change requires independent re-verification.
4. In [GitHub Settings → Environments](https://github.com/mtrakretech/viola-workspace/settings/environments), create `production` and open its settings. Restrict deployment branches to `main` and add required reviewers and prevent self-review if those options are available. GitHub's reviewer availability depends on the plan and repository visibility. If reviewers are unavailable, review and merge through a PR, and have an authorized maintainer deliberately dispatch the workflow from `main`. Protect `main` with required PR reviews and the frontend CI check where available. Keep credentials scoped to the environment. Add the key under **Environment secrets** and the remaining settings under **Environment variables**.

| Type | Name | Value |
| --- | --- | --- |
| Secret | `HOSTINGER_SSH_PRIVATE_KEY` | Dedicated private key, entered directly in GitHub |
| Variable | `HOSTINGER_SSH_HOST` | Hostinger SSH hostname |
| Variable | `HOSTINGER_SSH_PORT` | Hostinger SSH port |
| Variable | `HOSTINGER_SSH_USER` | Hostinger SSH username |
| Variable | `HOSTINGER_SSH_KNOWN_HOSTS` | Independently verified host key line |
| Variable | `HOSTINGER_FRONTEND_PATH` | `/home/u621208804/domains/violakrd.com/workspace/hbuilds/current/nodejs/workspace-ui` |
| Variable | `PRODUCTION_BASE_URL` | `https://workspace.violakrd.com` |
| Variable | `HOSTINGER_DEPLOY_LOCK` | `publish.lock` |

Before running preflight, confirm the environment page lists the secret name and all seven variable names, and that **Deployment branches and tags** allows only `main`. GitHub conceals the saved private key. A successful preflight verifies that it authenticates with the independently pinned host key and can acquire the shared lock.

Keep the private key out of chat, the repository, artifacts and logs. Once stored, secure or delete the local private copy according to your credential policy. A broad Hostinger API token is unnecessary for this workflow.

## Deploy and verify

1. Open [Deploy workspace frontend](https://github.com/mtrakretech/viola-workspace/actions/workflows/deploy-workspace-frontend.yml) in GitHub's mobile browser. Use **Request Desktop Website** if **Run workflow** is hidden. Select **main** and run **preflight** with the rollback field empty. It checks pinned SSH, the shared lock, the current frontend, and public asset hashes without publishing. Resolve any failure before enabling production writes.
2. After reviewing your merged change and successful preflight, run **deploy** from **main** with the rollback field empty. Complete the environment approval if configured. The workflow copies only the Vite output to a private staging directory, verifies each staged file, snapshots the previous frontend, publishes assets before replacing the entry page, and retains old hashed assets for open tabs. The site gateway revalidates entry pages and uses immutable caching for hashed assets. The frontend service worker uses the network for navigation and falls back when offline.
3. Open the run summary for the deployed commit, UTC time, verification and backup ID. A successful run verifies the public entry pages and referenced static files over HTTPS, accounting for injected SEO markup. It checks for the header clearance CSS in the verified build. Visit the live site on your phone for authenticated or visual checks. A later deployment, rollback or out-of-band publish can change which commit is live. Use the most recent successful production operation and current site together.

## Rollback and credential rotation

- Run **rollback** from **main** with the `backup-...` or `release-...` ID from a verified run. For the first deployment's previous version, use that deployment's backup ID. Its original Git commit may be unknown. Rollback verifies the stored hashes, saves a new backup of the current UI, restores the selected entry and files, and verifies the public site. Older hashed assets remain available. The production job uses the same concurrency group and locks for both operations.
- If an interrupted run leaves a private `frontend-deploy.pending` record, stop publishing. Have the hosting owner inspect its receipt, resolved version and referenced verified backup, restore only the affected frontend from that backup if needed, and confirm the public hashes before clearing the pending record. Never resolve it by repointing Hostinger's `current` symlink. Keep sufficient hosting disk quota for staged builds, backups and retained assets. Review retention manually after checking the remaining rollback targets.
- To rotate credentials, install a second dedicated public key, update the production environment secret, run preflight, then revoke the previous public key in hPanel. If a key is suspected compromised, revoke it immediately and review account activity before resuming.
- To add another application later, use a separate reviewed workflow and explicitly scope its build, credentials, environment, verification and rollback. The older Hostinger packager includes PHP and other applications. This workflow writes only `workspace-ui` and its private frontend release records.
