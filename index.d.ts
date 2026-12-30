import type { AnalyzerOptions } from '@audio/defeedback-analyzer'
import type { TrackerOptions } from '@audio/defeedback-tracker'
import type { NotchbankOptions, Notch } from '@audio/defeedback-notchbank'
export { default as analyze } from '@audio/defeedback-analyzer'
export { default as tracker } from '@audio/defeedback-tracker'
export { default as notchbank } from '@audio/defeedback-notchbank'
export type { AnalyzerOptions, FeedbackCandidate } from '@audio/defeedback-analyzer'
export type { TrackerOptions, TrackerCandidate, TrackerInstance, ConfirmedHowl } from '@audio/defeedback-tracker'
export type { NotchbankOptions, NotchbankInstance, Notch } from '@audio/defeedback-notchbank'
export interface DefeedbackOptions extends AnalyzerOptions, TrackerOptions, NotchbankOptions {
  window?: number
  hop?: number
  maxNotches?: number
  /** max peaks an analysis gives the tracker, default 16 */
  maxCandidates?: number
  strength?: number
  /** notch slots made, the most `cfg[2]` may put in use, default maxNotches */
  slots?: number
}
export interface DefeedbackInstance {
  /** Process any block size in place. */
  process<T extends Float32Array | Float64Array>(chunk: T): T
  notches(): Notch[]
  /** Clear detection tracks and the notes `live` has found; active notch filters and sample history are retained. */
  reset(): void
  /** The bank's [Q, dB cut per deploy (−9·strength), notches in use], read by each `process` call: write between calls */
  cfg: Float64Array
}
export default function defeedback(options?: DefeedbackOptions): DefeedbackInstance
