import { GEMINI_API_KEY, GROQ_API_KEY, GROQ_MODEL } from './keys';

// ── Validate at startup ───────────────────────────────────────────────────────
if (!GEMINI_API_KEY) console.error('[aiClient] GEMINI_API_KEY missing in keys.js');
if (!GROQ_API_KEY)   console.error('[aiClient] GROQ_API_KEY missing in keys.js');

// ── Gemini config ─────────────────────────────────────────────────────────────
const GEMINI_MODEL = 'gemini-2.0-flash';
const GEMINI_URL   = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// ── Groq config ───────────────────────────────────────────────────────────────
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

// ── Shared settings ───────────────────────────────────────────────────────────
const MAX_OUTPUT_TOKENS = 2048;
const TEMPERATURE       = 0.85;
const REQUEST_TIMEOUT   = 25000;

// ── In-memory response cache ──────────────────────────────────────────────────
const _cache    = new Map();
const MAX_CACHE = 60;

function _cacheKey(sys, usr) {
  const str = (sys || '').slice(0, 60) + '|' + (usr || '').slice(0, 200);
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(31, h) + str.charCodeAt(i) | 0;
  }
  return `c_${h}`;
}

function _cacheGet(sys, usr) {
  return _cache.get(_cacheKey(sys, usr)) ?? null;
}

function _cacheSet(sys, usr, value) {
  if (_cache.size >= MAX_CACHE) {
    _cache.delete(_cache.keys().next().value);
  }
  _cache.set(_cacheKey(sys, usr), value);
}

function _sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ── Strip markdown fences ─────────────────────────────────────────────────────
function _stripFences(text) {
  return (text ?? '').trim()
    .replace(/^```json\s*/, '')
    .replace(/^```\s*/,     '')
    .replace(/\s*```$/,     '')
    .trim();
}

// ── Global request queue ──────────────────────────────────────────────────────
const _queue = {
  items:       [],
  running:     false,
  lastFired:   0,
  cooldownEnd: 0,
  MIN_GAP_MS:  1200,   // FIX: was 3500 — flash handles ~40 RPM, 1.2s is safe
  listeners:   new Set(),
  _lastNotified: -1,   // FIX: prevents duplicate UI notifications

  getCooldownRemaining() {
    return Math.max(0, Math.ceil((this.cooldownEnd - Date.now()) / 1000));
  },

  _notify() {
    const secs = this.getCooldownRemaining();
    // FIX: only notify when value actually changes — stops spamming the UI
    if (secs === this._lastNotified) return;
    this._lastNotified = secs;
    this.listeners.forEach(fn => {
      try { fn(secs); } catch (_) {}
    });
  },

  enqueue(taskFn) {
    return new Promise((resolve, reject) => {
      this.items.push({ taskFn, resolve, reject });
      this._drain();
    });
  },

  async _drain() {
    if (this.running || this.items.length === 0) return;
    this.running = true;
    const { taskFn, resolve, reject } = this.items.shift();

    const gap = Date.now() - this.lastFired;
    if (gap < this.MIN_GAP_MS) {
      const wait = this.MIN_GAP_MS - gap;
      this.cooldownEnd = Date.now() + wait;
      this._notify();
      await _sleep(wait);
      // Reset cooldown once wait is done so UI clears
      this.cooldownEnd = 0;
      this._notify();
    }

    try {
      this.lastFired = Date.now();
      resolve(await taskFn());
    } catch (err) {
      reject(err);
    } finally {
      this.running = false;
      setTimeout(() => this._drain(), 200); // FIX: was 400ms
    }
  },
};

// ════════════════════════════════════════════════════════════════════════════════
// GEMINI RAW CALL
// ════════════════════════════════════════════════════════════════════════════════

async function _geminiRaw(systemPrompt, userPrompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const res = await fetch(GEMINI_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      signal:  controller.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents:           [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig:   { maxOutputTokens: MAX_OUTPUT_TOKENS, temperature: TEMPERATURE },
      }),
    });
    clearTimeout(timer);

    if (res.status === 429) {
      const retryHeader = res.headers.get('retry-after');
      const err         = new Error('RATE_LIMITED');
      err.retryAfterMs  = Math.max(
        retryHeader ? parseInt(retryHeader, 10) * 1000 : 0,
        2000  // FIX: was 5000 — this was causing the "ready in 5s" message
      );
      err.isRateLimit = true;
      throw err;
    }

    if (res.status === 503 || res.status === 529) {
      const err   = new Error(`Gemini overloaded (${res.status})`);
      err.useGroq = true;
      throw err;
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!text) throw new Error('Gemini returned empty response');
    console.log('[aiClient] Gemini ✓');
    return _stripFences(text);

  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      const timeout   = new Error('Gemini timeout');
      timeout.useGroq = true;
      throw timeout;
    }
    throw err;
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// GROQ RAW CALL (free tier — Llama 3.3 70B)
// ════════════════════════════════════════════════════════════════════════════════

async function _groqRaw(systemPrompt, userPrompt) {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY not set in keys.js');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const res = await fetch(GROQ_URL, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model:       GROQ_MODEL || 'llama-3.3-70b-versatile',
        max_tokens:  MAX_OUTPUT_TOKENS,
        temperature: TEMPERATURE,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userPrompt },
        ],
      }),
    });
    clearTimeout(timer);

    if (res.status === 401) {
      throw new Error('Groq 401 — API key invalid. Check keys.js');
    }

    if (res.status === 429) {
      const err       = new Error('Groq rate limited');
      err.isGroqLimit = true;
      throw err;
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Groq HTTP ${res.status}: ${body.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? '';
    if (!text) throw new Error('Groq returned empty response');
    console.log('[aiClient] Groq ✓');
    return _stripFences(text);

  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') throw new Error('Groq timeout');
    throw err;
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// ORCHESTRATOR — Gemini → retry 429 → Groq fallback → final Gemini
// ════════════════════════════════════════════════════════════════════════════════

async function _callWithFallback(systemPrompt, userPrompt) {
  const MAX_GEMINI_RETRIES = 2;
  const BASE_MS            = 2000; // FIX: was 4000
  let shouldTryGroq        = false;
  let lastGeminiError      = null;

  // 1. Try Gemini with retry on 429
  for (let attempt = 0; attempt < MAX_GEMINI_RETRIES; attempt++) {
    try {
      const result = await _geminiRaw(systemPrompt, userPrompt);
      console.log(`[aiClient] Gemini ✓ (attempt ${attempt + 1})`);
      return result;
    } catch (err) {
      lastGeminiError = err;

      // Timeout / overload → skip to Groq immediately
      if (err.useGroq) {
        console.log(`[aiClient] Gemini → Groq (${err.message})`);
        shouldTryGroq = true;
        break;
      }

      // Rate limit → retry with backoff if attempts remain
      if (err.isRateLimit && attempt < MAX_GEMINI_RETRIES - 1) {
        const delay = Math.min(
          err.retryAfterMs ?? BASE_MS * Math.pow(2, attempt),
          15000 // FIX: was 30000 — cap lower so we try Groq sooner
        );
        console.log(`[aiClient] Gemini 429 — retry in ${delay}ms`);
        _queue.cooldownEnd = Date.now() + delay;
        _queue._notify();
        await _sleep(delay);
        _queue.cooldownEnd = 0;
        _queue._notify();
        continue;
      }

      // Any other error or retries exhausted → Groq
      console.log(`[aiClient] Gemini failed (${err.message}) → Groq`);
      shouldTryGroq = true;
      break;
    }
  }

  // 2. Groq fallback
  if (shouldTryGroq) {
    try {
      return await _groqRaw(systemPrompt, userPrompt);
    } catch (groqErr) {
      console.log(`[aiClient] Groq failed — final Gemini in 5s`);

      // 3. Last resort Gemini
      try {
        await _sleep(5000); // FIX: was 8000
        const result = await _geminiRaw(systemPrompt, userPrompt);
        console.log('[aiClient] Final Gemini ✓');
        return result;
      } catch (finalErr) {
        const finalMsg = finalErr instanceof Error ? finalErr.message : String(finalErr);
        const groqMsg  = groqErr instanceof Error  ? groqErr.message  : String(groqErr);
        throw new Error(
          `Both providers failed.\nGemini: ${lastGeminiError?.message || finalMsg}\nGroq: ${groqMsg}`
        );
      }
    }
  }

  throw new Error(`Gemini failed: ${lastGeminiError?.message || 'unknown'}`);
}

// ════════════════════════════════════════════════════════════════════════════════
// PUBLIC API
// ════════════════════════════════════════════════════════════════════════════════

/**
 * askGemini — queued call. Use for problem generation and any first call.
 * Guarantees only 1 in-flight request at a time globally.
 */
export async function askGemini(systemPrompt, userPrompt) {
  if (!systemPrompt || !userPrompt) {
    throw new Error('askGemini requires both systemPrompt and userPrompt');
  }

  const cached = _cacheGet(systemPrompt, userPrompt);
  if (cached !== null) {
    console.log('[aiClient] Cache hit');
    return cached;
  }

  const result = await _queue.enqueue(
    () => _callWithFallback(systemPrompt, userPrompt)
  );
  _cacheSet(systemPrompt, userPrompt, result);
  return result;
}

/**
 * askGeminiDirect — unqueued call. Use for evaluation AFTER generation
 * is fully complete, so you're guaranteed not to clash with the queue.
 *
 * Example in usePracticeProblems:
 *   const problem = await generateNewProblem(...)   // uses askGemini (queued)
 *   const eval    = await submitSolution(solution)  // uses askGeminiDirect
 */
export async function askGeminiDirect(systemPrompt, userPrompt) {
  if (!systemPrompt || !userPrompt) {
    throw new Error('askGeminiDirect requires both systemPrompt and userPrompt');
  }

  const cached = _cacheGet(systemPrompt, userPrompt);
  if (cached !== null) {
    console.log('[aiClient] Cache hit (direct)');
    return cached;
  }

  const result = await _callWithFallback(systemPrompt, userPrompt);
  _cacheSet(systemPrompt, userPrompt, result);
  return result;
}

/**
 * callGemini — simple single-prompt wrapper (no system prompt needed).
 */
export async function callGemini(prompt) {
  if (!prompt) throw new Error('callGemini requires a prompt');
  return askGemini('You are a helpful assistant.', prompt);
}

// ── Queue / cooldown utilities ────────────────────────────────────────────────
export function getCooldownRemaining()     { return _queue.getCooldownRemaining(); }
export function addCooldownListener(fn)    { _queue.listeners.add(fn); }
export function removeCooldownListener(fn) { _queue.listeners.delete(fn); }
export function getQueueDepth()            { return _queue.items.length; }
export function clearCache()               { _cache.clear(); }