// Howl trajectory tracking: a candidate becomes a confirmed howl when it is a bare narrow sinusoid (PNPR + PHPR gates)
// whose level runs on a straight line in dB, up or level. A loop past its stable gain multiplies its sound by the same
// factor each time round, so a howl grows exponentially, and a limiter holds it still; a played note swells, wavers or
// dies away. The three together are van Waterschoot & Moonen's PHPR & PNPR & IMSD (interframe magnitude slope deviation;
// here the deviation from the fitted line), the criterion with the fewest false alarms of those they compare: 3 % at
// 95 % detection, 15 % without the slope ("Comparative Evaluation of Howling Detection Criteria in Notch-Filter-Based
// Howling Suppression", JAES 58(11), 2010, Table 2; the PHPR threshold is theirs).
// Stateful factory: feed analyzer candidates per hop.

// the levels a track keeps, the longest line fitted; the least rise (dB) that is one
const KEEP = 16, RISE = 0.5
// live: a tone this loud (dB) held this many frames, wavering no more than this (dB), is worth a probe; a pitch (within
// a quarter of a semitone) found a note is probed again only this much louder (dB) or this many updates later (half a minute at
// the umbrella's hop), and sooner (4 s) if it holds as level as a howl under a limiter: a second howl may have held it up
// when it was cut. So many notes are remembered
const LOUD = -40, HELD = 8, WAVER = 1, NEAR = 0.015, OVER = 6, FORGET = 1400, AGAIN = 170, NOTES = 32
// live: the frames after a cut that tell, the first of them wholly after it; the fall (dB) that proves a probed tone a
// howl; and the least fall of a tone taken for a howl by its line, for a note does not fall at all
const TOLD = 3, FELL = 6, LEAST = 1
// live: a tone that fell at a probe and is back within so many updates (1 s) of it, the cut let go, is a howl: it goes and
// comes as the loop is broken and closed
const BACK = 43

/**
 * @param {object} opts — { minFrames=4 (frames in a row before a track may report), pnpr=15 (dB), phpr=23 (dB),
 *   freqTol=0.02 (relative), growth=-0.03 (dB/frame, the least trend: a tone falling faster is a note dying away),
 *   live=false (what is reported is cut in the loop, and the next levels show it: tell howls from notes by whether they
 *   fall, and report as probes the tones that only a cut can tell) }
 * @returns {{ update(candidates): Array<{freq, level, probe}>, notes(): Array<freq>, reset() }}
 */
export default function tracker (opts) {
	let T = tracks(opts), c = { n: 0, freq: null, level: null, pnpr: null, phpr: null }
	return {
		update (candidates) {
			let n = candidates.length
			c.n = n
			c.freq = Float64Array.from(candidates, x => x.freq); c.level = Float64Array.from(candidates, x => x.level)
			c.pnpr = Float64Array.from(candidates, x => x.pnpr); c.phpr = Float64Array.from(candidates, x => x.phpr)
			if (T.n + n > T.freq.length) T = grown(T, T.n + n)
			updateInto(T, c)
			let out = []
			for (let j = 0; j < T.h; j++) out.push({ freq: T.hf[j], level: T.hl[j], probe: !!T.hp[j] })
			return out
		},
		notes: () => Array.from(T.rf.subarray(0, T.r)),
		reset () { forget(T) },
	}
}

/**
 * The tracks in typed arrays, room for `cap` (a track lives while it is seen in one of its last three updates, so a
 * tracker fed m candidates an update holds 4m at most), so that `updateInto` allocates nothing. `n` tracks, each at its
 * index: `freq`; `past`, its last 16 levels, the newest last; `count`, the frames in a row it was seen, and `bare`, seen
 * as a bare sinusoid, since it began or was last reported; `missed`; `cut`, 1 a howl, 2 on probe, 3 a howl by its
 * line, its fall awaited; `at`, its level when cut. The last update's howls, `h` of them: `hf` (Hz), `hl` (dB), `hp` (1: a probe), and those that proved
 * notes, their cuts to be taken back, `r` of them: `rf` (Hz). `cfg` = [minFrames, pnpr, phpr, freqTol, growth, live].
 */
export function tracks ({ minFrames = 4, pnpr = 15, phpr = 23, freqTol = 0.02, growth = -0.03, live = false } = {}, cap = 64) {
	return {
		n: 0, cfg: Float64Array.of(minFrames, pnpr, phpr, freqTol, growth, live ? 1 : 0),
		freq: new Float64Array(cap), past: new Float64Array(cap * KEEP), at: new Float64Array(cap),
		count: new Int32Array(cap), bare: new Int32Array(cap), missed: new Int32Array(cap), seen: new Uint8Array(cap), cut: new Uint8Array(cap),
		h: 0, hf: new Float64Array(cap), hl: new Float64Array(cap), hp: new Uint8Array(cap),
		r: 0, rf: new Float64Array(cap),
		// the notes found: pitch, level, updates since
		nf: new Float64Array(NOTES), nl: new Float64Array(NOTES), na: new Float64Array(NOTES).fill(Infinity),
		// the tones that fell at a probe: pitch, updates since
		ff: new Float64Array(NOTES), fa: new Float64Array(NOTES).fill(Infinity),
		line: new Float64Array(2),
	}
}
const grown = (T, need) => {
	let U = tracks({}, Math.max(need, 2 * T.freq.length))
	U.n = T.n
	for (let k of ['cfg', 'freq', 'past', 'at', 'count', 'bare', 'missed', 'seen', 'cut', 'nf', 'nl', 'na', 'ff', 'fa']) U[k].set(T[k])
	return U
}
/** Clear the tracks and the notes found */
export function forget (T) { T.n = T.h = T.r = 0; T.na.fill(Infinity); T.fa.fill(Infinity) }

// The line fitted by least squares through the newest q levels of track t, into T.line: its rise over them, dB, and the
// levels' RMS deviation from it, dB
function fit (T, t, q) {
	let { past, line } = T, from = (t + 1) * KEEP - q, mid = (q - 1) / 2, mean = 0, k = 0, dev = 0
	for (let i = 0; i < q; i++) mean += past[from + i]
	mean /= q
	for (let i = 0; i < q; i++) k += (i - mid) * (past[from + i] - mean)
	k /= q * (q * q - 1) / 12
	for (let i = 0; i < q; i++) dev += (past[from + i] - mean - k * (i - mid)) ** 2
	line[0] = k * (q - 1); line[1] = Math.sqrt(dev / q)
}

// Whether track t runs on a line no note keeps to: the steeper it is, the fewer frames show it. By its sound alone, up
// 3 dB over 8 frames, or level or rising over 16, as a limiter holds a howl: a soft attack climbs from silence as straight
// over 5. The deviations allowed took none of 29 recordings of instruments, voices and piano for a howl, and one of six
// more (a bass clarinet, very soft); they find each of 48 simulated loops' howls. Live, sooner and looser: a howl let run is loud, and a note taken for one
// has its cut taken back. One already cut needs only to be rising still: the cut was too shallow
function howls (T, t) {
	let n = T.bare[t], line = T.line, level = 15 * T.cfg[4]
	if (T.cut[t] === 1 && n >= 2) { fit(T, t, 2); if (line[0] >= RISE) return true }
	if (n < T.cfg[0]) return false
	if (T.cfg[5]) {
		if (n >= 4) { fit(T, t, 4); if (line[0] >= 3 && line[1] <= 0.03 * line[0]) return true }
		if (n >= 8) { fit(T, t, 8); if (line[0] >= 1 && line[1] <= 0.05 * line[0]) return true }
		if (n >= 16) { fit(T, t, 16); if (line[0] >= level && line[1] <= 0.05) return true }
		return false
	}
	if (n >= 8) { fit(T, t, 8); if (line[0] >= 3 && line[1] <= 0.01 * line[0]) return true }
	if (n >= 16) { fit(T, t, 16); if (line[0] >= level && line[1] <= 0.03 + 0.005 * Math.max(0, line[0])) return true }
	return false
}

// Whether track t might be a howl by its hold alone, as one under a limiter with music over it is: loud, held, not a
// note already found
function suspect (T, t, l) {
	if (l < LOUD || T.count[t] < HELD) return false
	fit(T, t, HELD)
	return T.line[0] >= -WAVER && T.line[1] <= WAVER
}

// Whether track t at level l is a note found less than `age` updates ago
function known (T, t, l, age) {
	for (let k = 0; k < NOTES; k++)
		if (T.na[k] < age && Math.abs(T.nf[k] - T.freq[t]) < NEAR * T.freq[t] && l < T.nl[k] + OVER) return true
	return false
}

// Whether track t fell at a probe a moment ago
function back (T, t) {
	for (let k = 0; k < NOTES; k++) if (T.fa[k] < BACK && Math.abs(T.ff[k] - T.freq[t]) < NEAR * T.freq[t]) return true
	return false
}

// Remember a pitch now, in `pitch` and its `age`: over the same pitch, else over the oldest. Its place
function keep (pitch, age, f) {
	let k = 0
	for (let i = 0; i < NOTES; i++) {
		if (Math.abs(pitch[i] - f) < NEAR * f) { k = i; break }
		if (age[i] > age[k]) k = i
	}
	pitch[k] = f; age[k] = 0
	return k
}

/** One hop's candidates `c` ({ n, freq, level, pnpr, phpr }: the analyzer's `candidates`) into the tracks `T`; the
 *  confirmed howls into T.hf, T.hl, T.hp (T.h of them), those that proved notes into T.rf (T.r). A track reported
 *  starts its evidence anew, so that what it reports next is how the tone went on after the cut */
export function updateInto (T, c) {
	let { freq, past, at, count, bare, missed, seen, cut, cfg } = T, pnpr = cfg[1], phpr = cfg[2], freqTol = cfg[3], live = cfg[5], n = T.n, old = n
	for (let t = 0; t < n; t++) seen[t] = 0
	for (let j = 0; j < c.n; j++) {
		let clean = c.phpr[j] >= phpr   // a howl over its limiter, or under music, has harmonics: only a probe tells
		if (!(c.pnpr[j] >= pnpr) || !(clean || live)) continue // musical / broad content
		// of the tracks no candidate has taken yet, the one heard last, then the nearest: a tone whose pitch reads a hair
		// apart from frame to frame must not feed two tracks in turn, each of them forever interrupted
		let f = c.freq[j], tr = -1, near = Infinity
		for (let t = 0; t < old; t++) {
			let d = Math.abs(freq[t] - f) / freq[t]
			if (!seen[t] && d < freqTol && d + missed[t] < near) { near = d + missed[t]; tr = t }
		}
		if (tr < 0) {
			if (n >= freq.length) continue
			tr = n++; count[tr] = bare[tr] = cut[tr] = 0
		}
		else if (missed[tr]) count[tr] = bare[tr] = 0   // a gap breaks the line
		freq[tr] = f; seen[tr] = 1; missed[tr] = 0
		if (count[tr] < KEEP) count[tr]++
		bare[tr] = !clean ? 0 : bare[tr] < KEEP ? bare[tr] + 1 : KEEP
		let o = tr * KEEP
		for (let i = o; i < o + KEEP - 1; i++) past[i] = past[i + 1]
		past[o + KEEP - 1] = c.level[j]
	}
	// the dead go (not seen for a third update running), the rest keep their order
	let m = 0
	for (let t = 0; t < n; t++) {
		if (!seen[t] && ++missed[t] > 2) { if (cut[t] === 2) keep(T.ff, T.fa, freq[t]); continue }   // gone at its probe
		if (m < t) {
			freq[m] = freq[t]; at[m] = at[t]; count[m] = count[t]; bare[m] = bare[t]; missed[m] = missed[t]; seen[m] = seen[t]; cut[m] = cut[t]
			for (let i = 0; i < KEEP; i++) past[m * KEEP + i] = past[t * KEEP + i]
		}
		m++
	}
	T.n = m
	if (live) for (let k = 0; k < NOTES; k++) { T.na[k]++; T.fa[k]++ }
	let h = 0, r = 0
	for (let t = 0; t < m; t++) {
		if (!seen[t]) continue
		let l = past[t * KEEP + KEEP - 1]
		if (cut[t] > 1) {
			if (count[t] < TOLD) continue
			let line = cut[t] === 3
			if (l > at[t] - (line ? LEAST : FELL)) {   // it goes on: no loop made it
				T.nl[keep(T.nf, T.na, freq[t])] = l; T.rf[r++] = freq[t]; cut[t] = 0; count[t] = bare[t] = -1
				continue
			}
			if (!line) keep(T.ff, T.fa, freq[t])
			cut[t] = line ? 1 : 0
		}
		let howl = howls(T, t), held = !howl && live && suspect(T, t, l), again = held && back(T, t)
		if (!howl && !held) continue
		// a note found is let be, unless it grows as a howl does
		if (live && !(howl && T.line[0] >= RISE) && known(T, t, l, howl ? AGAIN : FORGET)) continue
		T.hf[h] = freq[t]; T.hl[h] = l; T.hp[h++] = howl || again ? 0 : 1
		cut[t] = !howl && !again ? 2 : live && cut[t] !== 1 ? 3 : 1; at[t] = l   // a howl proved once needs no second proof
		count[t] = bare[t] = -1   // the next frame straddles the cut
	}
	T.h = h; T.r = r
}
