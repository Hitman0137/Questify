import QuizAttempt from '../models/QuizAttempt.js';
import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';

/**
 * Models storing user-owned data:
 * 1. UserProgress (user) — mission progress, guideProgress, battleSession, XP/stars
 * 2. QuizAttempt (user) — quiz submission history and answer analytics
 * 3. User (_id) — account, profile, xp, level, streak, trophies
 */
export const USER_DATA_MODELS = ['UserProgress', 'QuizAttempt', 'User'];

/**
 * Delete a user and all records referencing that user across every user-scoped model.
 */
export async function deleteUserAndData(
  userId,
  {
    UserModel = User,
    UserProgressModel = UserProgress,
    QuizAttemptModel = QuizAttempt,
  } = {}
) {
  const [progressResult, quizResult] = await Promise.all([
    UserProgressModel.deleteMany({ user: userId }),
    QuizAttemptModel.deleteMany({ user: userId }),
  ]);
  const userResult = await UserModel.deleteOne({ _id: userId });

  return {
    deletedUserCount: userResult?.deletedCount ?? 0,
    deletedProgressCount: progressResult?.deletedCount ?? 0,
    deletedQuizAttemptCount: quizResult?.deletedCount ?? 0,
  };
}
