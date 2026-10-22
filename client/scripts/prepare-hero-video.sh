#!/bin/sh
# Rebuild from Infinite Destinations' original 3oJXmlT9k44 video.
# Usage: FFMPEG=/path/to/ffmpeg sh scripts/prepare-hero-video.sh /path/to/original.mp4
set -eu
cd "$(dirname "$0")/.."
ffmpeg_bin=${FFMPEG:-ffmpeg}
source_video=${1:?Supply the original video path}

# Keep downtown footage; omit title cards, Beaver Stadium and sports-field shots.
# One-second dissolves join the excerpts. The last dissolve reaches source 0:12,
# matching the first frame so the native video loop also has a smooth transition.
"$ffmpeg_bin" -hide_banner -loglevel warning -y -i "$source_video" \
  -filter_complex "[0:v]fps=30,split=5[a][b][c][d][e];
    [a]trim=start=12:end=49,setpts=PTS-STARTPTS,fps=30[a1];
    [b]trim=start=91:end=131,setpts=PTS-STARTPTS,fps=30[b1];
    [c]trim=start=139:end=148,setpts=PTS-STARTPTS,fps=30[c1];
    [d]trim=start=156:end=162,setpts=PTS-STARTPTS,fps=30[d1];
    [e]trim=start=11:end=12,setpts=PTS-STARTPTS,fps=30[e1];
    [a1][b1]xfade=transition=fade:duration=1:offset=36,fps=30[ab];
    [ab][c1]xfade=transition=fade:duration=1:offset=75,fps=30[abc];
    [abc][d1]xfade=transition=fade:duration=1:offset=83,fps=30[abcd];
    [abcd][e1]xfade=transition=fade:duration=1:offset=88,format=yuv420p[out]" \
  -map '[out]' -an -c:v libx264 -preset fast -crf 24 \
  -movflags +faststart public/hero-state-college.mp4

"$ffmpeg_bin" -hide_banner -loglevel warning -y -i public/hero-state-college.mp4 \
  -frames:v 1 -update 1 -q:v 2 public/hero-poster.jpg
