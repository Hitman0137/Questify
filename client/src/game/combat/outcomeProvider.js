/**
 * DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
 *
 * Combat code never decides correctness, XP, lives, or progress rules.
 * It only animates the outcome returned by requestAttackOutcome(questIndex).
 */
export function createDemoOutcomeProvider() {
  let pendingResolver = null

  return {
    /**
     * Request an outcome for the current questIndex.
     * In the dev demo, resolves when the user clicks Answer correct / Answer wrong.
     */
    requestAttackOutcome(questIndex) {
      return new Promise((resolve) => {
        pendingResolver = { questIndex, resolve }
      })
    },
    resolveDemoOutcome(questIndex, correct) {
      if (!pendingResolver || pendingResolver.questIndex !== questIndex) return false
      const { resolve } = pendingResolver
      pendingResolver = null
      resolve({ correct: Boolean(correct) })
      return true
    },
    clear() {
      pendingResolver = null
    },
  }
}
