# @audio/defeedback

> Adaptive feedback (howling) suppression — live-sound AFS class, **zero-latency direct path**.

| Package | What |
|---|---|
| `@audio/defeedback-analyzer` | spectral peaks + PNPR/PHPR howl criteria, parabolic freqs, relational harmonic gate (Waterschoot & Moonen 2011) |
| `@audio/defeedback-tracker` | tells a howl from a note: a bare tone whose level runs on a straight line in dB; `live`, by what its cut does |
| `@audio/defeedback-notchbank` | ≤12 pooled narrow IIR cuts, click-free coefficient morphing, deepen-on-redeploy, let go once the howl is gone |

The umbrella exports a streaming factory: `defeedback({fs, strength}) → {process(chunk), notches()}`. The audio path is pure IIR notches (0 samples latency); detection runs on the **input** in parallel: a loop its notch has broken dies away there, one still growing deepens its notch. Its `cfg`, `[Q, dB cut per deploy, notches in use]`, may change between calls (process reads it each call): a new Q morphs every notch to its new shape over the bank's ramp, a new cut applies to the deploys after it, and slots past the count in use morph flat and go; the `audio.js` processor's `Q`, `strength` and `notches` are live so. While it runs it allocates one number (16 bytes) each time it cuts, and nothing else.

**In a live loop, turn `live` on**: `defeedback({ fs, live: true })`, for a mic that hears its own loudspeaker. By its sound alone a pure, steady note is no different from a howl; the room tells them apart. `live` cuts a tone in doubt for a moment: if the mic then hears less of it, the loop made it and the cut stays; if not, it was a note, and the cut is taken back. Leave it off for a recording, where no cut has an effect to hear.

| Option | Default | |
|---|---|---|
| `live` | `false` | the sound comes back through a loudspeaker: check each cut by its effect |
| `strength` | `1` | 0..1, scales the cut |
| `maxNotches` | `12` | notches at most |
| `Q` | `30` | notch sharpness |
| `hold` | `5` | s, a cut stays after its howl was last heard, doubled each time the howl returns |
| `lift` | `1` | dB/s, it then lets go |

What it costs and what it leaves, measured: 35 recordings (32 of instruments, voices and piano, 3 synthetic) with no loop, as the share of 50 ms frames that lose over 3 dB; and 18 simulated loops (6 rooms, 3 sources each) at each gain past the point where they howl, as the share of the time they howl 10 dB over the source.

| | `live` | off |
|---|---|---|
| frames losing over 3 dB, median and worst recording | 2 %, 7 % | 0 %, 34 % |
| howling at 1 dB past stable | 1 % | 8 % |
| at 2 dB | 2 % | 8 % |
| at 3 dB | 11 % | 31 % |

`live` off takes a note for a howl when it is pure and swells or holds evenly: of the 35 it cut one, a very soft bass clarinet. 12 ideal notches buy 3 to 7 dB in these rooms; at 6 dB past stable nothing here holds the loop.

Verified by tests: a growing howl over music is suppressed ≥12 dB while the music stays ±1 dB; harmonic-rich tones deploy zero notches; and a **closed electro-acoustic loop simulation** (resonant room, loop gain > 1) runs away without the suppressor and stays bounded with it inline.

Design notes: detection must catch the howl pre-saturation (a clipped howl grows harmonics and reads as musical — same physics limits every AFS). Alpha Labs DeFeedback-class ML suppression (speech-trained model) is a different lane — see `@audio/neural`.
