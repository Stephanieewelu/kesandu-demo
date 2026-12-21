// src/theme.js
// ═══════════════════════════════════════════════════════════════════════════════
//  KESANDU GURU — UNIFIED DESIGN SYSTEM
//  Codename: OBSIDIAN
//  Version: 5.0
// ═══════════════════════════════════════════════════════════════════════════════
import { Platform, StyleSheet, Dimensions } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ═══════════════════════════════════════════════════════════════════════════════
//  1. TYPOGRAPHY
// ═══════════════════════════════════════════════════════════════════════════════
export const TYPOGRAPHY = {
  mono: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  // Use system font for body text (default), mono for UI chrome / data
};

const mono = TYPOGRAPHY.mono;

// ═══════════════════════════════════════════════════════════════════════════════
//  2. COLOR SYSTEM — FULL EXTENDED PALETTE
//     Every color has 3 variants: full / dim / faint
//     Use "faint" for backgrounds, "dim" for borders, "full" for text/accents
// ═══════════════════════════════════════════════════════════════════════════════
export const PALETTE = {
  // ── Backgrounds ──
  void:       '#04070B',   // deepest black — app background
  panel:      '#0A1019',   // primary surface
  panelLit:   '#0F1A28',   // elevated surface / hover
  panelGlow:  '#132236',   // highlighted surface

  // ── Structural ──
  wire:       '#17263A',   // borders, dividers, tracks
  wireHot:    '#1C3350',   // active borders, focus rings

  // ── Text ──
  text:       '#C8E0FF',   // primary text (cold white-blue)
  textDim:    '#5E7F9E',   // secondary text
  textGhost:  '#2E4A64',   // muted / placeholder text

  // ── Cyan (Primary Accent) ──
  cyan:       '#00E5FF',
  cyanDim:    '#00707D',
  cyanFaint:  '#002B33',

  // ── Green (Success / Positive) ──
  green:      '#00FF9C',
  greenDim:   '#007A4B',
  greenFaint: '#002E1E',

  // ── Purple (Info / Secondary Accent) ──
  purple:     '#BB86FC',
  purpleDim:  '#5D4380',
  purpleFaint:'#1A1230',

  // ── Amber (Warning / Streak) ──
  amber:      '#FFAB00',
  amberDim:   '#7D5500',
  amberFaint: '#2E1F00',

  // ── Red (Danger / Critical) ──
  red:        '#FF3D5A',
  redDim:     '#7D1E2D',
  redFaint:   '#2E0B11',

  // ── Gold (XP / Reward) ──
  gold:       '#FFD600',
  goldDim:    '#7D6A00',
  goldFaint:  '#2E2600',

  // ── Blue (Info / Links) ──
  blue:       '#448AFF',
  blueDim:    '#224580',
  blueFaint:  '#0D1A30',
};

// ═══════════════════════════════════════════════════════════════════════════════
//  3. COLORS — BACKWARD-COMPATIBLE EXPORT
//     Maps old COLORS keys → new PALETTE values
//     Screens that already import COLORS will work without changes
// ═══════════════════════════════════════════════════════════════════════════════
export const COLORS = {
  bg:            PALETTE.void,
  surface:       PALETTE.panel,
  surfaceLight:  PALETTE.panelLit,
  border:        PALETTE.wire,
  text:          PALETTE.text,
  textSecondary: PALETTE.textDim,
  textMuted:     PALETTE.textGhost,
  accent:        PALETTE.cyan,
  success:       PALETTE.green,
  gold:          PALETTE.gold,
  danger:        PALETTE.red,
  warning:       PALETTE.amber,
  info:          PALETTE.blue,
  // Extended (available via COLORS too)
  purple:        PALETTE.purple,
  cyan:          PALETTE.cyan,
};

// ═══════════════════════════════════════════════════════════════════════════════
//  4. SPACING & RADIUS SCALE
// ═══════════════════════════════════════════════════════════════════════════════
export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const RADIUS = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 10,
  xl: 12,
  pill: 100,
};

// ═══════════════════════════════════════════════════════════════════════════════
//  5. BOTTOM TAB BAR — OBSIDIAN STYLE
// ═══════════════════════════════════════════════════════════════════════════════
export const tabStyles = StyleSheet.create({
  // Outer container — sits at bottom of screen
  wrapper: {
    backgroundColor: PALETTE.panel,
    borderTopWidth: 1,
    borderTopColor: PALETTE.cyan + '18',
    zIndex: 100,
    width: '100%',
    // Subtle top glow
    shadowColor: PALETTE.cyan,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },

  // Scrollable tab row content
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'web' ? 12 : 28,
  },

  // Individual tab
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    marginHorizontal: 2,
    minWidth: 82,
    position: 'relative',
  },

  // Active tab background
  tabActive: {
    backgroundColor: PALETTE.cyan + '0C',
    borderWidth: 1,
    borderColor: PALETTE.cyan + '25',
  },

  // Tab icon (emoji)
  icon: {
    fontSize: 18,
    marginBottom: 2,
  },

  // Tab label — inactive
  label: {
    fontSize: 9,
    color: PALETTE.textGhost,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 1,
    fontFamily: mono,
  },

  // Tab label — active
  labelActive: {
    color: PALETTE.cyan,
    fontWeight: '700',
    letterSpacing: 1.2,
  },

  // Secondary / more-menu label
  labelSecondary: {
    color: PALETTE.textGhost,
    fontSize: 9,
    fontFamily: mono,
  },

  textGroup: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 28,
  },

  hint: {
    marginTop: 2,
    fontSize: 8,
    color: PALETTE.textGhost,
    textAlign: 'center',
    fontFamily: mono,
    letterSpacing: 0.6,
    opacity: 0.9,
  },

  hintActive: {
    color: PALETTE.text,
    opacity: 1,
  },

  hintSecondary: {
    color: PALETTE.textGhost,
  },

  // Glowing underline dot
  activeIndicator: {
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: PALETTE.cyan,
    marginTop: 4,
    // Glow effect
    shadowColor: PALETTE.cyan,
    shadowOpacity: 0.9,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },

  // Vertical separator between tab groups
  separator: {
    width: 1,
    height: 20,
    backgroundColor: PALETTE.wire,
    marginHorizontal: 4,
    opacity: 0.5,
  },
});

// ═══════════════════════════════════════════════════════════════════════════════
//  6. SHARED COMPONENT STYLES
//     Reusable across every screen — import { shared } from '../theme'
// ═══════════════════════════════════════════════════════════════════════════════
export const shared = StyleSheet.create({
  // ── Screens ──
  screen: {
    flex: 1,
    backgroundColor: PALETTE.void,
  },
  scrollContent: {
    padding: SPACE.lg,
    paddingBottom: 50,
  },

  // ── System Header (logo block) ──
  sysHeader: {
    alignItems: 'center',
    marginBottom: SPACE.lg,
    paddingTop: SPACE.sm,
  },
  sysLogo: {
    fontSize: 26,
    fontWeight: '800',
    color: PALETTE.cyan,
    fontFamily: mono,
    letterSpacing: 3,
  },
  sysCursor: {
    fontSize: 26,
    color: PALETTE.cyan,
    fontFamily: mono,
    marginLeft: 2,
  },
  sysTagline: {
    fontSize: 10,
    color: PALETTE.textGhost,
    fontFamily: mono,
    letterSpacing: 4,
    marginTop: 4,
  },

  // ── Divider with label ──
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    marginTop: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: PALETTE.wire,
  },
  dividerText: {
    color: PALETTE.textGhost,
    fontSize: 9,
    fontFamily: mono,
    letterSpacing: 2,
    marginHorizontal: 12,
  },

  // ── Scan line separator ──
  scanLine: {
    height: 1,
    opacity: 0.15,
    marginVertical: 10,
  },

  // ── Panel / Card ──
  panel: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.xl,
    padding: SPACE.lg,
    borderWidth: 1,
    borderColor: PALETTE.wire,
    marginBottom: SPACE.lg,
  },
  panelTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: PALETTE.cyan,
    fontFamily: mono,
    letterSpacing: 1,
  },

  // ── Section label ──
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: mono,
    letterSpacing: 1,
    marginBottom: 10,
  },

  // ── Detail header bar ──
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.wire,
  },
  backTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 70,
  },
  backArrow: {
    fontSize: 18,
    color: PALETTE.textDim,
    marginRight: 4,
  },
  backLabel: {
    fontSize: 10,
    color: PALETTE.textGhost,
    fontFamily: mono,
    letterSpacing: 1,
  },

  // ── Terminal box (code / notes) ──
  terminalBox: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: PALETTE.wire,
  },
  terminalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: PALETTE.panelLit,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.wire,
  },
  termDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 5,
  },
  terminalLabel: {
    fontSize: 9,
    color: PALETTE.textGhost,
    fontFamily: mono,
    letterSpacing: 1,
  },
  terminalFooter: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: PALETTE.panelLit,
    borderTopWidth: 1,
    borderTopColor: PALETTE.wire,
  },
  terminalFooterText: {
    fontSize: 9,
    color: PALETTE.textGhost,
    fontFamily: mono,
    letterSpacing: 0.5,
  },
  codeText: {
    fontSize: 11,
    color: PALETTE.green,
    fontFamily: mono,
    lineHeight: 18,
  },

  // ── Data tag (inline label + value) ──
  dataTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  // ── Primary action button ──
  primaryBtn: {
    backgroundColor: PALETTE.cyanFaint,
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETTE.cyanDim,
  },
  primaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: PALETTE.cyan,
    fontFamily: mono,
    letterSpacing: 2,
  },

  // ── Secondary / back button ──
  secondaryBtn: {
    backgroundColor: PALETTE.panel,
    borderRadius: RADIUS.lg,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: PALETTE.wire,
  },
  secondaryBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: PALETTE.textDim,
    fontFamily: mono,
    letterSpacing: 1.5,
  },

  // ── Danger / end button ──
  dangerBtn: {
    backgroundColor: PALETTE.redFaint,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: PALETTE.redDim,
  },
  dangerBtnText: {
    fontSize: 10,
    color: PALETTE.red,
    fontWeight: '700',
    fontFamily: mono,
    letterSpacing: 1,
  },

  // ── Badge / pill ──
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 8,
    fontWeight: '800',
    fontFamily: mono,
    letterSpacing: 1,
  },

  // ── Chip (tech / module) ──
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: PALETTE.wire,
    backgroundColor: PALETTE.panelLit,
  },
  chipText: {
    fontSize: 10,
    fontFamily: mono,
    fontWeight: '600',
  },

  // ── Score circle ──
  scoreCircle: {
    borderWidth: 2,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETTE.panelLit,
  },
  scoreCircleText: {
    fontWeight: '800',
    fontFamily: mono,
  },

  // ── Score bar row ──
  scoreBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  scoreBarLabel: {
    fontSize: 10,
    color: PALETTE.textDim,
    fontFamily: mono,
    letterSpacing: 0.5,
  },
  scoreBarTrack: {
    flex: 1,
    height: 6,
    backgroundColor: PALETTE.panelLit,
    borderRadius: 3,
    overflow: 'hidden',
    position: 'relative',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 3,
    opacity: 0.85,
  },
  scoreBarTick: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: PALETTE.wire,
  },
  scoreBarValue: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: mono,
    textAlign: 'right',
  },

  // ── List item / row ──
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.wire,
  },
  listIndex: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sm,
    backgroundColor: PALETTE.panelLit,
    borderWidth: 1,
    borderColor: PALETTE.wire,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listIndexText: {
    fontSize: 10,
    color: PALETTE.textGhost,
    fontFamily: mono,
    fontWeight: '700',
  },

  // ── Strength item ──
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  strengthBullet: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: PALETTE.greenDim,
    backgroundColor: PALETTE.greenFaint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },

  // ── Warning / improvement item ──
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  warningBullet: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderColor: PALETTE.amberDim,
    backgroundColor: PALETTE.amberFaint,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },

  // ── Empty state ──
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: PALETTE.textDim,
    fontFamily: mono,
    letterSpacing: 1,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 12,
    color: PALETTE.textGhost,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },

  // ── Footer ──
  footer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  footerDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 12,
  },
  footerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginHorizontal: 8,
  },
  footerText: {
    fontSize: 9,
    color: PALETTE.textGhost,
    fontFamily: mono,
    letterSpacing: 2,
    marginBottom: 3,
  },
});

// ═══════════════════════════════════════════════════════════════════════════════
//  7. HELPER COMPONENTS (render functions — use in JSX)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Corner bracket frame overlay.
 * Usage: <View style={...}>{CornerFrame(C.cyan, 10)}<Text>...</Text></View>
 * Or import the React component version below.
 */
export const cornerFrameStyles = (color = PALETTE.cyan, size = 10) => ({
  tl: { position: 'absolute', top: -1, left: -1, width: size, height: size, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: color },
  tr: { position: 'absolute', top: -1, right: -1, width: size, height: size, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: color },
  bl: { position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottomWidth: 1.5, borderLeftWidth: 1.5, borderColor: color },
  br: { position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottomWidth: 1.5, borderRightWidth: 1.5, borderColor: color },
});

// ═══════════════════════════════════════════════════════════════════════════════
//  8. ANIMATION PRESETS
//     Use with Animated.timing / Animated.loop
// ═══════════════════════════════════════════════════════════════════════════════
export const ANIM = {
  blink: {
    duration: 530,
    useNativeDriver: true,
  },
  pulse: {
    durationUp: 1500,
    durationDown: 1500,
    useNativeDriver: true,
    minOpacity: 0.3,
    maxOpacity: 1,
  },
  scan: {
    duration: 600,
    useNativeDriver: true,
  },
  slideIn: {
    duration: 800,
    useNativeDriver: true,
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
//  9. UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

/** Get color for a score value (0-100) */
export const getScoreColor = (score) => {
  if (score >= 80) return PALETTE.green;
  if (score >= 60) return PALETTE.cyan;
  if (score >= 40) return PALETTE.amber;
  return PALETTE.red;
};

/** Get faint background for a score value */
export const getScoreFaint = (score) => {
  if (score >= 80) return PALETTE.greenFaint;
  if (score >= 60) return PALETTE.cyanFaint;
  if (score >= 40) return PALETTE.amberFaint;
  return PALETTE.redFaint;
};

/** Get dim border for a score value */
export const getScoreDim = (score) => {
  if (score >= 80) return PALETTE.greenDim;
  if (score >= 60) return PALETTE.cyanDim;
  if (score >= 40) return PALETTE.amberDim;
  return PALETTE.redDim;
};

/** Get color for difficulty level */
export const getDifficultyColor = (diff) => {
  const d = (diff || '').toUpperCase();
  if (['EASY', 'BEGINNER', 'FOUNDATIONAL', 'ENTRY'].includes(d)) return PALETTE.green;
  if (['MEDIUM', 'MED', 'INTERMEDIATE', 'STANDARD'].includes(d)) return PALETTE.amber;
  if (['HARD', 'ADVANCED', 'EXPERT', 'CRITICAL'].includes(d)) return PALETTE.red;
  return PALETTE.textDim;
};

/** Get faint bg for difficulty */
export const getDifficultyFaint = (diff) => {
  const d = (diff || '').toUpperCase();
  if (['EASY', 'BEGINNER', 'FOUNDATIONAL', 'ENTRY'].includes(d)) return PALETTE.greenFaint;
  if (['MEDIUM', 'MED', 'INTERMEDIATE', 'STANDARD'].includes(d)) return PALETTE.amberFaint;
  if (['HARD', 'ADVANCED', 'EXPERT', 'CRITICAL'].includes(d)) return PALETTE.redFaint;
  return PALETTE.panelLit;
};

/** Get verdict / rank color */
export const getVerdictColor = (verdict) => {
  const v = (verdict || '').toLowerCase();
  if (['excellent', 'mastery', 'architect'].includes(v)) return PALETTE.green;
  if (['good', 'proficient', 'engineer'].includes(v)) return PALETTE.cyan;
  if (['fair', 'developing', 'specialist'].includes(v)) return PALETTE.amber;
  return PALETTE.red;
};

/** Generate a color with opacity suffix for RN (e.g. '#00E5FF40') */
export const withOpacity = (hex, opacity255) => {
  const o = Math.round(opacity255).toString(16).padStart(2, '0');
  return `${hex}${o}`;
};

// ═══════════════════════════════════════════════════════════════════════════════
//  10. SCREEN-WIDTH GRID HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

/** Width for a 2-column grid card (accounting for padding + gap) */
export const GRID_2_COL = (SCREEN_WIDTH - (SPACE.lg * 2) - SPACE.sm) / 2;

/** Width for a 3-column grid card */
export const GRID_3_COL = (SCREEN_WIDTH - (SPACE.lg * 2) - (SPACE.sm * 2)) / 3;
