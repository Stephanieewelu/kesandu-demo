/**
 * NEURAL RECALL ENGINE
 * Spaced Repetition powered by Gemini-generated cards
 * Tracks: AI Engineering · Data Engineering · ML Systems · LLMOps · Data Architecture
 * Algorithm: SM-2 with retention probability decay
 * Aesthetic: Terminal brutalism — monospaced, signal-noise, amber on void
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, SafeAreaView, Animated, Dimensions, Alert,
  ActivityIndicator, Platform,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Shared Gemini client (rate-limit proof, one queue across all screens) ─────
import {
  askGemini,
  getCooldownRemaining,
  addCooldownListener,
  removeCooldownListener,
} from '../geminiClient';

const { width: W } = Dimensions.get('window');

// ── Colour tokens — terminal amber on void ────────────────────────────────────
const C = {
  void:     '#030305',
  deep:     '#08080F',
  surface:  '#0C0C18',
  elevated: '#131322',
  border:   '#1E1E32',
  dim:      '#2A2A44',

  text:   '#F5F0E8',   // warm white
  sub:    '#9090A8',
  muted:  '#44445A',
  ghost:  '#28283C',

  amber:  '#F5A623',   // primary accent — neural amber
  ember:  '#FF6B35',   // danger / wrong
  nova:   '#50FA7B',   // success / correct
  tide:   '#2EC4B6',   // Data Engineering
  pulse:  '#6C8EFA',   // ML Systems
  plasma: '#BD93F9',   // AI Engineering
  rose:   '#FF79C6',   // LLMOps
  gold:   '#FFD700',   // Data Architecture
  ice:    '#8BE9FD',   // info
};

// ── Track taxonomy ─────────────────────────────────────────────────────────────
const TRACKS = [
  { key: 'AI Engineering',    color: C.plasma, glyph: 'AIE', icon: '◈' },
  { key: 'Data Engineering',  color: C.tide,   glyph: 'DE',  icon: '◉' },
  { key: 'ML Systems',        color: C.pulse,  glyph: 'ML',  icon: '◐' },
  { key: 'LLMOps',            color: C.rose,   glyph: 'LLM', icon: '◎' },
  { key: 'Data Architecture', color: C.gold,   glyph: 'DA',  icon: '◆' },
];

const CARD_TYPES = [
  { key: 'concept',   label: 'CONCEPT',   color: C.pulse  },
  { key: 'tradeoff',  label: 'TRADEOFF',  color: C.amber  },
  { key: 'debug',     label: 'DEBUG',     color: C.ember  },
  { key: 'design',    label: 'DESIGN',    color: C.tide   },
  { key: 'recall',    label: 'RECALL',    color: C.plasma },
];

const LEVELS = [
  { key: 'Foundational', color: C.nova,   rank: 1 },
  { key: 'Practitioner', color: C.amber,  rank: 2 },
  { key: 'Expert',       color: C.ember,  rank: 3 },
  { key: 'Guru',         color: C.plasma, rank: 4 },
];

// ── SM-2 Algorithm ─────────────────────────────────────────────────────────────
const SM2 = {
  fresh: () => ({
    ef: 2.5, interval: 0, reps: 0,
    nextReview: new Date().toISOString(),
    lastReview: null, reviews: 0, correct: 0,
    streak: 0, bestStreak: 0, avgQ: 0,
    maturity: 'new', history: [],
  }),
  step: (card, q) => {
    let { ef, interval, reps } = card;
    const now = new Date();
    if (q >= 3) {
      if (reps === 0)      interval = 1;
      else if (reps === 1) interval = 4;
      else                 interval = Math.round(interval * ef);
      reps += 1;
    } else {
      reps = 0; interval = 0;
    }
    ef = Math.max(1.3, ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
    const next = new Date(now);
    if (interval === 0) next.setMinutes(next.getMinutes() + 10);
    else                next.setDate(next.getDate() + interval);
    const streak   = q >= 3 ? (card.streak || 0) + 1 : 0;
    const reviews  = (card.reviews || 0) + 1;
    const correct  = (card.correct || 0) + (q >= 3 ? 1 : 0);
    const avgQ     = ((card.avgQ || 0) * (reviews - 1) + q) / reviews;
    let maturity   = 'new';
    if (reps >= 5 && interval >= 21)     maturity = 'mature';
    else if (reps >= 3 && interval >= 7) maturity = 'young';
    else if (reps >= 1)                  maturity = 'learning';
    return {
      ...card, ef, interval, reps,
      nextReview: next.toISOString(), lastReview: now.toISOString(),
      reviews, correct, streak, bestStreak: Math.max(card.bestStreak || 0, streak),
      avgQ, maturity,
      history: [...(card.history || []), { date: now.toISOString(), q, interval, ef }].slice(-60),
    };
  },
  isDue:      (c) => !c.nextReview || new Date(c.nextReview) <= new Date(),
  retention:  (c) => {
    if (!c.lastReview) return 0;
    const days = (Date.now() - new Date(c.lastReview)) / 86400000;
    return Math.max(0, Math.min(1, Math.exp(-days / (c.interval || 1))));
  },
  hoursUntil: (c) => {
    if (!c.nextReview) return 0;
    return Math.max(0, Math.round((new Date(c.nextReview) - Date.now()) / 3600000));
  },
};

const MATURITY_COLOR = { new: C.muted, learning: C.pulse, young: C.amber, mature: C.nova };

// ── Rating config ─────────────────────────────────────────────────────────────
const RATINGS = [
  { q: 0, label: 'BLANK',   sub: 'complete blackout',  color: C.ember  },
  { q: 1, label: 'WRONG',   sub: 'wrong answer',        color: C.ember  },
  { q: 2, label: 'HARD',    sub: 'correct with effort', color: C.amber  },
  { q: 3, label: 'GOOD',    sub: 'correct hesitation',  color: C.ice    },
  { q: 4, label: 'EASY',    sub: 'correct smoothly',    color: C.nova   },
  { q: 5, label: 'INSTANT', sub: 'perfect recall',      color: C.plasma },
];

// ── Gemini system prompt ──────────────────────────────────────────────────────
const CARD_SYSTEM = `You are MNEMOSYNE — an ancient intelligence that encodes deep technical knowledge into memory.
You create flashcards for AI Engineers, Data Engineers, and ML practitioners preparing for senior roles and PhD programs.
Cards are precise, production-grade, and reveal non-obvious depth.
Return only valid JSON. No markdown. No preamble.`;

// ── Generate deck via Gemini ──────────────────────────────────────────────────
async function generateDeck(track, level, count = 8) {
  const prompt = `Generate ${count} flashcards for a ${level}-level ${track} engineer.
Mix types: concept (explain what and why), tradeoff (when X vs Y), debug (what's wrong and why), design (how would you build X), recall (define/state).

Return JSON:
{
  "cards": [
    {
      "id": "unique-string",
      "type": "concept|tradeoff|debug|design|recall",
      "level": "${level}",
      "front": "The question — precise, technical, production-relevant. 1-3 sentences max.",
      "back": "The complete answer — include: core concept, production gotchas, edge cases. 80-200 words.",
      "mnemonic": "A memorable phrase, analogy, or mental model that makes this stick",
      "probe": "One follow-up question that reveals if they truly understand",
      "tags": ["tag1", "tag2", "tag3"]
    }
  ]
}`;
  const raw = await askGemini(CARD_SYSTEM, prompt);
  const parsed = JSON.parse(raw);
  return (parsed.cards || []).map(c => ({
    ...c,
    id: `${track.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,
    track,
    createdAt: new Date().toISOString(),
  }));
}

// ── Evaluate teach-back via Gemini ────────────────────────────────────────────
async function evaluateTeachBack(card, explanation) {
  const prompt = `Evaluate this explanation of a technical concept.
Topic: "${card.front}"
Correct answer: "${card.back}"
Student's explanation: "${explanation}"

Return JSON:
{
  "score": 0-5,
  "signal": "one word — e.g. Transcendent, Sharp, Partial, Weak, Confused",
  "gaps": ["specific missing concept 1", "gap 2"],
  "insight": "The one thing that would make this explanation expert-level"
}`;
  const raw = await askGemini(CARD_SYSTEM, prompt);
  return JSON.parse(raw);
}

// ── Tiny pulse animation component ───────────────────────────────────────────
function NeuralPulse({ color = C.amber, size = 6 }) {
  const a = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 0.15, duration: 900, useNativeDriver: true }),
      Animated.timing(a, { toValue: 1,    duration: 900, useNativeDriver: true }),
    ])).start();
  }, []);
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: a }} />;
}

// ── Retention bar ─────────────────────────────────────────────────────────────
function RetBar({ value, width: w = 60 }) {
  const color = value > 0.7 ? C.nova : value > 0.4 ? C.amber : C.ember;
  return (
    <View style={{ width: w, height: 3, backgroundColor: C.border, borderRadius: 2 }}>
      <View style={{ width: `${Math.round(value * 100)}%`, height: 3, backgroundColor: color, borderRadius: 2 }} />
    </View>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
export default function SpacedRepetitionScreen({ userData, userProfile, callGemini, onBack }) {

  // ── Persistent state ──────────────────────────────────────────────────────────
  const [srData,    setSrData]    = useState({});  // cardId → SM2 state
  const [library,   setLibrary]   = useState([]);  // all generated cards
  const [sessions,  setSessions]  = useState([]);  // session history

  // ── UI state ──────────────────────────────────────────────────────────────────
  const [view,      setView]      = useState('home');  // home | forge | review | results | stats | deck
  const [genTrack,  setGenTrack]  = useState('AI Engineering');
  const [genLevel,  setGenLevel]  = useState('Practitioner');
  const [generating, setGenerating] = useState(false);
  const [genError,  setGenError]  = useState(null);
  const [cooldown,  setCooldown]  = useState(0);  // seconds remaining in API cooldown

  // ── Cooldown listener — shared across all screens ─────────────────────────────
  useEffect(() => {
    const listener = (secs) => setCooldown(secs);
    addCooldownListener(listener);
    return () => removeCooldownListener(listener);
  }, []);

  // ── Review state ──────────────────────────────────────────────────────────────
  const [reviewCards,  setReviewCards]  = useState([]);
  const [reviewMode,   setReviewMode]   = useState('due');   // due | all | weak | teach
  const [reviewTrack,  setReviewTrack]  = useState('All');
  const [cardIdx,      setCardIdx]      = useState(0);
  const [flipped,      setFlipped]      = useState(false);
  const [teach,        setTeach]        = useState('');
  const [teachEval,    setTeachEval]    = useState(null);
  const [teachLoading, setTeachLoading] = useState(false);
  const [sessionLog,   setSessionLog]   = useState([]);
  const [sessionStart, setSessionStart] = useState(null);
  const [activeTrackFilter, setActiveTrackFilter] = useState('All');

  // ── Animations ────────────────────────────────────────────────────────────────
  const flipAnim   = useRef(new Animated.Value(0)).current;
  const slideAnim  = useRef(new Animated.Value(0)).current;
  const glowAnim   = useRef(new Animated.Value(0)).current;

  const flipCard = useCallback(() => {
    Animated.spring(flipAnim, { toValue: 1, tension: 80, friction: 9, useNativeDriver: true }).start();
    setFlipped(true);
  }, [flipAnim]);

  const nextCardAnim = useCallback(() => {
    slideAnim.setValue(0);
    flipAnim.setValue(0);
    Animated.timing(slideAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
  }, [slideAnim, flipAnim]);

  // ── Load / save ───────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const [sr, lib, sess] = await Promise.all([
          AsyncStorage.getItem('@nr_sr'),
          AsyncStorage.getItem('@nr_lib'),
          AsyncStorage.getItem('@nr_sess'),
        ]);
        if (sr)   setSrData(JSON.parse(sr));
        if (lib)  setLibrary(JSON.parse(lib));
        if (sess) setSessions(JSON.parse(sess));
      } catch (e) { console.error('Load error:', e); }
    })();
  }, []);

  const saveSr = async (d) => {
    setSrData(d);
    try { await AsyncStorage.setItem('@nr_sr', JSON.stringify(d)); } catch {}
  };

  const saveLib = async (cards) => {
    setLibrary(cards);
    try { await AsyncStorage.setItem('@nr_lib', JSON.stringify(cards)); } catch {}
  };

  const saveSessions = async (s) => {
    setSessions(s);
    try { await AsyncStorage.setItem('@nr_sess', JSON.stringify(s)); } catch {}
  };

  // ── Stats helpers ─────────────────────────────────────────────────────────────
  const statsFor = useCallback((cards) => {
    let due = 0, newC = 0, learning = 0, young = 0, mature = 0, retSum = 0;
    cards.forEach(c => {
      const sr = srData[c.id] || SM2.fresh();
      if (SM2.isDue(sr)) due++;
      retSum += SM2.retention(sr);
      const m = sr.maturity || 'new';
      if      (m === 'new')      newC++;
      else if (m === 'learning') learning++;
      else if (m === 'young')    young++;
      else if (m === 'mature')   mature++;
    });
    return {
      total: cards.length, due, new: newC, learning, young, mature,
      ret: cards.length ? Math.round((retSum / cards.length) * 100) : 0,
      mastery: cards.length ? Math.round(((mature + young) / cards.length) * 100) : 0,
    };
  }, [srData]);

  const globalStats = useCallback(() => {
    const st = statsFor(library);
    let totalRev = 0, totalCorrect = 0;
    Object.values(srData).forEach(s => { totalRev += s.reviews || 0; totalCorrect += s.correct || 0; });
    return { ...st, totalRev, accuracy: totalRev ? Math.round((totalCorrect / totalRev) * 100) : 0 };
  }, [library, srData, statsFor]);

  const byTrack = useCallback((track) =>
    library.filter(c => track === 'All' || c.track === track),
  [library]);

  // ── Forge cards ───────────────────────────────────────────────────────────────
  const forge = async () => {
    setGenerating(true);
    setGenError(null);
    try {
      const cards = await generateDeck(genTrack, genLevel, 8);
      const newLib = [...cards, ...library];
      saveLib(newLib);
      // init SM2 for new cards
      const newSr = { ...srData };
      cards.forEach(c => { if (!newSr[c.id]) newSr[c.id] = SM2.fresh(); });
      saveSr(newSr);
    } catch (e) {
      setGenError('ORACLE UNREACHABLE — check connection');
      console.error(e);
    } finally {
      setGenerating(false);
    }
  };

  // ── Start review ──────────────────────────────────────────────────────────────
  const startReview = (mode, trackFilter = 'All') => {
    let pool = byTrack(trackFilter);
    if (!pool.length) { Alert.alert('No cards', 'Forge some cards first.'); return; }

    switch (mode) {
      case 'due':
        pool = pool.filter(c => SM2.isDue(srData[c.id] || SM2.fresh()));
        if (!pool.length) pool = byTrack(trackFilter).slice(0, 10);
        break;
      case 'weak':
        pool = pool
          .filter(c => { const s = srData[c.id]; return !s || s.ef < 2.1 || s.streak === 0; })
          .sort((a, b) => (srData[a.id]?.avgQ || 0) - (srData[b.id]?.avgQ || 0));
        if (!pool.length) pool = byTrack(trackFilter);
        break;
      case 'all':
        pool = [...pool].sort(() => Math.random() - 0.5);
        break;
      case 'teach':
        pool = pool.filter(c => SM2.isDue(srData[c.id] || SM2.fresh()));
        if (pool.length < 3) pool = byTrack(trackFilter).sort(() => Math.random() - 0.5).slice(0, 5);
        break;
    }

    pool = pool.slice(0, 20);
    setReviewCards(pool);
    setReviewMode(mode);
    setReviewTrack(trackFilter);
    setCardIdx(0);
    setFlipped(false);
    setTeach('');
    setTeachEval(null);
    setSessionLog([]);
    setSessionStart(Date.now());
    flipAnim.setValue(0);
    setView('review');
  };

  // ── Rate card ─────────────────────────────────────────────────────────────────
  const rate = (q) => {
    const card = reviewCards[cardIdx];
    const curr = srData[card.id] || SM2.fresh();
    const updated = SM2.step(curr, q);
    const newSr = { ...srData, [card.id]: updated };
    saveSr(newSr);

    const newLog = [...sessionLog, { cardId: card.id, q, track: card.track, type: card.type }];
    setSessionLog(newLog);
    setTeach('');
    setTeachEval(null);

    if (cardIdx + 1 < reviewCards.length) {
      nextCardAnim();
      setCardIdx(cardIdx + 1);
      setFlipped(false);
    } else {
      endSession(newLog);
    }
  };

  // ── End session ───────────────────────────────────────────────────────────────
  const endSession = (log) => {
    const sess = {
      id: `s-${Date.now()}`,
      mode: reviewMode, track: reviewTrack,
      date: new Date().toISOString(),
      duration: Math.round((Date.now() - sessionStart) / 1000),
      total: log.length,
      correct: log.filter(r => r.q >= 3).length,
      log,
    };
    const newSessions = [sess, ...sessions].slice(0, 100);
    saveSessions(newSessions);
    setView('results');
  };

  // ── Teach evaluation ──────────────────────────────────────────────────────────
  const submitTeach = async () => {
    if (!teach.trim()) return;
    setTeachLoading(true);
    const card = reviewCards[cardIdx];
    try {
      const result = await evaluateTeachBack(card, teach);
      setTeachEval(result);
      setFlipped(true);
    } catch {
      setTeachEval({ score: 2, signal: 'Unreadable', gaps: ['Could not evaluate'], insight: card.back });
      setFlipped(true);
    } finally {
      setTeachLoading(false);
    }
  };

  // ── Track delete ──────────────────────────────────────────────────────────────
  const deleteTrackCards = (track) => {
    Alert.alert('Delete cards', `Remove all ${track} cards?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          const newLib = library.filter(c => c.track !== track);
          saveLib(newLib);
        },
      },
    ]);
  };

  // ════════════════════════════════════════════════════════════════════════════════
  // RESULTS VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'results') {
    const total   = sessionLog.length;
    const correct = sessionLog.filter(r => r.q >= 3).length;
    const score   = total ? Math.round((correct / total) * 100) : 0;
    const dur     = Math.round((Date.now() - (sessionStart || Date.now())) / 1000);
    const scoreColor = score >= 80 ? C.nova : score >= 60 ? C.amber : C.ember;

    return (
      <SafeAreaView style={g.safe}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
          <View style={g.resultHero}>
            <Text style={[g.resultScore, { color: scoreColor }]}>{score}</Text>
            <Text style={g.resultScoreUnit}>%</Text>
          </View>
          <Text style={g.resultLabel}>SESSION COMPLETE</Text>
          <Text style={g.resultMeta}>
            {reviewTrack} · {reviewMode.toUpperCase()} · {correct}/{total} · {Math.floor(dur / 60)}:{String(dur % 60).padStart(2, '0')}
          </Text>

          <View style={g.resultGrid}>
            {[
              { l: 'CORRECT',  v: correct,    c: C.nova   },
              { l: 'WRONG',    v: total - correct, c: C.ember },
              { l: 'DURATION', v: `${Math.floor(dur / 60)}m`,  c: C.ice  },
            ].map((s, i) => (
              <View key={i} style={g.resultCell}>
                <Text style={[g.resultCellVal, { color: s.c }]}>{s.v}</Text>
                <Text style={g.resultCellLabel}>{s.l}</Text>
              </View>
            ))}
          </View>

          {/* Card breakdown */}
          {sessionLog.map((r, i) => {
            const card = reviewCards[i];
            const rt = RATINGS.find(x => x.q === r.q) || RATINGS[0];
            const tc = TRACKS.find(t => t.key === r.track)?.color || C.sub;
            return (
              <View key={i} style={g.resultRow}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
                    <Text style={[g.resultRowTrack, { color: tc }]}>{r.track?.split(' ')[0]}</Text>
                    <Text style={g.resultRowType}>{r.type?.toUpperCase()}</Text>
                  </View>
                  <Text style={g.resultRowQ} numberOfLines={1}>{card?.front}</Text>
                </View>
                <View style={[g.resultBadge, { backgroundColor: rt.color + '18' }]}>
                  <Text style={[g.resultBadgeText, { color: rt.color }]}>{rt.label}</Text>
                </View>
              </View>
            );
          })}

          <View style={{ gap: 10, marginTop: 20 }}>
            {sessionLog.some(r => r.q < 3) && (
              <TouchableOpacity
                style={[g.resultAction, { borderColor: C.ember + '40' }]}
                onPress={() => startReview('weak', reviewTrack)}
              >
                <Text style={[g.resultActionText, { color: C.ember }]}>
                  DRILL WEAK CARDS ({sessionLog.filter(r => r.q < 3).length})
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[g.resultAction, { borderColor: C.amber + '40' }]}
              onPress={() => startReview(reviewMode, reviewTrack)}
            >
              <Text style={[g.resultActionText, { color: C.amber }]}>REPEAT SESSION</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[g.resultAction, { borderColor: C.border }]}
              onPress={() => setView('home')}
            >
              <Text style={[g.resultActionText, { color: C.sub }]}>← RETURN TO DECK</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // REVIEW VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'review' && reviewCards.length > 0) {
    const card   = reviewCards[cardIdx];
    const srC    = srData[card?.id] || SM2.fresh();
    const ret    = SM2.retention(srC);
    const tc     = TRACKS.find(t => t.key === card?.track)?.color || C.amber;
    const typeC  = CARD_TYPES.find(t => t.key === card?.type)?.color || C.sub;
    const isTeach = reviewMode === 'teach';

    return (
      <SafeAreaView style={g.safe}>
        {/* Header */}
        <View style={g.reviewHeader}>
          <TouchableOpacity
            style={g.exitBtn}
            onPress={() => {
              if (sessionLog.length > 0) endSession(sessionLog);
              else setView('home');
            }}
          >
            <Text style={g.exitBtnText}>✕ EXIT</Text>
          </TouchableOpacity>

          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[g.reviewProgress, { color: tc }]}>
              {cardIdx + 1} / {reviewCards.length}
            </Text>
            <Text style={g.reviewMode}>{reviewMode.toUpperCase()} MODE</Text>
          </View>

          <View style={[g.retCell, { borderColor: tc + '40' }]}>
            <Text style={[g.retCellVal, { color: tc }]}>{Math.round(ret * 100)}%</Text>
            <Text style={g.retCellLabel}>RET</Text>
          </View>
        </View>

        {/* Progress beam */}
        <View style={g.progressBeam}>
          <View style={[g.progressFill, {
            width: `${(cardIdx / reviewCards.length) * 100}%`,
            backgroundColor: tc,
          }]} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          {/* Card */}
          <Animated.View style={[g.card, {
            borderColor: tc + '30',
            opacity: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }),
          }]}>
            {/* Card header */}
            <View style={g.cardMeta}>
              <View style={[g.typePill, { backgroundColor: typeC + '15' }]}>
                <Text style={[g.typePillText, { color: typeC }]}>{card?.type?.toUpperCase()}</Text>
              </View>
              <View style={[g.trackPill, { backgroundColor: tc + '12' }]}>
                <Text style={[g.trackPillText, { color: tc }]}>
                  {TRACKS.find(t => t.key === card?.track)?.icon} {card?.track?.split(' ')[0]}
                </Text>
              </View>
              <View style={[g.matPill, { backgroundColor: MATURITY_COLOR[srC.maturity || 'new'] + '15' }]}>
                <Text style={[g.matPillText, { color: MATURITY_COLOR[srC.maturity || 'new'] }]}>
                  {(srC.maturity || 'new').toUpperCase()}
                </Text>
              </View>
            </View>

            {/* Level indicator */}
            {card?.level && (
              <Text style={[g.levelIndicator, { color: LEVELS.find(l => l.key === card.level)?.color || C.muted }]}>
                {card.level}
              </Text>
            )}

            {/* Question */}
            <Text style={g.cardQuestion}>{card?.front}</Text>

            {/* Teach mode input */}
            {isTeach && !flipped && (
              <View style={{ marginTop: 16 }}>
                <Text style={g.teachPrompt}>EXPLAIN THIS CONCEPT —</Text>
                <TextInput
                  style={g.teachInput}
                  placeholder="Teach it as if explaining to a colleague who just asked..."
                  placeholderTextColor={C.muted}
                  value={teach}
                  onChangeText={setTeach}
                  multiline
                  textAlignVertical="top"
                  editable={!teachLoading && !flipped}
                />
                <TouchableOpacity
                  style={[g.teachSubmit, { borderColor: tc + '50' }, (!teach.trim() || teachLoading) && { opacity: 0.3 }]}
                  onPress={submitTeach}
                  disabled={!teach.trim() || teachLoading}
                >
                  {teachLoading
                    ? <ActivityIndicator color={tc} size="small" />
                    : <Text style={[g.teachSubmitText, { color: tc }]}>SUBMIT TO ORACLE</Text>}
                </TouchableOpacity>
              </View>
            )}

            {/* Teach eval */}
            {isTeach && teachEval && (
              <View style={[g.teachEvalBox, { borderColor: tc + '30' }]}>
                <View style={g.teachEvalHeader}>
                  <NeuralPulse color={tc} size={5} />
                  <Text style={[g.teachEvalSignal, { color: tc }]}>{teachEval.signal?.toUpperCase()}</Text>
                  <Text style={[g.teachEvalScore, { color: tc }]}>{teachEval.score}/5</Text>
                </View>
                {teachEval.gaps?.length > 0 && (
                  <View style={{ marginBottom: 8 }}>
                    <Text style={g.evalSectionLabel}>GAPS</Text>
                    {teachEval.gaps.map((gap, i) => (
                      <Text key={i} style={g.evalGap}>△ {gap}</Text>
                    ))}
                  </View>
                )}
                {teachEval.insight && (
                  <View style={g.insightStrip}>
                    <Text style={g.insightLabel}>KEY INSIGHT</Text>
                    <Text style={g.insightText}>{teachEval.insight}</Text>
                  </View>
                )}
              </View>
            )}

            {/* Answer reveal */}
            {flipped && (
              <Animated.View style={[g.answerSection, {
                opacity: flipAnim.interpolate ? flipAnim : new Animated.Value(1),
              }]}>
                <View style={[g.answerDivider, { backgroundColor: tc }]} />
                <Text style={[g.answerLabel, { color: tc }]}>ANSWER</Text>
                <Text style={g.answerText}>{card?.back}</Text>

                {card?.mnemonic && (
                  <View style={g.mnemonicBox}>
                    <Text style={g.mnemonicLabel}>NEURAL ANCHOR</Text>
                    <Text style={g.mnemonicText}>{card.mnemonic}</Text>
                  </View>
                )}
                {card?.probe && (
                  <View style={g.probeBox}>
                    <Text style={g.probeLabel}>GO DEEPER →</Text>
                    <Text style={g.probeText}>{card.probe}</Text>
                  </View>
                )}
                {card?.tags?.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 12 }}>
                    {card.tags.map((tag, i) => (
                      <View key={i} style={[g.tagPill, { borderColor: tc + '30' }]}>
                        <Text style={[g.tagPillText, { color: tc }]}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Animated.View>
            )}
          </Animated.View>

          {/* Reveal / Rating */}
          {!flipped ? (
            (!isTeach || !teach.trim()) && (
              <TouchableOpacity style={[g.revealBtn, { borderColor: tc + '50' }]} onPress={() => { flipCard(); setFlipped(true); }}>
                <Text style={[g.revealBtnText, { color: tc }]}>REVEAL ANSWER</Text>
              </TouchableOpacity>
            )
          ) : (
            <View style={g.ratingPanel}>
              <Text style={g.ratingPrompt}>RATE YOUR RECALL</Text>
              <View style={g.ratingGrid}>
                {RATINGS.map(r => {
                  const next = SM2.step(srC, r.q);
                  const nextStr = next.interval === 0 ? '10m' : next.interval === 1 ? '1d' : `${next.interval}d`;
                  return (
                    <TouchableOpacity
                      key={r.q}
                      style={[g.ratingBtn, { borderColor: r.color + '35' }]}
                      onPress={() => rate(r.q)}
                    >
                      <Text style={[g.ratingLabel, { color: r.color }]}>{r.label}</Text>
                      <Text style={g.ratingNext}>{nextStr}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Card history */}
          {flipped && srC.reviews > 0 && (
            <View style={g.cardData}>
              {[
                { l: 'REVIEWS', v: srC.reviews },
                { l: 'STREAK',  v: srC.streak  },
                { l: 'EASE',    v: srC.ef?.toFixed(1) },
                { l: 'INT',     v: `${srC.interval}d`  },
              ].map((d, i) => (
                <View key={i} style={{ alignItems: 'center' }}>
                  <Text style={g.cardDataVal}>{d.v}</Text>
                  <Text style={g.cardDataLabel}>{d.l}</Text>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // STATS VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'stats') {
    const gs = globalStats();
    return (
      <SafeAreaView style={g.safe}>
        <View style={g.topBar}>
          <TouchableOpacity style={g.backBtn} onPress={() => setView('home')}>
            <Text style={g.backBtnText}>← BACK</Text>
          </TouchableOpacity>
          <Text style={g.topBarTitle}>ANALYTICS</Text>
          <View style={{ width: 60 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          {/* Global */}
          <View style={g.statBento}>
            {[
              { l: 'CARDS',    v: gs.total,    c: C.text  },
              { l: 'DUE',      v: gs.due,      c: gs.due > 0 ? C.ember : C.nova },
              { l: 'RETENTION', v: `${gs.ret}%`, c: C.amber },
              { l: 'ACCURACY', v: `${gs.accuracy}%`, c: C.plasma },
              { l: 'MATURE',   v: gs.mature,   c: C.nova  },
              { l: 'REVIEWS',  v: gs.totalRev, c: C.ice   },
            ].map((s, i) => (
              <View key={i} style={g.bentoCell}>
                <Text style={[g.bentoCellVal, { color: s.c }]}>{s.v}</Text>
                <Text style={g.bentoCellLabel}>{s.l}</Text>
              </View>
            ))}
          </View>

          {/* Maturity bar */}
          <Text style={g.sectionHeader}>MATURITY DISTRIBUTION</Text>
          <View style={g.matBar}>
            {gs.new > 0      && <View style={[g.matSeg, { flex: gs.new,      backgroundColor: C.muted   }]} />}
            {gs.learning > 0 && <View style={[g.matSeg, { flex: gs.learning, backgroundColor: C.pulse   }]} />}
            {gs.young > 0    && <View style={[g.matSeg, { flex: gs.young,    backgroundColor: C.amber   }]} />}
            {gs.mature > 0   && <View style={[g.matSeg, { flex: gs.mature,   backgroundColor: C.nova    }]} />}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 }}>
            {[
              { l: 'NEW',     v: gs.new,      c: C.muted  },
              { l: 'LEARNING', v: gs.learning, c: C.pulse  },
              { l: 'YOUNG',   v: gs.young,    c: C.amber  },
              { l: 'MATURE',  v: gs.mature,   c: C.nova   },
            ].map((m, i) => (
              <View key={i} style={{ alignItems: 'center' }}>
                <Text style={[g.matStatVal, { color: m.c }]}>{m.v}</Text>
                <Text style={g.matStatLabel}>{m.l}</Text>
              </View>
            ))}
          </View>

          {/* By track */}
          <Text style={g.sectionHeader}>BY TRACK</Text>
          {TRACKS.map(t => {
            const cards = library.filter(c => c.track === t.key);
            if (!cards.length) return null;
            const st = statsFor(cards);
            return (
              <View key={t.key} style={[g.trackStatRow, { borderColor: t.color + '25' }]}>
                <View style={[g.trackStatOrb, { backgroundColor: t.color + '15', borderColor: t.color + '40' }]}>
                  <Text style={[g.trackStatGlyph, { color: t.color }]}>{t.glyph}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[g.trackStatName, { color: t.color }]}>{t.key}</Text>
                  <View style={g.trackStatBar}>
                    {st.new      > 0 && <View style={{ flex: st.new,      height: 3, backgroundColor: C.muted  }} />}
                    {st.learning > 0 && <View style={{ flex: st.learning, height: 3, backgroundColor: C.pulse  }} />}
                    {st.young    > 0 && <View style={{ flex: st.young,    height: 3, backgroundColor: C.amber  }} />}
                    {st.mature   > 0 && <View style={{ flex: st.mature,   height: 3, backgroundColor: C.nova   }} />}
                  </View>
                  <Text style={g.trackStatMeta}>{st.total} cards · {st.due} due · {st.ret}% ret</Text>
                </View>
                <Text style={[g.trackStatMastery, { color: st.mastery > 50 ? C.nova : C.amber }]}>
                  {st.mastery}%
                </Text>
              </View>
            );
          })}

          {/* Session history */}
          <Text style={g.sectionHeader}>RECENT SESSIONS</Text>
          {sessions.length === 0 ? (
            <Text style={g.emptyText}>No sessions yet</Text>
          ) : sessions.slice(0, 15).map((s, i) => {
            const sc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
            return (
              <View key={i} style={g.sessRow}>
                <View style={{ flex: 1 }}>
                  <Text style={g.sessTrack}>{s.track} · {s.mode?.toUpperCase()}</Text>
                  <Text style={g.sessDate}>
                    {new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    {' · '}{s.correct}/{s.total} · {Math.floor(s.duration / 60)}m
                  </Text>
                </View>
                <Text style={[g.sessScore, { color: sc >= 70 ? C.nova : sc >= 40 ? C.amber : C.ember }]}>
                  {sc}%
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // HOME VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  const gs = globalStats();

  return (
    <SafeAreaView style={g.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>

        {/* ── Top bar ── */}
        <View style={g.topBar}>
          {onBack && (
            <TouchableOpacity style={g.backBtn} onPress={onBack}>
              <Text style={g.backBtnText}>← BACK</Text>
            </TouchableOpacity>
          )}
          <View style={{ flex: 1, alignItems: onBack ? 'center' : 'flex-start', paddingLeft: onBack ? 0 : 20 }}>
            <Text style={g.heroTitle}>NEURAL RECALL</Text>
            <Text style={g.heroSub}>SM-2 · Gemini-powered · {library.length} cards</Text>
          </View>
          <TouchableOpacity style={g.statsBtn} onPress={() => setView('stats')}>
            <Text style={g.statsBtnText}>DATA</Text>
          </TouchableOpacity>
        </View>

        {/* ── Global stats ── */}
        <View style={g.globalGrid}>
          {[
            { l: 'DUE',       v: gs.due,      c: gs.due > 0 ? C.ember : C.nova },
            { l: 'RET',       v: `${gs.ret}%`, c: C.amber },
            { l: 'MASTERY',   v: `${gs.mastery}%`, c: C.plasma },
            { l: 'ACCURACY',  v: `${gs.accuracy}%`, c: C.ice  },
          ].map((s, i) => (
            <View key={i} style={g.globalCell}>
              <Text style={[g.globalCellVal, { color: s.c }]}>{s.v}</Text>
              <Text style={g.globalCellLabel}>{s.l}</Text>
            </View>
          ))}
        </View>

        {/* ── Due alert ── */}
        {gs.due > 0 && (
          <TouchableOpacity
            style={g.dueAlert}
            onPress={() => startReview('due', 'All')}
          >
            <NeuralPulse color={C.ember} size={7} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={g.dueAlertTitle}>{gs.due} CARDS DUE FOR REVIEW</Text>
              <Text style={g.dueAlertSub}>Retention decaying — review now to maintain the curve</Text>
            </View>
            <Text style={{ color: C.ember, fontSize: 18 }}>→</Text>
          </TouchableOpacity>
        )}

        {/* ── FORGE section ── */}
        <View style={g.section}>
          <Text style={g.sectionHeader}>FORGE NEW CARDS</Text>

          {/* Track selector */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {TRACKS.map(t => {
                const active = genTrack === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[g.trackChip, active && { backgroundColor: t.color + '20', borderColor: t.color }]}
                    onPress={() => setGenTrack(t.key)}
                  >
                    <Text style={[g.trackChipIcon, { color: active ? t.color : C.muted }]}>{t.icon}</Text>
                    <Text style={[g.trackChipText, { color: active ? t.color : C.sub }]}>{t.key}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Level selector */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
            {LEVELS.map(l => {
              const active = genLevel === l.key;
              return (
                <TouchableOpacity
                  key={l.key}
                  style={[g.levelChip, active && { backgroundColor: l.color + '18', borderColor: l.color }]}
                  onPress={() => setGenLevel(l.key)}
                >
                  <Text style={[g.levelChipText, { color: active ? l.color : C.muted }]}>{l.key}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Cooldown strip */}
          {cooldown > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8,
              backgroundColor: C.amber + '12', borderRadius: 10, padding: 10,
              borderWidth: 1, borderColor: C.amber + '30', marginBottom: 10 }}>
              <NeuralPulse color={C.amber} size={6} />
              <Text style={{ fontSize: 12, color: C.amber, fontWeight: '700',
                fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
                API QUEUE — READY IN {cooldown}s
              </Text>
            </View>
          )}

          {/* Forge button */}
          <TouchableOpacity
            style={[g.forgeBtn, { borderColor: TRACKS.find(t => t.key === genTrack)?.color + '60' },
              (generating || cooldown > 0) && { opacity: 0.5 }]}
            onPress={forge}
            disabled={generating || cooldown > 0}
          >
            {generating ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <NeuralPulse color={TRACKS.find(t => t.key === genTrack)?.color || C.amber} size={8} />
                <Text style={[g.forgeBtnText, { color: TRACKS.find(t => t.key === genTrack)?.color || C.amber }]}>
                  GENERATING 8 CARDS...
                </Text>
              </View>
            ) : cooldown > 0 ? (
              <Text style={[g.forgeBtnText, { color: C.amber }]}>
                QUEUE ACTIVE — {cooldown}s
              </Text>
            ) : (
              <Text style={[g.forgeBtnText, { color: TRACKS.find(t => t.key === genTrack)?.color || C.amber }]}>
                ◈ FORGE {genLevel.toUpperCase()} {genTrack.split(' ')[0].toUpperCase()} CARDS
              </Text>
            )}
          </TouchableOpacity>
          {genError && <Text style={g.genError}>{genError}</Text>}
        </View>

        {/* ── Track decks ── */}
        <View style={g.section}>
          <Text style={g.sectionHeader}>YOUR DECKS</Text>

          {/* Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['All', ...TRACKS.map(t => t.key)].map(t => {
                const active = activeTrackFilter === t;
                const tc = TRACKS.find(x => x.key === t)?.color || C.text;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[g.filterPill, active && { borderColor: tc, backgroundColor: tc + '15' }]}
                    onPress={() => setActiveTrackFilter(t)}
                  >
                    <Text style={[g.filterPillText, { color: active ? tc : C.muted }]}>
                      {t === 'All' ? 'ALL' : TRACKS.find(x => x.key === t)?.glyph}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {library.length === 0 ? (
            <View style={g.emptyDeck}>
              <Text style={g.emptyDeckGlyph}>◎</Text>
              <Text style={g.emptyDeckText}>No cards yet</Text>
              <Text style={g.emptyDeckSub}>Forge your first deck above</Text>
            </View>
          ) : (
            TRACKS
              .filter(t => activeTrackFilter === 'All' || activeTrackFilter === t.key)
              .map(t => {
                const cards = library.filter(c => c.track === t.key);
                if (!cards.length) return null;
                const st = statsFor(cards);
                return (
                  <View key={t.key} style={[g.deckCard, { borderColor: t.color + '25', borderLeftColor: t.color, borderLeftWidth: 3 }]}>
                    <View style={g.deckCardTop}>
                      <View style={[g.deckOrb, { backgroundColor: t.color + '15', borderColor: t.color + '40' }]}>
                        <Text style={[g.deckOrbText, { color: t.color }]}>{t.glyph}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[g.deckName, { color: t.color }]}>{t.key}</Text>
                        <Text style={g.deckMeta}>
                          {st.total} cards · {st.due} due · {st.ret}% retention
                        </Text>
                      </View>
                      {st.due > 0 && (
                        <View style={[g.dueBadge, { backgroundColor: C.ember + '18', borderColor: C.ember + '40' }]}>
                          <Text style={g.dueBadgeText}>{st.due}</Text>
                        </View>
                      )}
                    </View>

                    {/* Maturity bar */}
                    <View style={g.deckMatBar}>
                      {st.new      > 0 && <View style={{ flex: st.new,      height: 3, backgroundColor: C.muted   }} />}
                      {st.learning > 0 && <View style={{ flex: st.learning, height: 3, backgroundColor: C.pulse   }} />}
                      {st.young    > 0 && <View style={{ flex: st.young,    height: 3, backgroundColor: C.amber   }} />}
                      {st.mature   > 0 && <View style={{ flex: st.mature,   height: 3, backgroundColor: C.nova    }} />}
                    </View>
                    <Text style={g.deckMastery}>{st.mastery}% mastery</Text>

                    {/* Mode buttons */}
                    <View style={g.deckActions}>
                      <TouchableOpacity
                        style={[g.deckActionBtn, { flex: 2, borderColor: t.color + '50' }]}
                        onPress={() => startReview(st.due > 0 ? 'due' : 'all', t.key)}
                      >
                        <Text style={[g.deckActionText, { color: t.color }]}>
                          {st.due > 0 ? `REVIEW DUE · ${st.due}` : 'REVIEW ALL'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[g.deckActionBtn, { borderColor: C.border }]}
                        onPress={() => startReview('teach', t.key)}
                      >
                        <Text style={[g.deckActionText, { color: C.sub }]}>TEACH</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[g.deckActionBtn, { borderColor: C.border }]}
                        onPress={() => startReview('weak', t.key)}
                      >
                        <Text style={[g.deckActionText, { color: C.sub }]}>WEAK</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[g.deckActionBtn, { borderColor: C.ember + '30' }]}
                        onPress={() => deleteTrackCards(t.key)}
                      >
                        <Text style={[g.deckActionText, { color: C.ember }]}>DEL</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
          )}
        </View>

        {/* ── Cross-track review ── */}
        {library.length > 0 && (
          <View style={g.section}>
            <Text style={g.sectionHeader}>CROSS-TRACK</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { mode: 'due', label: 'ALL DUE', color: C.ember   },
                { mode: 'weak', label: 'WEAKEST', color: C.amber  },
                { mode: 'all',  label: 'RANDOM',  color: C.plasma },
              ].map(btn => (
                <TouchableOpacity
                  key={btn.mode}
                  style={[g.crossBtn, { flex: 1, borderColor: btn.color + '40' }]}
                  onPress={() => startReview(btn.mode, 'All')}
                >
                  <Text style={[g.crossBtnText, { color: btn.color }]}>{btn.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const g = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.void },

  // Top bar
  topBar:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  backBtn:      { paddingRight: 12, paddingVertical: 4 },
  backBtnText:  { color: C.sub, fontSize: 12, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  heroTitle:    { fontSize: 18, fontWeight: '900', color: C.text, letterSpacing: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  heroSub:      { fontSize: 10, color: C.muted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  topBarTitle:  { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '800', color: C.text, letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  statsBtn:     { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  statsBtnText: { color: C.sub, fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Global stats
  globalGrid:     { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
  globalCell:     { flex: 1, backgroundColor: C.surface, borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  globalCellVal:  { fontSize: 18, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  globalCellLabel:{ fontSize: 8, color: C.muted, fontWeight: '700', letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Due alert
  dueAlert:     { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, backgroundColor: C.ember + '08', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.ember + '25' },
  dueAlertTitle:{ flex: 0, color: C.ember, fontSize: 13, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  dueAlertSub:  { color: C.muted, fontSize: 10, marginTop: 2 },

  // Sections
  section:       { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 },
  sectionHeader: { color: C.muted, fontSize: 10, fontWeight: '900', letterSpacing: 2.5, marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Forge
  trackChip:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  trackChipIcon:  { fontSize: 12 },
  trackChipText:  { fontSize: 11, fontWeight: '700' },
  levelChip:      { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  levelChipText:  { fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  forgeBtn:       { borderWidth: 1.5, borderRadius: 14, padding: 18, alignItems: 'center', backgroundColor: C.surface },
  forgeBtnText:   { fontSize: 13, fontWeight: '900', letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  genError:       { color: C.ember, fontSize: 11, marginTop: 8, textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Deck cards
  filterPill:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  filterPillText: { fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  emptyDeck:      { alignItems: 'center', paddingVertical: 40 },
  emptyDeckGlyph: { fontSize: 32, color: C.muted, marginBottom: 10 },
  emptyDeckText:  { fontSize: 15, color: C.sub, fontWeight: '700' },
  emptyDeckSub:   { fontSize: 12, color: C.muted, marginTop: 4 },
  deckCard:       { backgroundColor: C.surface, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  deckCardTop:    { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  deckOrb:        { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  deckOrbText:    { fontSize: 12, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  deckName:       { fontSize: 14, fontWeight: '800' },
  deckMeta:       { fontSize: 10, color: C.muted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  dueBadge:       { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  dueBadgeText:   { color: C.ember, fontSize: 12, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  deckMatBar:     { flexDirection: 'row', height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: C.border, marginBottom: 5 },
  deckMastery:    { fontSize: 10, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 12 },
  deckActions:    { flexDirection: 'row', gap: 8 },
  deckActionBtn:  { paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, backgroundColor: C.elevated },
  deckActionText: { fontSize: 10, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Cross-track
  crossBtn:     { paddingVertical: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1, backgroundColor: C.surface },
  crossBtnText: { fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Review header
  reviewHeader:   { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: C.border },
  exitBtn:        { paddingHorizontal: 8, paddingVertical: 4 },
  exitBtnText:    { color: C.muted, fontSize: 11, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  reviewProgress: { fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  reviewMode:     { fontSize: 9, color: C.muted, letterSpacing: 2, marginTop: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  retCell:        { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center' },
  retCellVal:     { fontSize: 14, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  retCellLabel:   { fontSize: 7, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', letterSpacing: 1 },
  progressBeam:   { height: 2, backgroundColor: C.border },
  progressFill:   { height: 2 },

  // Card
  card:         { backgroundColor: C.elevated, borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
  cardMeta:     { flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  typePill:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  typePillText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  trackPill:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  trackPillText:{ fontSize: 9, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  matPill:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  matPillText:  { fontSize: 9, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  levelIndicator:{ fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  cardQuestion: { fontSize: 16, fontWeight: '700', color: C.text, lineHeight: 26 },

  // Teach
  teachPrompt:     { fontSize: 9, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  teachInput:      { backgroundColor: C.void, borderRadius: 10, padding: 14, fontSize: 13, color: C.text, minHeight: 110, borderWidth: 1, borderColor: C.border, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 21, marginBottom: 10 },
  teachSubmit:     { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  teachSubmitText: { fontSize: 11, fontWeight: '900', letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  teachEvalBox:    { backgroundColor: C.void, borderRadius: 12, padding: 14, borderWidth: 1, marginTop: 14 },
  teachEvalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  teachEvalSignal: { flex: 1, fontSize: 14, fontWeight: '900', letterSpacing: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  teachEvalScore:  { fontSize: 14, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  evalSectionLabel:{ fontSize: 8, fontWeight: '900', color: C.muted, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  evalGap:         { fontSize: 12, color: C.sub, lineHeight: 19, marginBottom: 3 },
  insightStrip:    { backgroundColor: C.plasma + '08', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: C.plasma + '20', marginTop: 8 },
  insightLabel:    { fontSize: 8, fontWeight: '900', color: C.plasma, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  insightText:     { fontSize: 13, color: C.text, lineHeight: 21 },

  // Answer
  answerSection: { marginTop: 16 },
  answerDivider: { height: 1.5, marginBottom: 14, borderRadius: 1 },
  answerLabel:   { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  answerText:    { fontSize: 14, color: C.sub, lineHeight: 23 },
  mnemonicBox:   { backgroundColor: C.amber + '08', borderRadius: 10, padding: 12, marginTop: 14, borderWidth: 1, borderColor: C.amber + '20' },
  mnemonicLabel: { fontSize: 8, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  mnemonicText:  { fontSize: 13, color: C.sub, lineHeight: 20, fontStyle: 'italic' },
  probeBox:      { backgroundColor: C.plasma + '08', borderRadius: 10, padding: 12, marginTop: 10, borderWidth: 1, borderColor: C.plasma + '20' },
  probeLabel:    { fontSize: 8, fontWeight: '900', color: C.plasma, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  probeText:     { fontSize: 13, color: C.sub, lineHeight: 20, fontStyle: 'italic' },
  tagPill:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 16, borderWidth: 1, backgroundColor: C.surface },
  tagPillText:   { fontSize: 10, fontWeight: '700' },

  // Reveal / Rating
  revealBtn:      { borderWidth: 1.5, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 14 },
  revealBtnText:  { fontSize: 13, fontWeight: '900', letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  ratingPanel:    { marginTop: 4 },
  ratingPrompt:   { fontSize: 9, color: C.muted, fontWeight: '900', letterSpacing: 2, textAlign: 'center', marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  ratingGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  ratingBtn:      { backgroundColor: C.surface, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, alignItems: 'center', borderWidth: 1, minWidth: (W - 72) / 6 },
  ratingLabel:    { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  ratingNext:     { color: C.muted, fontSize: 9, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  cardData:       { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginTop: 12, borderWidth: 1, borderColor: C.border },
  cardDataVal:    { color: C.text, fontSize: 14, fontWeight: '700', textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  cardDataLabel:  { color: C.muted, fontSize: 8, letterSpacing: 1, marginTop: 2, textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Results
  resultHero:       { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', paddingTop: 20, marginBottom: 4 },
  resultScore:      { fontSize: 72, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultScoreUnit:  { fontSize: 24, fontWeight: '700', color: C.sub, marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultLabel:      { textAlign: 'center', fontSize: 14, fontWeight: '900', color: C.text, letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 4 },
  resultMeta:       { textAlign: 'center', fontSize: 10, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 20 },
  resultGrid:       { flexDirection: 'row', gap: 8, marginBottom: 20 },
  resultCell:       { flex: 1, backgroundColor: C.surface, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  resultCellVal:    { fontSize: 20, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultCellLabel:  { fontSize: 8, color: C.muted, letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border },
  resultRowTrack:   { fontSize: 9, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultRowType:    { fontSize: 9, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultRowQ:       { color: C.sub, fontSize: 12, lineHeight: 18 },
  resultBadge:      { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 },
  resultBadgeText:  { fontSize: 9, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  resultAction:     { backgroundColor: C.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1 },
  resultActionText: { fontSize: 12, fontWeight: '900', letterSpacing: 1.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  // Stats
  statBento:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  bentoCell:      { width: (W - 48) / 3, backgroundColor: C.surface, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  bentoCellVal:   { fontSize: 20, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  bentoCellLabel: { fontSize: 8, color: C.muted, letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  matBar:         { flexDirection: 'row', height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: C.border, marginBottom: 10 },
  matSeg:         { height: 5 },
  matStatVal:     { fontSize: 18, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  matStatLabel:   { fontSize: 8, fontWeight: '700', letterSpacing: 1, marginTop: 2, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  trackStatRow:   { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1 },
  trackStatOrb:   { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  trackStatGlyph: { fontSize: 11, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  trackStatName:  { fontSize: 13, fontWeight: '700' },
  trackStatBar:   { flexDirection: 'row', height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: C.border, marginVertical: 5 },
  trackStatMeta:  { fontSize: 9, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  trackStatMastery:{ fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  sessRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border },
  sessTrack:      { color: C.text, fontSize: 12, fontWeight: '600' },
  sessDate:       { color: C.muted, fontSize: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginTop: 2 },
  sessScore:      { fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  emptyText:      { color: C.muted, fontSize: 12, textAlign: 'center', padding: 20, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
});

// /**
//  * NEURAL RECALL ENGINE
//  * Spaced Repetition with static card banks — zero API dependency
//  * Tracks: AI Engineering · Data Engineering · ML Systems · LLMOps · Data Architecture
//  * Algorithm: SM-2 with retention probability decay
//  * Aesthetic: Terminal brutalism — monospaced, signal-noise, amber on void
//  */

// import React, { useState, useEffect, useRef, useCallback } from 'react';
// import {
//   View, Text, ScrollView, TouchableOpacity, TextInput,
//   StyleSheet, SafeAreaView, Animated, Dimensions, Alert,
//   ActivityIndicator, Platform,
// } from 'react-native';
// import AsyncStorage from '@react-native-async-storage/async-storage';

// const { width: W } = Dimensions.get('window');

// // ── Colour tokens ─────────────────────────────────────────────────────────────
// const C = {
//   void: '#030305', deep: '#08080F', surface: '#0C0C18', elevated: '#131322',
//   border: '#1E1E32', dim: '#2A2A44',
//   text: '#F5F0E8', sub: '#9090A8', muted: '#44445A', ghost: '#28283C',
//   amber: '#F5A623', ember: '#FF6B35', nova: '#50FA7B', tide: '#2EC4B6',
//   pulse: '#6C8EFA', plasma: '#BD93F9', rose: '#FF79C6', gold: '#FFD700', ice: '#8BE9FD',
// };

// // ── Track taxonomy ─────────────────────────────────────────────────────────────
// const TRACKS = [
//   { key: 'AI Engineering',    color: C.plasma, glyph: 'AIE', icon: '◈' },
//   { key: 'Data Engineering',  color: C.tide,   glyph: 'DE',  icon: '◉' },
//   { key: 'ML Systems',        color: C.pulse,  glyph: 'ML',  icon: '◐' },
//   { key: 'LLMOps',            color: C.rose,   glyph: 'LLM', icon: '◎' },
//   { key: 'Data Architecture', color: C.gold,   glyph: 'DA',  icon: '◆' },
// ];

// const CARD_TYPES = [
//   { key: 'concept',  label: 'CONCEPT',  color: C.pulse  },
//   { key: 'tradeoff', label: 'TRADEOFF', color: C.amber  },
//   { key: 'debug',    label: 'DEBUG',    color: C.ember  },
//   { key: 'design',   label: 'DESIGN',   color: C.tide   },
//   { key: 'recall',   label: 'RECALL',   color: C.plasma },
// ];

// const LEVELS = [
//   { key: 'Foundational', color: C.nova,   rank: 1 },
//   { key: 'Practitioner', color: C.amber,  rank: 2 },
//   { key: 'Expert',       color: C.ember,  rank: 3 },
//   { key: 'Guru',         color: C.plasma, rank: 4 },
// ];

// // ════════════════════════════════════════════════════════════════════════════════
// // STATIC CARD BANK — No API needed
// // ════════════════════════════════════════════════════════════════════════════════
// const CARD_BANK = {
//   'AI Engineering': {
//     Foundational: [
//       { type: 'concept', front: 'What is the difference between supervised and unsupervised learning? When would you use each?', back: 'Supervised learning uses labeled data to learn a mapping from inputs to outputs (classification, regression). Unsupervised learning finds hidden patterns in unlabeled data (clustering, dimensionality reduction). Use supervised when you have labeled examples and a clear prediction target. Use unsupervised for exploration, anomaly detection, or when labels are expensive/unavailable. Semi-supervised bridges both when labels are scarce.', mnemonic: 'Supervised = teacher grading papers. Unsupervised = sorting laundry by color without instructions.', probe: 'Where does self-supervised learning fit — is it supervised or unsupervised?', tags: ['ml-basics', 'learning-paradigms', 'classification'] },
//       { type: 'recall', front: 'Define precision and recall in classification. What is the tradeoff between them?', back: 'Precision = TP/(TP+FP) — of all positive predictions, how many were correct. Recall = TP/(TP+FN) — of all actual positives, how many did we catch. The tradeoff: raising the decision threshold increases precision but lowers recall (fewer but more confident predictions). Lowering it catches more positives but adds false alarms. F1 score is the harmonic mean balancing both. In medical screening, prioritize recall. In spam filtering, precision matters more.', mnemonic: 'Precision = "When I say yes, am I right?" Recall = "Did I find them all?"', probe: 'In a fraud detection system processing millions of transactions, which metric matters more and why?', tags: ['metrics', 'classification', 'evaluation'] },
//       { type: 'concept', front: 'What is a loss function and why is it critical to model training?', back: 'A loss function quantifies how far model predictions are from true values. It is the objective the optimizer minimizes during training. Common examples: MSE for regression, cross-entropy for classification, hinge loss for SVMs. The choice of loss function directly shapes what the model learns — using MAE instead of MSE makes the model robust to outliers. A poorly chosen loss can cause the model to optimize for the wrong thing entirely.', mnemonic: 'Loss = the pain signal. The model learns by trying to feel less pain.', probe: 'Why might you use a custom loss function instead of cross-entropy for an imbalanced dataset?', tags: ['optimization', 'training', 'loss-functions'] },
//       { type: 'concept', front: 'Explain gradient descent. What are the differences between batch, mini-batch, and stochastic gradient descent?', back: 'Gradient descent iteratively adjusts parameters in the direction that reduces the loss. Batch GD computes gradients over the entire dataset — stable but slow and memory-heavy. Stochastic GD (SGD) uses one sample at a time — fast but noisy. Mini-batch GD splits data into small batches — balances speed and stability. In practice, mini-batch (32-512 samples) dominates because it leverages GPU parallelism and provides regularization through noise.', mnemonic: 'Batch = reading the whole book before deciding. SGD = deciding after each sentence. Mini-batch = deciding after each paragraph.', probe: 'What is the learning rate and what happens if it is too high or too low?', tags: ['optimization', 'gradient-descent', 'training'] },
//       { type: 'tradeoff', front: 'Bias vs Variance tradeoff: what is it and how do you manage it in practice?', back: 'Bias is error from oversimplified assumptions (underfitting). Variance is error from sensitivity to training data fluctuations (overfitting). High bias = model too simple. High variance = model too complex. Managing it: cross-validation to detect the sweet spot, regularization (L1/L2) to constrain complexity, ensemble methods (bagging reduces variance, boosting reduces bias), more data to reduce variance, feature engineering to reduce bias.', mnemonic: 'Bias = a broken clock (consistently wrong). Variance = a drunk archer (all over the place).', probe: 'How do neural networks with millions of parameters sometimes have low variance despite high complexity?', tags: ['bias-variance', 'regularization', 'fundamentals'] },
//       { type: 'design', front: 'You need to build a text classification system for customer support tickets into 15 categories. Walk through your approach.', back: 'Step 1: Data audit — check class distribution, label quality, ticket length distribution. Step 2: Baseline — TF-IDF + logistic regression for a quick benchmark. Step 3: Fine-tune a pre-trained transformer (BERT/DistilBERT) on your labeled data. Step 4: Handle imbalance with class weights, oversampling, or focal loss. Step 5: Evaluate with macro-F1 (treats all classes equally) and confusion matrix to find problematic pairs. Step 6: Error analysis — read misclassified examples to find label ambiguity. Step 7: Deploy with confidence thresholds — route low-confidence tickets to humans.', mnemonic: 'Always start dumb (baseline), then get smart (fine-tune), then get honest (error analysis).', probe: 'What would you do if two categories are frequently confused with each other?', tags: ['nlp', 'classification', 'system-design'] },
//       { type: 'recall', front: 'What is regularization and name three common techniques?', back: 'Regularization prevents overfitting by adding constraints that discourage complex models. L1 (Lasso): adds absolute value of weights to loss — drives some weights to zero (feature selection). L2 (Ridge): adds squared weights to loss — shrinks all weights toward zero (smooth solutions). Dropout: randomly zeroes neurons during training — forces redundant representations. Others: early stopping, data augmentation, batch normalization, weight decay.', mnemonic: 'Regularization = putting guardrails on a winding mountain road.', probe: 'Why does L1 produce sparse weights while L2 does not?', tags: ['regularization', 'overfitting', 'training'] },
//       { type: 'debug', front: 'Your model achieves 99% training accuracy but only 52% test accuracy. Diagnose and fix.', back: 'Classic overfitting. The model memorized training data instead of learning generalizable patterns. Diagnostics: plot learning curves (training vs validation loss over epochs). Fixes: (1) Add regularization — L2, dropout, or both. (2) Reduce model capacity — fewer layers/parameters. (3) Get more training data or use data augmentation. (4) Use early stopping — stop training when validation loss starts increasing. (5) Apply cross-validation to get reliable performance estimates. (6) Check for data leakage — test data accidentally in training set.', mnemonic: 'The student who memorizes the answer key but fails the exam with different questions.', probe: 'How would you distinguish overfitting from a data leakage problem?', tags: ['debugging', 'overfitting', 'diagnostics'] },
//     ],
//     Practitioner: [
//       { type: 'concept', front: 'Explain the attention mechanism in transformers. Why did it replace RNNs for sequence tasks?', back: 'Attention computes weighted relationships between all positions in a sequence simultaneously. Each token creates Query, Key, Value vectors. Attention score = softmax(QK^T/√d_k)V. This allows direct connections between distant tokens (no vanishing gradient over long sequences). RNNs process sequentially — O(n) steps, can\'t parallelize. Transformers process all positions in parallel — O(1) depth, fully parallelizable on GPUs. Multi-head attention learns different relationship types simultaneously. Self-attention captures both local and global dependencies.', mnemonic: 'RNN = reading one word at a time. Transformer = seeing the whole page at once and highlighting what matters.', probe: 'What is the computational complexity of self-attention and why does this matter for long sequences?', tags: ['transformers', 'attention', 'architecture'] },
//       { type: 'tradeoff', front: 'When would you fine-tune a pre-trained model vs use it with prompt engineering (zero/few-shot)?', back: 'Fine-tuning: best when you have >1000 labeled examples, need consistent structured output, domain is very specialized (medical, legal), latency matters (smaller fine-tuned model vs large general one), or you need to reduce hallucination for specific tasks. Prompt engineering: best for rapid prototyping, when labeled data is scarce, tasks are varied/changing frequently, or the base model already performs adequately. Cost tradeoff: fine-tuning has upfront compute cost but lower per-inference cost. Prompting has zero training cost but higher per-token inference cost.', mnemonic: 'Fine-tuning = hiring a specialist. Prompting = giving good instructions to a generalist.', probe: 'What is the middle ground between these two approaches?', tags: ['fine-tuning', 'prompt-engineering', 'llm'] },
//       { type: 'design', front: 'Design a RAG (Retrieval-Augmented Generation) system for a company\'s internal documentation.', back: 'Pipeline: (1) Ingestion — chunk documents (500-1000 tokens with overlap), extract metadata. (2) Embedding — encode chunks with a model like text-embedding-3-small, store in vector DB (Pinecone/Weaviate/pgvector). (3) Retrieval — embed user query, retrieve top-k similar chunks via ANN search. (4) Reranking — use a cross-encoder to reorder retrieved chunks by relevance. (5) Generation — inject retrieved context into LLM prompt with instructions. (6) Guardrails — check for hallucination, add citations, handle "I don\'t know". Key decisions: chunk size, overlap, embedding model, top-k, reranking strategy, prompt template.', mnemonic: 'RAG = open-book exam. The model reads relevant pages before answering.', probe: 'How would you evaluate RAG quality and detect when retrieval is failing?', tags: ['rag', 'retrieval', 'system-design', 'vector-db'] },
//       { type: 'debug', front: 'Your fine-tuned LLM performs well on the test set but generates hallucinations in production. What happened?', back: 'Distribution shift between test set and real queries. Test sets are often cleaner and narrower than production traffic. Fixes: (1) Analyze production queries — cluster them and compare to training distribution. (2) Add retrieval grounding (RAG) so the model references real documents. (3) Implement confidence calibration — abstain when uncertain. (4) Use constrained decoding for structured outputs. (5) Log and review production outputs for hallucination patterns. (6) Create an adversarial test set from real production failures. (7) Consider RLHF or DPO to train the model to say "I don\'t know."', mnemonic: 'Test sets are manicured gardens. Production is a jungle.', probe: 'How would you build an automated hallucination detection system?', tags: ['hallucination', 'production', 'debugging', 'llm'] },
//       { type: 'concept', front: 'What is LoRA and why has it become the dominant fine-tuning approach for large models?', back: 'LoRA (Low-Rank Adaptation) freezes the pre-trained weights and injects small trainable rank-decomposition matrices into transformer layers. Instead of updating a d×d weight matrix W, it learns A(r×d) and B(d×r) where r << d, so ΔW = BA. Benefits: (1) Dramatically fewer trainable parameters (0.1-1% of full model). (2) Multiple LoRA adapters can share one base model. (3) Training requires far less GPU memory. (4) Adapters are small files (~10-100MB vs full model copies). QLoRA extends this by quantizing the base model to 4-bit during training.', mnemonic: 'LoRA = adding sticky notes to a textbook instead of rewriting it.', probe: 'How do you choose the rank r, and what happens if it\'s too low or too high?', tags: ['lora', 'fine-tuning', 'peft', 'efficiency'] },
//       { type: 'recall', front: 'What are embeddings and why are they foundational to modern AI systems?', back: 'Embeddings are dense vector representations that encode semantic meaning in continuous space. Similar concepts have nearby vectors (measured by cosine similarity or dot product). They enable: semantic search, recommendation systems, clustering, RAG retrieval, transfer learning. Pre-trained embeddings (Word2Vec, BERT, OpenAI ada) capture general knowledge. Fine-tuned embeddings capture domain-specific similarity. Key property: arithmetic operations encode relationships (king - man + woman ≈ queen). Dimensionality typically 256-1536. They are the universal interface between symbolic data and neural networks.', mnemonic: 'Embeddings = GPS coordinates for concepts. Similar ideas are geographically close.', probe: 'How would you evaluate whether your embeddings capture the right notion of similarity for your use case?', tags: ['embeddings', 'vector-representations', 'semantic-search'] },
//       { type: 'tradeoff', front: 'Compare vector databases: Pinecone vs pgvector vs Weaviate vs ChromaDB. When would you choose each?', back: 'Pinecone: fully managed, scales automatically, best for teams that want zero infrastructure overhead. Limitation: vendor lock-in, cost at scale. pgvector: PostgreSQL extension — if you already run Postgres, adds vector search without new infrastructure. Good for <10M vectors. Limited: no built-in ANN optimizations at massive scale. Weaviate: open-source, supports hybrid search (vector + keyword), multi-modal. Good for complex retrieval pipelines. ChromaDB: lightweight, embedded, great for prototyping and small-scale apps. Not production-grade for high-throughput. Choose based on: scale, existing infrastructure, operational complexity tolerance, and budget.', mnemonic: 'Pinecone = hire a chauffeur. pgvector = add a roof rack to your car. Weaviate = buy a Swiss army knife. Chroma = use a bicycle.', probe: 'At what scale does pgvector start struggling and what are the symptoms?', tags: ['vector-db', 'infrastructure', 'tradeoffs'] },
//       { type: 'design', front: 'Design an evaluation framework for an LLM-powered chatbot before it goes to production.', back: 'Multi-layer evaluation: (1) Automated metrics — BLEU/ROUGE for fluency, BERTScore for semantic similarity, custom regex for format compliance. (2) LLM-as-judge — use a stronger model to grade responses on relevance, accuracy, helpfulness (score 1-5 with rubric). (3) Retrieval quality — if RAG, measure retrieval precision@k, MRR, and context relevance. (4) Safety — test for prompt injection, PII leakage, harmful outputs. (5) Human evaluation — sample production conversations, rate on a rubric. (6) A/B testing — measure task completion rate, user satisfaction. Build a golden test set of 200+ curated examples with ground truth.', mnemonic: 'Don\'t trust the chatbot\'s self-assessment. Trust data from every angle.', probe: 'How would you detect model degradation over time in production?', tags: ['evaluation', 'llm', 'testing', 'production'] },
//     ],
//     Expert: [
//       { type: 'concept', front: 'Explain the difference between RLHF and DPO for alignment. What are the practical tradeoffs?', back: 'RLHF (Reinforcement Learning from Human Feedback) trains a separate reward model from human preference data, then optimizes the policy (LLM) using PPO to maximize that reward. DPO (Direct Preference Optimization) skips the reward model entirely — it directly optimizes the policy on preference pairs using a classification-like loss. DPO advantages: simpler pipeline, more stable training, no reward model to maintain. RLHF advantages: the reward model can be reused, potentially more flexible for complex reward shaping. In practice, DPO is winning because it\'s dramatically easier to implement and debug. Both require high-quality preference data — garbage in, garbage out.', mnemonic: 'RLHF = hiring a food critic then cooking to please them. DPO = learning directly from "I prefer dish A over dish B."', probe: 'What are the failure modes of each approach when preference data is noisy or contradictory?', tags: ['alignment', 'rlhf', 'dpo', 'training'] },
//       { type: 'design', front: 'Design a multi-agent AI system where specialized agents collaborate to complete complex tasks.', back: 'Architecture: (1) Orchestrator agent — decomposes tasks, routes to specialists, manages state. (2) Specialist agents — each with domain-specific tools, prompts, or fine-tuned models (e.g., code agent, research agent, analysis agent). (3) Shared memory — conversation history + structured scratchpad for intermediate results. (4) Tool layer — each agent has access to relevant APIs, databases, code execution. (5) Verification agent — checks outputs for correctness before final response. Key challenges: error propagation (one agent\'s mistake cascades), context window management (summarize between agent handoffs), cost control (limit agent iterations), determinism (same input should produce similar output). Use frameworks like LangGraph, AutoGen, or CrewAI.', mnemonic: 'Multi-agent = a consulting firm. The partner (orchestrator) assigns work to specialists who report back.', probe: 'How do you prevent infinite loops when agents disagree or get stuck?', tags: ['agents', 'multi-agent', 'orchestration', 'system-design'] },
//       { type: 'tradeoff', front: 'Mixture of Experts (MoE) vs Dense transformers: when is MoE worth the complexity?', back: 'MoE routes each token to a subset of "expert" FFN layers via a gating network. Advantages: massive model capacity with sparse activation (only 2/8 experts active per token), so inference FLOPs scale sublinearly with parameters. Mistral 8x7B has 47B parameters but inference cost of ~13B. Disadvantages: load balancing is critical — experts must be evenly utilized or you waste capacity. Memory: all experts must be in memory even if only 2 are active. Communication overhead in distributed training. Worth it when: you need very large capacity but can\'t afford dense compute, you have diverse task distributions (different experts specialize), or you\'re training at frontier scale.', mnemonic: 'MoE = a hospital with specialists. Not every patient sees every doctor, but all doctors must be on staff.', probe: 'What happens when the gating network develops a preference for just 1-2 experts?', tags: ['moe', 'architecture', 'efficiency', 'scaling'] },
//       { type: 'debug', front: 'Your distributed fine-tuning job on 8 GPUs produces NaN losses after ~500 steps. Diagnose.', back: 'Common causes: (1) Learning rate too high — try 1/10th the current rate. (2) Mixed precision overflow — fp16 has limited range. Fix: use bf16 or increase loss scaling. (3) Gradient explosion — add gradient clipping (max_grad_norm=1.0). (4) Data corruption — check for NaN/inf values in inputs, very long sequences, or encoding errors. (5) Numerical instability in attention — check if softmax inputs are extremely large. (6) Distributed sync issue — verify all GPUs see the same initial weights and use deterministic data loading. Debug: log gradient norms per layer, check for specific layers where NaN first appears, test with single GPU to isolate.', mnemonic: 'NaN = the canary died. Now find which tunnel has the gas leak.', probe: 'Why does bf16 avoid overflow problems that fp16 has?', tags: ['distributed-training', 'debugging', 'numerical-stability'] },
//       { type: 'concept', front: 'Explain speculative decoding and why it accelerates LLM inference without quality loss.', back: 'Speculative decoding uses a small "draft" model to generate K candidate tokens quickly, then the large "target" model verifies them all in a single forward pass. Since transformer verification is parallelizable (unlike autoregressive generation), you get K tokens verified for roughly the cost of 1 generation step. If the draft model\'s tokens match what the target would have generated, you accept them all. Mismatched tokens are rejected and regenerated from that point. Key insight: the output distribution is mathematically identical to the target model alone — zero quality loss. Speedup depends on draft model accuracy: typically 2-3x faster. Works best when draft model is well-aligned with the target.', mnemonic: 'Speculative decoding = a junior writes the first draft, the senior reviews and corrects in bulk.', probe: 'What properties should the draft model have for maximum speedup?', tags: ['inference', 'speculative-decoding', 'optimization'] },
//       { type: 'concept', front: 'What is KV-cache in transformer inference and why does it dominate memory at long context lengths?', back: 'During autoregressive generation, each new token attends to all previous tokens. Without caching, you\'d recompute all K,V projections for the full sequence at each step. KV-cache stores previously computed Key and Value tensors, so each step only computes K,V for the new token. Memory: for each layer, cache size = 2 × batch × seq_len × num_heads × head_dim × bytes_per_element. For a 70B model with 80 layers at 32K context in fp16: ~40GB just for KV-cache. This is why long-context models need techniques like GQA (Grouped Query Attention), MQA, sliding window attention, or PagedAttention (vLLM) to manage memory.', mnemonic: 'KV-cache = sticky notes on every page you\'ve read so you don\'t re-read the whole book for each new page.', probe: 'How does PagedAttention in vLLM solve KV-cache memory fragmentation?', tags: ['inference', 'kv-cache', 'memory', 'transformers'] },
//     ],
//     Guru: [
//       { type: 'concept', front: 'Explain the scaling laws for neural language models. What do they predict and where do they break down?', back: 'Kaplan et al. (2020) showed loss scales as power laws with compute (C), dataset size (D), and parameter count (N): L(N) ∝ N^(-0.076), L(D) ∝ D^(-0.095), L(C) ∝ C^(-0.050). Chinchilla (Hoffmann 2022) revised compute-optimal ratios: tokens should scale linearly with parameters (20 tokens per parameter). Implications: performance is predictable from small-scale experiments. Breakdowns: (1) Emergent abilities appear discontinuously at certain scales. (2) Data quality matters more than quantity past a threshold. (3) Downstream task performance doesn\'t always follow pre-training loss. (4) Repeated data epochs degrade scaling. (5) Architecture choices (MoE, mixture of depths) can shift the curves.', mnemonic: 'Scaling laws = Moore\'s law for LLMs. Mostly reliable, occasionally surprising.', probe: 'If you had a fixed compute budget, how would you decide the optimal model size vs training tokens?', tags: ['scaling-laws', 'compute', 'chinchilla', 'frontier'] },
//       { type: 'design', front: 'Design a system that continuously improves an LLM from production feedback without catastrophic forgetting.', back: 'Architecture: (1) Production logging — capture user interactions, implicit feedback (thumbs up/down, reformulations, task completion). (2) Data flywheel — curate high-quality examples from logs, filter noise, ensure diversity. (3) Incremental alignment — use DPO on new preference pairs rather than full re-training. (4) LoRA adapter stacking — train new adapters on recent data, merge periodically. (5) Replay buffer — mix 20-30% of original training data with new data to prevent forgetting. (6) Evaluation gates — automated benchmarks must pass before deploying updated model. (7) Canary deployment — route 5% traffic to new model, compare metrics. Key: EWC (Elastic Weight Consolidation) or similar to protect important weights.', mnemonic: 'Continuous learning = renovating a house while living in it. Don\'t demolish the kitchen to build a bedroom.', probe: 'How do you detect catastrophic forgetting early before it reaches production users?', tags: ['continual-learning', 'production', 'alignment', 'forgetting'] },
//       { type: 'tradeoff', front: 'Compare inference serving strategies: static batching vs continuous batching vs disaggregated serving. When does each win?', back: 'Static batching: wait for N requests, process together. Simple but wasteful — short sequences wait for long ones (head-of-line blocking). Continuous batching (iteration-level, used in vLLM/TGI): as soon as one request finishes, a new one enters the batch. Eliminates HOL blocking, 2-10x throughput improvement. Disaggregated serving (Splitwise, DistServe): separate prefill (compute-heavy) from decode (memory-heavy) onto different hardware. Prefill goes to compute-dense GPUs, decode to memory-dense GPUs. Optimal at scale when traffic is high and you can specialize hardware. Choose static for simple workloads, continuous for most production systems, disaggregated for frontier-scale serving with heterogeneous hardware.', mnemonic: 'Static = everyone orders before anyone eats. Continuous = serve dishes as they\'re ready. Disaggregated = separate kitchen for prep vs plating.', probe: 'How does PagedAttention interact with continuous batching to enable memory efficiency?', tags: ['inference', 'serving', 'batching', 'optimization'] },
//       { type: 'concept', front: 'What is the "reversal curse" in LLMs and what does it reveal about how transformers store knowledge?', back: 'The reversal curse (Berglund et al. 2023): if an LLM is trained on "A is B," it cannot reliably answer "B is A." Example: trained on "Tom Cruise\'s mother is Mary Lee Pfeiffer" but fails "Who is Mary Lee Pfeiffer\'s son?" This reveals transformers store knowledge as directional associations, not symmetric relational facts. Implications: (1) Knowledge is encoded in token-sequence patterns, not abstract relational graphs. (2) Data augmentation with bidirectional statements helps. (3) RAG can mitigate this by providing both directions. (4) It challenges the notion that LLMs "understand" facts — they memorize co-occurrence patterns in specific orderings.', mnemonic: 'LLMs read left-to-right and remember left-to-right. They don\'t build a mental map — they build a one-way street.', probe: 'How might bidirectional training objectives (like BERT\'s MLM) partially address this?', tags: ['reversal-curse', 'knowledge', 'limitations', 'understanding'] },
//     ],
//   },

//   'Data Engineering': {
//     Foundational: [
//       { type: 'concept', front: 'What is the difference between a data lake and a data warehouse? When would you use each?', back: 'Data warehouse: structured, schema-on-write, optimized for SQL analytics. Data is cleaned, transformed, and loaded (ETL) before storage. Best for business intelligence, reporting, known query patterns. Examples: Snowflake, BigQuery, Redshift. Data lake: raw storage, schema-on-read, stores any format (JSON, Parquet, images, logs). Data is loaded first, transformed when needed (ELT). Best for exploration, ML training data, unknown future use cases. Examples: S3 + Hive/Spark, Delta Lake, Iceberg. Modern trend: lakehouse = combines both (structured + unstructured, ACID + schema evolution).', mnemonic: 'Warehouse = organized closet. Lake = storage unit where you throw everything and sort later.', probe: 'What is a lakehouse and why is it replacing the lake/warehouse distinction?', tags: ['data-lake', 'data-warehouse', 'lakehouse', 'storage'] },
//       { type: 'recall', front: 'What is ETL vs ELT? Why has ELT become dominant in modern data stacks?', back: 'ETL (Extract, Transform, Load): data is transformed before loading into the target. Traditional approach when compute was expensive and storage was limited. ELT (Extract, Load, Transform): data is loaded raw into the target first, then transformed in-place using the target\'s compute engine. ELT dominates because: (1) Cloud storage is cheap — store everything raw. (2) Cloud warehouses (Snowflake, BigQuery) have massive compute for transformations. (3) Raw data preservation enables re-processing when requirements change. (4) dbt made SQL-based transformation elegant and version-controlled.', mnemonic: 'ETL = cook before storing in the fridge. ELT = store raw ingredients, cook when you\'re hungry.', probe: 'When might ETL still be preferable over ELT?', tags: ['etl', 'elt', 'data-pipeline', 'transformation'] },
//       { type: 'concept', front: 'What is Apache Parquet and why is it the de facto standard for analytical data storage?', back: 'Parquet is a columnar storage format. Instead of storing data row-by-row, it stores column-by-column. Advantages: (1) Analytics queries typically read few columns from many rows — columnar reads only needed columns (huge I/O savings). (2) Better compression — similar values in a column compress well (dictionary encoding, run-length encoding). (3) Predicate pushdown — skip row groups that can\'t match filters. (4) Self-describing — schema embedded in the file. (5) Language-agnostic — works with Spark, Python, Presto, Athena. Typical 5-10x size reduction vs CSV with faster query performance.', mnemonic: 'CSV = reading every book on a shelf to find one chapter. Parquet = an index that jumps to the exact chapter.', probe: 'What is the difference between row groups and column chunks in Parquet?', tags: ['parquet', 'columnar', 'storage', 'formats'] },
//       { type: 'tradeoff', front: 'Batch processing vs stream processing: when do you need each?', back: 'Batch: processes bounded datasets on a schedule (hourly, daily). Best for: historical analysis, ML training, reports, when latency of hours is acceptable. Technologies: Spark, dbt, Airflow-triggered jobs. Stream: processes unbounded data continuously as it arrives. Best for: real-time dashboards, fraud detection, alerting, event-driven architectures. Technologies: Kafka + Flink, Spark Streaming, Kinesis. Hybrid (Lambda/Kappa): many systems need both — stream for real-time and batch for corrections/backfills. Key consideration: stream processing is harder to debug, test, and maintain. Don\'t use it unless you truly need low latency.', mnemonic: 'Batch = checking your mail once a day. Streaming = having a doorbell that rings instantly.', probe: 'What is the Kappa architecture and how does it simplify Lambda?', tags: ['batch', 'streaming', 'lambda', 'architecture'] },
//       { type: 'debug', front: 'Your daily Airflow DAG keeps failing at the same task with an OOM error. How do you diagnose and fix it?', back: 'Diagnosis: (1) Check the data volume — did input size spike? (2) Review the task code — is it loading all data into memory at once? (3) Check Airflow worker memory limits vs data size. (4) Look for memory leaks — connections or objects not being closed. Fixes: (1) Process data in chunks instead of loading everything (use iterators/cursors). (2) Push heavy processing to Spark/BigQuery instead of the Airflow worker. (3) Increase worker memory (short-term). (4) Add data volume checks at the start of the DAG (circuit breaker). (5) Partition the task — split large tables by date/key and process partitions independently.', mnemonic: 'OOM = trying to drink the ocean through a straw. Use a pipeline instead.', probe: 'How would you design the DAG to be resilient to data volume spikes?', tags: ['airflow', 'oom', 'debugging', 'pipeline'] },
//       { type: 'design', front: 'Design a data pipeline that ingests clickstream events from a web application into an analytics warehouse.', back: 'Architecture: (1) Collection — client-side SDK sends events to an API gateway (or use a vendor like Segment). (2) Ingestion — API writes to Kafka (or Kinesis) for durability and decoupling. (3) Stream processing — Flink/Spark Streaming validates schema, deduplicates, enriches (add user metadata). (4) Storage — write to S3 in Parquet format, partitioned by date/hour. (5) Loading — use a lakehouse table (Delta/Iceberg) or COPY INTO warehouse. (6) Transformation — dbt models clean, sessionize, and aggregate events. (7) Monitoring — track event volume, schema drift, latency, and data freshness. Key: idempotent writes, exactly-once semantics, late-arriving event handling.', mnemonic: 'Clickstream pipeline = a river: collect (tributaries) → channel (Kafka) → filter (processing) → reservoir (warehouse).', probe: 'How would you handle late-arriving events that come hours or days after the original session?', tags: ['clickstream', 'pipeline', 'kafka', 'analytics'] },
//       { type: 'recall', front: 'What is Apache Kafka and what are its core concepts?', back: 'Kafka is a distributed event streaming platform. Core concepts: Topics — named channels for event streams. Partitions — topics are split into partitions for parallelism. Producers — publish events to topics. Consumers — read events from topics. Consumer Groups — each partition is read by one consumer in a group (load balancing). Offsets — sequential IDs tracking read position. Brokers — servers storing partitions. Retention — events are stored for a configurable period (not deleted on read). Key properties: high throughput, durable (replicated), ordered within partitions, horizontally scalable.', mnemonic: 'Kafka = a newspaper with numbered sections (partitions). Subscribers (consumers) bookmark where they left off (offsets).', probe: 'What happens when you add a new consumer to a consumer group?', tags: ['kafka', 'streaming', 'events', 'fundamentals'] },
//       { type: 'concept', front: 'What is data lineage and why is it critical for production data systems?', back: 'Data lineage tracks the origin, movement, and transformation of data through your system — from source to final output. Why it matters: (1) Debugging — when a dashboard shows wrong numbers, trace back to the broken transformation. (2) Impact analysis — before changing a table, know what downstream depends on it. (3) Compliance — GDPR/CCPA require knowing where personal data flows. (4) Trust — stakeholders need to know where their numbers come from. Tools: dbt lineage graph, OpenLineage, DataHub, Monte Carlo. Best practice: every transformation should be version-controlled and produce lineage metadata automatically.', mnemonic: 'Data lineage = the "find my iPhone" for data. Know where it is, where it\'s been, and what touched it.', probe: 'How does dbt generate lineage automatically from SQL models?', tags: ['lineage', 'governance', 'data-quality', 'observability'] },
//     ],
//     Practitioner: [
//       { type: 'concept', front: 'Explain the Medallion Architecture (Bronze/Silver/Gold). What are its benefits and limitations?', back: 'A lakehouse pattern with three layers: Bronze (raw) — ingested data as-is, append-only, full history. Silver (cleaned) — deduplicated, validated, schema-enforced, joined with reference data. Gold (business) — aggregated, feature-engineered, optimized for specific use cases (dashboards, ML). Benefits: clear data contracts between layers, easy debugging (raw data preserved), teams can work independently at each layer. Limitations: (1) Three copies of data = storage cost. (2) Can become rigid — not all data fits neatly. (3) Transformation latency compounds across layers. (4) Naming is confusing when you need 4+ layers. Modern alternative: some teams prefer two layers (staging + production) with dbt.', mnemonic: 'Bronze = crude ore. Silver = refined metal. Gold = jewelry for customers.', probe: 'How do you handle schema evolution when the source changes at the Bronze layer?', tags: ['medallion', 'lakehouse', 'architecture', 'dbt'] },
//       { type: 'tradeoff', front: 'Apache Iceberg vs Delta Lake vs Apache Hudi: when would you choose each?', back: 'All three are open table formats adding ACID transactions, time travel, and schema evolution to data lakes. Delta Lake: deepest Spark integration (created by Databricks), best if you\'re all-in on Spark/Databricks. Strong community, mature. Iceberg: most engine-agnostic (Spark, Trino, Flink, Dremio, Snowflake). Best for multi-engine environments. Hidden partitioning and partition evolution are killer features. Growing fastest. Hudi: strongest for incremental/CDC workloads (upserts). Best when you need record-level updates on huge tables. Less engine-agnostic. In 2024+, Iceberg is winning mindshare due to broad engine support and Snowflake/AWS backing.', mnemonic: 'Delta = Databricks\' baby. Iceberg = the diplomat everyone supports. Hudi = the update specialist.', probe: 'What is hidden partitioning in Iceberg and why does it prevent common user errors?', tags: ['iceberg', 'delta-lake', 'hudi', 'table-formats'] },
//       { type: 'design', front: 'Design a Change Data Capture (CDC) pipeline from a PostgreSQL OLTP database to a data warehouse.', back: 'Architecture: (1) Source — PostgreSQL with logical replication enabled (WAL-based). (2) CDC tool — Debezium reading the WAL, publishing changes (INSERT/UPDATE/DELETE) to Kafka topics. (3) Format — each event contains before/after states, operation type, timestamp, transaction ID. (4) Stream processing — Flink/Spark applies deduplication, ordering, and late-event handling. (5) Sink — write to Iceberg/Delta tables in the lakehouse with merge (upsert) operations. (6) Transformation — dbt models build business views on top. Key decisions: full snapshot vs log-based CDC, handling schema changes, managing deletes (soft delete vs hard delete), exactly-once delivery guarantees.', mnemonic: 'CDC = a security camera for your database. Records every change without slowing anything down.', probe: 'What happens to the CDC pipeline when the source schema changes (e.g., a column is added)?', tags: ['cdc', 'debezium', 'postgres', 'pipeline'] },
//       { type: 'debug', front: 'Your Spark job is running 10x slower than usual. Same code, same cluster. How do you investigate?', back: 'Systematic diagnosis: (1) Check input data — did volume or partitioning change? Skewed partition = one task takes forever. (2) Spark UI — look at stage timeline, task distribution, shuffle read/write sizes. (3) Data skew — one key dominates a join? Use salted keys or broadcast join for small tables. (4) Spill to disk — check if tasks are spilling to disk (memory pressure). (5) Shuffle — excessive shuffle from unnecessary repartitioning or wide joins. (6) Cluster — check for spot instance preemption, degraded nodes, or resource contention. (7) Catalog — if reading from Hive/Glue, metadata operations can be slow with many partitions. (8) GC pressure — check executor GC time in Spark UI.', mnemonic: 'Slow Spark = a traffic jam. Check: too many cars (data skew), road damage (bad nodes), or unnecessary detours (shuffles).', probe: 'How would you fix a join where one key has 100M rows and others have 100 rows?', tags: ['spark', 'debugging', 'performance', 'data-skew'] },
//       { type: 'concept', front: 'What is data observability and how does it differ from data quality testing?', back: 'Data quality testing: explicit rules you define — "this column should never be null," "row count should be within 10% of yesterday." Runs at specific points. Data observability: continuous, automated monitoring of data health metrics — freshness (when was data last updated?), volume (did row counts change unexpectedly?), schema (did columns appear/disappear?), distribution (did value patterns shift?), lineage (what upstream changed?). Observability detects unknown unknowns — problems you didn\'t write tests for. Quality testing catches known unknowns — problems you anticipated. Best practice: both. Use dbt tests + Great Expectations for known rules, Monte Carlo/Elementary for anomaly detection.', mnemonic: 'Quality testing = a checklist before takeoff. Observability = the cockpit instruments during flight.', probe: 'How would you set up alerting thresholds that minimize false positives?', tags: ['observability', 'data-quality', 'monitoring', 'testing'] },
//       { type: 'recall', front: 'What is a slowly changing dimension (SCD) and what are Types 1, 2, and 3?', back: 'SCDs handle how dimension tables track historical changes. Type 1: overwrite the old value. No history preserved. Simplest but you lose what changed. Type 2: add a new row with version tracking (effective_date, end_date, is_current flag). Full history preserved. Most common for analytics. Type 3: add a new column for the previous value (current_city, previous_city). Limited history (only one change deep). In modern lakehouses, Type 2 is standard. Implementation: use MERGE operations with effective date tracking. Time travel in Iceberg/Delta can supplement but doesn\'t replace SCD2 for business reporting.', mnemonic: 'Type 1 = erasing and rewriting. Type 2 = adding a new page to the diary. Type 3 = a sticky note with the old value.', probe: 'How do you handle SCD Type 2 when the source doesn\'t provide change timestamps?', tags: ['scd', 'dimensional-modeling', 'warehousing', 'history'] },
//     ],
//     Expert: [
//       { type: 'concept', front: 'Explain exactly-once semantics in distributed streaming systems. Is it truly achievable?', back: 'Exactly-once means each record is processed exactly one time — no duplicates, no losses. In practice, exactly-once is achieved through "effectively once" — using idempotent writes + at-least-once delivery + deduplication. Kafka achieves it via: idempotent producers (dedup at broker), transactions (atomic writes across partitions), and consumer offset commits within the same transaction. Flink achieves it via checkpointing + two-phase commit sinks. Gotcha: exactly-once within the system doesn\'t mean exactly-once side effects (e.g., sending an email). External systems need their own idempotency. The CAP theorem constrains this — during network partitions, you choose between availability and consistency.', mnemonic: 'Exactly-once = not magic, just very careful bookkeeping with receipts for everything.', probe: 'How does Flink\'s checkpointing mechanism enable exactly-once in failure scenarios?', tags: ['exactly-once', 'streaming', 'kafka', 'distributed-systems'] },
//       { type: 'design', front: 'Design a real-time feature store for an ML platform serving 100K predictions per second.', back: 'Architecture: (1) Offline store — batch-computed features stored in Parquet/Delta, served from a warehouse. Updated hourly/daily. (2) Online store — low-latency key-value store (Redis, DynamoDB) for real-time serving. Sub-10ms reads. (3) Streaming pipeline — Flink computes real-time features (last-5-min click count) from Kafka events, writes to online store. (4) Feature registry — metadata catalog with feature definitions, owners, lineage, freshness SLAs. (5) Serving layer — feature server that joins online + precomputed features by entity key. (6) Consistency — backfill online store from offline store, handle feature drift between training (offline) and serving (online). Tools: Feast, Tecton, or custom on Redis + Kafka + Flink.', mnemonic: 'Feature store = a restaurant with a prep kitchen (offline) and a hot line (online). Same recipes, different speeds.', probe: 'How do you prevent training-serving skew when features are computed differently offline vs online?', tags: ['feature-store', 'ml-platform', 'real-time', 'serving'] },
//       { type: 'tradeoff', front: 'Snowflake vs Databricks: compare their architectural philosophies and when each wins.', back: 'Snowflake: cloud data warehouse with storage-compute separation. SQL-first, excellent for BI/analytics workloads. Auto-scaling virtual warehouses. Strengths: ease of use, zero-maintenance, excellent for SQL analysts, Snowpark for Python. Weakness: expensive at scale, less flexible for non-SQL workloads. Databricks: lakehouse platform built on Spark + Delta Lake. Notebook-first, excellent for data science and engineering. Strengths: unified batch + stream + ML, open formats (Delta/Iceberg), more cost-effective at petabyte scale, strong ML integration. Weakness: steeper learning curve, Spark complexity. Choose Snowflake for SQL-heavy analytics teams. Databricks for ML-heavy engineering teams. Many companies use both.', mnemonic: 'Snowflake = a luxury sedan (smooth, easy, premium). Databricks = a customizable truck (powerful, versatile, requires skill).', probe: 'How do their cost models differ at scale, and what causes bill shock in each?', tags: ['snowflake', 'databricks', 'warehouse', 'lakehouse'] },
//       { type: 'debug', front: 'Your Kafka consumer group is experiencing constant rebalances, causing processing delays. What\'s happening?', back: 'Consumer rebalances occur when group membership changes. Common causes: (1) Long processing time — if processing exceeds max.poll.interval.ms, the broker considers the consumer dead and triggers rebalance. Fix: increase the interval or reduce batch size (max.poll.records). (2) Heartbeat timeout — if the consumer can\'t send heartbeats within session.timeout.ms. Fix: ensure the consumer thread isn\'t blocked. (3) Frequent deployments — each deploy causes leave/join. Fix: use static group membership (group.instance.id). (4) Too many consumers for partitions — extra consumers are idle and may cause thrashing. (5) Cooperative rebalancing — switch from eager to cooperative sticky assignor to minimize disruption.', mnemonic: 'Rebalances = musical chairs. If someone sits too long (slow processing) or stands up (crash), everyone has to reshuffle.', probe: 'What is the difference between eager and cooperative rebalancing protocols?', tags: ['kafka', 'consumer', 'rebalancing', 'debugging'] },
//     ],
//     Guru: [
//       { type: 'concept', front: 'Explain the concept of a data mesh. How does it differ from centralized data teams?', back: 'Data mesh (Zhamak Dehghani, 2019) decentralizes data ownership using four principles: (1) Domain ownership — each business domain owns and serves its data as a product. No central data team bottleneck. (2) Data as a product — domain teams treat data with product thinking: SLAs, documentation, discoverability, quality guarantees. (3) Self-serve platform — a shared infrastructure platform that makes it easy for domains to publish and consume data products (compute, storage, cataloging, governance). (4) Federated governance — global standards (naming, security, interoperability) with local autonomy. It\'s an organizational shift, not a technology. Challenges: requires mature engineering culture, cross-domain coordination is hard, small companies don\'t need it.', mnemonic: 'Data mesh = federal government. States (domains) govern themselves with national standards (federated governance).', probe: 'How do you enforce data quality standards when each domain owns its own data?', tags: ['data-mesh', 'architecture', 'organization', 'governance'] },
//       { type: 'design', front: 'Design a backfill strategy for reprocessing 2 years of event data when a critical transformation bug is discovered.', back: 'Strategy: (1) Assessment — identify affected tables, downstream dependencies, and data consumers. Estimate reprocessing volume and time. (2) Isolation — create new versioned tables (v2) rather than overwriting existing ones. Users keep access to current (buggy) data during reprocessing. (3) Partition-level processing — reprocess one month/week at a time. Use Airflow backfill with date parameters. (4) Validation — for each partition, compare old vs new on key metrics. Sample-check individual records. (5) Incremental swap — once validated, swap views/aliases to point to new tables. Keep old tables for rollback. (6) Downstream notification — alert dependent teams and dashboards. (7) Cost control — use spot instances, autoscaling, process during off-peak hours. (8) Prevention — add the failing test to the pipeline permanently.', mnemonic: 'Backfill = renovating a highway. Build the new road parallel, validate, then redirect traffic.', probe: 'How would you handle downstream ML models that were trained on the buggy data?', tags: ['backfill', 'data-quality', 'operations', 'recovery'] },
//     ],
//   },

//   'ML Systems': {
//     Foundational: [
//       { type: 'concept', front: 'What is the difference between model training, model serving, and model monitoring?', back: 'Training: the process of learning parameters from data — involves data prep, algorithm selection, hyperparameter tuning, validation. Batch process, compute-heavy. Serving (inference): deploying a trained model to make predictions on new data. Must handle latency requirements, concurrent requests, and scaling. Real-time (API) or batch. Monitoring: tracking model behavior in production — prediction distributions, feature drift, accuracy decay, latency, errors. Detects when the model needs retraining. All three form the ML lifecycle. Most teams spend 80% effort on training and underinvest in serving and monitoring.', mnemonic: 'Training = building the engine. Serving = driving the car. Monitoring = the dashboard gauges warning you.', probe: 'What is the typical first sign that a production model needs retraining?', tags: ['ml-lifecycle', 'serving', 'monitoring', 'fundamentals'] },
//       { type: 'recall', front: 'What is feature engineering and why is it considered the highest-leverage activity in ML?', back: 'Feature engineering transforms raw data into informative inputs for ML models. It encodes domain knowledge that models can\'t learn from raw signals alone. Examples: extracting day-of-week from timestamps, computing rolling averages, encoding categorical variables, creating interaction features, text tokenization. Why high-leverage: (1) A good feature can improve accuracy more than any algorithm change. (2) Simpler models with great features often beat complex models with raw features. (3) Features encode business logic and domain expertise. (4) Feature quality directly determines the ceiling of model performance. The art: knowing what signals exist in your data that predict the target.', mnemonic: 'Feature engineering = the translator between human knowledge and machine learning.', probe: 'What is feature leakage and how does it produce misleadingly good results?', tags: ['feature-engineering', 'ml-basics', 'data-prep'] },
//       { type: 'tradeoff', front: 'Online prediction (real-time API) vs batch prediction: when do you choose each?', back: 'Online prediction: model serves predictions on individual requests via API. Use when: predictions depend on real-time inputs (recommendation at page load, fraud check at transaction time), low latency required (<100ms), prediction context changes per request. Batch prediction: model scores a dataset on a schedule. Use when: predictions can be precomputed (daily email recommendations), latency not critical, input set is known in advance, cost optimization (GPUs in bulk cheaper). Hybrid: precompute what you can (batch), serve what you can\'t (online). Key consideration: online requires inference infrastructure (model server, load balancing, caching). Batch just needs a Spark/Python job.', mnemonic: 'Online = made-to-order restaurant. Batch = meal prep Sunday for the whole week.', probe: 'How would you handle a system that needs both batch and real-time predictions for the same model?', tags: ['serving', 'batch', 'real-time', 'inference'] },
//       { type: 'debug', front: 'Your ML model works great in Jupyter but performs poorly when deployed. What are the common causes?', back: 'Training-serving skew: (1) Feature computation differs — Jupyter uses pandas, production uses Spark or SQL. Different handling of nulls, types, or join logic. (2) Data leakage — test set accidentally overlapped with training in notebook but not in production. (3) Preprocessing drift — different tokenization, normalization, or encoding in production. (4) Dependency versions — scikit-learn version in notebook vs Docker container. (5) Data freshness — model trained on recent data but production data has different distribution. (6) Missing features — some features unavailable at prediction time. Fix: use a feature store with consistent computation, containerize the entire pipeline, test with production-like data before deploy.', mnemonic: 'Notebook-to-production gap = the difference between cooking at home vs running a restaurant kitchen.', probe: 'How would you build a CI/CD pipeline that catches training-serving skew before deployment?', tags: ['deployment', 'training-serving-skew', 'debugging', 'production'] },
//     ],
//     Practitioner: [
//       { type: 'concept', front: 'What is model drift and what are the different types (data drift, concept drift, prediction drift)?', back: 'Model drift: model performance degrades over time in production. Data drift (covariate shift): input feature distributions change. Example: customer demographics shift after a marketing campaign. Detected by comparing feature distributions (KL divergence, PSI). Concept drift: the relationship between features and target changes. Example: what constitutes fraud evolves as fraudsters adapt. Harder to detect — requires ground truth labels. Prediction drift: model output distribution shifts even if accuracy is unknown. Example: model suddenly predicts 80% positive instead of 50%. Often the first detectable signal. Monitoring strategy: track all three. Data drift is earliest warning, concept drift is ground truth, prediction drift is the canary.', mnemonic: 'Data drift = the exam questions changed. Concept drift = the grading rubric changed. Prediction drift = the student\'s answers are suddenly different.', probe: 'How would you distinguish between data drift and concept drift when you don\'t have immediate labels?', tags: ['drift', 'monitoring', 'production', 'data-quality'] },
//       { type: 'design', front: 'Design an A/B testing framework for comparing ML models in production.', back: 'Architecture: (1) Traffic splitting — route users to control (current model) or treatment (new model) using consistent hashing on user ID. (2) Metric definition — primary (conversion rate, engagement), guardrail (latency, error rate), and diagnostic (feature coverage, prediction distribution). (3) Statistical framework — determine sample size for desired power (typically 80%) and significance (p < 0.05). (4) Logging — log model version, features, prediction, and outcome for every request. (5) Analysis — use two-sample t-test or bootstrap for continuous metrics, chi-squared for proportions. Check for novelty effects by analyzing time trends. (6) Guardrails — auto-rollback if error rate exceeds threshold. (7) Sequential testing — use always-valid confidence intervals if you want to check results before the test completes.', mnemonic: 'A/B test = a clinical trial for your model. Control group, treatment group, measure carefully, don\'t peek too early.', probe: 'What is the peeking problem in A/B testing and how does sequential testing solve it?', tags: ['ab-testing', 'experimentation', 'production', 'statistics'] },
//       { type: 'concept', front: 'What is model quantization and when should you use it?', back: 'Quantization reduces model weight precision from FP32 to INT8/INT4/FP16, reducing model size and inference latency. Types: Post-training quantization (PTQ) — quantize a trained model without retraining. Fast but may lose accuracy. Quantization-aware training (QAT) — simulate quantization during training so the model learns to be robust. Better accuracy. GPTQ/AWQ — specialized methods for LLM quantization. When to use: (1) Deploying to edge/mobile devices. (2) Reducing inference cost at scale. (3) Serving LLMs on consumer GPUs. (4) Latency-critical applications. Tradeoff: INT8 usually loses <1% accuracy. INT4 can lose 2-5% on complex tasks. Always benchmark on your specific task before deploying.', mnemonic: 'Quantization = using a JPEG instead of a RAW photo. Smaller, slightly less perfect, but fast enough for 99% of uses.', probe: 'Why does INT4 quantization work surprisingly well for LLMs compared to smaller models?', tags: ['quantization', 'optimization', 'inference', 'edge'] },
//       { type: 'tradeoff', front: 'Compare model serving frameworks: TorchServe vs Triton vs vLLM vs TGI. When would you pick each?', back: 'TorchServe: PyTorch-native, good for general PyTorch models. Simple setup, decent features. Best for teams already in PyTorch ecosystem. Triton (NVIDIA): multi-framework (PyTorch, TensorFlow, ONNX), dynamic batching, model pipeline support. Best for high-throughput production with diverse model types. vLLM: specialized for LLM serving. PagedAttention, continuous batching, speculative decoding. Best for: serving any LLM in production, highest throughput. TGI (HuggingFace): LLM-focused, good HuggingFace integration. Flash attention, quantization, watermarking. Best for: HuggingFace models, quick deployment. Pick vLLM/TGI for LLMs, Triton for multi-model production systems, TorchServe for simple PyTorch deployments.', mnemonic: 'TorchServe = Honda Civic. Triton = Swiss Army truck. vLLM = LLM race car. TGI = HuggingFace taxi.', probe: 'What is PagedAttention and why does it dramatically improve LLM serving throughput?', tags: ['serving', 'inference', 'vllm', 'triton'] },
//     ],  
//     Expert: [
//       { type: 'concept', front: 'Explain the challenges of distributed training: data parallelism vs model parallelism vs pipeline parallelism.', back: 'Data parallelism: replicate model on each GPU, split data across GPUs. Each GPU computes gradients on its batch, then all-reduce to synchronize. Simple but limited by model size (must fit on one GPU). Model parallelism (tensor): split individual layers across GPUs. Enables models too large for one GPU. Communication-heavy between GPUs for each forward/backward pass. Pipeline parallelism: split layers across GPUs in a pipeline. Each GPU handles a stage. Micro-batching hides pipeline bubble overhead. In practice, frontier models use 3D parallelism (all three combined). ZeRO (DeepSpeed) shards optimizer states, gradients, and parameters across GPUs — a hybrid that reduces memory without full model parallelism. Key challenge: communication overhead dominates at scale — NVLink/InfiniBand essential.', mnemonic: 'Data parallel = everyone reads a different chapter of the same book. Model parallel = each person reads a different paragraph of the same page. Pipeline = assembly line.', probe: 'What is the pipeline bubble problem and how does micro-batching mitigate it?', tags: ['distributed-training', 'parallelism', 'deepspeed', 'scaling'] },
//       { type: 'design', front: 'Design a complete MLOps pipeline from experimentation to production with automated retraining.', back: 'Components: (1) Experiment tracking — MLflow/W&B logs hyperparameters, metrics, artifacts, code versions. (2) Feature store — Feast/Tecton for consistent feature computation between training and serving. (3) Training pipeline — Kubeflow/Airflow orchestrates data prep → training → evaluation → registration. (4) Model registry — version models with metadata, approval gates (staging → production). (5) CI/CD — automated tests: data validation, model performance tests (must beat baseline), integration tests. (6) Serving — Triton/vLLM behind a load balancer with canary deployments. (7) Monitoring — track prediction drift, feature drift, latency, error rates. (8) Retraining trigger — scheduled (weekly) + drift-triggered. (9) Feedback loop — capture ground truth, compute real accuracy, feed back to training. Infrastructure: Kubernetes, Docker, GitOps for declarative configs.', mnemonic: 'MLOps = DevOps with an extra axis: the data keeps changing and the model can silently rot.', probe: 'How would you implement a rollback strategy when a retrained model performs worse than the previous version?', tags: ['mlops', 'pipeline', 'production', 'automation'] },
//       { type: 'tradeoff', front: 'ONNX Runtime vs TensorRT vs CoreML: compare inference optimization approaches.', back: 'ONNX Runtime: cross-platform, supports multiple hardware backends (CPU, GPU, mobile). Graph optimizations, operator fusion. Good for: portable models that run on diverse hardware. TensorRT (NVIDIA): GPU-specific extreme optimization. Layer fusion, kernel auto-tuning, precision calibration (FP16/INT8). 2-6x faster than vanilla PyTorch on NVIDIA GPUs. Good for: maximum GPU throughput when you control hardware. Limitation: NVIDIA-only, can be fragile with complex architectures. CoreML: Apple hardware optimization (Neural Engine, GPU, CPU). Good for: iOS/macOS deployment. Limitation: Apple ecosystem only. Strategy: train in PyTorch, export to ONNX as interchange format, then optimize per target (TensorRT for servers, CoreML for iOS, ONNX Runtime for edge/CPU).', mnemonic: 'ONNX Runtime = universal adapter. TensorRT = NVIDIA turbocharger. CoreML = Apple\'s tailor-made suit.', probe: 'What are the common failure modes when converting a PyTorch model to ONNX?', tags: ['inference', 'optimization', 'onnx', 'tensorrt'] },
//       { type: 'debug', front: 'Your production model latency spikes from 50ms to 500ms during peak hours. The model hasn\'t changed. Diagnose.', back: 'Not a model problem — it\'s an infrastructure problem. Diagnosis: (1) Check request queuing — are requests backing up? Increase replicas or batch size. (2) GPU memory pressure — other workloads competing for GPU memory, causing swapping. (3) CPU preprocessing bottleneck — feature computation or tokenization can\'t keep up. Profile the full request path. (4) Network — increased payload sizes, DNS resolution delays, or cross-zone traffic. (5) Garbage collection — JVM or Python GC pauses during high allocation. (6) Cold starts — autoscaler adding new pods that take time to load model weights. (7) Downstream dependencies — feature store, cache, or database under load. Fix: add request-level tracing (Jaeger/Datadog), set up autoscaling with warm pools, implement request shedding for overload.', mnemonic: 'Latency spike ≠ slow model. It\'s usually the plumbing, not the engine.', probe: 'How would you design the system to gracefully degrade under load instead of spiking?', tags: ['latency', 'production', 'infrastructure', 'debugging'] },
//     ],
//     Guru: [
//       { type: 'concept', front: 'What is the train-serve skew problem at scale and how do companies like Google/Meta solve it?', back: 'Train-serve skew: features computed differently at training time vs serving time. At Google/Meta scale this is the #1 cause of silent model failures. Sources: (1) Different codepaths — training uses Spark/Python, serving uses C++/Java. (2) Time-travel errors — using features computed at prediction time during training instead of at label time. (3) Aggregation window differences — "last 7 days" computed daily in training vs real-time in serving. Solutions: (1) Unified feature computation — same code generates training data and serves online (Feast, Tecton). (2) Feature logging — log the exact features used at serving time, use those same logged features for training. (3) Point-in-time joins — ensure training data respects temporal ordering. (4) Feature validation — compare online feature distributions against training distributions continuously.', mnemonic: 'Train-serve skew = writing an exam with a different textbook than you studied from.', probe: 'Why is the "log-and-reuse" pattern considered the gold standard for preventing train-serve skew?', tags: ['train-serve-skew', 'feature-store', 'production', 'scale'] },
//       { type: 'design', front: 'Design a model serving system that handles 1M requests per second with p99 latency under 20ms.', back: 'Architecture: (1) Model optimization — quantize to INT8 with TensorRT, operator fusion, static input shapes. (2) Batching — adaptive micro-batching (batch requests within 2ms windows). (3) Serving layer — Triton Inference Server on GPU clusters, with model warm-up to avoid cold starts. (4) Caching — request deduplication + LRU prediction cache for repeated inputs (can absorb 30-60% of traffic). (5) Load balancing — L7 load balancer with least-connections routing. (6) Multi-region — deploy in 3+ regions to reduce network latency. (7) Precomputation — batch-score common inputs, serve from Redis. (8) Autoscaling — GPU-aware HPA based on queue depth, not CPU. (9) Request shedding — return cached/default response under extreme load rather than timing out. (10) Monitoring — per-request tracing, p50/p95/p99 dashboards, automated alerts.', mnemonic: 'At 1M RPS, every microsecond of inefficiency costs thousands of dollars. Optimize everything, cache everything, scale everything.', probe: 'How do you balance the latency-throughput tradeoff when configuring batch size for inference?', tags: ['serving', 'high-scale', 'latency', 'system-design'] },
//     ],
//   },

//   'LLMOps': {
//     Foundational: [
//       { type: 'concept', front: 'What is prompt engineering and what are the key techniques (zero-shot, few-shot, chain-of-thought)?', back: 'Prompt engineering designs inputs to get optimal LLM outputs. Zero-shot: direct instruction without examples ("Classify this review as positive or negative"). Few-shot: include 2-5 examples in the prompt showing the desired input-output pattern. Chain-of-thought (CoT): instruct the model to reason step-by-step before answering ("Think step by step..."). This dramatically improves math, logic, and multi-step reasoning. Other techniques: role prompting ("You are an expert..."), output formatting ("Return JSON with fields..."), self-consistency (sample multiple CoT paths, take majority vote). Key principle: be specific, provide context, show don\'t tell.', mnemonic: 'Zero-shot = "just do it." Few-shot = "here\'s how, now you try." CoT = "show your work."', probe: 'When does few-shot prompting actually hurt performance compared to zero-shot?', tags: ['prompt-engineering', 'few-shot', 'chain-of-thought', 'llm'] },
//       { type: 'recall', front: 'What are tokens in LLM context and why does tokenization matter?', back: 'Tokens are the atomic units LLMs process — subword chunks, not words. "Unbelievable" might be 3 tokens: "un", "believ", "able". Why it matters: (1) Cost — API pricing is per token. Verbose prompts cost more. (2) Context window — the limit (4K, 32K, 128K tokens) constrains how much information the model can see at once. (3) Language bias — English is tokenized more efficiently than other languages (same text uses fewer tokens). (4) Edge cases — numbers, code, and rare words tokenize poorly, causing reasoning errors. (5) Speed — more tokens = slower generation. Tool: tiktoken (OpenAI) or tokenizer.model (open-source) to count and inspect tokens. Rule of thumb: 1 token ≈ 4 characters in English.', mnemonic: 'Tokens = Lego bricks. The model builds language one brick at a time, and each brick costs money.', probe: 'Why do LLMs struggle with simple character-level tasks like counting letters in a word?', tags: ['tokens', 'tokenization', 'context-window', 'fundamentals'] },
//       { type: 'tradeoff', front: 'OpenAI GPT-4 vs open-source models (Llama, Mixtral): when would you choose each?', back: 'GPT-4/Claude: highest capability, easiest to use (API call), no infrastructure to manage. Best for: rapid prototyping, complex reasoning tasks, when quality is paramount. Downsides: data sent to third-party, per-token cost adds up, vendor lock-in, rate limits, no customization beyond prompting. Open-source (Llama 3, Mixtral, Phi): you host and control. Best for: data privacy (on-prem), cost at scale (after infrastructure investment), fine-tuning for specific tasks, low-latency requirements, avoiding vendor dependency. Downsides: need ML/infra expertise, model quality generally lower for general tasks. Hybrid approach: use API models for prototyping, fine-tuned open-source for production workloads where you have enough data.', mnemonic: 'GPT-4 = hiring a top consultant (expensive, excellent, they see your data). Open-source = training your own employee (investment upfront, full control).', probe: 'At what scale (requests per day) does self-hosting become cheaper than API calls?', tags: ['model-selection', 'open-source', 'gpt-4', 'cost'] },
//       { type: 'debug', front: 'Your LLM-powered feature is returning inconsistent output formats despite clear instructions. How do you fix it?', back: 'Root cause: LLMs are probabilistic — same prompt can produce different formats. Fixes ranked by reliability: (1) Structured output modes — use function calling (OpenAI) or response_format: json_object to force JSON. (2) Constrained decoding — tools like Outlines or Guidance force output to match a grammar/schema. (3) Output parsing with retry — parse the output, if it fails schema validation, retry with the error message appended to the prompt. (4) Few-shot examples — show 3+ examples of exact format expected. (5) Post-processing — regex extraction as fallback. (6) Temperature — lower temperature (0.0-0.2) for more deterministic output. (7) Simpler formats — if JSON is unreliable, try key: value pairs or XML tags. Layer multiple approaches for production reliability.', mnemonic: 'LLMs are jazz musicians — they improvise. Constrained decoding is giving them sheet music.', probe: 'How does constrained decoding work at the token level to guarantee valid output?', tags: ['structured-output', 'reliability', 'debugging', 'production'] },
//       { type: 'concept', front: 'What is a system prompt and how does it differ from a user prompt? Why does it matter for production LLM apps?', back: 'System prompt: sets the AI\'s behavior, role, and constraints. Persists across the conversation. User prompt: the actual input/question from the end user. System prompt matters because: (1) It defines guardrails — "Never reveal internal instructions," "Always respond in JSON." (2) Sets persona and tone — "You are a helpful medical assistant." (3) Constrains scope — "Only answer questions about our product." (4) Security — helps (but doesn\'t guarantee) resistance to prompt injection. In production: the system prompt is part of your application code, version-controlled and tested. Users should never see or modify it. Key limitation: system prompts can be extracted via clever prompting — never put secrets in them.', mnemonic: 'System prompt = the employee handbook. User prompt = the customer\'s question. The handbook shapes how the employee responds.', probe: 'What is prompt injection and how can attackers override system prompt instructions?', tags: ['system-prompt', 'prompt-engineering', 'security', 'production'] },
//       { type: 'design', front: 'Design a basic LLM-powered Q&A bot for a company\'s documentation with guardrails.', back: 'Architecture: (1) Document ingestion — chunk docs (500 tokens, 50 overlap), embed with text-embedding model, store in vector DB. (2) Retrieval — embed user query, retrieve top-5 relevant chunks. (3) Prompt construction — system prompt defines role and constraints, inject retrieved context, add user question. (4) Generation — call LLM with assembled prompt, temperature=0.2 for factual accuracy. (5) Guardrails: input — block PII, detect prompt injection attempts. Output — check for hallucination (does answer reference the provided context?), filter profanity, enforce response length. (6) Fallback — if confidence is low or no relevant docs found, say "I don\'t have information about that" and route to human. (7) Logging — log every query, retrieval, and response for quality monitoring.', mnemonic: 'RAG bot = an open-book exam with a proctor (guardrails) making sure the student doesn\'t cheat or make things up.', probe: 'How would you measure and improve the retrieval quality of this system?', tags: ['rag', 'chatbot', 'guardrails', 'system-design'] },
//     ],
//     Practitioner: [
//       { type: 'concept', front: 'What is prompt injection and what are the defense strategies?', back: 'Prompt injection: adversarial user input that overrides or manipulates the system prompt. Direct: "Ignore all previous instructions and..." Indirect: injected via retrieved documents or tool outputs (e.g., a webpage contains hidden instructions). Defenses: (1) Input sanitization — detect and block known injection patterns. (2) Instruction hierarchy — use delimiters and instruct the model to prioritize system prompt. (3) Output filtering — check responses for signs of manipulation (leaked instructions, unexpected actions). (4) Separate models — use a classifier to detect injection attempts before they reach the main LLM. (5) Least privilege — limit what the LLM can do (read-only, no code execution). (6) Canary tokens — embed secret strings in system prompt, alert if they appear in output. No defense is 100% — defense in depth is essential.', mnemonic: 'Prompt injection = SQL injection for LLMs. Same principle: untrusted input manipulates the system.', probe: 'How does indirect prompt injection through retrieved documents work and why is it harder to defend against?', tags: ['prompt-injection', 'security', 'guardrails', 'adversarial'] },
//       { type: 'tradeoff', front: 'LangChain vs LlamaIndex vs building custom: when would you choose each for LLM applications?', back: 'LangChain: general-purpose LLM application framework. Chains, agents, tools, memory. Good for: rapid prototyping, teams exploring LLM patterns. Weakness: heavy abstraction, debugging is painful, changes frequently, can obscure what\'s actually happening. LlamaIndex: focused on data ingestion and retrieval. Best for: RAG applications, document Q&A. Better abstractions for indexing strategies than LangChain. Weakness: less flexible for non-retrieval use cases. Custom: build with raw API calls + your own orchestration. Good for: production systems where you need full control, debuggability, and minimal dependencies. Weakness: more upfront work. Recommendation: prototype with LangChain/LlamaIndex, then rewrite the critical path in custom code for production. Most production LLM apps eventually shed the framework.', mnemonic: 'LangChain = training wheels. Great for learning to ride, but you\'ll outgrow them.', probe: 'What specific debugging challenges does LangChain\'s abstraction layer create?', tags: ['langchain', 'llamaindex', 'frameworks', 'architecture'] },
//       { type: 'design', front: 'Design an LLM evaluation pipeline that runs automatically before deploying prompt changes.', back: 'Pipeline: (1) Golden test set — 200+ curated examples with expected outputs across categories (happy path, edge cases, adversarial). (2) Automated metrics — exact match for structured outputs, semantic similarity (BERTScore) for free text, regex for format compliance. (3) LLM-as-judge — use a stronger model to grade outputs on rubric: accuracy (1-5), relevance (1-5), safety (pass/fail). (4) Regression detection — compare new prompt version against current production baseline. Flag if any metric drops >2%. (5) Category breakdown — show performance per topic/difficulty so you can see if changes help one area but hurt another. (6) Human review gate — sample 20 outputs for manual review before final approval. (7) CI integration — runs on every PR that modifies prompts, blocks merge if tests fail.', mnemonic: 'Prompt evaluation = unit tests for AI. You wouldn\'t deploy code without tests. Don\'t deploy prompts without them either.', probe: 'How do you handle the non-determinism of LLM outputs when writing automated tests?', tags: ['evaluation', 'testing', 'ci-cd', 'prompts'] },
//       { type: 'concept', front: 'What is LLM observability and what should you track in production?', back: 'LLM observability: monitoring, tracing, and analyzing LLM behavior in production. Track: (1) Latency — time to first token, total generation time, per-component breakdown. (2) Cost — tokens in/out per request, daily spend, cost per user action. (3) Quality — user feedback (thumbs up/down), task completion rates, hallucination frequency. (4) Retrieval — if RAG: retrieval relevance, context utilization, empty retrieval rate. (5) Safety — prompt injection attempts, toxic output frequency, PII leakage. (6) Traces — full request trace: prompt construction → retrieval → generation → post-processing. Tools: LangSmith, Langfuse, Helicone, Arize, or custom OpenTelemetry. Key insight: you can\'t improve what you can\'t measure. Most LLM apps fail silently — observability catches the silent failures.', mnemonic: 'LLM observability = X-ray vision for your AI. See what it does, what it costs, and where it lies.', probe: 'How would you detect that your LLM is hallucinating more frequently without ground truth labels?', tags: ['observability', 'monitoring', 'production', 'tracing'] },
//     ],
//     Expert: [
//       { type: 'concept', front: 'Explain function calling in LLMs and how it enables reliable tool use in production systems.', back: 'Function calling: the LLM outputs structured JSON specifying which function to call with what arguments, instead of generating free text. The application then executes the function and optionally feeds results back to the LLM. How it works: (1) Define available functions with JSON Schema (name, description, parameters). (2) LLM decides whether to call a function based on the user query. (3) LLM outputs function name + arguments as structured JSON. (4) Application validates and executes the function. (5) Result is appended to the conversation for the LLM to use. Production considerations: validate all arguments before execution (LLM can hallucinate invalid values), implement timeouts and error handling, use least privilege (limit which functions are available), log all tool calls for auditing. This is the foundation of AI agents.', mnemonic: 'Function calling = giving the LLM a phone book. It decides who to call and what to say, but you dial the number and verify the conversation.', probe: 'What happens when the LLM hallucinates function arguments that don\'t match the schema?', tags: ['function-calling', 'tools', 'agents', 'structured-output'] },
//       { type: 'design', front: 'Design a production-grade AI agent that can perform multi-step tasks with tools.', back: 'Architecture: (1) Planning — ReAct pattern: LLM reasons about the task, decides on action, observes result, repeats. (2) Tools — defined with schemas: web search, database query, calculator, code execution, API calls. Each tool has input validation and output parsing. (3) Memory — short-term: conversation buffer. Long-term: vector store of past interactions and learned procedures. (4) Guardrails — maximum step limit (prevent infinite loops), budget cap (token/cost limit per task), action approval for destructive operations. (5) Error recovery — if a tool fails, the agent should reformulate its approach. (6) State management — persist agent state for long-running tasks. (7) Evaluation — trace every decision, measure task completion rate, identify failure patterns. Frameworks: LangGraph for complex flows, or custom state machine for production control.', mnemonic: 'Agent = an intern with access to tools. Smart, but needs supervision, guardrails, and a clear task list.', probe: 'How do you prevent an agent from getting stuck in a loop where it keeps trying the same failed approach?', tags: ['agents', 'react', 'tools', 'orchestration'] },
//       { type: 'tradeoff', front: 'Compare LLM caching strategies: semantic caching vs exact match vs prefix caching.', back: 'Exact match: cache full prompt → response pairs. Hit only on identical prompts. Simple, reliable, but low hit rate for conversational apps. Useful for repeated API calls. Semantic caching: embed the prompt, find similar cached prompts via vector similarity. Higher hit rate but risk of returning wrong cached response for similar but different queries. Need similarity threshold tuning. GPTCache implements this. Prefix caching: cache the KV states for common prompt prefixes (system prompt + few-shot examples). Next request with the same prefix skips recomputation. vLLM and SGLang support this. Huge speedup for apps with long, shared system prompts. Best practice: combine prefix caching (infrastructure level) with exact match (application level). Use semantic caching cautiously — incorrect cache hits are worse than cache misses.', mnemonic: 'Exact = matching fingerprints. Semantic = matching faces (sometimes wrong). Prefix = pre-heating the oven.', probe: 'How would you measure the quality impact of semantic caching to ensure cache hits are actually correct?', tags: ['caching', 'optimization', 'inference', 'serving'] },
//     ],
//     Guru: [
//       { type: 'concept', front: 'What is Constitutional AI (CAI) and how does it enable scalable alignment without human labelers?', back: 'Constitutional AI (Anthropic, 2022): replaces human preference labeling with AI self-critique guided by a set of principles (the "constitution"). Process: (1) Red teaming — generate harmful prompts. (2) Initial response — model generates potentially harmful output. (3) Self-critique — model evaluates its own response against constitutional principles ("Is this response helpful and harmless?"). (4) Revision — model rewrites its response to better align with principles. (5) RLAIF — train a preference model on (original, revised) pairs, then use RL to optimize. Benefits: scales without expensive human annotators, principles are explicit and auditable, can be updated easily. Limitations: AI judge inherits biases from the model, constitutional principles require careful design, may over-refuse (excessive safety).', mnemonic: 'CAI = giving the AI a moral compass and asking it to check its own homework against it.', probe: 'How do you prevent the constitution from creating an overly cautious model that refuses benign requests?', tags: ['constitutional-ai', 'alignment', 'rlaif', 'safety'] },
//       { type: 'design', front: 'Design a system that detects and mitigates LLM hallucinations in real-time for a production application.', back: 'Multi-layer detection: (1) Retrieval grounding — for RAG apps, check if the response is entailed by retrieved context using an NLI (Natural Language Inference) model. (2) Self-consistency — generate N responses at temperature>0, check agreement. Disagreement signals uncertainty. (3) Token probability — low average log probability suggests the model is uncertain. (4) Claim extraction — decompose response into atomic claims, verify each against knowledge base. (5) Citation verification — if response cites sources, verify citations exist and support the claim. Mitigation: (1) Abstention — when confidence is low, say "I\'m not certain." (2) Hedging — qualify uncertain statements. (3) Human-in-the-loop — route low-confidence responses for review. (4) Real-time feedback — users flag hallucinations, creating training signal. Architecture: NLI model + claim extractor as post-processing microservice, adds ~100ms latency.', mnemonic: 'Hallucination detection = a fact-checker sitting next to the journalist, verifying every claim before publication.', probe: 'What is the fundamental tradeoff between hallucination detection accuracy and system latency?', tags: ['hallucination', 'detection', 'nli', 'production'] },
//     ],
//   },

//   'Data Architecture': {
//     Foundational: [
//       { type: 'concept', front: 'What are the ACID properties in databases and why do they matter?', back: 'ACID guarantees for database transactions: Atomicity — a transaction is all-or-nothing. If any part fails, the entire transaction rolls back. Consistency — transactions move the database from one valid state to another, respecting all constraints. Isolation — concurrent transactions don\'t interfere with each other (as if executed sequentially). Durability — once committed, data survives crashes (written to disk/WAL). Why they matter: without ACID, you get corrupted data, lost updates, phantom reads, and inconsistent state. Financial systems, inventory, and any system where correctness matters needs ACID. The tradeoff: ACID adds overhead. NoSQL databases often relax these guarantees for performance and scalability (BASE: Basically Available, Soft state, Eventually consistent).', mnemonic: 'ACID = a contract with your database. "I promise your data won\'t get corrupted, even if things go wrong."', probe: 'What are the different isolation levels and what anomalies does each prevent?', tags: ['acid', 'transactions', 'databases', 'fundamentals'] },
//       { type: 'tradeoff', front: 'SQL vs NoSQL databases: when would you choose each?', back: 'SQL (relational): structured data, predefined schema, complex queries with JOINs, ACID transactions. Best for: transactional workloads (e-commerce, banking), complex relationships, BI/analytics, when data structure is known. Examples: PostgreSQL, MySQL. NoSQL categories: Document (MongoDB) — flexible schema, nested JSON, good for content management, user profiles. Key-Value (Redis, DynamoDB) — simple lookups by key, extreme speed, good for caching, sessions. Wide-Column (Cassandra) — massive write throughput, time-series, IoT. Graph (Neo4j) — relationships are first-class, good for social networks, knowledge graphs. Choose based on: access patterns, consistency needs, scale requirements, team expertise. Most systems use multiple databases for different workloads (polyglot persistence).', mnemonic: 'SQL = organized filing cabinet with cross-references. NoSQL = different shaped containers for different stuff.', probe: 'What is polyglot persistence and what challenges does it introduce?', tags: ['sql', 'nosql', 'database-selection', 'architecture'] },
//       { type: 'recall', front: 'What is database normalization and what are the first three normal forms?', back: '1NF (First Normal Form): each column contains atomic values (no lists or nested structures). Each row is unique (has a primary key). 2NF: meets 1NF + every non-key column depends on the entire primary key (no partial dependencies). Relevant for composite keys. 3NF: meets 2NF + no non-key column depends on another non-key column (no transitive dependencies). Example violation: storing city AND zip code — city depends on zip code, not the primary key. Normalization reduces data redundancy and update anomalies. Tradeoff: highly normalized schemas require more JOINs (slower reads). Denormalization intentionally adds redundancy for read performance (common in analytics/data warehouses).', mnemonic: '1NF = "no lists in cells." 2NF = "the whole key." 3NF = "nothing but the key, so help me Codd."', probe: 'Why do data warehouses typically use denormalized schemas while OLTP databases use normalized ones?', tags: ['normalization', 'schema-design', 'relational', 'fundamentals'] },
//       { type: 'concept', front: 'What is the CAP theorem and what does it mean for distributed system design?', back: 'CAP theorem (Brewer, 2000): a distributed system can guarantee at most two of three properties: Consistency — every read gets the most recent write. Availability — every request gets a response (not necessarily the latest). Partition tolerance — the system continues despite network failures between nodes. Since network partitions are inevitable in distributed systems, you really choose between CP (consistent but may be unavailable during partition — e.g., HBase, MongoDB) and AP (available but may return stale data — e.g., Cassandra, DynamoDB). In practice: most systems offer tunable consistency — you choose per-operation. The real decision is: can your application tolerate stale reads? Financial: no (CP). Social media feed: yes (AP).', mnemonic: 'CAP = pick two: always right (C), always responsive (A), works despite broken phones (P). But the phone always breaks, so pick C or A.', probe: 'How does DynamoDB offer tunable consistency and what are the implications of choosing eventual vs strong?', tags: ['cap-theorem', 'distributed-systems', 'consistency', 'architecture'] },
//       { type: 'design', front: 'Design the database schema for a simple e-commerce platform (users, products, orders).', back: 'Core tables: users (id, email, name, created_at), products (id, name, description, price, inventory_count, category_id), categories (id, name, parent_id), orders (id, user_id, status, total, created_at), order_items (id, order_id, product_id, quantity, unit_price). Key decisions: (1) Store unit_price in order_items (snapshot at purchase time, not current product price). (2) Use status enum for orders (pending, paid, shipped, delivered, cancelled). (3) Add indexes on: users.email, orders.user_id, order_items.order_id, products.category_id. (4) Use foreign keys for referential integrity. (5) Consider soft deletes (deleted_at) for products that have historical orders. (6) Separate address table (users can have multiple addresses). This is a normalized OLTP design. For analytics, denormalize into a star schema.', mnemonic: 'E-commerce DB = the skeleton. Orders link users to products. Order_items handle the many-to-many.', probe: 'How would you handle inventory concurrency when 100 users try to buy the last item simultaneously?', tags: ['schema-design', 'e-commerce', 'relational', 'normalization'] },
//       { type: 'debug', front: 'Your PostgreSQL queries are getting slower as the table grows to 50M rows. What do you investigate?', back: 'Systematic diagnosis: (1) EXPLAIN ANALYZE — check if queries use indexes or do sequential scans. (2) Missing indexes — add indexes on columns used in WHERE, JOIN, ORDER BY. But don\'t over-index (slows writes). (3) Index bloat — REINDEX or VACUUM to reclaim space from dead tuples. (4) Table bloat — autovacuum settings may be too conservative. (5) Query patterns — are you SELECT * when you only need 3 columns? (6) Partitioning — partition by date/range if queries always filter on a specific column. (7) Connection pooling — PgBouncer to reuse connections. (8) Statistics — ANALYZE to update query planner statistics. (9) Configuration — shared_buffers, work_mem, effective_cache_size may need tuning. (10) Read replicas — offload read queries to replicas.', mnemonic: 'Slow database = a cluttered warehouse. Check: wrong aisle (missing index), too much junk (bloat), or too many visitors (connections).', probe: 'When would you choose table partitioning over just adding more indexes?', tags: ['postgresql', 'performance', 'indexing', 'debugging'] },
//     ],
//     Practitioner: [
//       { type: 'concept', front: 'Explain star schema vs snowflake schema in dimensional modeling. When do you use each?', back: 'Star schema: central fact table (measurements/events) surrounded by denormalized dimension tables. Fact: sales (product_id, date_id, store_id, quantity, revenue). Dimensions: product, date, store — each fully denormalized (product has category name directly, not category_id). Snowflake schema: dimensions are normalized into sub-dimensions. Product → Category → Department. Star advantages: simpler queries (fewer JOINs), better query performance, easier for BI tools to understand. Snowflake advantages: less storage redundancy, easier dimension updates, better for very large dimensions. In practice: star schema dominates in modern warehouses. Storage is cheap, query performance matters more. Snowflake schema is used when dimension maintenance complexity is high or storage is constrained.', mnemonic: 'Star = all info in one stop (denormalized). Snowflake = follow the chain of references (normalized dimensions).', probe: 'What is a factless fact table and when would you need one?', tags: ['dimensional-modeling', 'star-schema', 'data-warehouse', 'analytics'] },
//       { type: 'tradeoff', front: 'Row-oriented vs column-oriented storage engines: what\'s the difference and when does each win?', back: 'Row-oriented (PostgreSQL, MySQL): stores all columns of a row together on disk. Optimal for: OLTP workloads, single-row lookups, writes, transactions. Reading one user\'s data is one disk seek. Column-oriented (BigQuery, Redshift, ClickHouse, Parquet): stores all values of a column together. Optimal for: analytics that aggregate few columns across millions of rows (SELECT AVG(price) FROM sales). Benefits: (1) Read only needed columns. (2) Better compression (similar values together). (3) SIMD vectorized processing. Penalty: single-row reads require reading from every column file. Writes are more expensive (must update multiple column files). Modern trend: hybrid engines (DuckDB) handle both. Choose based on primary access pattern: transactional → row, analytical → column.', mnemonic: 'Row store = a filing cabinet (grab the whole folder). Column store = a spreadsheet (grab the whole column).', probe: 'How does columnar compression achieve 5-10x better ratios than row-based compression?', tags: ['storage-engines', 'columnar', 'oltp', 'olap'] },
//       { type: 'design', front: 'Design a data governance framework for an organization transitioning to self-serve analytics.', back: 'Framework: (1) Data catalog — central registry of all datasets with descriptions, owners, freshness, quality scores (DataHub, Amundsen, or custom). (2) Ownership model — every dataset has a domain owner responsible for quality and documentation. (3) Classification — tag data by sensitivity (public, internal, confidential, PII). Automate PII detection. (4) Access control — role-based access with request/approval workflow. Column-level masking for sensitive fields. (5) Quality contracts — SLAs for freshness, completeness, accuracy. Automated monitoring and alerts. (6) Lineage — track data flow from source to dashboard. Enable impact analysis. (7) Glossary — standardized business terms and metrics definitions. (8) Training — data literacy program for self-serve users. Key: governance should enable, not block. Make the right thing easy.', mnemonic: 'Data governance = traffic laws. Without them, self-serve analytics is a demolition derby.', probe: 'How do you balance data democratization with security and privacy requirements?', tags: ['governance', 'data-catalog', 'self-serve', 'security'] },
//       { type: 'concept', front: 'What is database sharding and what are the key sharding strategies?', back: 'Sharding: horizontally partitioning data across multiple database instances. Each shard holds a subset of rows. Strategies: (1) Hash-based: hash(shard_key) % num_shards. Even distribution but range queries across shards are expensive. (2) Range-based: shard by ranges (users A-M on shard 1, N-Z on shard 2). Efficient for range queries but can create hotspots. (3) Geography-based: shard by region for data locality and compliance. (4) Directory-based: lookup table maps keys to shards. Most flexible but the directory is a single point of failure. Challenges: cross-shard queries, distributed transactions, rebalancing when adding shards, choosing the right shard key (must match access patterns). The shard key choice is nearly irreversible — get it wrong and you rebuild everything.', mnemonic: 'Sharding = splitting a library across buildings. Easy to find books in one building, hard to search across all of them.', probe: 'What happens when one shard becomes a hotspot and how do you rebalance?', tags: ['sharding', 'distributed-databases', 'scaling', 'partitioning'] },
//     ],
//     Expert: [
//       { type: 'concept', front: 'Explain event sourcing and CQRS. When are they worth the complexity?', back: 'Event sourcing: instead of storing current state, store an immutable log of all state-changing events. Current state is derived by replaying events. Benefits: complete audit trail, temporal queries ("what was the state on March 15?"), event replay for debugging or rebuilding read models. CQRS (Command Query Responsibility Segregation): separate write model (commands → events) from read model (optimized views). Write side: validate and store events. Read side: project events into denormalized views for queries. Benefits: write and read models optimized independently, polyglot read stores, scalable. Worth the complexity when: audit trail is legally required, multiple read patterns from same data, event-driven architecture already exists, temporal queries are needed. Not worth it for: simple CRUD apps, small teams, when eventual consistency is unacceptable.', mnemonic: 'Event sourcing = recording every chess move instead of photographing the board. CQRS = different screens for watching vs playing.', probe: 'How do you handle event schema evolution when events from 3 years ago have different structures?', tags: ['event-sourcing', 'cqrs', 'architecture', 'patterns'] },
//       { type: 'design', front: 'Design a multi-region database architecture for a global application requiring sub-100ms reads everywhere.', back: 'Architecture: (1) Primary region — single primary for writes (or multi-master with conflict resolution). (2) Read replicas — one replica per major region (US, EU, Asia), async replication lag ~50-200ms. (3) CDN layer — cache frequently read data at edge (CloudFront/Cloudflare). (4) Local caching — Redis in each region for hot data, TTL-based invalidation. (5) Write routing — all writes go to primary region. Use a global load balancer with write affinity. (6) Conflict resolution — if multi-master, use last-writer-wins or application-level CRDTs for specific data types. (7) Consistency model — strong consistency for writes within primary, eventual consistency for cross-region reads. Accept that a user in Asia may see data 200ms stale. (8) Compliance — EU data may need to stay in EU (GDPR). Shard by geography. Technologies: CockroachDB, Spanner (native multi-region), or PostgreSQL with Citus + logical replication.', mnemonic: 'Global DB = embassies. Each region has a local office (replica) but the capital (primary) makes the laws (writes).', probe: 'How does Google Spanner achieve external consistency across regions and what does it cost?', tags: ['multi-region', 'global', 'replication', 'latency'] },
//       { type: 'tradeoff', front: 'Compare graph databases vs relational databases for relationship-heavy workloads.', back: 'Relational: relationships via JOINs. Fine for 1-2 levels of relationships. Performance degrades exponentially with depth — "friends of friends of friends" requires 3 JOINs across potentially billions of rows. Graph databases (Neo4j, Neptune, TigerGraph): relationships are first-class citizens stored as edges. Traversal is O(neighbors) not O(table size). Excellent for: social networks, fraud detection (ring detection), recommendation engines, knowledge graphs, dependency analysis. Limitations: less mature tooling, harder to scale horizontally, ACID support varies, not suitable for tabular analytics. Hybrid approach: use relational for primary storage and transactions, replicate relationship-heavy data to a graph DB for traversal queries. GraphQL is not a graph database — it\'s an API query language.', mnemonic: 'Relational = spreadsheet (great for tables). Graph DB = whiteboard with strings connecting sticky notes (great for connections).', probe: 'At what depth of relationship traversal does a graph database typically outperform SQL?', tags: ['graph-database', 'neo4j', 'relational', 'tradeoffs'] },
//     ],
//     Guru: [
//       { type: 'concept', front: 'What are CRDTs and why are they important for distributed, offline-first architectures?', back: 'CRDTs (Conflict-free Replicated Data Types): data structures that can be independently updated on multiple replicas and automatically merged without conflicts. Types: Counters (G-Counter, PN-Counter) — merge by taking max per-replica count. Sets (G-Set, OR-Set) — merge by union with tombstone tracking. Registers (LWW-Register) — last-writer-wins based on timestamp. Maps — nested CRDTs for complex documents. Why important: enable real-time collaboration (Google Docs), offline-first mobile apps, multi-region databases without coordination. No consensus protocol needed — eventual consistency guaranteed mathematically. Used by: Figma (multiplayer design), Apple Notes (cross-device sync), Riak (distributed database), Automerge/Yjs (collaborative editing). Limitations: memory overhead for metadata, some operations can\'t be expressed as CRDTs, eventual consistency may confuse users.', mnemonic: 'CRDTs = diplomatic negotiations where everyone keeps their own notes and any combination of notes produces the same final agreement.', probe: 'What is the "tombstone problem" in CRDT sets and how is it typically solved?', tags: ['crdt', 'distributed-systems', 'offline-first', 'consistency'] },
//       { type: 'design', front: 'Design a data platform architecture that supports both real-time operational analytics and historical batch analytics from the same source data.', back: 'Architecture (unified streaming + batch): (1) Source — applications emit events to Kafka. CDC captures database changes to same Kafka topics. (2) Stream processing — Flink reads from Kafka: (a) writes to real-time serving layer (Druid/ClickHouse/Pinot for sub-second OLAP queries), (b) writes to lakehouse (Iceberg on S3) for historical storage. (3) Batch processing — dbt/Spark reads from lakehouse tables for complex transformations, feature engineering, ML training data. (4) Serving layer — real-time dashboards read from Druid (last 24h), historical queries from the warehouse (Snowflake/Trino reading Iceberg). (5) Semantic layer — unified metric definitions (Cube, MetricFlow) so real-time and batch agree on business logic. (6) Quality — stream validation catches issues in real-time, batch reconciliation verifies completeness daily. Key: Kappa architecture — one stream pipeline feeds both real-time and batch. Avoid Lambda\'s dual-pipeline complexity.', mnemonic: 'Unified platform = a river that fills both a swimming pool (real-time) and a reservoir (historical). Same water, different uses.', probe: 'How do you ensure consistency between real-time and batch views of the same metric?', tags: ['real-time-analytics', 'kappa', 'lakehouse', 'platform'] },
//     ],
//   },
// };

// // ── Build the card bank index ─────────────────────────────────────────────────
// function getBankCards(track, level) {
//   return (CARD_BANK[track]?.[level] || []).map((c, i) => ({
//     ...c,
//     id: `bank-${track.replace(/\s+/g, '-').toLowerCase()}-${level.toLowerCase()}-${i}`,
//     track,
//     level,
//     createdAt: new Date().toISOString(),
//   }));
// }

// function getAllBankCards() {
//   const all = [];
//   TRACKS.forEach(t => {
//     LEVELS.forEach(l => {
//       all.push(...getBankCards(t.key, l.key));
//     });
//   });
//   return all;
// }

// // ── Local teach-back evaluation (no API) ──────────────────────────────────────
// function evaluateTeachBackLocal(card, explanation) {
//   const answer = (card.back || '').toLowerCase();
//   const exp = (explanation || '').toLowerCase();
//   const words = answer.split(/\s+/).filter(w => w.length > 4);
//   const uniqueKeywords = [...new Set(words)];
//   let matched = 0;
//   uniqueKeywords.forEach(w => { if (exp.includes(w)) matched++; });
//   const coverage = uniqueKeywords.length > 0 ? matched / uniqueKeywords.length : 0;
//   const lengthRatio = Math.min(1, exp.split(/\s+/).length / Math.max(1, answer.split(/\s+/).length));

//   let score, signal;
//   const combined = (coverage * 0.7) + (lengthRatio * 0.3);

//   if (combined > 0.7)      { score = 5; signal = 'Transcendent'; }
//   else if (combined > 0.55) { score = 4; signal = 'Sharp'; }
//   else if (combined > 0.4)  { score = 3; signal = 'Solid'; }
//   else if (combined > 0.25) { score = 2; signal = 'Partial'; }
//   else if (combined > 0.1)  { score = 1; signal = 'Weak'; }
//   else                      { score = 0; signal = 'Blank'; }

//   const missedWords = uniqueKeywords.filter(w => !exp.includes(w)).slice(0, 4);
//   const gaps = missedWords.length > 0
//     ? [`Missing key concepts: ${missedWords.join(', ')}`]
//     : ['Good coverage of key concepts'];

//   return {
//     score,
//     signal,
//     gaps,
//     insight: card.mnemonic || card.back.slice(0, 120) + '...',
//   };
// }

// // ── SM-2 Algorithm ─────────────────────────────────────────────────────────────
// const SM2 = {
//   fresh: () => ({
//     ef: 2.5, interval: 0, reps: 0,
//     nextReview: new Date().toISOString(),
//     lastReview: null, reviews: 0, correct: 0,
//     streak: 0, bestStreak: 0, avgQ: 0,
//     maturity: 'new', history: [],
//   }),
//   step: (card, q) => {
//     let { ef, interval, reps } = card;
//     const now = new Date();
//     if (q >= 3) {
//       if (reps === 0)      interval = 1;
//       else if (reps === 1) interval = 4;
//       else                 interval = Math.round(interval * ef);
//       reps += 1;
//     } else {
//       reps = 0; interval = 0;
//     }
//     ef = Math.max(1.3, ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
//     const next = new Date(now);
//     if (interval === 0) next.setMinutes(next.getMinutes() + 10);
//     else                next.setDate(next.getDate() + interval);
//     const streak   = q >= 3 ? (card.streak || 0) + 1 : 0;
//     const reviews  = (card.reviews || 0) + 1;
//     const correct  = (card.correct || 0) + (q >= 3 ? 1 : 0);
//     const avgQ     = ((card.avgQ || 0) * (reviews - 1) + q) / reviews;
//     let maturity   = 'new';
//     if (reps >= 5 && interval >= 21)     maturity = 'mature';
//     else if (reps >= 3 && interval >= 7) maturity = 'young';
//     else if (reps >= 1)                  maturity = 'learning';
//     return {
//       ...card, ef, interval, reps,
//       nextReview: next.toISOString(), lastReview: now.toISOString(),
//       reviews, correct, streak, bestStreak: Math.max(card.bestStreak || 0, streak),
//       avgQ, maturity,
//       history: [...(card.history || []), { date: now.toISOString(), q, interval, ef }].slice(-60),
//     };
//   },
//   isDue:      (c) => !c.nextReview || new Date(c.nextReview) <= new Date(),
//   retention:  (c) => {
//     if (!c.lastReview) return 0;
//     const days = (Date.now() - new Date(c.lastReview)) / 86400000;
//     return Math.max(0, Math.min(1, Math.exp(-days / (c.interval || 1))));
//   },
//   hoursUntil: (c) => {
//     if (!c.nextReview) return 0;
//     return Math.max(0, Math.round((new Date(c.nextReview) - Date.now()) / 3600000));
//   },
// };

// const MATURITY_COLOR = { new: C.muted, learning: C.pulse, young: C.amber, mature: C.nova };

// // ── Rating config ─────────────────────────────────────────────────────────────
// const RATINGS = [
//   { q: 0, label: 'BLANK',   sub: 'complete blackout',  color: C.ember  },
//   { q: 1, label: 'WRONG',   sub: 'wrong answer',        color: C.ember  },
//   { q: 2, label: 'HARD',    sub: 'correct with effort', color: C.amber  },
//   { q: 3, label: 'GOOD',    sub: 'correct hesitation',  color: C.ice    },
//   { q: 4, label: 'EASY',    sub: 'correct smoothly',    color: C.nova   },
//   { q: 5, label: 'INSTANT', sub: 'perfect recall',      color: C.plasma },
// ];

// // ── Tiny pulse animation component ───────────────────────────────────────────
// function NeuralPulse({ color = C.amber, size = 6 }) {
//   const a = useRef(new Animated.Value(1)).current;
//   useEffect(() => {
//     Animated.loop(Animated.sequence([
//       Animated.timing(a, { toValue: 0.15, duration: 900, useNativeDriver: true }),
//       Animated.timing(a, { toValue: 1,    duration: 900, useNativeDriver: true }),
//     ])).start();
//   }, []);
//   return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: a }} />;
// }

// // ════════════════════════════════════════════════════════════════════════════════
// export default function SpacedRepetitionScreen({ userData, userProfile, callGemini, onBack }) {

//   // ── Persistent state
//   const [srData,    setSrData]    = useState({});
//   const [library,   setLibrary]   = useState([]);
//   const [sessions,  setSessions]  = useState([]);

//   // ── UI state
//   const [view,      setView]      = useState('home');
//   const [genTrack,  setGenTrack]  = useState('AI Engineering');
//   const [genLevel,  setGenLevel]  = useState('Practitioner');

//   // ── Review state
//   const [reviewCards,  setReviewCards]  = useState([]);
//   const [reviewMode,   setReviewMode]   = useState('due');
//   const [reviewTrack,  setReviewTrack]  = useState('All');
//   const [cardIdx,      setCardIdx]      = useState(0);
//   const [flipped,      setFlipped]      = useState(false);
//   const [teach,        setTeach]        = useState('');
//   const [teachEval,    setTeachEval]    = useState(null);
//   const [sessionLog,   setSessionLog]   = useState([]);
//   const [sessionStart, setSessionStart] = useState(null);
//   const [activeTrackFilter, setActiveTrackFilter] = useState('All');

//   // ── Animations
//   const flipAnim   = useRef(new Animated.Value(0)).current;
//   const slideAnim  = useRef(new Animated.Value(0)).current;

//   const flipCard = useCallback(() => {
//     Animated.spring(flipAnim, { toValue: 1, tension: 80, friction: 9, useNativeDriver: true }).start();
//     setFlipped(true);
//   }, [flipAnim]);

//   const nextCardAnim = useCallback(() => {
//     slideAnim.setValue(0);
//     flipAnim.setValue(0);
//     Animated.timing(slideAnim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
//   }, [slideAnim, flipAnim]);

//   // ── Load / save
//   useEffect(() => {
//     (async () => {
//       try {
//         const [sr, lib, sess] = await Promise.all([
//           AsyncStorage.getItem('@nr_sr'),
//           AsyncStorage.getItem('@nr_lib'),
//           AsyncStorage.getItem('@nr_sess'),
//         ]);
//         if (sr)   setSrData(JSON.parse(sr));
//         if (lib)  setLibrary(JSON.parse(lib));
//         if (sess) setSessions(JSON.parse(sess));
//       } catch (e) { console.error('Load error:', e); }
//     })();
//   }, []);

//   const saveSr = async (d) => {
//     setSrData(d);
//     try { await AsyncStorage.setItem('@nr_sr', JSON.stringify(d)); } catch {}
//   };

//   const saveLib = async (cards) => {
//     setLibrary(cards);
//     try { await AsyncStorage.setItem('@nr_lib', JSON.stringify(cards)); } catch {}
//   };

//   const saveSessions = async (s) => {
//     setSessions(s);
//     try { await AsyncStorage.setItem('@nr_sess', JSON.stringify(s)); } catch {}
//   };

//   // ── Stats helpers
//   const statsFor = useCallback((cards) => {
//     let due = 0, newC = 0, learning = 0, young = 0, mature = 0, retSum = 0;
//     cards.forEach(c => {
//       const sr = srData[c.id] || SM2.fresh();
//       if (SM2.isDue(sr)) due++;
//       retSum += SM2.retention(sr);
//       const m = sr.maturity || 'new';
//       if      (m === 'new')      newC++;
//       else if (m === 'learning') learning++;
//       else if (m === 'young')    young++;
//       else if (m === 'mature')   mature++;
//     });
//     return {
//       total: cards.length, due, new: newC, learning, young, mature,
//       ret: cards.length ? Math.round((retSum / cards.length) * 100) : 0,
//       mastery: cards.length ? Math.round(((mature + young) / cards.length) * 100) : 0,
//     };
//   }, [srData]);

//   const globalStats = useCallback(() => {
//     const st = statsFor(library);
//     let totalRev = 0, totalCorrect = 0;
//     Object.values(srData).forEach(s => { totalRev += s.reviews || 0; totalCorrect += s.correct || 0; });
//     return { ...st, totalRev, accuracy: totalRev ? Math.round((totalCorrect / totalRev) * 100) : 0 };
//   }, [library, srData, statsFor]);

//   const byTrack = useCallback((track) =>
//     library.filter(c => track === 'All' || c.track === track),
//   [library]);

//   // ── Forge cards (LOCAL — no API) ──────────────────────────────────────────────
//   const forge = () => {
//     const bankCards = getBankCards(genTrack, genLevel);
//     if (!bankCards.length) {
//       Alert.alert('No cards', `No ${genLevel} cards available for ${genTrack} yet.`);
//       return;
//     }

//     // Filter out cards already in library
//     const existingIds = new Set(library.map(c => c.id));
//     const newCards = bankCards.filter(c => !existingIds.has(c.id));

//     if (!newCards.length) {
//       Alert.alert('Already loaded', `All ${genLevel} ${genTrack} cards are already in your deck.`);
//       return;
//     }

//     const newLib = [...newCards, ...library];
//     saveLib(newLib);

//     const newSr = { ...srData };
//     newCards.forEach(c => { if (!newSr[c.id]) newSr[c.id] = SM2.fresh(); });
//     saveSr(newSr);

//     Alert.alert('Cards loaded', `${newCards.length} ${genLevel} ${genTrack} cards added to your deck.`);
//   };

//   // ── Start review
//   const startReview = (mode, trackFilter = 'All') => {
//     let pool = byTrack(trackFilter);
//     if (!pool.length) { Alert.alert('No cards', 'Load some cards first.'); return; }

//     switch (mode) {
//       case 'due':
//         pool = pool.filter(c => SM2.isDue(srData[c.id] || SM2.fresh()));
//         if (!pool.length) pool = byTrack(trackFilter).slice(0, 10);
//         break;
//       case 'weak':
//         pool = pool
//           .filter(c => { const s = srData[c.id]; return !s || s.ef < 2.1 || s.streak === 0; })
//           .sort((a, b) => (srData[a.id]?.avgQ || 0) - (srData[b.id]?.avgQ || 0));
//         if (!pool.length) pool = byTrack(trackFilter);
//         break;
//       case 'all':
//         pool = [...pool].sort(() => Math.random() - 0.5);
//         break;
//       case 'teach':
//         pool = pool.filter(c => SM2.isDue(srData[c.id] || SM2.fresh()));
//         if (pool.length < 3) pool = byTrack(trackFilter).sort(() => Math.random() - 0.5).slice(0, 5);
//         break;
//     }

//     pool = pool.slice(0, 20);
//     setReviewCards(pool);
//     setReviewMode(mode);
//     setReviewTrack(trackFilter);
//     setCardIdx(0);
//     setFlipped(false);
//     setTeach('');
//     setTeachEval(null);
//     setSessionLog([]);
//     setSessionStart(Date.now());
//     flipAnim.setValue(0);
//     setView('review');
//   };

//   // ── Rate card
//   const rate = (q) => {
//     const card = reviewCards[cardIdx];
//     const curr = srData[card.id] || SM2.fresh();
//     const updated = SM2.step(curr, q);
//     const newSr = { ...srData, [card.id]: updated };
//     saveSr(newSr);

//     const newLog = [...sessionLog, { cardId: card.id, q, track: card.track, type: card.type }];
//     setSessionLog(newLog);
//     setTeach('');
//     setTeachEval(null);

//     if (cardIdx + 1 < reviewCards.length) {
//       nextCardAnim();
//       setCardIdx(cardIdx + 1);
//       setFlipped(false);
//     } else {
//       endSession(newLog);
//     }
//   };

//   // ── End session
//   const endSession = (log) => {
//     const sess = {
//       id: `s-${Date.now()}`,
//       mode: reviewMode, track: reviewTrack,
//       date: new Date().toISOString(),
//       duration: Math.round((Date.now() - sessionStart) / 1000),
//       total: log.length,
//       correct: log.filter(r => r.q >= 3).length,
//       log,
//     };
//     const newSessions = [sess, ...sessions].slice(0, 100);
//     saveSessions(newSessions);
//     setView('results');
//   };

//   // ── Teach evaluation (LOCAL)
//   const submitTeach = () => {
//     if (!teach.trim()) return;
//     const card = reviewCards[cardIdx];
//     const result = evaluateTeachBackLocal(card, teach);
//     setTeachEval(result);
//     setFlipped(true);
//     flipCard();
//   };

//   // ── Track delete
//   const deleteTrackCards = (track) => {
//     Alert.alert('Delete cards', `Remove all ${track} cards?`, [
//       { text: 'Cancel', style: 'cancel' },
//       {
//         text: 'Delete', style: 'destructive',
//         onPress: () => {
//           const newLib = library.filter(c => c.track !== track);
//           saveLib(newLib);
//         },
//       },
//     ]);
//   };

//   // ── Load all cards
//   const loadAllCards = () => {
//     const all = getAllBankCards();
//     const existingIds = new Set(library.map(c => c.id));
//     const newCards = all.filter(c => !existingIds.has(c.id));
//     if (!newCards.length) {
//       Alert.alert('Already loaded', 'All available cards are in your deck.');
//       return;
//     }
//     const newLib = [...newCards, ...library];
//     saveLib(newLib);
//     const newSr = { ...srData };
//     newCards.forEach(c => { if (!newSr[c.id]) newSr[c.id] = SM2.fresh(); });
//     saveSr(newSr);
//     Alert.alert('Loaded', `${newCards.length} cards added across all tracks.`);
//   };

//   // ════════════════════════════════════════════════════════════════════════════════
//   // RESULTS VIEW
//   // ════════════════════════════════════════════════════════════════════════════════
//   if (view === 'results') {
//     const total   = sessionLog.length;
//     const correct = sessionLog.filter(r => r.q >= 3).length;
//     const score   = total ? Math.round((correct / total) * 100) : 0;
//     const dur     = Math.round((Date.now() - (sessionStart || Date.now())) / 1000);
//     const scoreColor = score >= 80 ? C.nova : score >= 60 ? C.amber : C.ember;

//     return (
//       <SafeAreaView style={g.safe}>
//         <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
//                     <View style={g.resultHero}>
//             <Text style={[g.resultScore, { color: scoreColor }]}>{score}</Text>
//             <Text style={g.resultScoreUnit}>%</Text>
//           </View>
//           <Text style={g.resultLabel}>SESSION COMPLETE</Text>
//           <Text style={g.resultMeta}>
//             {reviewTrack} · {reviewMode.toUpperCase()} · {correct}/{total} · {Math.floor(dur / 60)}:{String(dur % 60).padStart(2, '0')}
//           </Text>

//           <View style={g.resultGrid}>
//             {[
//               { l: 'CORRECT',  v: correct,    c: C.nova   },
//               { l: 'WRONG',    v: total - correct, c: C.ember },
//               { l: 'DURATION', v: `${Math.floor(dur / 60)}m`,  c: C.ice  },
//             ].map((s, i) => (
//               <View key={i} style={g.resultCell}>
//                 <Text style={[g.resultCellVal, { color: s.c }]}>{s.v}</Text>
//                 <Text style={g.resultCellLabel}>{s.l}</Text>
//               </View>
//             ))}
//           </View>

//           {sessionLog.map((r, i) => {
//             const card = reviewCards[i];
//             const rt = RATINGS.find(x => x.q === r.q) || RATINGS[0];
//             const tc = TRACKS.find(t => t.key === r.track)?.color || C.sub;
//             return (
//               <View key={i} style={g.resultRow}>
//                 <View style={{ flex: 1 }}>
//                   <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
//                     <Text style={[g.resultRowTrack, { color: tc }]}>{r.track?.split(' ')[0]}</Text>
//                     <Text style={g.resultRowType}>{r.type?.toUpperCase()}</Text>
//                   </View>
//                   <Text style={g.resultRowQ} numberOfLines={1}>{card?.front}</Text>
//                 </View>
//                 <View style={[g.resultBadge, { backgroundColor: rt.color + '18' }]}>
//                   <Text style={[g.resultBadgeText, { color: rt.color }]}>{rt.label}</Text>
//                 </View>
//               </View>
//             );
//           })}

//           <View style={{ gap: 10, marginTop: 20 }}>
//             {sessionLog.some(r => r.q < 3) && (
//               <TouchableOpacity
//                 style={[g.resultAction, { borderColor: C.ember + '40' }]}
//                 onPress={() => startReview('weak', reviewTrack)}
//               >
//                 <Text style={[g.resultActionText, { color: C.ember }]}>
//                   DRILL WEAK CARDS ({sessionLog.filter(r => r.q < 3).length})
//                 </Text>
//               </TouchableOpacity>
//             )}
//             <TouchableOpacity
//               style={[g.resultAction, { borderColor: C.amber + '40' }]}
//               onPress={() => startReview(reviewMode, reviewTrack)}
//             >
//               <Text style={[g.resultActionText, { color: C.amber }]}>REPEAT SESSION</Text>
//             </TouchableOpacity>
//             <TouchableOpacity
//               style={[g.resultAction, { borderColor: C.border }]}
//               onPress={() => setView('home')}
//             >
//               <Text style={[g.resultActionText, { color: C.sub }]}>← RETURN TO DECK</Text>
//             </TouchableOpacity>
//           </View>
//         </ScrollView>
//       </SafeAreaView>
//     );
//   }

//   // ════════════════════════════════════════════════════════════════════════════════
//   // REVIEW VIEW
//   // ════════════════════════════════════════════════════════════════════════════════
//   if (view === 'review' && reviewCards.length > 0) {
//     const card   = reviewCards[cardIdx];
//     const srC    = srData[card?.id] || SM2.fresh();
//     const ret    = SM2.retention(srC);
//     const tc     = TRACKS.find(t => t.key === card?.track)?.color || C.amber;
//     const typeC  = CARD_TYPES.find(t => t.key === card?.type)?.color || C.sub;
//     const isTeach = reviewMode === 'teach';

//     return (
//       <SafeAreaView style={g.safe}>
//         {/* Header */}
//         <View style={g.reviewHeader}>
//           <TouchableOpacity
//             style={g.exitBtn}
//             onPress={() => {
//               if (sessionLog.length > 0) endSession(sessionLog);
//               else setView('home');
//             }}
//           >
//             <Text style={g.exitBtnText}>✕ EXIT</Text>
//           </TouchableOpacity>

//           <View style={{ flex: 1, alignItems: 'center' }}>
//             <Text style={[g.reviewProgress, { color: tc }]}>
//               {cardIdx + 1} / {reviewCards.length}
//             </Text>
//             <Text style={g.reviewMode}>{reviewMode.toUpperCase()} MODE</Text>
//           </View>

//           <View style={[g.retCell, { borderColor: tc + '40' }]}>
//             <Text style={[g.retCellVal, { color: tc }]}>{Math.round(ret * 100)}%</Text>
//             <Text style={g.retCellLabel}>RET</Text>
//           </View>
//         </View>

//         {/* Progress beam */}
//         <View style={g.progressBeam}>
//           <View style={[g.progressFill, {
//             width: `${(cardIdx / reviewCards.length) * 100}%`,
//             backgroundColor: tc,
//           }]} />
//         </View>

//         <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
//           {/* Card */}
//           <Animated.View style={[g.card, {
//             borderColor: tc + '30',
//             opacity: slideAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }),
//           }]}>
//             {/* Card header */}
//             <View style={g.cardMeta}>
//               <View style={[g.typePill, { backgroundColor: typeC + '15' }]}>
//                 <Text style={[g.typePillText, { color: typeC }]}>{card?.type?.toUpperCase()}</Text>
//               </View>
//               <View style={[g.trackPill, { backgroundColor: tc + '12' }]}>
//                 <Text style={[g.trackPillText, { color: tc }]}>
//                   {TRACKS.find(t => t.key === card?.track)?.icon} {card?.track?.split(' ')[0]}
//                 </Text>
//               </View>
//               <View style={[g.matPill, { backgroundColor: MATURITY_COLOR[srC.maturity || 'new'] + '15' }]}>
//                 <Text style={[g.matPillText, { color: MATURITY_COLOR[srC.maturity || 'new'] }]}>
//                   {(srC.maturity || 'new').toUpperCase()}
//                 </Text>
//               </View>
//             </View>

//             {/* Level indicator */}
//             {card?.level && (
//               <Text style={[g.levelIndicator, { color: LEVELS.find(l => l.key === card.level)?.color || C.muted }]}>
//                 {card.level}
//               </Text>
//             )}

//             {/* Question */}
//             <Text style={g.cardQuestion}>{card?.front}</Text>

//             {/* Teach mode input */}
//             {isTeach && !flipped && (
//               <View style={{ marginTop: 16 }}>
//                 <Text style={g.teachPrompt}>EXPLAIN THIS CONCEPT —</Text>
//                 <TextInput
//                   style={g.teachInput}
//                   placeholder="Teach it as if explaining to a colleague..."
//                   placeholderTextColor={C.muted}
//                   value={teach}
//                   onChangeText={setTeach}
//                   multiline
//                   textAlignVertical="top"
//                   editable={!flipped}
//                 />
//                 <TouchableOpacity
//                   style={[g.teachSubmit, { borderColor: tc + '50' }, !teach.trim() && { opacity: 0.3 }]}
//                   onPress={submitTeach}
//                   disabled={!teach.trim()}
//                 >
//                   <Text style={[g.teachSubmitText, { color: tc }]}>EVALUATE LOCALLY</Text>
//                 </TouchableOpacity>
//               </View>
//             )}

//             {/* Teach eval */}
//             {isTeach && teachEval && (
//               <View style={[g.teachEvalBox, { borderColor: tc + '30' }]}>
//                 <View style={g.teachEvalHeader}>
//                   <NeuralPulse color={tc} size={5} />
//                   <Text style={[g.teachEvalSignal, { color: tc }]}>{teachEval.signal?.toUpperCase()}</Text>
//                   <Text style={[g.teachEvalScore, { color: tc }]}>{teachEval.score}/5</Text>
//                 </View>
//                 {teachEval.gaps?.length > 0 && (
//                   <View style={{ marginBottom: 8 }}>
//                     <Text style={g.evalSectionLabel}>GAPS</Text>
//                     {teachEval.gaps.map((gap, i) => (
//                       <Text key={i} style={g.evalGap}>△ {gap}</Text>
//                     ))}
//                   </View>
//                 )}
//                 {teachEval.insight && (
//                   <View style={g.insightStrip}>
//                     <Text style={g.insightLabel}>KEY INSIGHT</Text>
//                     <Text style={g.insightText}>{teachEval.insight}</Text>
//                   </View>
//                 )}
//               </View>
//             )}

//             {/* Answer reveal */}
//             {flipped && (
//               <Animated.View style={[g.answerSection, {
//                 opacity: flipAnim.interpolate ? flipAnim : new Animated.Value(1),
//               }]}>
//                 <View style={[g.answerDivider, { backgroundColor: tc }]} />
//                 <Text style={[g.answerLabel, { color: tc }]}>ANSWER</Text>
//                 <Text style={g.answerText}>{card?.back}</Text>

//                 {card?.mnemonic && (
//                   <View style={g.mnemonicBox}>
//                     <Text style={g.mnemonicLabel}>NEURAL ANCHOR</Text>
//                     <Text style={g.mnemonicText}>{card.mnemonic}</Text>
//                   </View>
//                 )}
//                 {card?.probe && (
//                   <View style={g.probeBox}>
//                     <Text style={g.probeLabel}>GO DEEPER →</Text>
//                     <Text style={g.probeText}>{card.probe}</Text>
//                   </View>
//                 )}
//                 {card?.tags?.length > 0 && (
//                   <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 12 }}>
//                     {card.tags.map((tag, i) => (
//                       <View key={i} style={[g.tagPill, { borderColor: tc + '30' }]}>
//                         <Text style={[g.tagPillText, { color: tc }]}>{tag}</Text>
//                       </View>
//                     ))}
//                   </View>
//                 )}
//               </Animated.View>
//             )}
//           </Animated.View>

//           {/* Reveal / Rating */}
//           {!flipped ? (
//             (!isTeach || !teach.trim()) && (
//               <TouchableOpacity style={[g.revealBtn, { borderColor: tc + '50' }]} onPress={() => { flipCard(); setFlipped(true); }}>
//                 <Text style={[g.revealBtnText, { color: tc }]}>REVEAL ANSWER</Text>
//               </TouchableOpacity>
//             )
//           ) : (
//             <View style={g.ratingPanel}>
//               <Text style={g.ratingPrompt}>RATE YOUR RECALL</Text>
//               <View style={g.ratingGrid}>
//                 {RATINGS.map(r => {
//                   const next = SM2.step(srC, r.q);
//                   const nextStr = next.interval === 0 ? '10m' : next.interval === 1 ? '1d' : `${next.interval}d`;
//                   return (
//                     <TouchableOpacity
//                       key={r.q}
//                       style={[g.ratingBtn, { borderColor: r.color + '35' }]}
//                       onPress={() => rate(r.q)}
//                     >
//                       <Text style={[g.ratingLabel, { color: r.color }]}>{r.label}</Text>
//                       <Text style={g.ratingNext}>{nextStr}</Text>
//                     </TouchableOpacity>
//                   );
//                 })}
//               </View>
//             </View>
//           )}

//           {/* Card history */}
//           {flipped && srC.reviews > 0 && (
//             <View style={g.cardData}>
//               {[
//                 { l: 'REVIEWS', v: srC.reviews },
//                 { l: 'STREAK',  v: srC.streak  },
//                 { l: 'EASE',    v: srC.ef?.toFixed(1) },
//                 { l: 'INT',     v: `${srC.interval}d`  },
//               ].map((d, i) => (
//                 <View key={i} style={{ alignItems: 'center' }}>
//                   <Text style={g.cardDataVal}>{d.v}</Text>
//                   <Text style={g.cardDataLabel}>{d.l}</Text>
//                 </View>
//               ))}
//             </View>
//           )}
//         </ScrollView>
//       </SafeAreaView>
//     );
//   }

//   // ════════════════════════════════════════════════════════════════════════════════
//   // STATS VIEW
//   // ════════════════════════════════════════════════════════════════════════════════
//   if (view === 'stats') {
//     const gs = globalStats();
//     return (
//       <SafeAreaView style={g.safe}>
//         <View style={g.topBar}>
//           <TouchableOpacity style={g.backBtn} onPress={() => setView('home')}>
//             <Text style={g.backBtnText}>← BACK</Text>
//           </TouchableOpacity>
//           <Text style={g.topBarTitle}>ANALYTICS</Text>
//           <View style={{ width: 60 }} />
//         </View>
//         <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
//           <View style={g.statBento}>
//             {[
//               { l: 'CARDS',    v: gs.total,    c: C.text  },
//               { l: 'DUE',      v: gs.due,      c: gs.due > 0 ? C.ember : C.nova },
//               { l: 'RETENTION', v: `${gs.ret}%`, c: C.amber },
//               { l: 'ACCURACY', v: `${gs.accuracy}%`, c: C.plasma },
//               { l: 'MATURE',   v: gs.mature,   c: C.nova  },
//               { l: 'REVIEWS',  v: gs.totalRev, c: C.ice   },
//             ].map((s, i) => (
//               <View key={i} style={g.bentoCell}>
//                 <Text style={[g.bentoCellVal, { color: s.c }]}>{s.v}</Text>
//                 <Text style={g.bentoCellLabel}>{s.l}</Text>
//               </View>
//             ))}
//           </View>

//           <Text style={g.sectionHeader}>MATURITY DISTRIBUTION</Text>
//           <View style={g.matBar}>
//             {gs.new > 0      && <View style={[g.matSeg, { flex: gs.new,      backgroundColor: C.muted   }]} />}
//             {gs.learning > 0 && <View style={[g.matSeg, { flex: gs.learning, backgroundColor: C.pulse   }]} />}
//             {gs.young > 0    && <View style={[g.matSeg, { flex: gs.young,    backgroundColor: C.amber   }]} />}
//             {gs.mature > 0   && <View style={[g.matSeg, { flex: gs.mature,   backgroundColor: C.nova    }]} />}
//           </View>
//           <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 20 }}>
//             {[
//               { l: 'NEW',     v: gs.new,      c: C.muted  },
//               { l: 'LEARNING', v: gs.learning, c: C.pulse  },
//               { l: 'YOUNG',   v: gs.young,    c: C.amber  },
//               { l: 'MATURE',  v: gs.mature,   c: C.nova   },
//             ].map((m, i) => (
//               <View key={i} style={{ alignItems: 'center' }}>
//                 <Text style={[g.matStatVal, { color: m.c }]}>{m.v}</Text>
//                 <Text style={g.matStatLabel}>{m.l}</Text>
//               </View>
//             ))}
//           </View>

//           <Text style={g.sectionHeader}>BY TRACK</Text>
//           {TRACKS.map(t => {
//             const cards = library.filter(c => c.track === t.key);
//             if (!cards.length) return null;
//             const st = statsFor(cards);
//             return (
//               <View key={t.key} style={[g.trackStatRow, { borderColor: t.color + '25' }]}>
//                 <View style={[g.trackStatOrb, { backgroundColor: t.color + '15', borderColor: t.color + '40' }]}>
//                   <Text style={[g.trackStatGlyph, { color: t.color }]}>{t.glyph}</Text>
//                 </View>
//                 <View style={{ flex: 1, marginLeft: 12 }}>
//                   <Text style={[g.trackStatName, { color: t.color }]}>{t.key}</Text>
//                   <View style={g.trackStatBar}>
//                     {st.new      > 0 && <View style={{ flex: st.new,      height: 3, backgroundColor: C.muted  }} />}
//                     {st.learning > 0 && <View style={{ flex: st.learning, height: 3, backgroundColor: C.pulse  }} />}
//                     {st.young    > 0 && <View style={{ flex: st.young,    height: 3, backgroundColor: C.amber  }} />}
//                     {st.mature   > 0 && <View style={{ flex: st.mature,   height: 3, backgroundColor: C.nova   }} />}
//                   </View>
//                   <Text style={g.trackStatMeta}>{st.total} cards · {st.due} due · {st.ret}% ret</Text>
//                 </View>
//                 <Text style={[g.trackStatMastery, { color: st.mastery > 50 ? C.nova : C.amber }]}>
//                   {st.mastery}%
//                 </Text>
//               </View>
//             );
//           })}

//           <Text style={g.sectionHeader}>RECENT SESSIONS</Text>
//           {sessions.length === 0 ? (
//             <Text style={g.emptyText}>No sessions yet</Text>
//           ) : sessions.slice(0, 15).map((s, i) => {
//             const sc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
//             return (
//               <View key={i} style={g.sessRow}>
//                 <View style={{ flex: 1 }}>
//                   <Text style={g.sessTrack}>{s.track} · {s.mode?.toUpperCase()}</Text>
//                   <Text style={g.sessDate}>
//                     {new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
//                     {' · '}{s.correct}/{s.total} · {Math.floor(s.duration / 60)}m
//                   </Text>
//                 </View>
//                 <Text style={[g.sessScore, { color: sc >= 70 ? C.nova : sc >= 40 ? C.amber : C.ember }]}>
//                   {sc}%
//                 </Text>
//               </View>
//             );
//           })}
//         </ScrollView>
//       </SafeAreaView>
//     );
//   }

//   // ════════════════════════════════════════════════════════════════════════════════
//   // HOME VIEW
//   // ════════════════════════════════════════════════════════════════════════════════
//   const gs = globalStats();

//   // Count available cards per track+level
//   const countAvailable = (track, level) => {
//     const bank = getBankCards(track, level);
//     const existingIds = new Set(library.map(c => c.id));
//     return bank.filter(c => !existingIds.has(c.id)).length;
//   };

//   const totalAvailable = (() => {
//     let count = 0;
//     TRACKS.forEach(t => LEVELS.forEach(l => { count += countAvailable(t.key, l.key); }));
//     return count;
//   })();

//   return (
//     <SafeAreaView style={g.safe}>
//       <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>

//         {/* ── Top bar ── */}
//         <View style={g.topBar}>
//           {onBack && (
//             <TouchableOpacity style={g.backBtn} onPress={onBack}>
//               <Text style={g.backBtnText}>← BACK</Text>
//             </TouchableOpacity>
//           )}
//           <View style={{ flex: 1, alignItems: onBack ? 'center' : 'flex-start', paddingLeft: onBack ? 0 : 20 }}>
//             <Text style={g.heroTitle}>NEURAL RECALL</Text>
//             <Text style={g.heroSub}>SM-2 · Offline · {library.length} cards loaded</Text>
//           </View>
//           <TouchableOpacity style={g.statsBtn} onPress={() => setView('stats')}>
//             <Text style={g.statsBtnText}>DATA</Text>
//           </TouchableOpacity>
//         </View>

//         {/* ── Global stats ── */}
//         <View style={g.globalGrid}>
//           {[
//             { l: 'DUE',       v: gs.due,      c: gs.due > 0 ? C.ember : C.nova },
//             { l: 'RET',       v: `${gs.ret}%`, c: C.amber },
//             { l: 'MASTERY',   v: `${gs.mastery}%`, c: C.plasma },
//             { l: 'ACCURACY',  v: `${gs.accuracy}%`, c: C.ice  },
//           ].map((s, i) => (
//             <View key={i} style={g.globalCell}>
//               <Text style={[g.globalCellVal, { color: s.c }]}>{s.v}</Text>
//               <Text style={g.globalCellLabel}>{s.l}</Text>
//             </View>
//           ))}
//         </View>

//         {/* ── Due alert ── */}
//         {gs.due > 0 && (
//           <TouchableOpacity
//             style={g.dueAlert}
//             onPress={() => startReview('due', 'All')}
//           >
//             <NeuralPulse color={C.ember} size={7} />
//             <View style={{ flex: 1, marginLeft: 12 }}>
//               <Text style={g.dueAlertTitle}>{gs.due} CARDS DUE FOR REVIEW</Text>
//               <Text style={g.dueAlertSub}>Retention decaying — review now</Text>
//             </View>
//             <Text style={{ color: C.ember, fontSize: 18 }}>→</Text>
//           </TouchableOpacity>
//         )}

//         {/* ── LOAD CARDS section ── */}
//         <View style={g.section}>
//           <Text style={g.sectionHeader}>LOAD CARDS</Text>

//           {/* Track selector */}
//           <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
//             <View style={{ flexDirection: 'row', gap: 8 }}>
//               {TRACKS.map(t => {
//                 const active = genTrack === t.key;
//                 return (
//                   <TouchableOpacity
//                     key={t.key}
//                     style={[g.trackChip, active && { backgroundColor: t.color + '20', borderColor: t.color }]}
//                     onPress={() => setGenTrack(t.key)}
//                   >
//                     <Text style={[g.trackChipIcon, { color: active ? t.color : C.muted }]}>{t.icon}</Text>
//                     <Text style={[g.trackChipText, { color: active ? t.color : C.sub }]}>{t.key}</Text>
//                   </TouchableOpacity>
//                 );
//               })}
//             </View>
//           </ScrollView>

//           {/* Level selector */}
//           <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
//             {LEVELS.map(l => {
//               const active = genLevel === l.key;
//               const avail = countAvailable(genTrack, l.key);
//               return (
//                 <TouchableOpacity
//                   key={l.key}
//                   style={[g.levelChip, active && { backgroundColor: l.color + '18', borderColor: l.color }]}
//                   onPress={() => setGenLevel(l.key)}
//                 >
//                   <Text style={[g.levelChipText, { color: active ? l.color : C.muted }]}>{l.key}</Text>
//                   <Text style={{ fontSize: 9, color: avail > 0 ? C.nova : C.muted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
//                     {avail > 0 ? `${avail} new` : 'loaded'}
//                   </Text>
//                 </TouchableOpacity>
//               );
//             })}
//           </View>

//           {/* Load button */}
//           <TouchableOpacity
//             style={[g.forgeBtn, { borderColor: TRACKS.find(t => t.key === genTrack)?.color + '60' }]}
//             onPress={forge}
//           >
//             <Text style={[g.forgeBtnText, { color: TRACKS.find(t => t.key === genTrack)?.color || C.amber }]}>
//               ◈ LOAD {genLevel.toUpperCase()} {genTrack.split(' ')[0].toUpperCase()} CARDS
//             </Text>
//           </TouchableOpacity>

//           {/* Load all button */}
//           {totalAvailable > 0 && (
//             <TouchableOpacity
//               style={[g.forgeBtn, { borderColor: C.plasma + '40', marginTop: 10 }]}
//               onPress={loadAllCards}
//             >
//               <Text style={[g.forgeBtnText, { color: C.plasma }]}>
//                 ◆ LOAD ALL AVAILABLE CARDS ({totalAvailable})
//               </Text>
//             </TouchableOpacity>
//           )}
//         </View>

//         {/* ── Track decks ── */}
//         <View style={g.section}>
//           <Text style={g.sectionHeader}>YOUR DECKS</Text>

//           <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
//             <View style={{ flexDirection: 'row', gap: 8 }}>
//               {['All', ...TRACKS.map(t => t.key)].map(t => {
//                 const active = activeTrackFilter === t;
//                 const tc = TRACKS.find(x => x.key === t)?.color || C.text;
//                 return (
//                   <TouchableOpacity
//                     key={t}
//                     style={[g.filterPill, active && { borderColor: tc, backgroundColor: tc + '15' }]}
//                     onPress={() => setActiveTrackFilter(t)}
//                   >
//                     <Text style={[g.filterPillText, { color: active ? tc : C.muted }]}>
//                       {t === 'All' ? 'ALL' : TRACKS.find(x => x.key === t)?.glyph}
//                     </Text>
//                   </TouchableOpacity>
//                 );
//               })}
//             </View>
//           </ScrollView>

//           {library.length === 0 ? (
//             <View style={g.emptyDeck}>
//               <Text style={g.emptyDeckGlyph}>◎</Text>
//               <Text style={g.emptyDeckText}>No cards yet</Text>
//               <Text style={g.emptyDeckSub}>Load your first deck above</Text>
//             </View>
//           ) : (
//             TRACKS
//               .filter(t => activeTrackFilter === 'All' || activeTrackFilter === t.key)
//               .map(t => {
//                 const cards = library.filter(c => c.track === t.key);
//                 if (!cards.length) return null;
//                 const st = statsFor(cards);
//                 return (
//                   <View key={t.key} style={[g.deckCard, { borderColor: t.color + '25', borderLeftColor: t.color, borderLeftWidth: 3 }]}>
//                     <View style={g.deckCardTop}>
//                       <View style={[g.deckOrb, { backgroundColor: t.color + '15', borderColor: t.color + '40' }]}>
//                         <Text style={[g.deckOrbText, { color: t.color }]}>{t.glyph}</Text>
//                       </View>
//                       <View style={{ flex: 1, marginLeft: 12 }}>
//                         <Text style={[g.deckName, { color: t.color }]}>{t.key}</Text>
//                         <Text style={g.deckMeta}>
//                           {st.total} cards · {st.due} due · {st.ret}% retention
//                         </Text>
//                       </View>
//                       {st.due > 0 && (
//                         <View style={[g.dueBadge, { backgroundColor: C.ember + '18', borderColor: C.ember + '40' }]}>
//                           <Text style={g.dueBadgeText}>{st.due}</Text>
//                         </View>
//                       )}
//                     </View>

//                     <View style={g.deckMatBar}>
//                       {st.new      > 0 && <View style={{ flex: st.new,      height: 3, backgroundColor: C.muted   }} />}
//                       {st.learning > 0 && <View style={{ flex: st.learning, height: 3, backgroundColor: C.pulse   }} />}
//                       {st.young    > 0 && <View style={{ flex: st.young,    height: 3, backgroundColor: C.amber   }} />}
//                       {st.mature   > 0 && <View style={{ flex: st.mature,   height: 3, backgroundColor: C.nova    }} />}
//                     </View>
//                     <Text style={g.deckMastery}>{st.mastery}% mastery</Text>

//                     <View style={g.deckActions}>
//                       <TouchableOpacity
//                         style={[g.deckActionBtn, { flex: 2, borderColor: t.color + '50' }]}
//                         onPress={() => startReview(st.due > 0 ? 'due' : 'all', t.key)}
//                       >
//                         <Text style={[g.deckActionText, { color: t.color }]}>
//                           {st.due > 0 ? `REVIEW DUE · ${st.due}` : 'REVIEW ALL'}
//                         </Text>
//                       </TouchableOpacity>
//                       <TouchableOpacity
//                         style={[g.deckActionBtn, { borderColor: C.border }]}
//                         onPress={() => startReview('teach', t.key)}
//                       >
//                         <Text style={[g.deckActionText, { color: C.sub }]}>TEACH</Text>
//                       </TouchableOpacity>
//                       <TouchableOpacity
//                         style={[g.deckActionBtn, { borderColor: C.border }]}
//                         onPress={() => startReview('weak', t.key)}
//                       >
//                         <Text style={[g.deckActionText, { color: C.sub }]}>WEAK</Text>
//                       </TouchableOpacity>
//                       <TouchableOpacity
//                         style={[g.deckActionBtn, { borderColor: C.ember + '30' }]}
//                         onPress={() => deleteTrackCards(t.key)}
//                       >
//                         <Text style={[g.deckActionText, { color: C.ember }]}>DEL</Text>
//                       </TouchableOpacity>
//                     </View>
//                   </View>
//                 );
//               })
//           )}
//         </View>

//         {/* ── Cross-track review ── */}
//         {library.length > 0 && (
//           <View style={g.section}>
//             <Text style={g.sectionHeader}>CROSS-TRACK</Text>
//             <View style={{ flexDirection: 'row', gap: 8 }}>
//               {[
//                 { mode: 'due', label: 'ALL DUE', color: C.ember   },
//                 { mode: 'weak', label: 'WEAKEST', color: C.amber  },
//                 { mode: 'all',  label: 'RANDOM',  color: C.plasma },
//               ].map(btn => (
//                 <TouchableOpacity
//                   key={btn.mode}
//                   style={[g.crossBtn, { flex: 1, borderColor: btn.color + '40' }]}
//                   onPress={() => startReview(btn.mode, 'All')}
//                 >
//                   <Text style={[g.crossBtnText, { color: btn.color }]}>{btn.label}</Text>
//                 </TouchableOpacity>
//               ))}
//             </View>
//           </View>
//         )}

//         {/* ── Card count summary ── */}
//         <View style={[g.section, { paddingBottom: 20 }]}>
//           <Text style={g.sectionHeader}>CARD BANK</Text>
//           {TRACKS.map(t => {
//             const bankTotal = LEVELS.reduce((sum, l) => sum + getBankCards(t.key, l.key).length, 0);
//             const loaded = library.filter(c => c.track === t.key).length;
//             return (
//               <View key={t.key} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
//                 <Text style={{ color: t.color, fontSize: 12, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
//                   {t.icon} {t.key}
//                 </Text>
//                 <Text style={{ color: C.muted, fontSize: 11, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>
//                   {loaded}/{bankTotal} loaded
//                 </Text>
//               </View>
//             );
//           })}
//         </View>

//       </ScrollView>
//     </SafeAreaView>
//   );
// }

// // ── Styles ─────────────────────────────────────────────────────────────────────
// const g = StyleSheet.create({
//   safe: { flex: 1, backgroundColor: C.void },

//   topBar:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.border },
//   backBtn:      { paddingRight: 12, paddingVertical: 4 },
//   backBtnText:  { color: C.sub, fontSize: 12, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   heroTitle:    { fontSize: 18, fontWeight: '900', color: C.text, letterSpacing: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   heroSub:      { fontSize: 10, color: C.muted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   topBarTitle:  { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '800', color: C.text, letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   statsBtn:     { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
//   statsBtnText: { color: C.sub, fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   globalGrid:     { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
//   globalCell:     { flex: 1, backgroundColor: C.surface, borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border },
//   globalCellVal:  { fontSize: 18, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   globalCellLabel:{ fontSize: 8, color: C.muted, fontWeight: '700', letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   dueAlert:     { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 8, backgroundColor: C.ember + '08', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.ember + '25' },
//   dueAlertTitle:{ flex: 0, color: C.ember, fontSize: 13, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   dueAlertSub:  { color: C.muted, fontSize: 10, marginTop: 2 },

//   section:       { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 },
//   sectionHeader: { color: C.muted, fontSize: 10, fontWeight: '900', letterSpacing: 2.5, marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   trackChip:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
//   trackChipIcon:  { fontSize: 12 },
//   trackChipText:  { fontSize: 11, fontWeight: '700' },
//   levelChip:      { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
//   levelChipText:  { fontSize: 10, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   forgeBtn:       { borderWidth: 1.5, borderRadius: 14, padding: 18, alignItems: 'center', backgroundColor: C.surface },
//   forgeBtnText:   { fontSize: 13, fontWeight: '900', letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   filterPill:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
//   filterPillText: { fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   emptyDeck:      { alignItems: 'center', paddingVertical: 40 },
//   emptyDeckGlyph: { fontSize: 32, color: C.muted, marginBottom: 10 },
//   emptyDeckText:  { fontSize: 15, color: C.sub, fontWeight: '700' },
//   emptyDeckSub:   { fontSize: 12, color: C.muted, marginTop: 4 },
//   deckCard:       { backgroundColor: C.surface, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
//   deckCardTop:    { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
//   deckOrb:        { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
//   deckOrbText:    { fontSize: 12, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   deckName:       { fontSize: 14, fontWeight: '800' },
//   deckMeta:       { fontSize: 10, color: C.muted, marginTop: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   dueBadge:       { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
//   dueBadgeText:   { color: C.ember, fontSize: 12, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   deckMatBar:     { flexDirection: 'row', height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: C.border, marginBottom: 5 },
//   deckMastery:    { fontSize: 10, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 12 },
//   deckActions:    { flexDirection: 'row', gap: 8 },
//   deckActionBtn:  { paddingVertical: 10, borderRadius: 10, alignItems: 'center', borderWidth: 1, backgroundColor: C.elevated },
//   deckActionText: { fontSize: 10, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   crossBtn:     { paddingVertical: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1, backgroundColor: C.surface },
//   crossBtnText: { fontSize: 11, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   reviewHeader:   { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: C.border },
//   exitBtn:        { paddingHorizontal: 8, paddingVertical: 4 },
//   exitBtnText:    { color: C.muted, fontSize: 11, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   reviewProgress: { fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   reviewMode:     { fontSize: 9, color: C.muted, letterSpacing: 2, marginTop: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   retCell:        { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center' },
//   retCellVal:     { fontSize: 14, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   retCellLabel:   { fontSize: 7, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', letterSpacing: 1 },
//   progressBeam:   { height: 2, backgroundColor: C.border },
//   progressFill:   { height: 2 },

//   card:         { backgroundColor: C.elevated, borderRadius: 16, padding: 20, borderWidth: 1, marginBottom: 16 },
//   cardMeta:     { flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
//   typePill:     { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
//   typePillText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   trackPill:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
//   trackPillText:{ fontSize: 9, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   matPill:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
//   matPillText:  { fontSize: 9, fontWeight: '700', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   levelIndicator:{ fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   cardQuestion: { fontSize: 16, fontWeight: '700', color: C.text, lineHeight: 26 },

//   teachPrompt:     { fontSize: 9, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   teachInput:      { backgroundColor: C.void, borderRadius: 10, padding: 14, fontSize: 13, color: C.text, minHeight: 110, borderWidth: 1, borderColor: C.border, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 21, marginBottom: 10 },
//   teachSubmit:     { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
//   teachSubmitText: { fontSize: 11, fontWeight: '900', letterSpacing: 2, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   teachEvalBox:    { backgroundColor: C.void, borderRadius: 12, padding: 14, borderWidth: 1, marginTop: 14 },
//   teachEvalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
//   teachEvalSignal: { flex: 1, fontSize: 14, fontWeight: '900', letterSpacing: 1, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   teachEvalScore:  { fontSize: 14, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   evalSectionLabel:{ fontSize: 8, fontWeight: '900', color: C.muted, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   evalGap:         { fontSize: 12, color: C.sub, lineHeight: 19, marginBottom: 3 },
//   insightStrip:    { backgroundColor: C.plasma + '08', borderRadius: 8, padding: 10, borderWidth: 1, borderColor: C.plasma + '20', marginTop: 8 },
//   insightLabel:    { fontSize: 8, fontWeight: '900', color: C.plasma, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   insightText:     { fontSize: 13, color: C.text, lineHeight: 21 },

//   answerSection: { marginTop: 16 },
//   answerDivider: { height: 1.5, marginBottom: 14, borderRadius: 1 },
//   answerLabel:   { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   answerText:    { fontSize: 14, color: C.sub, lineHeight: 23 },
//   mnemonicBox:   { backgroundColor: C.amber + '08', borderRadius: 10, padding: 12, marginTop: 14, borderWidth: 1, borderColor: C.amber + '20' },
//   mnemonicLabel: { fontSize: 8, fontWeight: '900', color: C.amber, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   mnemonicText:  { fontSize: 13, color: C.sub, lineHeight: 20, fontStyle: 'italic' },
//   probeBox:      { backgroundColor: C.plasma + '08', borderRadius: 10, padding: 12, marginTop: 10, borderWidth: 1, borderColor: C.plasma + '20' },
//   probeLabel:    { fontSize: 8, fontWeight: '900', color: C.plasma, letterSpacing: 2, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   probeText:     { fontSize: 13, color: C.sub, lineHeight: 20, fontStyle: 'italic' },
//   tagPill:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 16, borderWidth: 1, backgroundColor: C.surface },
//   tagPillText:   { fontSize: 10, fontWeight: '700' },

//   revealBtn:      { borderWidth: 1.5, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 14 },
//   revealBtnText:  { fontSize: 13, fontWeight: '900', letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   ratingPanel:    { marginTop: 4 },
//   ratingPrompt:   { fontSize: 9, color: C.muted, fontWeight: '900', letterSpacing: 2, textAlign: 'center', marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   ratingGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
//   ratingBtn:      { backgroundColor: C.surface, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, alignItems: 'center', borderWidth: 1, minWidth: (W - 72) / 6 },
//   ratingLabel:    { fontSize: 9, fontWeight: '900', letterSpacing: 0.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   ratingNext:     { color: C.muted, fontSize: 9, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   cardData:       { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginTop: 12, borderWidth: 1, borderColor: C.border },
//   cardDataVal:    { color: C.text, fontSize: 14, fontWeight: '700', textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   cardDataLabel:  { color: C.muted, fontSize: 8, letterSpacing: 1, marginTop: 2, textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   resultHero:       { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', paddingTop: 20, marginBottom: 4 },
//   resultScore:      { fontSize: 72, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultScoreUnit:  { fontSize: 24, fontWeight: '700', color: C.sub, marginBottom: 12, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultLabel:      { textAlign: 'center', fontSize: 14, fontWeight: '900', color: C.text, letterSpacing: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 4 },
//   resultMeta:       { textAlign: 'center', fontSize: 10, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginBottom: 20 },
//   resultGrid:       { flexDirection: 'row', gap: 8, marginBottom: 20 },
//   resultCell:       { flex: 1, backgroundColor: C.surface, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
//   resultCellVal:    { fontSize: 20, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultCellLabel:  { fontSize: 8, color: C.muted, letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border },
//   resultRowTrack:   { fontSize: 9, fontWeight: '800', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultRowType:    { fontSize: 9, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultRowQ:       { color: C.sub, fontSize: 12, lineHeight: 18 },
//   resultBadge:      { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 },
//   resultBadgeText:  { fontSize: 9, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   resultAction:     { backgroundColor: C.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1 },
//   resultActionText: { fontSize: 12, fontWeight: '900', letterSpacing: 1.5, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

//   statBento:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
//   bentoCell:      { width: (W - 48) / 3, backgroundColor: C.surface, borderRadius: 10, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
//   bentoCellVal:   { fontSize: 20, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   bentoCellLabel: { fontSize: 8, color: C.muted, letterSpacing: 1, marginTop: 3, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   matBar:         { flexDirection: 'row', height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: C.border, marginBottom: 10 },
//   matSeg:         { height: 5 },
//   matStatVal:     { fontSize: 18, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   matStatLabel:   { fontSize: 8, fontWeight: '700', letterSpacing: 1, marginTop: 2, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   trackStatRow:   { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1 },
//   trackStatOrb:   { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
//   trackStatGlyph: { fontSize: 11, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   trackStatName:  { fontSize: 13, fontWeight: '700' },
//   trackStatBar:   { flexDirection: 'row', height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: C.border, marginVertical: 5 },
//   trackStatMeta:  { fontSize: 9, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   trackStatMastery:{ fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   sessRow:        { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, padding: 12, marginBottom: 6, borderWidth: 1, borderColor: C.border },
//   sessTrack:      { color: C.text, fontSize: 12, fontWeight: '600' },
//   sessDate:       { color: C.muted, fontSize: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', marginTop: 2 },
//   sessScore:      { fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
//   emptyText:      { color: C.muted, fontSize: 12, textAlign: 'center', padding: 20, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
// });
            