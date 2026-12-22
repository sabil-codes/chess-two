# every picture Blender makes for the scene, full size, into $HC_WORK/out (about a quarter of an hour on 4 processors)
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "${HC_WORK:-.}"; mkdir -p out
r(){ [ -f out/$1.png ] && return; POSE="${3:-{\}}" CROP="$4" python3 "$HERE/scene.py" couple.blend $2 out/$1.png .8 ${SPP:-60} > out/$1.log 2>&1; echo "$1 $(date +%T)"; }
r wide wide; r behind behind; r pano pano; r side side
G="[0.34,0.58,0.20,0.58]"; W="[0.39,0.68,0.08,0.48]"
r side_g1 side '{"gj":3}' $G; r side_g2 side '{"gj":5.5}' $G; r side_h1 side '{"hj":3}' $W; r side_h2 side '{"hj":5.5}' $W
# later that evening
r(){ [ -f out/$1.png ] && return; POSE="${3:-{\}}" CROP="$4" python3 "$HERE/scene.py" couple2.blend $2 out/$1.png .8 ${SPP:-60} > out/$1.log 2>&1; echo "$1 $(date +%T)"; }
H='"hy":-26'; G="[0.38,0.645,0.0,0.34]"; W="[0.61,0.82,0.05,0.34]"
r near near "{$H}"
r near_g1 near "{$H,\"gj\":3}" $G; r near_g2 near "{$H,\"gj\":5.5}" $G; r near_h1 near "{$H,\"hj\":3}" $W; r near_h2 near "{$H,\"hj\":5.5}" $W
for k in 2 5 10 15 19 22 24; do r near_t$k near "{$H,\"gy\":$k}" $G; done
r near_tg1 near "{$H,\"gy\":24,\"gj\":3}" $G; r near_tg2 near "{$H,\"gy\":24,\"gj\":5.5}" $G
