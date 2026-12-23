# every picture Blender makes for the scene, full size, into $HC_WORK/out (about forty minutes on 4 processors)
# Each shot is two layers since Dec 23: <shot>_grass (the hill, with the two of them unseen but still pressing the grass and casting shadows)
# and <shot> (only the two of them; grass in front of them cuts them). The film moves the grass in the wind and lays them over it.
# Small pictures of faces that change (mouths, blinks, his head turning) are cut from the people layer. POSE: gj/hj mouths, gl/hl eyelids, gy/hy turns.
HERE="$(cd "$(dirname "$0")" && pwd)"; cd "${HC_WORK:-.}"; mkdir -p out
B=couple.blend
r(){ [ -f out/$1.png ] && return; LAYER="$5" POSE="${3:-{\}}" CROP="$4" python3 "$HERE/scene.py" $B $2 out/$1.png .8 ${SPP:-64} > out/$1.log 2>&1; echo "$1 $(date +%T)"; }
for s in side wide behind pano; do r ${s}_grass $s '{}' '' grass; r $s $s '{}' '' people; done
G="[0.34,0.58,0.20,0.58]"; W="[0.39,0.68,0.08,0.48]"
r side_g1 side '{"gj":3}' $G people; r side_g2 side '{"gj":5.5}' $G people; r side_h1 side '{"hj":3}' $W people; r side_h2 side '{"hj":5.5}' $W people
r side_gb side '{"gl":1}' $G people; r side_hb side '{"hl":1}' $W people
# later that evening
B=couple2.blend
H='"hy":-26'; G="[0.38,0.645,0.0,0.34]"; W="[0.61,0.82,0.05,0.34]"
r near_grass near "{$H}" '' grass; r near near "{$H}" '' people
r near_g1 near "{$H,\"gj\":3}" $G people; r near_g2 near "{$H,\"gj\":5.5}" $G people; r near_h1 near "{$H,\"hj\":3}" $W people; r near_h2 near "{$H,\"hj\":5.5}" $W people
for k in 2 5 10 15 19 22 24; do r near_t$k near "{$H,\"gy\":$k}" $G people; done
r near_tg1 near "{$H,\"gy\":24,\"gj\":3}" $G people; r near_tg2 near "{$H,\"gy\":24,\"gj\":5.5}" $G people
r near_gb near "{$H,\"gl\":1}" $G people; r near_hb near "{$H,\"hl\":1}" $W people
