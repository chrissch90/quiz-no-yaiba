"""Original Quiz no Yaiba instrumental music. Deterministic procedural composition."""
import numpy as np
from scipy import signal
from scipy.io import wavfile
from pathlib import Path
import tempfile, subprocess

SR = 44100
rng = np.random.default_rng(43190)
out = Path(__file__).parent.parent / 'www/assets/audio'
out.mkdir(parents=True, exist_ok=True)
def hz(m): return 440 * 2**((m-69)/12)
def env(t,atk,rel,dur):
    return np.minimum(1,t/atk)*np.minimum(1,np.maximum(0,(dur-t)/rel))
def lowpass(x,f):
    return signal.sosfilt(signal.butter(2,f,fs=SR,output='sos'),x)
def highpass(x,f):
    return signal.sosfilt(signal.butter(2,f,btype='high',fs=SR,output='sos'),x)
def mix(buffer, s, pos, vol=1, pan=0):
    idx=(np.arange(len(s))+round(pos*SR))%len(buffer)
    # Equal power stereo panning; notes may ring across loop boundary.
    left=np.cos((pan+1)*np.pi/4);right=np.sin((pan+1)*np.pi/4)
    np.add.at(buffer[:,0],idx,s*vol*left)
    np.add.at(buffer[:,1],idx,s*vol*right)
def pluck(m,d=.8):
    t=np.arange(int(d*SR))/SR
    phase=2*np.pi*hz(m)*t
    # Short bright attack; separate harmonic decay for a plucked silk-string character.
    x=sum(np.sin(phase*h+.15*h)*np.exp(-t*(3+1.5*h))/(h**.95) for h in range(1,9))
    x+=.07*highpass(rng.normal(0,1,len(t)),1800)*np.exp(-t*48)
    return x*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.07)
def flute(m,d):
    t=np.arange(int(d*SR))/SR
    # Breath, slight vibrato and a gentle approach to the note.
    phase=2*np.pi*np.cumsum(hz(m)*(1-.009*np.exp(-t*8)+.0027*np.sin(2*np.pi*5.2*t)*np.minimum(1,t/.23)))/SR
    airy=lowpass(highpass(rng.normal(0,1,len(t)),850),4000)
    tone=np.sin(phase)+.23*np.sin(2*phase+.3)+.09*np.sin(3*phase)+.055*airy
    return tone*env(t,.075,.14,d)*(.92+.08*np.sin(2*np.pi*3*t))
def strings(m,d):
    t=np.arange(int(d*SR))/SR
    w=2*np.pi*hz(m)*t
    x=.48*np.sin(w)+.23*np.sin(w*2.002)+.12*np.sin(w*3)+.07*np.sin(w*4.008)
    x+=.3*np.sin(w*.997+.6)+.1*np.sin(w*2.012)
    return x*env(t,.26,.40,d)*(.91+.09*np.sin(2*np.pi*.7*t))
def taiko(d=.6):
    t=np.arange(int(d*SR))/SR
    phase=2*np.pi*(56*t+44*(1-np.exp(-18*t))/18)
    boom=np.sin(phase)*np.exp(-t*8)+.3*np.sin(phase*1.52)*np.exp(-t*13)
    attack=.5*lowpass(rng.normal(0,1,len(t)),1400)*np.exp(-t*58)
    return (boom+attack)*np.minimum(1,t/.005)*np.minimum(1,(d-t)/.08)
def stick(d=.16):
    t=np.arange(int(d*SR))/SR
    x=.55*np.sin(2*np.pi*1080*t)*np.exp(-t*45)+.25*np.sin(2*np.pi*1771*t)*np.exp(-t*47)
    return (x+.24*highpass(rng.normal(0,1,len(t)),3000)*np.exp(-t*70))*np.minimum(1,t/.0015)
def bell(m,d=1.5):
    t=np.arange(int(d*SR))/SR
    w=2*np.pi*hz(m)*t
    return (.65*np.sin(w)*np.exp(-t*3)+.19*np.sin(w*2.15)*np.exp(-t*5)+.07*np.sin(w*3.47)*np.exp(-t*7))*env(t,.005,.09,d)
# Original D minor, Japanese pentatonic-inspired melodic material. 
chords=[(50,57,62),(46,53,60),(48,55,62),(45,52,60),(50,57,65),(46,53,62),(48,55,65),(45,52,57)]
melodies=[
 [(0,69,1.3),(1.5,72,.5),(2.2,74,1.5)],
 [(0,77,.75),(1,74,.68),(2,72,1.55)],
 [(.25,69,.85),(1.4,67,.5),(2.1,65,1.25)],
 [(0,64,.60),(.75,65,.65),(1.55,69,1.8)],
 [(0,74,.85),(1.15,77,.65),(2,79,1.5)],
 [(0,77,.65),(.8,74,.65),(1.6,72,1.5)],
 [(0,69,1.05),(1.25,72,.55),(2,74,1.4)],
 [(0,72,.7),(.85,69,1.4),(2.55,65,.7)]
]
def compose(kind):
    battle=kind=='battle'
    bpm=124 if battle else 80
    beat=60/bpm
    bars=16
    length=4*beat*bars
    buf=np.zeros((round(length*SR),2),dtype=np.float64)
    for i in range(bars):
        ch=chords[i%8]
        start=i*4*beat
        # lush low strings & sustained fifths
        for j,n in enumerate(ch):
            mix(buf,strings(n-12 if j==0 else n,4.55*beat),start-.18*beat,(.11 if j==0 else .058)*(1.12 if battle else 1),(-.32, .25, .48)[j])
        # layered plucked rhythm; combat has quicker repeating ostinato.
        arp=([0,2,1,2,0,1,2,1] if battle else [0,1,2,1,2])
        times=([0,.5,1,1.5,2,2.5,3,3.5] if battle else [0,.75,1.5,2.5,3.25])
        for k,(when,n) in enumerate(zip(times,arp)):
            note=ch[n]+(12 if (k%3==2 or n==2) else 0)
            mix(buf,pluck(note,.85 if battle else 1.15),start+when*beat,.14*(1.15 if k==0 else .86),(-.24 if k%2 else .3))
        # Two variation passes, with a lightly ornamented bamboo-flute melody.
        phr=melodies[i%8]
        for j,(when,n,d) in enumerate(phr):
            note=n
            if i>=8 and j==1 and i%3==0: note+=2 if n in [65,67,72] else 0
            mix(buf,flute(note,d*beat),start+when*beat,.115 if battle else .18,.04)
            if battle and j==0: mix(buf,pluck(note-12,.52),start+when*beat,.10,-.3)
        if battle:
            for p,v in [(0,.33),(1.5,.18),(2,.26),(3.25,.25 if i%2 else .14)]:
                mix(buf,taiko(.57),start+p*beat,v,-.09 if p==0 else .13)
            for p in [.5,1.25,2.5,3.5]:
                mix(buf,stick(),start+p*beat,.13,.35 if p%1 else -.25)
            if i%4==3:
                for p in [3.0,3.5,3.75]:mix(buf,taiko(.40),start+p*beat,.12,.20)
        else:
            mix(buf,taiko(.9),start,.11,-.18)
            if i%2==1:mix(buf,stick(),start+3*beat,.10,.25)
            if i%4==0:mix(buf,bell(81),start,.13,.40)
    # Gentle loop-safe echo/reverb, stereo crossfeed.
    dry=buf.copy()
    for delay,amp in [(0.113,.13),(.209,.10),(.337,.07),(.487,.035)]:
        buf+=np.roll(dry[:,::-1],round(delay*SR),axis=0)*amp
    buf=np.tanh(buf*1.42)
    # Play comfortably under quiz dialogue and cues, even on mobile.
    peak=np.max(np.abs(buf))
    buf=buf/max(peak,1e-8)*(.48 if battle else .42)
    temp=Path(tempfile.gettempdir())/f'quiz-no-yaiba-{kind}.wav'
    wavfile.write(temp,SR,(buf*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(temp),'-codec:a','libmp3lame','-q:a','3',str(out/f'{kind}.mp3')],check=True)
    temp.unlink(missing_ok=True)
    print(f'{kind}: {length:.1f} sec, {out/f"{kind}.mp3"}')
for kind in ['dojo','battle']:compose(kind)
