/**
 * DEMO OUTCOME PROVIDER: replaced by the server battle session on Days 23-25.
 *
 * Combat code never decides correctness, the special meter value, lives, or progress rules.
 * The provider owns the demo meter and demo question answers; the UI/director only sends
 * the learner's choice and displays what comes back.
 */

const DEMO_SPECIAL_QUESTIONS = {
  1: [
    {
      prompt: 'Which keyword declares a block-scoped constant?',
      options: ['const', 'var', 'function'],
      correctIndex: 0,
    },
    {
      prompt: 'What is typeof "hello"?',
      options: ['number', 'string', 'boolean'],
      correctIndex: 1,
    },
    {
      prompt: 'Which value is a boolean?',
      options: ['"true"', '1', 'true'],
      correctIndex: 2,
    },
  ],
  2: [
    {
      prompt: 'Which operator checks strict equality (value and type)?',
      options: ['==', '===', '='],
      correctIndex: 1,
    },
    {
      prompt: 'What does 5 > 3 evaluate to?',
      options: ['true', 'false', '2'],
      correctIndex: 0,
    },
    {
      prompt: 'Which keyword starts a fallback branch after if?',
      options: ['then', 'loop', 'else'],
      correctIndex: 2,
    },
  ],
  3: [
    {
      prompt: 'Which loop runs while a condition stays true?',
      options: ['while', 'switch', 'break'],
      correctIndex: 0,
    },
    {
      prompt: 'Which statement exits a loop early?',
      options: ['skip', 'break', 'next'],
      correctIndex: 1,
    },
    {
      prompt: 'In for (let i = 0; i < 3; i++), how many times does it run?',
      options: ['2', '4', '3'],
      correctIndex: 2,
    },
  ],
  4: [
    {
      prompt: 'Which keyword returns a value from a function?',
      options: ['return', 'yield', 'send'],
      correctIndex: 0,
    },
    {
      prompt: 'How do you call a function named greet?',
      options: ['call greet', 'greet()', 'greet[]'],
      correctIndex: 1,
    },
    {
      prompt: 'Where are function parameters listed?',
      options: ['Inside {}', 'After => only', 'Inside ()'],
      correctIndex: 2,
    },
  ],
  5: [
    {
      prompt: 'What is the index of the first item in a JS array?',
      options: ['0', '1', '-1'],
      correctIndex: 0,
    },
    {
      prompt: 'Which method adds an item to the end of an array?',
      options: ['pop()', 'push()', 'shift()'],
      correctIndex: 1,
    },
    {
      prompt: 'Which property gives the number of items in arr?',
      options: ['arr.size', 'arr.count', 'arr.length'],
      correctIndex: 2,
    },
  ],
  6: [
    {
      prompt: 'How do you access property name on object user?',
      options: ['user.name', 'user->name', 'user(name)'],
      correctIndex: 0,
    },
    {
      prompt: 'Which syntax creates an empty object?',
      options: ['[]', '{}', '()'],
      correctIndex: 1,
    },
    {
      prompt: 'What does Object.keys(obj) return?',
      options: ['A string', 'A number', 'An array of keys'],
      correctIndex: 2,
    },
  ],
}

export function createDemoOutcomeProvider() {
  let pendingResolver = null
  let demoMeter = 0
  const questionCursorByQuest = new Map()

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
      const isCorrect = Boolean(correct)
      demoMeter = isCorrect ? Math.min(5, demoMeter + 1) : Math.max(0, demoMeter - 1)
      resolve({ correct: isCorrect, specialMeter: demoMeter })
      return true
    },
    getDemoMeter() {
      return demoMeter
    },
    debugFillMeter() {
      demoMeter = 5
      return demoMeter
    },
    /**
     * Returns UI-safe question object (prompt + options only, never correctIndex).
     */
    getSpecialQuestion(questIndex) {
      const list = DEMO_SPECIAL_QUESTIONS[questIndex] || DEMO_SPECIAL_QUESTIONS[1]
      const cursor = questionCursorByQuest.get(questIndex) || 0
      const q = list[cursor % list.length]
      return {
        questIndex,
        prompt: q.prompt,
        options: [...q.options],
      }
    },
    requestSpecialOutcome(questIndex, choiceIndex) {
      const list = DEMO_SPECIAL_QUESTIONS[questIndex] || DEMO_SPECIAL_QUESTIONS[1]
      const cursor = questionCursorByQuest.get(questIndex) || 0
      const q = list[cursor % list.length]
      questionCursorByQuest.set(questIndex, (cursor + 1) % list.length)
      const isCorrect = Number.isInteger(choiceIndex) && choiceIndex === q.correctIndex
      demoMeter = 0
      return Promise.resolve({ correct: isCorrect, specialMeter: demoMeter })
    },
    clear() {
      pendingResolver = null
      demoMeter = 0
      questionCursorByQuest.clear()
    },
  }
}
