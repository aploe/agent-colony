#!/bin/sh
# Run the test suite before a commit. Takes the node version of .nvmrc first
# (the node on the PATH can be older than the suite needs; git GUIs and
# editors often have none), then whatever node the PATH has. Prints the
# runner's output only when a test fails. The tests read the working tree,
# not the index: a partial commit is checked together with what is unstaged.
root=$(git rev-parse --show-toplevel) || exit 2
want=$(tr -d ' \n' < "$root/.nvmrc" 2>/dev/null)
node="$HOME/.nvm/versions/node/$want/bin/node"
if [ -z "$want" ] || [ ! -x "$node" ]; then
  node=$(command -v node 2>/dev/null)
fi
if [ -z "$node" ]; then
  echo "tests: node not found, blocking. Install node or put it on the PATH." >&2
  exit 2
fi
cd "$root" || exit 2
if ! out=$("$node" --test tests/*.test.mjs 2>&1); then
  echo "$out" | grep -A 20 "^not ok" >&2
  echo "tests: failing with $("$node" --version), commit blocked. Fix the test or the code." >&2
  exit 1
fi
