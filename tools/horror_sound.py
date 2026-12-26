"""Compose and synthesise the horror stages' sound: an original piece, no samples, no borrowed tune.

    python tools/horror_sound.py [--preview DIR] [--times NEAR LUNGE ...]

Needs numpy and ffmpeg (with libmp3lame); --preview also needs matplotlib. Writes
art/sound/horror-bed.mp3, ghost-near.mp3, ghost-lunge.mp3 and the acts' scare-*.mp3. Everything is
seeded: the same files come out every time.

The bed is built to be periodic: events wrap round the end of the loop and filters and reverb are
circular (done by FFT). The file holds half a second of the loop's end before it and half a second
of its start after it, so src/audio.js can loop any LOOP seconds inside it, whatever delay the mp3
decoder leaves at the front.
"""
import argparse
import os
import re
import subprocess
import tempfile
import wave

import numpy as np

SR = 44100
LOOP = 56.0  # s, the bed's period (BED_LOOP in src/audio.js)
PAD = 0.5  # s of the loop repeated before and after it in the file
N = int(round(LOOP * SR))
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'art', 'sound')
rng = np.random.default_rng(13)


# ---- Small tools ---------------------------------------------------------------------------------
def secs(d):
    return np.arange(int(round(d * SR))) / SR


def cyc(f):
    """The nearest frequency with a whole number of cycles in the loop."""
    return round(f * LOOP) / LOOP


def shape(x, curve, pad=0.0):
    """Filter by a magnitude curve(freqs). Circular, unless padded."""
    n = len(x) + int(pad * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    return np.fft.irfft(np.fft.rfft(x, n) * curve(f), n)[:len(x)]


def lowpass(fc, order=2):
    return lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * order))


def highpass(fc, order=2):
    return lambda f: (f / fc) ** order / np.sqrt(1 + (f / fc) ** (2 * order))


def peaks(*list_):
    """Resonances (frequency, bandwidth, gain) side by side."""
    def curve(f):
        out = np.zeros_like(f)
        for fc, bw, g in list_:
            out += g / np.sqrt(1 + ((f - fc) / (bw / 2)) ** 2)
        return out
    return curve


def both(*curves):
    def curve(f):
        out = np.ones_like(f)
        for c in curves:
            out *= c(f)
        return out
    return curve


def noise(d):
    return rng.standard_normal(int(round(d * SR)))


def smooth_noise(n, rate):
    """Slow random motion, about `rate` changes a second, periodic over n, peak near 1."""
    k = max(4, int(n / SR * rate))
    points = rng.standard_normal(k)
    spec = np.fft.rfft(points)
    spec[0] = 0
    full = np.zeros(n // 2 + 1, complex)
    full[:len(spec)] = spec
    out = np.fft.irfft(full, n)
    return out / (np.max(np.abs(out)) + 1e-12)


def env(n, attack, release, curve=1.0):
    e = np.ones(n)
    a, r = min(n, int(attack * SR)), min(n, int(release * SR))
    if a:
        e[:a] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)) ** curve
    if r:
        e[n - r:] *= (0.5 + 0.5 * np.cos(np.pi * np.arange(1, r + 1) / r)) ** curve
    return e


def points(t, *pairs):
    x, y = zip(*pairs)
    return np.interp(t, x, y)


def norm(x, peak=1.0):
    return x / (np.max(np.abs(x)) + 1e-12) * peak


def pan(x, p):
    """p from -1 (left) to 1 (right), equal power."""
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)])


class Bus:
    """A stereo loop-length track: events placed past the end come round to the start."""

    def __init__(self):
        self.x = np.zeros((2, N))

    def add(self, at, sound, p=0.0, gain=1.0):
        s = pan(sound, p) if sound.ndim == 1 else sound
        i = (int(round(at * SR)) + np.arange(s.shape[1])) % N
        for c in range(2):
            np.add.at(self.x[c], i, s[c] * gain)


def stft_shape(x, curve_at, size=1024, hop=256):
    """A filter that moves: curve_at(time, freqs) -> gains, applied frame by frame."""
    win = np.hanning(size)
    f = np.fft.rfftfreq(size, 1 / SR)
    pad = np.concatenate([np.zeros(size), x, np.zeros(size)])
    out, weight = np.zeros_like(pad), np.zeros_like(pad)
    for i in range(0, len(pad) - size, hop):
        t = (i - size / 2) / SR
        spec = np.fft.rfft(pad[i:i + size] * win) * curve_at(max(0, t), f)
        out[i:i + size] += np.fft.irfft(spec) * win
        weight[i:i + size] += win ** 2
    return (out / np.maximum(weight, 1e-6))[size:size + len(x)]


def impulse(length, rt_low, rt_high, seed, predelay=0.02):
    """A dark synthetic room: decaying noise whose top dies first. Unit energy per channel."""
    r = np.random.default_rng(seed)
    t = secs(length)
    out = []
    for _ in range(2):
        x = r.standard_normal(len(t))
        low = shape(x, lowpass(500, 3), 1) * np.exp(-6.9 * t / rt_low)
        mid = shape(x, both(highpass(500, 3), lowpass(2000, 3)), 1) * np.exp(-6.9 * t / ((rt_low + rt_high) / 2))
        high = shape(x, both(highpass(2000, 3), lowpass(5000, 2)), 1) * np.exp(-6.9 * t / rt_high) * 0.45
        h = (low + mid + high) * env(len(t), 0.04, 0.5)
        h = np.concatenate([np.zeros(int(predelay * SR)), h])
        out.append(h / np.sqrt(np.sum(h ** 2)))
    return np.stack(out)


def convolve(x, ir, circular):
    n = x.shape[1] if circular else x.shape[1] + ir.shape[1]
    return np.stack([np.fft.irfft(np.fft.rfft(x[c], n) * np.fft.rfft(ir[c], n), n) for c in range(2)])


# ---- The voices ----------------------------------------------------------------------------------
AH = ((850, 110, 1.0), (1220, 140, 0.6), (2810, 220, 0.22), (3900, 300, 0.08))
OO = ((370, 80, 1.0), (950, 120, 0.3), (2670, 220, 0.08), (3600, 300, 0.03))


def singer(d, f0, open_, seed_phase):
    """One woman's voice, added harmonic by harmonic under her formants. f0 and open_ are curves."""
    n = len(f0)
    phase = 2 * np.pi * np.cumsum(f0) / SR + seed_phase
    hop = 441
    idx = np.arange(0, n, hop)
    out = np.zeros(n)
    for h in range(1, 17):
        f = h * f0[idx]
        if f.min() > 6000:
            break
        gains = []
        for vowel in (OO, AH):
            g = np.zeros_like(f)
            for fc, bw, a in vowel:
                g += a / np.sqrt(1 + ((f - fc) / (bw / 2)) ** 2)
            gains.append(g)
        g = gains[0] + (gains[1] - gains[0]) * open_[idx]
        out += np.interp(np.arange(n), idx, g / h ** 0.85) * np.sin(h * phase + h * seed_phase)
    return out


def choir(d, notes, swell):
    """A cluster of women, each sliding and trembling on her own, plus their breath."""
    n = len(secs(d))
    t = secs(d)
    bus = np.zeros((2, n))
    for i, (note, slide, at) in enumerate(notes):
        for k in range(2):
            vib_rate = 5.2 + 1.3 * smooth_noise(n, 0.7)
            vib = (0.006 + 0.012 * np.clip(smooth_noise(n, 0.6) + 0.4, 0, 1)) * np.sin(2 * np.pi * np.cumsum(vib_rate) / SR + rng.uniform(0, 6))
            semis = slide * (t / d) ** 1.5 + 0.22 * smooth_noise(n, 0.35) + 0.05 * smooth_noise(n, 9) + rng.uniform(-0.09, 0.09)
            f0 = note * 2 ** (semis / 12) * (1 + vib)
            open_ = np.clip(points(t, (0, 0.05), (d * 0.55, 0.45), (d, 1.0)) + 0.2 * smooth_noise(n, 0.5), 0, 1)
            voice = singer(d, f0, open_, rng.uniform(0, 6))
            late = np.clip((t - at) / 1.8, 0, 1) ** 1.5
            voice *= late * (1 + 0.25 * smooth_noise(n, 2.5)) * (1 + 0.08 * smooth_noise(n, 30))
            bus += pan(voice, (i / (len(notes) - 1) * 1.6 - 0.8) + (k - 0.5) * 0.25)
    breath = shape(noise(d), peaks((850, 300, 1), (1250, 400, 0.7), (2900, 700, 0.5), (4200, 1500, 0.25)), 0.1)
    bus += pan(norm(breath, 0.5) * np.clip(t / 2, 0, 1) * (1 + 0.5 * smooth_noise(n, 1.5)), 0)
    return norm(bus * swell(t))


def whisper(d, seed):
    """Noise through moving vowels in the rhythm of speech: never a word."""
    r = np.random.default_rng(seed)
    vowels = [(700, 1150, 2600), (400, 2000, 2700), (320, 850, 2400), (550, 1700, 2500), (650, 1000, 2500), (300, 2300, 3000)]
    syllables, t = [], 0.05
    while t < d - 0.25:
        length = r.uniform(0.11, 0.24)  # 4 to 6 a second, with breaths between phrases
        syllables.append((t, length, vowels[r.integers(len(vowels))], r.uniform(0.45, 1.0), r.random()))
        t += length * r.uniform(0.95, 1.15) + (r.uniform(0.25, 0.6) if r.random() < 0.14 else 0)
    centres = [s[0] + s[1] / 2 for s in syllables]
    formants = [[s[2][k] for s in syllables] for k in range(3)]

    def curve(at, f):
        g = 0.02 + np.zeros_like(f)
        for k, (bw, a) in enumerate(((130, 0.8), (200, 1.0), (320, 0.65))):
            fc = np.interp(at, centres, formants[k])
            g += a / (1 + ((f - fc) / (bw / 2)) ** 2)
        return g * highpass(250, 3)(f) * lowpass(7000, 3)(f)

    voiced = stft_shape(r.standard_normal(len(secs(d))), curve)
    amp = np.zeros(len(voiced))
    hiss = np.zeros(len(voiced))
    ess = shape(r.standard_normal(len(voiced)), both(highpass(4500, 4), lowpass(9000, 4)))
    for at, length, _, loud, kind in syllables:
        i, m = int(at * SR), int(length * SR)
        amp[i:i + m] = np.maximum(amp[i:i + m], env(m, length * 0.3, length * 0.5) * loud)
        if kind < 0.35:  # an s or sh before it
            k = int(0.07 * SR)
            hiss[max(0, i - k // 2):max(0, i - k // 2) + k] += (ess[:k] * env(k, 0.02, 0.03) * loud * 0.5)[:len(hiss) - max(0, i - k // 2)]
        elif kind < 0.55:  # a stop of the tongue
            k = int(0.012 * SR)
            hiss[i:i + k] += ess[k:2 * k] * env(k, 0.001, 0.01) * loud * 1.2
    return norm(norm(voiced) * amp + hiss * 0.22)


def near_ear(x, side):
    """Close to one ear: dry, the far ear later and duller."""
    late = int(0.00065 * SR)
    far = np.concatenate([np.zeros(late), shape(x, lowpass(1800), 0.05)])[:len(x)] * 0.16
    return np.stack([x, far]) if side < 0 else np.stack([far, x])


def breath(d_in, d_out, seed):
    """Slow wet breathing, just behind."""
    r = np.random.default_rng(seed)
    parts = []
    for d, formants, level, rasp in ((d_in, ((520, 260, 0.8), (1700, 500, 1.0), (2900, 800, 0.5)), 0.75, 0.2),
                                     (d_out, ((380, 200, 1.0), (900, 320, 0.8), (2300, 900, 0.3)), 1.0, 0.75)):
        t = secs(d)
        n = len(t)
        x = norm(shape(r.standard_normal(n), peaks(*formants), 0.1))
        rate = 27 + 7 * smooth_noise(n, 3)
        throat = (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(rate) / SR)) ** 3
        x *= (1 - rasp) + rasp * 1.8 * throat
        # Wetness: small bubbles and clicks of spit, resonant and irregular.
        wet = np.zeros(n)
        for _ in range(int(d * 22)):
            i = r.integers(0, max(1, n - 700))
            f = r.uniform(500, 2600)
            k = np.arange(600) / SR
            wet[i:i + 600] += np.sin(2 * np.pi * (f * k + 30000 * k ** 2)) * np.exp(-k * r.uniform(350, 900)) * r.uniform(0.1, 0.7)
        e = env(n, d * 0.45, d * 0.45, 1.3)
        parts.append((x + wet * 0.5) * e * level)
    out = np.concatenate([parts[0], np.zeros(int(0.45 * SR)), parts[1]])
    out = norm(shape(out, both(highpass(120), lowpass(3600, 2)), 0.1))
    wide = shape(np.concatenate([np.zeros(int(0.009 * SR)), out])[:len(out)], highpass(500), 0.1)
    return np.stack([out + 0.45 * wide, out - 0.45 * wide])  # out of phase between the ears: behind


# ---- The things in the room ----------------------------------------------------------------------
def drone():
    t = secs(LOOP)
    bus = np.zeros((2, N))
    level = points(t, (0, 0.35), (6, 0.6), (13, 0.35), (19, 0.12), (24, 0.16), (30, 0.5), (40, 1.0), (41.5, 1.0), (41.7, 0.07), (44.8, 0.1), (52, 0.65), (LOOP, 0.35))
    # Pairs a fraction of a hertz to a hertz and a half apart. The upper partials are there for phone
    # speakers, which have nothing under 90 Hz.
    for f, beat, amp, partials, p in ((36.0, 0.34, 1.0, (1, 0.35, 0.3, 0.2), -0.3), (48.6, 1.3, 0.7, (1, 0.5, 0.45, 0.3), 0.3),
                                      (54.5, 0.55, 0.3, (0.5, 0.5, 0.8, 0.5), 0.0)):
        for side, f1 in ((-1, f), (1, f + beat)):
            x = np.zeros(N)
            for h, a in enumerate(partials, 1):
                x += a * np.sin(2 * np.pi * cyc(f1 * h) * t + rng.uniform(0, 6))
            bus += pan(x * amp * (1 + 0.25 * smooth_noise(N, 0.2)), p + side * 0.25)
    rumble = shape(rng.standard_normal(N), both(highpass(60, 3), lowpass(190, 3)))
    bus += pan(norm(rumble, 0.35) * (0.6 + 0.4 * smooth_noise(N, 0.4)), 0)
    return norm(bus * level)


def bowed_metal(d, base, seed):
    """A waterphone: inharmonic partials, each bowed unevenly and bending as the water moves."""
    r = np.random.default_rng(seed)
    t = secs(d)
    n = len(t)
    bus = np.zeros((2, n))
    for i, ratio in enumerate((1, 1.47, 2.09, 2.56, 3.41, 4.23, 5.38, 6.71)):
        bend = 2 ** ((r.uniform(-1.6, 1.6) * (t / d) ** 2 + 0.35 * np.sin(2 * np.pi * r.uniform(0.15, 0.7) * t + r.uniform(0, 6))) / 12)
        phase = 2 * np.pi * np.cumsum(base * ratio * bend) / SR
        bow = np.clip(0.6 + 0.8 * smooth_noise(n, r.uniform(1, 3)), 0, 1.4) * (1 + 0.25 * smooth_noise(n, 25))
        x = np.sin(phase) + 0.4 * np.sin(phase * 1.004 + 1)
        start = r.uniform(0, d * 0.35)
        x *= bow * np.clip((t - start) / (d * 0.3), 0, 1) ** 2 / (1 + i * 0.45)
        bus += pan(x, r.uniform(-0.9, 0.9))
    return norm(bus * env(n, d * 0.3, d * 0.3))


def music_box():
    """An old box playing a lullaby in E Phrygian (written for this game). It winds down, two teeth
    are gone, and it stops before the last E."""
    # (midi note, length in beats); None = a missing tooth.
    tune = [(76, 1), (83, 1), (84, 1.5), (83, .5), (79, 1), (81, 1), (77, 2),
            (76, 1), (79, 1), (None, 1.5), (81, .5), (77, 1), (83, 1), (76, 2),
            (79, 1), (86, 1), (None, 1), (83, 1), (84, 1), (77, 1.5)]  # ...and no E
    d = 16.0
    out = np.zeros(int(d * SR))
    at, beat = 0.05, 0.34
    for i, (note, length) in enumerate(tune):
        if note is not None:
            f = 440 * 2 ** ((note - 69 + rng.uniform(-0.3, 0.3)) / 12)
            k = secs(2.2)
            x = (np.sin(2 * np.pi * f * k) * np.exp(-k * 2.6) + 0.5 * np.sin(2 * np.pi * f * 1.003 * k) * np.exp(-k * 2)
                 + 0.35 * np.sin(2 * np.pi * f * 2.76 * k) * np.exp(-k * 8) + 0.2 * np.sin(2 * np.pi * f * 5.4 * k) * np.exp(-k * 18))
            x[:90] += noise(90 / SR)[:90] * np.exp(-np.arange(90) / 20) * 0.3
            x *= env(len(x), 0.003, 0.3)
            j = int(at * SR)
            m = min(len(x), len(out) - j)
            out[j:j + m] += x[:m] * rng.uniform(0.7, 1.0)
        at += length * beat
        beat *= 1.028 + 0.004 * max(0, i - 14) * 2  # the spring runs down
    # Wow and flutter: read the whole thing back unevenly, sinking as it goes.
    t = secs(d)
    speed = 1 + 0.014 * np.sin(2 * np.pi * 0.63 * t) + 0.005 * np.sin(2 * np.pi * 5.1 * t) - 0.035 * np.clip((t - 6) / (at - 6), 0, 1) ** 2
    out = np.interp(np.cumsum(speed) / SR, t, out)
    return norm(shape(out, both(highpass(350), lowpass(3600, 3)), 1))


def heartbeat(times):
    bus = np.zeros(int((times[-1][0] + 0.6) * SR))
    for at, loud in times:
        for delay, f, a in ((0, 52, 1.0), (0.17, 60, 0.7)):
            k = secs(0.22)
            sweep = f * (1 + 0.8 * np.exp(-k * 45))
            ph = 2 * np.pi * np.cumsum(sweep) / SR
            x = (np.sin(ph) + 0.55 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph) * np.exp(-k * 20)) * np.exp(-k * 19) * env(len(k), 0.006, 0.05)
            x += shape(noise(0.22), both(highpass(80), lowpass(260)), 0.05) * np.exp(-k * 45) * 0.5
            j = int((at + delay) * SR)
            bus[j:j + len(x)] += x * a * loud
    return norm(bus)


def knock(seed):
    r = np.random.default_rng(seed)
    k = secs(0.35)
    x = sum(a * np.sin(2 * np.pi * f * (1 + r.uniform(-.03, .03)) * k) * np.exp(-k * dk) for f, a, dk in ((92, 1, 28), (178, .8, 34), (317, .5, 48), (540, .25, 80)))
    x += shape(r.standard_normal(len(k)), both(highpass(200), lowpass(1600)), 0.05) * np.exp(-k * 130) * 0.7
    return norm(x * env(len(k), 0.001, 0.05))


def creak(d):
    """A dry hinge: stick and slip, the slips coming faster then slower, ringing the door."""
    t = secs(d)
    n = len(t)
    rate = points(t, (0, 14), (d * 0.3, 55), (d * 0.55, 38), (d * 0.8, 105), (d, 24)) * (1 + 0.18 * smooth_noise(n, 8))
    ph = np.cumsum(rate) / SR
    hits = np.flatnonzero(np.diff(np.floor(ph)) > 0)
    x = np.zeros(n)
    x[hits] = rng.uniform(0.4, 1.0, len(hits))
    x = shape(x, peaks((430, 40, 1), (1130, 70, 0.8), (1870, 110, 0.5), (2900, 200, 0.2)), 0.3)
    return norm(x * env(n, 0.15, 0.3) * np.clip(0.6 + smooth_noise(n, 2.5), 0.1, 1.3))


def drip():
    k = secs(0.16)
    f = 850 + 1100 * (k / 0.16) ** 0.5
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 42) * env(len(k), 0.002, 0.03)


# ---- The bed -------------------------------------------------------------------------------------
# Level of each layer's loudest peak before the master (linear), and how much of it goes to the room.
def compose_bed():
    layers = {}
    wet = np.zeros((2, N))

    def layer(name, bus, gain, dry, send):
        x = bus.x if isinstance(bus, Bus) else bus
        x = x * gain
        layers[name] = x * dry
        wet[:] += x * send

    layer('drone', drone(), 0.11, 1.0, 0.1)

    b = Bus()
    b.add(7.0, music_box(), 0.45)
    layer('music box', b, 0.17, 0.25, 1.0)

    b = Bus()
    b.add(18.1, near_ear(whisper(3.3, 3), -1))
    b.add(45.2, near_ear(whisper(5.0, 7), 1))
    b.add(46.6, near_ear(whisper(3.6, 11), -1) * 0.7)
    layer('whisper', b, 0.12, 1.0, 0.07)

    b = Bus()
    for at, loud in ((22.0, 1.0), (22.85, 0.75), (24.35, 0.95)):
        b.add(at, knock(int(at * 100)), -0.55, loud)
    layer('knocks', b, 0.26, 0.5, 0.9)

    b = Bus()
    b.add(24.4, bowed_metal(8.5, 233, 5))
    b.add(35.0, bowed_metal(6.3, 347, 8) * 0.8)
    b.add(49.5, bowed_metal(7.5, 196, 21) * 0.55)
    layer('bowed metal', b, 0.085, 0.55, 0.75)

    b = Bus()
    b.add(25.6, breath(1.7, 2.6, 2))
    b.add(50.6, breath(1.6, 2.5, 9) * 0.85)
    layer('breath', b, 0.13, 1.0, 0.08)

    # Faster and faster, and then nothing.
    beats, at, gap = [], 0.0, 1.05
    while at < 9.6:
        beats.append((at, 0.45 + 0.55 * at / 9.6))
        at += gap
        gap = max(0.42, gap * 0.938)
    b = Bus()
    b.add(29.6, heartbeat(beats), 0.0)
    layer('heartbeat', b, 0.24, 1.0, 0.05)

    notes = [(440.0, -0.7, 0.0), (466.2, 0.4, 0.6), (452.9, 0.9, 1.6), (622.3, -0.5, 2.6), (659.3, 0.6, 3.6), (698.5, -1.1, 4.8), (329.6, 0.3, 1.0)]
    stop = 8.6  # s after it starts: all of them at once

    def swell(t):
        return points(t, (0, 0), (2.5, 0.12), (5.5, 0.34), (stop - 0.03, 1.0), (stop, 0.0))

    b = Bus()
    b.add(32.9, choir(stop + 0.05, notes, swell))
    layer('choir', b, 0.34, 0.75, 0.55)

    b = Bus()
    b.add(46.4, creak(2.6), 0.6)
    layer('door', b, 0.3, 0.45, 0.9)

    b = Bus()
    for at, p, loud in ((3.1, -0.4, 1.0), (17.4, 0.7, 0.7), (43.7, 0.2, 1.0), (54.9, -0.6, 0.7)):
        b.add(at, drip(), p, loud)
    layer('drip', b, 0.09, 0.4, 0.9)

    room = convolve(wet, impulse(5.0, 4.6, 1.6, 41), circular=True) * 0.55
    layers['reverb'] = room
    total = sum(layers.values())
    total = np.stack([shape(c, highpass(24, 3)) for c in total])
    return total, layers


# ---- She comes near, and at the screen -----------------------------------------------------------
NEAR_LEN, LUNGE_LEN, SCREAM = 2.6, 2.3, 1.15


def place(bus, at, x, p=0.0, gain=1.0):
    s = pan(x, p) if x.ndim == 1 else x
    i = int(at * SR)
    m = min(s.shape[1], bus.shape[1] - i)
    bus[:, i:i + m] += s[:, :m] * gain


def ghost_near():
    n = int(NEAR_LEN * SR)
    bus = np.zeros((2, n))
    # A dragging breath in.
    t = secs(0.85)
    gasp = stft_shape(noise(0.85), lambda at, f: peaks((500 + 900 * at, 300, 1), (1600 + 1200 * at, 600, 0.8), (3200, 1200, 0.3))(f) * highpass(200)(f))
    rough = 0.75 + 0.25 * np.sin(2 * np.pi * np.cumsum(31 + 8 * smooth_noise(len(t), 6)) / SR)
    place(bus, 0.02, norm(gasp) * rough * points(t, (0, 0), (0.55, 0.6), (0.78, 1), (0.85, 0)), -0.15, 0.55)
    # Joints.
    for at, loud in ((0.68, 0.7), (0.74, 0.45), (0.98, 1.0), (1.0, 0.6), (1.19, 0.5), (1.33, 0.9), (1.36, 0.4)):
        k = secs(0.07)
        x = shape(noise(0.07), peaks((rng.uniform(900, 1500), 200, 1), (rng.uniform(2400, 3600), 500, 0.8)), 0.05) * np.exp(-k * 120)
        x[:40] += rng.uniform(-1, 1, 40) * 0.6
        place(bus, at, norm(x), rng.uniform(-0.6, 0.6), loud * 0.7)
    # The rattle: single glottal knocks in her throat, quickening and rising.
    d = 1.05
    pulses = np.zeros(int(d * SR))
    at = 0.0
    while at < d - 0.02:
        u = at / d
        pulses[int(at * SR)] = rng.uniform(0.6, 1.0)
        at += 1 / (17 + 26 * u ** 1.5) * rng.uniform(0.8, 1.25)
    k = secs(0.03)
    flap = (rng.standard_normal(len(k)) * 0.5 + np.sin(2 * np.pi * 105 * k)) * np.exp(-k * 140) * env(len(k), 0.002, 0.008)
    pulses = np.convolve(pulses, flap)[:len(pulses)] + 0.02 * rng.standard_normal(len(pulses))
    rattle = stft_shape(pulses, lambda at, f: peaks((420 + 260 * at, 110, 1), (1150 + 500 * at, 160, 0.8), (2500, 300, 0.45), (130, 90, 0.6))(f), 512, 128)
    place(bus, 1.02, norm(rattle) * points(secs(d), (0, 0), (0.3, 0.45), (0.95, 1), (d, 0)), 0.1, 0.85)
    # And something said, very close.
    place(bus, 1.93, near_ear(whisper(0.66, 31), 1), gain=0.75)
    bus += convolve(bus, impulse(0.9, 0.9, 0.4, 7, 0.008), circular=False)[:, :n] * 0.12
    bus = np.stack([shape(c, highpass(60, 2), 0.2) for c in bus])
    return bus * env(n, 0.005, 0.12)


def voice(f0, seed):
    """A screaming throat: every harmonic up to 5.5 kHz, shaken, broken and rough."""
    r = np.random.default_rng(seed)
    n = len(f0)
    t = np.arange(n) / SR
    jitter = 1 + 0.028 * shape(r.standard_normal(n), lowpass(120)) * 8 + 0.018 * smooth_noise(n, 17)
    f = f0 * jitter
    phase = 2 * np.pi * np.cumsum(f) / SR
    broken = np.clip(smooth_noise(n, 5) * 2.2, 0, 1)  # where the voice cracks an octave under
    x = np.zeros(n)
    for h in np.arange(0.5, 9.0, 0.5):
        fh = f * h
        gain = peaks((1000, 500, 0.7), (1700, 600, 1.0), (3100, 800, 0.95), (4300, 900, 0.5))(fh) + 0.22
        gain *= (fh < 5600) / h ** 0.4
        if h % 1:
            gain = gain * broken * 0.55
        x += gain * np.sin(h * phase + r.uniform(0, 6))
    rate = 72 + 48 * smooth_noise(n, 4) + 10 * np.sin(2 * np.pi * 3 * t)
    rough = 1 - 0.42 * (1 + np.sin(2 * np.pi * np.cumsum(np.clip(rate, 40, 130)) / SR))
    return norm(x * rough)


def ghost_lunge():
    n = int(LUNGE_LEN * SR)
    t = secs(SCREAM)
    dry = np.zeros((2, n))
    base = points(t, (0, 760), (0.05, 1050), (0.32, 1420), (0.5, 1330), (0.8, 1600), (SCREAM, 980))
    shout = points(t, (0, 0), (0.008, 1), (0.12, 0.92), (0.75, 1), (0.92, 0.7), (SCREAM, 0))
    for seed, mult, p, gain in ((101, 1.0, 0.0, 1.0), (202, 1.053, -0.6, 0.7), (303, 0.702, 0.6, 0.65)):
        place(dry, 0, voice(base * mult, seed) * shout, p, gain)
    hiss = shape(noise(SCREAM), both(highpass(1800), lowpass(6000, 3)), 0.1)
    place(dry, 0, norm(hiss) * shout, 0, 0.22)
    # The floor drops out under it.
    k = secs(1.3)
    ph = 2 * np.pi * np.cumsum(36 + 34 * np.exp(-k * 7)) / SR
    boom = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph) * np.exp(-k * 5) + shape(noise(1.3), lowpass(250), 0.1) * np.exp(-k * 14) * 1.5
    place(dry, 0, norm(boom * np.exp(-k * 3.2) * env(len(k), 0.004, 0.2)), 0, 0.6)
    dry = np.tanh(dry * 1.7)
    tail = convolve(dry, impulse(1.4, 1.5, 0.8, 9, 0.03), circular=False)[:, :n]
    out = dry + tail * 0.26
    out = np.stack([shape(c, both(highpass(32, 3), lowpass(8000, 2)), 0.2) for c in out])
    return out * env(n, 0.002, 0.5)


# ---- The acts' own (src/audio.js, SCARE_FILES): mono, short, each made after the three above so that
# those stay as they are --------------------------------------------------------------------------
def scare_scratch():
    bus = np.zeros(int(2.8 * SR))
    at = 0.05
    while at < 2.4:
        d = rng.uniform(0.07, 0.24)
        t = secs(d)
        x = shape(noise(d), peaks((rng.uniform(900, 1700), 500, 1), (rng.uniform(2800, 4600), 900, 0.8)), 0.05)
        grain = (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(45, 90) * t + 3 * smooth_noise(len(t), 30))) ** 4
        x = norm(x) * (0.25 + grain) * env(len(t), d * 0.3, d * 0.3)
        # Something wet let go of.
        k = secs(0.06)
        x[:len(k)] += np.sin(2 * np.pi * (rng.uniform(250, 500) * k + 4000 * k ** 2)) * np.exp(-k * 90) * 0.7
        i = int(at * SR)
        bus[i:i + len(x)] += x[:len(bus) - i] * rng.uniform(0.5, 1.0)
        at += d + rng.uniform(0.02, 0.28)
    return bus


def scare_crack():
    bus = np.zeros(int(1.3 * SR))
    for at, loud in ((0.02, 1.0), (0.07, 0.5), (0.36, 0.8), (0.39, 0.6), (0.43, 0.4), (0.8, 0.9), (0.98, 0.55)):
        k = secs(0.09)
        x = shape(noise(0.09), peaks((rng.uniform(700, 1300), 220, 1), (rng.uniform(2200, 3400), 500, 0.8)), 0.05) * np.exp(-k * 95)
        x[:50] += rng.uniform(-1, 1, 50) * 0.7
        x += np.sin(2 * np.pi * 110 * k) * np.exp(-k * 60) * 0.2
        i = int(at * SR)
        bus[i:i + len(k)] += norm(x) * loud
    return bus


def scare_box():
    """A few notes of a box with bent teeth, slowing until it sticks."""
    d = 3.9
    out = np.zeros(int(d * SR))
    at, beat = 0.04, 0.3
    for note in (81, 76, 77, 81, 80, 76, 71, 72, 70):
        f = 440 * 2 ** ((note - 69 + rng.uniform(-0.55, 0.55)) / 12)
        k = secs(1.3)
        x = (np.sin(2 * np.pi * f * k) * np.exp(-k * 3) + 0.5 * np.sin(2 * np.pi * f * 1.011 * k) * np.exp(-k * 2.4)
             + 0.35 * np.sin(2 * np.pi * f * 2.76 * k) * np.exp(-k * 9)) * env(len(k), 0.003, 0.2)
        j = int(at * SR)
        m = min(len(x), len(out) - j)
        out[j:j + m] += x[:m]
        at += beat
        beat *= 1.09
        if at > 3.3:
            break
    t = secs(d)
    speed = 1 + 0.02 * np.sin(2 * np.pi * 0.8 * t) - 0.09 * np.clip((t - 1.8) / 1.8, 0, 1) ** 2
    out = np.interp(np.cumsum(speed) / SR, t, out)
    return shape(out, both(highpass(350), lowpass(3800, 3)), 0.5) * env(len(out), 0.002, 0.3)


def scare_laugh():
    """A small high laugh, not quite a child's, from behind."""
    d = 2.2
    n = int(d * SR)
    out = np.zeros(n)
    at = 0.08
    for i in range(7):
        length = 0.11 + 0.012 * i
        k = secs(length)
        f0 = (720 - 38 * i) * (1 + 0.09 * np.exp(-k * 25)) * (1 + 0.02 * np.sin(2 * np.pi * 11 * k))
        ph = 2 * np.pi * np.cumsum(f0) / SR
        x = sum(np.sin(h * ph) * peaks((900, 200, 1), (1500, 300, 0.7), (2900, 600, 0.3))(h * f0) for h in range(1, 8))
        x = x + shape(noise(length), highpass(1500), 0.02)[:len(k)] * 0.08
        j = int(at * SR)
        out[j:j + len(k)] += x * env(len(k), 0.015, length * 0.6) * (1 - i * 0.07)
        at += length + 0.05 + 0.014 * i
    out = shape(out, both(highpass(300), lowpass(3000, 2)), 0.2)[:n]
    tail = convolve(out[None].repeat(2, 0), impulse(0.9, 1.0, 0.5, 17, 0.025), circular=False)[0, :n]
    return (norm(out) * 0.8 + norm(tail) * 0.45) * env(n, 0.002, 0.25)


def scare_breath():
    return breath(1.15, 1.7, 23)[0]


def scare_creak():
    """Forward and back, once: it ends in quiet so that it can go round."""
    out = np.zeros(int(2.1 * SR))
    for at, d, gain in ((0.1, 0.75, 1.0), (1.15, 0.65, 0.7)):
        x = creak(d)
        i = int(at * SR)
        out[i:i + len(x)] += x * gain
    return out


def scare_knock():
    out = np.zeros(int(2.7 * SR))
    for i, at in enumerate((0.02, 0.92, 1.86)):
        x = knock(500 + i)
        j = int(at * SR)
        out[j:j + len(x)] += x
    tail = convolve(out[None].repeat(2, 0), impulse(0.8, 0.9, 0.4, 11, 0.012), circular=False)[0, :len(out)]
    return out + tail * 0.2


def scare_heart():
    return np.pad(heartbeat([(0.0, 0.7), (0.92, 0.85), (1.76, 1.0), (2.54, 1.0)]), (200, 200))


def scare_whisper():
    """Said backwards."""
    x = whisper(2.5, 53)[::-1]
    tail = convolve(x[None].repeat(2, 0), impulse(0.7, 0.8, 0.5, 29, 0.01), circular=False)[0, :len(x)]
    return (x + norm(tail) * 0.25) * env(len(x), 0.05, 0.05)


def scare_scream():
    """Not hers: lower, torn, falling instead of rising."""
    d = 1.15
    t = secs(d)
    base = points(t, (0, 980), (0.04, 640), (0.2, 720), (0.45, 520), (0.8, 430), (d, 230))
    shout = points(t, (0, 0), (0.008, 1), (0.6, 0.95), (0.95, 0.6), (d, 0))
    x = sum(voice(base * m, seed) * g for seed, m, g in ((404, 1.0, 1.0), (505, 1.414, 0.6), (606, 0.497, 0.8)))
    gargle = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * np.cumsum(23 + 9 * smooth_noise(len(t), 7)) / SR))
    x = np.tanh(norm(x * shout * gargle) * 2.2) + norm(shape(noise(d), both(highpass(1500), lowpass(5200, 3)), 0.1)) * shout * 0.25
    return x * env(len(t), 0.002, 0.2)


# name: (sound, LUFS of its loudest moment)
SCARES = {'scratch': (scare_scratch, -16), 'crack': (scare_crack, -15), 'box': (scare_box, -17), 'laugh': (scare_laugh, -16),
          'breath': (scare_breath, -16), 'creak': (scare_creak, -18), 'knock': (scare_knock, -15), 'heart': (scare_heart, -17),
          'whisper': (scare_whisper, -17), 'scream': (scare_scream, -10)}


def scares(tmp):
    for name, (make, target) in SCARES.items():
        x, _ = master(make()[None], 1, target, -4.0, tmp)
        path = encode(x, 'scare-' + name, 56, tmp)
        i, m, s, peak = measure(path)
        print('%-14s %5.2f s %6d bytes  M max %.1f LUFS  peak %.2f dBFS' % ('scare-' + name, x.shape[1] / SR, os.path.getsize(path), m, peak))


# ---- Loudness and files --------------------------------------------------------------------------
def write_wav(path, x):
    pcm = (np.clip(x, -1, 1).T * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').reshape(-1, 2).T.astype(float)


def measure(path):
    """Integrated, loudest momentary and short-term (LUFS), and sample peak (dBFS)."""
    log = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'apad=pad_dur=3,ebur128=peak=sample', '-f', 'null', '-'],
                         capture_output=True, text=True, check=True).stderr
    integrated = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1])
    m = max(float(v) for v in re.findall(r'M:\s*(-?[\d.]+)', log))
    s = max(float(v) for v in re.findall(r'S:\s*(-?[\d.]+)', log))
    peak = 20 * np.log10(np.max(np.abs(decode(path))) + 1e-12)
    return integrated, m, s, peak


def limit(x, ceiling_db):
    """Leave everything under 60% of the ceiling alone and bend what is above, so nothing passes it."""
    c = 10 ** (ceiling_db / 20)
    knee = 0.6 * c
    a = np.abs(x)
    over = knee + (c - knee) * np.tanh((a - knee) / (c - knee))
    return np.where(a > knee, np.sign(x) * over, x)


def master(x, key, target, ceiling, tmp):
    """Gain x until measure(...)[key] meets the target, limiting peaks on the way."""
    gain = 1.0
    path = os.path.join(tmp, 'm.wav')
    for _ in range(5):
        y = limit(x * gain, ceiling)
        write_wav(path, y)
        gain *= 10 ** ((target - measure(path)[key]) / 20)
    return limit(x * gain, ceiling), gain


def encode(x, name, kbps, tmp):
    wav = os.path.join(tmp, name + '.wav')
    write_wav(wav, x)
    out = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame',
                    '-b:a', str(kbps) + 'k', '-compression_level', '0', out], check=True)
    return out


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--preview', help='folder for WAVs, spectrograms and a 60 s preview')
    args.add_argument('--times', type=float, nargs='*', default=[10.09, 14.73, 40.01, 44.71],
                      help='preview: near and lunge starts, as "near lunge near lunge ..." start times')
    a = args.parse_args()
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        bed, layers = compose_bed()
        bed, gain = master(bed, 0, -24.0, -9.0, tmp)
        pad = int(PAD * SR)
        filed = np.concatenate([bed[:, -pad:], bed, bed[:, :pad]], axis=1)
        near, _ = master(ghost_near(), 0, -20.0, -6.0, tmp)
        lunge, _ = master(ghost_lunge(), 2, -11.2, -5.8, tmp)
        for name, x, kbps in (('horror-bed', filed, 80), ('ghost-near', near, 96), ('ghost-lunge', lunge, 128)):
            path = encode(x, name, kbps, tmp)
            i, m, s, peak = measure(path)
            print('%-12s %6.2f s %7d bytes  I %.1f  M max %.1f  S max %.1f LUFS  peak %.2f dBFS  DC %.5f'
                  % (name, x.shape[1] / SR, os.path.getsize(path), i, m, s, peak, np.abs(decode(path).mean(axis=1)).max()))
        scares(tmp)
        if a.preview:
            preview(a.preview, bed, {k: v * gain for k, v in layers.items()}, a.times)


def preview(folder, bed, layers, times):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    os.makedirs(folder, exist_ok=True)
    decoded = {name: decode(os.path.join(OUT, name + '.mp3')) for name in ('horror-bed', 'ghost-near', 'ghost-lunge')}
    for name, x in decoded.items():
        write_wav(os.path.join(folder, name + '.wav'), x)
        subprocess.run(['cp', os.path.join(OUT, name + '.mp3'), folder], check=True)
        fig, ax = plt.subplots(2, 1, figsize=(18 if name == 'horror-bed' else 10, 8), sharex=True, gridspec_kw={'height_ratios': [3, 1]})
        mono = x.mean(axis=0)
        ax[0].specgram(mono + 1e-9, NFFT=4096 if name == 'horror-bed' else 1024, Fs=SR, noverlap=2048 if name == 'horror-bed' else 768, vmin=-130, vmax=-40, cmap='magma')
        ax[0].set_yscale('symlog', linthresh=200)
        ax[0].set_ylim(20, 12000)
        ax[0].set_title(name)
        ax[1].plot(np.arange(len(mono)) / SR, x[0], lw=0.3)
        ax[1].plot(np.arange(len(mono)) / SR, -np.abs(x[1]), lw=0.3)
        ax[1].set_xlabel('s')
        plt.tight_layout()
        plt.savefig(os.path.join(folder, name + '.png'), dpi=90)
        plt.close()
    # Each layer's level over the loop.
    step = SR // 4
    fig, ax = plt.subplots(len(layers), 1, figsize=(18, 14), sharex=True)
    for a_, (name, x) in zip(ax, layers.items()):
        rms = [20 * np.log10(np.sqrt(np.mean(x[:, i:i + step] ** 2)) + 1e-9) for i in range(0, N - step + 1, step)]
        a_.plot(np.arange(len(rms)) / 4, rms)
        a_.set_ylim(-75, -10)
        a_.set_ylabel(name)
        a_.grid(alpha=0.3)
    ax[-1].set_xticks(range(0, int(LOOP) + 1, 2))
    plt.tight_layout()
    plt.savefig(os.path.join(folder, 'layers.png'), dpi=80)
    plt.close()
    # The loop seam, as the game plays it: the last and first 50 ms joined.
    d = decoded['horror-bed']
    start, end = int(PAD * SR), int((PAD + LOOP) * SR)
    joined = np.concatenate([d[:, end - 4410:end], d[:, start:start + 4410]], axis=1)
    inside = np.abs(np.diff(d[:, start:end], axis=1))
    print('seam: step at the join %.5f (99.9th percentile of steps inside %.5f); decoded samples %.0f ms either side differ by rms %.5f'
          % (np.abs(joined[:, 4410] - joined[:, 4409]).max(), np.percentile(inside, 99.9), 100,
             np.sqrt(np.mean((d[:, start:start + 4410] - d[:, end:end + 4410]) ** 2))))
    fig, ax = plt.subplots(2, 1, figsize=(12, 6))
    ax[0].plot((np.arange(8820) - 4410) / SR, joined[0], lw=0.5)
    ax[0].axvline(0, color='r', lw=0.5)
    around = np.concatenate([d[:, end - SR:end], d[:, start:start + SR]], axis=1).mean(axis=0)
    ax[1].specgram(around + 1e-9, NFFT=1024, Fs=SR, noverlap=768, vmin=-130, vmax=-40)
    ax[1].set_ylim(0, 6000)
    plt.savefig(os.path.join(folder, 'seam.png'), dpi=90)
    plt.close()
    # Sixty seconds of a stage as the player hears it, at the game's output gain (0.76).
    length = 60 * SR
    idx = start + np.arange(length) % (end - start)
    mix = d[:, idx] * np.clip(np.arange(length) / (2 * SR), 0, 1)
    duck = np.ones(length)
    t = np.arange(length) / SR
    nears, lunges = times[0::2], times[1::2]
    for at in lunges:
        duck *= np.interp(t, [0, at - 0.09, at - 0.075, at, at + 1.4], [1, 1, 0, 0, 0])
        after = t >= at + 1.4
        duck[t >= at] = 0
        duck[after] = 1 - np.exp(-(t[after] - at - 1.4) / 0.5)
    mix *= duck
    for name, starts in (('ghost-near', nears), ('ghost-lunge', lunges)):
        x = decoded[name]
        first = max(0, np.argmax(np.abs(x).max(axis=0) > 0.01) - int(0.002 * SR))
        for at in starts:
            i = int(at * SR)
            m = min(x.shape[1] - first, length - i)
            mix[:, i:i + m] += x[:, first:first + m]
    mix = np.clip(mix * 0.76, -1, 1)
    path = os.path.join(folder, 'preview.wav')
    write_wav(path, mix)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-c:a', 'libmp3lame', '-b:a', '160k', os.path.join(folder, 'preview.mp3')], check=True)
    i, m, s, peak = measure(path)
    print('preview: I %.1f  M max %.1f  S max %.1f LUFS  peak %.2f dBFS  near %s lunge %s' % (i, m, s, peak, nears, lunges))
    plt.figure(figsize=(18, 5))
    plt.specgram(mix.mean(axis=0) + 1e-9, NFFT=2048, Fs=SR, noverlap=1024, vmin=-130, vmax=-40, cmap='magma')
    plt.yscale('symlog', linthresh=200)
    plt.ylim(20, 12000)
    plt.title('preview: the stage as played')
    plt.tight_layout()
    plt.savefig(os.path.join(folder, 'preview.png'), dpi=90)
    plt.close()


if __name__ == '__main__':
    main()
