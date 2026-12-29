#!/usr/bin/env bash
# Every new phone app version goes out with this. It makes sure people can really install it,
# then turns on the update screen for every older version (public/app-versions.json) and deploys.
#
#   scripts/release-app.sh android 121   after the GitHub release v2.0.0-21 is built (build = 100 + its last number)
#   scripts/release-app.sh ios 26        after build 26 is on TestFlight (also gives it to the external testers,
#                                        through Apple's beta review; run it again if Apple needs longer)
set -euo pipefail
cd "$(dirname "$0")/.."
SYSTEM=${1:?android or ios}; BUILD=${2:?build number, for example 121}
[[ $BUILD =~ ^[0-9]+$ ]] || { echo "The build number is only digits"; exit 1; }
FILE=public/app-versions.json
[ -z "$(git status --porcelain --untracked-files=no -- . ':!*.tsbuildinfo')" ] || { echo "Commit other changes first."; git status -s; exit 1; }
OLD=$(node -p "JSON.parse(require('fs').readFileSync('$FILE')).$SYSTEM.oldest")
[ "$BUILD" -gt "$OLD" ] || { echo "$SYSTEM is already at $OLD"; exit 1; }

case $SYSTEM in
  android) scripts/publish-android.sh "$BUILD" ;;
  ios)
    REPO=mtrakretech/viola-work-ios
    BEFORE=$(gh run list -R $REPO -w beta-review.yml -L 1 --json databaseId -q '.[0].databaseId // 0')
    gh workflow run beta-review.yml -R $REPO --ref main -f build="$BUILD"
    RUN=$BEFORE; for _ in $(seq 30); do
      RUN=$(gh run list -R $REPO -w beta-review.yml -L 1 --json databaseId -q '.[0].databaseId // 0'); [ "$RUN" != "$BEFORE" ] && break; sleep 3
    done
    [ "$RUN" != "$BEFORE" ] || { echo "The review did not start"; exit 1; }
    gh run watch "$RUN" -R $REPO --exit-status >/dev/null || { echo "Apple did not take build $BUILD: gh run view $RUN -R $REPO --log-failed"; exit 1; }
    LOG=$(gh run view "$RUN" -R $REPO --log)
    grep -q "Build $BUILD, external testers now: IN_BETA_TESTING" <<<"$LOG" || { echo "Apple is still reviewing build $BUILD. Nobody is locked out yet; run this again later."; exit 2; }
    ;;
  *) echo "android or ios"; exit 1 ;;
esac

node -e "const fs=require('fs'),v=JSON.parse(fs.readFileSync('$FILE'));v.$SYSTEM.oldest=$BUILD;if('$SYSTEM'==='android')v.android.file='/downloads/Viola-2.0.0-'+($BUILD-100)+'.apk';fs.writeFileSync('$FILE',JSON.stringify(v,null,2)+'\n')"
git add "$FILE"
git -c user.name="$(git log -1 --format=%an)" -c user.email="$(git log -1 --format=%ae)" commit -qm "Update screen: $SYSTEM below build $BUILD must update"
git push -q origin main
scripts/deploy-live.sh shell
# Apps that are open right now ask for these marks every 3 seconds (src/lib/live.ts): the screen appears in them at once.
ssh viola 'date +%s > ~/.viola-workspace/code/clients__calendar/cc_mtr_1/storage/app/live/app'
curl -fsS https://workspace.violakrd.com/app-versions.json
