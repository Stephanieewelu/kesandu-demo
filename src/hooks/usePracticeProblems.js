import { useState, useCallback, useRef, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, TABLES } from '../config/supabase';
// Line 4 — add askGeminiDirect to the import
import { askGemini, askGeminiDirect } from '../geminiClient';

const STORAGE_KEY = '@kesandu_practice_problems';

const PROBLEM_TYPES = {
  CODING: { name: 'Coding', emoji: 'Code', description: 'Write and optimize code' },
  SYSTEM_DESIGN: { name: 'System Design', emoji: 'Design', description: 'Design large-scale systems' },
  SQL: { name: 'SQL Query', emoji: 'Database', description: 'Write complex SQL queries' },
  CASE_STUDY: { name: 'Case Study', emoji: 'Analysis', description: 'Analyze business problems' },
  DEBUGGING: { name: 'Debugging', emoji: 'Debug', description: 'Find and fix bugs' },
  ARCHITECTURE: { name: 'Architecture', emoji: 'Architecture', description: 'Design data architectures' },
};

const DIFFICULTY_LEVELS = {
  EASY: { name: 'Easy', value: 1, color: '#22C55E' },
  MEDIUM: { name: 'Medium', value: 2, color: '#F59E0B' },
  HARD: { name: 'Hard', value: 3, color: '#EF4444' },
};

// ── Safe JSON parser ──────────────────────────────────────────────────────
function safeParseJSON(text) {
  if (!text) return null;
  // Already stripped of fences by geminiClient
  try { return JSON.parse(text.trim()); } catch (_) {}
  // Try extracting JSON block
  try {
    const m = text.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0].trim());
  } catch (_) {}
  return null;
}

// ── Generate problem via shared client ────────────────────────────────────
async function generateProblem(role, problemType, difficulty = DIFFICULTY_LEVELS.MEDIUM) {
  const system = `You are a technical interview problem generator. You create realistic, interview-ready practice problems. Always respond with valid JSON only, no markdown, no explanation.`;

  const prompt = `Generate a ${difficulty.name.toLowerCase()} ${problemType} practice problem for a ${role} interview.

Return ONLY valid JSON:
{
  "title": "Descriptive problem title",
  "description": "Complete problem description with context",
  "problemType": "${problemType}",
  "difficulty": "${difficulty.name}",
  "role": "${role}",
  "keyTopics": ["topic1", "topic2", "topic3"],
  "timeLimit": 20,
  "hints": [
    "First hint if stuck",
    "Second hint if still stuck",
    "Final hint"
  ],
  "evaluation": {
    "criteria": ["criterion1", "criterion2", "criterion3"],
    "idealApproach": "How an expert would approach this",
    "commonMistakes": ["mistake1", "mistake2"],
    "advancedOptimizations": ["optimization1", "optimization2"]
  },
  "resources": ["resource link 1", "resource link 2"]
}

Make the problem realistic and interview-ready. Return ONLY the JSON object.`;

  const raw = await askGeminiDirect(system, prompt);
  const problem = safeParseJSON(raw);

  if (!problem) {
    throw new Error('Failed to parse generated problem');
  }

  problem.id = Date.now().toString();
  problem.createdAt = new Date().toISOString();

  return problem;
}

// ── Evaluate solution via shared client ───────────────────────────────────
async function evaluateSolution(problem, solution) {
  const system = `You are a senior technical interviewer evaluating candidate solutions. Be specific and actionable. Always respond with valid JSON only, no markdown, no explanation.`;

  const prompt = `Evaluate this ${problem.problemType} solution for a ${problem.role} interview problem.

PROBLEM:
${problem.description}

CANDIDATE'S SOLUTION:
${solution}

Evaluation criteria:
${problem.evaluation.criteria.map((c, i) => `${i + 1}. ${c}`).join('\n')}

Return ONLY valid JSON:
{
  "score": 0-100,
  "level": "Poor|Below Average|Average|Good|Excellent",
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"],
  "improvements": ["improvement1", "improvement2"],
  "complexity": "What's the time/space complexity?",
  "feedback": "Overall assessment and recommendations"
}

Return ONLY the JSON object.`;

  const raw = await askGeminiDirect(system, prompt);
  const result = safeParseJSON(raw);

  if (!result) {
    throw new Error('Failed to parse evaluation');
  }

  return result;
}

// ── Hook ──────────────────────────────────────────────────────────────────
export default function usePracticeProblems(userId = null) {
  const [currentProblem, setCurrentProblem] = useState(null);
  const [problemHistory, setProblemHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const problemHistoryRef = useRef([]);

  // Load history on mount
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          problemHistoryRef.current = JSON.parse(stored);
          setProblemHistory(problemHistoryRef.current);
        }
      } catch (err) {
        console.warn('Failed to load problem history:', err);
      }
    })();
  }, []);

  const saveProblemToSupabase = useCallback(async (problem) => {
    if (!userId || !problem) return null;

    try {
      const { data, error: dbError } = await supabase
        .from(TABLES.PRACTICE_PROBLEMS)
        .insert([
          {
            user_id: userId,
            title: problem.title,
            description: problem.description,
            difficulty: problem.difficulty?.toLowerCase() || 'medium',
            problem_type: problem.problemType,
            tags: problem.keyTopics || [],
            constraints: null,
            examples: null,
          },
        ])
        .select()
        .single();

      if (dbError) throw dbError;
      return data;
    } catch (err) {
      console.warn('Failed to save problem to Supabase:', err);
      return null;
    }
  }, [userId]);

  const generateNewProblem = useCallback(async (role, problemType, difficulty = DIFFICULTY_LEVELS.MEDIUM) => {
    setLoading(true);
    setError(null);
    setEvaluation(null);

    try {
      const problem = await generateProblem(role, problemType, difficulty);
      setCurrentProblem(problem);

      if (userId) {
        await saveProblemToSupabase(problem);
      }

      return problem;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setError(errMsg);
      console.error('Failed to generate problem:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [userId, saveProblemToSupabase]);

  const submitSolution = useCallback(async (solution) => {
    if (!currentProblem) {
      setError('No current problem');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await evaluateSolution(currentProblem, solution);
      setEvaluation(result);

      const attemptRecord = {
        id: currentProblem.id,
        problemId: currentProblem.id,
        problem: currentProblem,
        solution,
        evaluation: result,
        timestamp: new Date().toISOString(),
      };

      problemHistoryRef.current.push(attemptRecord);
      setProblemHistory([...problemHistoryRef.current]);

      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(problemHistoryRef.current)
      );

      return result;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setError(errMsg);
      console.error('Failed to evaluate solution:', err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [currentProblem]);

  const getStats = useCallback(() => {
    if (problemHistoryRef.current.length === 0) {
      return {
        totalAttempts: 0,
        averageScore: 0,
        problemsSolved: 0,
        byDifficulty: {},
        byType: {},
      };
    }

    const stats = {
      totalAttempts: problemHistoryRef.current.length,
      averageScore: 0,
      problemsSolved: 0,
      byDifficulty: {},
      byType: {},
    };

    let totalScore = 0;
    problemHistoryRef.current.forEach(attempt => {
      totalScore += attempt.evaluation?.score || 0;

      if ((attempt.evaluation?.score || 0) >= 70) {
        stats.problemsSolved += 1;
      }

      const diff = attempt.problem?.difficulty || 'unknown';
      stats.byDifficulty[diff] = (stats.byDifficulty[diff] || 0) + 1;

      const type = attempt.problem?.problemType || 'unknown';
      stats.byType[type] = (stats.byType[type] || 0) + 1;
    });

    stats.averageScore = Math.round(totalScore / problemHistoryRef.current.length);

    return stats;
  }, []);

  const getPortfolioStats = useCallback(() => {
    const history = problemHistoryRef.current;

    if (history.length === 0) {
      return {
        totalProjects: 0,
        totalAttempts: 0,
        averageScore: 0,
        problemsSolved: 0,
        completionRate: 0,
        byDifficulty: {},
        byType: {},
        technologies: [],
        recentActivity: [],
      };
    }

    let totalScore = 0;
    let problemsSolved = 0;
    const techSet = new Set();

    history.forEach(attempt => {
      totalScore += attempt.evaluation?.score || 0;
      if ((attempt.evaluation?.score || 0) >= 70) {
        problemsSolved += 1;
      }
      (attempt.problem?.keyTopics || []).forEach(t => techSet.add(t));
    });

    return {
      totalProjects: history.length,
      totalAttempts: history.length,
      averageScore: Math.round(totalScore / history.length),
      problemsSolved,
      completionRate: Math.round((problemsSolved / history.length) * 100),
      byDifficulty: history.reduce((acc, a) => {
        const d = a.problem?.difficulty || 'unknown';
        acc[d] = (acc[d] || 0) + 1;
        return acc;
      }, {}),
      byType: history.reduce((acc, a) => {
        const t = a.problem?.problemType || 'unknown';
        acc[t] = (acc[t] || 0) + 1;
        return acc;
      }, {}),
      technologies: [...techSet],
      recentActivity: history.slice(-5).reverse(),
    };
  }, []);

  const getRecommendedNext = useCallback(() => {
    if (problemHistoryRef.current.length === 0) {
      return { type: 'SQL', difficulty: DIFFICULTY_LEVELS.EASY };
    }

    const recentAttempts = problemHistoryRef.current.slice(-5);
    const avgScore = recentAttempts.reduce(
      (sum, a) => sum + (a.evaluation?.score || 0), 0
    ) / recentAttempts.length;

    let nextDifficulty = DIFFICULTY_LEVELS.MEDIUM;
    if (avgScore >= 80) {
      nextDifficulty = DIFFICULTY_LEVELS.HARD;
    } else if (avgScore < 50) {
      nextDifficulty = DIFFICULTY_LEVELS.EASY;
    }

    const problemTypes = Object.keys(PROBLEM_TYPES);

    let nextType = problemTypes[0];
    let minAttempts = Infinity;
    problemTypes.forEach(type => {
      const count = problemHistoryRef.current.filter(
        a => a.problem?.problemType === type
      ).length;
      if (count < minAttempts) {
        minAttempts = count;
        nextType = type;
      }
    });

    return { type: nextType, difficulty: nextDifficulty };
  }, []);

  return {
    // State
    currentProblem,
    loading,
    error,
    evaluation,
    history: problemHistory,

    // Methods
    generateNewProblem,
    submitSolution,
    getStats,
    getPortfolioStats,
    getRecommendedNext,

    // Constants
    PROBLEM_TYPES,
    DIFFICULTY_LEVELS,
  };
}