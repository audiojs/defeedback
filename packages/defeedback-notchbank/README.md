# @audio/defeedback-notchbank [![npm](https://img.shields.io/npm/v/@audio/defeedback-notchbank)](https://www.npmjs.com/package/@audio/defeedback-notchbank) [![MIT](https://img.shields.io/badge/MIT-%E0%A5%90-white)](https://github.com/krishnized/license)

Adaptive notch bank — pooled narrow IIR cuts, click-free coefficient morphing, deepen-on-redeploy

```
npm install @audio/defeedback-notchbank
```

```js
import notchbank from '@audio/defeedback-notchbank'
```

A pool of narrow peaking-EQ cuts sitting directly in the signal path — pure IIR, **zero added latency**. `deploy(freq)` activates a free slot at that frequency (or, if the pool is full, takes the one whose howl was last heard the longest ago); a repeated `deploy` within half the width of a notch deepens that notch instead of adding a new one (residual howl still growing → cut harder, down to `maxDepth`). Coefficients morph linearly over `ramp` samples on every deploy, so cuts fade in/deepen without clicks.

Call `tick(secs)` as time passes and a cut lets go: `hold` seconds after its last `deploy` it lifts at `lift` dB/s and frees its slot. A howl that returns once its cut has begun to lift doubles that slot's hold (up to 10 minutes), so a notch the loop needs stays. Without `tick` every cut stays. `deploy(freq, true)` is a probe, cut for 0.3 s only; `undo(freq)` takes back what the last `deploy` there cut.

```js
let notches = notchbank({ fs: 48000, size: 12, Q: 30, depth: -9 })

notches.deploy(2340)              // cut a howl at 2340 Hz
let out = notches.process(chunk)  // apply the active cuts, in place
notches.notches()                 // → [{ freq, gain }, ...] currently active
```

| Param | Default | |
|---|---|---|
| `fs` | `44100` | Hz |
| `size` | `12` | pooled notch slots |
| `Q` | `30` | notch Q (sharpness; `q` still accepted) |
| `depth` | `-9` | dB cut per `deploy` call |
| `maxDepth` | `-24` | dB, deepest a single notch can reach |
| `ramp` | `256` | samples, coefficient morph length |
| `hold` | `5` | s, how long a cut stays after its last `deploy` |
| `lift` | `1` | dB/s, how fast it then lets go |
| `slots` | `size` | slots made, the most `cfg[2]` may put in use |

Returns `{ process(chunk): chunk, run(chunk, from, to), deploy(freq, probe?): void, undo(freq), tick(secs), notches(): Array<{freq, gain}>, cfg, retune() }`. `process` mutates and returns `chunk` in place; `run` applies the cuts to a range of it. `cfg` is `[Q, depth, slots in use]`: changed between calls, `retune()` morphs every active notch to its new Q and lets slots past the count go flat; a new depth applies to the next deploys. Each slot lives in typed arrays: nothing is allocated while it runs, and one number (16 bytes) at each deploy.

**Use when:** the direct audio path of an AFS chain — pair with [`@audio/defeedback-analyzer`](https://github.com/audiojs/defeedback-analyzer) + [`@audio/defeedback-tracker`](https://github.com/audiojs/defeedback-tracker) to decide *when* to `deploy`.<br>
**Not for:** detection — this module only applies cuts, it has no howl criteria of its own.

---

Part of [@audio/defeedback](https://github.com/audiojs/defeedback) — the defeedback family umbrella.

MIT © [audiojs](https://github.com/audiojs)
