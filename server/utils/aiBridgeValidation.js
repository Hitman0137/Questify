import mongoose from 'mongoose';

function hasUnknownKeys(body, allowedKeys) {
  return Object.keys(body).some((key) => !allowedKeys.has(key));
}

export function validateAdaptiveDifficultyBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['missionId', 'currentDifficulty']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  if (!mongoose.isValidObjectId(body.missionId)) {
    return { valid: false, message: 'Valid missionId is required' };
  }
  if (
    body.currentDifficulty !== undefined &&
    !['easy', 'medium', 'hard'].includes(body.currentDifficulty)
  ) {
    return { valid: false, message: 'currentDifficulty must be easy, medium, or hard' };
  }
  return {
    valid: true,
    value: {
      missionId: String(body.missionId),
      currentDifficulty: body.currentDifficulty || 'easy',
    },
  };
}

export function validateHintBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['missionId', 'learnerCode', 'hintLevel']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  if (!mongoose.isValidObjectId(body.missionId)) {
    return { valid: false, message: 'Valid missionId is required' };
  }
  if (typeof body.learnerCode !== 'string' || body.learnerCode.trim().length === 0 || body.learnerCode.length > 5000) {
    return { valid: false, message: 'learnerCode must be a non-empty string up to 5000 chars' };
  }
  let hintLevel = 1;
  if (body.hintLevel !== undefined) {
    if (!Number.isInteger(body.hintLevel) || body.hintLevel < 1 || body.hintLevel > 3) {
      return { valid: false, message: 'hintLevel must be an integer between 1 and 3' };
    }
    hintLevel = body.hintLevel;
  }
  return {
    valid: true,
    value: {
      missionId: String(body.missionId),
      learnerCode: body.learnerCode.trim(),
      hintLevel,
    },
  };
}

export function validateMistakeBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, message: 'Request body must be an object' };
  }
  const allowed = new Set(['missionId', 'attemptId', 'learnerCode', 'errorOutput']);
  if (hasUnknownKeys(body, allowed)) {
    return { valid: false, message: 'Unexpected fields in request body' };
  }
  if (!mongoose.isValidObjectId(body.missionId)) {
    return { valid: false, message: 'Valid missionId is required' };
  }
  if (body.attemptId !== undefined && !mongoose.isValidObjectId(body.attemptId)) {
    return { valid: false, message: 'Invalid attemptId' };
  }
  if (typeof body.learnerCode !== 'string' || body.learnerCode.trim().length === 0 || body.learnerCode.length > 5000) {
    return { valid: false, message: 'learnerCode must be a non-empty string up to 5000 chars' };
  }
  if (body.errorOutput !== undefined && (typeof body.errorOutput !== 'string' || body.errorOutput.length > 2000)) {
    return { valid: false, message: 'errorOutput must be a string up to 2000 chars' };
  }
  return {
    valid: true,
    value: {
      missionId: String(body.missionId),
      attemptId: body.attemptId ? String(body.attemptId) : undefined,
      learnerCode: body.learnerCode.trim(),
      errorOutput: body.errorOutput ? body.errorOutput.trim() : undefined,
    },
  };
}

export function validateRecommendationsQuery(query) {
  if (!query || typeof query !== 'object') return { valid: true, value: {} };
  const allowed = new Set(['difficultyFilter']);
  if (hasUnknownKeys(query, allowed)) {
    return { valid: false, message: 'Unexpected query parameters' };
  }
  if (query.difficultyFilter !== undefined && query.difficultyFilter !== 'easy') {
    return { valid: false, message: 'difficultyFilter may only be easy' };
  }
  return {
    valid: true,
    value: {
      difficultyFilter: query.difficultyFilter || undefined,
    },
  };
}
