import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  SafeAreaView, TextInput, Platform, KeyboardAvoidingView, Keyboard, Animated,
} from 'react-native';
import useInterviewEngine from '../hooks/useInterviewEngine';

const Audio = null;
const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const IS_IOS = Platform.OS === 'ios';
const IS_WEB = Platform.OS === 'web';

// ═══════════════ CIPHER COLOR SYSTEM ═══════════════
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

// ═══════════════ INTERVIEW INPUT COMPONENT ═══════════════
function CipherInput({ question, onAnswer, loading, score }) {
  const [inputMode, setInputMode] = useState('text');
  const [textAnswer, setTextAnswer] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recordingRef = useRef(null);
  const timerRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const blinkAnim = useRef(new Animated.Value(1)).current;
  const scrollRef = useRef(null);

  useEffect(() => {
    checkVoiceSupport();
    Animated.loop(
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0, duration: 530, useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1, duration: 530, useNativeDriver: true }),
      ])
    ).start();
    return () => {
      stopRecording(true);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const checkVoiceSupport = async () => {
    if (IS_WEB || !Audio) { setVoiceSupported(false); return; }
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status === 'granted') { setPermissionGranted(true); setVoiceSupported(true); }
    } catch { setVoiceSupported(false); }
  };

  useEffect(() => {
    if (isRecording) {
      const p = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      p.start();
      return () => p.stop();
    } else { pulseAnim.setValue(1); }
  }, [isRecording]);

  const startRecording = async () => {
    if (!permissionGranted) {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') return;
      setPermissionGranted(true);
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration(0);
      timerRef.current = setInterval(() => setRecordingDuration(prev => prev + 1), 1000);
    } catch (err) { console.error('Recording failed:', err); }
  };

  const stopRecording = async (cancel = false) => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (!recordingRef.current) { setIsRecording(false); return; }
    try {
      await recordingRef.current.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      if (!cancel) {
        const uri = recordingRef.current.getURI();
        if (uri) onAnswer(`[Voice recording: ${recordingDuration}s - URI: ${uri}]`);
      }
    } catch (err) { console.error('Stop recording failed:', err); }
    finally { recordingRef.current = null; setIsRecording(false); setRecordingDuration(0); }
  };

  const handleTextSubmit = () => {
    if (!textAnswer.trim() || loading) return;
    const answer = textAnswer.trim();
    setTextAnswer('');
    Keyboard.dismiss();
    onAnswer(answer);
  };

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const ss = secs % 60;
    return `${m}:${ss.toString().padStart(2, '0')}`;
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
        {question ? (
          <View style={sx.incomingTransmission}>
            <CornerFrame color={C.cyan} size={8} />
            {/* Transmission header */}
            <View style={sx.transmissionHeader}>
              <Animated.View style={[sx.transmissionDot, { opacity: blinkAnim }]} />
              <Text style={sx.transmissionLabel}>INCOMING QUERY</Text>
              <Text style={sx.transmissionTime}>
                {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            <ScanLine color={C.cyan} />
            <Text style={sx.questionText}>{question}</Text>
          </View>
        ) : (
          <View style={sx.pendingState}>
            <Animated.View style={{ opacity: blinkAnim }}>
              <Text style={sx.pendingIcon}>◎</Text>
            </Animated.View>
            <Text style={sx.pendingText}>ESTABLISHING CONNECTION...</Text>
            <ActivityIndicator size="small" color={C.cyan} style={{ marginTop: 12 }} />
          </View>
        )}

        {score > 0 && (
          <View style={sx.scoreHud}>
            <CornerFrame color={C.green} size={6} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <View style={sx.scoreIndicator}>
                <Text style={sx.scoreIndicatorText}>{score}%</Text>
              </View>
              <Text style={sx.scoreLabel}>RUNNING ASSESSMENT</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Loading indicator */}
      {loading && (
        <View style={sx.evalBar}>
          <ActivityIndicator size="small" color={C.amber} />
          <Animated.Text style={[sx.evalText, { opacity: blinkAnim }]}>
            PROCESSING RESPONSE...
          </Animated.Text>
        </View>
      )}

      {/* Mode Toggle */}
      {voiceSupported && !loading && (
        <View style={sx.modeRow}>
          <TouchableOpacity
            style={[sx.modeBtn, inputMode === 'text' && sx.modeBtnActive]}
            onPress={() => setInputMode('text')}
          >
            <Text style={[sx.modeBtnText, inputMode === 'text' && sx.modeBtnTextActive]}>
              ⌨ TEXT
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[sx.modeBtn, inputMode === 'voice' && sx.modeBtnActive]}
            onPress={() => setInputMode('voice')}
          >
            <Text style={[sx.modeBtnText, inputMode === 'voice' && sx.modeBtnTextActive]}>
              ◉ VOICE
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Text Input */}
      {(inputMode === 'text' || !voiceSupported) && !loading && (
        <KeyboardAvoidingView behavior={IS_IOS ? 'padding' : undefined}>
          <View style={sx.inputRow}>
            <View style={sx.inputWrapper}>
              <TextInput
                style={sx.textInput}
                value={textAnswer}
                onChangeText={setTextAnswer}
                placeholder="Enter response..."
                placeholderTextColor={C.textGhost}
                multiline
                maxLength={3000}
                editable={!loading && !!question}
              />
              <Text style={sx.charCount}>{textAnswer.length}/3000</Text>
            </View>
            <TouchableOpacity
              style={[sx.sendBtn, (!textAnswer.trim() || loading) && { opacity: 0.25 }]}
              onPress={handleTextSubmit}
              disabled={!textAnswer.trim() || loading}
            >
              <Text style={sx.sendBtnText}>▸</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Voice Input */}
      {inputMode === 'voice' && voiceSupported && !loading && (
        <View style={sx.voiceArea}>
          {isRecording ? (
            <View style={sx.recordingState}>
              <Text style={sx.recordTimer}>{formatDuration(recordingDuration)}</Text>
              <Animated.View style={[sx.recordPulseRing, { transform: [{ scale: pulseAnim }] }]}>
                <View style={sx.recordDot} />
              </Animated.View>
              <Text style={sx.recordHint}>RECORDING ACTIVE</Text>
              <View style={sx.recordActions}>
                <TouchableOpacity style={sx.recordCancelBtn} onPress={() => stopRecording(true)}>
                  <Text style={sx.recordCancelText}>✕ ABORT</Text>
                </TouchableOpacity>
                <TouchableOpacity style={sx.recordSubmitBtn} onPress={() => stopRecording(false)}>
                  <Text style={sx.recordSubmitText}>▸ TRANSMIT</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity
              style={sx.micBtn}
              onPress={startRecording}
              disabled={!question}
              activeOpacity={0.7}
            >
              <View style={sx.micRing}>
                <Text style={sx.micIcon}>◉</Text>
              </View>
              <Text style={sx.micLabel}>TAP TO RECORD</Text>
              <Text style={sx.micHint}>Speak your response naturally</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

// ═══════════════ SCORE BAR COMPONENT ═══════════════
function DiagBar({ label, value, maxVal = 100 }) {
  const pct = Math.min((value / maxVal) * 100, 100);
  const color = value >= 80 ? C.green : value >= 60 ? C.cyan : value >= 40 ? C.amber : C.red;
  return (
    <View style={sx.diagBarRow}>
      <CornerFrame color={color} size={5} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Text style={sx.diagBarLabel}>{label}</Text>
        <Text style={[sx.diagBarValue, { color }]}>{value}%</Text>
      </View>
      <View style={sx.diagBarTrack}>
        <View style={[sx.diagBarFill, { width: `${pct}%`, backgroundColor: color }]} />
        {[25, 50, 75].map(t => (
          <View key={t} style={[sx.diagBarTick, { left: `${t}%` }]} />
        ))}
      </View>
    </View>
  );
}

// ═══════════════ MAIN COMPONENT ═══════════════
export default function InterviewScreen() {
  const interview = useInterviewEngine();
  const [showRoleSelector, setShowRoleSelector] = useState(true);
  const [selectedRole, setSelectedRole] = useState('DATA_ENGINEER');
  const [selectedCompany, setSelectedCompany] = useState('GOOGLE');
  const [showReport, setShowReport] = useState(false);
  const [finalReport, setFinalReport] = useState(null);

  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.3)).current;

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

  const handleStart = async () => {
    setShowRoleSelector(false);
    await interview.startInterview(selectedRole, selectedCompany);
  };

  const handleAnswer = async (answer) => {
    await interview.answerQuestion(answer);
  };

  const handleEnd = async () => {
    const report = await interview.endInterview();
    if (report) { setFinalReport(report); setShowReport(true); }
  };

  const handleExit = () => {
    setShowRoleSelector(true);
    setShowReport(false);
    setFinalReport(null);
    interview.endInterview();
  };

  const getScoreColor = (v) => v >= 80 ? C.green : v >= 60 ? C.cyan : v >= 40 ? C.amber : C.red;

  // ═══════════════════════════════════════
  //        SCREEN 1: ROLE SELECTOR
  // ═══════════════════════════════════════
  if (showRoleSelector && !interview.interviewState) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <View style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
            {/* System Header */}
            <View style={sx.sysHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={sx.sysLogo}>◈ CIPHER</Text>
                <Animated.Text style={[sx.sysCursor, { opacity: blink }]}>_</Animated.Text>
              </View>
              <Text style={sx.sysTagline}>INTERVIEW SIMULATOR</Text>
              <View style={sx.sysDivider}>
                <View style={sx.sysDivLine} />
                <Text style={sx.sysDivText}>MISSION BRIEFING</Text>
                <View style={sx.sysDivLine} />
              </View>
            </View>

            {/* Briefing Card */}
            <View style={sx.briefingCard}>
              <CornerFrame color={C.cyan} size={8} />
              <Text style={sx.briefingTitle}>◇ SIMULATION PARAMETERS</Text>
              <ScanLine color={C.cyan} />
              <Text style={sx.briefingDesc}>
                Configure your interview simulation. Select an operator profile and target organization to begin the assessment protocol.
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                <DataTag label="MODE" value={IS_WEB ? 'TEXT' : 'TEXT/VOICE'} color={C.cyan} />
                <DataTag label="TYPE" value="LIVE SIM" color={C.green} />
                <DataTag label="AI" value="ADAPTIVE" color={C.purple} />
              </View>
            </View>

            {/* Role Selection */}
            <View style={sx.selectorSection}>
              <Text style={sx.selectorTitle}>▸ OPERATOR PROFILE</Text>
              {Object.entries(interview.ROLES || {}).map(([key, role]) => {
                const isSelected = selectedRole === key;
                const roleColor = isSelected ? C.cyan : C.wire;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[sx.roleCard, isSelected && sx.roleCardActive]}
                    onPress={() => setSelectedRole(key)}
                    activeOpacity={0.75}
                  >
                    <CornerFrame color={roleColor} size={6} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                      <View style={[sx.roleRadio, isSelected && sx.roleRadioActive]}>
                        {isSelected && <View style={sx.roleRadioDot} />}
                      </View>
                      <Text style={[sx.roleTitle, isSelected && { color: C.cyan }]}>
                        {role.name}
                      </Text>
                    </View>
                    <Text style={sx.roleDesc}>{role.description}</Text>
                    {(role.topics || []).length > 0 && (
                      <View style={sx.topicRow}>
                        {role.topics.slice(0, 4).map((topic, idx) => (
                          <View key={idx} style={[sx.topicChip, isSelected && { borderColor: C.cyanDim }]}>
                            <Text style={[sx.topicChipText, isSelected && { color: C.cyan }]}>
                              {topic}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Company Selection */}
            <View style={sx.selectorSection}>
              <Text style={sx.selectorTitle}>▸ TARGET ORGANIZATION</Text>
              {Object.entries(interview.COMPANIES || {}).map(([key, company]) => {
                const isSelected = selectedCompany === key;
                const compColor = isSelected ? C.amber : C.wire;
                const styleName = interview.INTERVIEWER_STYLES?.[company.style]?.name || company.style;
                return (
                  <TouchableOpacity
                    key={key}
                    style={[sx.companyCard, isSelected && sx.companyCardActive]}
                    onPress={() => setSelectedCompany(key)}
                    activeOpacity={0.75}
                  >
                    <CornerFrame color={compColor} size={6} />
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[sx.roleRadio, { borderColor: C.amberDim }, isSelected && { borderColor: C.amber }]}>
                        {isSelected && <View style={[sx.roleRadioDot, { backgroundColor: C.amber }]} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[sx.companyName, isSelected && { color: C.amber }]}>
                          {company.name}
                        </Text>
                        <Text style={sx.companyStyle}>Interview Style: {styleName}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Launch Button */}
          <View style={sx.launchBar}>
            <TouchableOpacity style={sx.launchBtn} onPress={handleStart} activeOpacity={0.75}>
              <CornerFrame color={C.cyan} size={8} />
              <Text style={sx.launchBtnText}>⟐ INITIALIZE SIMULATION</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //      SCREEN 2: ACTIVE INTERVIEW
  // ═══════════════════════════════════════
  if (interview.interviewState && !showReport) {
    const qCount = interview.interviewState?.questionCount || 0;

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        {/* Session Header */}
        <View style={sx.sessionHeader}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Animated.View style={[sx.liveDot, { opacity: pulse }]} />
              <Text style={sx.sessionTag}>LIVE SESSION</Text>
            </View>
            <Text style={sx.sessionTitle}>
              {interview.ROLES?.[selectedRole]?.name || selectedRole}
            </Text>
            <Text style={sx.sessionSub}>
              @ {interview.COMPANIES?.[selectedCompany]?.name || selectedCompany}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={sx.qCounter}>
              <Text style={sx.qCounterText}>Q{qCount}</Text>
            </View>
            <TouchableOpacity style={sx.endBtn} onPress={handleEnd}>
              <Text style={sx.endBtnText}>■ END</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Session progress wire */}
        <View style={sx.sessionWire}>
          {Array.from({ length: Math.max(qCount, 5) }).map((_, i) => (
            <View
              key={i}
              style={[sx.sessionWireSeg, {
                backgroundColor: i < qCount ? C.cyan : C.wire,
                opacity: i < qCount ? 0.8 : 0.3,
              }]}
            />
          ))}
        </View>

        <CipherInput
          question={interview.currentQuestion?.question}
          onAnswer={handleAnswer}
          loading={interview.loading}
          score={interview.score}
        />
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //        SCREEN 3: DEBRIEF REPORT
  // ═══════════════════════════════════════
  if (showReport && finalReport) {
    const report = finalReport.report;
    const overallScore = report?.overallScore || 0;
    const sc = getScoreColor(overallScore);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
          {/* Debrief Header */}
          <View style={sx.sysHeader}>
            <Text style={[sx.sysLogo, { fontSize: 22 }]}>◈ CIPHER</Text>
            <Text style={sx.sysTagline}>DEBRIEF REPORT</Text>
            <View style={sx.sysDivider}>
              <View style={sx.sysDivLine} />
              <Text style={sx.sysDivText}>ASSESSMENT COMPLETE</Text>
              <View style={sx.sysDivLine} />
            </View>
          </View>

          {/* Mission Info */}
          <View style={sx.missionInfo}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <DataTag label="ROLE" value={finalReport.role || 'N/A'} color={C.cyan} />
              <DataTag label="TARGET" value={finalReport.company || 'N/A'} color={C.amber} />
              <DataTag label="DATE" value={new Date().toLocaleDateString()} color={C.textDim} />
            </View>
          </View>

          {/* Verdict Card */}
          <View style={[sx.verdictCard, { borderColor: sc }]}>
            <CornerFrame color={sc} size={12} />
            <Text style={sx.verdictLabel}>OVERALL ASSESSMENT</Text>
            <Text style={[sx.verdictScore, { color: sc }]}>{overallScore}%</Text>
            {report?.recommendation && (
              <View style={[sx.verdictRecBadge, { backgroundColor: sc + '15', borderColor: sc + '40' }]}>
                <Text style={[sx.verdictRecText, { color: sc }]}>{report.recommendation}</Text>
              </View>
            )}
          </View>

          {/* Diagnostic Breakdown */}
          <View style={sx.sectionBox}>
            <Text style={[sx.sectionLabel, { color: C.cyan }]}>◈ DIAGNOSTIC BREAKDOWN</Text>
            <View style={{ gap: 10 }}>
              <DiagBar label="TECHNICAL DEPTH" value={report?.technicalDepth || 0} />
              <DiagBar label="COMMUNICATION" value={report?.communication || 0} />
              <DiagBar label="PROBLEM SOLVING" value={report?.problemSolving || 0} />
            </View>
          </View>

          {/* Strengths */}
          {(report?.strengths || []).length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.green }]}>◈ VERIFIED STRENGTHS</Text>
              {report.strengths.map((s, i) => (
                <View key={i} style={sx.strengthItem}>
                  <View style={sx.strengthBullet}>
                    <Text style={{ fontSize: 8, color: C.green }}>✓</Text>
                  </View>
                  <Text style={sx.strengthText}>{s}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Improvements */}
          {(report?.improvements || []).length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.amber }]}>▲ IMPROVEMENT VECTORS</Text>
              {report.improvements.map((s, i) => (
                <View key={i} style={sx.improvItem}>
                  <View style={sx.improvBullet}>
                    <Text style={{ fontSize: 8, color: C.amber }}>▸</Text>
                  </View>
                  <Text style={sx.improvText}>{s}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Next Steps */}
          {(report?.nextSteps || []).length > 0 && (
            <View style={sx.sectionBox}>
              <Text style={[sx.sectionLabel, { color: C.purple }]}>◇ RECOMMENDED TRAINING</Text>
              {report.nextSteps.map((topic, i) => (
                <View key={i} style={sx.nextStepCard}>
                  <CornerFrame color={C.purple} size={5} />
                  <View style={sx.nextStepNum}>
                    <Text style={sx.nextStepNumText}>{String(i + 1).padStart(2, '0')}</Text>
                  </View>
                  <Text style={sx.nextStepText}>{topic}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Footer summary */}
          <View style={sx.reportFooterInfo}>
            <ScanLine color={C.cyan} />
            <Text style={sx.reportFooterText}>
              ◈ CIPHER DEBRIEF — SESSION ARCHIVED
            </Text>
          </View>
        </ScrollView>

        {/* Bottom action */}
        <View style={sx.launchBar}>
          <TouchableOpacity style={sx.newSessionBtn} onPress={handleExit} activeOpacity={0.75}>
            <CornerFrame color={C.cyan} size={8} />
            <Text style={sx.newSessionBtnText}>⟐ NEW SIMULATION</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Loading fallback
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void, justifyContent: 'center', alignItems: 'center' }}>
      <Animated.Text style={{ fontSize: 28, color: C.cyan, fontFamily: mono, opacity: blink }}>◈</Animated.Text>
      <Text style={{ color: C.textDim, fontFamily: mono, fontSize: 11, letterSpacing: 2, marginTop: 12 }}>
        INITIALIZING CIPHER...
      </Text>
      <ActivityIndicator size="small" color={C.cyan} style={{ marginTop: 16 }} />
    </SafeAreaView>
  );
}

// ═══════════════ STYLES ═══════════════
const sx = StyleSheet.create({
  // System Header
  sysHeader: { alignItems: 'center', marginBottom: 16, paddingTop: 8 },
  sysLogo: { fontSize: 26, fontWeight: '800', color: C.cyan, fontFamily: mono, letterSpacing: 3 },
  sysCursor: { fontSize: 26, color: C.cyan, fontFamily: mono, marginLeft: 2 },
  sysTagline: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 4, marginTop: 4 },
  sysDivider: { flexDirection: 'row', alignItems: 'center', marginTop: 16, width: '100%' },
  sysDivLine: { flex: 1, height: 1, backgroundColor: C.wire },
  sysDivText: { color: C.textGhost, fontSize: 9, fontFamily: mono, letterSpacing: 2, marginHorizontal: 12 },

  // Briefing Card
  briefingCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 20,
  },
  briefingTitle: { fontSize: 11, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1 },
  briefingDesc: { fontSize: 12, color: C.textDim, lineHeight: 18 },

  // Selector Section
  selectorSection: { marginBottom: 20 },
  selectorTitle: { fontSize: 10, fontWeight: '700', color: C.textDim, fontFamily: mono, letterSpacing: 1, marginBottom: 10 },

  // Role Card
  roleCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    borderWidth: 1, borderColor: C.wire, marginBottom: 10,
  },
  roleCardActive: { borderColor: C.cyanDim, backgroundColor: C.panelLit },
  roleRadio: {
    width: 18, height: 18, borderRadius: 9, borderWidth: 1.5,
    borderColor: C.wire, alignItems: 'center', justifyContent: 'center',
    marginRight: 10,
  },
  roleRadioActive: { borderColor: C.cyan },
  roleRadioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.cyan },
  roleTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  roleDesc: { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 8, marginLeft: 28 },
  topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginLeft: 28 },
  topicChip: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4,
    borderWidth: 1, borderColor: C.wire,
  },
  topicChipText: { fontSize: 10, color: C.textGhost, fontFamily: mono },

  // Company Card
  companyCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    borderWidth: 1, borderColor: C.wire, marginBottom: 10,
  },
  companyCardActive: { borderColor: C.amberDim, backgroundColor: C.panelLit },
  companyName: { fontSize: 15, fontWeight: '700', color: C.text },
  companyStyle: { fontSize: 11, color: C.textGhost, fontFamily: mono, marginTop: 2 },

  // Launch Bar
  launchBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 16, backgroundColor: C.void,
    borderTopWidth: 1, borderTopColor: C.wire,
  },
  launchBtn: {
    backgroundColor: C.cyanFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', borderWidth: 1, borderColor: C.cyanDim,
  },
  launchBtnText: { fontSize: 13, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 2 },

  // ── Session Header ──
  sessionHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green, marginRight: 6 },
  sessionTag: { fontSize: 9, color: C.greenDim, fontFamily: mono, letterSpacing: 2 },
  sessionTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginTop: 2 },
  sessionSub: { fontSize: 11, color: C.textGhost, fontFamily: mono },
  qCounter: {
    backgroundColor: C.panelLit, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 6, borderWidth: 1, borderColor: C.wire,
  },
  qCounterText: { fontSize: 11, color: C.cyan, fontWeight: '700', fontFamily: mono },
  endBtn: {
    backgroundColor: C.redFaint, paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 6, borderWidth: 1, borderColor: C.redDim,
  },
  endBtnText: { fontSize: 10, color: C.red, fontWeight: '700', fontFamily: mono, letterSpacing: 1 },

  // Session Wire
  sessionWire: {
    flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8,
    gap: 3, borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  sessionWireSeg: { flex: 1, height: 3, borderRadius: 1.5 },

  // ── Chat Area ──
  incomingTransmission: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  transmissionHeader: {
    flexDirection: 'row', alignItems: 'center',
  },
  transmissionDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cyan, marginRight: 8 },
  transmissionLabel: { fontSize: 9, color: C.cyanDim, fontFamily: mono, letterSpacing: 2, flex: 1 },
  transmissionTime: { fontSize: 9, color: C.textGhost, fontFamily: mono },
  questionText: { fontSize: 15, color: C.text, lineHeight: 23 },

  pendingState: { alignItems: 'center', paddingVertical: 50 },
  pendingIcon: { fontSize: 36, color: C.cyan, fontFamily: mono },
  pendingText: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginTop: 12 },

  scoreHud: {
    backgroundColor: C.panel, borderRadius: 8, padding: 10,
    borderWidth: 1, borderColor: C.greenDim, alignSelf: 'center',
  },
  scoreIndicator: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1.5,
    borderColor: C.green, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.greenFaint, marginRight: 10,
  },
  scoreIndicatorText: { fontSize: 11, fontWeight: '800', color: C.green, fontFamily: mono },
  scoreLabel: { fontSize: 9, color: C.greenDim, fontFamily: mono, letterSpacing: 1 },

  evalBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.wire,
  },
  evalText: { fontSize: 10, color: C.amber, fontFamily: mono, letterSpacing: 1 },

  // Mode Toggle
  modeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  modeBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 6, borderWidth: 1,
    borderColor: C.wire, alignItems: 'center',
  },
  modeBtnActive: { borderColor: C.cyanDim, backgroundColor: C.cyanFaint },
  modeBtnText: { fontSize: 10, color: C.textGhost, fontWeight: '700', fontFamily: mono, letterSpacing: 1 },
  modeBtnTextActive: { color: C.cyan },

  // Text Input
  inputRow: {
    flexDirection: 'row', alignItems: 'flex-end', padding: 12,
    borderTopWidth: 1, borderTopColor: C.wire, gap: 8,
  },
  inputWrapper: { flex: 1 },
  textInput: {
    backgroundColor: C.panelLit, borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 10, fontSize: 14, color: C.text, maxHeight: 120,
    borderWidth: 1, borderColor: C.wire, fontFamily: mono,
  },
  charCount: { fontSize: 9, color: C.textGhost, fontFamily: mono, textAlign: 'right', marginTop: 4 },
  sendBtn: {
    width: 44, height: 44, borderRadius: 10, backgroundColor: C.cyanFaint,
    borderWidth: 1, borderColor: C.cyanDim,
    alignItems: 'center', justifyContent: 'center',
  },
  sendBtnText: { fontSize: 18, color: C.cyan, fontFamily: mono },

  // Voice Input
  voiceArea: {
    padding: 20, borderTopWidth: 1, borderTopColor: C.wire, alignItems: 'center',
  },
  micBtn: {
    alignItems: 'center', justifyContent: 'center',
  },
  micRing: {
    width: 80, height: 80, borderRadius: 40, borderWidth: 2,
    borderColor: C.cyanDim, backgroundColor: C.cyanFaint,
    alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  micIcon: { fontSize: 28, color: C.cyan },
  micLabel: { fontSize: 11, color: C.cyan, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
  micHint: { fontSize: 10, color: C.textGhost, fontFamily: mono, marginTop: 4 },

  recordingState: { alignItems: 'center', paddingVertical: 8 },
  recordTimer: {
    color: C.red, fontSize: 36, fontWeight: '800',
    fontFamily: mono, letterSpacing: 3, marginBottom: 12,
  },
  recordPulseRing: {
    width: 60, height: 60, borderRadius: 30, backgroundColor: C.redFaint,
    borderWidth: 1, borderColor: C.redDim,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  recordDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.red },
  recordHint: { fontSize: 9, color: C.redDim, fontFamily: mono, letterSpacing: 2, marginBottom: 16 },
  recordActions: { flexDirection: 'row', gap: 12 },
  recordCancelBtn: {
    paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8,
    borderWidth: 1, borderColor: C.wire,
  },
  recordCancelText: { color: C.textDim, fontWeight: '700', fontSize: 11, fontFamily: mono, letterSpacing: 1 },
  recordSubmitBtn: {
    paddingVertical: 12, paddingHorizontal: 20, borderRadius: 8,
    backgroundColor: C.greenFaint, borderWidth: 1, borderColor: C.greenDim,
  },
  recordSubmitText: { color: C.green, fontWeight: '700', fontSize: 11, fontFamily: mono, letterSpacing: 1 },

  // ── Report Screen ──
  missionInfo: {
    backgroundColor: C.panel, borderRadius: 8, padding: 12,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },

  verdictCard: {
    backgroundColor: C.panel, borderRadius: 14, padding: 24,
    borderWidth: 1, marginBottom: 20, alignItems: 'center',
  },
  verdictLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 8 },
  verdictScore: { fontSize: 56, fontWeight: '800', fontFamily: mono },
  verdictRecBadge: {
    paddingHorizontal: 16, paddingVertical: 6, borderRadius: 6,
    borderWidth: 1, marginTop: 12,
  },
  verdictRecText: { fontSize: 12, fontWeight: '700', fontFamily: mono, letterSpacing: 1 },

  // Sections
  sectionBox: { marginBottom: 20 },
  sectionLabel: { fontSize: 11, fontWeight: '700', fontFamily: mono, letterSpacing: 1, marginBottom: 12 },

  // DiagBar
  diagBarRow: {
    backgroundColor: C.panel, borderRadius: 8, padding: 12,
    borderWidth: 1, borderColor: C.wire,
  },
  diagBarLabel: { fontSize: 10, color: C.textDim, fontFamily: mono, letterSpacing: 1 },
  diagBarValue: { fontSize: 13, fontWeight: '800', fontFamily: mono },
  diagBarTrack: {
    height: 6, backgroundColor: C.panelLit, borderRadius: 3,
    overflow: 'hidden', position: 'relative',
  },
  diagBarFill: { height: '100%', borderRadius: 3, opacity: 0.85 },
  diagBarTick: {
    position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: C.wire,
  },

  // Strengths
  strengthItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  strengthBullet: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1,
    borderColor: C.greenDim, backgroundColor: C.greenFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  strengthText: { fontSize: 13, color: C.text, lineHeight: 19, flex: 1 },

  // Improvements
  improvItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  improvBullet: {
    width: 18, height: 18, borderRadius: 4, borderWidth: 1,
    borderColor: C.amberDim, backgroundColor: C.amberFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10, marginTop: 1,
  },
  improvText: { fontSize: 13, color: C.text, lineHeight: 19, flex: 1 },

  // Next Steps
  nextStepCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: C.panel,
    borderRadius: 8, padding: 12, marginBottom: 8,
    borderWidth: 1, borderColor: C.wire, borderLeftWidth: 2, borderLeftColor: C.purple,
  },
  nextStepNum: {
    width: 24, height: 24, borderRadius: 6, backgroundColor: C.purpleFaint,
    borderWidth: 1, borderColor: C.purpleDim,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  nextStepNumText: { fontSize: 9, color: C.purple, fontFamily: mono, fontWeight: '700' },
  nextStepText: { fontSize: 13, color: C.text, lineHeight: 19, flex: 1 },

  // Report Footer
  reportFooterInfo: { alignItems: 'center', marginTop: 8 },
  reportFooterText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2 },

  newSessionBtn: {
    backgroundColor: C.cyanFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', borderWidth: 1, borderColor: C.cyanDim,
  },
  newSessionBtnText: { fontSize: 13, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 2 },
});