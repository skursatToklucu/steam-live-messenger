#!/usr/bin/env python3
"""
Synthesize the Steam Live Messenger sound pack and embed it for Millennium.

Every sound (sign-in, message, notification, nudge) is generated here from
sine/FM/noise primitives: original work by the project, released under
CC0 1.0. No samples, recordings, AI-generated audio or Microsoft audio are
used, and none are recreated note-for-note.

Outputs:
  assets/sounds/<name>.wav              16-bit mono 22.05 kHz (source of truth)
  scripts/generated/sounds.js           data: URIs (Millennium's theme server
                                        does not serve audio MIME types)

Run:  python tools/build-sounds.py      (standard library only)
"""
import base64
import io
import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050
ROOT = Path(__file__).resolve().parent.parent
SND = ROOT / "assets" / "sounds"
GEN = ROOT / "scripts" / "generated" / "sounds.js"


def env_adsr(t, attack, decay_tau):
    if t < attack:
        return t / attack
    return math.exp(-(t - attack) / decay_tau)


def bell(freq, dur, amp=0.5, tau=0.35, attack=0.004, bright=0.35):
    """Soft glassy bell: a few inharmonic partials with exponential decay."""
    n = int(dur * RATE)
    partials = [(1.0, 1.0), (2.01, bright), (3.02, bright * 0.45), (4.17, bright * 0.18)]
    out = []
    for i in range(n):
        t = i / RATE
        e = env_adsr(t, attack, tau)
        s = sum(a * math.sin(2 * math.pi * freq * m * t) * math.exp(-t * (m - 1) * 1.8) for m, a in partials)
        out.append(amp * e * s / 1.6)
    return out


def fm_blip(freq, dur, amp=0.45, index=1.6, ratio=2.0, tau=0.09):
    n = int(dur * RATE)
    out = []
    for i in range(n):
        t = i / RATE
        e = env_adsr(t, 0.003, tau)
        mod = index * e * math.sin(2 * math.pi * freq * ratio * t)
        out.append(amp * e * math.sin(2 * math.pi * freq * t + mod))
    return out


def mix(length_s, *events):
    """events: (start_seconds, samples)"""
    buf = [0.0] * int(length_s * RATE)
    for start, samples in events:
        o = int(start * RATE)
        for i, v in enumerate(samples):
            if o + i < len(buf):
                buf[o + i] += v
    peak = max(1e-9, max(abs(v) for v in buf))
    scale = min(1.0, 0.89 / peak)
    # short fade-out to avoid clicks
    fade = int(0.01 * RATE)
    for i in range(fade):
        buf[-1 - i] *= i / fade
    return [v * scale for v in buf]


def sound_online():
    # Rising major-sixth "hello" on two bells (G5 -> E6), airy tail.
    return mix(1.0, (0.0, bell(783.99, 0.9, 0.55, tau=0.32)), (0.13, bell(1318.51, 0.85, 0.5, tau=0.38)))


def sound_message():
    # Quick FM "pop-pip" (A5 -> D6), short and unobtrusive.
    return mix(0.42, (0.0, fm_blip(880.0, 0.22, 0.5)), (0.085, fm_blip(1174.66, 0.3, 0.42, index=1.2)))


def sound_notify():
    # Single soft bell (C6) with a faint fifth.
    return mix(0.8, (0.0, bell(1046.5, 0.78, 0.5, tau=0.3)), (0.0, bell(1567.98, 0.5, 0.12, tau=0.18)))


def rattle_hit(amp, partials, tau=0.011, noise=0.18, rng=None):
    """One tap of a small plastic toy: a few inharmonic modes plus a puff of
    band-limited noise, all dying away in ~40 ms."""
    n = int(0.05 * RATE)
    out = []
    lp = hp_prev = 0.0
    phases = [rng.uniform(0, 2 * math.pi) for _ in partials]
    for i in range(n):
        t = i / RATE
        e = min(1.0, t / 0.0015) * math.exp(-t / tau)
        s = sum(a * math.sin(2 * math.pi * f * t + p) for (f, a), p in zip(partials, phases))
        # crude band-pass (one-pole low-pass minus its own slower copy)
        lp += 0.35 * (rng.uniform(-1, 1) - lp)
        band = lp - hp_prev
        hp_prev += 0.08 * (lp - hp_prev)
        out.append(amp * e * (s + noise * band))
    return out


def sound_nudge():
    # A quick, friendly desk-toy shake: ~24 taps a second that swell and fade
    # over ~0.4 s, rocking back and forth (~9 Hz), over a soft falling "boing"
    # (330 -> 250 Hz). Energy sits in the 250-1000 Hz range, like a small
    # object rattling on a desk rather than a buzzer.
    rng = random.Random(2009)
    dur = 0.62
    events = []
    t = 0.0
    k = 0
    while t < 0.42:
        # Alternate two slightly different "sides" of the toy for the rattle.
        base = 470 if k % 2 == 0 else 545
        partials = [(base, 1.0), (base * 1.47, 0.55), (base * 2.13, 0.3), (base * 0.62, 0.45)]
        swell = min(1.0, t / 0.03) * (1.0 if t < 0.26 else math.exp(-(t - 0.26) / 0.07))
        rock = 0.72 + 0.28 * math.sin(2 * math.pi * 9 * t)
        amp = 0.42 * swell * rock * rng.uniform(0.8, 1.15)
        events.append((t + rng.uniform(-0.003, 0.003) if t > 0 else 0.0, rattle_hit(amp, partials, rng=rng)))
        t += 1 / 24
        k += 1
    n = int(dur * RATE)
    boing = []
    for i in range(n):
        tt = i / RATE
        f = 250 + 80 * math.exp(-tt / 0.18) + 6 * math.sin(2 * math.pi * 9 * tt)
        e = min(1.0, tt / 0.012) * math.exp(-tt / 0.16)
        boing.append(0.2 * e * math.sin(2 * math.pi * f * tt))
    return mix(dur, (0.0, boing), *events)


SOUNDS = {
    "online": sound_online,
    "message": sound_message,
    "notify": sound_notify,
    "nudge": sound_nudge,
}


def to_wav(samples):
    bio = io.BytesIO()
    with wave.open(bio, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in samples))
    return bio.getvalue()


def main():
    SND.mkdir(parents=True, exist_ok=True)
    GEN.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "// GENERATED by tools/build-sounds.py — do not edit by hand.",
        "// Source WAVs: assets/sounds/. All sounds are original, synthesized here, CC0 1.0.",
        "export const SOUNDS = {",
    ]
    for name, fn in SOUNDS.items():
        data = to_wav(fn())
        (SND / f"{name}.wav").write_bytes(data)
        lines.append(f"\t{name}: 'data:audio/wav;base64,{base64.b64encode(data).decode()}',")
        print(f"{name}.wav  {len(data) / 1024:.1f} KiB")
    lines.append("};\n")
    GEN.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {GEN.relative_to(ROOT)} ({GEN.stat().st_size / 1024:.1f} KiB)")


if __name__ == "__main__":
    main()
