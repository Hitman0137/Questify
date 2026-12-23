function hasUnknownKeys(obj, allowed) {
  return Object.keys(obj).some((k) => !allowed.has(k));
}

export function validateGuideProgressBody(body, cardCount) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['cardsViewed', 'skipped']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  if (!Array.isArray(body.cardsViewed) || body.cardsViewed.length > 50) {
    return { valid: false, message: 'cardsViewed must be an array of up to 50 indices' };
  }
  for (const idx of body.cardsViewed) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= cardCount) {
      return { valid: false, message: 'cardsViewed contains an out-of-range card index' };
    }
  }
  if (body.skipped !== undefined && typeof body.skipped !== 'boolean') {
    return { valid: false, message: 'skipped must be a boolean' };
  }
  return {
    valid: true,
    value: {
      cardsViewed: body.cardsViewed,
      skipped: Boolean(body.skipped),
    },
  };
}

export function validateBlanksCheckBody(body, blankGroups) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['answers']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  if (!Array.isArray(body.answers) || body.answers.length !== blankGroups.length || body.answers.length > 20) {
    return { valid: false, message: 'answers must match the mission blank groups' };
  }
  for (let g = 0; g < blankGroups.length; g++) {
    const groupAns = body.answers[g];
    const expectedLen = Array.isArray(blankGroups[g]?.answers) ? blankGroups[g].answers.length : 0;
    if (!Array.isArray(groupAns) || groupAns.length !== expectedLen || groupAns.length > 20) {
      return { valid: false, message: 'Each blank group must match the expected blank count' };
    }
    for (const val of groupAns) {
      if (typeof val !== 'string' || val.length > 200) {
        return { valid: false, message: 'Each blank answer must be a string up to 200 chars' };
      }
    }
  }
  return {
    valid: true,
    value: {
      answers: body.answers,
    },
  };
}

export function validateBattleAttackBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['passedCount', 'total']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  const { passedCount, total } = body;
  if (!Number.isInteger(passedCount) || !Number.isInteger(total)) {
    return { valid: false, message: 'passedCount and total must be integers' };
  }
  if (total < 0 || total > 20 || passedCount < 0 || passedCount > total) {
    return { valid: false, message: 'Invalid passedCount or total range' };
  }
  return {
    valid: true,
    value: { passedCount, total },
  };
}

export function validateBattleMcAnswerBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const hasChoice = body.choice !== undefined;
  const hasCodeResult = body.passedCount !== undefined || body.total !== undefined;
  const hasBlanks = body.answers !== undefined;

  if (hasChoice && !hasCodeResult && !hasBlanks) {
    const allowed = new Set(['choice']);
    if (hasUnknownKeys(body, allowed)) {
      return { valid: false, message: 'Unexpected fields in request body' };
    }
    const { choice } = body;
    if (!Number.isInteger(choice) || choice < 0 || choice > 3) {
      return { valid: false, message: 'choice must be an integer between 0 and 3' };
    }
    return {
      valid: true,
      value: { choice },
    };
  }

  if (hasCodeResult && !hasChoice && !hasBlanks) {
    const allowed = new Set(['passedCount', 'total']);
    if (hasUnknownKeys(body, allowed)) {
      return { valid: false, message: 'Unexpected fields in request body' };
    }
    const { passedCount, total } = body;
    if (!Number.isInteger(passedCount) || !Number.isInteger(total)) {
      return { valid: false, message: 'passedCount and total must be integers' };
    }
    if (total < 0 || total > 20 || passedCount < 0 || passedCount > total) {
      return { valid: false, message: 'Invalid passedCount or total range' };
    }
    return {
      valid: true,
      value: { passedCount, total },
    };
  }

  if (hasBlanks && !hasChoice && !hasCodeResult) {
    const allowed = new Set(['answers']);
    if (hasUnknownKeys(body, allowed)) {
      return { valid: false, message: 'Unexpected fields in request body' };
    }
    if (!Array.isArray(body.answers) || body.answers.length === 0 || body.answers.length > 20) {
      return { valid: false, message: 'answers must be a non-empty array of strings' };
    }
    for (const val of body.answers) {
      if (typeof val !== 'string' || val.length > 200) {
        return { valid: false, message: 'Each blank answer must be a string up to 200 chars' };
      }
    }
    return {
      valid: true,
      value: { answers: body.answers },
    };
  }

  return { valid: false, message: 'Provide choice, answers, or passedCount and total' };
}

export function validateBossAnswerBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['phase', 'choice']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  const { phase, choice } = body;
  if (!Number.isInteger(phase) || phase < 1 || phase > 2) {
    return { valid: false, message: 'phase must be 1 or 2' };
  }
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) {
    return { valid: false, message: 'choice must be an integer between 0 and 3' };
  }
  return {
    valid: true,
    value: { phase, choice },
  };
}

export function validateBossMcAnswerBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['phase', 'choice']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  const { phase, choice } = body;
  if (!Number.isInteger(phase) || phase < 1 || phase > 3) {
    return { valid: false, message: 'phase must be between 1 and 3' };
  }
  if (!Number.isInteger(choice) || choice < 0 || choice > 3) {
    return { valid: false, message: 'choice must be an integer between 0 and 3' };
  }
  return {
    valid: true,
    value: { phase, choice },
  };
}
