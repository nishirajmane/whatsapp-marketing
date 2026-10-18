# sheet.sh <fmt> <cols> <out> : tile all stills of a format in time order
fmt=$1; cols=$2; out=$3
(cd stills && ls $fmt-*.png | sort -t- -k2 -g) | sed "s/^/file '/; s/$/'/" > stills/list-$fmt.txt
n=$(wc -l < stills/list-$fmt.txt); rows=$(( (n + cols - 1) / cols ))
if [ $fmt = landscape ]; then w=640; else w=360; fi
ffmpeg -y -loglevel error -f concat -safe 0 -i stills/list-$fmt.txt -vf "scale=$w:-1,tile=${cols}x${rows}:padding=6:color=white" -frames:v 1 $out
