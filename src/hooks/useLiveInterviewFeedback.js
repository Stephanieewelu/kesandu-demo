import { useState, useCallback, useRef } from 'react';
import { askGemini } from '../geminiClient';

// ── Safe JSON parser ──────────────────────────────────────────────────────
function safeParseJSON(text) {
  if (!text) return null;
  try { return JSON.parse(text.trim()); } catch (_) {}
  try {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0].trim());
  } catch (_) {}
  return null;
}

// ── Analyze feedback via shared client ────────────────────────────────────
async function analyzeFeedback(transcript, question, expectedTopics) {
  if (!transcript || transcript.trim().length < 10) {
    return null;
  }

  try {
    const system = `You are a real-time interview coach analyzing a candidate's live response. Be concise and actionable. This is real-time feedback, not a lecture. Always respond with valid JSON only.`;

    const prompt = `QUESTION: ${question}
EXPECTED KEY TOPICS: ${expectedTopics.join(', ')}
CANDIDATE'S RESPONSE SO FAR: "${transcript}"

Provide brief, actionable real-time feedback as JSON:
{
  "isOnTrack": true|false,
  "coveragePercent": 0-100,
  "strengths": ["What they're doing well"],
  "gaps": ["What they're missing"],
  "tips": ["Quick tip to improve"],
  "suggestedAdditions": ["Mention...", "Consider..."],
  "clarity": 1-10,
  "depth": 1-10,
  "confidence": 1-10,
  "nextStep": "What to say next to strengthen the answer"
}

Return ONLY the JSON object.`;

    const raw = await askGemini(system, prompt);
    return safeParseJSON(raw);
  } catch (err) {
    console.error('Feedback analysis error:', err);
    return null;
  }
}

// ── Hook ──────────────────────────────────────────────────────────────────
export default function useLiveInterviewFeedback() {
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const feedbackTimeoutRef = useRef(null);

  const analyzeLiveTranscript = useCallback(
    (transcript, question, expectedTopics) => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current);
      }

      setLoading(true);

      feedbackTimeoutRef.current = setTimeout(async () => {
        const result = await analyzeFeedback(transcript, question, expectedTopics);
        if (result) {
          setFeedback(result);
        }
        setLoading(false);
      }, 2000);
    },
    []
  );

  const clearFeedback = useCallback(() => {
    setFeedback(null);
    if (feedbackTimeoutRef.current) {
      clearTimeout(feedbackTimeoutRef.current);
    }
  }, []);

  return {
    feedback,
    loading,
    analyzeLiveTranscript,
    clearFeedback,
  };
}