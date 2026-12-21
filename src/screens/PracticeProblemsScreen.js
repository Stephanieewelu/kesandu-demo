import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, SafeAreaView, Animated, ActivityIndicator,
  Platform, Dimensions, Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Shared Gemini client (rate-limit proof, one queue across all screens) ─────
import {
  askGemini,
  getCooldownRemaining,
  addCooldownListener,
  removeCooldownListener,
  askGeminiDirect,
} from '../geminiClient';

const { width: W } = Dimensions.get('window');

// ── Design tokens — obsidian + signal teal ────────────────────────────────────
const C = {
  void:    '#020408',
  deep:    '#060C12',
  surface: '#0B1420',
  raised:  '#111E30',
  dim:     '#1A2C42',
  border:  '#1E3050',
  muted:   '#2A4060',

  text:    '#E8F4F0',
  sub:     '#7AADA0',
  ghost:   '#3A5A70',

  teal:    '#2EC4B6',   // primary — signal teal
  cyan:    '#7FFFD4',   // highlight
  amber:   '#F5A623',   // warning / tradeoff
  ember:   '#FF6B6B',   // error / danger
  nova:    '#50FA7B',   // success
  plasma:  '#BD93F9',   // AI Engineering
  pulse:   '#5B8DEF',   // ML Systems
  gold:    '#FFD700',   // Expert tier
  rose:    '#FF79C6',   // LLMOps / FDE
};

// ── Role × Problem type taxonomy ─────────────────────────────────────────────
const ROLES = [
  {
    key: 'AI Engineering',
    color: C.plasma,
    glyph: 'AIE',
    icon: '◈',
    description: 'RAG, agents, LLM eval, production AI systems',
    problem_types: [
      { key: 'system_design', label: 'SYSTEM DESIGN', desc: 'Design a production AI system end-to-end' },
      { key: 'debug',         label: 'DEBUG',         desc: 'Find the flaw in this AI system' },
      { key: 'tradeoff',      label: 'TRADEOFF',      desc: 'X vs Y — justify your choice' },
      { key: 'implementation',label: 'IMPLEMENT',     desc: 'Write the core algorithm or component' },
      { key: 'eval',          label: 'EVALUATE',      desc: 'How would you measure this?' },
    ],
  },
  {
    key: 'Data Engineering',
    color: C.teal,
    glyph: 'DE',
    icon: '◉',
    description: 'Pipelines, CDC, Spark, dbt, streaming, data quality',
    problem_types: [
      { key: 'system_design', label: 'SYSTEM DESIGN', desc: 'Design a data pipeline or platform' },
      { key: 'sql',           label: 'SQL',           desc: 'Write a complex production query' },
      { key: 'debug',         label: 'DEBUG',         desc: 'Find the data bug or pipeline failure' },
      { key: 'optimise',      label: 'OPTIMISE',      desc: 'Make this query/pipeline faster' },
      { key: 'tradeoff',      label: 'TRADEOFF',      desc: 'When would you choose X over Y?' },
    ],
  },
  {
    key: 'ML Systems',
    color: C.pulse,
    glyph: 'ML',
    icon: '◐',
    description: 'Feature stores, model serving, MLOps, training infra',
    problem_types: [
      { key: 'system_design', label: 'SYSTEM DESIGN', desc: 'Design an ML platform component' },
      { key: 'debug',         label: 'DEBUG',         desc: 'Diagnose this model failure' },
      { key: 'tradeoff',      label: 'TRADEOFF',      desc: 'Architecture trade-off at scale' },
      { key: 'implementation',label: 'IMPLEMENT',     desc: 'Implement this ML systems component' },
      { key: 'production',    label: 'PROD INCIDENT', desc: 'Your model is degrading in prod — debug it' },
    ],
  },
  {
    key: 'Forward Deployed',
    color: C.rose,
    glyph: 'FDE',
    icon: '◎',
    description: 'Customer-facing AI, rapid prototyping, scoping, delivery under pressure',
    problem_types: [
      { key: 'scope',       label: 'SCOPE',       desc: 'A customer has this problem — scope the solution' },
      { key: 'debug',       label: 'INCIDENT',    desc: 'Customer system is down — triage it' },
      { key: 'tradeoff',    label: 'TRADEOFF',    desc: 'Ship fast vs build right — justify the call' },
      { key: 'prototype',   label: 'PROTOTYPE',   desc: 'Build the MVP for this customer need' },
      { key: 'communicate', label: 'COMMUNICATE', desc: 'Explain this technical failure to a non-technical exec' },
    ],
  },
];

const LEVELS = [
  { key: 'Practitioner', label: 'PRACTITIONER', color: C.teal,  desc: 'Solid working knowledge' },
  { key: 'Expert',       label: 'EXPERT',       color: C.amber, desc: 'Production depth' },
  { key: 'Guru',         label: 'GURU',         color: C.gold,  desc: 'Architectural wisdom' },
];

// ── Gemini system prompt ──────────────────────────────────────────────────────
const CRUCIBLE_SYSTEM = `You are CRUCIBLE — a rigorous technical interviewer at a top AI company.
You create production-grade technical problems for AI Engineers, Data Engineers, ML practitioners, and Forward Deployed Engineers.
Problems are based on real scenarios encountered in production. No toy examples. No LeetCode-style array puzzles.
When evaluating solutions, you give honest, specific feedback that advances the engineer's thinking.
Return only valid JSON. No markdown fences. No preamble.`;

// ── Generate problem ──────────────────────────────────────────────────────────
async function generateProblem(role, type, level) {
  const prompt = `Generate a single technical problem for a ${level} ${role.key} engineer.
Problem type: ${type.key} — ${type.desc}

Requirements:
- Based on a real production scenario (not academic)
- Has enough context to produce a substantive answer
- Reveals non-obvious depth at the ${level} level
- Is specific, not vague

Return JSON:
{
  "title": "Problem title — specific and evocative",
  "scenario": "2-4 sentences of production context that sets the scene",
  "problem_statement": "The precise question or task (1-3 sentences)",
  "constraints": ["constraint 1", "constraint 2", "constraint 3"],
  "what_good_looks_like": "What a ${level}-level answer includes — NOT revealed to engineer until after they submit",
  "key_concepts": ["concept 1", "concept 2", "concept 3"],
  "hint_1": "First nudge — conceptual direction, not the answer",
  "hint_2": "Second nudge — more specific but still not the answer",
  "hint_3": "Third nudge — nearly explicit, only if stuck",
  "reference_answer": "A complete ${level}-level answer (300-500 words). Technical, specific, production-aware.",
  "follow_up": "One harder follow-up question that reveals if they truly understand",
  "common_mistake": "The most common wrong approach and why it fails"
}`;
  const raw = await askGeminiDirect(CRUCIBLE_SYSTEM, prompt);
  return JSON.parse(raw);
}

// ── Evaluate solution ─────────────────────────────────────────────────────────
async function evaluateSolution(problem, solution, role, level) {
  const prompt = `Evaluate this ${level} ${role} engineer's solution.

Problem: "${problem.title}"
Scenario: ${problem.scenario}
Question: ${problem.problem_statement}
Reference answer (NOT shown to engineer): ${problem.reference_answer}
What good looks like: ${problem.what_good_looks_like}

Engineer's solution:
${solution}

Return JSON:
{
  "score": 0-100,
  "verdict": "one word — Guru / Expert / Practitioner / Developing / Incomplete",
  "signal": "one sentence that captures the essence of the solution quality",
  "confirmed_strengths": ["specific strength 1", "strength 2"],
  "critical_gaps": ["specific gap 1", "gap 2"],
  "gap_to_${level.toLowerCase()}": "The ONE thing that separates this answer from a true ${level} response",
  "what_they_missed": "Key insight from reference answer not present in their solution",
  "next_question": "${problem.follow_up}"
}`;
  const raw = await askGeminiDirect(CRUCIBLE_SYSTEM, prompt);
  return JSON.parse(raw);
}

// ── Pulse animation ───────────────────────────────────────────────────────────
function Pulse({ color = C.teal, size = 6 }) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 0.1, duration: 800, useNativeDriver: true }),
      Animated.timing(a, { toValue: 1,   duration: 800, useNativeDriver: true }),
    ])).start();
  }, []);
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: a }} />;
}

// ── Score ring ────────────────────────────────────────────────────────────────
function ScoreDisplay({ score }) {
  const color = score >= 80 ? C.nova : score >= 60 ? C.amber : C.ember;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 20 }}>
      <Text style={[t.scoreBig, { color }]}>{score}</Text>
      <Text style={t.scoreUnit}>/ 100</Text>
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
export default function PracticeProblemsScreen({ userData, userProfile, callGemini, onBack }) {

  const [view,          setView]      = useState('home');   // home | problem | eval | history
  const [activeRole,    setRole]      = useState(ROLES[0]);
  const [activeType,    setType]      = useState(ROLES[0].problem_types[0]);
  const [activeLevel,   setLevel]     = useState(LEVELS[1]);

  const [problem,       setProblem]   = useState(null);
  const [generating,    setGenerating] = useState(false);
  const [genError,      setGenError]  = useState(null);
  const [cooldown,      setCooldown]  = useState(0);  // shared queue cooldown

  const [solution,      setSolution]  = useState('');
  const [hintsShown,    setHintsShown] = useState(0);
  const [solutionShown, setSolutionShown] = useState(false);
  const [evaluating,    setEvaluating] = useState(false);
  const [evaluation,    setEvaluation] = useState(null);
  const [evalError,     setEvalError] = useState(null);
  const [activeTab,     setTab]       = useState('problem');

  const [history,       setHistory]   = useState([]);

  // ── Shared cooldown listener ──────────────────────────────────────────────────
  useEffect(() => {
    const listener = (secs) => setCooldown(secs);
    addCooldownListener(listener);
    return () => removeCooldownListener(listener);
  }, []);

  useEffect(() => {
  (async () => {
    try {
      const saved = await AsyncStorage.getItem('@crucible_history');
      if (saved) setHistory(JSON.parse(saved));
    } catch {}
  })();
}, []);

  const saveHistory = async (entry) => {
    const newH = [entry, ...history].slice(0, 50);
    setHistory(newH);
    try { await AsyncStorage.setItem('@crucible_history', JSON.stringify(newH)); } catch {}
  };

  // ── Role changes → reset problem type ────────────────────────────────────────
  const selectRole = (role) => {
    setRole(role);
    setType(role.problem_types[0]);
  };

  // ── Generate ──────────────────────────────────────────────────────────────────
  const generate = async () => {
    setGenerating(true);
    setGenError(null);
    setProblem(null);
    setEvaluation(null);
    setSolution('');
    setHintsShown(0);
    setSolutionShown(false);
    setTab('problem');
    try {
      const p = await generateProblem(activeRole, activeType, activeLevel.key);
      setProblem(p);
      setView('problem');
    } catch (e) {
      setGenError('CRUCIBLE OFFLINE — check connection');
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  // ── Submit solution ───────────────────────────────────────────────────────────
  const submit = async () => {
    if (!solution.trim() || !problem) return;
    setEvaluating(true);
    setEvalError(null);
    try {
      const ev = await evaluateSolution(problem, solution, activeRole.key, activeLevel.key);
      setEvaluation(ev);
      setTab('eval');
      saveHistory({
        id: `h-${Date.now()}`,
        date: new Date().toISOString(),
        role: activeRole.key,
        type: activeType.key,
        level: activeLevel.key,
        title: problem.title,
        score: ev.score,
        verdict: ev.verdict,
      });
    } catch (e) {
      setEvalError('Could not evaluate — check connection');
      console.error(e);
    } finally {
      setEvaluating(false);
    }
  };

  // ── Stats from history ────────────────────────────────────────────────────────
  const stats = (() => {
    if (!history.length) return null;
    const scores = history.map(h => h.score).filter(Boolean);
    const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    const byRole = {};
    history.forEach(h => { byRole[h.role] = (byRole[h.role] || 0) + 1; });
    return { total: history.length, avg, byRole };
  })();

  // ════════════════════════════════════════════════════════════════════════════════
  // HISTORY VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'history') {
    return (
      <SafeAreaView style={t.safe}>
        <View style={t.topBar}>
          <TouchableOpacity style={t.backBtn} onPress={() => setView('home')}>
            <Text style={t.backBtnText}>← BACK</Text>
          </TouchableOpacity>
          <Text style={t.topBarTitle}>SESSION HISTORY</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          {stats && (
            <View style={t.statsRow}>
              {[
                { l: 'SESSIONS',   v: stats.total },
                { l: 'AVG SCORE',  v: `${stats.avg}%`, c: stats.avg >= 70 ? C.nova : C.amber },
              ].map((s, i) => (
                <View key={i} style={t.statCell}>
                  <Text style={[t.statCellVal, s.c && { color: s.c }]}>{s.v}</Text>
                  <Text style={t.statCellLabel}>{s.l}</Text>
                </View>
              ))}
            </View>
          )}

          {history.length === 0 ? (
            <View style={{ alignItems: 'center', padding: 60 }}>
              <Text style={t.emptyGlyph}>◎</Text>
              <Text style={t.emptyText}>No sessions yet</Text>
              <Text style={t.emptySub}>Complete a problem to see history</Text>
            </View>
          ) : history.map((h, i) => {
            const roleColor = ROLES.find(r => r.key === h.role)?.color || C.teal;
            const scoreColor = h.score >= 80 ? C.nova : h.score >= 60 ? C.amber : C.ember;
            return (
              <View key={i} style={[t.histRow, { borderLeftColor: roleColor, borderLeftWidth: 3 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={t.histTitle} numberOfLines={1}>{h.title}</Text>
                  <Text style={[t.histMeta, { color: roleColor }]}>
                    {h.role?.split(' ')[0]} · {h.type?.toUpperCase()} · {h.level}
                  </Text>
                  <Text style={t.histDate}>
                    {new Date(h.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Text style={[t.histScore, { color: scoreColor }]}>{h.score}</Text>
                  <Text style={t.histVerdict}>{h.verdict}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // PROBLEM VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'problem' && problem) {
    const rc = activeRole.color;
    const tabs = [
      { key: 'problem',  label: 'PROBLEM'  },
      { key: 'solution', label: 'SOLVE'    },
      { key: 'eval',     label: 'EVAL', disabled: !evaluation },
    ];

    return (
      <SafeAreaView style={t.safe}>
        {/* Header */}
        <View style={t.problemHeader}>
          <TouchableOpacity style={t.backBtn} onPress={() => {
            if (solution.trim()) {
              Alert.alert('Leave problem?', 'Your solution will be lost.', [
                { text: 'Stay',  style: 'cancel' },
                { text: 'Leave', style: 'destructive', onPress: () => setView('home') },
              ]);
            } else { setView('home'); }
          }}>
            <Text style={t.backBtnText}>← HOME</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[t.problemRoleLabel, { color: rc }]}>
              {activeRole.icon} {activeRole.key} · {activeLevel.key}
            </Text>
            <Text style={t.problemTitle} numberOfLines={2}>{problem.title}</Text>
          </View>
          <View style={{ width: 55 }} />
        </View>

        {/* Color bar */}
        <View style={[t.colorBar, { backgroundColor: rc }]} />

        {/* Tab bar */}
        <View style={t.tabBar}>
          {tabs.map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[t.tabBtn, activeTab === tab.key && { borderBottomColor: rc, borderBottomWidth: 2 },
                tab.disabled && { opacity: 0.3 }]}
              onPress={() => !tab.disabled && setTab(tab.key)}
              disabled={tab.disabled}
            >
              <Text style={[t.tabBtnText, activeTab === tab.key && { color: rc }]}>{tab.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── PROBLEM TAB ── */}
        {activeTab === 'problem' && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
            {/* Type badge */}
            <View style={t.typeBadgeRow}>
              <View style={[t.typeBadge, { backgroundColor: rc + '18', borderColor: rc + '40' }]}>
                <Text style={[t.typeBadgeText, { color: rc }]}>
                  {activeType.label}
                </Text>
              </View>
              <View style={[t.levelBadge, { borderColor: activeLevel.color + '40' }]}>
                <Text style={[t.levelBadgeText, { color: activeLevel.color }]}>{activeLevel.label}</Text>
              </View>
            </View>

            {/* Scenario */}
            <View style={t.scenarioCard}>
              <Text style={[t.scenarioLabel, { color: rc }]}>SCENARIO</Text>
              <Text style={t.scenarioText}>{problem.scenario}</Text>
            </View>

            {/* Problem statement */}
            <View style={[t.problemBox, { borderColor: rc + '30' }]}>
              <Text style={[t.problemBoxLabel, { color: rc }]}>THE PROBLEM</Text>
              <Text style={t.problemBoxText}>{problem.problem_statement}</Text>
            </View>

            {/* Constraints */}
            {problem.constraints?.length > 0 && (
              <View style={t.constraintsCard}>
                <Text style={t.constraintsLabel}>CONSTRAINTS</Text>
                {problem.constraints.map((c, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 5 }}>
                    <Text style={{ color: C.amber, marginRight: 8, marginTop: 2 }}>△</Text>
                    <Text style={t.constraintText}>{c}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Key concepts */}
            {problem.key_concepts?.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text style={t.conceptsLabel}>KEY CONCEPTS</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                  {problem.key_concepts.map((kc, i) => (
                    <View key={i} style={[t.conceptPill, { borderColor: rc + '35' }]}>
                      <Text style={[t.conceptPillText, { color: rc }]}>{kc}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Hints */}
            <View style={t.hintSection}>
              <Text style={t.hintSectionLabel}>HINTS AVAILABLE — USE SPARINGLY</Text>
              {[problem.hint_1, problem.hint_2, problem.hint_3].slice(0, hintsShown).map((h, i) => (
                <View key={i} style={[t.hintCard, { borderColor: C.amber + '30' }]}>
                  <Text style={t.hintCardNum}>HINT {i + 1}</Text>
                  <Text style={t.hintCardText}>{h}</Text>
                </View>
              ))}
              {hintsShown < 3 && (
                <TouchableOpacity
                  style={t.hintRevealBtn}
                  onPress={() => setHintsShown(hintsShown + 1)}
                >
                  <Text style={t.hintRevealBtnText}>
                    {hintsShown === 0 ? '△ REVEAL HINT 1' : `△ HINT ${hintsShown + 1}`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Common mistake */}
            {solutionShown && problem.common_mistake && (
              <View style={t.mistakeCard}>
                <Text style={t.mistakeLabel}>COMMON MISTAKE</Text>
                <Text style={t.mistakeText}>{problem.common_mistake}</Text>
              </View>
            )}

            {/* Reference solution reveal */}
            <View style={t.refSolSection}>
              {!solutionShown ? (
                <TouchableOpacity
                  style={t.refSolBtn}
                  onPress={() => {
                    Alert.alert('View reference solution?',
                      'This will show the answer. Try submitting your solution first for an evaluation.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Show', onPress: () => setSolutionShown(true) },
                      ]
                    );
                  }}
                >
                  <Text style={t.refSolBtnText}>◎ VIEW REFERENCE SOLUTION</Text>
                </TouchableOpacity>
              ) : (
                <View style={t.refSolBox}>
                  <Text style={[t.refSolBoxLabel, { color: rc }]}>REFERENCE SOLUTION — {activeLevel.label}</Text>
                  <Text style={t.refSolText}>{problem.reference_answer}</Text>
                  {problem.follow_up && (
                    <View style={[t.followUpBox, { borderColor: rc + '30' }]}>
                      <Text style={[t.followUpLabel, { color: rc }]}>FOLLOW-UP QUESTION</Text>
                      <Text style={t.followUpText}>{problem.follow_up}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[t.solveBtn, { borderColor: rc + '60' }]}
              onPress={() => setTab('solution')}
            >
              <Text style={[t.solveBtnText, { color: rc }]}>WRITE YOUR SOLUTION →</Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {/* ── SOLUTION TAB ── */}
        {activeTab === 'solution' && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
            <Text style={t.solveTitle}>YOUR SOLUTION</Text>
            <Text style={t.solveSub}>{problem.problem_statement}</Text>

            <TextInput
              style={t.solutionInput}
              placeholder="Write your answer here. Think through: approach, trade-offs, edge cases, production considerations..."
              placeholderTextColor={C.ghost}
              value={solution}
              onChangeText={setSolution}
              multiline
              textAlignVertical="top"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {evalError && <Text style={t.evalError}>{evalError}</Text>}

            <TouchableOpacity
              style={[t.submitBtn, { borderColor: rc + '60' },
                (!solution.trim() || evaluating) && { opacity: 0.3 }]}
              onPress={submit}
              disabled={!solution.trim() || evaluating}
            >
              {evaluating ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Pulse color={rc} size={7} />
                  <Text style={[t.submitBtnText, { color: rc }]}>CRUCIBLE IS EVALUATING...</Text>
                </View>
              ) : (
                <Text style={[t.submitBtnText, { color: rc }]}>◈ SUBMIT TO CRUCIBLE</Text>
              )}
            </TouchableOpacity>

            {/* Word count */}
            <Text style={t.wordCount}>{solution.split(/\s+/).filter(Boolean).length} words</Text>
          </ScrollView>
        )}

        {/* ── EVAL TAB ── */}
        {activeTab === 'eval' && evaluation && (
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 80 }}>
            {/* Score */}
            <ScoreDisplay score={evaluation.score} />

            <View style={[t.verdictCard, { borderColor: rc + '30' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <Pulse color={rc} size={6} />
                <Text style={[t.verdictLabel, { color: rc }]}>{evaluation.verdict?.toUpperCase()}</Text>
              </View>
              <Text style={t.signalText}>{evaluation.signal}</Text>
            </View>

            {/* Strengths */}
            {evaluation.confirmed_strengths?.length > 0 && (
              <View style={t.evalSection}>
                <Text style={[t.evalSectionLabel, { color: C.nova }]}>CONFIRMED STRENGTHS</Text>
                {evaluation.confirmed_strengths.map((s, i) => (
                  <View key={i} style={t.evalItem}>
                    <Text style={{ color: C.nova, marginRight: 8 }}>✓</Text>
                    <Text style={t.evalItemText}>{s}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Gaps */}
            {evaluation.critical_gaps?.length > 0 && (
              <View style={t.evalSection}>
                <Text style={[t.evalSectionLabel, { color: C.ember }]}>CRITICAL GAPS</Text>
                {evaluation.critical_gaps.map((g, i) => (
                  <View key={i} style={t.evalItem}>
                    <Text style={{ color: C.ember, marginRight: 8 }}>✗</Text>
                    <Text style={t.evalItemText}>{g}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Gap to level */}
            {(evaluation.gap_to_guru || evaluation.gap_to_expert || evaluation.gap_to_practitioner || evaluation[`gap_to_${activeLevel.key.toLowerCase()}`]) && (
              <View style={[t.gapCard, { borderColor: activeLevel.color + '40' }]}>
                <Text style={[t.gapCardLabel, { color: activeLevel.color }]}>
                  THE GAP TO {activeLevel.label}
                </Text>
                <Text style={t.gapCardText}>
                  {evaluation.gap_to_guru || evaluation.gap_to_expert || evaluation.gap_to_practitioner || evaluation[`gap_to_${activeLevel.key.toLowerCase()}`]}
                </Text>
              </View>
            )}

            {/* What they missed */}
            {evaluation.what_they_missed && (
              <View style={t.missedCard}>
                <Text style={t.missedLabel}>KEY INSIGHT MISSED</Text>
                <Text style={t.missedText}>{evaluation.what_they_missed}</Text>
              </View>
            )}

            {/* Follow-up */}
            {evaluation.next_question && (
              <View style={[t.followUpBox, { borderColor: rc + '30', marginTop: 16 }]}>
                <Text style={[t.followUpLabel, { color: rc }]}>THE INTERVIEWER NOW ASKS</Text>
                <Text style={t.followUpText}>{evaluation.next_question}</Text>
              </View>
            )}

            {/* Actions */}
            <View style={{ gap: 10, marginTop: 20 }}>
              <TouchableOpacity
                style={[t.actionBtn, { borderColor: rc + '50' }]}
                onPress={() => {
                  setSolutionShown(true);
                  setTab('problem');
                  // scroll to top handled by switching tab
                }}
              >
                <Text style={[t.actionBtnText, { color: rc }]}>VIEW REFERENCE SOLUTION</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[t.actionBtn, { borderColor: C.border }]}
                onPress={() => setView('home')}
              >
                <Text style={[t.actionBtnText, { color: C.sub }]}>← NEW PROBLEM</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // HOME VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={t.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 80 }}>

        {/* Header */}
        <View style={t.homeHeader}>
          {onBack && (
            <TouchableOpacity style={t.backBtn} onPress={onBack}>
              <Text style={t.backBtnText}>← BACK</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1, paddingLeft: onBack ? 0 : 20, alignItems: onBack ? 'center' : 'flex-start' }}>
            <Text style={t.heroTitle}>CRUCIBLE</Text>
            <Text style={t.heroSub}>Production-grade technical problems · Gemini-evaluated</Text>
          </View>
          <TouchableOpacity style={t.historyBtn} onPress={() => setView('history')}>
            <Text style={t.historyBtnText}>HIST</Text>
          </TouchableOpacity>
        </View>

        {/* Stats strip */}
        {stats && (
          <View style={t.statsStrip}>
            <Text style={t.statsStripText}>{stats.total} SESSIONS · AVG {stats.avg}% ·
              {' '}{Object.entries(stats.byRole).map(([r, c]) => `${r.split(' ')[0]}: ${c}`).join(' · ')}
            </Text>
          </View>
        )}

        {/* Role selector */}
        <View style={t.homeSection}>
          <Text style={t.homeSectionLabel}>SELECT ROLE</Text>
          {ROLES.map(role => {
            const active = activeRole.key === role.key;
            return (
              <TouchableOpacity
                key={role.key}
                style={[t.roleCard,
                  active && { borderColor: role.color, backgroundColor: role.color + '08' }]}
                onPress={() => selectRole(role)}
                activeOpacity={0.7}
              >
                <View style={[t.roleOrb, { backgroundColor: role.color + '15', borderColor: role.color + (active ? '60' : '25') }]}>
                  <Text style={[t.roleOrbText, { color: role.color }]}>{role.glyph}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text style={[t.roleCardName, { color: active ? role.color : C.text }]}>{role.key}</Text>
                  <Text style={t.roleCardDesc}>{role.description}</Text>
                </View>
                {active && <Text style={[t.roleActiveGlyph, { color: role.color }]}>◈</Text>}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Problem type */}
        <View style={t.homeSection}>
          <Text style={t.homeSectionLabel}>PROBLEM TYPE</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {activeRole.problem_types.map(pt => {
                const active = activeType.key === pt.key;
                const rc = activeRole.color;
                return (
                  <TouchableOpacity
                    key={pt.key}
                    style={[t.typeChip,
                      active && { backgroundColor: rc + '18', borderColor: rc }]}
                    onPress={() => setType(pt)}
                  >
                    <Text style={[t.typeChipLabel, { color: active ? rc : C.sub }]}>{pt.label}</Text>
                    <Text style={t.typeChipDesc} numberOfLines={1}>{pt.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Level selector */}
        <View style={t.homeSection}>
          <Text style={t.homeSectionLabel}>LEVEL</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {LEVELS.map(level => {
              const active = activeLevel.key === level.key;
              return (
                <TouchableOpacity
                  key={level.key}
                  style={[t.levelCard, { flex: 1 },
                    active && { backgroundColor: level.color + '12', borderColor: level.color }]}
                  onPress={() => setLevel(level)}
                >
                  <Text style={[t.levelCardLabel, { color: active ? level.color : C.sub }]}>{level.label}</Text>
                  <Text style={t.levelCardDesc}>{level.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Generate */}
        <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
          {cooldown > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8,
              backgroundColor: C.amber + '12', borderRadius: 10, padding: 10,
              borderWidth: 1, borderColor: C.amber + '30', marginBottom: 10 }}>
              <Pulse color={C.amber} size={6} />
              <Text style={{ fontSize: 12, color: C.amber, fontWeight: '900', fontFamily: MONO }}>
                API QUEUE — READY IN {cooldown}s
              </Text>
            </View>
          )}
          <TouchableOpacity
            style={[t.generateBtn, { borderColor: activeRole.color + '60' },
              (generating || cooldown > 0) && { opacity: 0.4 }]}
            onPress={generate}
            disabled={generating || cooldown > 0}
          >
            {generating ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pulse color={activeRole.color} size={8} />
                <Text style={[t.generateBtnText, { color: activeRole.color }]}>GENERATING PROBLEM...</Text>
              </View>
            ) : cooldown > 0 ? (
              <Text style={[t.generateBtnText, { color: C.amber }]}>
                QUEUE ACTIVE — {cooldown}s
              </Text>
            ) : (
              <Text style={[t.generateBtnText, { color: activeRole.color }]}>
                ◈ GENERATE {activeLevel.label} {activeType.label} PROBLEM
              </Text>
            )}
          </TouchableOpacity>
          {genError && <Text style={t.genError}>{genError}</Text>}
        </View>

        {/* Role brief */}
        <View style={[t.briefCard, { borderColor: activeRole.color + '25' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Text style={[t.briefLabel, { color: activeRole.color }]}>
              {activeRole.icon} {activeRole.key} — {activeType.label}
            </Text>
          </View>
          <Text style={t.briefDesc}>{activeType.desc}</Text>
          <Text style={t.briefLevel}>
            Level: <Text style={{ color: activeLevel.color, fontWeight: '800' }}>{activeLevel.label}</Text>
            {'  '}·{'  '}{activeLevel.desc}
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const t = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: C.void },

  // Navigation
  topBar:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  topBarTitle: { flex: 1, textAlign: 'center', fontSize: 13, fontWeight: '900', color: C.text, letterSpacing: 2.5, fontFamily: MONO },
  backBtn:     { paddingRight: 10, paddingVertical: 4 },
  backBtnText: { color: C.sub, fontSize: 11, fontWeight: '700', fontFamily: MONO },

  // Home
  homeHeader:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  heroTitle:     { fontSize: 22, fontWeight: '900', color: C.text, letterSpacing: 5, fontFamily: MONO },
  heroSub:       { fontSize: 10, color: C.sub, marginTop: 3, fontFamily: MONO },
  historyBtn:    { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  historyBtnText:{ color: C.sub, fontSize: 11, fontWeight: '800', fontFamily: MONO },
  statsStrip:    { backgroundColor: C.surface, paddingVertical: 8, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  statsStripText:{ color: C.ghost, fontSize: 9, fontFamily: MONO, letterSpacing: 0.5 },
  homeSection:   { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 },
  homeSectionLabel:{ color: C.ghost, fontSize: 9, fontWeight: '900', letterSpacing: 2.5, marginBottom: 12, fontFamily: MONO },

  // Role cards
  roleCard:     { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  roleOrb:      { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  roleOrbText:  { fontSize: 12, fontWeight: '900', fontFamily: MONO },
  roleCardName: { fontSize: 14, fontWeight: '800', marginBottom: 3 },
  roleCardDesc: { fontSize: 11, color: C.sub, lineHeight: 17 },
  roleActiveGlyph:{ fontSize: 16 },

  // Type chips
  typeChip:       { width: 140, backgroundColor: C.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border },
  typeChipLabel:  { fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 4, fontFamily: MONO },
  typeChipDesc:   { fontSize: 10, color: C.sub, lineHeight: 15 },

  // Level
  levelCard:      { backgroundColor: C.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center' },
  levelCardLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 1, fontFamily: MONO, marginBottom: 3 },
  levelCardDesc:  { fontSize: 9, color: C.sub, textAlign: 'center' },

  // Generate
  generateBtn:     { borderWidth: 1.5, borderRadius: 16, paddingVertical: 18, alignItems: 'center', backgroundColor: C.surface },
  generateBtnText: { fontSize: 12, fontWeight: '900', letterSpacing: 2, fontFamily: MONO },
  genError:        { color: C.ember, fontSize: 10, marginTop: 8, textAlign: 'center', fontFamily: MONO },

  // Brief card
  briefCard:  { margin: 16, borderRadius: 12, padding: 14, borderWidth: 1, backgroundColor: C.surface },
  briefLabel: { fontSize: 12, fontWeight: '800', fontFamily: MONO },
  briefDesc:  { fontSize: 13, color: C.sub, lineHeight: 21, marginBottom: 8 },
  briefLevel: { fontSize: 11, color: C.sub, fontFamily: MONO },

  // Problem header
  problemHeader:   { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: C.border, gap: 8 },
  problemRoleLabel:{ fontSize: 10, fontWeight: '800', letterSpacing: 1, fontFamily: MONO },
  problemTitle:    { fontSize: 14, fontWeight: '800', color: C.text, marginTop: 2, lineHeight: 22 },
  colorBar:        { height: 2 },

  // Tabs
  tabBar:    { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.border, paddingHorizontal: 4 },
  tabBtn:    { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnText:{ fontSize: 10, fontWeight: '900', color: C.sub, letterSpacing: 1.5, fontFamily: MONO },

  // Problem content
  typeBadgeRow:   { flexDirection: 'row', gap: 8, marginBottom: 14 },
  typeBadge:      { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  typeBadgeText:  { fontSize: 10, fontWeight: '900', fontFamily: MONO, letterSpacing: 0.5 },
  levelBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1, backgroundColor: C.surface },
  levelBadgeText: { fontSize: 10, fontWeight: '800', fontFamily: MONO },

  scenarioCard:  { backgroundColor: C.raised, borderRadius: 12, padding: 14, marginBottom: 14 },
  scenarioLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 6, fontFamily: MONO },
  scenarioText:  { fontSize: 13, color: C.sub, lineHeight: 22 },

  problemBox:      { borderWidth: 1.5, borderRadius: 14, padding: 16, marginBottom: 14, backgroundColor: C.surface },
  problemBoxLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 8, fontFamily: MONO },
  problemBoxText:  { fontSize: 15, color: C.text, lineHeight: 26, fontWeight: '600' },

  constraintsCard:  { backgroundColor: C.raised, borderRadius: 10, padding: 14, marginBottom: 14 },
  constraintsLabel: { fontSize: 9, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 8, fontFamily: MONO },
  constraintText:   { flex: 1, fontSize: 13, color: C.sub, lineHeight: 21 },

  conceptsLabel:  { fontSize: 9, fontWeight: '900', color: C.ghost, letterSpacing: 2, marginBottom: 8, fontFamily: MONO },
  conceptPill:    { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16, borderWidth: 1, backgroundColor: C.surface },
  conceptPillText:{ fontSize: 10, fontWeight: '700' },

  hintSection:       { marginBottom: 16 },
  hintSectionLabel:  { fontSize: 9, fontWeight: '900', color: C.ghost, letterSpacing: 2, marginBottom: 10, fontFamily: MONO },
  hintCard:          { backgroundColor: C.raised, borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1 },
  hintCardNum:       { fontSize: 8, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 4, fontFamily: MONO },
  hintCardText:      { fontSize: 13, color: C.sub, lineHeight: 21 },
  hintRevealBtn:     { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.amber + '30', alignSelf: 'flex-start' },
  hintRevealBtnText: { fontSize: 11, fontWeight: '800', color: C.amber, fontFamily: MONO },

  mistakeCard:  { backgroundColor: C.ember + '08', borderRadius: 10, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: C.ember + '25' },
  mistakeLabel: { fontSize: 8, fontWeight: '900', color: C.ember, letterSpacing: 2, marginBottom: 4, fontFamily: MONO },
  mistakeText:  { fontSize: 13, color: C.sub, lineHeight: 21 },

  refSolSection: { marginBottom: 16 },
  refSolBtn:     { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderColor: C.border, backgroundColor: C.surface },
  refSolBtnText: { fontSize: 11, fontWeight: '800', color: C.sub, fontFamily: MONO },
  refSolBox:     { backgroundColor: C.raised, borderRadius: 12, padding: 16 },
  refSolBoxLabel:{ fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 10, fontFamily: MONO },
  refSolText:    { fontSize: 13, color: C.sub, lineHeight: 23 },

  followUpBox:   { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 14, backgroundColor: C.surface },
  followUpLabel: { fontSize: 8, fontWeight: '900', letterSpacing: 2, marginBottom: 4, fontFamily: MONO },
  followUpText:  { fontSize: 13, color: C.text, lineHeight: 21, fontStyle: 'italic' },

  solveBtn:      { borderWidth: 1.5, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 8 },
  solveBtnText:  { fontSize: 12, fontWeight: '900', letterSpacing: 2, fontFamily: MONO },

  // Solution tab
  solveTitle:    { fontSize: 16, fontWeight: '900', color: C.text, marginBottom: 4, fontFamily: MONO },
  solveSub:      { fontSize: 13, color: C.sub, lineHeight: 21, marginBottom: 14 },
  solutionInput: { backgroundColor: C.raised, borderRadius: 14, padding: 16, fontSize: 14, color: C.text, minHeight: 260, borderWidth: 1, borderColor: C.border, fontFamily: MONO, lineHeight: 24, marginBottom: 14 },
  submitBtn:     { borderWidth: 1.5, borderRadius: 14, paddingVertical: 16, alignItems: 'center', backgroundColor: C.surface },
  submitBtnText: { fontSize: 12, fontWeight: '900', letterSpacing: 2, fontFamily: MONO },
  evalError:     { color: C.ember, fontSize: 11, marginBottom: 10, textAlign: 'center', fontFamily: MONO },
  wordCount:     { color: C.ghost, fontSize: 10, textAlign: 'right', marginTop: 6, fontFamily: MONO },

  // Eval tab
  scoreBig:     { fontSize: 80, fontWeight: '900', fontFamily: MONO },
  scoreUnit:    { fontSize: 18, color: C.sub, fontFamily: MONO, marginTop: -8 },
  verdictCard:  { borderWidth: 1, borderRadius: 14, padding: 16, marginBottom: 16, backgroundColor: C.surface },
  verdictLabel: { fontSize: 18, fontWeight: '900', fontFamily: MONO },
  signalText:   { fontSize: 14, color: C.sub, lineHeight: 22, fontStyle: 'italic' },
  evalSection:  { marginBottom: 16 },
  evalSectionLabel:{ fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 10, fontFamily: MONO },
  evalItem:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  evalItemText: { flex: 1, fontSize: 13, color: C.sub, lineHeight: 21 },
  gapCard:      { borderWidth: 1.5, borderRadius: 14, padding: 16, marginBottom: 14, backgroundColor: C.surface },
  gapCardLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 8, fontFamily: MONO },
  gapCardText:  { fontSize: 14, color: C.text, lineHeight: 24 },
  missedCard:   { backgroundColor: C.raised, borderRadius: 12, padding: 14, marginBottom: 14 },
  missedLabel:  { fontSize: 8, fontWeight: '900', color: C.ghost, letterSpacing: 2, marginBottom: 6, fontFamily: MONO },
  missedText:   { fontSize: 13, color: C.sub, lineHeight: 22 },
  actionBtn:    { borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: C.surface },
  actionBtnText:{ fontSize: 11, fontWeight: '900', letterSpacing: 2, fontFamily: MONO },

  // History
  statsRow:      { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCell:      { flex: 1, backgroundColor: C.surface, borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  statCellVal:   { fontSize: 24, fontWeight: '900', color: C.text, fontFamily: MONO },
  statCellLabel: { fontSize: 8, color: C.ghost, letterSpacing: 1.5, marginTop: 4, fontFamily: MONO },
  histRow:       { backgroundColor: C.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', gap: 12 },
  histTitle:     { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 3 },
  histMeta:      { fontSize: 10, fontWeight: '700', fontFamily: MONO, marginBottom: 2 },
  histDate:      { fontSize: 9, color: C.ghost, fontFamily: MONO },
  histScore:     { fontSize: 24, fontWeight: '900', fontFamily: MONO },
  histVerdict:   { fontSize: 8, color: C.ghost, fontFamily: MONO, letterSpacing: 1 },

  emptyGlyph:  { fontSize: 40, color: C.ghost, marginBottom: 12, textAlign: 'center' },
  emptyText:   { fontSize: 15, fontWeight: '700', color: C.sub, textAlign: 'center' },
  emptySub:    { fontSize: 11, color: C.ghost, marginTop: 4, textAlign: 'center' },
});