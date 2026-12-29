#!/usr/bin/env bash
# Puts a released Android app (GitHub release of mtrakretech/viola-workspace-apk) on our site, where phones can load it.
# The app only installs an update that comes from our own site.
#
#   scripts/publish-android.sh 121    the build number; the release is v2.0.0-21 (the Kotlin app starts at build 101)
#
# Use scripts/release-app.sh android <build> for a release: it runs this and then turns on the update screen.
set -euo pipefail
BUILD=${1:?build number, for example 121}
[[ $BUILD =~ ^[0-9]+$ && $BUILD -gt 100 ]] || { echo "A build number above 100, for example 121"; exit 1; }
VERSION=2.0.0-$((BUILD - 100))
NAME=Viola-$VERSION.apk
CERT=bc95e8200f164af994cb278cc1f08bc46c2bde872210af50ded5ba7287f7632b   # the key of every version so far
UI=domains/violakrd.com/workspace/hbuilds/current/nodejs/workspace-ui
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
gh release download "v$VERSION" -R mtrakretech/viola-workspace-apk -p "$NAME" -D "$DIR"
TOOLS=$(ls -d ~/Android/Sdk/build-tools/* | sort -V | tail -1)
# Read whole first: with pipefail, "| grep -q" fails when grep stops reading early.
ABOUT=$("$TOOLS/aapt2" dump badging "$DIR/$NAME")
grep -q "package: name='com.violakrd.workspace' versionCode='$BUILD'" <<<"$ABOUT" || { echo "Not Viola $VERSION"; exit 1; }
SIGNED=$("$TOOLS/apksigner" verify --print-certs "$DIR/$NAME" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)
[ -n "$SIGNED" ] || { echo "Not signed"; exit 1; }
[ "$CERT" = "$SIGNED" ] || { echo "Signed with another key: phones would refuse it"; exit 1; }
ssh viola "mkdir -p ~/$UI/downloads"
# Under another name first, so nobody loads half a file.
rsync -a "$DIR/$NAME" "viola:$UI/downloads/.$NAME.part"
ssh viola "mv ~/$UI/downloads/.$NAME.part ~/$UI/downloads/$NAME && chmod 644 ~/$UI/downloads/$NAME"
curl -fsS -o "$DIR/back.apk" "https://workspace.violakrd.com/downloads/$NAME"
cmp "$DIR/$NAME" "$DIR/back.apk"
echo "Ready: https://workspace.violakrd.com/downloads/$NAME ($(stat -c %s "$DIR/$NAME") bytes, key $SIGNED)"
