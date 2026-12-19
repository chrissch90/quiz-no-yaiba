"""Quiz no Yaiba – Originalmusik Version 2.
Hauptmenü „Mondnacht“: ruhig, Koto-Zupfklänge, weicher Klangteppich, Bambusflöte, Glocken.
Kampf „Stiller Kampf“: dezentes Taiko-Pochen und tiefe Koto-Figuren, oben frei für Soundeffekte.
Deterministisch (fester Zufallswert), nahtlos wiederholbar."""
import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
import subprocess, tempfile, sys

SR = 44100
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / 'www/assets/audio'
OUT.mkdir(parents=True, exist_ok=True)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, btype='high', fs=SR, output='sos'), x)
def bp(x, lo, hi): return signal.sosfilt(signal.butter(2, [lo, hi], btype='band', fs=SR, output='sos'), x)

class Track:
    def __init__(self, seconds, seed):
        self.n = int(round(seconds * SR)); self.buf = np.zeros((self.n, 2)); self.rng = np.random.default_rng(seed)
    def add(self, s, t, vol=1.0, pan=0.0):
        idx = (np.arange(len(s)) + int(round(t * SR))) % self.n      # wrap → nahtlose Schleife
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        np.add.at(self.buf[:, 0], idx, s * vol * l); np.add.at(self.buf[:, 1], idx, s * vol * r)

def koto(rng, m, dur=2.2, bright=3200, decay=0.996):
    """Karplus-Strong-Zupfsaite, klingt wie Koto/Shamisen."""
    f = hz(m); N = max(2, int(round(SR / f))); n = int(dur * SR)
    exc = np.zeros(n); burst = lp(rng.uniform(-1, 1, N), bright); exc[:N] = burst - burst.mean()
    a = np.zeros(N + 2); a[0] = 1; a[N] = -decay * 0.5; a[N + 1] = -decay * 0.5
    y = signal.lfilter([1.0], a, exc)
    t = np.arange(n) / SR
    y *= np.minimum(1, (dur - t) / 0.25)                                 # sanftes Ausklingen
    return y / (np.max(np.abs(y)) + 1e-9)

def pad(rng, notes, dur, cutoff=900, attack=1.6, release=2.0):
    t = np.arange(int(dur * SR)) / SR; x = np.zeros_like(t)
    for m in notes:
        for det in (-0.06, 0.0, 0.07):
            ph = rng.uniform(0, 1)
            x += signal.sawtooth(2 * np.pi * hz(m + det) * t + ph * 6.28) * 0.33
    x = lp(x, cutoff, 2)
    env = np.minimum(1, t / attack) * np.minimum(1, np.maximum(0, (dur - t) / release))
    return x * env / (len(notes) * 1.0)

def flute(rng, m, dur, bend=True):
    t = np.arange(int(dur * SR)) / SR
    vib = 0.006 * np.sin(2 * np.pi * 5.0 * t) * np.minimum(1, np.maximum(0, (t - 0.35) / 0.4))
    start = -0.35 if bend else 0.0                                       # Shakuhachi-Anschleifen
    semis = start * np.exp(-t * 9)
    f = hz(m) * 2 ** (semis / 12) * (1 + vib)
    ph = 2 * np.pi * np.cumsum(f) / SR
    breath = bp(rng.normal(0, 1, len(t)), hz(m) * 0.8, hz(m) * 3.2) * 0.12
    tone = np.sin(ph) + 0.18 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph) + breath
    env = np.minimum(1, t / 0.12) * np.minimum(1, np.maximum(0, (dur - t) / 0.35))
    return lp(tone * env, 3500)

def bell(m, dur=4.0):
    t = np.arange(int(dur * SR)) / SR; w = 2 * np.pi * hz(m) * t
    x = (np.sin(w) * np.exp(-t * 1.2) + 0.35 * np.sin(w * 2.76) * np.exp(-t * 2.2)
         + 0.18 * np.sin(w * 5.4) * np.exp(-t * 3.5) + 0.08 * np.sin(w * 8.9) * np.exp(-t * 5))
    return x * np.minimum(1, t / 0.004)

def taiko(rng, dur=1.2, pitch=58):
    t = np.arange(int(dur * SR)) / SR
    ph = 2 * np.pi * (pitch * t + 30 * (1 - np.exp(-14 * t)) / 14)
    body = np.sin(ph) * np.exp(-t * 5.5) + 0.25 * np.sin(ph * 1.6) * np.exp(-t * 9)
    skin = lp(rng.normal(0, 1, len(t)), 700) * np.exp(-t * 40) * 0.35
    return lp((body + skin) * np.minimum(1, t / 0.003), 1200)

def wood(rng, dur=0.18, f=320):
    t = np.arange(int(dur * SR)) / SR
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 38) + 0.3 * np.sin(2 * np.pi * f * 2.3 * t) * np.exp(-t * 55)
    return lp(x, 1400)

def drone(m, dur):
    t = np.arange(int(dur * SR)) / SR
    x = np.sin(2 * np.pi * hz(m) * t) + 0.3 * np.sin(2 * np.pi * hz(m + 12) * t + 0.4)
    return x * (0.85 + 0.15 * np.sin(2 * np.pi * t / 8))

def reverb(buf, seconds=3.2, mix=0.32, seed=5):
    """Faltungshall mit künstlicher Raumantwort; Hallfahne wird an den Anfang gelegt (nahtlos)."""
    rng = np.random.default_rng(seed); n = int(seconds * SR); t = np.arange(n) / SR
    out = np.zeros_like(buf)
    for ch in range(2):
        ir = rng.normal(0, 1, n) * np.exp(-t * 6.9 / seconds)
        ir = lp(ir, 5200); ir[:int(0.012 * SR)] = 0; ir /= np.sqrt(np.sum(ir ** 2))
        wet = signal.fftconvolve(buf[:, ch], ir)
        w = wet[:len(buf)].copy(); tail = wet[len(buf):]; w[:len(tail)] += tail
        out[:, ch] = w
    return buf * (1 - mix) + out * mix * 1.4

def finish(tr, name, peak, lowpass=None):
    x = reverb(tr.buf, 3.4 if name == 'dojo' else 2.2, 0.34 if name == 'dojo' else 0.22)
    x = hp(x, 35)
    if lowpass: x = np.stack([lp(x[:, c], lowpass, 4) for c in range(2)], 1)
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    wav = Path(tempfile.gettempdir()) / f'qny-{name}.wav'
    wavfile.write(wav, SR, (x * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(wav),
                    '-codec:a', 'libmp3lame', '-b:a', '128k', str(OUT / f'{name}.mp3')], check=True)
    wav.unlink(missing_ok=True)
    print(f'{name}: {len(x) / SR:.1f} s → {OUT / (name + ".mp3")}')

# ---------- Hauptmenü „Mondnacht“, 72 BPM, D-Moll / Pentatonik ----------
def compose_dojo():
    bpm = 72; beat = 60 / bpm; bar = 4 * beat; bars = 16
    tr = Track(bars * bar, 7041); rng = tr.rng
    chords = [[50, 57, 62, 65], [46, 53, 62, 65], [48, 55, 60, 64], [45, 52, 60, 64],
              [50, 57, 62, 65], [43, 50, 58, 62], [46, 53, 58, 65], [45, 52, 57, 61]]
    scale = [62, 64, 65, 69, 70, 72, 74, 76, 77, 81]                      # D-Hirajoshi-artig
    for i, ch in enumerate(chords):
        t0 = i * 2 * bar
        tr.add(pad(rng, ch, 2 * bar + 1.6), t0 - 0.6, 0.20, 0.0)
        tr.add(drone(ch[0] - 12, 2 * bar), t0, 0.035, 0.0)
        # Koto: ruhige Arpeggien, menschliches Timing
        pat = [(0, 0), (1, 1), (1.5, 2), (2.5, 3), (3, 2), (4, 0), (5, 1), (6, 3), (6.5, 2), (7, 1)]
        for k, (b, n) in enumerate(pat):
            if rng.random() < 0.15: continue
            note = ch[n] + 12 + (12 if (n == 3 and rng.random() < 0.35) else 0)
            jit = rng.normal(0, 0.012)
            tr.add(koto(rng, note, 2.6, 2600 + rng.uniform(-400, 400)), t0 + b * beat + jit,
                   0.16 * rng.uniform(0.75, 1.0), (-0.35 if k % 2 else 0.3))
    # Bambusflöte: zwei Phrasen mit viel Raum
    phrases = [[(0, 74, 1.6), (2, 77, 0.9), (3, 76, 0.9), (4, 74, 2.6)],
               [(0, 81, 1.4), (1.5, 79, 0.9), (2.5, 77, 1.4), (4, 76, 0.9), (5, 74, 2.8)],
               [(0, 72, 1.2), (1.5, 74, 1.2), (3, 77, 2.0), (5.5, 76, 0.8), (6.5, 74, 2.0)]]
    for start_bar, ph in [(4, phrases[0]), (6, phrases[1]), (12, phrases[2])]:
        for b, m, d in ph:
            tr.add(flute(rng, m, d * beat + 0.4), start_bar * bar + b * beat, 0.11, 0.08)
    for b in (0, 8):
        tr.add(bell(86, 5.0), b * bar, 0.07, 0.45); tr.add(bell(81, 5.0), b * bar + 1.5 * beat, 0.05, -0.4)
    for b in range(0, bars, 4):
        tr.add(taiko(rng, 1.6, 52), b * bar, 0.10, -0.1)
    # leises Nachtrauschen (Wind)
    wind = lp(rng.normal(0, 1, tr.n), 500) * (0.6 + 0.4 * np.sin(2 * np.pi * np.arange(tr.n) / SR / 13))
    tr.add(wind, 0, 0.012, 0.0)
    finish(tr, 'dojo', 0.62)

# ---------- Kampf „Stiller Kampf“, 96 BPM, dezent und tief ----------
def compose_battle():
    bpm = 96; beat = 60 / bpm; bar = 4 * beat; bars = 24
    tr = Track(bars * bar, 9157); rng = tr.rng
    chords = [[50, 57, 62], [46, 53, 58], [48, 55, 60], [45, 52, 57]]
    for i in range(bars):
        ch = chords[(i // 2) % 4]; t0 = i * bar
        if i % 2 == 0: tr.add(pad(rng, [c - 12 for c in ch], 2 * bar + 1.0, cutoff=600, attack=1.0, release=1.2), t0 - 0.3, 0.16, 0.0)
        # Taiko: weiches Pochen, keine harten Spitzen
        for b, v in [(0, 0.30), (1.5, 0.14), (2, 0.22), (3.5 if i % 4 == 3 else 99, 0.12)]:
            if b < 4: tr.add(taiko(rng, 1.0, 56 if b == 0 else 64), t0 + b * beat, v, -0.05 if b == 0 else 0.12)
        for b in (1, 3):
            tr.add(wood(rng), t0 + b * beat + rng.normal(0, 0.006), 0.05, 0.35)
        # tiefe Koto-Figur (Achtel), unterhalb der Effekttöne
        fig = [0, 1, 2, 1, 0, 2, 1, 2] if i % 4 < 2 else [0, 2, 1, 2, 0, 1, 2, 1]
        for k, n in enumerate(fig):
            if k % 2 and rng.random() < 0.3: continue
            tr.add(koto(rng, ch[n] - 12 if n == 2 else ch[n], 1.0, 1000, 0.994), t0 + k * beat / 2 + rng.normal(0, 0.006),
                   0.13 * (1.0 if k % 2 == 0 else 0.7), (-0.3 if k % 2 else 0.25))
    finish(tr, 'battle', 0.5, lowpass=1700)

if __name__ == '__main__':
    compose_dojo(); compose_battle()
