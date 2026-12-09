import { useState } from 'react'
import MissionDetailView from '../components/MissionDetailView'

const DEMO_FIXTURES = {
  normal: {
    label: 'Normal Quest',
    mission: {
      _id: 'demo-mission-1',
      title: 'Variables & Data Types',
      gameName: 'Quest 1: The Data Vault',
      description: 'Master let, const, and primitive JavaScript values.',
      order: 1,
      isBoss: false,
      xpReward: 100,
      requiredScore: 60,
      topicTags: ['variables', 'let', 'const', 'primitives'],
      isCompleted: false,
      unlocked: true,
      world: { _id: 'w1', name: 'Foundations', order: 1 },
      lessonSections: [
        {
          heading: 'Declaring Variables with let & const',
          body: 'Use `const` by default for values that do not need reassignment, and `let` when a binding must change over time.\n\n```js\nconst heroName = "Aria";\nlet score = 0;\nscore += 10;\nconsole.log(heroName, score); // Aria 10\n```',
        },
        {
          heading: 'Core Primitive Types',
          body: 'JavaScript primitives include:\n\n- `string` for text values\n- `number` for integers and decimals\n- `boolean` for `true` or `false`\n- `undefined` and `null` for empty states',
        },
      ],
      exercise: {
        prompt: 'Declare a constant heroName set to "Aria" and a mutable score starting at 0.',
        starterCode: 'const heroName = "Aria";\nlet score = 0;\nconsole.log(heroName, score);',
        hint: 'Use const for heroName and let for score.',
      },
    },
  },
  boss: {
    label: 'Boss Battle',
    mission: {
      _id: 'demo-mission-6',
      title: 'Foundations Boss: Syntax Sentinel',
      gameName: 'Boss Battle: Syntax Sentinel',
      description: 'Defeat the Syntax Sentinel using everything learned in World 1.',
      order: 6,
      isBoss: true,
      xpReward: 300,
      requiredScore: 70,
      topicTags: ['boss-battle', 'variables', 'conditionals', 'loops'],
      isCompleted: false,
      unlocked: true,
      world: { _id: 'w1', name: 'Foundations', order: 1 },
      lessonSections: [
        {
          heading: 'Boss Briefing',
          body: 'Review operator precedence, strict equality (===), and loop termination conditions before entering battle.',
        },
      ],
      exercise: {
        prompt: 'Write a loop that sums even numbers from 2 to 10.',
        starterCode: 'let total = 0;\nfor (let i = 2; i <= 10; i += 2) {\n  total += i;\n}',
        hint: 'Increment by 2 each iteration and add i to total.',
      },
    },
  },
  completed: {
    label: 'Completed Quest',
    mission: {
      _id: 'demo-mission-2',
      title: 'Operators & Expressions',
      gameName: 'Quest 2: Logic Gates',
      description: 'Combine arithmetic, comparison, and logical operators cleanly.',
      order: 2,
      isBoss: false,
      xpReward: 120,
      requiredScore: 60,
      topicTags: ['operators', 'boolean', 'strict-equality'],
      isCompleted: true,
      unlocked: true,
      world: { _id: 'w1', name: 'Foundations', order: 1 },
      lessonSections: [
        {
          heading: 'Strict vs Loose Equality',
          body: 'Always prefer === over == so JavaScript does not perform unexpected type coercion.',
        },
      ],
      exercise: {
        prompt: 'Check if level is at least 5 and hasKey is true.',
        starterCode: 'const canEnter = level >= 5 && hasKey === true;',
        hint: 'Combine both conditions with &&.',
      },
    },
  },
  outline: {
    label: 'OUTLINE Sections',
    mission: {
      _id: 'demo-mission-9',
      title: 'Scope & Closures',
      gameName: 'Quest 9: Shadow Closures',
      description: 'Explore lexical scope and how inner functions retain outer state.',
      order: 9,
      isBoss: false,
      xpReward: 160,
      requiredScore: 60,
      topicTags: ['scope', 'closures', 'functions'],
      isCompleted: false,
      unlocked: true,
      world: { _id: 'w2', name: 'Functions & Data', order: 2 },
      lessonSections: [
        { heading: 'Lexical Scope', body: 'OUTLINE' },
        { heading: 'Closures in Practice', body: 'OUTLINE' },
      ],
      exercise: {
        prompt: 'Create a makeCounter() function that returns an incrementer.',
        starterCode: 'function makeCounter() {\n  let count = 0;\n  return () => ++count;\n}',
        hint: 'Return an inner function that reads and updates count.',
      },
    },
  },
}

export default function MissionDemo() {
  const [activeKey, setActiveKey] = useState('normal')
  const activeFixture = DEMO_FIXTURES[activeKey]

  return (
    <div className="space-y-gutter-lg">
      <div
        role="region"
        aria-label="Mission Demo Fixture Switcher"
        className="arcade-card p-3 flex flex-wrap items-center gap-2"
      >
        <span className="font-label text-[10px] uppercase tracking-widest text-neon-gold px-2">
          Dev Fixtures:
        </span>
        {Object.entries(DEMO_FIXTURES).map(([key, fixture]) => {
          const isActive = key === activeKey
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveKey(key)}
              aria-pressed={isActive}
              className={`font-label text-[11px] uppercase px-3 py-1.5 rounded border transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan ${
                isActive
                  ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                  : 'border-outline-variant text-text-secondary hover:text-text-primary'
              }`}
            >
              {fixture.label}
            </button>
          )
        })}
      </div>

      <MissionDetailView mission={activeFixture.mission} />
    </div>
  )
}
