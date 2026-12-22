#!/bin/sh
# A contact sheet of frames: tools/deep/sheet.sh out.jpg <columns> <cell height> a.jpg b.jpg ...
o=$1; c=$2; h=$3; shift 3
magick montage "$@" -resize x$h -tile ${c}x -geometry +4+4 "$o"
