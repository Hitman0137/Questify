const DEFAULT_AI_URL = 'http://127.0.0.1:8000';
const DEFAULT_TIMEOUT_MS = 5000;
const MAX_RESPONSE_BYTES = 65536;
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function resolveConfig(overrides = {}) {
  const baseUrl = String(overrides.baseUrl || process.env.AI_SERVICE_URL || DEFAULT_AI_URL).replace(/\/+$/, '');
  const token = overrides.token !== undefined ? overrides.token : process.env.AI_INTERNAL_TOKEN;
  const rawTimeout = Number(overrides.timeoutMs ?? process.env.AI_SERVICE_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout >= 100 && rawTimeout <= 30000 ? rawTimeout : DEFAULT_TIMEOUT_MS;
  return { baseUrl, token, timeoutMs };
}

function clampString(value, maxLen = 4000) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateNextDifficultyData(data) {
  if (!data || typeof data !== 'object') return null;
  const recommendedDifficulty = VALID_DIFFICULTIES.has(data.recommendedDifficulty) ? data.recommendedDifficulty : null;
  if (!recommendedDifficulty) return null;
  const confidence = typeof data.confidence === 'number' && Number.isFinite(data.confidence)
    ? Math.max(0, Math.min(1, data.confidence))
    : 0;
  const topicWeights = {};
  if (data.topicWeights && typeof data.topicWeights === 'object' && !Array.isArray(data.topicWeights)) {
    for (const [k, v] of Object.entries(data.topicWeights).slice(0, 30)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        topicWeights[clampString(k, 64)] = Math.max(0, Math.min(1, v));
      }
    }
  }
  const reason = clampString(data.reason, 400);
  return { recommendedDifficulty, confidence, topicWeights, reason };
}

function validateLlmReplyData(data) {
  if (!data || typeof data !== 'object') return null;
  const reply = clampString(data.reply, 4000);
  if (!reply) return null;
  return { reply };
}

function validateRecommendationsData(data) {
  if (!data || typeof data !== 'object') return null;
  const recommendations = Array.isArray(data.recommendations)
    ? data.recommendations
        .slice(0, 20)
        .filter((r) => r && typeof r === 'object')
        .map((r) => ({
          missionId: clampString(String(r.missionId || ''), 64),
          reason: clampString(String(r.reason || ''), 300),
          priority: typeof r.priority === 'number' && Number.isFinite(r.priority) ? r.priority : 0,
        }))
        .filter((r) => r.missionId)
    : [];

  const weakTopics = Array.isArray(data.weakTopics)
    ? data.weakTopics
        .slice(0, 20)
        .map((t) => (typeof t === 'string' ? clampString(t, 64) : clampString(String(t?.topicTag || t?.topic || ''), 64)))
        .filter(Boolean)
    : [];

  return { recommendations, weakTopics };
}

function validateBossMixData(data) {
  if (!data || typeof data !== 'object' || !data.weights || typeof data.weights !== 'object' || Array.isArray(data.weights)) {
    return null;
  }
  const weights = {};
  for (const [k, v] of Object.entries(data.weights).slice(0, 50)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      weights[clampString(k, 64)] = v;
    }
  }
  return { weights };
}

/**
 * Create a server-side AI service HTTP client.
 * Never logs or exposes AI_INTERNAL_TOKEN or raw upstream error bodies.
 */
export function createAiClient({ fetchImpl = globalThis.fetch, baseUrl, token, timeoutMs } = {}) {
  async function postInternal(path, payload, validator) {
    const cfg = resolveConfig({ baseUrl, token, timeoutMs });
    if (!cfg.token || typeof cfg.token !== 'string' || cfg.token.trim().length === 0) {
      return { ok: false, reason: 'missing_config' };
    }
    if (typeof fetchImpl !== 'function') {
      return { ok: false, reason: 'network_error' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

    try {
      const response = await fetchImpl(`${cfg.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Token': cfg.token,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!response || !response.ok) {
        return { ok: false, reason: 'upstream_error' };
      }

      const rawText = await response.text();
      if (typeof rawText !== 'string' || rawText.length > MAX_RESPONSE_BYTES) {
        return { ok: false, reason: 'oversized_response' };
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return { ok: false, reason: 'invalid_response' };
      }

      if (!parsed || parsed.success !== true || !parsed.data) {
        return { ok: false, reason: 'invalid_response' };
      }

      const validated = validator(parsed.data);
      if (!validated) {
        return { ok: false, reason: 'invalid_response' };
      }

      return { ok: true, data: validated };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { ok: false, reason: 'timeout' };
      }
      return { ok: false, reason: 'network_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    getNextDifficulty(payload) {
      return postInternal('/internal/adaptive/next-difficulty', payload, validateNextDifficultyData);
    },
    getHint(payload) {
      return postInternal('/internal/ai-guide/hint', payload, validateLlmReplyData);
    },
    analyzeMistake(payload) {
      return postInternal('/internal/ai-guide/analyze-mistake', payload, validateLlmReplyData);
    },
    getRecommendations(payload) {
      return postInternal('/internal/recommendations', payload, validateRecommendationsData);
    },
    getBossMixWeights(payload) {
      return postInternal('/internal/recommendations/boss-mix', payload, validateBossMixData);
    },
  };
}

export const defaultAiClient = createAiClient();
