"""Composes public/matrix/audio/energy.mp3: 30 seconds to move to, written for this page.

    python3 scripts/matrix/energy.py public/matrix/audio/energy.mp3

Sixteen bars at 128 beats a minute, which is 30 seconds exactly. Needs numpy and ffmpeg.
"""
import subprocess
import sys

import numpy as np

RATE, BPM, BARS = 48_000, 128, 16
BEAT = 60 / BPM
TOTAL = int(RATE * BARS * 4 * BEAT)
rng = np.random.default_rng(7)
left, right = np.zeros(TOTAL + RATE), np.zeros(TOTAL + RATE)


def put(sound, at, gain=1.0, pan=0.0):
    i = int(at * RATE)
    n = min(len(sound), len(left) - i)
    left[i : i + n] += sound[:n] * gain * np.cos((pan + 1) * np.pi / 4) * 1.414
    right[i : i + n] += sound[:n] * gain * np.sin((pan + 1) * np.pi / 4) * 1.414


def time(seconds):
    return np.arange(int(seconds * RATE)) / RATE


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def saw(freq, t, voices=5, spread=0.006, partials=18):
    out = np.zeros_like(t)
    for v in range(voices):
        f = freq * (1 + spread * (v - voices // 2) / max(1, voices // 2))
        phase = rng.random() * 2 * np.pi
        for k in range(1, partials + 1):
            if f * k < 9000:
                out += np.sin(2 * np.pi * f * k * t + phase * k) / k**1.25
    return out / voices


def soft(x, width):
    return np.convolve(x, np.hanning(width) / np.hanning(width).sum(), "same")


t = time(0.34)
kick = np.sin(2 * np.pi * (48 * t + 9.5 * (1 - np.exp(-t * 34)))) * np.exp(-t * 11)
t = time(0.2)
noise = rng.standard_normal(len(t))
clap = (noise - soft(noise, 64)) * np.exp(-t * 24) * (1 + np.exp(-(((t - 0.012) / 0.004) ** 2)))
t = time(0.06)
noise = rng.standard_normal(len(t))
hat = (noise - soft(noise, 10)) * np.exp(-t * 85)

# F, G, A minor, C: it climbs, then opens out.
chords = [(41, [60, 65, 69, 72]), (43, [62, 67, 71, 74]), (45, [64, 69, 72, 76]), (48, [64, 67, 72, 79])]
pump = np.ones(TOTAL + RATE)
for beat in range(BARS * 4):
    i = int(beat * BEAT * RATE)
    dip = time(BEAT)
    pump[i : i + len(dip)] = np.minimum(1, 0.25 + 0.75 * (dip / (BEAT * 0.62)) ** 1.4)

music_l, music_r = np.zeros(TOTAL + RATE), np.zeros(TOTAL + RATE)
for bar in range(BARS):
    start = bar * 4 * BEAT
    root, notes = chords[bar % 4]
    lift = min(1, 0.45 + bar / 12)
    # The chord, wide and sustained.
    t = time(4 * BEAT)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (4 * BEAT - t) / 0.05)
    for n, note in enumerate(notes):
        tone = saw(hz(note), t, partials=int(5 + 11 * lift)) * env * 0.085 * lift
        i = int(start * RATE)
        pan = (n - 1.5) / 2.2
        music_l[i : i + len(t)] += tone * (1 - max(0, pan))
        music_r[i : i + len(t)] += tone * (1 + min(0, pan))
    # Bass on the off beats.
    for half in range(8):
        t = time(BEAT / 2)
        tone = saw(hz(root), t, voices=1, partials=7) * np.exp(-t * 5) * np.minimum(1, t / 0.004)
        put(tone, start + half * BEAT / 2, 0.34 if half % 2 else 0.14)
    # A bright arpeggio from the fifth bar.
    if bar >= 4:
        for step in range(16):
            t = time(0.24)
            note = notes[[0, 2, 1, 3, 2, 3, 1, 2][step % 8]] + 12
            pluck = (np.sin(2 * np.pi * hz(note) * t) + 0.35 * np.sin(4 * np.pi * hz(note) * t)) * np.exp(-t * 15)
            put(pluck, start + step * BEAT / 4, 0.12 * lift, np.sin(step * 1.3) * 0.6)
            put(pluck, start + step * BEAT / 4 + BEAT * 0.75, 0.045 * lift, -np.sin(step * 1.3) * 0.8)
    for beat in range(4):
        at = start + beat * BEAT
        last = bar in (7, 15) and beat == 3
        if not (bar == 7 and beat >= 2):
            put(kick, at, 0.82)
        if bar >= 2:
            put(hat, at + BEAT / 2, 0.2, 0.25)
        if bar >= 8:
            put(hat, at + BEAT / 4, 0.08, -0.3)
            put(hat, at + 3 * BEAT / 4, 0.1, -0.3)
        if bar >= 4 and beat % 2:
            put(clap, at, 0.27)
        if last:
            for roll in range(4):
                put(clap, at + roll * BEAT / 4, 0.1 + roll * 0.04)

left += music_l * pump
right += music_r * pump
mix = np.stack([left, right])[:, :TOTAL]
fade = np.ones(TOTAL)
n = int(RATE * 0.9)
fade[-n:] = np.cos(np.linspace(0, np.pi / 2, n)) ** 1.5
mix = np.tanh(mix * fade * 1.25) * 0.56
pcm = (np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes()
subprocess.run(
    ["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "-", "-map_metadata", "-1", "-b:a", "160k", sys.argv[1]],
    input=pcm,
    check=True,
)
