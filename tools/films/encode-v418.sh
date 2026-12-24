#!/bin/sh
# tools/films/encode-v418.sh MASTERS: makes the v4.18 films' videos from their finished masters (Duet B's project folder,
# chess-two-duet-b: crosswalk-film, concept-films and father-son-film/page). Each film gets a big-screen cut (1920 by 1080) and a phone
# cut (1280 by 720), both 60 pictures a second, with a picture to start from every second, then site/films/films-video.json lists them
# (test/films-v418.test.js checks it). SKIP=1 keeps files that are already there. Needs ffmpeg and ffprobe.
set -e
S=${1:?give the folder with the masters}; O=$(cd "$(dirname "$0")/../../site/films" && pwd)
enc(){ # in out w h crf maxrate(kbit)
  [ "${SKIP:-0}" = 1 ] && [ -s "$2" ] && return 0
  ffmpeg -v error -y -i "$1" -vf "scale=$3:$4:flags=lanczos,fps=60" -c:v libx264 -preset medium -crf $5 -maxrate ${6}k -bufsize $(( $6 * 2 ))k \
    -profile:v high -pix_fmt yuv420p -g 60 -keyint_min 60 -sc_threshold 0 -c:a aac -b:a 128k -ac 2 -movflags +faststart "$2.part.mp4"
  mv "$2.part.mp4" "$2"; echo "$2 $(( $(wc -c < "$2") / 1000000 )) MB"
}
for pair in "crosswalk-film/crosswalk-film.mp4 crosswalk" "concept-films/tower/tower.mp4 going-up" "concept-films/rain/rain.mp4 opposite-colors" \
            "concept-films/disco/disco.mp4 floor-rules" "concept-films/metro/metro.mp4 end-of-the-line" "concept-films/rink/rink.mp4 sliders"; do
  set -- $pair; mkdir -p "$O/$2"; enc "$S/$1" "$O/$2/film-wide.mp4" 1920 1080 23 5000; enc "$S/$1" "$O/$2/film-small.mp4" 1280 720 25 2000
done
# Why We Play is five minutes of watercolor: lower ceilings keep its longest part under GitHub's 100 MB and the phone cut near 60 MB in all
mkdir -p "$O/why-we-play"
for i in 1 2 3 4; do enc "$S/father-son-film/page/part$i.mp4" "$O/why-we-play/part$i-wide.mp4" 1920 1080 23 3500 & enc "$S/father-son-film/page/part$i.mp4" "$O/why-we-play/part$i-small.mp4" 1280 720 25 1450; wait; done
node -e '
const fs = require("fs"), path = require("path"), cp = require("child_process"), O = process.argv[1], files = {};
for (const d of fs.readdirSync(O)) { const dir = path.join(O, d); if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir).filter(f => /-(wide|small)\.mp4$/.test(f)).sort()) { const p = path.join(dir, f);
    const j = JSON.parse(cp.execFileSync("ffprobe", ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,r_frame_rate:format=duration", "-of", "json", p]));
    const s = j.streams[0], [a, b] = s.r_frame_rate.split("/");
    files["films/" + d + "/" + f] = { w: s.width, h: s.height, fps: Math.round(a / b), seconds: +(+j.format.duration).toFixed(3), bytes: fs.statSync(p).size }; } }
fs.writeFileSync(path.join(O, "films-video.json"), JSON.stringify({ made: "tools/films/encode-v418.sh", files }, null, 1) + "\n");
' "$O"
echo ALLDONE
