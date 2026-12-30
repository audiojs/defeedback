# @audio/defeedback-tracker [![npm](https://img.shields.io/npm/v/@audio/defeedback-tracker)](https://www.npmjs.com/package/@audio/defeedback-tracker) [![MIT](https://img.shields.io/badge/MIT-%E0%A5%90-white)](https://github.com/krishnized/license)

Howl trajectory tracking: tells a howl from a note by its level's line, or live by what its cut does

```
npm install @audio/defeedback-tracker
```

```js
import tracker from '@audio/defeedback-tracker'
```

Stateful factory that turns per-frame [`@audio/defeedback-analyzer`](https://github.com/audiojs/defeedback-analyzer) candidates into confirmed howls. A howl is a bare tone (`pnpr`, `phpr`) whose level runs on a straight line in dB: a loop past its stable gain multiplies its sound by the same factor each time round, and a limiter then holds it level. A note swells, wavers or dies away. These are the PHPR, PNPR and IMSD criteria of van Waterschoot & Moonen ([JAES 58(11), 2010](https://ftp.esat.kuleuven.be/pub/sista/vanwaterschoot/reports/09-207.pdf)), who found the three together to have the fewest false alarms.

```js
let t = tracker()

let howls = t.update(candidates)   // candidates from defeedback-analyzer, one call per hop
// → [{ freq, level, probe }, ...] tones that grow or hold as a howl does

t.reset()                            // clear all tracked trajectories
```

A pure note held or swelled that evenly passes for a howl. With `live`, for a loop whose reported tones are cut, the next levels tell: a tone that does not fall was a note, listed by `notes()` after that `update` for its cut to be taken back, and let be for the next half minute. Tones in doubt are reported with `probe: true`, to be cut for a moment only; one that falls at its probe and comes back after it is a howl.

| Param | Default | |
|---|---|---|
| `minFrames` | `4` | frames in a row before a track may report |
| `pnpr` | `15` | dB, min peak-to-neighbor-power ratio to admit a candidate |
| `phpr` | `23` | dB, min peak-to-harmonic-power ratio of a bare tone |
| `freqTol` | `0.02` | relative frequency tolerance for matching a candidate to an existing track |
| `growth` | `-0.03` | dB/frame, the least trend of a level tone: one that falls faster is a note dying away |
| `live` | `false` | what is reported is cut in the loop: tell howls from notes by whether they fall |

Returns `{ update(candidates): Array<{freq, level, probe}>, notes(): Array<freq>, reset(): void }`. A track is dropped after being unseen for more than 2 updates; one reported starts its evidence anew.

**Use when:** deciding *when* to deploy a notch — feed confirmed howls to [`@audio/defeedback-notchbank`](https://github.com/audiojs/defeedback-notchbank)`.deploy(freq, probe)`.<br>
**Not for:** spectral peak detection itself — use `defeedback-analyzer`.

---

Part of [@audio/defeedback](https://github.com/audiojs/defeedback) — the defeedback family umbrella.

MIT © [audiojs](https://github.com/audiojs)
