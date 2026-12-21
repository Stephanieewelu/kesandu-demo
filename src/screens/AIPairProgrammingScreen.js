import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Platform,
  KeyboardAvoidingView, FlatList, Modal, Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { askGemini } from '../geminiClient';

const { width: W } = Dimensions.get('window');

const C = {
  bg: '#08090C', ink: '#0E1015', card: '#12141B', panel: '#181B24',
  surface: '#1E222E', border: '#262A3A', borderLit: '#333850',
  fg: '#EDF0FA', fgDim: '#8892B0', fgMuted: '#464F6A',
  teal: '#20E8C8', sky: '#3AA0FF', violet: '#9070FF', gold: '#F0C030',
  green: '#30E090', red: '#FF4060', orange: '#FF8840', rose: '#FF6088',
  cyan: '#40D0F0',
};

const FENCE = String.fromCharCode(96, 96, 96);
const STORAGE_KEY = '@pair_prog_v2';

const TRACKS = [
  {
    id: 'ai', name: 'AI Engineering', icon: '◈', color: C.violet,
    domains: [
      { id: 'rag',      name: 'RAG Systems',      icon: '⊡', skills: ['Chunking', 'Embeddings', 'Vector Search', 'Reranking', 'Prompt Grounding'] },
      { id: 'agents',   name: 'AI Agents',         icon: '⊞', skills: ['Tool Use', 'Planning', 'Memory', 'Error Recovery', 'Multi-Agent'] },
      { id: 'eval',     name: 'LLM Evaluation',    icon: '⊙', skills: ['Metrics Design', 'Benchmarking', 'Human Eval', 'Regression Testing'] },
      { id: 'finetune', name: 'Fine-Tuning',       icon: '⊕', skills: ['Data Prep', 'Quality Filtering', 'Dedup', 'Format Conversion'] },
      { id: 'serving',  name: 'Model Serving',     icon: '⊘', skills: ['Batching', 'Caching', 'Load Balancing', 'Canary Deploy'] },
      { id: 'safety',   name: 'AI Safety',         icon: '⊗', skills: ['Guardrails', 'Red Teaming', 'Jailbreak Prevention', 'Content Filter'] },
    ],
  },
  {
    id: 'de', name: 'Data Engineering', icon: '◉', color: C.teal,
    domains: [
      { id: 'elt',       name: 'ELT Pipelines',     icon: '⊡', skills: ['Schema Validation', 'Idempotency', 'Quality Checks', 'Observability'] },
      { id: 'streaming', name: 'Stream Processing',  icon: '⊞', skills: ['Windowing', 'Watermarks', 'State Mgmt', 'Exactly-Once'] },
      { id: 'warehouse', name: 'Data Warehousing',   icon: '⊙', skills: ['Star Schema', 'SCD Type 2', 'Fact Tables', 'SQL Transforms'] },
      { id: 'orchestr',  name: 'Orchestration',      icon: '⊕', skills: ['DAG Design', 'Dependency Resolution', 'Retry Logic', 'Scheduling'] },
      { id: 'lakehouse', name: 'Lakehouse',          icon: '⊘', skills: ['Partitioning', 'Compaction', 'Time Travel', 'Schema Evolution'] },
      { id: 'quality',   name: 'Data Quality',       icon: '⊗', skills: ['Profiling', 'Anomaly Detection', 'Lineage', 'SLA Monitoring'] },
    ],
  },
];

const DIFFICULTIES = [
  { id: 'build',     label: 'Build',     icon: '○', color: C.green,  xp: 20, desc: 'Guided implementation — more hints' },
  { id: 'challenge', label: 'Challenge', icon: '◐', color: C.gold,   xp: 40, desc: 'Less guidance, harder problems' },
  { id: 'architect', label: 'Architect', icon: '◈', color: C.orange, xp: 70, desc: 'System design + scalability focus' },
  { id: 'guru',      label: 'Guru',      icon: '✦', color: C.red,    xp: 100, desc: 'Production edge cases, minimal help' },
];

const LEVELS = [
  { name: 'Seedling',     icon: '○', minXP: 0,    color: C.fgMuted },
  { name: 'Practitioner', icon: '◐', minXP: 100,  color: C.green },
  { name: 'Builder',      icon: '◈', minXP: 250,  color: C.sky },
  { name: 'Architect',    icon: '◆', minXP: 500,  color: C.violet },
  { name: 'Guru',         icon: '✦', minXP: 1000, color: C.gold },
];

const PHASES = [
  {
    id: 'understand', name: 'Understand', icon: '?', color: C.sky,
    instruction: 'Ask the developer to explain the problem in their own words. What are inputs, outputs, constraints? Do not let them code yet. One question at a time.',
  },
  {
    id: 'design', name: 'Design', icon: '◈', color: C.violet,
    instruction: 'Now push them to design before coding. Ask about data structures, algorithms, trade-offs. Challenge their choices. What are the failure modes? One question at a time.',
  },
  {
    id: 'implement', name: 'Implement', icon: '◐', color: C.teal,
    instruction: 'They are coding now. Review incrementally. Point out bugs as they appear. Ask about edge cases for each function. Never write more than 3 lines of code for them.',
  },
  {
    id: 'harden', name: 'Harden', icon: '◆', color: C.orange,
    instruction: 'Code works for happy path. Now break it. Ask about error handling, concurrency, scale. What if the input is 10x larger? What if a dependency fails?',
  },
  {
    id: 'reflect', name: 'Reflect', icon: '✦', color: C.gold,
    instruction: 'Session is maturing. Ask them to self-evaluate. What would they change? What did they learn? Compare to industry patterns. Give a final assessment only when asked.',
  },
];

const PHASE_ACTIONS = {
  understand: [
    { id: 'restate',   label: '? Restate',     prompt: 'Can you restate what this problem is really asking in one sentence?' },
    { id: 'inputs',    label: '◈ Inputs',      prompt: 'What are the exact inputs and outputs? What types, what constraints?' },
    { id: 'analogy',   label: '◐ Analogy',     prompt: 'Can you explain this with a real-world analogy?' },
    { id: 'edge',      label: '◆ Edge Cases',  prompt: 'What edge cases should we think about before we start?' },
  ],
  design: [
    { id: 'structure', label: '◈ Structure',   prompt: 'What data structures would you use and why?' },
    { id: 'tradeoff',  label: '◐ Trade-offs',  prompt: 'What are the trade-offs of your approach vs alternatives?' },
    { id: 'scale',     label: '◆ Scale',       prompt: 'How does this design hold up at 100x scale?' },
    { id: 'start',     label: '○ Start Code',  prompt: 'I think I have a solid design. Ready to start implementing.' },
  ],
  implement: [
    { id: 'hint',      label: '? Hint',        prompt: 'I am stuck. Give me a directional hint, not the answer.' },
    { id: 'review',    label: '◎ Review',      prompt: 'Review what I have so far — any bugs or issues?' },
    { id: 'test',      label: '◉ Test',        prompt: 'What test cases should I write for this function?' },
    { id: 'next',      label: '○ Next',        prompt: 'This function works. What should I implement next?' },
  ],
  harden: [
    { id: 'break',     label: '✗ Break It',    prompt: 'Try to break my implementation. What inputs would cause failures?' },
    { id: 'perf',      label: '◆ Performance', prompt: 'Where are the performance bottlenecks? How do I optimize?' },
    { id: 'prod',      label: '◈ Production',  prompt: 'What would need to change to deploy this in production?' },
    { id: 'monitor',   label: '◐ Observe',     prompt: 'How should I monitor and observe this in production?' },
  ],
  reflect: [
    { id: 'learned',   label: '? Learned',     prompt: 'What did I learn from this session?' },
    { id: 'redo',      label: '◐ Redo',        prompt: 'If I started over, what would I do differently?' },
    { id: 'compare',   label: '◈ Industry',    prompt: 'How does my approach compare to industry best practices?' },
    { id: 'score',     label: '✦ Evaluate',    prompt: 'Give me an honest evaluation of my work this session.' },
  ],
};

// ── Helpers ───────────────────────────────────────────────────────────
function safeJSON(text) {
  if (!text) return null;
  try { return JSON.parse(text.trim()); } catch (_) {}
  try {
    const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) return JSON.parse(m[1].trim());
  } catch (_) {}
  try {
    const m = text.match(/(\{[\s\S]*\})/);
    if (m) return JSON.parse(m[1].trim());
  } catch (_) {}
  return null;
}

function getLevel(xp) {
  let level = LEVELS[0];
  for (const l of LEVELS) {
    if (xp >= l.minXP) level = l;
  }
  return level;
}

function getNextLevel(xp) {
  for (const l of LEVELS) {
    if (xp < l.minXP) return l;
  }
  return null;
}

function buildFallbackCode(domain, diff) {
  var lines = [
    '# ' + domain.name + ' — ' + diff.label + ' Challenge',
    '# Implement the TODOs below',
    '',
    'from typing import List, Dict, Any, Optional',
    '',
    'class Solution:',
    '    def __init__(self):',
    '        # TODO: Initialize your data structures',
    '        pass',
    '',
    '    def process(self, data: List[Dict]) -> Dict:',
    '        # TODO: Core processing logic',
    '        pass',
    '',
    '    def validate(self, result: Dict) -> bool:',
    '        # TODO: Validate your output',
    '        pass',
    '',
    '    def run(self, input_data: Any) -> Dict:',
    '        # TODO: Orchestrate the full pipeline',
    '        pass',
    '',
    '',
    '# Test',
    'if __name__ == "__main__":',
    '    sol = Solution()',
    '    # TODO: Add test cases',
    '    pass',
  ];
  return lines.join('\n');
}

function buildFallbackChallenge(track, domain, diff) {
  return {
    title: domain.name + ' ' + diff.label + ' Challenge',
    description: 'Build a ' + domain.name.toLowerCase() + ' system. Implement the core classes and handle edge cases.',
    language: 'Python',
    duration: '30-45 min',
    starterCode: buildFallbackCode(domain, diff),
    track: track.name,
    trackColor: track.color,
    domain: domain.name,
    domainId: domain.id,
    difficulty: diff,
    skills: domain.skills.slice(0, 4),
    socraticOpener: null,
  };
}

// ═══════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════
export default function AIPairProgrammingScreen({ userData, userProfile }) {
  const [screen, setScreen] = useState('home');
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [selectedDomain, setSelectedDomain] = useState(null);
  const [selectedDifficulty, setSelectedDiff] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  const [phase, setPhase] = useState(0);
  const [reviewModal, setReviewModal] = useState(false);
  const [reviewText, setReviewText] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);

  const [profile, setProfile] = useState({
    xp: 0, sessions: 0, completedDomains: {},
    history: [], streakDays: 0, lastSessionDate: null,
  });

  const scrollRef = useRef(null);
  const codeRef = useRef('');
  const msgCountRef = useRef(0);
  const sessionStartRef = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(function (raw) {
      if (raw) {
        try { setProfile(JSON.parse(raw)); } catch (_) {}
      }
    });
  }, []);

  const saveProfile = useCallback(function (updated) {
    setProfile(updated);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(function () {});
  }, []);

  const level = useMemo(function () { return getLevel(profile.xp); }, [profile.xp]);
  const nextLevel = useMemo(function () { return getNextLevel(profile.xp); }, [profile.xp]);
  const currentPhase = PHASES[Math.min(phase, PHASES.length - 1)];
  const currentActions = PHASE_ACTIONS[currentPhase.id] || PHASE_ACTIONS.implement;

  const sessionDuration = sessionStartRef.current
    ? Math.floor((Date.now() - sessionStartRef.current) / 60000) : 0;

  const updateCode = useCallback(function (newCode) {
    setCode(newCode);
    codeRef.current = newCode;
  }, []);

  const resetToHome = useCallback(function () {
    setScreen('home');
    setChallenge(null);
    setMessages([]);
    setCode('');
    setSelectedTrack(null);
    setSelectedDomain(null);
    setSelectedDiff(null);
    setPhase(0);
  }, []);

  // ══════════════════════════════════════════════════════════════════════
  // GENERATE CHALLENGE
  // ══════════════════════════════════════════════════════════════════════
  const generateChallenge = useCallback(async function () {
    if (!selectedTrack || !selectedDomain || !selectedDifficulty) return;

    setGenerating(true);
    setScreen('session');
    setChallenge(null);
    setMessages([]);

    var diff = DIFFICULTIES.find(function (d) { return d.id === selectedDifficulty; });
    var track = TRACKS.find(function (t) { return t.id === selectedTrack; });
    var domain = track.domains.find(function (d) { return d.id === selectedDomain; });
    var completedCount = (profile.completedDomains[domain.id] || []).length;

    var systemPrompt = [
      'You are a challenge generator for a Socratic pair programming app.',
      'Generate a unique coding challenge. Never repeat. Be creative.',
      'The developer has completed ' + completedCount + ' challenges in this domain.',
      completedCount > 2 ? 'Generate something more advanced and niche.' : '',
      'You MUST respond with ONLY valid JSON. No markdown, no explanation, no fences.',
    ].join(' ');

    var userPrompt = [
      'Generate a ' + diff.label + '-level ' + domain.name + ' challenge.',
      'Track: ' + track.name,
      'Skills to test: ' + domain.skills.join(', '),
      '',
      'Difficulty guide:',
      '- Build: guided implementation, clear TODO comments, straightforward',
      '- Challenge: less guidance, compound problems, tricky edge cases',
      '- Architect: system design, scalability, multi-component',
      '- Guru: production disasters, performance crises, adversarial inputs',
      '',
      'Respond with ONLY this JSON (no markdown fences):',
      '{',
      '  "title": "Short descriptive title",',
      '  "description": "2-3 sentence description",',
      '  "language": "Python",',
      '  "duration": "30-45 min",',
      '  "starterCode": "starter code with TODO comments, 30-80 lines, use single quotes only, no backticks",',
      '  "concepts": ["concept1", "concept2", "concept3"],',
      '  "socraticOpener": "A Socratic opening question about the problem"',
      '}',
    ].join('\n');

    for (var attempt = 0; attempt < 2; attempt++) {
      try {
        var raw = await askGemini(systemPrompt, userPrompt);
        var parsed = safeJSON(raw);

        if (!parsed || !parsed.title) {
          if (attempt === 0) continue;
          throw new Error('AI returned invalid format');
        }

        if (!parsed.starterCode || parsed.starterCode.length < 20) {
          parsed.starterCode = buildFallbackCode(domain, diff);
        }

        var ch = {
          title: parsed.title,
          description: parsed.description || domain.name + ' challenge',
          language: parsed.language || 'Python',
          duration: parsed.duration || '30-45 min',
          starterCode: parsed.starterCode,
          track: track.name,
          trackColor: track.color,
          domain: domain.name,
          domainId: domain.id,
          difficulty: diff,
          skills: parsed.concepts || domain.skills.slice(0, 4),
          socraticOpener: parsed.socraticOpener,
        };

        setChallenge(ch);
        setCode(ch.starterCode);
        codeRef.current = ch.starterCode;
        setPhase(0);
        msgCountRef.current = 0;
        sessionStartRef.current = Date.now();

        setMessages([{
          id: '0', role: 'ai', type: 'socratic', phase: 'understand',
          text: ch.socraticOpener || 'Before we write any code — explain this problem in your own words. What are the inputs, outputs, and constraints?',
        }]);

        setGenerating(false);
        return;

      } catch (err) {
        if (attempt === 1) {
          var fallback = buildFallbackChallenge(track, domain, diff);
          setChallenge(fallback);
          setCode(fallback.starterCode);
          codeRef.current = fallback.starterCode;
          setPhase(0);
          msgCountRef.current = 0;
          sessionStartRef.current = Date.now();
          setMessages([{
            id: '0', role: 'ai', type: 'socratic', phase: 'understand',
            text: 'Before we start coding — walk me through what this problem is asking. What are the key components?',
          }]);
          setGenerating(false);
          return;
        }
      }
    }

    setGenerating(false);
  }, [selectedTrack, selectedDomain, selectedDifficulty, profile]);

  // ══════════════════════════════════════════════════════════════════════
  // SEND MESSAGE
  // ══════════════════════════════════════════════════════════════════════
  const sendMessage = useCallback(async function (customText) {
    var text = customText || inputText.trim();
    if (!text || loading || !challenge) return;

    var userMsg = { id: Date.now().toString(), role: 'user', text: text };
    setMessages(function (prev) { return prev.concat([userMsg]); });
    if (!customText) setInputText('');
    setLoading(true);
    msgCountRef.current += 1;

    setTimeout(function () {
      if (scrollRef.current) scrollRef.current.scrollToEnd({ animated: true });
    }, 100);

    try {
      var recentMsgs = messages.slice(-12).concat([userMsg]);
      var history = recentMsgs
        .map(function (m) { return (m.role === 'ai' ? 'Mentor' : 'Developer') + ': ' + m.text; })
        .join('\n\n');

      var diff = challenge.difficulty;
      var lang = (challenge.language || 'python').toLowerCase();

      var msgCount = msgCountRef.current;
      var newPhase = phase;
      if (msgCount >= 16 && phase < 4) newPhase = 4;
      else if (msgCount >= 12 && phase < 3) newPhase = 3;
      else if (msgCount >= 7 && phase < 2) newPhase = 2;
      else if (msgCount >= 3 && phase < 1) newPhase = 1;
      if (newPhase !== phase) setPhase(newPhase);

      var activePhase = PHASES[Math.min(newPhase, PHASES.length - 1)];

      var guruAdjust = diff.id === 'guru'
        ? 'Be ruthless. Assume senior-level knowledge. Challenge everything. Accept nothing without justification.'
        : diff.id === 'architect'
        ? 'Focus on system-level thinking. Push for scalability, fault tolerance, and production considerations.'
        : diff.id === 'build'
        ? 'Be encouraging but still Socratic. Give slightly more direction if they are truly stuck after 2 attempts.'
        : 'Balance guidance with challenge. Push them but do not frustrate.';

      var systemPrompt = [
        'You are a Socratic programming mentor. NEVER give complete solutions.',
        'Current phase: ' + activePhase.name + ' — ' + activePhase.instruction,
        '',
        guruAdjust,
        '',
        'Rules:',
        '- ONE question or point per response. No walls of text.',
        '- 2-5 sentences max.',
        '- If they are wrong, ask a question that leads them to discover why.',
        '- If they ask for the answer, refuse. Reframe as a question.',
        '- Reference specific lines in their code when relevant.',
        '- Track: ' + challenge.track + ' / ' + challenge.domain,
        '- Difficulty: ' + diff.label,
      ].join('\n');

      var userPrompt = [
        'CHALLENGE: "' + challenge.title + '"',
        challenge.description,
        '',
        'CURRENT CODE:',
        FENCE + lang,
        codeRef.current,
        FENCE,
        '',
        'CONVERSATION (last 12 messages):',
        history,
        '',
        'Respond as JSON:',
        '{',
        '  "text": "Your Socratic response (2-5 sentences, one core point)",',
        '  "type": "question|insight|challenge|nudge|correction|praise",',
        '  "codeHint": null,',
        '  "phaseReady": false',
        '}',
        '',
        'Set phaseReady=true if the developer has demonstrated mastery of the current phase.',
        'codeHint: only if absolutely necessary, max 3 lines, wrapped in description not raw code.',
      ].join('\n');

      var raw = await askGemini(systemPrompt, userPrompt);
      var parsed = safeJSON(raw);

      var responseText = (parsed && parsed.text) ? parsed.text : (raw || 'Interesting. Walk me through your reasoning on that.');
      var responseType = (parsed && parsed.type) ? parsed.type : 'question';

      if (parsed && parsed.phaseReady && phase < PHASES.length - 1) {
        var next = phase + 1;
        setPhase(next);
        responseText += '\n\n' + PHASES[next].icon + ' Moving to **' + PHASES[next].name + '** phase.';
      }

      if (parsed && parsed.codeHint) {
        responseText += '\n\n> Hint: ' + parsed.codeHint;
      }

      setMessages(function (prev) {
        return prev.concat([{
          id: (Date.now() + 1).toString(),
          role: 'ai',
          type: responseType,
          phase: activePhase.id,
          text: responseText,
        }]);
      });

      setTimeout(function () {
        if (scrollRef.current) scrollRef.current.scrollToEnd({ animated: true });
      }, 150);

    } catch (err) {
      var errMsg = err instanceof Error ? err.message : String(err);
      setMessages(function (prev) {
        return prev.concat([{
          id: (Date.now() + 1).toString(),
          role: 'ai', type: 'error',
          text: 'Connection lost: ' + errMsg + '. Keep thinking — what were you about to say?',
        }]);
      });
    }
    setLoading(false);
  }, [inputText, loading, messages, challenge, phase]);

  // ══════════════════════════════════════════════════════════════════════
  // CODE REVIEW
  // ══════════════════════════════════════════════════════════════════════
  const requestReview = useCallback(async function () {
    if (reviewLoading || !challenge) return;
    setReviewModal(true);
    setReviewLoading(true);
    setReviewText('');

    var lang = (challenge.language || 'python').toLowerCase();
    var diff = challenge.difficulty;

    var systemPrompt = 'You are a senior ' + challenge.track + ' engineer. Review code with brutal honesty scaled to ' + diff.label + ' level expectations. Be specific, line-level.';

    var userPrompt = [
      'Review for: "' + challenge.title + '" (' + diff.label + ' difficulty)',
      '',
      FENCE + lang,
      codeRef.current,
      FENCE,
      '',
      'FORMAT (plain text, not JSON):',
      '',
      'WHAT WORKS (2-3 strengths)',
      '',
      'BUGS (specific line-level issues)',
      '',
      'MISSING (what is not implemented yet)',
      '',
      'IMPROVEMENTS (design, performance, readability)',
      '',
      'PRODUCTION READINESS (would you deploy this?)',
      '',
      'SCORE: X/10 — one sentence justification',
      '',
      'NEXT STEP: one specific thing to do next',
    ].join('\n');

    try {
      var result = await askGemini(systemPrompt, userPrompt);
      setReviewText(result || 'Could not generate review.');
    } catch (err) {
      var errMsg = err instanceof Error ? err.message : String(err);
      setReviewText('Review failed: ' + errMsg);
    }
    setReviewLoading(false);
  }, [challenge, reviewLoading]);

  // ══════════════════════════════════════════════════════════════════════
  // COMPLETE SESSION
  // ══════════════════════════════════════════════════════════════════════
  const completeSession = useCallback(function () {
    if (!challenge) return;

    var xpEarned = challenge.difficulty.xp;
    var domainId = challenge.domainId;
    var completed = profile.completedDomains[domainId] || [];

    var today = new Date().toDateString();
    var isNewDay = profile.lastSessionDate !== today;
    var streakContinues = isNewDay && profile.lastSessionDate &&
      (Date.now() - new Date(profile.lastSessionDate).getTime()) < 172800000;

    var updated = {
      xp: profile.xp + xpEarned,
      sessions: profile.sessions + 1,
      completedDomains: Object.assign({}, profile.completedDomains),
      streakDays: streakContinues ? profile.streakDays + 1 : isNewDay ? 1 : profile.streakDays,
      lastSessionDate: today,
      history: [
        { title: challenge.title, domain: challenge.domain, xp: xpEarned, date: new Date().toISOString() },
      ].concat(profile.history.slice(0, 49)),
    };

    updated.completedDomains[domainId] = completed.concat([{
      title: challenge.title,
      difficulty: challenge.difficulty.id,
      date: new Date().toISOString(),
      duration: sessionDuration,
      messages: msgCountRef.current,
    }]);

    saveProfile(updated);
    setScreen('complete');
  }, [challenge, profile, sessionDuration, saveProfile]);

  // ══════════════════════════════════════════════════════════════════════
  // RENDER — HOME
  // ══════════════════════════════════════════════════════════════════════
  if (screen === 'home') {
    var xpProgress = nextLevel
      ? (profile.xp - level.minXP) / (nextLevel.minXP - level.minXP)
      : 1;

    return (
      <SafeAreaView style={st.safe}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>

          <View style={st.homeHeader}>
            <Text style={st.eyebrow}>KESANDU / LABFORGE</Text>
            <Text style={st.h1}>PAIR PROGRAMMING</Text>
            <Text style={st.subtitle}>Socratic coding — your AI partner asks the questions</Text>
          </View>

          <View style={[st.levelCard, { borderColor: level.color + '44' }]}>
            <View style={st.levelRow}>
              <View>
                <Text style={[st.levelIcon, { color: level.color }]}>{level.icon}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <Text style={[st.levelName, { color: level.color }]}>{level.name}</Text>
                <Text style={st.levelXP}>{profile.xp} XP</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={st.levelSessions}>{profile.sessions} sessions</Text>
                {profile.streakDays > 0 && (
                  <Text style={[st.streakBadge, { color: C.orange }]}>{'🔥 ' + profile.streakDays + 'd streak'}</Text>
                )}
              </View>
            </View>
            {nextLevel && (
              <View style={st.xpBarOuter}>
                <View style={[st.xpBarInner, { width: Math.max(4, xpProgress * 100) + '%', backgroundColor: level.color }]} />
                <Text style={st.xpBarLabel}>{nextLevel.minXP - profile.xp} XP to {nextLevel.name}</Text>
              </View>
            )}
          </View>

          <Text style={st.sectionLabel}>Choose a track</Text>
          {TRACKS.map(function (track) {
            return (
              <TouchableOpacity
                key={track.id}
                style={[st.trackCard, selectedTrack === track.id && { borderColor: track.color, backgroundColor: track.color + '08' }]}
                onPress={function () { setSelectedTrack(track.id); setSelectedDomain(null); setSelectedDiff(null); }}
                activeOpacity={0.8}
              >
                <Text style={[st.trackIcon, { color: track.color }]}>{track.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[st.trackName, selectedTrack === track.id && { color: track.color }]}>{track.name}</Text>
                  <Text style={st.trackDomainCount}>{track.domains.length} domains</Text>
                </View>
                {selectedTrack === track.id && <Text style={{ color: track.color, fontSize: 18 }}>{'▸'}</Text>}
              </TouchableOpacity>
            );
          })}

          {selectedTrack && (
            <View>
              <Text style={st.sectionLabel}>Choose a domain</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 4 }}>
                {TRACKS.find(function (t) { return t.id === selectedTrack; }).domains.map(function (domain) {
                  var count = (profile.completedDomains[domain.id] || []).length;
                  var selected = selectedDomain === domain.id;
                  var trackColor = TRACKS.find(function (t) { return t.id === selectedTrack; }).color;
                  return (
                    <TouchableOpacity
                      key={domain.id}
                      style={[st.domainChip, selected && { borderColor: trackColor, backgroundColor: trackColor + '12' }]}
                      onPress={function () { setSelectedDomain(domain.id); setSelectedDiff(null); }}
                    >
                      <Text style={[st.domainIcon, selected && { color: trackColor }]}>{domain.icon}</Text>
                      <Text style={[st.domainName, selected && { color: trackColor }]}>{domain.name}</Text>
                      {count > 0 && (
                        <View style={[st.domainBadge, { backgroundColor: trackColor + '33' }]}>
                          <Text style={[st.domainBadgeText, { color: trackColor }]}>{count}</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {selectedDomain && (
                <View style={st.skillPreview}>
                  {TRACKS.find(function (t) { return t.id === selectedTrack; })
                    .domains.find(function (d) { return d.id === selectedDomain; })
                    .skills.map(function (skill, i) {
                      return (
                        <View key={i} style={st.skillPill}>
                          <Text style={st.skillText}>{skill}</Text>
                        </View>
                      );
                    })}
                </View>
              )}
            </View>
          )}

          {selectedDomain && (
            <View>
              <Text style={st.sectionLabel}>Choose intensity</Text>
              {DIFFICULTIES.map(function (diff) {
                var selected = selectedDifficulty === diff.id;
                var locked = diff.id === 'guru' && profile.xp < 500;
                return (
                  <TouchableOpacity
                    key={diff.id}
                    style={[st.diffCard, selected && { borderColor: diff.color, backgroundColor: diff.color + '08' }, locked && { opacity: 0.4 }]}
                    onPress={function () { if (!locked) setSelectedDiff(diff.id); }}
                    disabled={locked}
                    activeOpacity={0.8}
                  >
                    <Text style={[st.diffIcon, { color: diff.color }]}>{diff.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[st.diffLabel, selected && { color: diff.color }]}>{diff.label}</Text>
                      <Text style={st.diffDesc}>{diff.desc}</Text>
                    </View>
                    <Text style={[st.diffXP, { color: diff.color }]}>+{diff.xp} XP</Text>
                  </TouchableOpacity>
                );
              })}
              {profile.xp < 500 && (
                <Text style={st.lockedNote}>{'✦ Guru unlocks at 500 XP (' + (500 - profile.xp) + ' to go)'}</Text>
              )}
            </View>
          )}

          {selectedDifficulty && (
            <TouchableOpacity style={st.launchBtn} onPress={generateChallenge} activeOpacity={0.85}>
              <Text style={st.launchText}>{'Generate Challenge →'}</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════
  // RENDER — SESSION
  // ══════════════════════════════════════════════════════════════════════
  if (screen === 'session') {

    if (generating) {
      return (
        <SafeAreaView style={st.safe}>
          <View style={st.genWrap}>
            <ActivityIndicator size="large" color={C.teal} />
            <Text style={st.genText}>Generating your challenge...</Text>
            <Text style={st.genSub}>AI is crafting a unique problem for you</Text>
          </View>
        </SafeAreaView>
      );
    }

    if (!challenge) {
      var errorMsg = messages.length > 0 && messages[0].type === 'error'
        ? messages[0].text : 'Challenge generation failed. Please try again.';
      return (
        <SafeAreaView style={st.safe}>
          <View style={st.genWrap}>
            <Text style={{ fontSize: 32, marginBottom: 16, color: C.red }}>{'✗'}</Text>
            <Text style={st.genText}>Generation Failed</Text>
            <Text style={[st.genSub, { marginHorizontal: 20, textAlign: 'center' }]}>{errorMsg}</Text>
            <TouchableOpacity style={[st.launchBtn, { marginTop: 24, paddingHorizontal: 30 }]} onPress={generateChallenge}>
              <Text style={st.launchText}>{'↺ Retry'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginTop: 16 }} onPress={resetToHome}>
              <Text style={{ color: C.sky, fontSize: 14 }}>{'← Back to Home'}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }

    var phaseProgress = ((phase + 1) / PHASES.length) * 100;

    return (
      <SafeAreaView style={st.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

          <View style={st.sessionHeader}>
            <TouchableOpacity onPress={resetToHome}>
              <Text style={st.backBtn}>{'←'}</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, marginHorizontal: 10 }}>
              <Text style={st.sessionTitle} numberOfLines={1}>{challenge.title}</Text>
              <View style={st.sessionMetaRow}>
                <Text style={[st.phaseBadge, { color: currentPhase.color }]}>
                  {currentPhase.icon + ' ' + currentPhase.name}
                </Text>
                <Text style={st.metaDot}>{'·'}</Text>
                <Text style={st.sessionMeta}>{sessionDuration}m</Text>
                <Text style={st.metaDot}>{'·'}</Text>
                <Text style={st.sessionMeta}>{msgCountRef.current} msgs</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row' }}>
              <TouchableOpacity style={st.headerBtn} onPress={requestReview}>
                <Text style={[st.headerBtnText, { color: C.violet }]}>{'◎'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[st.headerBtn, { marginLeft: 6 }]} onPress={completeSession}>
                <Text style={[st.headerBtnText, { color: C.green }]}>{'✓'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={st.phaseBar}>
            <View style={[st.phaseBarFill, { width: phaseProgress + '%', backgroundColor: currentPhase.color }]} />
          </View>

          <View style={st.tabRow}>
            {['chat', 'code'].map(function (tab) {
              return (
                <TouchableOpacity key={tab} style={[st.tab, activeTab === tab && st.tabActive]} onPress={function () { setActiveTab(tab); }}>
                  <Text style={[st.tabText, activeTab === tab && st.tabTextActive]}>
                    {tab === 'chat' ? '◐ Chat' : '◈ Code'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {activeTab === 'code' && (
            <View style={{ flex: 1 }}>
              <View style={st.codeBar}>
                <Text style={st.codeBarLang}>{challenge.language || 'Python'}</Text>
                <TouchableOpacity onPress={function () { setCode(challenge.starterCode); codeRef.current = challenge.starterCode; }}>
                  <Text style={st.codeBarAction}>{'↺ Reset'}</Text>
                </TouchableOpacity>
              </View>
              <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="always">
                <TextInput
                  style={st.codeEditor}
                  value={code}
                  onChangeText={updateCode}
                  multiline
                  textAlignVertical="top"
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  keyboardAppearance="dark"
                />
              </ScrollView>
            </View>
          )}

          {activeTab === 'chat' && (
            <View style={{ flex: 1 }}>
              <FlatList
                ref={scrollRef}
                data={messages}
                keyExtractor={function (item) { return item.id; }}
                contentContainerStyle={{ padding: 12, paddingBottom: 8 }}
                keyboardShouldPersistTaps="always"
                onContentSizeChange={function () {
                  if (scrollRef.current) scrollRef.current.scrollToEnd({ animated: true });
                }}
                renderItem={function (info) {
                  var item = info.item;
                  var isUser = item.role === 'user';
                  var typeColor = item.type === 'error' ? C.red
                    : item.type === 'praise' ? C.green
                    : item.type === 'challenge' ? C.orange
                    : item.type === 'correction' ? C.rose
                    : C.fgDim;

                  return (
                    <View style={[st.msgRow, isUser && st.msgRowUser]}>
                      {!isUser && item.type && item.type !== 'error' && item.type !== 'socratic' && (
                        <View style={[st.msgTag, { borderColor: typeColor + '44' }]}>
                          <Text style={[st.msgTagText, { color: typeColor }]}>{item.type}</Text>
                        </View>
                      )}
                      <View style={[st.bubble, isUser ? st.userBubble : st.aiBubble, item.type === 'error' && st.errorBubble]}>
                        <Text style={st.bubbleText}>{item.text}</Text>
                      </View>
                    </View>
                  );
                }}
              />

              {loading && (
                <View style={st.typingRow}>
                  <ActivityIndicator size="small" color={C.teal} />
                  <Text style={st.typingText}>Thinking...</Text>
                </View>
              )}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.quickRow} contentContainerStyle={{ paddingHorizontal: 12 }}>
                {currentActions.map(function (action) {
                  return (
                    <TouchableOpacity key={action.id} style={st.quickBtn} onPress={function () { sendMessage(action.prompt); }} disabled={loading}>
                      <Text style={st.quickBtnText}>{action.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={st.inputRow}>
                <TextInput
                  style={st.chatInput}
                  placeholder="Explain your thinking..."
                  placeholderTextColor={C.fgMuted}
                  value={inputText}
                  onChangeText={setInputText}
                  multiline
                  blurOnSubmit={false}
                  maxLength={1000}
                />
                <TouchableOpacity
                  style={[st.sendBtn, (!inputText.trim() || loading) && { opacity: 0.3 }]}
                  onPress={function () { sendMessage(); }}
                  disabled={!inputText.trim() || loading}
                >
                  <Text style={st.sendBtnText}>{'↑'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          <Modal visible={reviewModal} transparent animationType="slide">
            <View style={st.modalBg}>
              <View style={st.modalSheet}>
                <View style={st.modalHeader}>
                  <Text style={st.modalTitle}>{'◎ Code Review'}</Text>
                  <TouchableOpacity onPress={function () { setReviewModal(false); }}>
                    <Text style={st.modalClose}>{'✕'}</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ flex: 1, padding: 16 }}>
                  {reviewLoading ? (
                    <View style={st.centerWrap}>
                      <ActivityIndicator size="large" color={C.violet} />
                      <Text style={st.centerText}>Analysing your code...</Text>
                    </View>
                  ) : (
                    <View>
                      <Text style={st.reviewContent}>{reviewText}</Text>
                      <TouchableOpacity style={st.doneBtn} onPress={function () { setReviewModal(false); }}>
                        <Text style={st.doneBtnText}>Back to Coding</Text>
                      </TouchableOpacity>
                      <View style={{ height: 30 }} />
                    </View>
                  )}
                </ScrollView>
              </View>
            </View>
          </Modal>

        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════
  // RENDER — COMPLETION
  // ══════════════════════════════════════════════════════════════════════
  if (screen === 'complete' && challenge) {
    var xpEarned = challenge.difficulty.xp;
    var newTotal = profile.xp;
    var newLevel = getLevel(newTotal);
    var prevLevel = getLevel(newTotal - xpEarned);
    var leveledUp = newLevel.name !== prevLevel.name;

    return (
      <SafeAreaView style={st.safe}>
        <ScrollView contentContainerStyle={{ padding: 20, alignItems: 'center', paddingTop: 60 }}>

          {leveledUp ? (
            <View style={st.levelUpWrap}>
              <Text style={st.levelUpIcon}>{newLevel.icon}</Text>
              <Text style={[st.levelUpText, { color: newLevel.color }]}>LEVEL UP</Text>
              <Text style={[st.levelUpName, { color: newLevel.color }]}>{newLevel.name}</Text>
            </View>
          ) : (
            <View style={st.completeIconWrap}>
              <Text style={st.completeIcon}>{'✓'}</Text>
            </View>
          )}

          <Text style={st.completeTitle}>Session Complete</Text>
          <Text style={st.completeChallenge}>{challenge.title}</Text>

          <View style={st.statGrid}>
            <View style={st.statBox}>
              <Text style={[st.statValue, { color: C.teal }]}>+{xpEarned}</Text>
              <Text style={st.statLabel}>XP Earned</Text>
            </View>
            <View style={st.statBox}>
              <Text style={[st.statValue, { color: C.sky }]}>{sessionDuration}m</Text>
              <Text style={st.statLabel}>Duration</Text>
            </View>
            <View style={st.statBox}>
              <Text style={[st.statValue, { color: C.violet }]}>{msgCountRef.current}</Text>
              <Text style={st.statLabel}>Messages</Text>
            </View>
            <View style={st.statBox}>
              <Text style={[st.statValue, { color: C.gold }]}>{PHASES[Math.min(phase, PHASES.length - 1)].name}</Text>
              <Text style={st.statLabel}>Final Phase</Text>
            </View>
          </View>

          <View style={st.xpSummary}>
            <Text style={st.xpSummaryText}>{'Total: ' + newTotal + ' XP'}</Text>
            {nextLevel && (
              <Text style={st.xpSummaryNext}>{(nextLevel.minXP - newTotal) + ' XP to ' + nextLevel.name}</Text>
            )}
          </View>

          <TouchableOpacity style={st.launchBtn} onPress={resetToHome}>
            <Text style={st.launchText}>{'Next Challenge →'}</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

// ══════════════════════════════════════════════════════════════════════
// STYLES
// ══════════════════════════════════════════════════════════════════════
const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  homeHeader: { alignItems: 'center', marginBottom: 20, paddingTop: 8 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: C.fgMuted, letterSpacing: 5, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  h1: { fontSize: 26, fontWeight: '900', color: C.fg, letterSpacing: 2, textAlign: 'center' },
  subtitle: { fontSize: 13, color: C.fgDim, marginTop: 6, textAlign: 'center' },
  sectionLabel: { fontSize: 12, fontWeight: '700', color: C.fgMuted, letterSpacing: 1, marginTop: 20, marginBottom: 10 },
  levelCard: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 6, borderWidth: 1, borderColor: C.border },
  levelRow: { flexDirection: 'row', alignItems: 'center' },
  levelIcon: { fontSize: 28 },
  levelName: { fontSize: 16, fontWeight: '800' },
  levelXP: { fontSize: 12, color: C.fgDim, marginTop: 2 },
  levelSessions: { fontSize: 11, color: C.fgMuted },
  streakBadge: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  xpBarOuter: { height: 6, backgroundColor: C.surface, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  xpBarInner: { height: 6, borderRadius: 3 },
  xpBarLabel: { fontSize: 10, color: C.fgMuted, marginTop: 4, textAlign: 'right' },
  trackCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  trackIcon: { fontSize: 22, marginRight: 14 },
  trackName: { fontSize: 15, fontWeight: '700', color: C.fg },
  trackDomainCount: { fontSize: 11, color: C.fgMuted, marginTop: 2 },
  domainChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginRight: 8, borderWidth: 1, borderColor: C.border },
  domainIcon: { fontSize: 14, marginRight: 6, color: C.fgDim },
  domainName: { fontSize: 12, fontWeight: '600', color: C.fgDim },
  domainBadge: { marginLeft: 6, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6 },
  domainBadgeText: { fontSize: 10, fontWeight: '700' },
  skillPreview: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  skillPill: { backgroundColor: C.surface, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 7, marginRight: 6, marginBottom: 6, borderWidth: 1, borderColor: C.border },
  skillText: { fontSize: 11, color: C.fgDim, fontWeight: '600' },
  diffCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  diffIcon: { fontSize: 18, marginRight: 14 },
  diffLabel: { fontSize: 14, fontWeight: '700', color: C.fg },
  diffDesc: { fontSize: 11, color: C.fgMuted, marginTop: 2 },
  diffXP: { fontSize: 12, fontWeight: '800' },
  lockedNote: { fontSize: 11, color: C.fgMuted, textAlign: 'center', marginTop: 4 },
  launchBtn: { backgroundColor: C.teal, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 24 },
  launchText: { color: C.bg, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  genWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  genText: { color: C.fg, fontSize: 16, fontWeight: '700', marginTop: 20 },
  genSub: { color: C.fgMuted, fontSize: 13, marginTop: 6 },
  sessionHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.ink },
  backBtn: { color: C.sky, fontSize: 18, fontWeight: '700', paddingRight: 4 },
  sessionTitle: { fontSize: 14, fontWeight: '700', color: C.fg },
  sessionMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  phaseBadge: { fontSize: 10, fontWeight: '700' },
  metaDot: { fontSize: 10, color: C.fgMuted, marginHorizontal: 5 },
  sessionMeta: { fontSize: 10, color: C.fgMuted },
  headerBtn: { backgroundColor: C.surface, width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  headerBtnText: { fontSize: 16, fontWeight: '700' },
  phaseBar: { height: 3, backgroundColor: C.surface },
  phaseBarFill: { height: 3 },
  tabRow: { flexDirection: 'row', backgroundColor: C.ink, borderBottomWidth: 1, borderBottomColor: C.border },
  tab: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: C.teal },
  tabText: { fontSize: 13, fontWeight: '600', color: C.fgMuted },
  tabTextActive: { color: C.teal },
  codeBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, backgroundColor: C.panel, borderBottomWidth: 1, borderBottomColor: C.border },
  codeBarLang: { fontSize: 11, fontWeight: '700', color: C.sky, backgroundColor: C.sky + '15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  codeBarAction: { fontSize: 12, color: C.fgDim, fontWeight: '600' },
  codeEditor: { padding: 14, fontSize: 12, color: C.fg, backgroundColor: C.card, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 19, minHeight: 500, textAlignVertical: 'top' },
  msgRow: { marginBottom: 10 },
  msgRowUser: { alignItems: 'flex-end' },
  msgTag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginBottom: 4, borderWidth: 1 },
  msgTagText: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  bubble: { maxWidth: '88%', borderRadius: 14, padding: 14 },
  aiBubble: { backgroundColor: C.card, borderWidth: 1, borderColor: C.border, alignSelf: 'flex-start' },
  userBubble: { backgroundColor: C.teal + '18', borderWidth: 1, borderColor: C.teal + '44', alignSelf: 'flex-end' },
  errorBubble: { backgroundColor: C.red + '10', borderColor: C.red + '33' },
  bubbleText: { fontSize: 14, color: C.fg, lineHeight: 22 },
  typingRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  typingText: { fontSize: 12, color: C.fgMuted, marginLeft: 8 },
  quickRow: { borderTopWidth: 1, borderTopColor: C.border, paddingVertical: 8, backgroundColor: C.ink, maxHeight: 48 },
  quickBtn: { backgroundColor: C.surface, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, marginRight: 8, borderWidth: 1, borderColor: C.border },
  quickBtnText: { fontSize: 12, fontWeight: '600', color: C.fgDim },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 10, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.bg },
  chatInput: { flex: 1, backgroundColor: C.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, color: C.fg, maxHeight: 100, borderWidth: 1, borderColor: C.border, marginRight: 8 },
  sendBtn: { backgroundColor: C.teal, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sendBtnText: { color: C.bg, fontSize: 20, fontWeight: '900' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalSheet: { flex: 1, backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '88%', paddingBottom: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  modalTitle: { fontSize: 17, fontWeight: '800', color: C.fg },
  modalClose: { fontSize: 20, color: C.fgDim, padding: 8 },
  centerWrap: { paddingVertical: 60, alignItems: 'center' },
  centerText: { color: C.fgDim, fontSize: 14, marginTop: 16 },
  reviewContent: { fontSize: 14, color: C.fg, lineHeight: 24 },
  doneBtn: { backgroundColor: C.violet, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 24 },
  doneBtnText: { color: C.bg, fontSize: 15, fontWeight: '800' },
  levelUpWrap: { alignItems: 'center', marginBottom: 20 },
  levelUpIcon: { fontSize: 48 },
  levelUpText: { fontSize: 12, fontWeight: '900', letterSpacing: 4, marginTop: 8 },
  levelUpName: { fontSize: 28, fontWeight: '900', marginTop: 4 },
  completeIconWrap: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.green + '18', borderWidth: 2, borderColor: C.green, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  completeIcon: { fontSize: 28, color: C.green, fontWeight: '900' },
  completeTitle: { fontSize: 22, fontWeight: '900', color: C.fg, marginBottom: 6 },
  completeChallenge: { fontSize: 14, color: C.fgDim, textAlign: 'center', marginBottom: 24 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 20, width: '100%' },
  statBox: { width: '45%', backgroundColor: C.card, borderRadius: 12, padding: 16, margin: 4, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, color: C.fgMuted, marginTop: 4 },
  xpSummary: { alignItems: 'center', marginBottom: 10 },
  xpSummaryText: { fontSize: 16, fontWeight: '700', color: C.fg },
  xpSummaryNext: { fontSize: 12, color: C.fgMuted, marginTop: 4 },
});