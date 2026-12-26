#!/usr/bin/env bash
# One-command code deploy to workspace.violakrd.com (ssh alias "viola").
#
#   scripts/deploy-live.sh [calendar] [shell] [bio]     (no arguments = all three)
#
# Code only: never sends databases, uploads, data/, .env files, vendor/ or storage/.
# Steps: refuse uncommitted changes -> build locally -> back up live -> send files
# (assets first, manifest/index last) -> restart Bio if sent -> record the commit -> check live.
set -euo pipefail

cd "$(dirname "$0")/.."
SOURCE=$PWD
export PATH="$HOME/.nvm/versions/node/v22.24.0/bin:$PATH"   # Node 22 (system Node breaks builds)

PARTS=("$@"); [ ${#PARTS[@]} -eq 0 ] && PARTS=(calendar shell bio)
has() { local p; for p in "${PARTS[@]}"; do [ "$p" = "$1" ] && return 0; done; return 1; }

if [ -n "$(git status --porcelain --untracked-files=no -- . ':!*.tsbuildinfo' ':!AGENTS.md' ':!viola-ai/AGENTS.md')" ]; then
  echo "Commit your changes first (deploys always match a pushed commit)."; git status -s; exit 1
fi
COMMIT=$(git rev-parse --short HEAD)
STAMP=$(date +%s)
BACKUP=".viola-workspace/backups/deploy-$COMMIT-$STAMP"
CAL=".viola-workspace/code/clients__calendar/cc_mtr_1"
UI="domains/violakrd.com/workspace/hbuilds/current/nodejs/workspace-ui"
BIO="domains/violakrd.com/workspace-bio/hbuilds/current/nodejs"
echo "Deploying $COMMIT: ${PARTS[*]}"

# 1. Build locally (the server has a 200-process limit: never build there).
if has calendar; then (cd clients__calendar/cc_mtr_1 && npm run build >/dev/null); echo "built calendar"; fi
if has shell; then npm run build:web >/dev/null; echo "built shell"; fi
if has bio; then
  # Live Bio needs its live address baked in; the local build is restored at the end.
  (cd link-violakrd && rm -rf .next && NEXT_PUBLIC_BIO_BASE_PATH=/bio-link NEXT_PUBLIC_SITE_URL=https://workspace.violakrd.com/bio-link npx next build >/dev/null)
  echo "built bio (live settings)"
fi

# 2. Back up what will be replaced.
ssh viola "set -e; mkdir -p ~/$BACKUP; cp ~/.viola-workspace/deployed-commit.txt ~/$BACKUP/ 2>/dev/null || true
  $(has calendar && echo "cd ~/$CAL && tar czf ~/$BACKUP/calendar.tgz app bootstrap/app.php config routes resources public/build/manifest.json;")
  $(has shell && echo "cd ~/$UI && tar czf ~/$BACKUP/workspace-ui.tgz index.html assets;")
  $(has bio && echo "cd ~/$BIO && tar czf ~/$BACKUP/bio.tgz .next src;")"
echo "backup: ~/$BACKUP"

# 3. Send code. Assets before the file that points at them, so no page loads a missing file.
if has calendar; then
  cd clients__calendar/cc_mtr_1
  rsync -az --exclude manifest.json public/build/ "viola:$CAL/public/build/"
  rsync -az resources/ "viola:$CAL/resources/"
  rsync -az app/ "viola:$CAL/app/"
  rsync -az routes/ "viola:$CAL/routes/"
  rsync -az config/ "viola:$CAL/config/"
  rsync -az bootstrap/app.php "viola:$CAL/bootstrap/"
  rsync -az database/migrations/ "viola:$CAL/database/migrations/"
  rsync -az public/build/manifest.json "viola:$CAL/public/build/"
  ssh viola "cd ~/$CAL && for f in \$(find app routes config bootstrap/app.php -name '*.php' -newer ~/$BACKUP -type f); do php -l \$f >/dev/null || { echo PHP syntax error in \$f; exit 1; }; done
    if ls bootstrap/cache/config.php bootstrap/cache/routes-*.php >/dev/null 2>&1; then php artisan optimize >/dev/null; fi
    pending=\$(php artisan migrate:status --pending 2>/dev/null | grep -c Pending || true); [ \"\$pending\" = 0 ] || echo \"NOTE: \$pending database migration(s) waiting. Not run: they change the live database, ask first.\""
  cd "$SOURCE"; echo "sent calendar"
fi
if has shell; then
  rsync -az --exclude index.html dist/ "viola:$UI/"
  rsync -az dist/index.html "viola:$UI/"
  # The gateway runs inside the workspace Node app; restart it only when it changed.
  if [ "$(md5sum < viola-ai/workspace-gateway.cjs)" != "$(ssh viola "md5sum < ~/${UI%/workspace-ui}/workspace-gateway.cjs")" ]; then
    ssh viola "cp ~/${UI%/workspace-ui}/workspace-gateway.cjs ~/$BACKUP/"
    rsync -az viola-ai/workspace-gateway.cjs "viola:${UI%/workspace-ui}/"
    ssh viola 'for p in $(ps -eo pid,args | grep "lsnode:.*violakrd.com/workspace/hbuilds" | grep -v grep | awk "{print \$1}"); do kill -TERM $p; done'
    echo "sent gateway (workspace restarted)"
  fi
  echo "sent shell"
fi
if has bio; then
  rsync -az --delete --exclude cache link-violakrd/.next/ "viola:$BIO/.next/"
  rsync -az --delete link-violakrd/src/ "viola:$BIO/src/"
  # Short addresses (zofia.violakrd.com): every such subdomain points at this folder.
  rsync -az link-violakrd/relay/ "viola:domains/violakrd.com/public_html/bio-sites/"
  # Restart by PID list from ps; never "pgrep -f" a pattern that also matches this ssh command.
  ssh viola 'for p in $(ps -eo pid,args | grep "lsnode:.*workspace-bio" | grep -v grep | awk "{print \$1}"); do kill -TERM $p; done'
  (cd link-violakrd && rm -rf .next && npm run build >/dev/null)   # local build back to local settings
  echo "sent bio (restarted; local build restored)"
fi
ssh viola "echo $COMMIT > ~/.viola-workspace/deployed-commit.txt"

# 4. Check live.
sleep 3
fail=0
for path in / /bio-link /bio-link/admin /clients-calendar/workspace/csrf; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://workspace.violakrd.com$path")
  echo "  $code $path"; [ "$code" = 200 ] || fail=1
done
if has calendar; then
  css=$(grep -o 'assets/app-[^"]*\.css' clients__calendar/cc_mtr_1/public/build/manifest.json | head -1)
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://workspace.violakrd.com/clients-calendar/build/$css"); echo "  $code calendar $css"; [ "$code" = 200 ] || fail=1
fi
if has shell; then
  js=$(grep -o '/assets/index-[^"]*\.js' dist/index.html | head -1)
  code=$(curl -s -o /dev/null -w '%{http_code}' "https://workspace.violakrd.com$js"); echo "  $code shell $js"; [ "$code" = 200 ] || fail=1
fi
[ $fail = 0 ] && echo "Live OK: $COMMIT (backup ~/$BACKUP)" || { echo "LIVE CHECK FAILED. Restore from ~/$BACKUP"; exit 1; }
