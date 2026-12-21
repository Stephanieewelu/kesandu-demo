import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  TextInput, Animated, Dimensions, KeyboardAvoidingView, Platform
} from 'react-native';
import { askGemini } from '../geminiClient';

const { width } = Dimensions.get('window');

const K = {
  bg: '#07080C',
  ink: '#0D0F18',
  card: '#111320',
  border: '#1C1F35',
  borderLit: '#2E3358',
  fg: '#EDF0FF',
  fgDim: '#7B82AA',
  fgMuted: '#3D4166',
  lime: '#AAFF4D',
  limeDim: '#6BA830',
  amber: '#FFB830',
  red: '#FF4466',
  sky: '#44AAFF',
  violet: '#9966FF',
  teal: '#2AFFD8',
};

// ── Challenges ─────────────────────────────────────────────────────────────
const CHALLENGES = [
  {
    id: 'data-structure',
    icon: '🧩',
    title: 'Invent a Data Structure',
    track: 'Algorithms',
    difficulty: 'Hard',
    xp: 300,
    pitch: 'Design a novel data structure for time-series events: fast insertions, efficient range queries, out-of-order support.',
    constraints: [
      'Insertions O(log n)',
      'Range query O(log n + k)',
      'Max 2× memory overhead',
      'Out-of-order inserts OK',
    ],
    rubric: [
      { axis: 'Correctness', weight: 30, desc: 'Does it actually work? Are complexities right?' },
      { axis: 'Novelty', weight: 25, desc: 'Is this genuinely new or just a renamed known structure?' },
      { axis: 'Trade-off Awareness', weight: 20, desc: 'Do you know what you sacrificed?' },
      { axis: 'Edge Cases', weight: 15, desc: 'Empty structure? Duplicate timestamps? Overflow?' },
      { axis: 'Clarity', weight: 10, desc: 'Can an engineer implement this from your description?' },
    ],
    warmup: 'Before you design: what are the 3 most common time-series data structures today? What does each one get wrong?',
    adversarial: [
      'What happens when every insertion is at timestamp 0?',
      'How does your structure behave under memory pressure?',
      "You said O(log n) — prove it. What's the recurrence?",
      'Why not just use a sorted array with binary search?',
    ],
  },
  {
    id: 'rag-eval',
    icon: '🤖',
    title: 'Design a RAG Evaluation Framework',
    track: 'AI Engineering',
    difficulty: 'Advanced',
    xp: 350,
    pitch: "LLM-based apps are hard to evaluate. Design a framework that tells you whether your RAG pipeline is actually getting better — not just on benchmarks.",
    constraints: [
      'No ground-truth labels required',
      'Works on production traffic',
      'Detects hallucinations',
      'Catches retrieval failures vs generation failures separately',
    ],
    rubric: [
      { axis: 'Signal Quality', weight: 35, desc: 'Does this metric actually correlate with real quality?' },
      { axis: 'Separation of Concerns', weight: 25, desc: 'Can you tell retrieval bugs from generation bugs?' },
      { axis: 'Gaming Resistance', weight: 20, desc: 'Can a bad system score well by cheating?' },
      { axis: 'Operationalizability', weight: 20, desc: 'Can you run this on Monday morning?' },
    ],
    warmup: 'Name 3 ways a RAG system can fail. For each: how would you currently know it happened?',
    adversarial: [
      "Your metric rewards longer answers. Isn't that just verbosity bias?",
      'How do you handle domain-specific jargon your evaluator LLM has never seen?',
      'What if the retrieved doc is correct but the LLM ignores it?',
      'How is this different from just using RAGAS?',
    ],
  },
  {
    id: 'pipeline-metric',
    icon: '📊',
    title: 'Invent a Pipeline Health Metric',
    track: 'Data Engineering',
    difficulty: 'Medium',
    xp: 200,
    pitch: "Your data pipelines run fine 99% of the time. But when they degrade silently — stale data, schema drift, skew — you find out from a customer. Design a metric that catches this before users do.",
    constraints: [
      'No manual thresholds to tune',
      'Works across pipelines without customization',
      'Generates an alert, not a dashboard',
      'Explainable: tells you what went wrong, not just that something did',
    ],
    rubric: [
      { axis: 'Actionability', weight: 30, desc: 'When it fires, do you know what to fix?' },
      { axis: 'False Positive Rate', weight: 25, desc: 'Will oncall ignore it after week 2?' },
      { axis: 'Coverage', weight: 25, desc: 'What failure modes does it miss?' },
      { axis: 'Novelty vs. Existing', weight: 20, desc: 'How is this different from dbt tests or Great Expectations?' },
    ],
    warmup: 'List 5 ways a "successful" pipeline run can still produce bad data.',
    adversarial: [
      'What does your metric output when a pipeline just starts running for the first time?',
      'How do you handle seasonal data where distributions shift by design?',
      "You said 'no manual thresholds' — how does it know what normal looks like?",
      'A pipeline drops 0.1% of rows. Does your metric catch it?',
    ],
  },
  {
    id: 'consensus',
    icon: '🌐',
    title: 'Invent a Consensus Protocol',
    track: 'Distributed Systems',
    difficulty: 'Expert',
    xp: 450,
    pitch: "Raft and Paxos optimize for correctness. Design a consensus protocol optimized for a geo-distributed system where network partitions happen every day and latency is the killer.",
    constraints: [
      'Tolerate 2 of 5 nodes failing',
      'Prioritize write latency over read consistency',
      'Works across 3 geographic regions',
      'Degrades gracefully, never corrupts',
    ],
    rubric: [
      { axis: 'Safety', weight: 40, desc: 'Prove it never corrupts data. Under any partition.' },
      { axis: 'Liveness', weight: 20, desc: 'Does it make progress when the network is flaky?' },
      { axis: 'Latency Model', weight: 25, desc: 'How does geo-distance affect your design?' },
      { axis: 'Novelty', weight: 15, desc: 'What specifically makes this better than Raft for this use case?' },
    ],
    warmup: 'What are the 2 hardest problems in Raft? Which one does your protocol make worse?',
    adversarial: [
      'Draw the exact sequence of messages for a leader failover. How many round trips?',
      'Region 1 thinks it has quorum. Region 2 thinks it has quorum. What now?',
      'Your protocol has a fast path. When exactly does it fall back to the slow path?',
      'Compare write latency to Raft in the happy path. Numbers.',
    ],
  },
];

// ── Score parsing helper ──────────────────────────────────────────────────
function parseScores(text, rubric) {
  const scores = {};
  rubric.forEach(r => {
    const regex = new RegExp(`${r.axis}[^\\d]*(\\d+)`, 'i');
    const match = text.match(regex);
    scores[r.axis] = match ? Math.min(parseInt(match[1]), 100) : null;
  });
  return scores;
}

// ── Flatten chat history into a single prompt for askGemini ───────────────
function flattenConversation(messages) {
  return messages
    .map(m => `${m.role === 'user' ? 'CANDIDATE' : 'REVIEWER'}: ${m.content}`)
    .join('\n\n');
}

// ── Workshop Screen ───────────────────────────────────────────────────────
export default function InventChallengesScreen() {
  const [view, setView] = useState('home');
  const [challenge, setChallenge] = useState(null);
  const [warmupAnswer, setWarmupAnswer] = useState('');
  const [designDoc, setDesignDoc] = useState('');
  const [chatHistory, setChatHistory] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [scores, setScores] = useState(null);
  const [scoreText, setScoreText] = useState('');
  const [adversarialIdx, setAdversarialIdx] = useState(0);
  const [completedIds, setCompletedIds] = useState([]);
  const [totalXP, setTotalXP] = useState(0);
  const scrollRef = useRef(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
  }, [view]);

  const scrollToBottom = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  // ── Start warmup ────────────────────────────────────────────────────────
  const startChallenge = (c) => {
    setChallenge(c);
    setWarmupAnswer('');
    setDesignDoc('');
    setChatHistory([]);
    setScores(null);
    setScoreText('');
    setAdversarialIdx(0);
    setView('warmup');
  };

  // ── Submit warmup → get AI feedback → go to work ──────────────────────
  const submitWarmup = async () => {
    if (!warmupAnswer.trim() || loading) return;
    setLoading(true);

    const system = `You are a senior technical interviewer at a top-tier tech company. You give terse, direct, Socratic feedback. No praise unless earned. Your job is to sharpen the engineer's thinking before they design.`;

    const prompt = `Challenge: "${challenge.title}"
Warmup question: "${challenge.warmup}"
Their answer: "${warmupAnswer}"

Give 2-3 sentences of sharp feedback. Point out what they missed or got wrong. End with ONE follow-up question that should inform their design.`;

    try {
      const reply = await askGemini(system, prompt);
      setChatHistory([
        { role: 'assistant', content: reply, type: 'warmup-feedback' }
      ]);
      setView('work');
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setChatHistory([{
        role: 'assistant',
        content: `API error: ${errMsg}. Continue to design.`,
        type: 'error'
      }]);
      setView('work');
    }
    setLoading(false);
  };

  // ── Submit design doc → AI gives structured critique ──────────────────
  const submitDesign = async () => {
    if (!designDoc.trim() || loading) return;
    setLoading(true);

    const rubricStr = challenge.rubric.map(r =>
      `- ${r.axis} (${r.weight}pts): ${r.desc}`
    ).join('\n');

    const system = `You are a principal engineer doing a rigorous design review. You are direct, demanding, and technical. You find the weakest part of any design and attack it. You give specific, actionable feedback — not generic advice.`;

    const prompt = `Challenge: "${challenge.title}"
Problem: ${challenge.pitch}
Constraints: ${challenge.constraints.join(', ')}

Candidate's design:
${designDoc}

Evaluate against this rubric (give each a score 0-100):
${rubricStr}

Format your response EXACTLY as:
SCORES:
${challenge.rubric.map(r => `${r.axis}: [0-100]`).join('\n')}

VERDICT: [1-2 sentences — overall quality, be harsh if warranted]

STRONGEST PART: [what actually works]

CRITICAL WEAKNESS: [the one thing most likely to fail in production]

FIRST QUESTION: [one sharp technical question they must answer before this is implementable]`;

    try {
      const reply = await askGemini(system, prompt);
      const parsed = parseScores(reply, challenge.rubric);
      setScores(parsed);
      setScoreText(reply);
      setChatHistory(prev => [
        ...prev,
        { role: 'user', content: designDoc, type: 'design' },
        { role: 'assistant', content: reply, type: 'critique' },
      ]);
      setView('critique');
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setChatHistory(prev => [...prev, {
        role: 'assistant',
        content: `Evaluation failed: ${errMsg}. Try again.`,
        type: 'error'
      }]);
    }
    setLoading(false);
  };

  // ── Send message in chat (defend, iterate, respond) ───────────────────
  const sendMessage = async () => {
    if (!userInput.trim() || loading) return;
    const msg = userInput.trim();
    setUserInput('');

    const newHistory = [...chatHistory, { role: 'user', content: msg, type: 'reply' }];
    setChatHistory(newHistory);
    setLoading(true);
    scrollToBottom();

    const system = `You are a brutally rigorous senior engineer reviewing a technical design. You're in a live design review. The candidate must DEFEND their design. Ask follow-up questions. Challenge weak points. Push back when they hand-wave. Be specific and technical. If they fix something convincingly, acknowledge it briefly then find the next weak point. End every message with a follow-up question or challenge.`;

    // Flatten multi-turn conversation into a single prompt
    const conversationMessages = newHistory
      .filter(m => m.type !== 'warmup-feedback')
      .map(m => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content
      }));

    const conversationStr = flattenConversation(conversationMessages);

    const prompt = `You are in a live design review for: "${challenge.title}"

CONVERSATION SO FAR:
${conversationStr}

Continue the review. Respond to the candidate's latest message. Be specific and technical. End with a follow-up question or challenge.`;

    try {
      const reply = await askGemini(system, prompt);
      setChatHistory(prev => [...prev, { role: 'assistant', content: reply, type: 'challenge' }]);
      scrollToBottom();
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setChatHistory(prev => [...prev, {
        role: 'assistant',
        content: `Connection error: ${errMsg}`,
        type: 'error'
      }]);
    }
    setLoading(false);
  };

  // ── Fire an adversarial question ──────────────────────────────────────
  const fireAdversarial = () => {
    if (adversarialIdx >= challenge.adversarial.length || loading) return;
    const question = challenge.adversarial[adversarialIdx];
    setAdversarialIdx(i => i + 1);

    const newHistory = [...chatHistory, {
      role: 'assistant',
      content: `**Adversarial:** ${question}`,
      type: 'adversarial'
    }];
    setChatHistory(newHistory);
    scrollToBottom();
  };

  // ── Final score submission ────────────────────────────────────────────
  const finalizeScore = async () => {
    if (loading) return;
    setLoading(true);

    const system = `You are computing a final engineering score. Be precise.`;

    const chatStr = chatHistory
      .filter(m => ['design', 'critique', 'reply', 'challenge'].includes(m.type))
      .map(m => `${m.role === 'user' ? 'CANDIDATE' : 'REVIEWER'}: ${m.content}`)
      .join('\n\n');

    const rubricStr = challenge.rubric.map(r => `${r.axis} (${r.weight}pts)`).join(', ');

    const prompt = `Based on this design review session, give a FINAL score for each axis, accounting for how well the candidate defended and improved their design during discussion.

Rubric: ${rubricStr}

Full session:
${chatStr}

Output ONLY:
FINAL_SCORES:
${challenge.rubric.map(r => `${r.axis}: [0-100]`).join('\n')}
SUMMARY: [2 sentences on what they learned and what to study next]`;

    try {
      const reply = await askGemini(system, prompt);
      const finalParsed = parseScores(reply, challenge.rubric);
      setScores(finalParsed);
      setScoreText(reply);
      if (!completedIds.includes(challenge.id)) {
        setCompletedIds(prev => [...prev, challenge.id]);
        const earned = computeXP(finalParsed, challenge);
        setTotalXP(prev => prev + earned);
      }
      setView('score');
    } catch (_) {
      setView('score');
    }
    setLoading(false);
  };

  const computeXP = (scoreMap, c) => {
    if (!scoreMap) return 0;
    const vals = Object.values(scoreMap).filter(Boolean);
    if (!vals.length) return 0;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return Math.round((avg / 100) * c.xp);
  };

  const diffColor = (d) => {
    if (d === 'Medium') return K.lime;
    if (d === 'Hard') return K.amber;
    if (d === 'Advanced') return K.sky;
    return K.red;
  };

  // ── Parse critique sections ───────────────────────────────────────────
  const parseCritique = (text) => {
    const sections = {};
    const patterns = {
      verdict: /VERDICT:\s*(.+?)(?=STRONGEST|CRITICAL|FIRST|$)/si,
      strongest: /STRONGEST PART:\s*(.+?)(?=CRITICAL|FIRST|$)/si,
      weakness: /CRITICAL WEAKNESS:\s*(.+?)(?=FIRST|$)/si,
      question: /FIRST QUESTION:\s*(.+?)$/si,
    };
    Object.entries(patterns).forEach(([k, re]) => {
      const m = text.match(re);
      if (m) sections[k] = m[1].trim();
    });
    return sections;
  };

  // ════════════════════════════════════════════════════════════════
  // HOME
  // ════════════════════════════════════════════════════════════════
  if (view === 'home') {
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView style={s.root} showsVerticalScrollIndicator={false}>
          <View style={s.homeHead}>
            <Text style={s.homeEyebrow}>KESANDU</Text>
            <Text style={s.homeH1}>INVENT</Text>
            <Text style={s.homeTagline}>
              Design. Defend. Get destroyed. Learn.
            </Text>
            <View style={s.homeStats}>
              <View style={s.homeStat}>
                <Text style={s.homeStatN}>{totalXP}</Text>
                <Text style={s.homeStatL}>XP</Text>
              </View>
              <View style={s.homeStatDiv} />
              <View style={s.homeStat}>
                <Text style={s.homeStatN}>{completedIds.length}</Text>
                <Text style={s.homeStatL}>Done</Text>
              </View>
              <View style={s.homeStatDiv} />
              <View style={s.homeStat}>
                <Text style={s.homeStatN}>{CHALLENGES.length}</Text>
                <Text style={s.homeStatL}>Total</Text>
              </View>
            </View>
          </View>

          <View style={s.howBox}>
            <Text style={s.howTitle}>This is an AI design review.</Text>
            <Text style={s.howBody}>
              You design something real. AI plays the role of a senior engineer who actually read your doc — and will tear it apart. You defend. You iterate. You get scored.{'\n\n'}
              This is closer to a real design review than any tutorial.
            </Text>
          </View>

          <View style={s.challengeList}>
            {CHALLENGES.map(c => {
              const done = completedIds.includes(c.id);
              return (
                <TouchableOpacity
                  key={c.id}
                  style={[s.card, done && s.cardDone]}
                  onPress={() => startChallenge(c)}
                  activeOpacity={0.85}
                >
                  {done && <View style={s.doneTag}><Text style={s.doneTagText}>DONE</Text></View>}
                  <View style={s.cardRow}>
                    <Text style={s.cardIcon}>{c.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.cardTrack}>{c.track}</Text>
                      <Text style={s.cardTitle}>{c.title}</Text>
                    </View>
                    <View style={s.xpPill}>
                      <Text style={s.xpPillN}>+{c.xp}</Text>
                      <Text style={s.xpPillL}>XP</Text>
                    </View>
                  </View>
                  <Text style={s.cardPitch} numberOfLines={2}>{c.pitch}</Text>
                  <View style={s.cardFoot}>
                    <View style={[s.diffPill, { borderColor: diffColor(c.difficulty) }]}>
                      <Text style={[s.diffPillText, { color: diffColor(c.difficulty) }]}>
                        {c.difficulty}
                      </Text>
                    </View>
                    <Text style={s.cardRubric}>
                      {c.rubric.length} rubric axes · {c.adversarial.length} adversarial Qs
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // WARMUP
  // ════════════════════════════════════════════════════════════════
  if (view === 'warmup') {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.topBar}>
            <TouchableOpacity onPress={() => setView('home')}>
              <Text style={s.back}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.topBarTitle} numberOfLines={1}>{challenge.title}</Text>
            <View style={s.xpSmall}><Text style={s.xpSmallText}>+{challenge.xp} XP</Text></View>
          </View>

          <ScrollView style={s.root} contentContainerStyle={{ padding: 20 }}>
            <View style={s.warmupBanner}>
              <Text style={s.warmupBannerLabel}>WARM-UP</Text>
              <Text style={s.warmupBannerSub}>Before you design, think first.</Text>
            </View>

            <View style={s.pitchBox}>
              <Text style={s.pitchLabel}>THE CHALLENGE</Text>
              <Text style={s.pitchText}>{challenge.pitch}</Text>
            </View>

            <View style={s.constraintBox}>
              <Text style={s.constraintLabel}>HARD CONSTRAINTS</Text>
              {challenge.constraints.map((c, i) => (
                <View key={i} style={s.constraintRow}>
                  <Text style={s.constraintDot}>▸</Text>
                  <Text style={s.constraintText}>{c}</Text>
                </View>
              ))}
            </View>

            <Text style={s.warmupQ}>{challenge.warmup}</Text>

            <TextInput
              style={s.bigInput}
              placeholder="Answer here before designing..."
              placeholderTextColor={K.fgMuted}
              multiline
              value={warmupAnswer}
              onChangeText={setWarmupAnswer}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[s.btn, (!warmupAnswer.trim() || loading) && s.btnDim]}
              onPress={submitWarmup}
              disabled={!warmupAnswer.trim() || loading}
            >
              <Text style={s.btnText}>
                {loading ? 'Getting feedback...' : 'Submit → Start Designing'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // WORK (Design Doc)
  // ════════════════════════════════════════════════════════════════
  if (view === 'work') {
    const warmupFeedback = chatHistory.find(m => m.type === 'warmup-feedback');
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.topBar}>
            <TouchableOpacity onPress={() => setView('warmup')}>
              <Text style={s.back}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.topBarTitle}>Design Doc</Text>
          </View>

          <ScrollView style={s.root} contentContainerStyle={{ padding: 20 }}>
            {warmupFeedback && (
              <View style={s.feedbackBubble}>
                <Text style={s.feedbackLabel}>REVIEWER FEEDBACK ON YOUR WARMUP</Text>
                <Text style={s.feedbackText}>{warmupFeedback.content}</Text>
              </View>
            )}

            <Text style={s.workLabel}>RUBRIC — you'll be scored on:</Text>
            {challenge.rubric.map((r, i) => (
              <View key={i} style={s.rubricRow}>
                <Text style={s.rubricAxis}>{r.axis}</Text>
                <Text style={s.rubricWt}>{r.weight}pts</Text>
                <Text style={s.rubricDesc}>{r.desc}</Text>
              </View>
            ))}

            <Text style={s.workInstruct}>
              Write your design below. Be specific: include your approach, the key data structures or mechanisms, complexity analysis, and trade-offs. Vague answers score poorly.
            </Text>

            <TextInput
              style={[s.bigInput, { minHeight: 320 }]}
              placeholder={`My design for: ${challenge.title}\n\nApproach:\n\nKey mechanisms:\n\nComplexity:\n\nTrade-offs:\n\nEdge cases:`}
              placeholderTextColor={K.fgMuted}
              multiline
              value={designDoc}
              onChangeText={setDesignDoc}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[s.btn, (!designDoc.trim() || loading) && s.btnDim]}
              onPress={submitDesign}
              disabled={!designDoc.trim() || loading}
            >
              <Text style={s.btnText}>
                {loading ? 'Evaluating...' : 'Submit for Review →'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // CRITIQUE + LIVE DEFENSE
  // ════════════════════════════════════════════════════════════════
  if (view === 'critique') {
    const sections = parseCritique(scoreText);
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.topBar}>
            <TouchableOpacity onPress={() => setView('work')}>
              <Text style={s.back}>← Edit</Text>
            </TouchableOpacity>
            <Text style={s.topBarTitle}>Design Review</Text>
            <TouchableOpacity style={s.finalizeBtn} onPress={finalizeScore} disabled={loading}>
              <Text style={s.finalizeBtnText}>{loading ? '...' : 'Finalize →'}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView ref={scrollRef} style={s.root} contentContainerStyle={{ padding: 20 }}>

            {scores && (
              <View style={s.scoreGrid}>
                <Text style={s.scoreGridTitle}>Initial Scores</Text>
                {challenge.rubric.map(r => {
                  const val = scores[r.axis];
                  const pct = val ? val / 100 : 0;
                  const barColor = pct > 0.7 ? K.lime : pct > 0.45 ? K.amber : K.red;
                  return (
                    <View key={r.axis} style={s.scoreRow}>
                      <Text style={s.scoreAxis}>{r.axis}</Text>
                      <View style={s.scoreBarBg}>
                        <View style={[s.scoreBarFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
                      </View>
                      <Text style={[s.scoreVal, { color: barColor }]}>{val ?? '?'}</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {sections.verdict && (
              <View style={s.verdictBox}>
                <Text style={s.verdictLabel}>VERDICT</Text>
                <Text style={s.verdictText}>{sections.verdict}</Text>
              </View>
            )}

            <View style={s.critiqueRow}>
              {sections.strongest && (
                <View style={[s.halfBox, { borderColor: K.lime + '55' }]}>
                  <Text style={[s.halfLabel, { color: K.lime }]}>✓ STRENGTH</Text>
                  <Text style={s.halfText}>{sections.strongest}</Text>
                </View>
              )}
              {sections.weakness && (
                <View style={[s.halfBox, { borderColor: K.red + '55' }]}>
                  <Text style={[s.halfLabel, { color: K.red }]}>✗ CRITICAL WEAKNESS</Text>
                  <Text style={s.halfText}>{sections.weakness}</Text>
                </View>
              )}
            </View>

            {sections.question && (
              <View style={s.challengeQ}>
                <Text style={s.challengeQLabel}>REVIEWER QUESTION — DEFEND THIS:</Text>
                <Text style={s.challengeQText}>{sections.question}</Text>
              </View>
            )}

            {chatHistory.filter(m => ['reply', 'challenge', 'adversarial'].includes(m.type)).map((m, i) => (
              <View
                key={i}
                style={[s.bubble, m.role === 'user' ? s.bubbleUser : s.bubbleAI]}
              >
                {m.type === 'adversarial' && (
                  <Text style={s.adversarialTag}>⚔ ADVERSARIAL</Text>
                )}
                <Text style={s.bubbleText}>{m.content.replace(/^\*\*Adversarial:\*\* /, '')}</Text>
              </View>
            ))}

            {loading && (
              <View style={s.bubbleAI}>
                <Text style={[s.bubbleText, { color: K.fgMuted }]}>Thinking...</Text>
              </View>
            )}

            {adversarialIdx < challenge.adversarial.length && (
              <TouchableOpacity style={s.adversarialBtn} onPress={fireAdversarial} disabled={loading}>
                <Text style={s.adversarialBtnText}>
                  ⚔ Fire Adversarial Question ({adversarialIdx + 1}/{challenge.adversarial.length})
                </Text>
              </TouchableOpacity>
            )}

            <View style={{ height: 20 }} />
          </ScrollView>

          <View style={s.inputBar}>
            <TextInput
              style={s.inputBarField}
              placeholder="Defend your design..."
              placeholderTextColor={K.fgMuted}
              value={userInput}
              onChangeText={setUserInput}
              multiline
              maxLength={600}
            />
            <TouchableOpacity
              style={[s.sendBtn, (!userInput.trim() || loading) && s.sendBtnDim]}
              onPress={sendMessage}
              disabled={!userInput.trim() || loading}
            >
              <Text style={s.sendBtnText}>→</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════
  // FINAL SCORE
  // ════════════════════════════════════════════════════════════════
  if (view === 'score') {
    const earned = computeXP(scores, challenge);
    const summaryMatch = scoreText.match(/SUMMARY:\s*(.+?)$/si);
    const summary = summaryMatch ? summaryMatch[1].trim() : null;

    return (
      <SafeAreaView style={s.safe}>
        <ScrollView style={s.root} contentContainerStyle={{ padding: 24 }}>
          <Text style={s.scorePageEmoji}>{challenge.icon}</Text>
          <Text style={s.scorePageTitle}>Review Complete</Text>
          <Text style={s.scorePageSub}>{challenge.title}</Text>

          <View style={s.xpBlock}>
            <Text style={s.xpBlockN}>+{earned}</Text>
            <Text style={s.xpBlockL}>XP EARNED</Text>
          </View>

          <View style={s.finalScoreGrid}>
            {challenge.rubric.map(r => {
              const val = scores?.[r.axis];
              const pct = val ? val / 100 : 0;
              const barColor = pct > 0.7 ? K.lime : pct > 0.45 ? K.amber : K.red;
              return (
                <View key={r.axis} style={s.finalScoreRow}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={s.finalAxis}>{r.axis}</Text>
                    <Text style={[s.finalVal, { color: barColor }]}>{val ?? '?'}/100</Text>
                  </View>
                  <View style={s.finalBarBg}>
                    <View style={[s.finalBarFill, { width: `${pct * 100}%`, backgroundColor: barColor }]} />
                  </View>
                  <Text style={s.finalAxisDesc}>{r.desc}</Text>
                </View>
              );
            })}
          </View>

          {summary && (
            <View style={s.summaryBox}>
              <Text style={s.summaryLabel}>WHAT YOU LEARNED</Text>
              <Text style={s.summaryText}>{summary}</Text>
            </View>
          )}

          <TouchableOpacity style={s.btn} onPress={() => setView('home')}>
            <Text style={s.btnText}>← Back to Challenges</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.btn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: K.sky, marginTop: 10 }]}
            onPress={() => startChallenge(challenge)}
          >
            <Text style={[s.btnText, { color: K.sky }]}>Attempt Again</Text>
          </TouchableOpacity>
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

// ── Styles ────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: K.bg },
  root: { flex: 1 },

  homeHead: {
    padding: 24, paddingTop: 20, alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: K.border, marginBottom: 8,
  },
  homeEyebrow: { fontSize: 11, fontWeight: '700', color: K.fgMuted, letterSpacing: 4, marginBottom: 4 },
  homeH1: { fontSize: 52, fontWeight: '900', color: K.fg, letterSpacing: 6 },
  homeTagline: { fontSize: 14, color: K.fgDim, marginTop: 4, marginBottom: 20, textAlign: 'center' },
  homeStats: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  homeStat: { alignItems: 'center' },
  homeStatN: { fontSize: 30, fontWeight: '900', color: K.fg },
  homeStatL: { fontSize: 11, color: K.fgMuted, marginTop: 1 },
  homeStatDiv: { width: 1, height: 28, backgroundColor: K.border },

  howBox: {
    margin: 16, backgroundColor: K.card, borderRadius: 12, padding: 18,
    borderWidth: 1, borderColor: K.border,
  },
  howTitle: { fontSize: 15, fontWeight: '800', color: K.fg, marginBottom: 8 },
  howBody: { fontSize: 13, color: K.fgDim, lineHeight: 22 },

  challengeList: { paddingHorizontal: 16, gap: 12 },
  card: {
    backgroundColor: K.card, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: K.border,
  },
  cardDone: { borderColor: K.limeDim + '88', backgroundColor: K.lime + '06' },
  doneTag: {
    position: 'absolute', top: 12, right: 12,
    backgroundColor: K.lime + '22', paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 6, borderWidth: 1, borderColor: K.lime + '44',
  },
  doneTagText: { color: K.lime, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  cardRow: { flexDirection: 'row', gap: 12, marginBottom: 10, alignItems: 'flex-start' },
  cardIcon: { fontSize: 32, lineHeight: 40 },
  cardTrack: { fontSize: 10, fontWeight: '700', color: K.violet, letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 2 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: K.fg },
  xpPill: { alignItems: 'flex-end' },
  xpPillN: { fontSize: 22, fontWeight: '900', color: K.amber },
  xpPillL: { fontSize: 9, fontWeight: '700', color: K.amber + '99', letterSpacing: 1 },
  cardPitch: { fontSize: 13, color: K.fgDim, lineHeight: 20, marginBottom: 12 },
  cardFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diffPill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  diffPillText: { fontSize: 11, fontWeight: '700' },
  cardRubric: { fontSize: 11, color: K.fgMuted },

  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: K.border, gap: 10,
  },
  back: { color: K.sky, fontSize: 14, fontWeight: '600' },
  topBarTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: K.fg },
  xpSmall: { backgroundColor: K.amber + '22', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  xpSmallText: { color: K.amber, fontSize: 12, fontWeight: '700' },
  finalizeBtn: { backgroundColor: K.teal + '22', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: K.teal + '55' },
  finalizeBtnText: { color: K.teal, fontSize: 13, fontWeight: '700' },

  warmupBanner: {
    borderBottomWidth: 2, borderBottomColor: K.violet, paddingBottom: 12, marginBottom: 20,
  },
  warmupBannerLabel: { fontSize: 13, fontWeight: '900', color: K.violet, letterSpacing: 3 },
  warmupBannerSub: { fontSize: 20, fontWeight: '700', color: K.fg, marginTop: 4 },
  pitchBox: {
    backgroundColor: K.ink, borderRadius: 10, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: K.borderLit,
  },
  pitchLabel: { fontSize: 10, fontWeight: '700', color: K.sky, letterSpacing: 2, marginBottom: 8 },
  pitchText: { fontSize: 14, color: K.fg, lineHeight: 22 },
  constraintBox: {
    backgroundColor: K.amber + '0A', borderRadius: 10, padding: 14, marginBottom: 20,
    borderWidth: 1, borderColor: K.amber + '33',
  },
  constraintLabel: { fontSize: 10, fontWeight: '700', color: K.amber, letterSpacing: 2, marginBottom: 8 },
  constraintRow: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  constraintDot: { color: K.amber, fontSize: 12, marginTop: 2 },
  constraintText: { flex: 1, fontSize: 13, color: K.fgDim, lineHeight: 20 },
  warmupQ: {
    fontSize: 18, fontWeight: '700', color: K.fg, lineHeight: 26,
    marginBottom: 16, borderLeftWidth: 3, borderLeftColor: K.violet, paddingLeft: 12,
  },

  bigInput: {
    backgroundColor: K.ink, borderRadius: 12, padding: 16, fontSize: 14,
    color: K.fg, lineHeight: 22, minHeight: 200, textAlignVertical: 'top',
    borderWidth: 1, borderColor: K.border, marginBottom: 4, fontFamily: 'monospace',
  },

  btn: {
    backgroundColor: K.teal, borderRadius: 12, paddingVertical: 15,
    alignItems: 'center', marginTop: 16,
  },
  btnDim: { opacity: 0.35 },
  btnText: { color: K.bg, fontSize: 15, fontWeight: '800' },

  feedbackBubble: {
    backgroundColor: K.violet + '11', borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: K.violet + '44', marginBottom: 24,
  },
  feedbackLabel: { fontSize: 10, fontWeight: '700', color: K.violet, letterSpacing: 2, marginBottom: 8 },
  feedbackText: { fontSize: 14, color: K.fg, lineHeight: 22 },

  workLabel: { fontSize: 10, fontWeight: '700', color: K.fgMuted, letterSpacing: 2, marginBottom: 10 },
  rubricRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8,
    backgroundColor: K.card, borderRadius: 8, padding: 10,
  },
  rubricAxis: { fontSize: 13, fontWeight: '700', color: K.fg, width: 100 },
  rubricWt: { fontSize: 12, fontWeight: '700', color: K.amber, width: 36 },
  rubricDesc: { flex: 1, fontSize: 12, color: K.fgDim, lineHeight: 18 },
  workInstruct: { fontSize: 13, color: K.fgDim, lineHeight: 21, marginVertical: 16 },

  scoreGrid: {
    backgroundColor: K.card, borderRadius: 12, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: K.border,
  },
  scoreGridTitle: { fontSize: 11, fontWeight: '700', color: K.fgMuted, letterSpacing: 2, marginBottom: 12 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  scoreAxis: { fontSize: 12, color: K.fgDim, width: 110 },
  scoreBarBg: { flex: 1, height: 6, backgroundColor: K.border, borderRadius: 3, overflow: 'hidden' },
  scoreBarFill: { height: '100%', borderRadius: 3 },
  scoreVal: { fontSize: 13, fontWeight: '700', width: 26, textAlign: 'right' },

  verdictBox: {
    backgroundColor: K.ink, borderRadius: 12, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: K.borderLit,
  },
  verdictLabel: { fontSize: 10, fontWeight: '700', color: K.sky, letterSpacing: 2, marginBottom: 8 },
  verdictText: { fontSize: 15, color: K.fg, lineHeight: 23, fontWeight: '600' },

  critiqueRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  halfBox: {
    flex: 1, backgroundColor: K.ink, borderRadius: 10, padding: 12,
    borderWidth: 1,
  },
  halfLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  halfText: { fontSize: 12, color: K.fgDim, lineHeight: 19 },

  challengeQ: {
    backgroundColor: K.amber + '0D', borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: K.amber + '44', marginBottom: 16,
  },
  challengeQLabel: { fontSize: 10, fontWeight: '800', color: K.amber, letterSpacing: 2, marginBottom: 8 },
  challengeQText: { fontSize: 15, fontWeight: '700', color: K.fg, lineHeight: 23 },

  bubble: { borderRadius: 12, padding: 14, marginBottom: 10, maxWidth: '92%' },
  bubbleUser: { backgroundColor: K.teal + '18', alignSelf: 'flex-end', borderWidth: 1, borderColor: K.teal + '44' },
  bubbleAI: { backgroundColor: K.card, alignSelf: 'flex-start', borderWidth: 1, borderColor: K.border },
  bubbleText: { fontSize: 14, color: K.fg, lineHeight: 22 },
  adversarialTag: { fontSize: 10, fontWeight: '800', color: K.red, letterSpacing: 2, marginBottom: 6 },

  adversarialBtn: {
    borderWidth: 1, borderColor: K.red + '55', borderRadius: 10, padding: 14,
    alignItems: 'center', marginBottom: 12, backgroundColor: K.red + '0A',
  },
  adversarialBtnText: { color: K.red, fontSize: 14, fontWeight: '700' },

  inputBar: {
    flexDirection: 'row', gap: 10, padding: 12,
    borderTopWidth: 1, borderTopColor: K.border, backgroundColor: K.bg,
  },
  inputBarField: {
    flex: 1, backgroundColor: K.card, borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 10, fontSize: 14, color: K.fg, maxHeight: 100,
    borderWidth: 1, borderColor: K.border,
  },
  sendBtn: {
    backgroundColor: K.teal, width: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },
  sendBtnDim: { opacity: 0.35 },
  sendBtnText: { color: K.bg, fontSize: 20, fontWeight: '900' },

  scorePageEmoji: { fontSize: 60, textAlign: 'center', marginTop: 20, marginBottom: 10 },
  scorePageTitle: { fontSize: 36, fontWeight: '900', color: K.fg, textAlign: 'center' },
  scorePageSub: { fontSize: 14, color: K.fgDim, textAlign: 'center', marginBottom: 24 },
  xpBlock: {
    alignItems: 'center', backgroundColor: K.amber + '18', borderRadius: 20,
    paddingVertical: 20, marginBottom: 24, borderWidth: 1, borderColor: K.amber + '44',
  },
  xpBlockN: { fontSize: 56, fontWeight: '900', color: K.amber },
  xpBlockL: { fontSize: 13, fontWeight: '700', color: K.amber + '99', letterSpacing: 3 },
  finalScoreGrid: { gap: 14, marginBottom: 20 },
  finalScoreRow: {
    backgroundColor: K.card, borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: K.border,
  },
  finalAxis: { fontSize: 14, fontWeight: '700', color: K.fg },
  finalVal: { fontSize: 14, fontWeight: '800' },
  finalBarBg: { height: 6, backgroundColor: K.border, borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
  finalBarFill: { height: '100%', borderRadius: 3 },
  finalAxisDesc: { fontSize: 12, color: K.fgMuted },
  summaryBox: {
    backgroundColor: K.card, borderRadius: 12, padding: 16, marginBottom: 20,
    borderWidth: 1, borderColor: K.borderLit,
  },
  summaryLabel: { fontSize: 10, fontWeight: '700', color: K.teal, letterSpacing: 2, marginBottom: 8 },
  summaryText: { fontSize: 14, color: K.fg, lineHeight: 23 },
});