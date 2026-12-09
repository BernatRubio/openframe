import type {Change} from './lifecycle.ts'

/** Applies a change to a video held in memory, as Sanity would apply its patch. */
export function applyChange(video: Record<string, unknown>, {set, unset}: Change) {
  for (const field of unset) delete video[field]
  Object.assign(video, structuredClone(set))
}
