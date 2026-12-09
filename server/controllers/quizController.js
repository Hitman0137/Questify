import mongoose from 'mongoose';
import Mission from '../models/Mission.js';
import Question from '../models/Question.js';
import QuizAttempt from '../models/QuizAttempt.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';
import { scoreSubmission } from '../utils/quizScoring.js';

function sendError(res, status, code, message) {
  return res.status(status).json({
    success: false,
    error: { code, message },
  });
}

async function resolveUnlockedMission(req, res) {
  const { missionId } = req.params;
  if (!mongoose.isValidObjectId(missionId)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid mission id');
    return null;
  }

  const mission = await Mission.findOne({ _id: missionId, isPublished: true })
    .select('_id slug title gameName isBoss requiredScore world')
    .lean();

  if (!mission) {
    sendError(res, 404, 'NOT_FOUND', 'Mission not found');
    return null;
  }

  const { unlockState } = await loadUserUnlockState(req.user._id);
  if (!unlockState.isMissionUnlocked(mission._id)) {
    sendError(res, 403, 'QUEST_LOCKED', 'Complete the previous mission to unlock this quest');
    return null;
  }

  return mission;
}

/**
 * POST /api/quizzes/:missionId/start
 * Return published quiz questions (without correctIndex or explanation) for an unlocked mission.
 */
export async function startQuiz(req, res, next) {
  try {
    const mission = await resolveUnlockedMission(req, res);
    if (!mission) return undefined;

    const questions = await Question.find({ mission: mission._id, isPublished: true })
      .select('_id order prompt options')
      .sort({ order: 1 })
      .lean();

    if (questions.length === 0) {
      return sendError(res, 404, 'QUIZ_NOT_AVAILABLE', 'Quiz is not available for this quest yet');
    }

    return res.status(200).json({
      success: true,
      data: {
        mission: {
          id: mission._id,
          slug: mission.slug,
          title: mission.title,
          gameName: mission.gameName,
          isBoss: Boolean(mission.isBoss),
          requiredScore: mission.requiredScore,
        },
        totalQuestions: questions.length,
        questions: questions.map((q) => ({
          id: q._id,
          order: q.order,
          prompt: q.prompt,
          options: q.options,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/quizzes/:missionId/submit
 * Validate and score quiz answers server-side, store a QuizAttempt, and return graded results.
 */
export async function submitQuiz(req, res, next) {
  try {
    const mission = await resolveUnlockedMission(req, res);
    if (!mission) return undefined;

    const questions = await Question.find({ mission: mission._id, isPublished: true })
      .select('_id order options +correctIndex explanation topicTag difficulty')
      .sort({ order: 1 })
      .lean();

    if (questions.length === 0) {
      return sendError(res, 404, 'QUIZ_NOT_AVAILABLE', 'Quiz is not available for this quest yet');
    }

    let scored;
    try {
      scored = scoreSubmission({
        questions,
        answers: req.body?.answers,
        requiredScore: mission.requiredScore,
      });
    } catch (err) {
      if (err?.code === 'VALIDATION_ERROR') {
        return sendError(res, 400, 'VALIDATION_ERROR', err.message);
      }
      throw err;
    }

    const attempt = await QuizAttempt.create({
      user: req.user._id,
      mission: mission._id,
      answers: scored.normalizedAnswers,
      score: scored.score,
      total: scored.total,
      percent: scored.percent,
      requiredScore: scored.requiredScore,
      passed: scored.passed,
    });

    return res.status(200).json({
      success: true,
      data: {
        attemptId: attempt._id,
        score: scored.score,
        total: scored.total,
        percent: scored.percent,
        requiredScore: scored.requiredScore,
        passed: scored.passed,
        results: scored.results,
      },
    });
  } catch (err) {
    return next(err);
  }
}
