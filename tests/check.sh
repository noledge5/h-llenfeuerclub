#!/bin/bash
# Types and unit tests of the new app.
#   bash tests/check.sh            everything
#   bash tests/check.sh <modul>    only errors and tests of src/modules/<modul> (for parallel work)
cd "$(dirname "$0")/.." || exit 1
mod="$1"
if [ -n "$mod" ]; then
  out=$(npx tsc --noEmit --pretty false 2>&1 | grep -E "^src/(modules/$mod|core|ui)/" )
  [ -n "$out" ] && { echo "$out"; fail=1; }
  if find "src/modules/$mod" -name '*.test.ts*' 2>/dev/null | grep -q .; then npx vitest run "src/modules/$mod" --reporter=dot 2>&1 | tail -40; [ "${PIPESTATUS[0]}" -ne 0 ] && fail=1; fi
  [ -n "$fail" ] && exit 1; echo "ok: $mod"; exit 0
fi
npx tsc --noEmit --pretty false || exit 1
npx vitest run --reporter=dot --passWithNoTests 2>&1 | tail -60; exit "${PIPESTATUS[0]}"
