export interface TrackerOptions {
  /** consecutive confirming updates before a track may report, default 4 */
  minFrames?: number
  /** dB, min peak-to-neighbor-power ratio to admit a candidate, default 15 */
  pnpr?: number
  /** dB, min peak-to-harmonic-power ratio to admit a candidate, default 23 */
  phpr?: number
  /** relative frequency tolerance for matching a candidate to an existing track, default 0.02 */
  freqTol?: number
  /** dB/frame, the least trend of a level tone: one that falls faster is a note dying away, default -0.03 */
  growth?: number
  /** what is reported is cut in the loop, so the levels that follow show its effect: tell howls from notes by whether
   *  they fall, and report as probes the tones only a cut can tell; default false */
  live?: boolean
}

/** Minimal candidate shape consumed by `update` (matches `@audio/defeedback-analyzer`'s output; extra fields such as `kc` are ignored). */
export interface TrackerCandidate {
  freq: number
  level: number
  pnpr: number
  phpr: number
}

/** A confirmed howl trajectory. */
export interface ConfirmedHowl {
  freq: number
  level: number
  /** a tone in doubt, to be cut for a moment only (`live`) */
  probe: boolean
}

export interface TrackerInstance {
  /** Feed one hop's analyzer candidates. Returns the bare tones whose level runs on a straight line in dB, up or level. */
  update(candidates: TrackerCandidate[]): ConfirmedHowl[]
  /** The frequencies (Hz) whose last cut changed nothing: notes, their cuts to be taken back (`live`) */
  notes(): number[]
  /** Clear all tracked trajectories and the notes found. */
  reset(): void
}

/** Stateful factory — turns per-frame candidates into confirmed howl trajectories (a bare narrow tone, its level on a line). */
export default function tracker(options?: TrackerOptions): TrackerInstance

/** The tracks in typed arrays, room for `cap`, for `updateInto` (allocation-free): `n` tracks; the last update's
 *  confirmed howls, `h` of them, in `hf` (Hz), `hl` (dB) and `hp` (1: a probe), and the notes whose cuts to
 *  take back, `r` of them, in `rf` (Hz); `cfg` = [minFrames, pnpr, phpr, freqTol, growth, live]. */
export interface Tracks { n: number; h: number; hf: Float64Array; hl: Float64Array; hp: Uint8Array; r: number; rf: Float64Array; cfg: Float64Array }
export function tracks(options?: TrackerOptions, cap?: number): Tracks
/** One hop's candidates (`{ n, freq, level, pnpr, phpr }`, as the analyzer's `candidates`) into the tracks. */
export function updateInto(T: Tracks, c: { n: number; freq: ArrayLike<number>; level: ArrayLike<number>; pnpr: ArrayLike<number>; phpr: ArrayLike<number> }): void
/** Clear the tracks and the notes found */
export function forget(T: Tracks): void
