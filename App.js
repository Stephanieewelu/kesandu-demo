import Constants from 'expo-constants';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  StyleSheet, Text, View, Dimensions, TouchableOpacity,
  TextInput, Modal, SafeAreaView, FlatList, SectionList,
  ActivityIndicator, Platform, KeyboardAvoidingView,
  Keyboard, Image, Vibration, Linking, ScrollView,
} from 'react-native';

// ✅ Correct — geminiClient.js is inside src/
import { askGemini, askGeminiDirect, callGemini } from './src/geminiClient';

import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import InterviewScreen from './src/screens/InterviewScreen';
import PracticeProblemsScreen from './src/screens/PracticeProblemsScreen';
import PortfolioBuilderScreen from './src/screens/PortfolioBuilderScreen';
import SpacedRepetitionScreen from './src/screens/SpacedRepetitionScreen';
import CodeReviewScreen from './src/screens/CodeReviewScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import EditProblemScreen from './src/screens/EditProblemScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ProjectGalleryScreen from './src/screens/ProjectGalleryScreen';
import InterviewBankScreen from './src/screens/InterviewBankScreen';
import CodeQualityChallengesScreen from './src/screens/CodeQualityChallengesScreen';
import AIPlaygroundScreen from './src/screens/AIPlaygroundScreen';
import IndustryCaseStudiesScreen from './src/screens/IndustryCaseStudiesScreen';
import ARSystemDesignScreen from './src/screens/ARSystemDesignScreen';
import AIPairProgrammingScreen from './src/screens/AIPairProgrammingScreen';
import StudyMaterialsScreen from './src/screens/StudyMaterialsScreen';
import KesanduLabsScreen from './src/screens/KesanduLabsScreen';
import InventChallengesScreen from './src/screens/InventChallengesScreen';
import ResearchPapersScreen from './src/screens/ResearchPapersScreen';
import { COLORS, TYPOGRAPHY } from './src/theme';
import CommandHeader from './src/components/CommandHeader';

// Demo build: no accounts / no cloud sync. A fixed local profile stands in for
// the previously cloud-synced user so every screen still receives a profile.
const DEMO_USER_PROFILE = {
  id: 'demo-user',
  userId: 'demo-user',
  email: 'demo@kesandu.app',
  name: 'Demo Reviewer',
  tier: 'demo',
};

// DEBUG: Find broken imports
const allImports = {
  InterviewScreen, PracticeProblemsScreen, PortfolioBuilderScreen,
  SpacedRepetitionScreen, CodeReviewScreen, DashboardScreen,
  EditProblemScreen, SettingsScreen, ProjectGalleryScreen,
  InterviewBankScreen, CodeQualityChallengesScreen, AIPlaygroundScreen,
  IndustryCaseStudiesScreen, ARSystemDesignScreen, AIPairProgrammingScreen,
  StudyMaterialsScreen, ResearchPapersScreen,
};
Object.entries(allImports).forEach(([name, value]) => {
  const type = typeof value;
  if (type !== 'function') {
    console.error(`BAD IMPORT: ${name} is "${type}" instead of "function"`, value);
  } else {
    console.log(`${name} is a valid ${type}`);
  }
});

const { width } = Dimensions.get('window');
const IS_IOS = Platform.OS === 'ios';
const IS_WEB = Platform.OS === 'web';
const SCREEN_WIDTH = width;
const MAX_CONTENT_WIDTH = IS_WEB ? Math.min(800, SCREEN_WIDTH - 32) : SCREEN_WIDTH;

// ============================================================================
// TAB CONFIG & BOTTOM TAB BAR
// ============================================================================
const TAB_CONFIG = [
  { key: 'today', label: 'Today', screen: 'today' },
  { key: 'learn', label: 'Learn', screen: 'learn' },
  { key: 'practice', label: 'Practice', screen: 'practice' },
  { key: 'portfolio', label: 'Portfolio', screen: 'portfolio' },
];

const TOOL_GROUPS = [
  {
    title: 'Learn',
    description: 'Build knowledge and keep it fresh.',
    tools: [
      { key: 'studyMaterials', label: 'Study materials', description: 'Guided lessons and learning resources.' },
      { key: 'researchPapers', label: 'Research papers', description: 'Work through technical papers.' },
      { key: 'spacedRepetition', label: 'Spaced review', description: 'Revisit concepts and strengthen recall.' },
    ],
  },
  {
    title: 'Practice',
    description: 'Use your skills on realistic technical work.',
    tools: [
      { key: 'practice', label: 'Coding practice', description: 'Solve problems and explain your approach.' },
      { key: 'kesanduLabs', label: 'Incident labs', description: 'Debug broken systems in realistic scenarios.' },
      { key: 'interview', label: 'Mock interviews', description: 'Practise technical interview conversations.' },
      { key: 'interviewBank', label: 'Interview questions', description: 'Browse questions by topic and role.' },
      { key: 'codeReview', label: 'Code review', description: 'Review code and improve its quality.' },
      { key: 'codeQuality', label: 'Code challenges', description: 'Sharpen engineering judgment.' },
      { key: 'caseStudies', label: 'Case studies', description: 'Reason through industry scenarios.' },
      { key: 'systemDesign', label: 'System design', description: 'Explore architecture and trade-offs.' },
      { key: 'pairProgramming', label: 'Pair programming', description: 'Work through a problem step by step.' },
      { key: 'aiPlayground', label: 'AI playground', description: 'Experiment with prompts and model behavior.' },
      { key: 'inventChallenges', label: 'Design challenges', description: 'Create and defend a technical proposal.' },
    ],
  },
  {
    title: 'Portfolio',
    description: 'Turn practice into work you can show.',
    tools: [
      { key: 'portfolio', label: 'Portfolio builder', description: 'Plan and develop a portfolio project.' },
      { key: 'projectGallery', label: 'Project gallery', description: 'Browse project examples and ideas.' },
    ],
  },
  {
    title: 'Progress',
    description: 'See your learning activity and milestones.',
    tools: [
      { key: 'dashboard', label: 'Progress dashboard', description: 'Review your activity, skills, and achievements.' },
    ],
  },
];

const BottomTabBar = ({ currentScreen, onChangeScreen }) => {
  const activeTab = currentScreen === 'dashboard'
    ? 'today'
    : TOOL_GROUPS.flatMap(group => group.tools).some(tool => tool.key === currentScreen)
      ? (currentScreen === 'portfolio' || currentScreen === 'projectGallery' ? 'portfolio'
        : currentScreen === 'studyMaterials' || currentScreen === 'researchPapers' || currentScreen === 'spacedRepetition' ? 'learn'
          : 'practice')
      : currentScreen;

  return (
    <View style={styles.tabBar}>
      {TAB_CONFIG.map(tab => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tabButton, isActive && styles.tabButtonActive]}
            onPress={() => onChangeScreen(tab.screen)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

// ============================================================================
// FIRST PRINCIPLES ENGINE
// ✅ FIXED: callGemini(prompt) — single-arg wrapper, correct signature
// ============================================================================
const FirstPrinciplesEngine = {
  converse: async (userMessage, lesson, messageHistory) => {
    const historyText = messageHistory
      .map(m => `${m.role === 'ai' ? 'Tutor' : 'Student'}: ${m.text}`)
      .join('\n');
    const prompt = `
You are a Socratic tutor teaching "${lesson.title}" using first principles thinking.
CORE QUESTION: ${lesson.coreQuestion}
FIRST PRINCIPLES THE STUDENT MUST DISCOVER:
${lesson.firstPrinciples.map((p, i) => `${i + 1}. ${p}`).join('\n')}
SURFACE-LEVEL ANSWERS TO PUSH PAST:
${lesson.surfaceAnswers.map(a => `- "${a}"`).join('\n')}
CONVERSATION SO FAR:
${historyText}
Student's latest message: "${userMessage}"
INSTRUCTIONS:
1. Evaluate the student's depth of understanding (0-4):
   - 0: No understanding or surface-level only
   - 1: Recognizes there's more beneath the surface
   - 2: Can articulate one or two first principles
   - 3: Connects multiple principles together
   - 4: Can teach others and apply to novel situations
2. If the student gives a surface-level answer, challenge them with a probing question.
3. If the student shows genuine insight, acknowledge it and push further.
4. Never lecture. Ask questions that lead to discovery.
5. Be concise — 2-4 sentences max.
Respond in this exact JSON format:
{
  "text": "Your Socratic response here",
  "evaluation": {
    "depth_level": <0-4>,
    "mastery_achieved": <true if depth_level is 4>,
    "can_teach_others": <true if depth_level >= 4>
  }
}`;
    try {
      const raw = await callGemini(prompt); // ✅ single-arg
      const parsed = JSON.parse(raw);
      return {
        text: parsed.text || "Let's think about this differently...",
        evaluation: parsed.evaluation || { depth_level: 0 },
      };
    } catch (error) {
      console.error('FirstPrinciples converse error:', error.message);
      return {
        text: "I had trouble processing that. Could you rephrase your thinking?",
        evaluation: { depth_level: 0 },
      };
    }
  },
};

// ============================================================================
// SPACED REPETITION ENGINE
// ✅ FIXED: callGemini(prompt)
// ============================================================================
const SpacedRepetitionEngine = {
  calculateNextReview: (quality, repetitions, easeFactor, interval) => {
    let newInterval, newRepetitions, newEaseFactor;
    if (quality >= 3) {
      if (repetitions === 0) newInterval = 1;
      else if (repetitions === 1) newInterval = 6;
      else newInterval = Math.round(interval * easeFactor);
      newRepetitions = repetitions + 1;
    } else {
      newInterval = 1;
      newRepetitions = 0;
    }
    newEaseFactor = Math.max(1.3,
      easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    );
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + newInterval);
    return {
      interval: newInterval,
      repetitions: newRepetitions,
      easeFactor: newEaseFactor,
      nextReviewDate: nextReviewDate.toISOString(),
    };
  },

  generateReviewCards: async (lesson, depthLevel) => {
    const prompt = `
Given this lesson on "${lesson.title}" with these first principles:
${lesson.firstPrinciples.map((p, i) => `${i + 1}. ${p}`).join('\n')}
Generate 5 spaced repetition review cards testing depth level ${depthLevel}/4.
Mix these card types:
- "explain": Explain a principle in own words
- "apply": Novel scenario, which principle applies
- "debug": Broken system, what principle was violated
- "connect": How two principles relate
- "teach": Explain to a specific audience
Return JSON:
{
  "cards": [
    {
      "id": "unique_id",
      "type": "explain|apply|debug|connect|teach",
      "front": "The question or prompt",
      "back": "The ideal answer",
      "difficulty": 1-5,
      "principle_tested": "which first principle this tests"
    }
  ]
}`;
    try {
      const raw = await callGemini(prompt); // ✅ single-arg
      return JSON.parse(raw);
    } catch (e) {
      return { cards: [] };
    }
  },
};

// ============================================================================
// HABIT ENGINE
// ============================================================================
const HabitEngine = {
  STORAGE_KEY: '@kesandu_habits',
  getStreakData: async () => {
    try {
      const data = await AsyncStorage.getItem(HabitEngine.STORAGE_KEY);
      if (data) return JSON.parse(data);
      return {
        currentStreak: 0, longestStreak: 0, lastActiveDate: null,
        dailyGoal: 1, todayCompleted: 0, weeklyActivity: {}, totalDaysActive: 0,
      };
    } catch (e) {
      return { currentStreak: 0, longestStreak: 0, weeklyActivity: {} };
    }
  },
  recordActivity: async () => {
    const data = await HabitEngine.getStreakData();
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    data.weeklyActivity[today] = (data.weeklyActivity[today] || 0) + 1;
    data.todayCompleted = data.weeklyActivity[today];
    if (data.lastActiveDate === today) {
      // already active today
    } else if (data.lastActiveDate === yesterday) {
      data.currentStreak += 1;
    } else {
      data.currentStreak = 1;
    }
    if (data.lastActiveDate !== today) data.totalDaysActive += 1;
    data.lastActiveDate = today;
    data.longestStreak = Math.max(data.longestStreak, data.currentStreak);
    await AsyncStorage.setItem(HabitEngine.STORAGE_KEY, JSON.stringify(data));
    return data;
  },
};

// ============================================================================
// ADAPTIVE LEARNING ENGINE
// ============================================================================
const AdaptiveLearningEngine = {
  getRecommendations: (userData, curriculum) => {
    if (!userData || !curriculum) return [];
    const allLessons = Object.values(curriculum).flatMap(track => track.lessons || []);
    const completed = new Set(userData?.completedLessons || []);
    const depthLevels = userData?.depthLevels || {};
    const recommendations = [];

    const needsDeepening = allLessons.filter(l =>
      completed.has(l.id) && (depthLevels[l.id] || 0) < 3
    );
    if (needsDeepening.length > 0) {
      recommendations.push({
        type: 'deepen',
        title: '🔍 Deepen Your Understanding',
        subtitle: "You passed these but haven't reached mastery",
        lessons: needsDeepening
          .sort((a, b) => (depthLevels[a.id] || 0) - (depthLevels[b.id] || 0))
          .slice(0, 3),
      });
    }

    const nextUp = allLessons.filter(l => !completed.has(l.id));
    if (nextUp.length > 0) {
      recommendations.push({
        type: 'next',
        title: 'Recommended Next',
        subtitle: 'Based on your current progress',
        lessons: nextUp.slice(0, 3),
      });
    }

    const needsReview = allLessons.filter(l => {
      if (!completed.has(l.id)) return false;
      const progress = userData?.lessonProgress?.[l.id];
      if (!progress) return true;
      return (Date.now() - (progress.updatedAt || 0)) / 86400000 > 7;
    });
    if (needsReview.length > 0) {
      recommendations.push({
        type: 'review',
        title: '🧠 Due for Review',
        subtitle: "Spaced repetition says it's time",
        lessons: needsReview.slice(0, 3),
      });
    }
    return recommendations;
  },

  getMasteryScore: (userData, curriculum) => {
    if (!userData || !curriculum) return 0;
    const allLessons = Object.values(curriculum).flatMap(track => track.lessons || []);
    const totalPossible = allLessons.length * 4;
    const achieved = Object.values(userData?.depthLevels || {}).reduce((sum, d) => sum + d, 0);
    return Math.round((achieved / Math.max(1, totalPossible)) * 100);
  },
};

// ============================================================================
// TEACHING ENGINE
// ✅ FIXED: callGemini(prompt)
// ============================================================================
const TeachingEngine = {
  evaluate: async (lesson, explanation, messageHistory) => {
    const prompt = `
You are a confused but eager student. The user is TEACHING you about "${lesson.title}".
WHAT THEY SHOULD EXPLAIN:
${lesson.firstPrinciples.map((p, i) => `${i + 1}. ${p}`).join('\n')}
CONVERSATION:
${messageHistory.map(m => `${m.role === 'ai' ? 'Student' : 'Teacher'}: ${m.text}`).join('\n')}
Teacher says: "${explanation}"
YOUR ROLE: Smart but uninformed student. Ask clarifying questions. If vague, ask for examples. If jargon, ask for simpler words. Occasionally give a WRONG interpretation to test them.
Evaluate teaching (0-4):
0: Can't explain beyond surface 1: Relies on jargon 2: Clear with examples 3: Handles follow-ups 4: Adapts to any audience
Return JSON:
{
  "text": "Your response as confused student (2-3 sentences)",
  "evaluation": { "depth_level": 0-4, "mastery_achieved": false, "can_teach_others": false }
}`;
    try {
      const raw = await callGemini(prompt); // ✅ single-arg
      return JSON.parse(raw);
    } catch (e) {
      return { text: "Hmm, can you explain that differently?", evaluation: { depth_level: 0 } };
    }
  },
};

// ============================================================================
// ACHIEVEMENTS
// ============================================================================
const ACHIEVEMENTS = [
  {
    id: 'first-lesson',
    title: 'First Steps',
    emoji: '🚀',
    description: 'Complete your first lesson',
    condition: (data) => (data?.completedLessons?.length || 0) >= 1,
  },
  {
    id: 'depth-4',
    title: 'True Understanding',
    emoji: '🧠',
    description: 'Reach depth 4 on any lesson',
    condition: (data) => Object.values(data?.depthLevels || {}).some(d => d >= 4),
  },
  {
    id: 'streak-7',
    title: 'Weekly Warrior',
    emoji: '⚡',
    description: '7-day streak',
    condition: (data) => (data?.streakData?.currentStreak || 0) >= 7,
  },
  {
    id: 'five-lessons',
    title: 'Getting Serious',
    emoji: '📚',
    description: 'Complete 5 lessons',
    condition: (data) => (data?.completedLessons?.length || 0) >= 5,
  },
  {
    id: 'debugger',
    title: 'Bug Hunter',
    emoji: '🐛',
    description: 'Complete a debug lesson',
    condition: (data) => (data?.completedLessons || []).some(id => id.startsWith('debug-')),
  },
  {
    id: 'xp-5000',
    title: 'XP Milestone',
    emoji: '⭐',
    description: 'Earn 5,000 XP',
    condition: (data) => (data?.totalXP || 0) >= 5000,
  },
  {
    id: 'streak-30',
    title: 'Monthly Master',
    emoji: '👑',
    description: '30-day streak',
    condition: (data) => (data?.streakData?.longestStreak || 0) >= 30,
  },
];

// ============================================================================
// TIMED CHALLENGES
// ============================================================================
const CHALLENGES = [
  {
    id: 'challenge-1', title: 'The Silent Failure', timeLimit: 600, difficulty: 'medium', xpReward: 300,
    scenario: `Your e-commerce API returns 200 OK for all requests, but customers report that orders placed after 11 PM are never fulfilled. The order table shows these orders with status "pending". The fulfillment service logs show no errors. The cron job that processes pending orders runs every hour.`,
    clues: [
      'The server timezone is UTC', 'Customers are in EST (UTC-5)',
      "The cron job query: SELECT * FROM orders WHERE status='pending' AND created_at >= CURRENT_DATE",
      'CURRENT_DATE in PostgreSQL returns the date in the server timezone',
    ],
    rootCause: 'CURRENT_DATE in UTC means orders placed between 7-11:59 PM EST fall on the next UTC date and get missed by the cron.',
    principlesTested: ['timezone handling', 'cron edge cases', 'SQL date functions'],
  },
  {
    id: 'challenge-2', title: 'The Memory Leak', timeLimit: 900, difficulty: 'hard', xpReward: 500,
    scenario: `Your Node.js API restarts every ~4 hours in production. Memory grows linearly. Same code runs fine in staging (10x less traffic). Issue started after deploying a caching feature.`,
    clues: [
      'Cache uses a Map() object', 'Keys are user_id + request_path',
      'No TTL or max size on cache', '50,000 unique users/hour in prod', '500 test users in staging',
    ],
    rootCause: 'Unbounded cache growth. Map grows without eviction. Need TTL, max size, or LRU cache.',
    principlesTested: ['memory management', 'cache eviction', 'prod vs staging parity'],
  },
  {
    id: 'challenge-3', title: 'The Race Condition', timeLimit: 600, difficulty: 'hard', xpReward: 500,
    scenario: `Your payment system occasionally charges customers twice (~0.1% of the time). Code checks if payment exists before creating. Only happens during flash sales.`,
    clues: [
      'Code: if (!await Payment.findOne({orderId})) await Payment.create({orderId, amount})',
      'PostgreSQL with READ COMMITTED isolation', 'Not wrapped in a transaction',
      'Flash sales cause 100x concurrent requests',
    ],
    rootCause: 'TOCTOU race condition. Two requests both check, both get null, both create. Fix: unique constraint + transaction.',
    principlesTested: ['concurrency', 'database isolation', 'TOCTOU'],
  },
];

// ============================================================================
// YOUTUBE PLAYER COMPONENT (DEMO — no external playback)
// ============================================================================
const YouTubePlayerComponent = ({ onClose }) => {
  return (
    <Modal visible={true} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#000' }}>
        <View style={styles.videoHeader}>
          <TouchableOpacity onPress={onClose} style={styles.closeVideoBtn}>
            <Text style={styles.closeVideoBtnText}>✕ Close</Text>
          </TouchableOpacity>
          <Text style={styles.videoTitle}>Sample Video</Text>
        </View>
        <View style={styles.videoError}>
          <Text style={styles.videoErrorText}>[DEMO SAMPLE — video playback disabled]</Text>
          <Text style={{ color: '#A1A1AA', fontSize: 13, textAlign: 'center', lineHeight: 19 }}>
            The demo build makes no external requests, so YouTube playback is
            disabled. In the full app this would play the selected video.
          </Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

// ============================================================================
// EVIDENCE BOARD
// ============================================================================
const EvidenceBoard = ({ scenario, onRevealClue }) => {
  const [revealedClues, setRevealedClues] = useState(
    (scenario.clues || []).filter(c => c.revealed).map(c => c.id)
  );
  const [selectedClueIds, setSelectedClueIds] = useState([]);

  const toggleSelect = (clueId) => {
    if (!revealedClues.includes(clueId)) {
      setRevealedClues(prev => [...prev, clueId]);
      if (onRevealClue) onRevealClue(clueId);
      return;
    }
    setSelectedClueIds(prev =>
      prev.includes(clueId) ? prev.filter(id => id !== clueId) : [...prev, clueId]
    );
  };

  return (
    <View style={evidenceStyles.board}>
      <Text style={evidenceStyles.title}>🔍 Evidence Board</Text>
      <Text style={evidenceStyles.subtitle}>Tap cards to reveal clues. Select to link to hypothesis.</Text>
      <View style={evidenceStyles.clueGrid}>
        {(scenario.clues || []).map(clue => {
          const isRevealed = revealedClues.includes(clue.id);
          const isSelected = selectedClueIds.includes(clue.id);
          return (
            <TouchableOpacity
              key={clue.id}
              style={[
                evidenceStyles.clueCard,
                isRevealed && evidenceStyles.clueCardRevealed,
                isSelected && evidenceStyles.clueCardSelected,
              ]}
              onPress={() => toggleSelect(clue.id)}
              activeOpacity={0.7}
            >
              {isRevealed ? (
                <>
                  <Text style={evidenceStyles.clueLabel}>{clue.label}</Text>
                  <Text style={evidenceStyles.clueValue}>{clue.value}</Text>
                  {isSelected && <Text style={evidenceStyles.clueLinked}>✓ Linked</Text>}
                </>
              ) : (
                <>
                  <Text style={evidenceStyles.clueHidden}>?</Text>
                  <Text style={evidenceStyles.clueTapHint}>Tap to reveal</Text>
                </>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={evidenceStyles.statsRow}>
        <Text style={evidenceStyles.statsText}>{revealedClues.length}/{(scenario.clues || []).length} clues revealed</Text>
        <Text style={evidenceStyles.statsText}>{selectedClueIds.length} linked</Text>
      </View>
    </View>
  );
};

const evidenceStyles = StyleSheet.create({
  board: { padding: 16, backgroundColor: COLORS.surface, borderRadius: 12, marginHorizontal: 16, marginVertical: 8, borderWidth: 1, borderColor: COLORS.border },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  subtitle: { fontSize: 13, color: COLORS.textMuted, marginBottom: 16 },
  clueGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  clueCard: { width: (width - 74) / 2, backgroundColor: COLORS.surfaceLight, borderRadius: 10, padding: 14, borderWidth: 1, borderColor: COLORS.border, minHeight: 90, justifyContent: 'center' },
  clueCardRevealed: { borderColor: COLORS.info, backgroundColor: '#1e293b' },
  clueCardSelected: { borderColor: COLORS.success, borderWidth: 2 },
  clueLabel: { fontSize: 11, fontWeight: '600', color: COLORS.info, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  clueValue: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  clueLinked: { fontSize: 11, color: COLORS.success, marginTop: 6, fontWeight: '600' },
  clueHidden: { fontSize: 28, color: COLORS.textMuted, textAlign: 'center', fontWeight: '700' },
  clueTapHint: { fontSize: 11, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border },
  statsText: { fontSize: 12, color: COLORS.textMuted },
});

// ============================================================================
// STREAK BANNER
// ============================================================================
const StreakBanner = ({ streakData }) => {
  if (!streakData || streakData.currentStreak === 0) return null;
  const getEmoji = (s) => {
    if (s >= 30) return '👑';
    if (s >= 14) return '🔥';
    if (s >= 7) return '⚡';
    if (s >= 3) return '💪';
    return '✨';
  };
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000);
    const key = date.toISOString().split('T')[0];
    return {
      day: date.toLocaleDateString('en', { weekday: 'narrow' }),
      active: (streakData.weeklyActivity?.[key] || 0) > 0,
    };
  });
  return (
    <View style={streakStyles.banner}>
      <View style={streakStyles.streakRow}>
        <Text style={streakStyles.streakEmoji}>{getEmoji(streakData.currentStreak)}</Text>
        <View>
          <Text style={streakStyles.streakCount}>{streakData.currentStreak} day streak</Text>
          <Text style={streakStyles.streakBest}>Best: {streakData.longestStreak} days</Text>
        </View>
      </View>
      <View style={streakStyles.weekRow}>
        {last7Days.map((d, i) => (
          <View key={i} style={streakStyles.dayCol}>
            <View style={[streakStyles.dayDot, d.active && streakStyles.dayDotActive]}>
              {d.active && <Text style={streakStyles.dayCheck}>✓</Text>}
            </View>
            <Text style={streakStyles.dayLabel}>{d.day}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const streakStyles = StyleSheet.create({
  banner: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginHorizontal: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  streakEmoji: { fontSize: 32 },
  streakCount: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  streakBest: { fontSize: 12, color: COLORS.textMuted },
  weekRow: { flexDirection: 'row', justifyContent: 'space-around' },
  dayCol: { alignItems: 'center', gap: 4 },
  dayDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  dayDotActive: { borderColor: COLORS.success, backgroundColor: COLORS.success + '30' },
  dayCheck: { fontSize: 12, color: COLORS.success, fontWeight: '700' },
  dayLabel: { fontSize: 10, color: COLORS.textMuted },
});

// ============================================================================
// ACHIEVEMENT TOAST
// ============================================================================
const AchievementToast = ({ achievement, onDismiss }) => {
  useEffect(() => {
    Vibration.vibrate([0, 100, 50, 100]);
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={achievementStyles.toast}>
      <Text style={achievementStyles.toastEmoji}>{achievement.emoji || '🏆'}</Text>
      <View>
        <Text style={achievementStyles.toastTitle}>Achievement Unlocked!</Text>
        <Text style={achievementStyles.toastName}>{achievement.title}</Text>
        <Text style={achievementStyles.toastDesc}>{achievement.description}</Text>
      </View>
    </View>
  );
};

const achievementStyles = StyleSheet.create({
  toast: { position: 'absolute', top: 60, left: 20, right: 20, backgroundColor: COLORS.gold + '20', borderWidth: 1, borderColor: COLORS.gold, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, zIndex: 999 },
  toastEmoji: { fontSize: 36 },
  toastTitle: { fontSize: 11, fontWeight: '700', color: COLORS.gold, textTransform: 'uppercase', letterSpacing: 1 },
  toastName: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  toastDesc: { fontSize: 12, color: COLORS.textSecondary },
});

// ============================================================================
// CHALLENGE TIMER
// ============================================================================
const ChallengeTimer = ({ timeLimit, onExpire }) => {
  const [remaining, setRemaining] = useState(timeLimit);
  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) { clearInterval(interval); onExpire(); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const urgent = remaining < 60;
  return (
    <View style={[timerStyles.container, urgent && timerStyles.urgent]}>
      <Text style={[timerStyles.time, urgent && timerStyles.timeUrgent]}>
        {mins}:{secs.toString().padStart(2, '0')}
      </Text>
    </View>
  );
};

const timerStyles = StyleSheet.create({
  container: { backgroundColor: COLORS.surfaceLight, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  urgent: { borderColor: COLORS.danger, backgroundColor: COLORS.danger + '20' },
  time: { fontFamily: TYPOGRAPHY.mono, fontSize: 16, fontWeight: '700', color: COLORS.text },
  timeUrgent: { color: COLORS.danger },
});

// ============================================================================
// REVIEW SESSION
// ✅ FIXED: callGemini(prompt)
// ============================================================================
const ReviewSession = ({ cards, onComplete, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [results, setResults] = useState([]);
  const [userAnswer, setUserAnswer] = useState('');
  const [aiEval, setAiEval] = useState(null);
  const [evaluating, setEvaluating] = useState(false);

  const card = cards[currentIndex];
  if (!card) return null;
  const progress = ((currentIndex) / cards.length) * 100;

  const evaluateAnswer = async () => {
    setEvaluating(true);
    try {
      const prompt = `Evaluate answer to review card.\nQUESTION: ${card.front}\nIDEAL: ${card.back}\nSTUDENT: "${userAnswer}"\nRate 0-5. Return JSON: { "quality": 0-5, "feedback": "1-2 sentences", "keyInsight": "one thing to remember" }`;
      const raw = await callGemini(prompt); // ✅ single-arg
      setAiEval(JSON.parse(raw));
      setShowAnswer(true);
    } catch (e) {
      setShowAnswer(true);
    } finally {
      setEvaluating(false);
    }
  };

  const rateAndContinue = (quality) => {
    const newResults = [...results, { cardId: card.id, quality }];
    setResults(newResults);
    setShowAnswer(false);
    setUserAnswer('');
    setAiEval(null);
    if (currentIndex + 1 >= cards.length) {
      onComplete(newResults);
    } else {
      setCurrentIndex(prev => prev + 1);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ height: 3, backgroundColor: COLORS.border }}>
        <View style={{ height: 3, backgroundColor: COLORS.success, width: `${progress}%` }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 }}>
        <TouchableOpacity onPress={onExit}>
          <Text style={{ fontSize: 20, color: COLORS.textMuted }}>✕</Text>
        </TouchableOpacity>
        <Text style={{ fontSize: 14, color: COLORS.textSecondary, fontWeight: '600' }}>
          {currentIndex + 1}/{cards.length}
        </Text>
        <View style={{ backgroundColor: COLORS.surfaceLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
          <Text style={{ fontSize: 11, color: COLORS.info, fontWeight: '600', textTransform: 'uppercase' }}>{card.type}</Text>
        </View>
      </View>
      <ScrollView style={{ flex: 1, padding: 16 }}>
        <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 24, marginBottom: 20, borderWidth: 1, borderColor: COLORS.border }}>
          <Text style={{ fontSize: 18, color: COLORS.text, lineHeight: 26, fontWeight: '500' }}>{card.front}</Text>
        </View>
        {!showAnswer && (
          <View>
            <TextInput
              style={{
                backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1,
                borderColor: COLORS.border, padding: 16, color: COLORS.text, fontSize: 15,
                minHeight: 100, textAlignVertical: 'top', marginBottom: 12,
              }}
              value={userAnswer}
              onChangeText={setUserAnswer}
              placeholder="Type your answer..."
              placeholderTextColor={COLORS.textMuted}
              multiline
            />
            <TouchableOpacity
              style={[
                { backgroundColor: COLORS.accent, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
                !userAnswer.trim() && { opacity: 0.4 },
              ]}
              onPress={evaluateAnswer}
              disabled={!userAnswer.trim() || evaluating}
            >
              <Text style={{ color: COLORS.bg, fontWeight: '700', fontSize: 15 }}>
                {evaluating ? 'Evaluating...' : 'Check Answer'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        {showAnswer && (
          <View>
            {aiEval && (
              <View style={{ backgroundColor: COLORS.surfaceLight, borderRadius: 12, padding: 16, marginBottom: 16 }}>
                <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 }}>
                  {aiEval.quality >= 3 ? '✅' : '🔄'} Score: {aiEval.quality}/5
                </Text>
                <Text style={{ fontSize: 14, color: COLORS.textSecondary, lineHeight: 20, marginBottom: 8 }}>{aiEval.feedback}</Text>
                <Text style={{ fontSize: 13, color: COLORS.gold, fontStyle: 'italic' }}>{aiEval.keyInsight}</Text>
              </View>
            )}
            <View style={{ backgroundColor: '#14532d20', borderRadius: 12, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: COLORS.success + '40' }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: COLORS.success, letterSpacing: 1, marginBottom: 8 }}>IDEAL ANSWER</Text>
              <Text style={{ fontSize: 14, color: COLORS.text, lineHeight: 22 }}>{card.back}</Text>
            </View>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 12 }}>How well did you know this?</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { q: 1, label: 'Forgot', color: COLORS.danger },
                { q: 3, label: 'Hard',   color: COLORS.warning },
                { q: 4, label: 'Good',   color: COLORS.info },
                { q: 5, label: 'Easy',   color: COLORS.success },
              ].map(({ q, label, color }) => (
                <TouchableOpacity
                  key={q}
                  style={{ flex: 1, borderWidth: 1, borderColor: color, borderRadius: 10, paddingVertical: 14, alignItems: 'center' }}
                  onPress={() => rateAndContinue(q)}
                >
                  <Text style={{ fontWeight: '700', fontSize: 13, color }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

// ============================================================================
// GURU JOURNAL
// ============================================================================
const GuruJournal = ({ lessonId, onClose }) => {
  const [entries, setEntries] = useState([]);
  const [newEntry, setNewEntry] = useState('');
  const [entryType, setEntryType] = useState('insight');

  useEffect(() => { loadEntries(); }, []);

  const loadEntries = async () => {
    try {
      const data = await AsyncStorage.getItem(`@journal_${lessonId}`);
      if (data) setEntries(JSON.parse(data));
    } catch (e) {}
  };

  const saveEntry = async () => {
    if (!newEntry.trim()) return;
    const entry = {
      id: Date.now().toString(),
      text: newEntry.trim(),
      type: entryType,
      timestamp: new Date().toISOString(),
      lessonId,
    };
    const updated = [entry, ...entries];
    setEntries(updated);
    setNewEntry('');
    await AsyncStorage.setItem(`@journal_${lessonId}`, JSON.stringify(updated));
  };

  const typeConfig = {
    insight:    { label: 'Insight',    emoji: '💡', color: COLORS.gold },
    question:   { label: 'Question',   emoji: '❓', color: COLORS.info },
    connection: { label: 'Connection', emoji: '🔗', color: COLORS.success },
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: COLORS.text }}>Learning Journal</Text>
          <TouchableOpacity onPress={onClose}>
            <Text style={{ fontSize: 16, color: COLORS.info, fontWeight: '600' }}>Done</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, padding: 16, paddingBottom: 8 }}>
          {Object.entries(typeConfig).map(([key, config]) => (
            <TouchableOpacity
              key={key}
              style={[
                { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
                entryType === key && { borderColor: config.color, backgroundColor: config.color + '15' },
              ]}
              onPress={() => setEntryType(key)}
            >
              <Text style={{ fontSize: 12, color: COLORS.text, fontWeight: '600' }}>{config.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 }}>
          <TextInput
            style={{
              flex: 1, backgroundColor: COLORS.surface, borderRadius: 10, borderWidth: 1,
              borderColor: COLORS.border, padding: 12, color: COLORS.text, fontSize: 14, minHeight: 50,
            }}
            value={newEntry}
            onChangeText={setNewEntry}
            placeholder="What did you realize?"
            placeholderTextColor={COLORS.textMuted}
            multiline
          />
          <TouchableOpacity
            style={[
              { backgroundColor: COLORS.accent, borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
              !newEntry.trim() && { opacity: 0.3 },
            ]}
            onPress={saveEntry}
            disabled={!newEntry.trim()}
          >
            <Text style={{ color: COLORS.bg, fontWeight: '700' }}>Add</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          data={entries}
          keyExtractor={item => item.id}
          renderItem={({ item }) => {
            const config = typeConfig[item.type] || typeConfig.insight;
            return (
              <View style={{ backgroundColor: COLORS.surface, borderRadius: 10, padding: 14, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: config.color, marginHorizontal: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', marginBottom: 4, color: COLORS.textMuted }}>{config.emoji} {config.label}</Text>
                <Text style={{ fontSize: 14, color: COLORS.text, lineHeight: 20 }}>{item.text}</Text>
                <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 6 }}>{new Date(item.timestamp).toLocaleDateString()}</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={{ textAlign: 'center', color: COLORS.textMuted, marginTop: 40, fontSize: 14 }}>
              Your journal is empty. Start capturing insights!
            </Text>
          }
        />
      </SafeAreaView>
    </Modal>
  );
};

// ============================================================================
// CURRICULUM
// ============================================================================
const CURRICULUM = {
  'ai-engineering': {
    id: 'ai-engineering',
    name: 'AI Engineering',
    description: 'Master the systems that power modern AI',
    lessons: [
      {
        id: 'llm-from-scratch',
        title: 'Large Language Models from Scratch',
        subtitle: 'The complete picture of how LLMs actually work',
        category: 'AI Engineering',
        creator: 'Andrej Karpathy',
        duration: '60 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/zjkBMFhNj_g/maxresdefault.jpg',
        videoId: 'zjkBMFhNj_g',
        mode: 'concept',
        coreQuestion: "If LLMs are 'just' predicting the next token, how do they exhibit reasoning, creativity, and apparent understanding?",
        openingMessage: "An LLM is trained with a simple objective: predict the next word. Yet GPT-4 can write poetry, debug code, and explain quantum physics. There's a profound gap between 'predict next token' and 'appear intelligent.' I want you to think deeply: what happens during training that bridges this gap?",
        firstPrinciples: [
          "Prediction requires compression — to predict well, you must model the underlying structure",
          "Language encodes world knowledge — predicting language means modeling reality",
          "Scale changes capabilities discontinuously — emergent abilities appear at thresholds",
          "The training objective shapes the learned representation",
          "Tokenization determines what the model can 'see' and reason about",
        ],
        surfaceAnswers: [
          "It learns patterns from lots of data",
          "It's just autocomplete",
          "More parameters means smarter",
          "It memorizes the training data",
        ],
      },
      {
        id: 'build-gpt',
        title: "Let's Build GPT from Scratch",
        subtitle: 'Implementing transformers line by line',
        category: 'AI Engineering',
        creator: 'Andrej Karpathy',
        duration: '120 min',
        xp: 800,
        thumbnail: 'https://img.youtube.com/vi/kCc8FmEb1nY/maxresdefault.jpg',
        videoId: 'kCc8FmEb1nY',
        mode: 'code',
        coreQuestion: "Why does the specific architecture of transformers — attention, layer norms, residual connections — work so remarkably well?",
        openingMessage: "We're going to build a GPT from scratch. But I don't want you to just follow along — I want you to understand why each piece exists.",
        firstPrinciples: [
          "Attention computes dynamic, content-based routing of information",
          "Residual connections enable gradient flow and ensemble-like behavior",
          "Layer normalization stabilizes training dynamics",
          "Position encodings inject sequence order into a permutation-invariant architecture",
          "The feedforward layers provide per-position nonlinear transformation capacity",
        ],
        surfaceAnswers: [
          "Just follow the architecture diagram",
          "Use PyTorch's nn.Transformer",
          "Attention helps the model focus",
          "More layers = more abstraction",
        ],
      },
      {
        id: 'neural-networks-fundamentals',
        title: 'Neural Networks: The Math You Need',
        subtitle: 'Backpropagation and gradient descent from first principles',
        category: 'AI Engineering',
        creator: '3Blue1Brown',
        duration: '60 min',
        xp: 500,
        thumbnail: 'https://img.youtube.com/vi/aircAruvnKk/maxresdefault.jpg',
        videoId: 'aircAruvnKk',
        mode: 'concept',
        coreQuestion: "How can adjusting millions of random numbers through calculus lead to systems that recognize faces, understand speech, and generate art?",
        openingMessage: "A neural network starts as random noise — millions of numbers with no meaning. After training, those same numbers encode knowledge. The only tool we use is calculus — specifically, gradients. How does following gradients in a million-dimensional space lead to intelligence?",
        firstPrinciples: [
          "Gradients point toward locally better solutions in parameter space",
          "Composition of simple functions creates expressive power",
          "The loss landscape's geometry determines what solutions are reachable",
          "Representations emerge: networks learn useful coordinate systems for data",
          "Generalization requires the loss landscape to have good inductive biases",
        ],
        surfaceAnswers: [
          "Backpropagation adjusts weights",
          "Use gradient descent to minimize loss",
          "Deep networks learn hierarchical features",
          "Just use Adam optimizer",
        ],
      },
      {
        id: 'rag-systems',
        title: 'RAG Systems: Retrieval Augmented Generation',
        subtitle: 'Giving LLMs access to knowledge',
        category: 'AI Engineering',
        creator: 'AI Engineering',
        duration: '45 min',
        xp: 550,
        thumbnail: 'https://img.youtube.com/vi/T-D1OfcDW1M/maxresdefault.jpg',
        videoId: 'T-D1OfcDW1M',
        mode: 'code',
        coreQuestion: "Why is retrieval + generation more powerful than either alone, and what are the fundamental tradeoffs in RAG system design?",
        openingMessage: "LLMs have a knowledge cutoff and hallucinate facts. The obvious solution: let them search for information. But RAG systems are surprisingly tricky to get right.",
        firstPrinciples: [
          "Retrieval converts an open-domain problem into a closed-domain one",
          "Embedding similarity is not semantic equivalence",
          "Chunk boundaries determine what knowledge is retrievable",
          "Context window is a fixed budget — retrieval competes with reasoning space",
          "The retriever and generator must be calibrated: garbage in, garbage out",
        ],
        surfaceAnswers: [
          "Use vector databases for semantic search",
          "Chunk documents and embed them",
          "Just stuff context into the prompt",
          "Use LangChain",
        ],
      },
      {
        id: 'ai-agents',
        title: 'Building AI Agents That Actually Work',
        subtitle: 'From chatbots to autonomous systems',
        category: 'AI Engineering',
        creator: 'AI Engineering',
        duration: '50 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/sal78ACtGTc/maxresdefault.jpg',
        videoId: 'sal78ACtGTc',
        mode: 'code',
        coreQuestion: "What's the difference between an LLM that uses tools and a true agent? What enables autonomy?",
        openingMessage: "Everyone's building 'AI agents' but most are just chatbots with function calling. A true agent has a goal, makes plans, takes actions, observes results, and adapts.",
        firstPrinciples: [
          "Agency requires a goal representation and progress measurement",
          "Planning over actions is harder than planning over tokens",
          "Tools extend capabilities but increase failure modes",
          "Memory systems determine what context persists",
          "Agents need uncertainty quantification to know when to ask for help",
        ],
        surfaceAnswers: [
          "Use function calling / tool use",
          "Chain prompts together",
          "Give the LLM a system prompt",
          "Use an agent framework",
        ],
      },
      {
        id: 'prompt-engineering-deep',
        title: 'Prompt Engineering: The Hidden Complexity',
        subtitle: 'Why prompts work and when they fail',
        category: 'AI Engineering',
        creator: 'AI Engineering',
        duration: '40 min',
        xp: 450,
        thumbnail: 'https://img.youtube.com/vi/jC4v5AS4RIM/maxresdefault.jpg',
        videoId: 'jC4v5AS4RIM',
        mode: 'concept',
        coreQuestion: "Why do small changes in prompt wording cause dramatically different outputs? What's actually happening?",
        openingMessage: "Add 'think step by step' and accuracy jumps 30%. Rephrase a question and the model contradicts itself. Prompting looks like magic, but there's structure underneath.",
        firstPrinciples: [
          "Prompts select among the model's learned behaviors/capabilities",
          "In-context learning is approximate Bayesian inference",
          "Token-level probability != task-level reliability",
          "The model's training distribution determines what prompts work",
          "Few-shot examples establish a prior over response format and content",
        ],
        surfaceAnswers: [
          "Be specific and clear",
          "Use examples",
          "Tell it to think step by step",
          "Try different phrasings",
        ],
      },
      {
        id: 'llm-eval-safety',
        title: 'Evaluating and Hardening LLM Systems',
        subtitle: 'From happy-path demos to production safety',
        category: 'AI Engineering',
        creator: 'AI Engineering',
        duration: '45 min',
        xp: 550,
        thumbnail: 'https://img.youtube.com/vi/2IK3DFHRFfw/maxresdefault.jpg',
        videoId: '2IK3DFHRFfw',
        mode: 'concept',
        coreQuestion: "Why do LLM systems that look great in demos fail in real users' hands?",
        openingMessage: "You build an LLM feature, test it with a few prompts, and it looks brilliant. Then you ship it and users immediately find failure cases you never imagined.",
        firstPrinciples: [
          "You get what you measure — metrics shape system behavior",
          "Coverage matters more than individual clever test cases",
          "Adversarial inputs reveal capabilities normal testing misses",
          "Guardrails must fail closed, not open, under uncertainty",
          "Human feedback is expensive; use it where it changes decisions",
        ],
        surfaceAnswers: [
          "Add more unit tests",
          "Just use OpenAI's moderation API",
          "Lower temperature to make it safer",
          "Ask users to report bad behavior",
        ],
      },
      {
        id: 'mlops-foundations',
        title: 'MLOps Foundations for LLM Products',
        subtitle: 'Shipping models as reliable products',
        category: 'AI Engineering',
        creator: 'MLOps',
        duration: '50 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/06-AZXmwHjo/maxresdefault.jpg',
        videoId: '06-AZXmwHjo',
        mode: 'code',
        coreQuestion: "Training a model is one thing. Keeping it correct, fast, and cheap in production is another. Why is MLOps its own discipline?",
        openingMessage: "Most ML projects die after the first demo. The model worked once on a notebook, but no one is confident enough to depend on it.",
        firstPrinciples: [
          "Data distribution shifts over time; monitoring is mandatory",
          "Models and data are coupled — version both together",
          "Rollouts must be gradual and reversible",
          "Feedback loops can amplify small mistakes into large failures",
          "Cost and latency are product features, not infra details",
        ],
        practicalProject: {
          title: "The Drift Detector",
          description: "Build a monitoring system that detects when a model's input data has significantly changed from its training data.",
          steps: [
            "Create a 'baseline' distribution of features from a training dataset",
            "Simulate a 'drift' event by modifying the distribution of a key feature",
            "Implement a statistical test (like Kolmogorov-Smirnov) to compare distributions",
            "Trigger an alert when the drift exceeds a predefined threshold",
          ],
        },
        surfaceAnswers: [
          "Put the model behind an API",
          "Use CI/CD and you're done",
          "Retrain once a month",
          "Scale with more GPUs if it's slow",
        ],
      },
      {
        id: 'ai-product-thinking',
        title: 'AI Product Thinking',
        subtitle: 'Designing features around capabilities, not hype',
        category: 'AI Engineering',
        creator: 'Product Engineering',
        duration: '40 min',
        xp: 500,
        thumbnail: 'https://img.youtube.com/vi/3ZDSdMpczXE/maxresdefault.jpg',
        videoId: '3ZDSdMpczXE',
        mode: 'code',
        coreQuestion: "How do you build AI projects that solve real-world problems and demonstrate production-level engineering skills?",
        openingMessage: "The difference between a demo and a product is engineering. Most AI projects are just API calls in a notebook.",
        firstPrinciples: [
          "Start with a high-value problem, not a cool model",
          "Production AI requires robust data pipelines and evaluation",
          "The best AI projects solve a specific job-to-be-done",
          "User experience determines if AI intelligence is useful",
          "Reliability and latency are as important as accuracy",
        ],
        practicalProject: {
          title: "Production-Ready AI Agent",
          description: "Build an AI agent using SerpAPI and LangChain that can research a topic and generate a structured report.",
          steps: [
            "Setup SerpAPI for real-time web search access",
            "Implement an agentic loop (ReAct pattern) for iterative research",
            "Add a validation layer to check for hallucinations",
            "Deploy as a simple API with monitoring",
          ],
        },
        surfaceAnswers: [
          "Just use a popular model",
          "Build a generic chatbot",
          "Focus only on prompt engineering",
          "More features are always better",
        ],
      },
      {
        id: 'interpretability-ai-models',
        title: 'Interpretability of AI Models',
        subtitle: 'Understanding why AI makes the decisions it does',
        category: 'AI Engineering',
        creator: 'AI Ethics & Safety',
        duration: '50 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/ZRckw_fE56Q/maxresdefault.jpg',
        videoId: 'ZRckw_fE56Q',
        mode: 'concept',
        coreQuestion: "If an AI model makes a critical decision, how can we understand the reasoning behind it?",
        openingMessage: "Modern AI models are often 'black boxes.' In high-stakes applications, simply knowing 'what' the AI decided isn't enough; we need to know 'why.'",
        firstPrinciples: [
          "Interpretability builds trust and facilitates debugging",
          "Local explanations focus on individual predictions; global on overall model behavior",
          "Trade-offs exist between model performance and interpretability",
          "Feature importance methods highlight influential inputs",
          "Counterfactual explanations show what minimal change would alter a prediction",
        ],
        practicalProject: {
          title: "Model Debugger with SHAP",
          description: "Use the SHAP library to explain the predictions of a complex Gradient Boosted Model.",
          steps: [
            "Train a simple XGBoost model on a tabular dataset",
            "Generate SHAP values for individual predictions",
            "Create summary plots to understand global feature importance",
            "Identify a prediction where the model was confident but wrong",
          ],
        },
        surfaceAnswers: [
          "Just look at the code",
          "It's too complex to understand",
          "AI explains itself",
          "Only simple models are interpretable",
        ],
      },
      {
        id: 'adversarial-robustness-llms',
        title: 'Adversarial Robustness in LLMs',
        subtitle: 'Protecting models from malicious inputs and subtle attacks',
        category: 'AI Engineering',
        creator: 'AI Safety Research',
        duration: '55 min',
        xp: 650,
        thumbnail: 'https://img.youtube.com/vi/zqyue-KI6QM/maxresdefault.jpg',
        videoId: 'zqyue-KI6QM',
        mode: 'code',
        coreQuestion: "How do you systematically test and harden AI systems against malicious inputs?",
        openingMessage: "Adversarial robustness isn't just theoretical; it's a security requirement for production AI.",
        firstPrinciples: [
          "Security is a process of identifying and mitigating specific attack vectors",
          "Adversarial examples exploit the gap between model training and real-world noise",
          "Robustness must be measured quantitatively using standard benchmarks",
          "Defensive distillation and adversarial training are active hardening techniques",
          "A robust system fails gracefully when under attack",
        ],
        practicalProject: {
          title: "AI Security Hardening",
          description: "Use the Adversarial Robustness Toolbox (ART) to test a simple classifier against common attacks.",
          steps: [
            "Install and configure the ART library",
            "Generate FGSM attacks against a model",
            "Evaluate the drop in model accuracy under attack",
            "Apply a preprocessing defense and remeasure the security margin",
          ],
        },
        surfaceAnswers: [
          "Just filter bad words",
          "Train on more diverse data",
          "Use a stronger LLM",
          "Add a warning label",
        ],
      },
    ],
  },
  'data-engineering': {
    id: 'data-engineering',
    name: 'Data Engineering',
    description: 'Build systems that move and transform data at scale',
    lessons: [
      {
        id: 'data-pipelines-first-principles',
        title: "Data Pipelines: Why They're Hard",
        subtitle: 'The fundamental challenges of moving data',
        category: 'Data Engineering',
        creator: 'Data Engineering',
        duration: '40 min',
        xp: 500,
        thumbnail: 'https://img.youtube.com/vi/VtzvF17ysbc/maxresdefault.jpg',
        videoId: 'VtzvF17ysbc',
        mode: 'concept',
        coreQuestion: "Moving data from A to B seems trivial. Why do companies have entire teams dedicated to it?",
        openingMessage: "Here's a job: every hour, copy new rows from a production database to a warehouse. Sounds like a weekend project. But companies hire teams of engineers for this. What makes it hard?",
        firstPrinciples: [
          "Distributed systems have no global clock — 'new' is ambiguous",
          "Networks are unreliable — partial failure is normal",
          "Schema is a contract — changes break downstream systems",
          "Idempotency: running twice must equal running once",
          "Exactly-once delivery is impossible; pick at-least-once or at-most-once",
        ],
        practicalProject: {
          title: "The Idempotent Loader",
          description: "Build a script that loads data from a CSV to a SQL database that can be safely restarted without duplicates.",
          steps: [
            "Create a database table with a 'natural key'",
            "Implement UPSERT logic using SQL",
            "Simulate a network failure mid-upload and restart",
            "Verify the final state has no duplicates",
          ],
        },
        surfaceAnswers: [
          "Use Airflow to schedule jobs",
          "Add retries and error handling",
          "Store everything in a data lake",
          "Use a managed ETL service",
        ],
      },
      {
        id: 'kafka-deep-dive',
        title: 'Apache Kafka: Distributed Streaming',
        subtitle: 'Understanding event streaming from first principles',
        category: 'Data Engineering',
        creator: 'Data Engineering',
        duration: '55 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/Ch5VhJzaoaI/maxresdefault.jpg',
        videoId: 'Ch5VhJzaoaI',
        mode: 'concept',
        coreQuestion: "Why did Kafka become the backbone of modern data infrastructure?",
        openingMessage: "LinkedIn built Kafka because databases weren't enough. Kafka treats data as a log — an append-only sequence of events. This simple abstraction turns out to be incredibly powerful.",
        firstPrinciples: [
          "The log is the fundamental data structure of distributed systems",
          "Ordering within a partition is guaranteed; across partitions is not",
          "Consumer groups enable parallel processing with coordination",
          "Retention policies determine how long history exists",
          "Compaction transforms logs into materialized state",
        ],
        practicalProject: {
          title: "Real-time Event Streamer",
          description: "Implement a producer-consumer system that handles real-time stock price updates.",
          steps: [
            "Set up a local Kafka or Redpanda instance",
            "Build a producer that emits simulated price events",
            "Build a consumer that calculates a 5-minute moving average",
            "Scale by adding more consumers to the same group",
          ],
        },
        surfaceAnswers: [
          "Kafka is a message queue",
          "Use it for microservices communication",
          "It's faster than databases",
          "Just set up topics and partitions",
        ],
      },
      {
        id: 'data-modeling',
        title: 'Data Modeling for Analytics',
        subtitle: 'Star schemas, denormalization, and why structure matters',
        category: 'Data Engineering',
        creator: 'Data Engineering',
        duration: '45 min',
        xp: 500,
        thumbnail: 'https://img.youtube.com/vi/lWPiSZf7-uQ/maxresdefault.jpg',
        videoId: 'lWPiSZf7-uQ',
        mode: 'concept',
        coreQuestion: "Why do we model data differently for analytics than for applications?",
        openingMessage: "In application databases, we normalize to avoid redundancy. In analytics, we denormalize aggressively. Same data, opposite approaches. Why?",
        firstPrinciples: [
          "Normalization optimizes for write consistency; denormalization for read performance",
          "The grain of a fact table determines what questions are answerable",
          "Slowly changing dimensions capture history; the type determines how",
          "Conformed dimensions enable cross-domain analysis",
          "Pre-aggregation trades flexibility for speed",
        ],
        practicalProject: {
          title: "The Star Schema Architect",
          description: "Design a dimensional model for a retail business.",
          steps: [
            "Identify the Fact and its grain",
            "Design Dimension tables for Products, Customers, Dates",
            "Implement a Type 2 Slowly Changing Dimension",
            "Write a SQL query to calculate monthly revenue per category",
          ],
        },
        surfaceAnswers: [
          "Use star schema for warehouses",
          "Create fact and dimension tables",
          "Denormalize for performance",
          "Use dbt for transformations",
        ],
      },
      {
        id: 'distributed-sql',
        title: 'SQL Query Execution Deep Dive',
        subtitle: 'What happens when you run a query',
        category: 'Data Engineering',
        creator: 'Data Engineering',
        duration: '50 min',
        xp: 550,
        thumbnail: 'https://img.youtube.com/vi/BHwzDmr6d7s/maxresdefault.jpg',
        videoId: 'BHwzDmr6d7s',
        mode: 'code',
        coreQuestion: "Why can the same SQL query be fast or slow depending on how the optimizer chooses to execute it?",
        openingMessage: "You write SELECT * FROM orders JOIN customers ON... The database returns results. But between query and results, a complex planning process occurs.",
        firstPrinciples: [
          "The optimizer transforms declarative SQL into imperative execution plans",
          "Cost estimation depends on statistics about data distribution",
          "Join order can change complexity from O(n) to O(n²)",
          "Indexes trade write overhead for read performance",
          "The optimizer can only choose among plans it considers",
        ],
        practicalProject: {
          title: "Query Optimizer Lab",
          description: "Analyze a slow query and make it 100x faster.",
          steps: [
            "Create a table with 1 million rows of random data",
            "Run a complex JOIN and use EXPLAIN ANALYZE",
            "Replace a Sequential Scan with an Index Scan",
            "Rewrite a subquery as a JOIN",
          ],
        },
        surfaceAnswers: [
          "Add indexes to make queries faster",
          "Use EXPLAIN to see the query plan",
          "Avoid SELECT *",
          "Denormalize to avoid joins",
        ],
      },
      {
        id: 'data-mesh-architectures',
        title: 'Data Mesh Architectures',
        subtitle: 'Decentralizing data ownership and governance',
        category: 'Data Engineering',
        creator: 'Zhamak Dehghani',
        duration: '60 min',
        xp: 700,
        thumbnail: 'https://img.youtube.com/vi/CDWp_xyCdzw/maxresdefault.jpg',
        videoId: 'CDWp_xyCdzw',
        mode: 'concept',
        coreQuestion: "Why is centralizing data ownership often insufficient for large organizations?",
        openingMessage: "As organizations grow, central data teams become bottlenecks. Data Mesh proposes a radical shift: treat data as a product, owned by domain teams.",
        firstPrinciples: [
          "Data as a product: discoverable, addressable, trustworthy, self-describing, secure",
          "Domain-oriented ownership: teams own their data end-to-end",
          "Self-serve data platform: infrastructure as a platform for data products",
          "Federated computational governance: global rules, local execution",
          "Interoperability through standardization: common formats and protocols",
        ],
        practicalProject: {
          title: "Data Product Blueprint",
          description: "Define the specification for a Sales Data Product following Data Mesh principles.",
          steps: [
            "Define the Output Port (e.g., S3 + Glue Catalog)",
            "Specify SLOs for data freshness and quality",
            "Implement a data quality check with Great Expectations",
            "Create a Discovery document explaining schema and lineage",
          ],
        },
        surfaceAnswers: [
          "Just use microservices for data",
          "It's about breaking up the data team",
          "Another name for distributed databases",
          "It's too complex for most companies",
        ],
      },
      {
        id: 'fde-mindset',
        title: 'The FDE Mindset',
        subtitle: 'Engineering at the customer frontier',
        category: 'Forward Deployed Engineering',
        creator: 'Palantir Engineering',
        duration: '35 min',
        xp: 450,
        thumbnail: 'https://img.youtube.com/vi/cdiD-9MMpb0/maxresdefault.jpg',
        videoId: 'cdiD-9MMpb0',
        mode: 'concept',
        coreQuestion: "Why do companies deploy their best engineers to sit with customers?",
        openingMessage: "Palantir sends senior engineers to work on-site with customers for months or years. Not support staff — their best people. This seems inefficient: why not build reusable products that scale?",
        firstPrinciples: [
          "The map is not the territory: specs differ from actual workflows",
          "Trust is earned through presence and delivered results",
          "Edge cases dominate: enterprise reality is messier than any abstraction",
          "Speed of iteration beats perfection of plan",
          "The person closest to the problem should have authority to solve it",
        ],
        practicalProject: {
          title: "The Workflow Shadow",
          description: "Perform a virtual shadow of a user's workflow and design a tool that removes their biggest friction point.",
          steps: [
            "Interview a user about a repetitive task",
            "Map out every click and decision point",
            "Identify one step that can be automated",
            "Build a prototype and get feedback",
          ],
        },
        surfaceAnswers: [
          "FDEs customize software for customers",
          "It's like consulting but technical",
          "They bridge product and customer needs",
          "Enterprise deals need hand-holding",
        ],
      },
      {
        id: 'rapid-prototyping',
        title: 'Rapid Prototyping Under Pressure',
        subtitle: 'Building solutions in hours, not months',
        category: 'Forward Deployed Engineering',
        creator: 'FDE Patterns',
        duration: '40 min',
        xp: 500,
        thumbnail: 'https://img.youtube.com/vi/ZXsQAXx_ao0/maxresdefault.jpg',
        videoId: 'ZXsQAXx_ao0',
        mode: 'code',
        coreQuestion: "How do you build something useful in days when normal development takes months?",
        openingMessage: "A customer has an urgent problem. They need a working solution by Friday. You have four days, incomplete requirements, and no existing codebase.",
        firstPrinciples: [
          "Scope is negotiable; time often isn't — find the minimal viable solution",
          "Working software beats comprehensive documentation",
          "Validate assumptions with prototypes, not meetings",
          "Technical debt is acceptable if you know you're taking it on",
          "The first solution won't be right — design for learning",
        ],
        practicalProject: {
          title: "The 24-Hour Prototype",
          description: "Build a functional prototype for a data problem within a strict 24-hour time limit.",
          steps: [
            "Define the North Star metric",
            "Identify the 80/20 of features",
            "Build the core engine in Python/Node",
            "Demo to a peer and list 3 things to fix later",
          ],
        },
        surfaceAnswers: [
          "Work longer hours",
          "Use no-code tools",
          "Skip testing to go faster",
          "Copy existing solutions",
        ],
      },
      {
        id: 'system-design-reality',
        title: 'System Design in the Real World',
        subtitle: 'Beyond whiteboard interviews',
        category: 'Forward Deployed Engineering',
        creator: 'System Design',
        duration: '55 min',
        xp: 600,
        thumbnail: 'https://img.youtube.com/vi/i7twT3x5yv8/maxresdefault.jpg',
        videoId: 'i7twT3x5yv8',
        mode: 'concept',
        coreQuestion: "Why do elegant system designs fail when they meet production?",
        openingMessage: "System design interviews test a sanitized version of reality. In practice, you inherit legacy systems, work with incomplete requirements, face budget constraints, and deal with organizational politics.",
        firstPrinciples: [
          "The best architecture depends on team size, skills, and organizational structure",
          "Constraints (budget, time, legacy) shape design more than ideals",
          "Operational complexity often outweighs development complexity",
          "Reversibility matters: prefer decisions you can undo",
          "The system includes humans: consider who maintains it",
        ],
        surfaceAnswers: [
          "Follow microservices best practices",
          "Use Kubernetes for everything",
          "Design for scale from day one",
          "Draw boxes and arrows",
        ],
      },
      {
        id: 'technical-communication',
        title: 'Technical Communication Mastery',
        subtitle: 'Explaining complex systems to anyone',
        category: 'Forward Deployed Engineering',
        creator: 'Engineering Leadership',
        duration: '35 min',
        xp: 450,
        thumbnail: 'https://img.youtube.com/vi/Unzc731iCUY/maxresdefault.jpg',
        videoId: 'Unzc731iCUY',
        mode: 'concept',
        coreQuestion: "Why do brilliant engineers often fail to communicate effectively?",
        openingMessage: "You understand a complex system deeply. Now explain it to: (1) an executive, (2) a customer, (3) a new engineer. Same knowledge, three completely different explanations.",
        firstPrinciples: [
          "Communication is about the receiver, not the sender",
          "Analogies bridge from known to unknown",
          "Abstraction level must match audience expertise",
          "Stories stick better than specifications",
          "The curse of knowledge: experts forget what's confusing",
        ],
        practicalProject: {
          title: "The Expert-to-Layman Translation",
          description: "Take a complex technical concept and explain it to three different personas.",
          steps: [
            "Write a 1-sentence Executive Summary",
            "Write a 1-paragraph explanation for a PM using an analogy",
            "Create a 3-step Mental Model for a junior engineer",
            "Replace 2 jargon terms with plain English",
          ],
        },
        surfaceAnswers: [
          "Use simple words",
          "Make slides with diagrams",
          "Avoid jargon",
          "Be concise",
        ],
      },
      {
        id: 'observability-fdes',
        title: 'Observability for FDEs',
        subtitle: 'Seeing inside the black box of customer deployments',
        category: 'Forward Deployed Engineering',
        creator: 'FDE Patterns',
        duration: '45 min',
        xp: 550,
        thumbnail: 'https://img.youtube.com/vi/FZRpQOaePFU/maxresdefault.jpg',
        videoId: 'FZRpQOaePFU',
        mode: 'concept',
        coreQuestion: "How do you diagnose problems in complex systems where you have limited access?",
        openingMessage: "When your software runs on a customer's infrastructure, you lose direct visibility. Logs are often inaccessible, metrics sparse, debugging tools restricted. Yet you're responsible.",
        firstPrinciples: [
          "Telemetry must be designed in, not bolted on",
          "Logs, metrics, and traces provide complementary views",
          "Contextual information is crucial for understanding events",
          "Alerting should be actionable, not noisy",
          "Observability is a product feature for FDEs",
        ],
        practicalProject: {
          title: "The Air-Gapped Debugger",
          description: "Design a Diagnostic Bundle that can be generated with one command.",
          steps: [
            "Write a script that collects sanitized logs and system metrics",
            "Implement a Heartbeat metric",
            "Design structured JSON errors with Context IDs",
            "Create a Troubleshooting Playbook mapping errors to fixes",
          ],
        },
        surfaceAnswers: [
          "Ask the customer for logs",
          "Just use print statements",
          "It's the customer's problem",
          "Hope it doesn't break",
        ],
      },
      {
        id: 'debug-rag-outage',
        title: 'The RAG System is Down',
        subtitle: 'Diagnose and fix a critical RAG system failure',
        category: 'AI Engineering',
        creator: 'Kesandu Guru',
        duration: '90 min',
        xp: 750,
        thumbnail: 'https://img.youtube.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
        videoId: 'dQw4w9WgXcQ',
        mode: 'debug',
        scenario: {
          description: "Your RAG system was working for 2 customers. You expanded to 7. Now summaries are wrong.",
          clues: [
            { id: 'clue-1', label: 'Token Usage',        value: '3.5x pre-rollout',              revealed: true },
            { id: 'clue-2', label: 'Redis Policy Change', value: 'allkeys-lru → volatile-lru',    revealed: false },
            { id: 'clue-3', label: 'Error Rate',          value: 'Validation rejections up 2.75x', revealed: false },
            { id: 'clue-4', label: 'Latency',             value: 'Unchanged',                     revealed: false },
          ],
          rootCauses: [
            { id: 'rc-1', text: 'Context window overflow from increased data volume', difficulty: 'core' },
            { id: 'rc-2', text: 'Redis serving stale cached results',                difficulty: 'intermediate' },
            { id: 'rc-3', text: 'Cross-tenant retrieval contamination',              difficulty: 'advanced' },
          ],
        },
        coreQuestion: 'What is the root cause of the RAG system failure?',
        openingMessage: "Your RAG system was working for 2 customers. You expanded to 7. Now summaries are wrong.",
        firstPrinciples: [
          "Context window overflow from scaling",
          "Cache invalidation issues",
          "Multi-tenant data isolation",
        ],
        surfaceAnswers: [],
        evaluation: {
          depth_0: 'Lists generic causes without connecting to evidence',
          depth_1: 'Identifies one cause connected to a specific clue',
          depth_2: 'Identifies multiple causes with evidence-based reasoning',
          depth_3: 'Ranks causes by likelihood and explains the chain of failure',
          depth_4: 'Can predict what NEW symptoms each cause would produce',
        },
      },
    ],
  },
  'guru-labs': {
    id: 'guru-labs',
    name: 'Guru Labs',
    description: 'Deep-dive implementation projects for true mastery',
    lessons: [
      {
        id: 'transformer-from-scratch',
        title: 'Transformer from Scratch',
        subtitle: 'Coding the architecture that changed AI',
        category: 'Guru Labs',
        creator: 'Andrej Karpathy',
        duration: '120 min',
        xp: 2000,
        thumbnail: 'https://img.youtube.com/vi/kCc8FmEb1nY/maxresdefault.jpg',
        videoId: 'kCc8FmEb1nY',
        mode: 'code',
        coreQuestion: "How does the Transformer architecture actually work at the tensor level?",
        openingMessage: "To truly understand LLMs, you must build one. We're building Attention, multi-head layers, and positional encodings from nothing.",
        firstPrinciples: [
          "Attention is a mechanism for weighted information routing",
          "Self-attention allows tokens to look at each other's context",
          "Positional encodings inject sequence order into set-based architectures",
          "Residual connections and layer normalization enable deep training",
          "The softmax function turns raw scores into probabilities",
        ],
        practicalProject: {
          title: "Build a Mini-GPT",
          description: "Follow Karpathy's nanogpt approach to build a character-level language model.",
          steps: [
            "Implement the Bigram Language Model as baseline",
            "Build Multi-Head Attention from scratch",
            "Compose the Transformer Block with residual connections",
            "Train on a GPU and observe loss convergence",
          ],
        },
        surfaceAnswers: [
          "Just use HuggingFace Transformers",
          "It's about having more data",
          "Attention is all you need is just a title",
          "GPT-4 is magic",
        ],
      },
      {
        id: 'containers-from-scratch',
        title: 'Containers from Scratch',
        subtitle: 'Building Docker-like isolation using Linux primitives',
        category: 'Guru Labs',
        creator: 'Liz Rice',
        duration: '45 min',
        xp: 3000,
        thumbnail: 'https://img.youtube.com/vi/8fi7uSYlOdc/maxresdefault.jpg',
        videoId: '8fi7uSYlOdc',
        mode: 'code',
        coreQuestion: "What actually is a 'container', and how does the Linux kernel keep processes from seeing each other?",
        openingMessage: "Containers aren't virtual machines. They are just regular processes with special 'blinkers' on.",
        firstPrinciples: [
          "Namespaces isolate system resources (PID, Net, Mount, UTS)",
          "Control Groups (cgroups) limit and meter resource usage (CPU, RAM)",
          "Chroot/PivotRoot isolates the file system view",
          "A container is just a process with restricted visibility and resources",
          "Images are just tarballs of root filesystems",
        ],
        practicalProject: {
          title: "The Mini-Container",
          description: "Write a Go program that uses unshare and pivot_root to launch an isolated shell.",
          steps: [
            "Use Cloneflags to create new PID and UTS namespaces",
            "Implement pivot_root for filesystem isolation",
            "Setup a basic proc filesystem inside the container",
            "Apply a memory limit using cgroups",
          ],
        },
        surfaceAnswers: [
          "Containers are lightweight virtual machines",
          "Docker uses a hypervisor",
          "Containers share the host's files by default",
          "Namespaces are only for networking",
        ],
      },
    ],
  },
};

// ============================================================================
// PERSISTENCE HOOK
// ============================================================================
function useUserData() {
  const [data, setData] = useState({
    totalXP: 0,
    completedLessons: [],
    lessonProgress: {},
    depthLevels: {},
    unlockedAchievements: [],
  });
  const [streakData, setStreakData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [newAchievement, setNewAchievement] = useState(null);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem('@kesandu_v4'),
      HabitEngine.getStreakData(),
    ]).then(([stored, streak]) => {
      if (stored) setData(JSON.parse(stored));
      setStreakData(streak);
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem('@kesandu_v4', JSON.stringify(data));
  }, [data, loaded]);

  useEffect(() => {
    if (!loaded) return;
    const checkData = { ...data, streakData };
    const unlockedIds = new Set(data.unlockedAchievements || []);
    for (const ach of ACHIEVEMENTS) {
      if (!unlockedIds.has(ach.id) && ach.condition(checkData)) {
        setNewAchievement(ach);
        setData(d => ({
          ...d,
          unlockedAchievements: [...(d.unlockedAchievements || []), ach.id],
        }));
        break;
      }
    }
  }, [data, streakData, loaded]);

  const completeLesson = useCallback(async (lessonId, xp, depthLevel) => {
    setData(d => ({
      ...d,
      totalXP: (d.completedLessons || []).includes(lessonId)
        ? d.totalXP
        : (d.totalXP || 0) + xp,
      completedLessons: (d.completedLessons || []).includes(lessonId)
        ? d.completedLessons
        : [...(d.completedLessons || []), lessonId],
      depthLevels: { ...(d.depthLevels || {}), [lessonId]: depthLevel },
    }));
    const updatedStreak = await HabitEngine.recordActivity();
    setStreakData(updatedStreak);
  }, []);

  const saveProgress = useCallback((lessonId, history) => {
    setData(d => ({
      ...d,
      lessonProgress: {
        ...(d.lessonProgress || {}),
        [lessonId]: { history, updatedAt: Date.now() },
      },
    }));
  }, []);

  return {
    totalXP: data.totalXP || 0,
    completedLessons: data.completedLessons || [],
    lessonProgress: data.lessonProgress || {},
    depthLevels: data.depthLevels || {},
    unlockedAchievements: data.unlockedAchievements || [],
    streakData,
    newAchievement,
    setNewAchievement,
    loaded,
    completeLesson,
    saveProgress,
  };
}

// ============================================================================
// HELPER: Safe user data wrapper
// ============================================================================
function getSafeUserData(userData) {
  return {
    totalXP: userData?.totalXP || 0,
    completedLessons: userData?.completedLessons || [],
    depthLevels: userData?.depthLevels || {},
    streakData: userData?.streakData || null,
    newAchievement: userData?.newAchievement || null,
    setNewAchievement: userData?.setNewAchievement || (() => {}),
    lessonProgress: userData?.lessonProgress || {},
    loaded: userData?.loaded || false,
    unlockedAchievements: userData?.unlockedAchievements || [],
    completeLesson: userData?.completeLesson || (() => {}),
    saveProgress: userData?.saveProgress || (() => {}),
  };
}

// ============================================================================
// DIALOGUE COMPONENT (Socratic Lesson)
// ============================================================================
const Dialogue = ({ lesson, userData, onExit }) => {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [depthLevel, setDepthLevel] = useState(0);
  const [masteryAchieved, setMasteryAchieved] = useState(false);
  const [apiError, setApiError] = useState(false);
  const [showProject, setShowProject] = useState(false);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (lesson) {
      setMessages([{
        id: '1',
        role: 'ai',
        text: lesson.openingMessage || `Let's explore "${lesson.title}" together. What do you already know about this topic?`,
      }]);
    }
  }, [lesson]);

  const getFallbackResponse = (userMsg, msgCount) => {
    const principles = lesson.firstPrinciples || [];
    const fallbacks = [
      { text: `That's a start! But let's go deeper. ${principles[0] ? `Consider this: ${principles[0]}. What does that mean to you?` : 'Why do you think that is?'}`, depth: 1 },
      { text: `Interesting perspective. ${principles[1] ? `Here's another angle: ${principles[1]}.` : ''} How does this connect to what you said before?`, depth: 1 },
      { text: `You're making progress! ${principles[2] ? `Now think about: ${principles[2]}.` : ''} Can you see how these ideas link together?`, depth: 2 },
      { text: `Good thinking! Now try to explain this as if you were teaching it to someone who has never coded before. What would you say?`, depth: 2 },
      { text: `You're getting closer to mastery. Can you think of a real-world scenario where these principles apply? Give me a specific example.`, depth: 3 },
      { text: `Excellent depth of understanding! You're demonstrating real mastery. Try applying this concept to a completely different domain — how would these principles show up in, say, architecture or cooking?`, depth: 3 },
    ];
    const index = Math.min(msgCount, fallbacks.length - 1);
    return fallbacks[index];
  };

  const sendMessage = async () => {
    if (!inputText.trim() || isThinking) return;
    const userMsg = { id: Date.now().toString(), role: 'user', text: inputText.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInputText('');
    setIsThinking(true);

    try {
      const result = await FirstPrinciplesEngine.converse(userMsg.text, lesson, newMessages);
      const aiMsg = { id: (Date.now() + 1).toString(), role: 'ai', text: result.text };
      setMessages(prev => [...prev, aiMsg]);
      setApiError(false);
      if (result.evaluation) {
        const newDepth = result.evaluation.depth_level || 0;
        if (newDepth > depthLevel) setDepthLevel(newDepth);
        if (result.evaluation.mastery_achieved || newDepth >= 4) setMasteryAchieved(true);
      }
    } catch (error) {
      console.error('Dialogue error:', error);
      setApiError(true);
      const userMsgCount = newMessages.filter(m => m.role === 'user').length;
      const fallback = getFallbackResponse(userMsg.text, userMsgCount);
      const aiMsg = { id: (Date.now() + 1).toString(), role: 'ai', text: fallback.text };
      setMessages(prev => [...prev, aiMsg]);
      if (fallback.depth > depthLevel) setDepthLevel(fallback.depth);
      if (userMsgCount >= 6 && depthLevel >= 2) setMasteryAchieved(true);
    } finally {
      setIsThinking(false);
    }
  };

  const claimMastery = () => {
    if (userData?.completeLesson) {
      userData.completeLesson(lesson.id, Math.max(depthLevel, 3), lesson.xp || 100);
    }
    onExit();
  };

  if (!lesson) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: COLORS.text, fontSize: 16 }}>No lesson selected</Text>
        <TouchableOpacity style={{ marginTop: 16, padding: 12 }} onPress={onExit}>
          <Text style={{ color: COLORS.info }}>← Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={IS_IOS ? 'padding' : undefined}>
        <View style={styles.dialogueHeader}>
          <TouchableOpacity style={styles.headerBtn} onPress={onExit}>
            <Text style={styles.headerBtnText}>← Back</Text>
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>{lesson.title}</Text>
            <Text style={styles.headerMeta}>
              Depth: {depthLevel}/4 • {lesson.xp || 100} XP
              {apiError ? ' • Offline Mode' : ''}
            </Text>
          </View>
          <View style={{ width: 50 }} />
        </View>

        <View style={styles.depthBar}>
          {[1, 2, 3, 4].map(level => (
            <View key={level} style={[styles.depthSegment, depthLevel >= level && styles.depthSegmentActive]} />
          ))}
        </View>

        {lesson.firstPrinciples && lesson.firstPrinciples.length > 0 && depthLevel < 2 && (
          <View style={{ marginHorizontal: 16, marginBottom: 8, backgroundColor: COLORS.surface, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: COLORS.info + '30' }}>
            <Text style={{ fontSize: 11, color: COLORS.info, fontWeight: '600', marginBottom: 4 }}>
              GOAL: Discover the first principles behind "{lesson.title}"
            </Text>
            <Text style={{ fontSize: 11, color: COLORS.textMuted }}>
              Think deeply. Don't just give surface-level answers — the tutor will push you to go deeper.
            </Text>
          </View>
        )}

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={() => (
            <View style={{ alignItems: 'center', paddingVertical: 40 }}>
              <ActivityIndicator color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: 8 }}>Loading conversation...</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <View style={[styles.msgRow, item.role === 'user' && styles.msgRowUser]}>
              {item.role === 'ai' && <View style={styles.aiIndicator} />}
              <View style={[styles.msgBubble, item.role === 'ai' ? styles.aiBubble : styles.userBubble]}>
                <Text style={[styles.msgText, item.role === 'user' && styles.userText]} selectable>
                  {item.text}
                </Text>
              </View>
            </View>
          )}
        />

        {isThinking && (
          <View style={styles.thinkingRow}>
            <ActivityIndicator size="small" color={COLORS.textMuted} />
            <Text style={styles.thinkingText}>Thinking...</Text>
          </View>
        )}

        {masteryAchieved && (
          <View style={styles.masteryBar}>
            <View style={styles.masteryContent}>
              <Text style={styles.masteryTitle}>🎉 Mastery Achieved!</Text>
              <Text style={styles.masterySubtitle}>You've reached depth level {depthLevel}</Text>
            </View>
            <TouchableOpacity style={styles.claimBtn} onPress={claimMastery}>
              <Text style={styles.claimBtnText}>Claim {lesson.xp || 100} XP</Text>
            </TouchableOpacity>
          </View>
        )}

        {lesson.project && depthLevel >= 3 && (
          <TouchableOpacity style={styles.projectPanel} onPress={() => setShowProject(!showProject)}>
            <Text style={styles.projectPanelTitle}>🛠 {lesson.project.title} {showProject ? '▼' : '▶'}</Text>
            {showProject && (
              <View>
                <Text style={styles.projectPanelDesc}>{lesson.project.description}</Text>
                <View style={styles.projectSteps}>
                  {lesson.project.steps.map((step, i) => (
                    <View key={i} style={styles.projectStep}>
                      <Text style={styles.projectStepNum}>{i + 1}</Text>
                      <Text style={styles.projectStepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </TouchableOpacity>
        )}

        {messages.length <= 2 && !isThinking && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 16, paddingBottom: 8 }}>
            {["I think I know the basics...", "I'm not sure where to start", "Let me think about this from scratch"].map((prompt, i) => (
              <TouchableOpacity
                key={i}
                style={{ backgroundColor: COLORS.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: COLORS.border }}
                onPress={() => setInputText(prompt)}
              >
                <Text style={{ fontSize: 12, color: COLORS.textSecondary }}>{prompt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.textInput}
            placeholder="Share your thinking..."
            placeholderTextColor={COLORS.textMuted}
            value={inputText}
            onChangeText={setInputText}
            multiline
            onSubmitEditing={sendMessage}
            blurOnSubmit={false}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!inputText.trim() || isThinking) && styles.sendBtnDisabled]}
            onPress={sendMessage}
            disabled={!inputText.trim() || isThinking}
          >
            <Text style={styles.sendBtnText}>Send</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

// ============================================================================
// LESSON CARD
// ============================================================================
const LessonCard = ({ lesson, isCompleted, depthLevel, onPress, onWatchVideo }) => {
  return (
    <TouchableOpacity style={styles.lessonCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.lessonImageContainer}>
        <Image source={{ uri: lesson.thumbnail }} style={styles.lessonImage} />
        {lesson.mode === 'debug' && (
          <View style={{ position: 'absolute', top: 8, left: 8, backgroundColor: COLORS.danger, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff' }}>DEBUG</Text>
          </View>
        )}
        {lesson.videoId && (
          <TouchableOpacity style={styles.videoBtn} onPress={() => onWatchVideo(lesson.videoId)}>
            <Text style={styles.videoBtnText}>Watch</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.lessonInfo}>
        <Text style={styles.lessonCategory}>{lesson.category}</Text>
        <Text style={styles.lessonTitle}>{lesson.title}</Text>
        <Text style={styles.lessonSubtitle}>{lesson.subtitle}</Text>
        {lesson.practicalProject && (
          <View style={styles.projectBadge}>
            <Text style={styles.projectBadgeText}>Hands-on Project</Text>
          </View>
        )}
        <View style={styles.lessonMeta}>
          <Text style={styles.lessonDuration}>{lesson.duration}</Text>
          <Text style={styles.lessonXP}>{lesson.xp} XP</Text>
          {isCompleted && <Text style={styles.lessonComplete}>Depth {depthLevel || 0}/4</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ============================================================================
// YOUTUBE SEARCH (DEMO — labelled sample results, no network call)
// ============================================================================
async function searchYouTube(query, maxResults = 10) {
  // Demo build: the YouTube Data API is NOT called. Clearly labelled sample
  // results are returned so the search UI works offline.
  const q = (query || '').trim() || 'your query';
  const samples = [
    { title: `Sample: Introduction to ${q}`, channel: 'KESANDU Demo Channel' },
    { title: `Sample: ${q} — worked example`, channel: 'KESANDU Demo Channel' },
    { title: `Sample: Common mistakes when learning ${q}`, channel: 'KESANDU Demo Channel' },
  ];
  return samples.slice(0, maxResults).map((s, i) => ({
    id: `demo-yt-${i}`,
    videoId: `demo-video-${i}`,
    title: `[DEMO SAMPLE] ${s.title}`,
    channel: s.channel,
    thumbnail: null,
    publishedAt: null,
    description: 'Sample search result — live YouTube search is disabled in the demo build.',
  }));
}

// ============================================================================
// SEARCH BAR (local state — prevents re-render jank)
// ============================================================================
const SearchBarLocal = React.memo(({ onDebouncedChange, onClear, resetSignal }) => {
  const [text, setText] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onDebouncedChange(text), 300);
    return () => clearTimeout(timerRef.current);
  }, [text]);

  useEffect(() => {
    if (resetSignal > 0) setText('');
  }, [resetSignal]);

  return (
    <View style={[styles.searchContainer, { marginHorizontal: 16, marginBottom: 8 }]}>
      <Text style={{ fontSize: 15, marginRight: 8 }}>🔍</Text>
      <TextInput
        style={[styles.searchInput, { flex: 1 }]}
        placeholder="Search lessons or YouTube videos..."
        placeholderTextColor={COLORS.textMuted}
        value={text}
        onChangeText={setText}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
      />
      {text.length > 0 && (
        <TouchableOpacity
          onPress={() => { setText(''); onClear(); }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={{ padding: 8 }}
        >
          <Text style={{ color: COLORS.textMuted, fontSize: 16 }}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
});

// ============================================================================
// YOUTUBE RESULT CARD
// ============================================================================
const YouTubeResultCard = React.memo(({ item, onPlay }) => {
  const ago = item.publishedAt ? (() => {
    const diff = Date.now() - new Date(item.publishedAt).getTime();
    const days = Math.floor(diff / 86400000);
    if (days < 1) return 'Today';
    if (days < 30) return `${days}d ago`;
    if (days < 365) return `${Math.floor(days / 30)}mo ago`;
    return `${Math.floor(days / 365)}y ago`;
  })() : '';

  return (
    <TouchableOpacity
      style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 12, backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' }}
      onPress={() => onPlay(item.videoId)}
      activeOpacity={0.7}
    >
      <View style={{ width: 160, height: 90, position: 'relative', backgroundColor: COLORS.surfaceLight, alignItems: 'center', justifyContent: 'center' }}>
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={{ width: 160, height: 90 }} resizeMode="cover" />
        ) : (
          <Text style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: '700' }}>DEMO</Text>
        )}
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,0,0,0.9)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#FFF', fontSize: 14, marginLeft: 2 }}>▶</Text>
          </View>
        </View>
      </View>
      <View style={{ flex: 1, padding: 10, justifyContent: 'center' }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.text, marginBottom: 4 }} numberOfLines={2}>{item.title}</Text>
        <Text style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 6 }} numberOfLines={1}>{item.channel}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ backgroundColor: '#FF000018', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#FF000030' }}>
            <Text style={{ fontSize: 9, color: '#FF4444', fontWeight: '700' }}>▶ YouTube</Text>
          </View>
          {ago ? <Text style={{ fontSize: 10, color: COLORS.textMuted }}>{ago}</Text> : null}
        </View>
      </View>
    </TouchableOpacity>
  );
});

// ============================================================================
// HOME SCREEN
// ============================================================================
const HomeScreen = ({ userData, userProfile, onSelectLesson, onNavigateToDashboard }) => {
  const safe = getSafeUserData(userData);

  const [activeVideoId, setActiveVideoId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const [showReview, setShowReview] = useState(false);
  const [reviewCards, setReviewCards] = useState([]);
  const [loadingReview, setLoadingReview] = useState(false);
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [resetSignal, setResetSignal] = useState(0);
  const [searchMode, setSearchMode] = useState('lessons');
  const [youtubeResults, setYoutubeResults] = useState([]);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState(null);

  const allLessons = useMemo(() => Object.values(CURRICULUM).flatMap(track => track.lessons), []);
  const recommendations = AdaptiveLearningEngine.getRecommendations(safe, CURRICULUM);
  const masteryScore = AdaptiveLearningEngine.getMasteryScore(safe, CURRICULUM);
  const categories = useMemo(() => ['All', ...Object.values(CURRICULUM).map(t => t.name)], []);
  const isSearching = debouncedQuery.trim() !== '' || activeCategory !== 'All';

  const filteredLessons = useMemo(() => {
    if (!isSearching) return null;
    return allLessons.filter(l => {
      const q = debouncedQuery.toLowerCase();
      const matchesQuery = !debouncedQuery.trim() ||
        l.title.toLowerCase().includes(q) ||
        l.subtitle?.toLowerCase().includes(q) ||
        l.category?.toLowerCase().includes(q) ||
        l.creator?.toLowerCase().includes(q);
      const matchesCategory = activeCategory === 'All' || l.category === activeCategory;
      return matchesQuery && matchesCategory;
    });
  }, [debouncedQuery, activeCategory, allLessons, isSearching]);

  useEffect(() => {
    if (searchMode !== 'youtube' || !debouncedQuery.trim()) {
      setYoutubeResults([]);
      setYtError(null);
      return;
    }
    let cancelled = false;
    (async () => {
      setYtLoading(true);
      setYtError(null);
      try {
        const results = await searchYouTube(debouncedQuery);
        if (!cancelled) setYoutubeResults(results);
      } catch (e) {
        if (!cancelled) {
          setYtError(e.message);
          setYoutubeResults([]);
        }
      } finally {
        if (!cancelled) setYtLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [debouncedQuery, searchMode]);

  const handleDebouncedSearch = useCallback((query) => setDebouncedQuery(query), []);

  const handleClearSearch = useCallback(() => {
    setDebouncedQuery('');
    setActiveCategory('All');
    setSearchMode('lessons');
    setYoutubeResults([]);
    setYtError(null);
  }, []);

  const handleFullClear = useCallback(() => {
    handleClearSearch();
    setResetSignal(prev => prev + 1);
  }, [handleClearSearch]);

  const startReview = async (lesson) => {
    setLoadingReview(true);
    try {
      const depthLevel = safe.depthLevels?.[lesson.id] || 1;
      const result = await SpacedRepetitionEngine.generateReviewCards(lesson, depthLevel);
      if (result.cards?.length > 0) {
        setReviewCards(result.cards);
        setShowReview(true);
      }
    } catch (e) {
      console.error('Review generation failed:', e);
    } finally {
      setLoadingReview(false);
    }
  };

  const sections = useMemo(() =>
    Object.values(CURRICULUM).map(track => ({
      title: track.name,
      description: track.description,
      data: track.lessons,
    })), []);

  const displaySections = useMemo(() => {
    if (searchMode === 'youtube' && debouncedQuery.trim()) {
      if (ytLoading) return [{ title: 'Searching YouTube...', data: [], isYouTube: true }];
      if (youtubeResults.length > 0) return [{ title: `YouTube Results (${youtubeResults.length})`, data: youtubeResults, isYouTube: true }];
      return [{ title: 'No YouTube results', data: [], isYouTube: true }];
    }
    if (filteredLessons) return [{ title: `Results (${filteredLessons.length})`, description: '', data: filteredLessons }];
    return sections;
  }, [searchMode, debouncedQuery, ytLoading, youtubeResults, filteredLessons, sections]);

  if (showReview && reviewCards.length > 0) {
    return (
      <ReviewSession
        cards={reviewCards}
        onComplete={() => { setShowReview(false); setReviewCards([]); }}
        onExit={() => { setShowReview(false); setReviewCards([]); }}
      />
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {safe.newAchievement && (
        <AchievementToast achievement={safe.newAchievement} onDismiss={() => safe.setNewAchievement(null)} />
      )}
      {activeVideoId && (
        <YouTubePlayerComponent videoId={activeVideoId} onClose={() => setActiveVideoId(null)} />
      )}

      <SectionList
        sections={displaySections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View>
            <CommandHeader
              totalXP={safe.totalXP}
              streakDays={safe.streakData?.currentStreak || 0}
              completedCount={safe.completedLessons?.length || 0}
              avgDepth={
                safe.completedLessons?.length > 0
                  ? Math.round(safe.completedLessons.reduce((sum, id) => sum + (safe.depthLevels?.[id] || 0), 0) / safe.completedLessons.length)
                  : 0
              }
              userName={userProfile?.email || ''}
              onDashboardPress={onNavigateToDashboard}
            />

            <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              <View style={{ backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: COLORS.textSecondary }}>Overall Mastery</Text>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: COLORS.text }}>{masteryScore}%</Text>
                </View>
                <View style={{ height: 6, backgroundColor: COLORS.surfaceLight, borderRadius: 3 }}>
                  <View style={{ height: 6, backgroundColor: COLORS.success, borderRadius: 3, width: `${masteryScore}%` }} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                  <Text style={{ fontSize: 12, color: COLORS.textMuted }}>{safe.completedLessons.length}/{allLessons.length} lessons</Text>
                  <Text style={{ fontSize: 12, color: COLORS.gold, fontWeight: '600' }}>{safe.totalXP} XP</Text>
                </View>
              </View>
            </View>

            <StreakBanner streakData={safe.streakData} />

            {!isSearching && recommendations.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                {recommendations.map((rec, idx) => (
                  <View key={idx} style={{ marginBottom: 12 }}>
                    <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
                      <Text style={{ fontSize: 16, fontWeight: '700', color: COLORS.text }}>{rec.title}</Text>
                      <Text style={{ fontSize: 12, color: COLORS.textMuted }}>{rec.subtitle}</Text>
                    </View>
                    <FlatList
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      data={rec.lessons || []}
                      keyExtractor={item => item.id}
                      contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
                      renderItem={({ item }) => (
                        <TouchableOpacity
                          style={{ width: 200, backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' }}
                          onPress={() => onSelectLesson(item)}
                          activeOpacity={0.7}
                        >
                          <Image source={{ uri: item.thumbnail }} style={{ width: 200, height: 112 }} />
                          <View style={{ padding: 10 }}>
                            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.text }} numberOfLines={1}>{item.title}</Text>
                            <Text style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 2 }}>
                              {rec.type === 'deepen' ? `Depth ${safe.depthLevels?.[item.id] || 0}/4` : rec.type === 'review' ? '🧠 Review due' : `${item.xp} XP`}
                            </Text>
                            {rec.type === 'review' && (
                              <TouchableOpacity
                                style={{ marginTop: 6, backgroundColor: COLORS.info + '20', borderRadius: 6, paddingVertical: 4, alignItems: 'center' }}
                                onPress={() => startReview(item)}
                              >
                                <Text style={{ fontSize: 11, color: COLORS.info, fontWeight: '600' }}>{loadingReview ? '...' : '🧠 Quick Review'}</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </TouchableOpacity>
                      )}
                    />
                  </View>
                ))}
              </View>
            )}

            <SearchBarLocal onDebouncedChange={handleDebouncedSearch} onClear={handleClearSearch} resetSignal={resetSignal} />

            {debouncedQuery.trim().length > 0 && (
              <View style={{ flexDirection: 'row', marginHorizontal: 16, marginBottom: 10, backgroundColor: COLORS.surface, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: COLORS.border }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: searchMode === 'lessons' ? COLORS.info + '20' : 'transparent' }}
                  onPress={() => setSearchMode('lessons')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: searchMode === 'lessons' ? COLORS.info : COLORS.textMuted }}>
                    {'📚 Lessons'}{filteredLessons ? ` (${filteredLessons.length})` : ''}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: searchMode === 'youtube' ? '#FF000015' : 'transparent' }}
                  onPress={() => setSearchMode('youtube')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: searchMode === 'youtube' ? '#FF4444' : COLORS.textMuted }}>
                    {'▶ YouTube'}{searchMode === 'youtube' && youtubeResults.length > 0 ? ` (${youtubeResults.length})` : ''}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {(searchMode === 'lessons' || !debouncedQuery.trim()) && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 12 }}>
                {categories.map(cat => {
                  const isActive = activeCategory === cat;
                  const count = cat === 'All' ? allLessons.length : allLessons.filter(l => l.category === cat).length;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setActiveCategory(cat)}
                      style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: isActive ? COLORS.info : COLORS.border, backgroundColor: isActive ? COLORS.info + '20' : COLORS.surface }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '600', color: isActive ? COLORS.info : COLORS.textSecondary }}>
                        {cat === 'All' ? `All · ${count}` : `${cat.replace(' Engineering', '').replace('Forward Deployed', 'FDE')} · ${count}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {searchMode === 'youtube' && ytLoading && (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <ActivityIndicator size="large" color={COLORS.info} />
                <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 10 }}>Searching YouTube...</Text>
              </View>
            )}

            {searchMode === 'youtube' && ytError && (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <Text style={{ fontSize: 32, marginBottom: 10 }}>⚠️</Text>
                <Text style={{ color: COLORS.danger, fontSize: 13, textAlign: 'center' }}>{ytError}</Text>
              </View>
            )}

            {searchMode === 'lessons' && filteredLessons?.length === 0 && (
              <View style={{ alignItems: 'center', paddingVertical: 48 }}>
                <Text style={{ fontSize: 40, marginBottom: 12 }}>🔍</Text>
                <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginBottom: 6 }}>No lessons found</Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 13, marginBottom: 16 }}>Try YouTube search for more results</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity onPress={handleFullClear} style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: COLORS.info + '20', borderRadius: 20, borderWidth: 1, borderColor: COLORS.info }}>
                    <Text style={{ color: COLORS.info, fontWeight: '600' }}>Clear</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSearchMode('youtube')} style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: '#FF000015', borderRadius: 20, borderWidth: 1, borderColor: '#FF000040' }}>
                    <Text style={{ color: '#FF4444', fontWeight: '600' }}>▶ Search YouTube</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {searchMode === 'youtube' && !ytLoading && !ytError && debouncedQuery.trim() !== '' && youtubeResults.length === 0 && (
              <View style={{ alignItems: 'center', paddingVertical: 48 }}>
                <Text style={{ fontSize: 40, marginBottom: 12 }}>📺</Text>
                <Text style={{ color: COLORS.text, fontSize: 16, fontWeight: '700', marginBottom: 6 }}>No YouTube videos found</Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>Try different search terms</Text>
              </View>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => {
          if (section.data.length === 0) return null;
          if (section.isYouTube) return null;
          return (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {section.description ? <Text style={styles.sectionDesc}>{section.description}</Text> : null}
            </View>
          );
        }}
        renderItem={({ item, section }) => {
          if (section.isYouTube) {
            return <YouTubeResultCard item={item} onPlay={(videoId) => setActiveVideoId(videoId)} />;
          }
          return (
            <LessonCard
              lesson={item}
              isCompleted={safe.completedLessons.includes(item.id)}
              depthLevel={safe.depthLevels?.[item.id]}
              onPress={() => onSelectLesson(item)}
              onWatchVideo={(videoId) => setActiveVideoId(videoId)}
            />
          );
        }}
      />
    </SafeAreaView>
  );
};

const TodayScreen = ({ userData, onNavigate }) => {
  const completedLessons = userData.completedLessons?.length || 0;
  const totalXP = userData.totalXP || 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView contentContainerStyle={styles.todayContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.todayEyebrow}>YOUR NEXT STEP</Text>
        <Text style={styles.todayTitle}>Practise real engineering. Prove what you can do.</Text>
        <Text style={styles.todaySubtitle}>
          Work through realistic technical missions, get feedback, and build evidence of your skills.
        </Text>

        <View style={styles.todayGoalCard}>
          <Text style={styles.todayCardEyebrow}>SAMPLE GOAL · DATA ENGINEERING</Text>
          <Text style={styles.todayCardTitle}>Prepare for a data engineering interview</Text>
          <Text style={styles.todayBody}>
            Start with a production-style incident: debug a Kafka producer that silently drops messages.
          </Text>
          <TouchableOpacity
            style={styles.todayPrimaryButton}
            onPress={() => onNavigate('kesanduLabs')}
            accessibilityRole="button"
          >
            <Text style={styles.todayPrimaryButtonText}>Start the incident lab</Text>
            <Text style={styles.todayButtonArrow}>→</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.todaySectionHeading}>
          <Text style={styles.todaySectionTitle}>Your progress</Text>
          <TouchableOpacity onPress={() => onNavigate('dashboard')}>
            <Text style={styles.todayLink}>View details →</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.todayStats}>
          <View style={styles.todayStatCard}>
            <Text style={styles.todayStatValue}>{completedLessons}</Text>
            <Text style={styles.todayStatLabel}>lessons completed</Text>
          </View>
          <View style={styles.todayStatCard}>
            <Text style={styles.todayStatValue}>{totalXP}</Text>
            <Text style={styles.todayStatLabel}>XP earned</Text>
          </View>
        </View>

        <Text style={styles.todaySectionTitle}>Turn practice into proof</Text>
        <Text style={styles.todayBody}>
          Shape a project or save work you are proud to share. Your progress above reflects activity in this demo workspace.
        </Text>
        <View style={styles.todayActions}>
          <TouchableOpacity
            style={styles.todaySecondaryCard}
            onPress={() => onNavigate('portfolio')}
            accessibilityRole="button"
          >
            <Text style={styles.todayActionTitle}>Build a portfolio project</Text>
            <Text style={styles.todayActionDescription}>Plan a project that demonstrates practical engineering skills.</Text>
            <Text style={styles.todayLink}>Open portfolio builder →</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todaySecondaryCard}
            onPress={() => onNavigate('learn')}
            accessibilityRole="button"
          >
            <Text style={styles.todayActionTitle}>Explore learning topics</Text>
            <Text style={styles.todayActionDescription}>Browse lessons and find a skill to strengthen next.</Text>
            <Text style={styles.todayLink}>Browse lessons →</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const AppHeader = ({ onOpenTools, onOpenSettings }) => (
  <View style={styles.appHeader}>
    <View>
      <Text style={styles.appHeaderBrand}>KESANDU</Text>
      <Text style={styles.appHeaderTagline}>Practise real engineering. Prove what you can do.</Text>
    </View>
    <View style={styles.appHeaderActions}>
      <TouchableOpacity onPress={onOpenTools} style={styles.headerAction} accessibilityRole="button" accessibilityLabel="Browse tools">
        <Text style={styles.headerActionText}>Tools</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={onOpenSettings} style={styles.profileButton} accessibilityRole="button" accessibilityLabel="Open settings">
        <Text style={styles.profileButtonText}>D</Text>
      </TouchableOpacity>
    </View>
  </View>
);

const ToolsModal = ({ visible, onClose, onNavigate }) => (
  <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <View style={styles.toolsOverlay}>
      <View style={styles.toolsSheet}>
        <View style={styles.toolsHeader}>
          <View>
            <Text style={styles.toolsTitle}>Explore tools</Text>
            <Text style={styles.toolsSubtitle}>Specialist activities, grouped by what you want to do.</Text>
          </View>
          <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close tools">
            <Text style={styles.toolsClose}>×</Text>
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {TOOL_GROUPS.map(group => (
            <View key={group.title} style={styles.toolGroup}>
              <Text style={styles.toolGroupTitle}>{group.title}</Text>
              <Text style={styles.toolGroupDescription}>{group.description}</Text>
              {group.tools.map(tool => (
                <TouchableOpacity
                  key={tool.key}
                  style={styles.toolRow}
                  onPress={() => onNavigate(tool.key)}
                  accessibilityRole="button"
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toolLabel}>{tool.label}</Text>
                    <Text style={styles.toolDescription}>{tool.description}</Text>
                  </View>
                  <Text style={styles.toolArrow}>→</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  </Modal>
);

// ============================================================================
// MAIN APP
// ============================================================================
function App() {
  const userData = useUserData();
  const [activeLesson, setActiveLesson] = useState(null);
  const [currentScreen, setCurrentScreen] = useState('today');
  const [editingProblem, setEditingProblem] = useState(null);
  const [toolsVisible, setToolsVisible] = useState(false);

  const safeUserData = userData || {
    totalXP: 0, completedLessons: [], depthLevels: {}, streakData: null,
    newAchievement: null, setNewAchievement: () => {}, lessonProgress: {},
    loaded: false, unlockedAchievements: [],
  };

  // Demo build: no accounts — a fixed local profile replaces the cloud user.
  const userProfile = DEMO_USER_PROFILE;
  const navigateFromTools = screen => {
    setCurrentScreen(screen);
    setToolsVisible(false);
  };

  if (!safeUserData.loaded) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={{ color: COLORS.textMuted, marginTop: 16 }}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (activeLesson) {
    return <Dialogue lesson={activeLesson} userData={safeUserData} onExit={() => setActiveLesson(null)} />;
  }

  if (editingProblem) {
    return (
      <EditProblemScreen
        problem={editingProblem}
        userProfile={userProfile}
        onSave={() => { setEditingProblem(null); setCurrentScreen('dashboard'); }}
        onCancel={() => setEditingProblem(null)}
      />
    );
  }

  // ✅ All screen props use askGemini={askGemini} — correct two-arg function
  const renderScreen = () => {
    switch (currentScreen) {
      case 'today':
        return <TodayScreen userData={safeUserData} onNavigate={setCurrentScreen} />;
      case 'learn':
        return (
          <HomeScreen
            userData={safeUserData}
            userProfile={userProfile}
            onSelectLesson={lesson => setActiveLesson(lesson)}
            onNavigateToDashboard={() => setCurrentScreen('dashboard')}
          />
        );
      case 'dashboard':
        return (
          <DashboardScreen
            userData={safeUserData}
            userProfile={userProfile}
            onNavigate={setCurrentScreen}
            onSelectLesson={lesson => setActiveLesson(lesson)}
            askGemini={askGemini}
          />
        );
      case 'interview':
        return (
          <InterviewScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'practice':
        return (
          <PracticeProblemsScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
            onEditProblem={(problem) => setEditingProblem(problem)}
          />
        );
      case 'portfolio':
        return (
          <PortfolioBuilderScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'spacedRepetition':
        return (
          <SpacedRepetitionScreen
            userData={safeUserData}
            askGemini={askGemini}
            onBack={() => setCurrentScreen('dashboard')}
          />
        );
      case 'codeReview':
        return <CodeReviewScreen userData={safeUserData} askGemini={askGemini} />;
      case 'projectGallery':
        return (
          <ProjectGalleryScreen
            userData={safeUserData}
            userProfile={userProfile}
            onNavigate={setCurrentScreen}
            askGemini={askGemini}
          />
        );
      case 'interviewBank':
        return (
          <InterviewBankScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
            onEditProblem={(problem) => setEditingProblem(problem)}
          />
        );
      case 'codeQuality':
        return <CodeQualityChallengesScreen userData={safeUserData} askGemini={askGemini} />;
      case 'aiPlayground':
        return <AIPlaygroundScreen userData={safeUserData} askGemini={askGemini} />;
      case 'caseStudies':
        return <IndustryCaseStudiesScreen userData={safeUserData} askGemini={askGemini} />;
      case 'systemDesign':
        return <ARSystemDesignScreen userData={safeUserData} askGemini={askGemini} />;
      case 'pairProgramming':
        return (
          <AIPairProgrammingScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'studyMaterials':
        return (
          <StudyMaterialsScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'settings':
        return <SettingsScreen userProfile={userProfile} />;
      case 'kesanduLabs':
        return (
          <KesanduLabsScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'inventChallenges':
        return (
          <InventChallengesScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      case 'researchPapers':
        return (
          <ResearchPapersScreen
            userData={safeUserData}
            userProfile={userProfile}
            askGemini={askGemini}
          />
        );
      default:
        return (
          <TodayScreen userData={safeUserData} onNavigate={setCurrentScreen} />
        );
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <AppHeader onOpenTools={() => setToolsVisible(true)} onOpenSettings={() => setCurrentScreen('settings')} />
      <View style={styles.content}>
        {renderScreen()}
      </View>
      <BottomTabBar currentScreen={currentScreen} onChangeScreen={setCurrentScreen} />
      <ToolsModal visible={toolsVisible} onClose={() => setToolsVisible(false)} onNavigate={navigateFromTools} />
    </SafeAreaView>
  );
}

// ============================================================================
// STYLES
// ============================================================================
const styles = StyleSheet.create({
  root:    { flex: 1, backgroundColor: COLORS.bg },
  content: { flex: 1 },
  appHeader: {
    minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.surface,
    borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  appHeaderBrand: { color: COLORS.accent, fontSize: 15, fontWeight: '800', letterSpacing: 2 },
  appHeaderTagline: { color: COLORS.textMuted, fontSize: 9, marginTop: 2 },
  appHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAction: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border },
  headerActionText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  profileButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: COLORS.surfaceLight, borderWidth: 1, borderColor: COLORS.border },
  profileButtonText: { color: COLORS.accent, fontSize: 13, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row', paddingHorizontal: 8, paddingTop: 8,
    paddingBottom: Platform.OS === 'web' ? 10 : 24, backgroundColor: COLORS.surface,
    borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  tabButton: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4, borderRadius: 9 },
  tabButtonActive: { backgroundColor: COLORS.accent + '18', borderWidth: 1, borderColor: COLORS.accent + '50' },
  tabLabel: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  tabLabelActive: { color: COLORS.accent },
  todayContent: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 36, maxWidth: MAX_CONTENT_WIDTH, width: '100%', alignSelf: 'center' },
  todayEyebrow: { color: COLORS.accent, fontSize: 10, fontFamily: TYPOGRAPHY.mono, letterSpacing: 1.6, marginBottom: 8 },
  todayTitle: { color: COLORS.text, fontSize: 25, lineHeight: 32, fontWeight: '800', marginBottom: 8 },
  todaySubtitle: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 21, marginBottom: 20 },
  todayGoalCard: { padding: 18, marginBottom: 22, borderRadius: 14, borderWidth: 1, borderColor: COLORS.info + '60', backgroundColor: COLORS.surface },
  todayCardEyebrow: { color: COLORS.info, fontSize: 10, fontFamily: TYPOGRAPHY.mono, letterSpacing: 1, marginBottom: 8 },
  todayCardTitle: { color: COLORS.text, fontSize: 18, lineHeight: 24, fontWeight: '700', marginBottom: 8 },
  todayBody: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 20, marginBottom: 14 },
  todayPrimaryButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 9, backgroundColor: COLORS.accent },
  todayPrimaryButtonText: { color: COLORS.bg, fontSize: 14, fontWeight: '700' },
  todayButtonArrow: { color: COLORS.bg, fontSize: 20, fontWeight: '700' },
  todaySectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  todaySectionTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginBottom: 8 },
  todayLink: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  todayStats: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  todayStatCard: { flex: 1, padding: 14, borderRadius: 10, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  todayStatValue: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginBottom: 3 },
  todayStatLabel: { color: COLORS.textMuted, fontSize: 11 },
  todayActions: { gap: 10, marginTop: 4 },
  todaySecondaryCard: { padding: 15, borderRadius: 11, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  todayActionTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700', marginBottom: 5 },
  todayActionDescription: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  toolsOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.72)' },
  toolsSheet: { maxHeight: '88%', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, backgroundColor: COLORS.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderWidth: 1, borderColor: COLORS.border },
  toolsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  toolsTitle: { color: COLORS.text, fontSize: 20, fontWeight: '800', marginBottom: 4 },
  toolsSubtitle: { color: COLORS.textMuted, fontSize: 12 },
  toolsClose: { color: COLORS.textSecondary, fontSize: 28, lineHeight: 30, paddingHorizontal: 8 },
  toolGroup: { marginBottom: 16 },
  toolGroupTitle: { color: COLORS.accent, fontSize: 14, fontWeight: '700', marginBottom: 3 },
  toolGroupDescription: { color: COLORS.textMuted, fontSize: 11, marginBottom: 7 },
  toolRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, marginBottom: 6, backgroundColor: COLORS.surface, borderRadius: 9, borderWidth: 1, borderColor: COLORS.border },
  toolLabel: { color: COLORS.text, fontSize: 13, fontWeight: '600', marginBottom: 2 },
  toolDescription: { color: COLORS.textMuted, fontSize: 11, lineHeight: 15 },
  toolArrow: { color: COLORS.accent, fontSize: 18, marginLeft: 10 },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginBottom: 16,
    backgroundColor: COLORS.surface, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border,
  },
  searchInput: { flex: 1, padding: 12, fontSize: 14, color: COLORS.text },
  sectionHeader: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 10 },
  sectionTitle:  { fontSize: 20, fontWeight: '700', color: COLORS.text },
  sectionDesc:   { fontSize: 13, color: COLORS.textMuted, marginTop: 2 },
  lessonCard: { marginHorizontal: 16, marginBottom: 16, backgroundColor: COLORS.surface, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  lessonImageContainer: { position: 'relative' },
  lessonImage: { width: '100%', height: 180, backgroundColor: COLORS.surfaceLight },
  videoBtn: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  videoBtnText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  lessonInfo: { padding: 14 },
  lessonCategory: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  lessonTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  lessonSubtitle: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 8 },
  projectBadge: { backgroundColor: COLORS.gold + '15', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-start', marginBottom: 8 },
  projectBadgeText: { fontSize: 11, color: COLORS.gold, fontWeight: '600' },
  lessonMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lessonDuration: { fontSize: 12, color: COLORS.textMuted },
  lessonXP: { fontSize: 12, color: COLORS.gold, fontWeight: '600' },
  lessonComplete: { fontSize: 12, color: COLORS.success, fontWeight: '600' },
  dialogueHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerBtn: { padding: 8 },
  headerBtnText: { fontSize: 14, color: COLORS.textSecondary, fontWeight: '500' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  headerMeta: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  depthBar: { flexDirection: 'row', gap: 4, paddingHorizontal: 16, paddingVertical: 8 },
  depthSegment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: COLORS.border },
  depthSegmentActive: { backgroundColor: COLORS.success },
  messageList: { paddingHorizontal: 16, paddingBottom: 16 },
  msgRow: { flexDirection: 'row', marginTop: 12, alignItems: 'flex-start' },
  msgRowUser: { justifyContent: 'flex-end' },
  aiIndicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.textMuted, marginRight: 8, marginTop: 8 },
  msgBubble: { maxWidth: IS_WEB ? '70%' : '85%', borderRadius: 16, padding: IS_WEB ? 16 : 14 },
  aiBubble: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  userBubble: { backgroundColor: COLORS.accent },
  msgText: { fontSize: IS_WEB ? 16 : 15, color: COLORS.text, lineHeight: IS_WEB ? 24 : 22 },
  userText: { color: COLORS.bg },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 30, paddingVertical: 8 },
  thinkingText: { fontSize: 13, color: COLORS.textMuted },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', padding: 12, borderTopWidth: 1, borderTopColor: COLORS.border, gap: 8 },
  textInput: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 20, paddingHorizontal: IS_WEB ? 18 : 16, paddingVertical: IS_WEB ? 12 : 10, fontSize: IS_WEB ? 16 : 15, color: COLORS.text, maxHeight: 100, borderWidth: 1, borderColor: COLORS.border },
  sendBtn: { backgroundColor: COLORS.accent, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 10 },
  sendBtnDisabled: { opacity: 0.3 },
  sendBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.bg },
  masteryBar: { flexDirection: 'row', alignItems: 'center', padding: 16, borderTopWidth: 1, borderTopColor: COLORS.success + '40', backgroundColor: COLORS.success + '10' },
  masteryContent: { flex: 1 },
  masteryTitle: { fontSize: 16, fontWeight: '700', color: COLORS.success },
  masterySubtitle: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  claimBtn: { backgroundColor: COLORS.success, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  claimBtnText: { fontSize: 14, fontWeight: '700', color: '#000' },
  projectPanel: { backgroundColor: COLORS.surface, borderRadius: 12, padding: 16, marginHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.gold + '30' },
  projectPanelTitle: { fontSize: 15, fontWeight: '700', color: COLORS.gold, marginBottom: 6 },
  projectPanelDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19, marginBottom: 12 },
  projectSteps: { gap: 8 },
  projectStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  projectStepNum: { fontSize: 12, fontWeight: '700', color: COLORS.gold, backgroundColor: COLORS.gold + '15', width: 22, height: 22, borderRadius: 11, textAlign: 'center', lineHeight: 22 },
  projectStepText: { flex: 1, fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  videoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  closeVideoBtn: { padding: 8 },
  closeVideoBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  videoTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  videoError: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  videoErrorText: { color: '#fff', fontSize: 16, marginBottom: 16 },
  videoRetryBtn: { backgroundColor: COLORS.accent, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  videoRetryBtnText: { color: COLORS.bg, fontWeight: '600' },
  container: { flex: 1, backgroundColor: COLORS.bg },
});

export default App;
