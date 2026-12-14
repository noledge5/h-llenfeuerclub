#!/usr/bin/env bash
# Builds the Atlas VTT version of the adventure into atlas/:
#   Die Laterne von Eulenbach v1.atlas-collection.zip  (scenes, maps, tokens, statblocks, encounters, notes)
#   Eulenbach Klang.zip                                (music and sounds for Atlas' sound library)
# Steps: build the DM helper, take its content out (extract.cjs, Playwright), then let Atlas' own code
# write and re-import the bundle (eulenbach.atlas.test.ts, run inside a clone of Atlas VTT).
# Needs a clone of https://github.com/atlas-vtt/atlas-vtt with node modules (ATLAS_DIR, default ../atlas-vtt):
#   git clone --depth 1 https://github.com/atlas-vtt/atlas-vtt ../atlas-vtt
#   (cd ../atlas-vtt && npm install --ignore-scripts)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
ATLAS_DIR=${ATLAS_DIR:-$ROOT/../atlas-vtt}
[ -d "$ATLAS_DIR/node_modules" ] || { echo "Atlas VTT not found in $ATLAS_DIR (set ATLAS_DIR)" >&2; exit 1; }

python3 "$ROOT/build.py"
node "$ROOT/atlas/tools/extract.cjs"
mkdir -p "$ATLAS_DIR/tests/eulenbach"
cp "$ROOT/atlas/tools/eulenbach.atlas.test.ts" "$ATLAS_DIR/tests/eulenbach/"
(cd "$ATLAS_DIR" && EULENBACH_ROOT="$ROOT" npx vitest run --project unit tests/eulenbach/eulenbach.atlas.test.ts)
python3 "$ROOT/atlas/tools/pack_sound.py"
