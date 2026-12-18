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
