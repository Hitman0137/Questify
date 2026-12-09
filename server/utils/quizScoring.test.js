import test from 'node:test';
import assert from 'node:assert/strict';
import QuizAttempt from '../models/QuizAttempt.js';
import { buildAttemptDoc, scoreSubmission } from './quizScoring.js';

const SAMPLE_QUESTIONS = [
  {
    _id: '65a000000000000000000001',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 0,
    topicTag: 'var-let-const',
    difficulty: 'easy',
    explanation: 'Option a is correct.',
  },
  {
    _id: '65a000000000000000000002',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 1,
    topicTag: 'primitive-types',
    difficulty: 'easy',
    explanation: 'Option b is correct.',
  },
  {
    _id: '65a000000000000000000003',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 2,
    topicTag: 'undefined-vs-null',
    difficulty: 'medium',
    explanation: 'Option c is correct.',
  },
  {
    _id: '65a000000000000000000004',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 3,
    topicTag: 'typeof-operator',
    difficulty: 'medium',
    explanation: 'Option d is correct.',
  },
  {
    _id: '65a000000000000000000005',
    options: ['a', 'b', 'c', 'd'],
    correctIndex: 1,
    topicTag: 'typeof-operator',
    difficulty: 'hard',
    explanation: 'Option b is correct for Q5.',
  },
];

test('scoreSubmission: all correct', () => {
  const answers = SAMPLE_QUESTIONS.map((q) => ({
    questionId: q._id,
    selectedIndex: q.correctIndex,
  }));

  const out = scoreSubmission({ questions: SAMPLE_QUESTIONS, answers, requiredScore: 60 });
  assert.equal(out.score, 5);
  assert.equal(out.total, 5);
  assert.equal(out.percent, 100);
  assert.equal(out.passed, true);
  assert.equal(out.results.length, 5);
  assert.deepEqual(out.normalizedAnswers[0], {
    question: SAMPLE_QUESTIONS[0]._id,
    selectedIndex: 0,
    correct: true,
    topicTag: 'var-let-const',
    difficulty: 'easy',
  });
  for (const r of out.results) {
    assert.equal(r.correct, true);
    assert.equal('explanation' in r, false);
  }
});

test('scoreSubmission: all wrong includes explanations', () => {
  const answers = SAMPLE_QUESTIONS.map((q) => ({
    questionId: q._id,
    selectedIndex: (q.correctIndex + 1) % 4,
  }));

  const out = scoreSubmission({ questions: SAMPLE_QUESTIONS, answers, requiredScore: 60 });
  assert.equal(out.score, 0);
  assert.equal(out.percent, 0);
  assert.equal(out.passed, false);
  for (const r of out.results) {
    assert.equal(r.correct, false);
    assert.ok(r.explanation.length > 0);
  }
});

test('scoreSubmission: partial and exact pass boundary 3/5 at 60%', () => {
  const answers = [
    { questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 0 },
    { questionId: SAMPLE_QUESTIONS[1]._id, selectedIndex: 1 },
    { questionId: SAMPLE_QUESTIONS[2]._id, selectedIndex: 2 },
    { questionId: SAMPLE_QUESTIONS[3]._id, selectedIndex: 0 }, // wrong
    { questionId: SAMPLE_QUESTIONS[4]._id, selectedIndex: 0 }, // wrong
  ];

  const passOut = scoreSubmission({ questions: SAMPLE_QUESTIONS, answers, requiredScore: 60 });
  assert.equal(passOut.score, 3);
  assert.equal(passOut.percent, 60);
  assert.equal(passOut.passed, true);

  const failOut = scoreSubmission({ questions: SAMPLE_QUESTIONS, answers, requiredScore: 61 });
  assert.equal(failOut.passed, false);
});

test('scoreSubmission: missing answers count as wrong and include explanation', () => {
  const answers = [
    { questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 0 },
  ];

  const out = scoreSubmission({ questions: SAMPLE_QUESTIONS, answers, requiredScore: 60 });
  assert.equal(out.score, 1);
  assert.equal(out.percent, 20);
  assert.equal(out.passed, false);
  assert.equal(out.results[0].correct, true);
  assert.equal(out.results[1].correct, false);
  assert.equal(out.results[1].explanation, 'Option b is correct.');
});

test('scoreSubmission: rejects duplicate questionId', () => {
  const answers = [
    { questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 0 },
    { questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 1 },
  ];

  assert.throws(
    () => scoreSubmission({ questions: SAMPLE_QUESTIONS, answers }),
    (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
  );
});

test('scoreSubmission: rejects out-of-range selectedIndex and non-integer', () => {
  assert.throws(
    () =>
      scoreSubmission({
        questions: SAMPLE_QUESTIONS,
        answers: [{ questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 4 }],
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  assert.throws(
    () =>
      scoreSubmission({
        questions: SAMPLE_QUESTIONS,
        answers: [{ questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: -1 }],
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  assert.throws(
    () =>
      scoreSubmission({
        questions: SAMPLE_QUESTIONS,
        answers: [{ questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 1.5 }],
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
});

test('scoreSubmission: rejects questionId not belonging to mission or more answers than questions', () => {
  assert.throws(
    () =>
      scoreSubmission({
        questions: SAMPLE_QUESTIONS,
        answers: [{ questionId: '65a000000000000000000099', selectedIndex: 0 }],
      }),
    (err) => err.code === 'VALIDATION_ERROR'
  );

  const tooMany = [
    ...SAMPLE_QUESTIONS.map((q) => ({ questionId: q._id, selectedIndex: 0 })),
    { questionId: '65a000000000000000000099', selectedIndex: 0 },
  ];
  assert.throws(
    () => scoreSubmission({ questions: SAMPLE_QUESTIONS, answers: tooMany }),
    (err) => err.code === 'VALIDATION_ERROR'
  );
});

test('scoreSubmission: rejects garbage input', () => {
  for (const bad of [null, undefined, 'str', 123, {}, [null], [['nested']], [{ questionId: 'bad', selectedIndex: 0 }]]) {
    assert.throws(
      () => scoreSubmission({ questions: SAMPLE_QUESTIONS, answers: bad }),
      (err) => err.code === 'VALIDATION_ERROR' && err.statusCode === 400
    );
  }
});

test('buildAttemptDoc + QuizAttempt.validateSync passes for all-correct, all-wrong, and partial submissions', () => {
  const userId = '65a000000000000000000099';
  const missionId = '65a000000000000000000088';

  const scenarios = [
    // (a) all correct
    SAMPLE_QUESTIONS.map((q) => ({ questionId: q._id, selectedIndex: q.correctIndex })),
    // (b) all wrong
    SAMPLE_QUESTIONS.map((q) => ({ questionId: q._id, selectedIndex: (q.correctIndex + 1) % 4 })),
    // (c) partial with missing answers
    [
      { questionId: SAMPLE_QUESTIONS[0]._id, selectedIndex: 0 },
      { questionId: SAMPLE_QUESTIONS[2]._id, selectedIndex: 0 },
    ],
  ];

  for (const answers of scenarios) {
    const scored = scoreSubmission({
      questions: SAMPLE_QUESTIONS,
      answers,
      requiredScore: 60,
    });
    const attempt = new QuizAttempt(buildAttemptDoc({ userId, missionId, scored }));
    assert.equal(attempt.validateSync(), undefined);
  }
});
