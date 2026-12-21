"""Coins, XP, and the emotes, intros and boards that the Battle Pass and Shop already hand out."""
from kit import *

def coins():
    for x, y, n in ((-.62, .25, 5), (.62, .3, 3), (.05, -.55, 2)):
        for i in range(n): coin(x + random.uniform(-.04, .04), y + random.uniform(-.04, .04), i * .135, rz=random.uniform(-30, 30), r=.56, k='k')
    coin(.78, -.72, .55, rx=74, rz=18, r=.58)

ART = {
    'rewards/coins': ('coins', coins),
}
