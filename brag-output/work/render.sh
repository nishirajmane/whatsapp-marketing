# render.sh <fmt> <out.mp4> : frames → h264 + loudness-normalised soundtrack
set -e
fmt=$1; out=$2
rm -rf frames-$fmt && node capture.mjs $fmt frames frames-$fmt 30
ffmpeg -y -loglevel error -framerate 30 -i frames-$fmt/f%05d.jpg -i music.wav \
  -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -movflags +faststart \
  -af "loudnorm=I=-16:TP=-4:LRA=11" -ar 48000 -c:a aac -b:a 192k -shortest $out
echo done $out
