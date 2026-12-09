const OBJECT_ID_HEX_REGEX = /^[0-9a-fA-F]{24}$/;
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  err.code = 'VALIDATION_ERROR';
  return err;
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Validate and score a quiz submission purely on the server.
 *
 * @param {Object} params
 * @param {Array} params.questions - Published mission questions with _id/id, options, correctIndex, explanation
 * @param {Array} params.answers - Client-submitted [{ questionId, selectedIndex }]
 * @param {number} [params.requiredScore=60] - Passing percentage (0..100)
 * @returns {Object} { score, total, percent, requiredScore, passed, results, normalizedAnswers }
 */
export function scoreSubmission({ questions, answers, requiredScore = 60 } = {}) {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw createValidationError('Quiz has no questions to score');
  }

  if (!Array.isArray(answers)) {
    throw createValidationError('answers must be an array');
  }

  if (answers.length > questions.length) {
    throw createValidationError('Too many answers submitted');
  }

  const questionMap = new Map();
  for (const q of questions) {
    const id = String(q._id ?? q.id ?? '');
    if (id) {
      questionMap.set(id, q);
    }
  }

  const submittedByQuestionId = new Map();
  const normalizedAnswers = [];

  for (const entry of answers) {
    if (!isPlainObject(entry)) {
      throw createValidationError('Each answer must be a plain object');
    }

    const { questionId, selectedIndex } = entry;
    if (typeof questionId !== 'string' || !OBJECT_ID_HEX_REGEX.test(questionId)) {
      throw createValidationError('Each answer must include a valid 24-hex questionId');
    }

    if (submittedByQuestionId.has(questionId)) {
      throw createValidationError(`Duplicate answer for question ${questionId}`);
    }

    const question = questionMap.get(questionId);
    if (!question) {
      throw createValidationError(`Question ${questionId} does not belong to this mission`);
    }

    const optionCount = Array.isArray(question.options) ? question.options.length : 0;
    if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= optionCount) {
      throw createValidationError(`selectedIndex out of range for question ${questionId}`);
    }

    submittedByQuestionId.set(questionId, selectedIndex);
    const rawTag =
      typeof question.topicTag === 'string' ? question.topicTag.trim().toLowerCase() : '';
    const difficulty = VALID_DIFFICULTIES.has(question.difficulty) ? question.difficulty : 'medium';
    normalizedAnswers.push({
      question: questionId,
      selectedIndex,
      correct: selectedIndex === question.correctIndex,
      topicTag: rawTag || 'general',
      difficulty,
    });
  }

  let score = 0;
  const results = [];

  for (const q of questions) {
    const questionId = String(q._id ?? q.id);
    const hasAnswer = submittedByQuestionId.has(questionId);
    const selectedIndex = hasAnswer ? submittedByQuestionId.get(questionId) : null;
    const correct = hasAnswer && selectedIndex === q.correctIndex;

    if (correct) {
      score += 1;
      results.push({ questionId, correct: true });
    } else {
      results.push({
        questionId,
        correct: false,
        explanation: typeof q.explanation === 'string' ? q.explanation : '',
      });
    }
  }

  const total = questions.length;
  const safeRequired = Number.isFinite(requiredScore) ? requiredScore : 60;
  const passed = score * 100 >= safeRequired * total;
  const percent = Math.round((score * 100) / total);

  return {
    score,
    total,
    percent,
    requiredScore: safeRequired,
    passed,
    results,
    normalizedAnswers,
  };
}

/**
 * Build the QuizAttempt document payload from userId, missionId, and scoreSubmission output.
 */
export function buildAttemptDoc({ userId, missionId, scored }) {
  return {
    user: userId,
    mission: missionId,
    answers: scored.normalizedAnswers,
    score: scored.score,
    total: scored.total,
    percent: scored.percent,
    requiredScore: scored.requiredScore,
    passed: scored.passed,
  };
}
