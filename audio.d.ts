export interface DefeedbackContext {
  sampleRate: number
  maxChannels?: number
  params: { notches: Float32Array; Q: Float32Array; strength: Float32Array; live: boolean }
}
export const defeedback: {
  (ctx: DefeedbackContext): (inputs: Float32Array[][], outputs: Float32Array[][], params: DefeedbackContext['params']) => void
  channels: 'any'
  params: Record<'notches' | 'Q' | 'strength', {
    type: 'number'; min: number; max: number; default: number
    step?: number; curve?: string; alias?: string
  }> & { live: { type: 'bool'; default: boolean; restart: true } }
}
