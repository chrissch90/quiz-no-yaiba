"""Quiz no Yaiba – Originalmusik Version 3 (eigene Melodien, Klangwelt japanischer Anime-Soundtracks).
Hauptmenü „Hauch der Glyzinien“: Streicher, wortloser Chor, Shakuhachi, Koto, Taiko-Wirbel.
Kampf „Klinge im Mondlicht“: Streicher-Ostinato, Taiko, Shamisen-Akzente, tiefer Chor – dezent abgemischt.
Deterministisch, nahtlos wiederholbar."""
import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
import subprocess, tempfile, sys

SR = 44100
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / 'www/assets/audio'
OUT.mkdir(parents=True, exist_ok=True)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, fs=SR, output='sos'), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, btype='high', fs=SR, output='sos'), x)
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], btype='band', fs=SR, output='sos'), x)
def env_ar(n, a, r, total=None):
    t = np.arange(n) / SR; d = n / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.minimum(1, np.maximum(0, (d - t) / max(r, 1e-4)))

class Track:
    def __init__(self, seconds, seed):
        self.n = int(round(seconds * SR)); self.buf = np.zeros((self.n, 2)); self.rng = np.random.default_rng(seed)
    def add(self, s, t, vol=1.0, pan=0.0):
        idx = (np.arange(len(s)) + int(round(t * SR))) % self.n
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        np.add.at(self.buf[:, 0], idx, s * vol * l); np.add.at(self.buf[:, 1], idx, s * vol * r)

def ks(rng, m, dur, bright, decay, attack_noise=0.0):
    f = hz(m); N = max(2, int(round(SR / f))); n = int(dur * SR)
    exc = np.zeros(n); b = lp(rng.uniform(-1, 1, N), bright); exc[:N] = b - b.mean()
    a = np.zeros(N + 2); a[0] = 1; a[N] = -decay * .5; a[N + 1] = -decay * .5
    y = signal.lfilter([1.0], a, exc)
    if attack_noise: y[:int(.02 * SR)] += hp(rng.normal(0, 1, int(.02 * SR)), 2500) * np.exp(-np.arange(int(.02 * SR)) / SR * 220) * attack_noise
    y *= env_ar(n, .001, .2)
    return y / (np.max(np.abs(y)) + 1e-9)

def koto(rng, m, dur=2.4): return ks(rng, m, dur, 2800, .996)
def shamisen(rng, m, dur=0.9):
    """Shamisen: hell, mit Plektrum-Anschlag und leichtem Schnarren (Sawari)."""
    y = ks(rng, m, dur, 7000, .990, attack_noise=.6)
    t = np.arange(len(y)) / SR
    buzz = np.tanh(y * 3) * .35 * np.exp(-t * 6)
    return lp(y + buzz, 5200)

def strings(rng, notes, dur, cutoff=1800, attack=1.2, release=1.5, vib=True):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for m in notes:
        for k in range(4):
            det = rng.uniform(-.09, .09); ph = rng.uniform(0, 1)
            v = 1 + (.004 * np.sin(2 * np.pi * (5.2 + k * .3) * t + k) if vib else 0)
            x += signal.sawtooth(2 * np.pi * np.cumsum(hz(m + det) * v) / SR + ph * 6.28) * .25
    x = lp(x, cutoff, 2); x = lp(x, cutoff * 1.6, 2)
    return x * env_ar(n, attack, release) / len(notes)

def spiccato(rng, m, dur=.16, cutoff=1400):
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k in range(3):
        x += signal.sawtooth(2 * np.pi * hz(m + rng.uniform(-.08, .08)) * t + rng.uniform(0, 6.28))
    x = lp(x, cutoff, 2) / 3
    return x * np.minimum(1, t / .006) * np.exp(-t * 16)

VOWELS = {'a': [(800, 1.0, 80), (1150, .5, 90), (2900, .12, 120)], 'o': [(450, 1.0, 70), (800, .45, 80), (2830, .08, 100)]}
def choir(rng, notes, dur, vowel='a', attack=1.8, release=2.0, voices=4):
    """Wortloser Chor durch Formantfilter auf vibrierende Sägezahn-Stimmen."""
    n = int(dur * SR); t = np.arange(n) / SR; src = np.zeros(n)
    for m in notes:
        for k in range(voices):
            vib = 1 + .006 * np.sin(2 * np.pi * rng.uniform(4.6, 5.6) * t + rng.uniform(0, 6)) + rng.uniform(-.004, .004)
            src += signal.sawtooth(2 * np.pi * np.cumsum(hz(m) * vib) / SR + rng.uniform(0, 6.28))
    out = np.zeros(n)
    for f, g, bw in VOWELS[vowel]:
        out += bp(src, f - bw, f + bw) * g
    out += lp(src, 400) * .15
    out += bp(rng.normal(0, 1, n), 2000, 5000) * .01 * len(notes)           # Atem
    return out * env_ar(n, attack, release) / (len(notes) * voices)

def shakuhachi(rng, m, dur, bend=-.5, vib_delay=.4, accent=False):
    n = int(dur * SR); t = np.arange(n) / SR
    vib = .007 * np.sin(2 * np.pi * 5.3 * t) * np.clip((t - vib_delay) / .5, 0, 1)
    semis = bend * np.exp(-t * 7)
    f = hz(m) * 2 ** (semis / 12) * (1 + vib)
    ph = 2 * np.pi * np.cumsum(f) / SR
    breath = bp(rng.normal(0, 1, n), hz(m) * .9, min(hz(m) * 4, 9000)) * (.22 + (.5 * np.exp(-t * 14) if accent else 0))
    tone = np.sin(ph) + .25 * np.sin(2 * ph + .3) + .07 * np.sin(3 * ph)
    e = np.minimum(1, t / .09) * np.minimum(1, np.maximum(0, (dur - t) / .3)) * (1 + .15 * np.sin(2 * np.pi * t / max(dur, .5)))
    return lp((tone + breath) * e, 4200)

def taiko(rng, dur=1.4, pitch=55, hard=False):
    n = int(dur * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * (pitch * t + 34 * (1 - np.exp(-15 * t)) / 15)
    body = np.sin(ph) * np.exp(-t * 4.8) + .3 * np.sin(ph * 1.58) * np.exp(-t * 8)
    skin = lp(rng.normal(0, 1, n), 900 if hard else 600) * np.exp(-t * 35) * (.5 if hard else .3)
    return lp((body + skin) * np.minimum(1, t / .002), 1500)

def taiko_roll(rng, dur):
    n = int(dur * SR); x = np.zeros(n); t = 0.0
    while t < dur:
        hit = taiko(rng, .5, 70); s = int(t * SR); e = min(n, s + len(hit))
        x[s:e] += hit[:e - s] * (.25 + .75 * (t / dur) ** 2)
        t += .085 * rng.uniform(.9, 1.1)
    return x

def ka(rng):
    n = int(.08 * SR); t = np.arange(n) / SR
    return bp(rng.normal(0, 1, n), 900, 2400) * np.exp(-t * 70) + np.sin(2 * np.pi * 700 * t) * np.exp(-t * 60) * .4

def boom(dur=2.5):
    t = np.arange(int(dur * SR)) / SR
    return np.sin(2 * np.pi * (38 * t + 20 * (1 - np.exp(-6 * t)) / 6)) * np.exp(-t * 1.6) * np.minimum(1, t / .01)

def bell(m, dur=4.5):
    t = np.arange(int(dur * SR)) / SR; w = 2 * np.pi * hz(m) * t
    return (np.sin(w) * np.exp(-t * 1.1) + .3 * np.sin(w * 2.76) * np.exp(-t * 2) + .12 * np.sin(w * 5.4) * np.exp(-t * 3.2)) * np.minimum(1, t / .004)

def reverb(buf, seconds, mix, seed=5):
    rng = np.random.default_rng(seed); n = int(seconds * SR); t = np.arange(n) / SR; out = np.zeros_like(buf)
    for ch in range(2):
        ir = rng.normal(0, 1, n) * np.exp(-t * 6.9 / seconds); ir = lp(ir, 6000)
        ir[:int(.018 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        wet = signal.fftconvolve(buf[:, ch], ir); w = wet[:len(buf)].copy(); tail = wet[len(buf):]
        w[:len(tail)] += tail[:len(w)]; out[:, ch] = w
    return buf * (1 - mix) + out * mix * 1.5

def finish(tr, name, peak, rev, mix, lowpass=None):
    x = reverb(tr.buf, rev, mix); x = hp(x, 32)
    if lowpass: x = np.stack([lp(x[:, c], lowpass, 4) for c in range(2)], 1)
    # sanfte Bus-Kompression für einen runden, gleichmäßigen Klang
    x = np.tanh(x / (np.max(np.abs(x)) + 1e-9) * 1.3) / np.tanh(1.3)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    wav = Path(tempfile.gettempdir()) / f'qny-{name}.wav'
    wavfile.write(wav, SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav), '-codec:a', 'libmp3lame', '-b:a', '160k', str(OUT / f'{name}.mp3')], check=True)
    wav.unlink(missing_ok=True); print(f'{name}: {len(x) / SR:.1f} s')

# ---------- Hauptmenü „Hauch der Glyzinien“ – 68 BPM, d-Moll ----------
def compose_dojo():
    bpm = 68; beat = 60 / bpm; bar = 4 * beat; bars = 16
    tr = Track(bars * bar, 2024); rng = tr.rng
    prog = [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61],
            [50, 57, 62, 65], [43, 50, 58, 62], [46, 53, 58, 65], [45, 49, 52, 57]]
    for i, ch in enumerate(prog):
        t0 = i * 2 * bar
        tr.add(strings(rng, [ch[0] - 12, ch[0]], 2 * bar + 1.5, 700, 1.5, 1.8), t0 - .4, .30, -.1)     # Celli/Bässe
        tr.add(strings(rng, ch[1:], 2 * bar + 1.5, 1900, 1.8, 1.8), t0 - .4, .22, .15)                  # Violinen
        if i >= 4: tr.add(choir(rng, [c + 12 for c in ch[1:3]], 2 * bar + 1.8, 'a'), t0 - .5, .55 if i >= 6 else .35, 0)
        pat = [(0, 1), (.5, 2), (1, 3), (2, 2), (2.5, 3), (3, 1), (4, 2), (4.5, 3), (5, 1), (6, 3), (6.5, 2), (7, 1)]
        for k, (b, n) in enumerate(pat):
            if rng.random() < .12: continue
            tr.add(koto(rng, ch[n] + 12), t0 + b * beat + rng.normal(0, .01), .12 * rng.uniform(.7, 1), -.4 if k % 2 else .35)
    # eigene Shakuhachi-Melodie (d-Moll-Pentatonik mit Vorschlägen)
    mel = [  # (Takt, Schlag, Note, Dauer in Schlägen, Akzent)
        (2, 0, 69, 1.5, True), (2, 1.5, 72, .5, False), (2, 2, 74, 2, False), (3, 0, 77, 1, True), (3, 1, 76, 1, False), (3, 2, 74, 2, False),
        (4, 0, 72, 1.5, False), (4, 1.5, 69, .5, False), (4, 2, 67, 1, False), (4, 3, 69, 1, False), (5, 0, 74, 3.5, True),
        (6, 0, 77, 1, True), (6, 1, 79, 1, False), (6, 2, 81, 2, False), (7, 0, 79, 1, False), (7, 1, 77, 1, False), (7, 2, 76, 2, False),
        (10, 0, 81, 2, True), (10, 2, 79, 1, False), (10, 3, 77, 1, False), (11, 0, 76, 2, False), (11, 2, 74, 2, False),
        (12, 0, 77, 1.5, True), (12, 1.5, 76, .5, False), (12, 2, 74, 1, False), (12, 3, 72, 1, False), (13, 0, 74, 3.5, False),
        (14, 0, 69, 1, True), (14, 1, 72, 1, False), (14, 2, 74, 1, False), (14, 3, 76, 1, False), (15, 0, 74, 4, False)]
    for b, s, m, d, acc in mel:
        tr.add(shakuhachi(rng, m, d * beat + .35, bend=-.6 if acc else -.25, accent=acc), b * bar + s * beat, .16, .05)
    tr.add(taiko_roll(rng, 2 * beat), 8 * bar - 2 * beat, .10, -.05)
    for b in (8, 0): tr.add(taiko(rng, 2.2, 48, True), b * bar, .30, 0); tr.add(boom(), b * bar, .18, 0)
    for b in range(4, bars, 4): tr.add(taiko(rng, 1.8, 50), b * bar, .14, 0)
    tr.add(bell(86), 0, .06, .45); tr.add(bell(81), 8 * bar + beat, .05, -.4)
    finish(tr, 'dojo', .44, 3.8, .36)

# ---------- Kampf „Klinge im Mondlicht“ – 104 BPM, dezent ----------
def compose_battle():
    bpm = 104; beat = 60 / bpm; bar = 4 * beat; bars = 24
    tr = Track(bars * bar, 3141); rng = tr.rng
    prog = [[38, 50, 57], [34, 46, 53], [36, 48, 55], [33, 45, 52]]
    for i in range(bars):
        ch = prog[(i // 2) % 4]; t0 = i * bar
        # Streicher-Ostinato in Sechzehnteln (tief, gedämpft)
        figure = [0, 1, 0, 2, 0, 1, 2, 1] * 2
        for k, n in enumerate(figure):
            acc = 1.0 if k % 4 == 0 else .6
            tr.add(spiccato(rng, ch[n] + 12, .14, 1600), t0 + k * beat / 4, .10 * acc, -.25 if k % 2 else .25)
        if i % 2 == 0:
            tr.add(strings(rng, [ch[0], ch[0] + 12], 2 * bar + .8, 500, .6, 1.0, vib=False), t0, .22, 0)
        # Taiko-Muster (don – don-don – ka)
        for b, v, p in [(0, .34, 52), (1.5, .16, 60), (2, .26, 55), (2.75, .12, 62)]:
            tr.add(taiko(rng, 1.0, p, b == 0), t0 + b * beat, v, -.05)
        tr.add(ka(rng), t0 + 3 * beat, .05, .4)
        # Shamisen-Akzent jeden zweiten Takt (kurze eigene Figur)
        if i % 2 == 1:
            for b, m in [(3, ch[1] + 12), (3.5, ch[2] + 12), (3.75, ch[1] + 17)]:
                tr.add(shamisen(rng, m, .6), t0 + b * beat, .09, .3)
        # tiefer Chor alle 4 Takte
        if i % 4 == 0:
            tr.add(choir(rng, [ch[1], ch[2]], 4 * bar, 'o', 1.6, 1.6, 3), t0, .45, 0)
            tr.add(boom(2.0), t0, .14, 0)
        if i % 8 == 7: tr.add(taiko_roll(rng, beat * 2), t0 + 2 * beat, .10, 0)
    finish(tr, 'battle', .5, 2.0, .2, lowpass=2400)

if __name__ == '__main__':
    compose_dojo(); compose_battle()
