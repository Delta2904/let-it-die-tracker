import type { UnlockedQuest } from './readProgress'

/** A quest counts as cleared once it has been finished at least one time. */
export function countCleared(quests: UnlockedQuest[]): number {
  return quests.filter((quest) => quest.timesCleared > 0).length
}
