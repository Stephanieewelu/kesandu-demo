// ============================================================================
// DEMO BUILD — SAMPLE AI CLIENT (NO NETWORK)
// ----------------------------------------------------------------------------
// This file is the demo/reviewer build of the AI client.
//
// It keeps the public function names used across the app
// (`askGemini`, `askGeminiDirect`, `callGemini`) but performs NO network
// calls. Every function returns a clearly labelled sample response so the
// app can run with no API keys, no accounts and no external requests.
//
// It also keeps the queue/cooldown utility exports so existing screens that
// subscribe to them continue to work unchanged.
// ============================================================================

export const DEMO_SAMPLE_LABEL =
  '[DEMO SAMPLE RESPONSE — no network call was made]';

// A small set of friendly sample responses. Chosen pseudo-randomly so the UI
// feels alive between calls while remaining 100% offline and deterministic
// enough for demos.
const SAMPLE_RESPONSES = [
  `This is a sample response from the KESANDU demo build.

The AI features (problem generation, solution evaluation, code review,
interview practice, etc.) are disabled in this reviewer build. In the full
product these answers are generated live by Gemini with a Groq fallback.

Everything else — navigation, lessons, XP, spaced repetition and local
progress — works exactly as normal.`,
  `Sample response: Great question!

In the live build, this prompt would be sent to the AI provider and you would
see a tailored, model-generated answer here.

For this demo, no external request is made. Use the rest of the app to explore
the learning experience, curriculum and progress tracking.`,
  `Here is a sample of the kind of answer you would normally receive.

• The demo build returns fixed placeholder text instead of calling an LLM.
• No keys, accounts or network access are required.
• All other features of the app are fully interactive.`,
];

let _sampleCursor = 0;
function _nextSample() {
  const sample = SAMPLE_RESPONSES[_sampleCursor % SAMPLE_RESPONSES.length];
  _sampleCursor += 1;
  return `${DEMO_SAMPLE_LABEL}\n\n${sample}`;
}

// ── Cooldown / queue stubs ────────────────────────────────────────────────────
// In the demo there is nothing to rate-limit, so these are no-ops that keep the
// same signatures as the production client.
const _listeners = new Set();

// ════════════════════════════════════════════════════════════════════════════
// PUBLIC API — same names as the production client, no network calls
// ════════════════════════════════════════════════════════════════════════════

/**
 * askGemini — production: queued Gemini call.
 * Demo: returns a clearly labelled sample response. No network call is made.
 */
export async function askGemini(systemPrompt, userPrompt) {
  if (!systemPrompt || !userPrompt) {
    throw new Error('askGemini requires both systemPrompt and userPrompt');
  }
  console.log('[demo aiClient] askGemini — returning sample response (no network)');
  return _nextSample();
}

/**
 * askGeminiDirect — production: unqueued Gemini call.
 * Demo: returns a clearly labelled sample response. No network call is made.
 */
export async function askGeminiDirect(systemPrompt, userPrompt) {
  if (!systemPrompt || !userPrompt) {
    throw new Error('askGeminiDirect requires both systemPrompt and userPrompt');
  }
  console.log('[demo aiClient] askGeminiDirect — returning sample response (no network)');
  return _nextSample();
}

/**
 * callGemini — production: single-prompt Gemini wrapper.
 * Demo: returns a clearly labelled sample response. No network call is made.
 */
export async function callGemini(prompt) {
  if (!prompt) throw new Error('callGemini requires a prompt');
  console.log('[demo aiClient] callGemini — returning sample response (no network)');
  return _nextSample();
}

// ── Queue / cooldown utilities (kept for API compatibility) ──────────────────
export function getCooldownRemaining()     { return 0; }
export function addCooldownListener(fn)    { if (typeof fn === 'function') _listeners.add(fn); }
export function removeCooldownListener(fn) { _listeners.delete(fn); }
export function getQueueDepth()            { return 0; }
export function clearCache()               { /* no cache in demo build */ }
