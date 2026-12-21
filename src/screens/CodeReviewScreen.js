import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  TextInput, ActivityIndicator, Alert, Platform, Animated,
} from 'react-native';
import useCodeReview from '../hooks/useCodeReview';

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════ AXIOM COLOR SYSTEM ═══════════════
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
  blue: '#448AFF',
};

const LANGUAGES = [
  { value: 'python', label: 'Python', icon: '🐍' },
  { value: 'javascript', label: 'JavaScript', icon: '⚡' },
  { value: 'typescript', label: 'TypeScript', icon: '🔷' },
  { value: 'java', label: 'Java', icon: '☕' },
  { value: 'sql', label: 'SQL', icon: '🗄️' },
  { value: 'go', label: 'Go', icon: '🔵' },
  { value: 'rust', label: 'Rust', icon: '⚙️' },
  { value: 'cpp', label: 'C++', icon: '🔧' },
  { value: 'csharp', label: 'C#', icon: '🟣' },
  { value: 'scala', label: 'Scala', icon: '🔴' },
];

const ROLES = [
  { value: 'Data Engineer', icon: '⛏️' },
  { value: 'AI Engineer', icon: '🧠' },
  { value: 'Data Scientist', icon: '📊' },
  { value: 'Backend Engineer', icon: '🔩' },
  { value: 'Frontend Engineer', icon: '🎨' },
  { value: 'Full Stack Engineer', icon: '🔄' },
];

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

// ═══════════════ SELECTOR COMPONENT ═══════════════
function AxiomSelector({ label, items, selectedValue, onSelect, renderItem }) {
  const [open, setOpen] = useState(false);
  const selected = items.find(i => (i.value || i) === selectedValue);

  return (
    <View style={{ marginBottom: 16, zIndex: open ? 100 : 1 }}>
      {label && <Text style={sx.fieldLabel}>{label}</Text>}
      <TouchableOpacity
        style={sx.selectorBtn}
        onPress={() => setOpen(!open)}
        activeOpacity={0.75}
      >
        <CornerFrame color={open ? C.cyan : C.wire} size={6} />
        <Text style={sx.selectorValue}>
          {renderItem ? renderItem(selected) : (selected?.label || selected?.value || selectedValue)}
        </Text>
        <Text style={[sx.selectorArrow, open && { color: C.cyan }]}>
          {open ? '▲' : '▼'}
        </Text>
      </TouchableOpacity>

      {open && (
        <View style={sx.dropdownBox}>
          <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
            {items.map((item, idx) => {
              const val = item.value || item;
              const isActive = val === selectedValue;
              return (
                <TouchableOpacity
                  key={val}
                  style={[sx.dropdownItem, isActive && sx.dropdownItemActive]}
                  onPress={() => { onSelect(val); setOpen(false); }}
                >
                  {renderItem ? (
                    <Text style={[sx.dropdownText, isActive && sx.dropdownTextActive]}>
                      {renderItem(item)}
                    </Text>
                  ) : (
                    <Text style={[sx.dropdownText, isActive && sx.dropdownTextActive]}>
                      {item.label || item.value || item}
                    </Text>
                  )}
                  {isActive && (
                    <View style={sx.dropdownDot} />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

// ═══════════════ SCORE BAR COMPONENT ═══════════════
function ScoreBar({ label, score, maxScore = 10 }) {
  const pct = (score / maxScore) * 100;
  const color = score >= 8 ? C.green : score >= 6 ? C.cyan : score >= 4 ? C.amber : C.red;
  const faint = score >= 8 ? C.greenFaint : score >= 6 ? C.cyanFaint : score >= 4 ? C.amberFaint : C.redFaint;

  return (
    <View style={sx.scoreBarRow}>
      <Text style={sx.scoreBarLabel}>{label}</Text>
      <View style={sx.scoreBarTrack}>
        <View style={[sx.scoreBarFill, { width: `${pct}%`, backgroundColor: color }]} />
        {/* Tick marks */}
        {[25, 50, 75].map(t => (
          <View key={t} style={[sx.scoreBarTick, { left: `${t}%` }]} />
        ))}
      </View>
      <Text style={[sx.scoreBarValue, { color }]}>{score}/{maxScore}</Text>
    </View>
  );
}

// ═══════════════ ISSUE CARD COMPONENT ═══════════════
function IssueDiag({ issue }) {
  const sevColor = issue.severity === 'critical' ? C.red
    : issue.severity === 'high' ? C.amber
    : issue.severity === 'medium' ? C.cyan : C.textDim;
  const sevFaint = issue.severity === 'critical' ? C.redFaint
    : issue.severity === 'high' ? C.amberFaint
    : issue.severity === 'medium' ? C.cyanFaint : C.panelLit;

  return (
    <View style={[sx.issueCard, { borderLeftColor: sevColor }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <View style={[sx.sevBadge, { backgroundColor: sevFaint, borderColor: sevColor }]}>
          <Text style={[sx.sevBadgeText, { color: sevColor }]}>
            {(issue.severity || 'info').toUpperCase()}
          </Text>
        </View>
        {issue.line && (
          <Text style={sx.issueLine}>{issue.line}</Text>
        )}
      </View>
      <Text style={sx.issueTitle}>{issue.issue}</Text>
      {issue.fix && (
        <View style={sx.issueFixBox}>
          <View style={sx.issueFixHeader}>
            <View style={[sx.termDot, { backgroundColor: C.red, width: 6, height: 6 }]} />
            <View style={[sx.termDot, { backgroundColor: C.amber, width: 6, height: 6 }]} />
            <View style={[sx.termDot, { backgroundColor: C.green, width: 6, height: 6 }]} />
            <Text style={sx.issueFixLabel}>PATCH</Text>
          </View>
          <Text style={sx.issueFixText}>{issue.fix}</Text>
        </View>
      )}
    </View>
  );
}

// ═══════════════ COMPLEXITY COMPONENT ═══════════════
function ComplexityDiag({ label, value }) {
  return (
    <View style={sx.complexRow}>
      <Text style={sx.complexLabel}>{label}</Text>
      <View style={sx.complexValueBox}>
        <Text style={sx.complexValue}>{value}</Text>
      </View>
    </View>
  );
}

// ═══════════════ VERDICT HELPERS ═══════════════
function getVerdictColor(verdict) {
  switch (verdict) {
    case 'Excellent': return C.green;
    case 'Good': return C.cyan;
    case 'Fair': return C.amber;
    default: return C.red;
  }
}

function getVerdictFaint(verdict) {
  switch (verdict) {
    case 'Excellent': return C.greenFaint;
    case 'Good': return C.cyanFaint;
    case 'Fair': return C.amberFaint;
    default: return C.redFaint;
  }
}

// ═══════════════ MAIN COMPONENT ═══════════════
export default function CodeReviewScreen() {
  const codeReview = useCodeReview();
  const [showEditor, setShowEditor] = useState(true);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('python');
  const [context, setContext] = useState('');
  const [role, setRole] = useState('Data Engineer');
  const [selectedReview, setSelectedReview] = useState(null);
  const [showOptimizations, setShowOptimizations] = useState(false);

  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.3)).current;
  const scanPulse = useRef(new Animated.Value(0)).current;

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
  }, []);

  const handleSubmitCode = async () => {
    if (!code.trim()) {
      Alert.alert('Empty Code', 'Please write some code to review');
      return;
    }
    try {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scanPulse, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(scanPulse, { toValue: 0, duration: 600, useNativeDriver: true }),
        ])
      ).start();

      const review = await codeReview.submitForReview(code, language, context, role);
      scanPulse.stopAnimation();
      setCode('');
      setContext('');
      setShowEditor(false);
      setSelectedReview(review);
    } catch (e) {
      scanPulse.stopAnimation();
      Alert.alert('Error', e.message);
    }
  };

  const handleGetOptimizations = async (focusArea) => {
    if (selectedReview) {
      await codeReview.getOptimizations(selectedReview.id, focusArea);
      setShowOptimizations(true);
    }
  };

  const selectedLang = LANGUAGES.find(l => l.value === language);
  const selectedRole = ROLES.find(r => r.value === role);

  // ═══════════════════════════════════════
  //       SCREEN 1: CODE EDITOR INPUT
  // ═══════════════════════════════════════
  if (showEditor && !selectedReview) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }} showsVerticalScrollIndicator={false}>
          {/* System Header */}
          <View style={sx.sysHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={sx.sysLogo}>◈ AXIOM</Text>
              <Animated.Text style={[sx.sysCursor, { opacity: blink }]}>_</Animated.Text>
            </View>
            <Text style={sx.sysTagline}>CODE ANALYSIS ENGINE</Text>
            <View style={sx.sysDivider}>
              <View style={sx.sysDivLine} />
              <Text style={sx.sysDivText}>SUBMIT SPECIMEN</Text>
              <View style={sx.sysDivLine} />
            </View>
          </View>

          {/* Config Panel */}
          <View style={sx.configPanel}>
            <CornerFrame color={C.cyan} size={8} />
            <Text style={sx.configTitle}>◇ ANALYSIS CONFIGURATION</Text>
            <ScanLine color={C.cyan} />

            {/* Language Selector */}
            <AxiomSelector
              label="▸ LANGUAGE RUNTIME"
              items={LANGUAGES}
              selectedValue={language}
              onSelect={setLanguage}
              renderItem={(item) => item ? `${item.icon}  ${item.label}` : 'Select...'}
            />

            {/* Role Selector */}
            <AxiomSelector
              label="▸ OPERATOR PROFILE"
              items={ROLES}
              selectedValue={role}
              onSelect={setRole}
              renderItem={(item) => item ? `${item.icon}  ${item.value}` : 'Select...'}
            />
          </View>

          {/* Code Terminal */}
          <View style={sx.terminalBox}>
            <View style={sx.terminalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[sx.termDot, { backgroundColor: C.red }]} />
                <View style={[sx.termDot, { backgroundColor: C.amber }]} />
                <View style={[sx.termDot, { backgroundColor: C.green }]} />
              </View>
              <Text style={sx.terminalLabel}>
                CODE INPUT — {selectedLang?.icon || ''} {language.toUpperCase()}
              </Text>
            </View>
            <TextInput
              style={sx.codeInput}
              placeholder={`# Paste your ${language} code here...\n# AXIOM will analyze quality, performance, and patterns`}
              placeholderTextColor={C.textGhost}
              value={code}
              onChangeText={setCode}
              multiline
              numberOfLines={15}
              textAlignVertical="top"
            />
            <View style={sx.terminalFooter}>
              <Text style={sx.terminalFooterText}>
                {code.split('\n').length} LINES • {code.length} CHARS
              </Text>
            </View>
          </View>

          {/* Context Input */}
          <View style={sx.contextBox}>
            <Text style={sx.fieldLabel}>▸ CONTEXT BRIEF (OPTIONAL)</Text>
            <TextInput
              style={sx.contextInput}
              placeholder="What does this code do? Any specific concerns?"
              placeholderTextColor={C.textGhost}
              value={context}
              onChangeText={setContext}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={sx.submitBtn}
            onPress={handleSubmitCode}
            disabled={codeReview.loading}
            activeOpacity={0.75}
          >
            <CornerFrame color={C.cyan} size={8} />
            {codeReview.loading ? (
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <ActivityIndicator color={C.cyan} size="small" />
                <Animated.Text style={[sx.submitBtnText, { marginLeft: 10, opacity: scanPulse }]}>
                  ANALYZING SPECIMEN...
                </Animated.Text>
              </View>
            ) : (
              <Text style={sx.submitBtnText}>⟐ INITIATE ANALYSIS</Text>
            )}
          </TouchableOpacity>

          {/* Recent Analyses */}
          {codeReview.reviews.length > 0 && (
            <View style={{ marginTop: 20 }}>
              <View style={sx.sysDivider}>
                <View style={sx.sysDivLine} />
                <Text style={sx.sysDivText}>RECENT ANALYSES</Text>
                <View style={sx.sysDivLine} />
              </View>

              {codeReview.reviews.slice(-3).reverse().map(review => {
                const vc = getVerdictColor(review.review?.verdict);
                const vf = getVerdictFaint(review.review?.verdict);
                return (
                  <TouchableOpacity
                    key={review.id}
                    style={sx.recentCard}
                    onPress={() => { setSelectedReview(review); setShowEditor(false); }}
                    activeOpacity={0.75}
                  >
                    <CornerFrame color={vc} size={6} />
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[sx.recentScoreCircle, { borderColor: vc }]}>
                        <Text style={[sx.recentScoreVal, { color: vc }]}>
                          {review.review?.overallScore || '?'}
                        </Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
                          <View style={[sx.recentLangChip, { borderColor: C.cyan }]}>
                            <Text style={[sx.recentLangText, { color: C.cyan }]}>
                              {review.language?.toUpperCase()}
                            </Text>
                          </View>
                          <View style={[sx.recentLangChip, { borderColor: vc, marginLeft: 6 }]}>
                            <Text style={[sx.recentLangText, { color: vc }]}>
                              {review.review?.verdict || 'N/A'}
                            </Text>
                          </View>
                        </View>
                        <Text style={sx.recentDate}>
                          {new Date(review.submittedAt).toLocaleDateString()} • {new Date(review.submittedAt).toLocaleTimeString()}
                        </Text>
                      </View>
                      <Text style={{ color: C.textGhost, fontFamily: mono }}>▸</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //       SCREEN 2: REVIEW RESULTS
  // ═══════════════════════════════════════
  if (selectedReview && !showOptimizations) {
    const review = selectedReview.review;
    const vc = getVerdictColor(review?.verdict);
    const vf = getVerdictFaint(review?.verdict);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        {/* Header */}
        <View style={sx.detailHeader}>
          <TouchableOpacity
            onPress={() => { setSelectedReview(null); setShowEditor(true); setShowOptimizations(false); }}
            style={sx.backTouch}
          >
            <Text style={sx.backArrow}>◂</Text>
            <Text style={sx.backLabel}>AXIOM</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[sx.detailTag, { color: C.cyan }]}>ANALYSIS REPORT</Text>
            <Text style={sx.detailTitleSmall}>{selectedReview.language?.toUpperCase()} SPECIMEN</Text>
          </View>
          <View style={sx.headerScore}>
            <Text style={[sx.headerScoreVal, { color: vc }]}>{review?.overallScore || 0}</Text>
            <Text style={sx.headerScoreLabel}>SCORE</Text>
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 50 }}>
          {/* Verdict Card */}
          <View style={[sx.verdictCard, { borderColor: vc }]}>
            <CornerFrame color={vc} size={10} />
            <View style={{ alignItems: 'center' }}>
              <Text style={sx.verdictLabel}>ANALYSIS VERDICT</Text>
              <Text style={[sx.verdictScore, { color: vc }]}>{review?.overallScore || 0}%</Text>
              <View style={[sx.verdictBadge, { backgroundColor: vf, borderColor: vc }]}>
                <Text style={[sx.verdictBadgeText, { color: vc }]}>
                  {review?.verdict || 'UNKNOWN'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 12 }}>
                <DataTag label="LANG" value={selectedReview.language?.toUpperCase()} color={C.cyan} />
                <DataTag label="ROLE" value={selectedReview.role || 'N/A'} color={C.purple} />
              </View>
            </View>
          </View>

          {/* Score Breakdown */}
          <View style={sx.sectionBox}>
            <Text style={sx.sectionLabel}>◈ DIAGNOSTIC BREAKDOWN</Text>
            <View style={sx.scorePanel}>
              <CornerFrame color={C.cyan} size={6} />
              <ScoreBar label="Quality" score={review?.quality || 0} />
              <ScoreBar label="Readability" score={review?.readability || 0} />
              <ScoreBar label="Efficiency" score={review?.efficiency || 0} />
              <ScoreBar label="Correctness" score={review?.correctness || 0} />
              <ScoreBar label="Maintainability" score={review?.maintainability || 0} />
            </View>
          </View>

          {/* Strengths */}
          {review?.strengths?.length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.green }]}>◈ VERIFIED STRENGTHS</Text>
              {review.strengths.map((s, i) => (
                <View key={i} style={sx.strengthRow}>
                  <View style={sx.strengthBullet}>
                    <Text style={{ fontSize: 8, color: C.green }}>✓</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={sx.strengthText}>{s.point}</Text>
                    {s.category && (
                      <Text style={sx.strengthCat}>{s.category}</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Issues */}
          {review?.issues?.length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.amber }]}>▲ DETECTED ANOMALIES</Text>
              {review.issues.map((issue, i) => (
                <IssueDiag key={i} issue={issue} />
              ))}
            </View>
          )}

          {/* Complexity */}
          {review?.complexity && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.purple }]}>◈ COMPLEXITY SCAN</Text>
              <View style={sx.complexCard}>
                <CornerFrame color={C.purple} size={6} />
                <ComplexityDiag label="TIME" value={review.complexity.timeComplexity} />
                <ComplexityDiag label="SPACE" value={review.complexity.spaceComplexity} />
                {review.complexity.explanation && (
                  <>
                    <ScanLine color={C.purple} />
                    <Text style={sx.complexExplain}>{review.complexity.explanation}</Text>
                  </>
                )}
              </View>
            </View>
          )}

          {/* Best Practices */}
          {review?.bestPractices?.length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.green }]}>◇ BEST PRACTICES</Text>
              {review.bestPractices.map((p, i) => (
                <View key={i} style={sx.practiceCard}>
                  <View style={sx.practiceNum}>
                    <Text style={sx.practiceNumText}>{String(i + 1).padStart(2, '0')}</Text>
                  </View>
                  <Text style={sx.practiceText}>{p}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Learning */}
          {review?.learning && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.blue }]}>◈ NEURAL IMPRINT</Text>
              <View style={sx.learnCard}>
                <CornerFrame color={C.blue} size={6} />
                <Text style={sx.learnText}>{review.learning}</Text>
              </View>
            </View>
          )}

          {/* Next Steps */}
          {review?.nextSteps?.length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={sx.sectionLabel}>◇ RECOMMENDED VECTORS</Text>
              {review.nextSteps.map((step, i) => (
                <View key={i} style={sx.stepRow}>
                  <View style={sx.stepNum}>
                    <Text style={sx.stepNumText}>{i + 1}</Text>
                  </View>
                  <Text style={sx.stepText}>{step}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Action Buttons */}
          <View style={{ gap: 10, marginTop: 8 }}>
            <TouchableOpacity
              style={sx.optimizeBtn}
              onPress={() => handleGetOptimizations('performance')}
              disabled={codeReview.loading}
              activeOpacity={0.75}
            >
              <CornerFrame color={C.green} size={8} />
              {codeReview.loading ? (
                <ActivityIndicator color={C.green} size="small" />
              ) : (
                <Text style={sx.optimizeBtnText}>⟐ GENERATE OPTIMIZATIONS</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={sx.backBtn}
              onPress={() => { setSelectedReview(null); setShowEditor(true); }}
            >
              <Text style={sx.backBtnText}>◂ NEW ANALYSIS</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //       SCREEN 3: OPTIMIZATIONS
  // ═══════════════════════════════════════
  if (selectedReview && showOptimizations) {
    const opts = selectedReview.optimizations;

    if (!opts) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.void, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={C.cyan} size="large" />
          <Text style={{ color: C.textDim, fontFamily: mono, marginTop: 12 }}>COMPUTING OPTIMIZATIONS...</Text>
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        {/* Header */}
        <View style={sx.detailHeader}>
          <TouchableOpacity
            onPress={() => setShowOptimizations(false)}
            style={sx.backTouch}
          >
            <Text style={sx.backArrow}>◂</Text>
            <Text style={sx.backLabel}>REPORT</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[sx.detailTag, { color: C.green }]}>OPTIMIZATION ENGINE</Text>
            <Text style={sx.detailTitleSmall}>PERFORMANCE PATCHES</Text>
          </View>
          <View style={{ width: 80 }} />
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 50 }}>
          {/* Improvement Overview */}
          <View style={sx.optOverview}>
            <CornerFrame color={C.green} size={10} />
            <Text style={sx.optOverviewLabel}>ESTIMATED IMPROVEMENT</Text>
            <Text style={sx.optOverviewValue}>{opts.estimatedImprovement || 'Significant'}</Text>
            <ScanLine color={C.green} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <DataTag label="FOCUS" value={opts.focusArea || 'Performance'} color={C.green} />
              <DataTag label="DIFFICULTY" value={opts.difficulty || 'Medium'} color={C.amber} />
            </View>
          </View>

          {/* Improvement Cards */}
          {opts.improvements?.map((imp, i) => (
            <View key={i} style={sx.impCard}>
              <CornerFrame color={C.cyan} size={6} />

              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <View style={sx.impNum}>
                  <Text style={sx.impNumText}>{String(i + 1).padStart(2, '0')}</Text>
                </View>
                <Text style={sx.impTitle}>{imp.title}</Text>
              </View>

              <Text style={sx.impDesc}>{imp.description}</Text>

              {/* Optimized Code Terminal */}
              {imp.optimizedCode && (
                <View style={sx.impTerminal}>
                  <View style={sx.terminalHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[sx.termDot, { backgroundColor: C.red }]} />
                      <View style={[sx.termDot, { backgroundColor: C.amber }]} />
                      <View style={[sx.termDot, { backgroundColor: C.green }]} />
                    </View>
                    <Text style={sx.terminalLabel}>OPTIMIZED</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <Text style={sx.impCode}>{imp.optimizedCode}</Text>
                  </ScrollView>
                </View>
              )}

              {/* Benefit */}
              {imp.benefit && (
                <View style={sx.impBenefitBox}>
                  <Text style={sx.impBenefitLabel}>▸ BENEFIT</Text>
                  <Text style={sx.impBenefitText}>{imp.benefit}</Text>
                </View>
              )}

              {/* Tradeoff */}
              {imp.tradeoff && (
                <View style={sx.impTradeoffBox}>
                  <Text style={sx.impTradeoffLabel}>▸ TRADEOFF</Text>
                  <Text style={sx.impTradeoffText}>{imp.tradeoff}</Text>
                </View>
              )}
            </View>
          ))}

          {/* Back Button */}
          <TouchableOpacity
            style={sx.backBtn}
            onPress={() => setShowOptimizations(false)}
          >
            <Text style={sx.backBtnText}>◂ BACK TO REPORT</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

// ═══════════════ STYLES ═══════════════
const sx = StyleSheet.create({
  // System Header
  sysHeader: { alignItems: 'center', marginBottom: 20, paddingTop: 8 },
  sysLogo: { fontSize: 26, fontWeight: '800', color: C.cyan, fontFamily: mono, letterSpacing: 3 },
  sysCursor: { fontSize: 26, color: C.cyan, fontFamily: mono, marginLeft: 2 },
  sysTagline: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 4, marginTop: 4 },
  sysDivider: { flexDirection: 'row', alignItems: 'center', marginTop: 16, width: '100%', marginBottom: 16 },
  sysDivLine: { flex: 1, height: 1, backgroundColor: C.wire },
  sysDivText: { color: C.textGhost, fontSize: 9, fontFamily: mono, letterSpacing: 2, marginHorizontal: 12 },

  // Config Panel
  configPanel: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  configTitle: { fontSize: 11, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1, marginBottom: 4 },

  // Field Label
  fieldLabel: { fontSize: 10, fontWeight: '700', color: C.textDim, fontFamily: mono, letterSpacing: 1, marginBottom: 8 },

  // Selector
  selectorBtn: {
    backgroundColor: C.panelLit, borderRadius: 8, padding: 14,
    borderWidth: 1, borderColor: C.wire, flexDirection: 'row',
    justifyContent: 'space-between', alignItems: 'center',
  },
  selectorValue: { fontSize: 13, color: C.text, fontFamily: mono },
  selectorArrow: { fontSize: 10, color: C.textGhost, fontFamily: mono },
  dropdownBox: {
    backgroundColor: C.panelLit, borderRadius: 8, borderWidth: 1,
    borderColor: C.wireHot, marginTop: 4, overflow: 'hidden',
    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
    elevation: 5,
  },
  dropdownItem: {
    padding: 12, borderBottomWidth: 1, borderBottomColor: C.wire,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  dropdownItemActive: { backgroundColor: C.cyanFaint },
  dropdownText: { fontSize: 13, color: C.textDim, fontFamily: mono },
  dropdownTextActive: { color: C.cyan, fontWeight: '700' },
  dropdownDot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan,
  },

  // Terminal
  terminalBox: {
    backgroundColor: C.panel, borderRadius: 10, overflow: 'hidden',
    marginBottom: 14, borderWidth: 1, borderColor: C.wire,
  },
  terminalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.panelLit,
    borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  termDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  terminalLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  terminalFooter: {
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: C.panelLit,
    borderTopWidth: 1, borderTopColor: C.wire,
  },
  terminalFooterText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 0.5 },

  codeInput: {
    padding: 14, fontSize: 12, color: C.green, fontFamily: mono,
    minHeight: 220, lineHeight: 19, backgroundColor: C.void,
  },
  contextBox: { marginBottom: 16 },
  contextInput: {
    backgroundColor: C.panelLit, borderRadius: 8, padding: 14,
    fontSize: 13, color: C.text, minHeight: 70, borderWidth: 1,
    borderColor: C.wire, fontFamily: mono,
  },

  // Submit
  submitBtn: {
    backgroundColor: C.cyanFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: C.cyanDim,
  },
  submitBtnText: { fontSize: 13, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 2 },

  // Recent Reviews
  recentCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: C.wire,
  },
  recentScoreCircle: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelLit,
  },
  recentScoreVal: { fontSize: 15, fontWeight: '800', fontFamily: mono },
  recentLangChip: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1,
  },
  recentLangText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  recentDate: { fontSize: 10, color: C.textGhost, fontFamily: mono, marginTop: 3 },

  // ── Detail Header ──
  detailHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  backTouch: { flexDirection: 'row', alignItems: 'center', width: 80 },
  backArrow: { fontSize: 18, color: C.textDim, marginRight: 4 },
  backLabel: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  detailTag: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
  detailTitleSmall: { fontSize: 13, fontWeight: '600', color: C.text, marginTop: 1 },
  headerScore: { width: 50, alignItems: 'center' },
  headerScoreVal: { fontSize: 20, fontWeight: '800', fontFamily: mono },
  headerScoreLabel: { fontSize: 7, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },

  // ── Verdict Card ──
  verdictCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 20,
    borderWidth: 1, marginBottom: 16, alignItems: 'center',
  },
  verdictLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 8 },
  verdictScore: { fontSize: 52, fontWeight: '800', fontFamily: mono },
  verdictBadge: {
    paddingHorizontal: 16, paddingVertical: 5, borderRadius: 6,
    borderWidth: 1, marginTop: 8,
  },
  verdictBadgeText: { fontSize: 11, fontWeight: '800', fontFamily: mono, letterSpacing: 2 },

  // ── Sections ──
  sectionBox: { marginBottom: 20 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1, marginBottom: 10 },

  // Score Panel
  scorePanel: {
    backgroundColor: C.panel, borderRadius: 10, padding: 16,
    borderWidth: 1, borderColor: C.wire,
  },
  scoreBarRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10,
  },
  scoreBarLabel: { fontSize: 10, color: C.textDim, fontFamily: mono, width: 90, letterSpacing: 0.5 },
  scoreBarTrack: {
    flex: 1, height: 8, backgroundColor: C.panelLit, borderRadius: 4,
    overflow: 'hidden', position: 'relative',
  },
  scoreBarFill: { height: '100%', borderRadius: 4 },
  scoreBarTick: {
    position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: C.wire,
  },
  scoreBarValue: { fontSize: 10, fontWeight: '700', fontFamily: mono, width: 36, textAlign: 'right' },

  // Strengths
  strengthRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  strengthBullet: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1,
    borderColor: C.greenDim, backgroundColor: C.greenFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  strengthText: { fontSize: 13, color: C.text, lineHeight: 19 },
  strengthCat: { fontSize: 10, color: C.textGhost, fontFamily: mono, marginTop: 2 },

  // Issues
  issueCard: {
    backgroundColor: C.panel, borderRadius: 8, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: C.wire, borderLeftWidth: 3,
  },
  sevBadge: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1,
  },
  sevBadgeText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  issueLine: { fontSize: 9, color: C.textGhost, fontFamily: mono, marginLeft: 8 },
  issueTitle: { fontSize: 13, color: C.text, lineHeight: 19, marginBottom: 8 },
  issueFixBox: {
    backgroundColor: C.panelLit, borderRadius: 6, overflow: 'hidden',
    borderWidth: 1, borderColor: C.wire,
  },
  issueFixHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
    paddingVertical: 5, backgroundColor: C.panelGlow, borderBottomWidth: 1,
    borderBottomColor: C.wire,
  },
  issueFixLabel: { fontSize: 8, color: C.green, fontFamily: mono, letterSpacing: 1, marginLeft: 8 },
  issueFixText: { fontSize: 12, color: C.green, fontFamily: mono, padding: 10, lineHeight: 18 },

  // Complexity
  complexCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    borderWidth: 1, borderColor: C.wire,
  },
  complexRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 8,
  },
  complexLabel: { fontSize: 11, color: C.textDim, fontFamily: mono, letterSpacing: 1 },
  complexValueBox: {
    backgroundColor: C.purpleFaint, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 4, borderWidth: 1, borderColor: C.purpleDim,
  },
  complexValue: { fontSize: 12, color: C.purple, fontFamily: mono, fontWeight: '700' },
  complexExplain: { fontSize: 12, color: C.textDim, lineHeight: 18 },

  // Best Practices
  practiceCard: {
    flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8,
    backgroundColor: C.panel, borderRadius: 6, padding: 10,
    borderWidth: 1, borderColor: C.wire, borderLeftWidth: 2, borderLeftColor: C.green,
  },
  practiceNum: {
    width: 22, height: 22, borderRadius: 4, backgroundColor: C.greenFaint,
    borderWidth: 1, borderColor: C.greenDim,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  practiceNumText: { fontSize: 9, color: C.green, fontFamily: mono, fontWeight: '700' },
  practiceText: { fontSize: 12, color: C.text, lineHeight: 18, flex: 1 },

  // Learning
  learnCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 16,
    borderWidth: 1, borderColor: C.wire,
  },
  learnText: { fontSize: 13, color: C.textDim, lineHeight: 20 },

  // Next Steps
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  stepNum: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1,
    borderColor: C.cyanDim, backgroundColor: C.cyanFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  stepNumText: { fontSize: 10, color: C.cyan, fontFamily: mono, fontWeight: '700' },
  stepText: { fontSize: 12, color: C.text, lineHeight: 18, flex: 1 },

  // Action Buttons
  optimizeBtn: {
    backgroundColor: C.greenFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', borderWidth: 1, borderColor: C.greenDim,
  },
  optimizeBtnText: { fontSize: 12, fontWeight: '700', color: C.green, fontFamily: mono, letterSpacing: 2 },

  backBtn: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    alignItems: 'center', borderWidth: 1, borderColor: C.wire,
  },
  backBtnText: { fontSize: 11, fontWeight: '700', color: C.textDim, fontFamily: mono, letterSpacing: 1.5 },

  // ── Optimizations Screen ──
  optOverview: {
    backgroundColor: C.panel, borderRadius: 12, padding: 20,
    borderWidth: 1, borderColor: C.greenDim, marginBottom: 16,
  },
  optOverviewLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 6 },
  optOverviewValue: { fontSize: 22, fontWeight: '800', color: C.green, fontFamily: mono, marginBottom: 4 },

  impCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 14,
  },
  impNum: {
    width: 26, height: 26, borderRadius: 6, backgroundColor: C.cyanFaint,
    borderWidth: 1, borderColor: C.cyanDim,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  impNumText: { fontSize: 10, color: C.cyan, fontFamily: mono, fontWeight: '700' },
  impTitle: { fontSize: 15, fontWeight: '700', color: C.text, flex: 1 },
  impDesc: { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 12 },
  impTerminal: {
    backgroundColor: C.void, borderRadius: 8, overflow: 'hidden',
    marginBottom: 12, borderWidth: 1, borderColor: C.wire,
  },
  impCode: { fontSize: 11, color: C.green, fontFamily: mono, lineHeight: 18, padding: 12 },
  impBenefitBox: {
    backgroundColor: C.greenFaint, borderRadius: 6, padding: 10,
    marginBottom: 8, borderWidth: 1, borderColor: C.greenDim,
  },
  impBenefitLabel: { fontSize: 9, fontWeight: '700', color: C.green, fontFamily: mono, letterSpacing: 1, marginBottom: 4 },
  impBenefitText: { fontSize: 12, color: C.text, lineHeight: 18 },
  impTradeoffBox: {
    backgroundColor: C.amberFaint, borderRadius: 6, padding: 10,
    borderWidth: 1, borderColor: C.amberDim,
  },
  impTradeoffLabel: { fontSize: 9, fontWeight: '700', color: C.amber, fontFamily: mono, letterSpacing: 1, marginBottom: 4 },
  impTradeoffText: { fontSize: 12, color: C.text, lineHeight: 18 },
});