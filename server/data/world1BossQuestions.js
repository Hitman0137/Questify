export const BOSS_PHASE_CONCEPTS = [
  'variables',
  'operators',
  'conditionals',
  'loops',
  'strings',
  'type-conversion',
];

export const WORLD1_BOSS_QUESTIONS = {
  variables: {
    id: 'boss-var-1',
    concept: 'variables',
    prompt: 'Which keyword declares a block-scoped variable that cannot be reassigned?',
    choices: ['var', 'let', 'const', 'static'],
    correctIndex: 2,
  },
  operators: {
    id: 'boss-op-1',
    concept: 'operators',
    prompt: 'What does `5 === "5"` evaluate to in JavaScript?',
    choices: ['true', 'false', 'undefined', 'NaN'],
    correctIndex: 1,
  },
  conditionals: {
    id: 'boss-cond-1',
    concept: 'conditionals',
    prompt: 'In an `if / else if / else` chain, when does the `else` block execute?',
    choices: [
      'Always after the first if',
      'Only when every preceding condition is falsy',
      'Only when the first condition is truthy',
      'When a break statement is reached',
    ],
    correctIndex: 1,
  },
  loops: {
    id: 'boss-loop-1',
    concept: 'loops',
    prompt: 'Which statement skips the rest of the current loop iteration and moves to the next one?',
    choices: ['break', 'return', 'continue', 'skip'],
    correctIndex: 2,
  },
  strings: {
    id: 'boss-str-1',
    concept: 'strings',
    prompt: 'What does `"  hi  ".trim().toUpperCase()` return?',
    choices: ['"  HI  "', '"hi"', '"HI"', '"Hi"'],
    correctIndex: 2,
  },
  'type-conversion': {
    id: 'boss-type-1',
    concept: 'type-conversion',
    prompt: 'Which check reliably tests whether a numeric conversion produced `NaN`?',
    choices: ['val === NaN', 'Number.isNaN(val)', 'typeof val === "NaN"', 'val == null'],
    correctIndex: 1,
  },
};

export function sanitizeBossQuestion(question) {
  if (!question || typeof question !== 'object') return null;
  return {
    id: question.id,
    concept: question.concept,
    prompt: question.prompt,
    choices: Array.isArray(question.choices) ? [...question.choices] : [],
  };
}

export function selectBossPhaseQuestions(weights = {}) {
  const ranked = [...BOSS_PHASE_CONCEPTS].sort((a, b) => {
    const wa = Number.isFinite(Number(weights?.[a])) ? Number(weights[a]) : 0;
    const wb = Number.isFinite(Number(weights?.[b])) ? Number(weights[b]) : 0;
    if (wb !== wa) return wb - wa;
    return BOSS_PHASE_CONCEPTS.indexOf(a) - BOSS_PHASE_CONCEPTS.indexOf(b);
  });

  const chosenConcepts = [];
  for (const concept of ranked) {
    if (!chosenConcepts.includes(concept) && WORLD1_BOSS_QUESTIONS[concept]) {
      chosenConcepts.push(concept);
    }
    if (chosenConcepts.length === 2) break;
  }

  return chosenConcepts.map((c) => ({ ...WORLD1_BOSS_QUESTIONS[c] }));
}
