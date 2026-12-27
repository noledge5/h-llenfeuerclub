#!/bin/bash
# After an edit inside eulenbach/ (the frozen adventure): build and syntax-check it.
# The new app has no hook per edit: many sessions and agents work in parallel, they run `npm run check` themselves.
input=$(cat)
file=$(echo "$input" | jq -r '.tool_input.file_path // empty')
case "$file" in */eulenbach/src/*.js|*/eulenbach/src/*.html|*/eulenbach/src/*.css|*/eulenbach/build.py) ;; *) exit 0 ;; esac
cd "$CLAUDE_PROJECT_DIR/eulenbach" || exit 0
out=$(bash tests/check.sh 2>&1)
if [ $? -ne 0 ]; then
  echo "Check failed after editing $file:" >&2
  echo "$out" | head -30 >&2
  exit 2
fi
exit 0
