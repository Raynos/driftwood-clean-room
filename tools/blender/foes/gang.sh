#!/bin/bash
# gang.sh <creature> <outdir>: turnaround and every clip of one creature, no browser (look.py, then strips.py)
cd "$(dirname "$0")" && python3 look.py "$1" "$2/$1-look.jpg" --paint | tail -1 && python3 look.py "$1" "$2/$1-look-phone.jpg" --paint --phone | tail -1 && python3 strips.py "$1" "$2" --px 190
