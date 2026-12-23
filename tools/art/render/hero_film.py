"""The home page's short film, site/media/hero.mp4 and hero-tall.mp4: the throw in pages/hero, start to end, about four seconds.
  python tools/art/render/hero_film.py [wide|tall] [--draft]     (needs bpy and ffmpeg; the frames are kept in /tmp, so it can go on after a stop)
The bishop lands, the picture rests, and the last half second fades back into the first frame, so it can loop."""
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
import kit, scenes
FPS, MOVING, REST, FADE = 24, 46, 48, 12
tall, draft = 'tall' in sys.argv, '--draft' in sys.argv; W, H = (720, 720) if tall else (1600, 900); d = f'/tmp/hero-{"tall" if tall else "wide"}{"-draft" if draft else ""}'; os.makedirs(d, exist_ok=True)
for i in range(0, MOVING, 6 if draft else 1):
    p = f'{d}/{i:03}.png'
    if os.path.exists(p): continue
    kit.reset(); (scenes.herotall if tall else scenes.hero)(i / FPS); k = .5 if draft else 1; kit.render(p + '.part.png', int(W * k), int(H * k), 16 if draft else 40, exposure=.3); os.replace(p + '.part.png', p)
if not draft:
    # the resting frames are the last one again; the loop's seam is a fade from the end back to the start
    out = os.path.join(ROOT, 'site', 'media', 'hero-tall.mp4' if tall else 'hero.mp4'); n = MOVING + REST; s = n / FPS
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(FPS), '-i', d + '/%03d.png', '-loop', '1', '-framerate', str(FPS), '-t', str(FADE / FPS), '-i', d + '/000.png', '-filter_complex',
        f'[0]tpad=stop_mode=clone:stop={REST},format=yuv420p[a];[1]format=yuv420p[b];[a][b]xfade=transition=fade:duration={FADE / FPS}:offset={s - FADE / FPS}', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out], check=True)
    print(out, os.path.getsize(out) // 1024, 'KB')
