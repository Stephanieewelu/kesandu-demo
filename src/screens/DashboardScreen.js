import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, Dimensions, Animated, Platform,
} from 'react-native';

const { width } = Dimensions.get('window');
const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════ NEXUS COLOR SYSTEM ═══════════════
const C = {
  void: '#04070B',
  panel: '#0A1019',
  panelLit: '#0F1A28',
  panelGlow: '#132236',
  wire: '#17263A',
  wireHot: '#1C3350',
  text: '#C8E0FF',
  textDim: '#5E7F9E',
  textGhost: '#2E4A64',
  cyan: '#00E5FF',
  cyanDim: '#00707D',
  cyanFaint: '#002B33',
  green: '#00FF9C',
  greenDim: '#007A4B',
  greenFaint: '#002E1E',
  purple: '#BB86FC',
  purpleDim: '#5D4380',
  purpleFaint: '#1A1230',
  amber: '#FFAB00',
  amberDim: '#7D5500',
  amberFaint: '#2E1F00',
  red: '#FF3D5A',
  redDim: '#7D1E2D',
  redFaint: '#2E0B11',
  gold: '#FFD600',
  goldDim: '#7D6A00',
  goldFaint: '#2E2600',
  blue: '#448AFF',
  blueDim: '#224580',
  blueFaint: '#0D1A30',
};

// ═══════════════ DECORATIVE COMPONENTS ═══════════════
const CornerFrame = ({ color = C.cyan, size = 10 }) => (
  <>
    <View style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottomWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottomWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
  </>
);

const ScanLine = ({ color = C.cyan }) => (
  <View style={{ height: 1, backgroundColor: color, opacity: 0.15, marginVertical: 10 }} />
);

const DataTag = ({ label, value, color = C.cyan }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 14, marginBottom: 4 }}>
    <View style={{ width: 4, height: 4, backgroundColor: color, borderRadius: 2, marginRight: 5 }} />
    <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 0.5 }}>{label} </Text>
    <Text style={{ fontSize: 9, color: C.textDim, fontFamily: mono }}>{value}</Text>
  </View>
);

const HexIndicator = ({ value, max = 100, color = C.cyan, size = 60 }) => {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{
        width: size, height: size, borderRadius: size / 2,
        borderWidth: 2, borderColor: color,
        alignItems: 'center', justifyContent: 'center',
        backgroundColor: C.panel,
      }}>
        {/* Progress ring simulation */}
        <View style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          height: `${pct}%`, backgroundColor: color + '15',
          borderBottomLeftRadius: size / 2, borderBottomRightRadius: size / 2,
          overflow: 'hidden',
        }} />
        <Text style={{ fontSize: size * 0.3, fontWeight: '800', color, fontFamily: mono }}>
          {value}
        </Text>
      </View>
    </View>
  );
};

// ═══════════════ MAIN DASHBOARD COMPONENT ═══════════════
const DashboardScreen = ({ userData, userProfile, onNavigate, onSelectLesson, callGemini }) => {
  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.3)).current;
  const slideIn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 530, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 530, useNativeDriver: true }),
      ])
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
    Animated.timing(slideIn, { toValue: 1, duration: 800, useNativeDriver: true }).start();
  }, []);

  const safeData = userData || {
    totalXP: 0, completedLessons: [], depthLevels: {},
    streakData: null, unlockedAchievements: [],
  };

  const completedCount = (safeData.completedLessons || []).length;
  const totalXP = safeData.totalXP || 0;
  const streakDays = safeData.streakData?.currentStreak || 0;
  const longestStreak = safeData.streakData?.longestStreak || 0;
  const depthLevels = safeData.depthLevels || {};
  const avgDepth = Object.values(depthLevels).length > 0
    ? (Object.values(depthLevels).reduce((a, b) => a + b, 0) / Object.values(depthLevels).length).toFixed(1)
    : 0;
  const achievementCount = (safeData.unlockedAchievements || []).length;

  // Weekly activity
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weeklyActivity = safeData.streakData?.weeklyActivity || {};
  const today = new Date();
  const weekData = weekDays.map((day, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - today.getDay() + i + 1);
    const dateKey = date.toISOString().split('T')[0];
    return { day, count: weeklyActivity[dateKey] || 0 };
  });
  const maxActivity = Math.max(...weekData.map(d => d.count), 1);

  // Depth breakdown
  const depthBreakdown = [0, 0, 0, 0, 0];
  Object.values(depthLevels).forEach(d => {
    if (d >= 0 && d <= 4) depthBreakdown[d]++;
  });
  const totalTracked = Object.values(depthLevels).length || 1;

  const depthMeta = [
    { label: 'UNINITIALIZED', color: C.textGhost, icon: '○' },
    { label: 'SURFACE', color: C.red, icon: '◔' },
    { label: 'DEVELOPING', color: C.amber, icon: '◑' },
    { label: 'PROFICIENT', color: C.cyan, icon: '◕' },
    { label: 'MASTERY', color: C.green, icon: '●' },
  ];

  // System modules (quick actions)
  const systemModules = [
    { id: 'practice', label: 'Code practice', sub: 'Solve technical problems', screen: 'practice', color: C.cyan, icon: '⟐' },
    { id: 'interview', label: 'Mock interviews', sub: 'Practise your answers', screen: 'interview', color: C.green, icon: '◈' },
    { id: 'portfolio', label: 'Portfolio projects', sub: 'Build work to share', screen: 'portfolio', color: C.gold, icon: '⬡' },
    { id: 'review', label: 'Spaced review', sub: 'Strengthen recall', screen: 'spacedRepetition', color: C.amber, icon: '◇' },
    { id: 'codeReview', label: 'Code review', sub: 'Improve code quality', screen: 'codeReview', color: C.red, icon: '△' },
    { id: 'qbank', label: 'Interview questions', sub: 'Explore a question bank', screen: 'interviewBank', color: C.purple, icon: '▣' },
    { id: 'pair', label: 'Pair programming', sub: 'Solve with a coach', screen: 'pairProgramming', color: C.blue, icon: '⬢' },
    { id: 'design', label: 'System design', sub: 'Practise architecture', screen: 'systemDesign', color: C.green, icon: '⏣' },
  ];

  // Determine operator status
  const getOperatorRank = () => {
    if (totalXP >= 5000) return { rank: 'ARCHITECT', color: C.gold };
    if (totalXP >= 2000) return { rank: 'ENGINEER', color: C.purple };
    if (totalXP >= 500) return { rank: 'SPECIALIST', color: C.cyan };
    if (totalXP >= 100) return { rank: 'OPERATIVE', color: C.green };
    return { rank: 'INITIATE', color: C.textDim };
  };
  const operatorRank = getOperatorRank();

  const userName = userProfile?.name
    ? userProfile.name.toUpperCase()
    : userProfile?.email
      ? userProfile.email.split('@')[0].toUpperCase()
      : 'LEARNER';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }} showsVerticalScrollIndicator={false}>

        {/* ═══════ SYSTEM HEADER ═══════ */}
        <View style={s.sysHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={s.sysLogo}>◈ KESANDU</Text>
            <Animated.Text style={[s.sysCursor, { opacity: blink }]}>_</Animated.Text>
          </View>
          <Text style={s.sysTagline}>YOUR LEARNING PROGRESS</Text>
        </View>

        {/* ═══════ OPERATOR ID CARD ═══════ */}
        <View style={s.operatorCard}>
          <CornerFrame color={operatorRank.color} size={10} />

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* Avatar placeholder */}
            <View style={[s.avatarRing, { borderColor: operatorRank.color }]}>
              <Animated.View style={[s.avatarPulse, { borderColor: operatorRank.color, opacity: pulse }]} />
              <Text style={s.avatarText}>{userName.charAt(0)}</Text>
            </View>

            <View style={{ flex: 1, marginLeft: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                <Text style={s.operatorName}>{userName}</Text>
                <View style={[s.rankBadge, { backgroundColor: operatorRank.color + '20', borderColor: operatorRank.color }]}>
                  <Text style={[s.rankBadgeText, { color: operatorRank.color }]}>{operatorRank.rank}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                <DataTag label="XP" value={totalXP} color={C.gold} />
                <DataTag label="STREAK" value={`${streakDays}d`} color={C.amber} />
                <DataTag label="DEPTH" value={avgDepth} color={C.cyan} />
              </View>
            </View>
          </View>

          <ScanLine color={operatorRank.color} />

          {/* System status bar */}
          <View style={s.statusRow}>
            <View style={s.statusItem}>
              <Animated.View style={[s.statusDot, { backgroundColor: C.green, opacity: pulse }]} />
              <Text style={s.statusText}>SAMPLE WORKSPACE</Text>
            </View>
            <Text style={s.statusTime}>
              {today.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} • {today.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>

        {/* ═══════ CORE METRICS HUD ═══════ */}
        <View style={s.metricsContainer}>
          <View style={s.dividerRow}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>YOUR ACTIVITY</Text>
            <View style={s.dividerLine} />
          </View>

          <View style={s.metricsGrid}>
            {/* XP */}
            <View style={[s.metricCard, { borderColor: C.goldDim }]}>
              <CornerFrame color={C.gold} size={6} />
              <Text style={s.metricIcon}>⚡</Text>
              <Text style={[s.metricValue, { color: C.gold }]}>{totalXP}</Text>
              <Text style={s.metricLabel}>TOTAL XP</Text>
              <View style={[s.metricBar, { backgroundColor: C.goldFaint }]}>
                <View style={[s.metricBarFill, {
                  backgroundColor: C.gold,
                  width: `${Math.min((totalXP / 5000) * 100, 100)}%`,
                }]} />
              </View>
            </View>

            {/* Completed */}
            <View style={[s.metricCard, { borderColor: C.greenDim }]}>
              <CornerFrame color={C.green} size={6} />
              <Text style={s.metricIcon}>✓</Text>
              <Text style={[s.metricValue, { color: C.green }]}>{completedCount}</Text>
              <Text style={s.metricLabel}>COMPLETE</Text>
              <View style={[s.metricBar, { backgroundColor: C.greenFaint }]}>
                <View style={[s.metricBarFill, {
                  backgroundColor: C.green,
                  width: `${Math.min((completedCount / 20) * 100, 100)}%`,
                }]} />
              </View>
            </View>

            {/* Streak */}
            <View style={[s.metricCard, { borderColor: C.amberDim }]}>
              <CornerFrame color={C.amber} size={6} />
              <Text style={s.metricIcon}>🔥</Text>
              <Text style={[s.metricValue, { color: C.amber }]}>{streakDays}</Text>
              <Text style={s.metricLabel}>STREAK</Text>
              <View style={[s.metricBar, { backgroundColor: C.amberFaint }]}>
                <View style={[s.metricBarFill, {
                  backgroundColor: C.amber,
                  width: `${Math.min((streakDays / 30) * 100, 100)}%`,
                }]} />
              </View>
            </View>

            {/* Avg Depth */}
            <View style={[s.metricCard, { borderColor: C.cyanDim }]}>
              <CornerFrame color={C.cyan} size={6} />
              <Text style={s.metricIcon}>◎</Text>
              <Text style={[s.metricValue, { color: C.cyan }]}>{avgDepth}</Text>
              <Text style={s.metricLabel}>AVG DEPTH</Text>
              <View style={[s.metricBar, { backgroundColor: C.cyanFaint }]}>
                <View style={[s.metricBarFill, {
                  backgroundColor: C.cyan,
                  width: `${(parseFloat(avgDepth) / 4) * 100}%`,
                }]} />
              </View>
            </View>
          </View>
        </View>

        {/* ═══════ STREAK MONITOR ═══════ */}
        <View style={s.sectionCard}>
          <CornerFrame color={C.amber} size={8} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text style={[s.sectionTitle, { color: C.amber }]}>◈ STREAK MONITOR</Text>
            <Animated.View style={{ flexDirection: 'row', alignItems: 'center', opacity: pulse }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: streakDays > 0 ? C.green : C.red, marginRight: 4 }} />
              <Text style={{ fontSize: 8, color: streakDays > 0 ? C.greenDim : C.redDim, fontFamily: mono }}>
                {streakDays > 0 ? 'ACTIVE' : 'INACTIVE'}
              </Text>
            </Animated.View>
          </View>

          <ScanLine color={C.amber} />

          {/* Streak stats row */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
            <View style={s.streakStatBox}>
              <Text style={[s.streakStatVal, { color: C.amber }]}>{streakDays}</Text>
              <Text style={s.streakStatLabel}>CURRENT</Text>
            </View>
            <View style={[s.streakDivider, { backgroundColor: C.wire }]} />
            <View style={s.streakStatBox}>
              <Text style={[s.streakStatVal, { color: C.text }]}>{longestStreak}</Text>
              <Text style={s.streakStatLabel}>RECORD</Text>
            </View>
            <View style={[s.streakDivider, { backgroundColor: C.wire }]} />
            <View style={s.streakStatBox}>
              <Text style={[s.streakStatVal, { color: C.green }]}>
                {weekData.filter(d => d.count > 0).length}
              </Text>
              <Text style={s.streakStatLabel}>THIS WEEK</Text>
            </View>
          </View>

          {/* Weekly Activity — Signal Bars */}
          <Text style={s.subLabel}>▸ WEEKLY SIGNAL</Text>
          <View style={s.weeklyChart}>
            {weekData.map((d, i) => {
              const isToday = i === ((today.getDay() + 6) % 7);
              const barHeight = Math.max(6, (d.count / maxActivity) * 56);
              const barColor = d.count > 0 ? C.green : C.wire;

              return (
                <View key={i} style={s.weekDayCol}>
                  {/* Signal bar */}
                  <View style={s.barContainer}>
                    <Animated.View style={[
                      s.bar,
                      {
                        height: barHeight,
                        backgroundColor: barColor,
                        opacity: d.count > 0 ? 1 : 0.3,
                      },
                      isToday && d.count > 0 && { opacity: pulse },
                    ]} />
                  </View>

                  {/* Day label */}
                  <Text style={[s.weekDayLabel, isToday && { color: C.cyan }]}>
                    {d.day}
                  </Text>

                  {/* Count */}
                  {d.count > 0 && (
                    <Text style={s.weekDayCount}>{d.count}</Text>
                  )}

                  {/* Today indicator */}
                  {isToday && (
                    <View style={s.todayDot} />
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* ═══════ DEPTH ANALYSIS ═══════ */}
        <View style={s.sectionCard}>
          <CornerFrame color={C.purple} size={8} />
          <Text style={[s.sectionTitle, { color: C.purple }]}>◈ MASTERY DEPTH ANALYSIS</Text>
          <ScanLine color={C.purple} />

          {depthMeta.map((meta, level) => {
            const count = depthBreakdown[level];
            const pct = Math.round((count / totalTracked) * 100);

            return (
              <View key={level} style={s.depthRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={[s.depthIcon, { color: meta.color }]}>{meta.icon}</Text>
                  <Text style={s.depthLabel}>D{level} — {meta.label}</Text>
                  <View style={{ flex: 1 }} />
                  <Text style={[s.depthCount, { color: meta.color }]}>{count}</Text>
                  <View style={[s.depthPctBadge, { backgroundColor: meta.color + '15', borderColor: meta.color + '40' }]}>
                    <Text style={[s.depthPctText, { color: meta.color }]}>{pct}%</Text>
                  </View>
                </View>
                <View style={s.depthBarTrack}>
                  <View style={[s.depthBarFill, { width: `${pct}%`, backgroundColor: meta.color }]} />
                  {/* Tick marks */}
                  {[25, 50, 75].map(t => (
                    <View key={t} style={[s.depthTick, { left: `${t}%` }]} />
                  ))}
                </View>
              </View>
            );
          })}

          {/* Depth summary */}
          <ScanLine color={C.purple} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <DataTag label="TOTAL TRACKED" value={totalTracked} color={C.purple} />
            <DataTag label="AVG DEPTH" value={avgDepth} color={C.cyan} />
            <DataTag label="MASTERY" value={depthBreakdown[4]} color={C.green} />
          </View>
        </View>

        {/* ═══════ ACHIEVEMENTS ═══════ */}
        <View style={s.sectionCard}>
          <CornerFrame color={C.gold} size={8} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[s.sectionTitle, { color: C.gold }]}>◈ ACHIEVEMENTS</Text>
            <View style={[s.achieveBadge, { borderColor: C.gold }]}>
              <Text style={[s.achieveBadgeText, { color: C.gold }]}>{achievementCount}</Text>
            </View>
          </View>

          <ScanLine color={C.gold} />

          {achievementCount === 0 ? (
            <View style={s.emptyState}>
              <Text style={s.emptyIcon}>🔒</Text>
              <Text style={s.emptyTitle}>NO ACHIEVEMENTS YET</Text>
              <Text style={s.emptyDesc}>
                Complete a lesson or practice activity to reach your next milestone.
              </Text>
            </View>
          ) : (
            <View>
              <Text style={s.achieveText}>
                {achievementCount} protocol{achievementCount !== 1 ? 's' : ''} unlocked. Continue to advance your clearance level.
              </Text>
              {/* Achievement indicator row */}
              <View style={s.achieveRow}>
                {Array.from({ length: Math.min(achievementCount, 8) }).map((_, i) => (
                  <View key={i} style={[s.achieveDot, { backgroundColor: C.gold }]} />
                ))}
                {achievementCount < 8 && Array.from({ length: 8 - achievementCount }).map((_, i) => (
                  <View key={`empty-${i}`} style={[s.achieveDot, { backgroundColor: C.wire }]} />
                ))}
              </View>
            </View>
          )}
        </View>

        {/* ═══════ SYSTEM MODULES (Quick Actions) ═══════ */}
        <View style={s.dividerRow}>
          <View style={s.dividerLine} />
          <Text style={s.dividerText}>QUICK LINKS</Text>
          <View style={s.dividerLine} />
        </View>

        <View style={s.modulesGrid}>
          {systemModules.map((mod) => {
            const faint = mod.color + '12';
            return (
              <TouchableOpacity
                key={mod.id}
                style={[s.moduleCard, { borderColor: mod.color + '35' }]}
                onPress={() => onNavigate && onNavigate(mod.screen)}
                activeOpacity={0.7}
              >
                <CornerFrame color={mod.color} size={6} />
                <Text style={[s.moduleIcon, { color: mod.color }]}>{mod.icon}</Text>
                <Text style={[s.moduleLabel, { color: mod.color }]}>{mod.label}</Text>
                <Text style={s.moduleSub}>{mod.sub}</Text>
                <View style={[s.moduleLine, { backgroundColor: mod.color + '30' }]} />
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ═══════ COMPLETED LESSONS LOG ═══════ */}
        {completedCount > 0 && (
          <View style={s.sectionCard}>
            <CornerFrame color={C.green} size={8} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={[s.sectionTitle, { color: C.green }]}>◈ MISSION LOG</Text>
              <Text style={s.logCount}>{completedCount} ENTRIES</Text>
            </View>

            <ScanLine color={C.green} />

            {(safeData.completedLessons || []).map((lessonId, i) => {
              const depth = depthLevels[lessonId] || 1;
              const depthColor = depthMeta[Math.min(depth, 4)].color;
              const depthName = depthMeta[Math.min(depth, 4)].label;

              return (
                <TouchableOpacity
                  key={lessonId}
                  style={s.logRow}
                  onPress={() => onSelectLesson && onSelectLesson(lessonId)}
                  activeOpacity={0.7}
                >
                  {/* Index */}
                  <View style={s.logIndex}>
                    <Text style={s.logIndexText}>{String(i + 1).padStart(2, '0')}</Text>
                  </View>

                  {/* Info */}
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={s.logId}>{lessonId}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                      <Text style={[s.logDepthTag, { color: depthColor }]}>D{depth}</Text>
                      <Text style={s.logDepthName}>{depthName}</Text>
                    </View>
                  </View>

                  {/* Depth bar */}
                  <View style={s.logDepthBar}>
                    {[1, 2, 3, 4].map(d => (
                      <View
                        key={d}
                        style={[s.logDepthSeg, {
                          backgroundColor: depth >= d ? depthColor : C.wire,
                        }]}
                      />
                    ))}
                  </View>

                  <Text style={{ color: C.textGhost, fontFamily: mono, marginLeft: 8 }}>▸</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* ═══════ FOOTER ═══════ */}
        <View style={s.footer}>
          <View style={s.footerDivider}>
            <View style={s.dividerLine} />
            <View style={[s.footerDot, { backgroundColor: C.cyan }]} />
            <View style={s.dividerLine} />
          </View>
          <Text style={s.footerText}>◈ KESANDU · YOUR PROGRESS</Text>
          <Text style={s.footerText}>AI & DATA ENGINEERING PLATFORM</Text>
          <Text style={[s.footerText, { marginTop: 4, color: C.textGhost }]}>
            OBSERVE. ANALYZE. ENGINEER. DEPLOY.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ═══════════════ STYLES ═══════════════
const s = StyleSheet.create({
  // System Header
  sysHeader: { alignItems: 'center', marginBottom: 16, paddingTop: 8 },
  sysLogo: { fontSize: 28, fontWeight: '800', color: C.cyan, fontFamily: mono, letterSpacing: 4 },
  sysCursor: { fontSize: 28, color: C.cyan, fontFamily: mono, marginLeft: 2 },
  sysTagline: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 5, marginTop: 4 },

  // Operator Card
  operatorCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  avatarRing: {
    width: 50, height: 50, borderRadius: 25, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelLit,
  },
  avatarPulse: {
    position: 'absolute', width: 60, height: 60, borderRadius: 30, borderWidth: 1,
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: C.text, fontFamily: mono },
  operatorName: { fontSize: 16, fontWeight: '700', color: C.text, fontFamily: mono, letterSpacing: 1, marginRight: 8 },
  rankBadge: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1,
  },
  rankBadgeText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  statusRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  statusItem: { flexDirection: 'row', alignItems: 'center' },
  statusDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  statusText: { fontSize: 9, color: C.greenDim, fontFamily: mono, letterSpacing: 1 },
  statusTime: { fontSize: 9, color: C.textGhost, fontFamily: mono },

  // Divider
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  dividerLine: { flex: 1, height: 1, backgroundColor: C.wire },
  dividerText: { color: C.textGhost, fontSize: 9, fontFamily: mono, letterSpacing: 2, marginHorizontal: 12 },

  // Metrics
  metricsContainer: { marginBottom: 16 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricCard: {
    width: (width - 48) / 2, backgroundColor: C.panel, borderRadius: 10,
    padding: 14, borderWidth: 1, alignItems: 'center',
  },
  metricIcon: { fontSize: 18, marginBottom: 4 },
  metricValue: { fontSize: 26, fontWeight: '800', fontFamily: mono },
  metricLabel: { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginTop: 4, marginBottom: 8 },
  metricBar: { width: '100%', height: 3, borderRadius: 2, overflow: 'hidden' },
  metricBarFill: { height: '100%', borderRadius: 2 },

  // Section Card
  sectionCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1 },
  subLabel: { fontSize: 9, fontWeight: '700', color: C.textGhost, fontFamily: mono, letterSpacing: 1, marginBottom: 10 },

  // Streak Monitor
  streakStatBox: { flex: 1, alignItems: 'center' },
  streakStatVal: { fontSize: 28, fontWeight: '800', fontFamily: mono },
  streakStatLabel: { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginTop: 4 },
  streakDivider: { width: 1, height: 40, marginHorizontal: 4 },

  // Weekly Chart
  weeklyChart: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-end', height: 90,
  },
  weekDayCol: { alignItems: 'center', flex: 1 },
  barContainer: { height: 60, justifyContent: 'flex-end', marginBottom: 6 },
  bar: { width: 18, borderRadius: 3, minHeight: 4 },
  weekDayLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono },
  weekDayCount: { fontSize: 8, color: C.green, fontFamily: mono, marginTop: 1 },
  todayDot: {
    width: 4, height: 4, borderRadius: 2, backgroundColor: C.cyan, marginTop: 3,
  },

  // Depth Analysis
  depthRow: { marginBottom: 12 },
  depthIcon: { fontSize: 12, marginRight: 6, fontFamily: mono },
  depthLabel: { fontSize: 11, color: C.textDim, fontFamily: mono, letterSpacing: 0.5 },
  depthCount: { fontSize: 12, fontWeight: '700', fontFamily: mono, marginRight: 6 },
  depthPctBadge: {
    paddingHorizontal: 6, paddingVertical: 1, borderRadius: 3, borderWidth: 1,
  },
  depthPctText: { fontSize: 9, fontWeight: '700', fontFamily: mono },
  depthBarTrack: {
    height: 6, backgroundColor: C.panelLit, borderRadius: 3,
    overflow: 'hidden', position: 'relative',
  },
  depthBarFill: { height: '100%', borderRadius: 3, opacity: 0.8 },
  depthTick: {
    position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: C.wire,
  },

  // Achievements
  achieveBadge: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelLit,
  },
  achieveBadgeText: { fontSize: 12, fontWeight: '800', fontFamily: mono },
  achieveText: { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 10 },
  achieveRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  achieveDot: { width: 14, height: 14, borderRadius: 3 },

  emptyState: { alignItems: 'center', paddingVertical: 16 },
  emptyIcon: { fontSize: 28, marginBottom: 8 },
  emptyTitle: { fontSize: 11, fontWeight: '700', color: C.textDim, fontFamily: mono, letterSpacing: 1, marginBottom: 6 },
  emptyDesc: { fontSize: 12, color: C.textGhost, textAlign: 'center', lineHeight: 18, maxWidth: 280 },

  // System Modules
  modulesGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20,
  },
  moduleCard: {
    width: (width - 48) / 2, backgroundColor: C.panel, borderRadius: 10,
    padding: 16, borderWidth: 1, alignItems: 'center',
  },
  moduleIcon: { fontSize: 16, fontFamily: mono, marginBottom: 6 },
  moduleLabel: { fontSize: 12, fontWeight: '700', fontFamily: mono, letterSpacing: 1.5 },
  moduleSub: { fontSize: 9, color: C.textGhost, fontFamily: mono, marginTop: 3 },
  moduleLine: { width: '60%', height: 1, marginTop: 10, borderRadius: 1 },

  // Mission Log
  logCount: { fontSize: 9, color: C.greenDim, fontFamily: mono, letterSpacing: 1 },
  logRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  logIndex: {
    width: 26, height: 26, borderRadius: 6, backgroundColor: C.panelLit,
    borderWidth: 1, borderColor: C.wire,
    alignItems: 'center', justifyContent: 'center',
  },
  logIndexText: { fontSize: 10, color: C.textGhost, fontFamily: mono, fontWeight: '700' },
  logId: { fontSize: 13, color: C.text, fontWeight: '600' },
  logDepthTag: { fontSize: 9, fontFamily: mono, fontWeight: '700', marginRight: 6 },
  logDepthName: { fontSize: 9, color: C.textGhost, fontFamily: mono },
  logDepthBar: { flexDirection: 'row', gap: 3 },
  logDepthSeg: { width: 14, height: 4, borderRadius: 2 },

  // Footer
  footer: { alignItems: 'center', paddingVertical: 20 },
  footerDivider: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 12 },
  footerDot: { width: 6, height: 6, borderRadius: 3, marginHorizontal: 8 },
  footerText: { fontSize: 9, color: C.textDim, fontFamily: mono, letterSpacing: 2, marginBottom: 3 },
});

export default DashboardScreen;