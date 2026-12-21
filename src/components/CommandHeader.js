import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform, Animated,
} from 'react-native';

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const P = {
  void: '#04070B',
  panel: '#0A1019',
  panelLit: '#0F1A28',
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
  amber: '#FFAB00',
  amberDim: '#7D5500',
  amberFaint: '#2E1F00',
  gold: '#FFD600',
  goldDim: '#7D6A00',
  goldFaint: '#2E2600',
  purple: '#BB86FC',
  red: '#FF3D5A',
};

const CornerFrame = ({ color = P.cyan, size = 10 }) => (
  <>
    <View style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottomWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottomWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
  </>
);

// ═══════════════════════════════════════════════════════════════
//  OBSIDIAN COMMAND HEADER
//  Drop-in replacement for the old homeHeader block
// ═══════════════════════════════════════════════════════════════
export default function CommandHeader({
  totalXP = 0,
  streakDays = 0,
  completedCount = 0,
  avgDepth = 0,
  userName = '',
  onDashboardPress,
}) {
  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.3)).current;
  const glowCycle = useRef(new Animated.Value(0)).current;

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

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowCycle, { toValue: 1, duration: 3000, useNativeDriver: true }),
        Animated.timing(glowCycle, { toValue: 0, duration: 3000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const getRank = () => {
    if (totalXP >= 5000) return { label: 'ARCHITECT', color: P.gold, icon: '◈' };
    if (totalXP >= 2000) return { label: 'ENGINEER', color: P.purple, icon: '◆' };
    if (totalXP >= 500) return { label: 'SPECIALIST', color: P.cyan, icon: '◇' };
    if (totalXP >= 100) return { label: 'OPERATIVE', color: P.green, icon: '○' };
    return { label: 'INITIATE', color: P.textDim, icon: '·' };
  };

  const rank = getRank();
  const displayName = userName
    ? userName.split('@')[0].toUpperCase()
    : 'OPERATOR';
  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <View style={h.container}>
      <CornerFrame color={P.cyan} size={12} />

      {/* ── Row 1: Logo + System Status ── */}
      <View style={h.topRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={h.logo}>KESANDU</Text>
          <Animated.Text style={[h.cursor, { opacity: blink }]}>_</Animated.Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {/* System clock */}
          <View style={h.clockBox}>
            <Text style={h.clockTime}>{timeStr}</Text>
            <Text style={h.clockDate}>{dateStr}</Text>
          </View>

          {/* Status dot */}
          <Animated.View style={[h.statusDot, { opacity: pulse }]} />
        </View>
      </View>

      {/* ── Row 2: Tagline + Rank ── */}
      <View style={h.taglineRow}>
        <Text style={h.tagline}>BIRTH OF A GURU</Text>
        <View style={[h.rankBadge, { borderColor: rank.color + '50', backgroundColor: rank.color + '10' }]}>
          <Text style={[h.rankIcon, { color: rank.color }]}>{rank.icon}</Text>
          <Text style={[h.rankText, { color: rank.color }]}>{rank.label}</Text>
        </View>
      </View>

      {/* ── Scan line ── */}
      <View style={h.scanLine} />

      {/* ── Row 3: Operator ID ── */}
      <View style={h.operatorRow}>
        <View style={[h.avatarBox, { borderColor: rank.color }]}>
          <Animated.View style={[h.avatarPulse, { borderColor: rank.color, opacity: pulse }]} />
          <Text style={h.avatarLetter}>{displayName.charAt(0)}</Text>
        </View>

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={h.operatorName}>{displayName}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
            <View style={h.inlineTag}>
              <View style={[h.tagDot, { backgroundColor: P.gold }]} />
              <Text style={[h.tagLabel, { color: P.textGhost }]}>XP </Text>
              <Text style={[h.tagValue, { color: P.gold }]}>{totalXP}</Text>
            </View>
            <View style={h.inlineTag}>
              <View style={[h.tagDot, { backgroundColor: P.amber }]} />
              <Text style={[h.tagLabel, { color: P.textGhost }]}>STREAK </Text>
              <Text style={[h.tagValue, { color: P.amber }]}>{streakDays}d</Text>
            </View>
            <View style={h.inlineTag}>
              <View style={[h.tagDot, { backgroundColor: P.cyan }]} />
              <Text style={[h.tagLabel, { color: P.textGhost }]}>DEPTH </Text>
              <Text style={[h.tagValue, { color: P.cyan }]}>{avgDepth}</Text>
            </View>
          </View>
        </View>

        {/* Dashboard button */}
        <TouchableOpacity
          style={h.dashBtn}
          onPress={onDashboardPress}
          activeOpacity={0.7}
        >
          <CornerFrame color={P.cyan} size={5} />
          <Text style={h.dashBtnIcon}>◎</Text>
          <Text style={h.dashBtnLabel}>HQ</Text>
        </TouchableOpacity>
      </View>

      {/* ── Row 4: Metric Strip ── */}
      <View style={h.metricStrip}>
        <MetricCell
          label="XP"
          value={totalXP}
          color={P.gold}
          maxVal={5000}
        />
        <View style={h.metricDivider} />
        <MetricCell
          label="DONE"
          value={completedCount}
          color={P.green}
          maxVal={Math.max(completedCount, 20)}
        />
        <View style={h.metricDivider} />
        <MetricCell
          label="STREAK"
          value={streakDays}
          color={P.amber}
          maxVal={30}
          suffix="d"
        />
        <View style={h.metricDivider} />
        <MetricCell
          label="DEPTH"
          value={avgDepth}
          color={P.cyan}
          maxVal={4}
        />
      </View>

      {/* ── Bottom Wire ── */}
      <View style={h.bottomWire}>
        <Animated.View style={[h.wireGlow, { opacity: glowCycle }]} />
      </View>
    </View>
  );
}

// ── Mini metric cell ──
function MetricCell({ label, value, color, maxVal = 100, suffix = '' }) {
  const pct = Math.min((value / maxVal) * 100, 100);
  return (
    <View style={h.metricCell}>
      <Text style={h.metricLabel}>{label}</Text>
      <Text style={[h.metricValue, { color }]}>{value}{suffix}</Text>
      <View style={h.metricBar}>
        <View style={[h.metricBarFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

// ═══════════════ STYLES ═══════════════
const h = StyleSheet.create({
  container: {
    backgroundColor: P.panel,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: P.wire,
    // Subtle bottom glow
    shadowColor: P.cyan,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 4,
  },

  // Row 1
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  logo: {
    fontSize: 20,
    fontWeight: '800',
    color: P.cyan,
    fontFamily: mono,
    letterSpacing: 4,
  },
  cursor: {
    fontSize: 20,
    color: P.cyan,
    fontFamily: mono,
    marginLeft: 1,
  },
  clockBox: {
    alignItems: 'flex-end',
  },
  clockTime: {
    fontSize: 11,
    color: P.textDim,
    fontFamily: mono,
    fontWeight: '600',
    letterSpacing: 1,
  },
  clockDate: {
    fontSize: 8,
    color: P.textGhost,
    fontFamily: mono,
    letterSpacing: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: P.green,
  },

  // Row 2
  taglineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 9,
    color: P.textGhost,
    fontFamily: mono,
    letterSpacing: 4,
  },
  rankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    borderWidth: 1,
    gap: 4,
  },
  rankIcon: {
    fontSize: 10,
    fontFamily: mono,
  },
  rankText: {
    fontSize: 8,
    fontWeight: '800',
    fontFamily: mono,
    letterSpacing: 1.5,
  },

  // Scan line
  scanLine: {
    height: 1,
    backgroundColor: P.cyan,
    opacity: 0.1,
    marginBottom: 10,
  },

  // Row 3
  operatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: P.panelLit,
  },
  avatarPulse: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
  },
  avatarLetter: {
    fontSize: 16,
    fontWeight: '800',
    color: P.text,
    fontFamily: mono,
  },
  operatorName: {
    fontSize: 14,
    fontWeight: '700',
    color: P.text,
    fontFamily: mono,
    letterSpacing: 1.5,
  },
  inlineTag: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  tagDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginRight: 4,
  },
  tagLabel: {
    fontSize: 8,
    fontFamily: mono,
    letterSpacing: 0.5,
  },
  tagValue: {
    fontSize: 9,
    fontFamily: mono,
    fontWeight: '700',
  },
  dashBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: P.panelLit,
    borderWidth: 1,
    borderColor: P.wireHot,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashBtnIcon: {
    fontSize: 16,
    color: P.cyan,
    fontFamily: mono,
  },
  dashBtnLabel: {
    fontSize: 7,
    color: P.textGhost,
    fontFamily: mono,
    letterSpacing: 1,
    marginTop: 1,
  },

  // Row 4: Metrics
  metricStrip: {
    flexDirection: 'row',
    backgroundColor: P.panelLit,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: P.wire,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    height: '100%',
    backgroundColor: P.wire,
    marginHorizontal: 2,
  },
  metricLabel: {
    fontSize: 7,
    color: P.textGhost,
    fontFamily: mono,
    letterSpacing: 2,
    marginBottom: 3,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: mono,
  },
  metricBar: {
    width: '80%',
    height: 2,
    backgroundColor: P.wire,
    borderRadius: 1,
    marginTop: 4,
    overflow: 'hidden',
  },
  metricBarFill: {
    height: '100%',
    borderRadius: 1,
  },

  // Bottom wire
  bottomWire: {
    height: 2,
    backgroundColor: P.wire,
    borderRadius: 1,
    marginTop: 12,
    overflow: 'hidden',
  },
  wireGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: P.cyan,
  },
});