import type { Scores } from '../types'
export const vibeFactors = [1, 1.0675, 1.1349, 1.2024, 1.2699, 1.3373, 1.4048, 1.4723, 1.5397, 1.6072]
/** The final score is intentionally kept as a whole number for quick comparison. */
/** Scores use the original 1–10 scale; atmosphere supplies its own multiplier. */
export const getTotal = (scores: Scores) => Math.round((scores.prep + scores.improv + scores.story + scores.players) * 1.4 * vibeFactors[scores.vibe - 1])
