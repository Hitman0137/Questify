import mongoose from 'mongoose';
import Mission from '../models/Mission.js';
import Question from '../models/Question.js';
import QuizAttempt from '../models/QuizAttempt.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';
import { completeQuest } from '../utils/questCompletion.js';
import { buildAttemptDoc, scoreSubmission } from '../utils/quizScoring.js';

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
    .select('_id slug title gameName isBoss requiredScore xpReward world')
    .lean();

  if (!mission) {
    sendError(res, 404, 'NOT_FOUND', 'Mission not found');
    return null;
  }

  const userId = req.user.id;
  const { unlockState } = await loadUserUnlockState(userId);
  if (!unlockState.isMissionUnlocked(mission._id)) {
    sendError(res, 403, 'QUEST_LOCKED', 'Complete the previous mission to unlock this quest');
    return null;
  }

  return { mission, unlockState };
}

/**
 * POST /api/quizzes/:missionId/start
 * Return published quiz questions (without correctIndex or explanation) for an unlocked mission.
 */
export async function startQuiz(req, res, next) {
  try {
    const resolved = await resolveUnlockedMission(req, res);
    if (!resolved) return undefined;
    const { mission, unlockState } = resolved;

    const questions = await Question.find({ mission: mission._id, isPublished: true })
      .select('_id order prompt options')
      .sort({ order: 1 })
      .lean();

    if (questions.length === 0) {
      return sendError(res, 404, 'QUIZ_NOT_AVAILABLE', 'Quiz is not available for this quest yet');
    }

    const alreadyCompleted = unlockState.completedMissionIds.has(String(mission._id));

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
        alreadyCompleted,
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
    const resolved = await resolveUnlockedMission(req, res);
    if (!resolved) return undefined;
    const { mission, unlockState: preUnlockState } = resolved;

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

    const userId = req.user.id;
    const attempt = await QuizAttempt.create(
      buildAttemptDoc({ userId, missionId: mission._id, scored })
    );

    let completion;
    if (scored.passed) {
      const outcome = await completeQuest({ userId, mission, scored });
      const { unlockState: postUnlockState } = await loadUserUnlockState(userId);
      const currentIdx = postUnlockState.sequence.findIndex(
        (m) => String(m._id) === String(mission._id)
      );
      const nextCandidate =
        currentIdx >= 0 && currentIdx + 1 < postUnlockState.sequence.length
          ? postUnlockState.sequence[currentIdx + 1]
          : null;
      const nextMission =
        nextCandidate && postUnlockState.isMissionUnlocked(nextCandidate._id)
          ? {
              id: nextCandidate._id,
              slug: nextCandidate.slug,
              title: nextCandidate.title,
              gameName: nextCandidate.gameName,
            }
          : null;

      completion = {
        newlyCompleted: outcome.newlyCompleted,
        alreadyCompleted: outcome.alreadyCompleted,
        xpAwarded: outcome.xpAwarded,
        nextMission,
      };
    } else {
      completion = {
        newlyCompleted: false,
        alreadyCompleted: preUnlockState.completedMissionIds.has(String(mission._id)),
        xpAwarded: 0,
        nextMission: null,
      };
    }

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
        completion,
      },
    });
  } catch (err) {
    return next(err);
  }
}
