/**
 * World 1 (6 quests + 1 boss) guide concept tags, fill-in-the-blank items,
 * discriminated JSON test cases (call | variable | output), and reference solutions.
 * Idempotent pure helper applyWorld1QuestData(curriculum) merges onto curriculum.json.
 */

export const WORLD1_EXERCISES = {
  'variables-data-types': {
    blanks: [
      {
        prompt: 'Declare heroClass as a constant, gold as a mutable variable, and log them with typeof activeBuff.',
        codeTemplate: '___ heroClass = "Rogue";\n___ gold = 50;\ngold = gold + 25;\nlet activeBuff;\nconsole.log(heroClass, gold, ___ activeBuff);',
        answers: [['const'], ['let'], ['typeof']],
      },
    ],
    tests: [
      { type: 'variable', name: 'heroClass', expected: 'Rogue' },
      { type: 'variable', name: 'gold', expected: 75 },
      { type: 'variable', name: 'activeBuffType', expected: 'undefined' },
      { type: 'output', expected: ['Rogue 75 undefined'] },
    ],
    solution: [
      'const heroClass = "Rogue";',
      'let gold = 50;',
      'gold = gold + 25;',
      'let activeBuff;',
      'const activeBuffType = typeof activeBuff;',
      'console.log(heroClass, gold, typeof activeBuff);',
    ].join('\n'),
  },
  operators: {
    blanks: [
      {
        prompt: 'Add 20 to energy using += and check strict equality with === and logical &&.',
        codeTemplate: 'let energy = 30;\nenergy ___ 20;\nconst hasPass = true;\nconst gateOpen = energy >= 50 ___ hasPass ___ true;\nconsole.log(energy, gateOpen);',
        answers: [['+='], ['&&'], ['===']],
      },
    ],
    tests: [
      { type: 'variable', name: 'energy', expected: 50 },
      { type: 'variable', name: 'hasPass', expected: true },
      { type: 'variable', name: 'gateOpen', expected: true },
      { type: 'output', expected: ['50 true'] },
    ],
    solution: [
      'let energy = 30;',
      'energy += 20;',
      'const hasPass = true;',
      'const gateOpen = energy >= 50 && hasPass === true;',
      'console.log(energy, gateOpen);',
    ].join('\n'),
  },
  conditionals: {
    blanks: [
      {
        prompt: 'Complete the if / else if branch and ternary operator for rank and passed.',
        codeTemplate: 'const score = 72;\nlet rank;\nif (score >= 90) { rank = "S"; } ___ (score >= 70) { rank = "A"; } else { rank = "B"; }\nconst passed = score >= 60 ___ "Pass" ___ "Retry";\nconsole.log(rank, passed);',
        answers: [['else if'], ['?'], [':']],
      },
    ],
    tests: [
      { type: 'variable', name: 'rank', expected: 'A' },
      { type: 'variable', name: 'passed', expected: 'Pass' },
      { type: 'call', fn: 'getRank', args: [95], expected: 'S' },
      { type: 'call', fn: 'getRank', args: [59], expected: 'B' },
      { type: 'output', expected: ['A Pass'] },
    ],
    solution: [
      'function getRank(s) {',
      '  if (s >= 90) return "S";',
      '  if (s >= 70) return "A";',
      '  return "B";',
      '}',
      'const score = 72;',
      'let rank = getRank(score);',
      'const passed = score >= 60 ? "Pass" : "Retry";',
      'console.log(rank, passed);',
    ].join('\n'),
  },
  loops: {
    blanks: [
      {
        prompt: 'Skip i === 3 with continue and stop at i === 6 with break.',
        codeTemplate: 'let total = 0;\nfor (let i = 1; i <= 6; i++) {\n  if (i === 3) ___;\n  if (i === 6) ___;\n  total += i;\n}\nconsole.log(total);',
        answers: [['continue'], ['break']],
      },
    ],
    tests: [
      { type: 'variable', name: 'total', expected: 12 },
      { type: 'call', fn: 'forgeTotal', args: [6], expected: 12 },
      { type: 'call', fn: 'forgeTotal', args: [2], expected: 3 },
      { type: 'call', fn: 'forgeTotal', args: [0], expected: 0 },
      { type: 'output', expected: ['12'] },
    ],
    solution: [
      'function forgeTotal(limit) {',
      '  let sum = 0;',
      '  for (let i = 1; i <= limit; i++) {',
      '    if (i === 3) continue;',
      '    if (i === 6) break;',
      '    sum += i;',
      '  }',
      '  return sum;',
      '}',
      'let total = forgeTotal(6);',
      'console.log(total);',
    ].join('\n'),
  },
  strings: {
    blanks: [
      {
        prompt: 'Trim rawRune, convert to uppercase, slice the first 6 characters, and interpolate with ${}.',
        codeTemplate: 'const rawRune = "  arcane-blade  ";\nconst prefix = rawRune.___().toUpperCase().___(0, 6);\nconst label = `Rune: ___`;\nconsole.log(label);',
        answers: [['trim'], ['slice'], ['${prefix}']],
      },
    ],
    tests: [
      { type: 'variable', name: 'prefix', expected: 'ARCANE' },
      { type: 'variable', name: 'label', expected: 'Rune: ARCANE' },
      { type: 'call', fn: 'decodeRune', args: ['  arcane-blade  '], expected: 'Rune: ARCANE' },
      { type: 'call', fn: 'decodeRune', args: ['  shadow '], expected: 'Rune: SHADOW' },
      { type: 'output', expected: ['Rune: ARCANE'] },
    ],
    solution: [
      'function decodeRune(input) {',
      '  const p = input.trim().toUpperCase().slice(0, 6);',
      '  return `Rune: ${p}`;',
      '}',
      'const rawRune = "  arcane-blade  ";',
      'const prefix = rawRune.trim().toUpperCase().slice(0, 6);',
      'const label = decodeRune(rawRune);',
      'console.log(label);',
    ].join('\n'),
  },
  'type-conversion-math': {
    blanks: [
      {
        prompt: 'Convert rawDose with Number(), round down with Math.floor(), and check NaN with Number.isNaN().',
        codeTemplate: 'const rawDose = "18.8";\nconst dose = Math.___(___(rawDose));\nconst isInvalid = Number.___(Number("unknown"));\nconsole.log(dose, isInvalid);',
        answers: [['floor'], ['Number'], ['isNaN']],
      },
    ],
    tests: [
      { type: 'variable', name: 'dose', expected: 18 },
      { type: 'variable', name: 'isInvalid', expected: true },
      { type: 'call', fn: 'calcDose', args: ['18.8'], expected: 18 },
      { type: 'call', fn: 'calcDose', args: ['0.9'], expected: 0 },
      { type: 'output', expected: ['18 true'] },
    ],
    solution: [
      'function calcDose(str) {',
      '  return Math.floor(Number(str));',
      '}',
      'const rawDose = "18.8";',
      'const dose = calcDose(rawDose);',
      'const isInvalid = Number.isNaN(Number("unknown"));',
      'console.log(dose, isInvalid);',
    ].join('\n'),
  },
  'foundations-boss': {
    blanks: [
      {
        prompt: 'Combo: trim each item, convert with Number(), skip NaN with Number.isNaN() + continue, and format with template literal.',
        codeTemplate: 'const rawLevels = [" 10 ", "bad", " 25 "];\nlet total = 0;\nfor (let i = 0; i < rawLevels.length; i++) {\n  const val = ___(rawLevels[i].___());\n  if (Number.___(val)) continue;\n  total += val;\n}\nconsole.log(`Total XP: ___`);',
        answers: [['Number'], ['trim'], ['isNaN'], ['${total}']],
      },
    ],
    tests: [
      { type: 'variable', name: 'total', expected: 35 },
      { type: 'call', fn: 'computeTotalXp', args: [[' 10 ', 'bad', ' 25 ']], expected: 35 },
      { type: 'call', fn: 'computeTotalXp', args: [['bad', '  ']], expected: 0 },
      { type: 'call', fn: 'computeTotalXp', args: [[' 5 ', ' 15 ']], expected: 20 },
      { type: 'output', expected: ['Total XP: 35'] },
    ],
    solution: [
      'function computeTotalXp(list) {',
      '  let sum = 0;',
      '  for (let i = 0; i < list.length; i++) {',
      '    const val = Number(list[i].trim());',
      '    if (Number.isNaN(val)) continue;',
      '    sum += val;',
      '  }',
      '  return sum;',
      '}',
      'const rawLevels = [" 10 ", "bad", " 25 "];',
      'let total = computeTotalXp(rawLevels);',
      'console.log(`Total XP: ${total}`);',
    ].join('\n'),
  },
};

function deriveConceptFromHeading(heading, slug) {
  const h = String(heading || '').toLowerCase();
  if (h.includes('let') || h.includes('primitive') || h.includes('variable')) return 'variables';
  if (h.includes('operator') || h.includes('equality')) return 'operators';
  if (h.includes('if / else') || h.includes('ternary') || h.includes('switch')) return 'conditionals';
  if (h.includes('loop')) return 'loops';
  if (h.includes('string') || h.includes('template')) return 'strings';
  if (h.includes('coercion') || h.includes('nan') || h.includes('math')) return 'type-conversion';
  if (h.includes('boss') || h.includes('recap')) return 'boss-recap';
  if (slug === 'variables-data-types') return 'variables';
  if (slug === 'type-conversion-math') return 'type-conversion';
  if (slug === 'foundations-boss') return 'boss-recap';
  return String(slug || 'foundations');
}

/**
 * Pure idempotent enricher: attaches World 1 exercise blanks, tests, solution,
 * and optional lessonSection.concept tags without mutating input.
 */
export function applyWorld1QuestData(curriculum) {
  if (!curriculum || !Array.isArray(curriculum.missions)) return curriculum;
  const missions = curriculum.missions.map((m) => {
    if (m.world !== 'world-1-foundations') return m;
    const extra = WORLD1_EXERCISES[m.slug];
    const lessonSections = Array.isArray(m.lessonSections)
      ? m.lessonSections.map((sec) => ({
          ...sec,
          concept: sec.concept || deriveConceptFromHeading(sec.heading, m.slug),
        }))
      : m.lessonSections;

    const exercise = extra
      ? {
          ...(m.exercise || {}),
          blanks: extra.blanks.map((b) => ({
            ...b,
            answers: b.answers.map((grp) => [...grp]),
          })),
          tests: extra.tests.map((t) => ({ ...t })),
          solution: extra.solution,
        }
      : m.exercise;

    return {
      ...m,
      lessonSections,
      exercise,
    };
  });

  return {
    ...curriculum,
    missions,
  };
}
