#!/usr/bin/env bash
# The snag audit: the game's own hero walks every fair leg of the islands and the Dry Deep floor with
# the stick held and never a jump (tools/bots/snagwalk.ts), and lists every spot it sticks.
# The ceilings live in tests/snags.test.ts; the record in docs/look/snags.md.
set -euo pipefail
cd "$(dirname "$0")/../.."
SNAGS=1 npx vitest run tests/snags.test.ts --silent=false 2>&1 | grep -E 'SNAG\||✓|×|Tests' | sed 's/^SNAG| //'
