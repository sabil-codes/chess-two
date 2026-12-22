# every picture Blender makes for the scene, full size, into $HC_WORK/out (about 40 minutes on 4 processors)
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "${HC_WORK:-.}"; mkdir -p out
r(){ [ -f out/$1.png ] && return; POSE="${3:-{\}}" CROP="$4" python3 "$HERE/scene.py" couple.blend $2 out/$1.png 1 ${SPP:-72} > out/$1.log 2>&1; echo "$1 $(date +%T)" >> out/done.txt; }
H='"hy":-42'
r wide wide; r side side; r heads heads "{$H}"; r behind behind; r over over
G="[0.34,0.58,0.20,0.58]"; W="[0.39,0.68,0.08,0.48]"
r side_g1 side '{"gj":3}' $G; r side_g2 side '{"gj":5.5}' $G; r side_h1 side '{"hj":3}' $W; r side_h2 side '{"hj":5.5}' $W
G="[0.10,0.37,0.35,0.78]"; W="[0.60,0.90,0.18,0.60]"
r heads_g1 heads "{$H,\"gj\":3}" $G; r heads_g2 heads "{$H,\"gj\":5.5}" $G; r heads_h1 heads "{$H,\"hj\":3}" $W; r heads_h2 heads "{$H,\"hj\":5.5}" $W
for k in 3 8 15 22 29 34 37; do r heads_t$k heads "{$H,\"gy\":$k}" $G; done
r heads_tg1 heads "{$H,\"gy\":37,\"gj\":3}" $G; r heads_tg2 heads "{$H,\"gy\":37,\"gj\":5.5}" $G
