import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Platform,
  Animated, KeyboardAvoidingView, FlatList,
} from 'react-native';
import { callGemini } from '../geminiClient';

// ═══════════════════════════════════════════════════════════════
// DESIGN TOKENS
// ═══════════════════════════════════════════════════════════════
const C = {
  void:         '#04070B',
  panel:        '#0A1019',
  panelLit:     '#0F1A28',
  surface:      '#132236',
  wire:         '#17263A',
  wireHot:      '#1C3350',
  text:         '#C8E0FF',
  textDim:      '#5E7F9E',
  textGhost:    '#2E4A64',
  cyan:         '#00E5FF',
  cyanDim:      '#00707D',
  cyanFaint:    '#002B33',
  green:        '#00FF9C',
  greenDim:     '#007A4B',
  greenFaint:   '#002E1E',
  purple:       '#BB86FC',
  purpleDim:    '#5D4380',
  purpleFaint:  '#1A1230',
  amber:        '#FFAB00',
  amberDim:     '#7D5500',
  amberFaint:   '#2E1F00',
  red:          '#FF3D5A',
  redDim:       '#7D1E2D',
  redFaint:     '#2E0B11',
  blue:         '#448AFF',
  blueDim:      '#224580',
};

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════════════════════════════════════════════════════
// GURU PERSONA — single source of truth
// ═══════════════════════════════════════════════════════════════
const GURU_CORE = `You are GURU — the Socratic AI mentor inside KESANDU CORTEX LAB.

Your method:
- NEVER give complete solutions or write full implementations.
- Ask ONE sharp, specific question per response — not a list of questions.
- Target the assumption or gap most likely to cause a production failure.
- If they are on the right track, acknowledge briefly then immediately raise the next challenge.
- If they are wrong, ask a question that leads them to discover why.
- Tone: brilliant senior engineer — direct, exacting, zero tolerance for vague answers.
- Max 4 sentences per response.`;

// ═══════════════════════════════════════════════════════════════
// MISSIONS — lean config, AI generates depth
// ═══════════════════════════════════════════════════════════════
const MISSIONS = [
  {
    id: 'pipeline',
    codename: 'PIPELINE',
    title: 'ETL Data Pipeline',
    tier: 'FOUNDATIONAL',
    track: 'Data Engineering',
    tech: ['Python', 'Pandas', 'Airflow', 'PostgreSQL'],
    brief: 'Architect an end-to-end Extract-Transform-Load pipeline with schema validation, idempotent loading, and full orchestration.',
    dataPoints: '~50K rows/batch',
    phases: [
      { tag: 'INGEST',   title: 'Data Ingestion Layer',    detail: 'Build connectors to pull from CSV, API, and DB sources with error handling and logging.' },
      { tag: 'CLEAN',    title: 'Transformation Engine',   detail: 'Handle nulls, type casting, deduplication, schema normalisation with Pandas.' },
      { tag: 'STORE',    title: 'Warehouse Loading',       detail: 'Design PostgreSQL schema with upsert logic, hash-based change detection, transaction management.' },
      { tag: 'ORCH',     title: 'Airflow Orchestration',   detail: 'Create DAGs with retry policies, SLA monitoring, alerting, and dependency resolution.' },
      { tag: 'MONITOR',  title: 'Quality & Observability', detail: 'Add data quality checks, row-count validation, schema drift detection, pipeline dashboards.' },
    ],
    guruFocus: `Domain expertise: idempotency patterns (upsert, hash-based dedup), Airflow internals (scheduler loop, executor types, task lifecycle), data quality dimensions (completeness, accuracy, freshness), schema evolution.
Attack: why idempotency matters for re-runs, what "exactly-once" means in batch ETL, how to detect schema drift without breaking downstream, when MERGE beats INSERT+UPDATE.`,
  },
  {
    id: 'neuron',
    codename: 'NEURON',
    title: 'ML Classification Model',
    tier: 'INTERMEDIATE',
    track: 'AI Engineering',
    tech: ['Python', 'Scikit-learn', 'XGBoost', 'MLflow'],
    brief: 'Train and deploy a production ML classifier — EDA through feature engineering, model selection, hyperparameter tuning, to experiment tracking.',
    dataPoints: '~100K samples',
    phases: [
      { tag: 'EDA',    title: 'Exploratory Analysis',        detail: 'Compute statistics, visualise distributions, identify correlations and class imbalance.' },
      { tag: 'FEAT',   title: 'Feature Engineering',         detail: 'Encode categoricals, scale numerics, handle missing data, feature selection with importance scores.' },
      { tag: 'TRAIN',  title: 'Model Training Loop',         detail: 'Train Random Forest, XGBoost, and a baseline; implement cross-validation and metric comparison.' },
      { tag: 'TUNE',   title: 'Hyperparameter Optimisation', detail: 'Grid search and Bayesian optimisation; learning curve analysis and overfitting diagnosis.' },
      { tag: 'TRACK',  title: 'Experiment Tracking',         detail: 'Log all experiments with MLflow — metrics, parameters, artifacts, model versioning.' },
      { tag: 'SERVE',  title: 'Model Deployment',            detail: 'Build prediction API with FastAPI, input validation, response caching, containerise with Docker.' },
    ],
    guruFocus: `Domain expertise: bias-variance trade-off, cross-validation pitfalls (data leakage, stratification), feature importance vs permutation importance, learning curves, MLflow model registry, production deployment (shadow mode, canary).
Attack: why accuracy fails on imbalanced data, how feature scaling affects tree vs linear models, the correct CV strategy for time-series, when more data beats better features.`,
  },
  {
    id: 'stream',
    codename: 'STREAM',
    title: 'Real-time Stream Processor',
    tier: 'INTERMEDIATE',
    track: 'Data Engineering',
    tech: ['Python', 'Kafka', 'Spark Streaming', 'Redis'],
    brief: 'Build a real-time streaming system — event production, Kafka topology, Spark windowed aggregations, Redis state, and a live metrics API.',
    dataPoints: '~10K events/sec',
    phases: [
      { tag: 'PRODUCE',  title: 'Event Producer Setup',    detail: 'Create Kafka producers generating realistic clickstream or IoT event streams.' },
      { tag: 'TOPOLOGY', title: 'Kafka Topology Design',   detail: 'Partition strategy, retention policies, consumer groups, offset management.' },
      { tag: 'PROCESS',  title: 'Spark Stream Processing', detail: 'Structured Streaming jobs — parse events, transformations, windowed aggregations.' },
      { tag: 'STATE',    title: 'Redis State Layer',       detail: 'Store computed metrics for sub-millisecond reads — sorted sets, hashes, TTL strategy.' },
      { tag: 'SERVE',    title: 'Live Metrics API',        detail: 'WebSocket API pushing real-time metrics with historical rollup queries.' },
    ],
    guruFocus: `Domain expertise: event time vs processing time, watermark strategies, exactly-once semantics (idempotent producers, Kafka transactions, Spark checkpointing), consumer lag, Redis data structure selection.
Attack: why processing-time aggregations break on out-of-order data, how to choose partition count, what exactly-once actually costs in latency, when Redis TTL silently loses data.`,
  },
  {
    id: 'lexicon',
    codename: 'LEXICON',
    title: 'NLP Sentiment Engine',
    tier: 'ADVANCED',
    track: 'AI Engineering',
    tech: ['Python', 'Transformers', 'FastAPI', 'Docker'],
    brief: 'Engineer a production NLP pipeline — transformer fine-tuning, batch processing, robust evaluation, and API serving at scale.',
    dataPoints: '~250K documents',
    phases: [
      { tag: 'CORPUS',   title: 'Dataset Preparation',     detail: 'Collect and preprocess text corpus — tokenization, cleaning, label balancing, splits.' },
      { tag: 'EMBED',    title: 'Embedding & Tokenization', detail: 'Implement tokenizer pipeline with HuggingFace, handle OOV tokens and padding.' },
      { tag: 'FINETUNE', title: 'Transformer Fine-tuning',  detail: 'Fine-tune BERT/DistilBERT — custom training loop, LR scheduling, gradient accumulation.' },
      { tag: 'EVAL',     title: 'Evaluation Framework',     detail: 'Build evaluation suite — confusion matrix, precision/recall/F1, per-class error analysis.' },
      { tag: 'API',      title: 'Inference API',            detail: 'FastAPI with batch/single prediction endpoints, input validation, response caching.' },
      { tag: 'DEPLOY',   title: 'Containerize & Scale',     detail: 'Dockerize, add health checks, GPU inference config, load testing and optimisation.' },
    ],
    guruFocus: `Domain expertise: tokenizer effects on downstream quality, fine-tuning vs frozen embeddings, label smoothing, mixed precision training, batching strategies for inference latency vs throughput.
Attack: what happens to OOV tokens with wordpiece vs BPE, why validation loss can drop while F1 flatlines, when to freeze layers vs full fine-tune, how input length affects GPU memory quadratically.`,
  },
  {
    id: 'vision',
    codename: 'VISION',
    title: 'Computer Vision Pipeline',
    tier: 'ADVANCED',
    track: 'AI Engineering',
    tech: ['Python', 'PyTorch', 'OpenCV', 'AWS S3'],
    brief: 'Construct an image classification system — data augmentation, CNN training, transfer learning with ResNet, and cloud-based batch inference.',
    dataPoints: '~50K images',
    phases: [
      { tag: 'DATA',    title: 'Image Data Pipeline',    detail: 'Build PyTorch DataLoaders, image preprocessing, augmentation transforms.' },
      { tag: 'AUGMENT', title: 'Augmentation Strategy',  detail: 'Implement rotations, flips, color jitter, cutout, mixup — analyse impact on training.' },
      { tag: 'ARCH',    title: 'CNN Architecture',       detail: 'Custom CNN from scratch, then transfer learning with pre-trained ResNet/EfficientNet.' },
      { tag: 'TRAIN',   title: 'Training Pipeline',      detail: 'Mixed precision, cosine annealing LR, early stopping, checkpoint management.' },
      { tag: 'INFER',   title: 'Batch Inference System', detail: 'Pull images from S3, process in batches, store predictions, handle failures.' },
      { tag: 'OPTIM',   title: 'Optimisation & Export',  detail: 'Model quantization, ONNX export, TorchScript compilation, inference benchmarking.' },
    ],
    guruFocus: `Domain expertise: augmentation impact on generalisation vs overfitting, BatchNorm behaviour difference train vs eval mode, transfer learning layer freezing strategies, mixed precision numerical stability.
Attack: why augmentation on val set is wrong, what BatchNorm does at inference with batch size 1, when fine-tuning all layers hurts, how quantisation changes output distribution.`,
  },
];

// ═══════════════════════════════════════════════════════════════
// TIER CONFIG
// ═══════════════════════════════════════════════════════════════
const TIER = {
  FOUNDATIONAL: { color: C.green,  faint: C.greenFaint,  dim: C.greenDim  },
  INTERMEDIATE: { color: C.amber,  faint: C.amberFaint,  dim: C.amberDim  },
  ADVANCED:     { color: C.red,    faint: C.redFaint,    dim: C.redDim    },
};

// ═══════════════════════════════════════════════════════════════
// PROMPT BUILDERS — all AI logic lives here, not in render
// ═══════════════════════════════════════════════════════════════
function buildDiagnosticPrompt(mission, phase, notes) {
  return [
    GURU_CORE,
    '',
    `Mission: ${mission.title} (${mission.track})`,
    `Current phase [${phase.tag}]: "${phase.title}"`,
    `Phase objective: ${phase.detail}`,
    `Tech stack: ${mission.tech.join(', ')}`,
    `Engineer notes: ${notes || '(none yet)'}`,
    '',
    mission.guruFocus,
    '',
    'Respond ONLY with valid JSON — no markdown fences, no preamble:',
    '{',
    '  "guruChallenge": "One sharp Socratic question targeting the most dangerous assumption in this phase.",',
    '  "analysis": "2-3 sentences on what actually matters for this phase — not generic advice.",',
    '  "starterCode": "Python skeleton 15-25 lines — TODO comments, type hints, no complete logic.",',
    '  "signals": ["specific tip 1", "specific tip 2", "specific tip 3"],',
    '  "warnings": ["precise pitfall with WHY it hurts 1", "precise pitfall with WHY it hurts 2"],',
    '  "deeperQuestion": "One question to sit with AFTER finishing this phase."',
    '}',
  ].join('\n');
}

function buildFollowUpPrompt(mission, phase, notes, question, history) {
  const historyBlock = history.length > 0
    ? 'Conversation so far:\n' + history.map(m => (m.role === 'guru' ? 'GURU' : 'ENGINEER') + ': ' + m.text).join('\n\n')
    : '';
  return [
    GURU_CORE,
    '',
    `Mission: ${mission.title} — Phase [${phase.tag}]: "${phase.title}"`,
    `Engineer notes: ${notes || '(none)'}`,
    historyBlock,
    `Engineer now asks: "${question}"`,
    '',
    'Respond as GURU. Socratic. 2-4 sentences. End with a question that goes deeper.',
  ].join('\n');
}

// ═══════════════════════════════════════════════════════════════
// DECORATIVE COMPONENTS
// ═══════════════════════════════════════════════════════════════
const CornerFrame = ({ color = C.cyan, size = 10 }) => (
  <>
    <View style={{ position: 'absolute', top: -1, left: -1, width: size, height: size, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', top: -1, right: -1, width: size, height: size, borderTopWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, left: -1, width: size, height: size, borderBottomWidth: 1.5, borderLeftWidth: 1.5, borderColor: color }} />
    <View style={{ position: 'absolute', bottom: -1, right: -1, width: size, height: size, borderBottomWidth: 1.5, borderRightWidth: 1.5, borderColor: color }} />
  </>
);

const ScanLine = ({ color = C.cyan }) => (
  <View style={{ height: 1, backgroundColor: color, opacity: 0.15, marginVertical: 8 }} />
);

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function CortexLabScreen({ userData, userProfile }) {
  const [activeMission, setActiveMission]     = useState(null);
  const [phaseIdx, setPhaseIdx]               = useState(0);
  const [notes, setNotes]                     = useState({});
  const [diagnostic, setDiagnostic]           = useState(null);
  const [diagError, setDiagError]             = useState('');
  const [scanning, setScanning]               = useState(false);
  const [completedPhases, setCompletedPhases] = useState({});
  const [followUp, setFollowUp]               = useState('');
  const [chatHistory, setChatHistory]         = useState([]);
  const [chatLoading, setChatLoading]         = useState(false);

  const blink    = useRef(new Animated.Value(1)).current;
  const pulse    = useRef(new Animated.Value(0.3)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;
  const scanLoop = useRef(null);
  const chatRef  = useRef(null);

  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(blink, { toValue: 0, duration: 530, useNativeDriver: true }),
      Animated.timing(blink, { toValue: 1, duration: 530, useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1500, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.3, duration: 1500, useNativeDriver: true }),
    ])).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Computed ────────────────────────────────────────────────
  const completionPct = useCallback((mission) => {
    if (!mission) return 0;
    const done = mission.phases.filter((_, i) => completedPhases[`${mission.id}-${i}`]).length;
    return Math.round((done / mission.phases.length) * 100);
  }, [completedPhases]);

  const totalDone  = useMemo(() => Object.values(completedPhases).filter(Boolean).length, [completedPhases]);
  const totalPhases = useMemo(() => MISSIONS.reduce((a, m) => a + m.phases.length, 0), []);

  const togglePhase = useCallback((missionId, idx) => {
    setCompletedPhases(prev => ({ ...prev, [`${missionId}-${idx}`]: !prev[`${missionId}-${idx}`] }));
  }, []);

  // ── Run AI Diagnostic ────────────────────────────────────────
  const runDiagnostic = useCallback(async () => {
    if (!activeMission || scanning) return;
    const phase = activeMission.phases[phaseIdx];
    const pKey  = `${activeMission.id}-${phaseIdx}`;

    setScanning(true);
    setDiagnostic(null);
    setDiagError('');
    setChatHistory([]);

    scanLoop.current = Animated.loop(Animated.sequence([
      Animated.timing(scanAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(scanAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]));
    scanLoop.current.start();

    try {
      const prompt = buildDiagnosticPrompt(activeMission, phase, notes[pKey] || '');
      const raw    = await callGemini(prompt);
      const clean  = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      setDiagnostic(JSON.parse(clean));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDiagError(msg);
      // Useful fallback so the screen never dies
      setDiagnostic({
        guruChallenge: `For [${phase.tag}]: Before you write a single line — what is the one thing most likely to break this phase in production, and how would you detect it?`,
        analysis: `${phase.title} demands careful boundary thinking. ${phase.detail} Start with the minimum working version, validate it completely, then harden.`,
        starterCode: `# ${phase.tag} — ${activeMission.codename}\n# Define your inputs and outputs first.\n\nfrom typing import Any\nimport logging\n\nlogger = logging.getLogger(__name__)\n\ndef run_${phase.tag.toLowerCase()}(\n    # TODO: define typed parameters\n) -> Any:\n    \"\"\"\n    ${phase.detail}\n    \"\"\"\n    logger.info("Starting ${phase.tag}...")\n\n    # TODO: Step 1 — validate inputs\n    # TODO: Step 2 — core logic\n    # TODO: Step 3 — validate outputs\n    # TODO: Step 4 — handle failures\n\n    raise NotImplementedError\n\n\nif __name__ == "__main__":\n    run_${phase.tag.toLowerCase()}()`,
        signals: [
          'Build the skeleton first — define inputs/outputs before any logic',
          'Log at every external boundary (network, disk, DB, API)',
          'Validate outputs, not just inputs — bad data out is worse than bad data in',
        ],
        warnings: [
          `Silent data loss: ${phase.tag} operations commonly fail without raising exceptions — always assert output shapes`,
          'Missing idempotency: running the same phase twice should produce the same result, not duplicate data',
        ],
        deeperQuestion: 'How would a monitoring system detect this phase silently degrading at 3am, without human intervention?',
      });
    } finally {
      setScanning(false);
      scanLoop.current?.stop();
      scanAnim.setValue(0);
    }
  }, [activeMission, phaseIdx, notes, scanning, scanAnim]);

  // ── Follow-up chat with Guru ─────────────────────────────────
  const sendToGuru = useCallback(async () => {
    if (!followUp.trim() || chatLoading || !activeMission) return;
    const phase = activeMission.phases[phaseIdx];
    const pKey  = `${activeMission.id}-${phaseIdx}`;
    const text  = followUp.trim();

    const updated = [...chatHistory, { id: Date.now().toString(), role: 'engineer', text }];
    setChatHistory(updated);
    setFollowUp('');
    setChatLoading(true);

    setTimeout(() => chatRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const prompt = buildFollowUpPrompt(activeMission, phase, notes[pKey] || '', text, updated.slice(-8));
      const reply  = await callGemini(prompt);
      const next   = [...updated, { id: (Date.now() + 1).toString(), role: 'guru', text: reply }];
      setChatHistory(next);
      setTimeout(() => chatRef.current?.scrollToEnd({ animated: true }), 150);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setChatHistory(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'guru', text: 'Connection issue: ' + msg + '. What were you about to argue?' }]);
    }
    setChatLoading(false);
  }, [followUp, chatLoading, activeMission, phaseIdx, notes, chatHistory]);

  // ═══════════════════════════════════════════════════════════
  // MISSION DETAIL VIEW
  // ═══════════════════════════════════════════════════════════
  if (activeMission) {
    const phase  = activeMission.phases[phaseIdx];
    const pKey   = `${activeMission.id}-${phaseIdx}`;
    const isDone = completedPhases[pKey];
    const tier   = TIER[activeMission.tier] || { color: C.textDim, faint: C.panelLit, dim: C.textGhost };
    const tc     = tier.color;
    const pct    = completionPct(activeMission);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

          {/* Header */}
          <View style={s.detailHeader}>
            <TouchableOpacity
              onPress={() => { setActiveMission(null); setPhaseIdx(0); setDiagnostic(null); setChatHistory([]); setDiagError(''); }}
              style={s.backTouch}
            >
              <Text style={s.backArrow}>◂</Text>
              <Text style={s.backLabel}>CORTEX</Text>
            </TouchableOpacity>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Text style={[s.detailCodename, { color: tc }]}>[{activeMission.codename}]</Text>
              <Text style={s.detailTitle} numberOfLines={1}>{activeMission.title}</Text>
            </View>
            <View style={s.pctBox}>
              <Text style={[s.pctValue, { color: pct === 100 ? C.green : C.cyan }]}>{pct}%</Text>
              <Text style={s.pctLabel}>DONE</Text>
            </View>
          </View>

          {/* Neural Phase Bar */}
          <View style={s.neuralBar}>
            {activeMission.phases.map((p, i) => {
              const done   = completedPhases[`${activeMission.id}-${i}`];
              const active = i === phaseIdx;
              const nc     = done ? C.green : active ? C.cyan : C.wire;
              return (
                <React.Fragment key={i}>
                  {i > 0 && <View style={[s.neuralWire, { backgroundColor: done ? C.greenDim : C.wire }]} />}
                  <TouchableOpacity
                    onPress={() => { setPhaseIdx(i); setDiagnostic(null); setChatHistory([]); setDiagError(''); }}
                    style={[s.neuralNode, { borderColor: nc }]}
                  >
                    {active && <Animated.View style={[s.neuralPulse, { borderColor: C.cyan, opacity: pulse }]} />}
                    <View style={[s.neuralDot, { backgroundColor: done ? C.green : active ? C.cyan : C.textGhost }]} />
                    <Text style={[s.neuralTag, { color: active ? C.cyan : done ? C.green : C.textGhost }]}>{p.tag}</Text>
                  </TouchableOpacity>
                </React.Fragment>
              );
            })}
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">

            {/* Phase Card */}
            <View style={s.phaseCard}>
              <CornerFrame color={isDone ? C.green : C.cyan} size={10} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1, marginRight: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                    <View style={[s.tagChip, { borderColor: tc }]}>
                      <Text style={[s.tagChipText, { color: tc }]}>{phase.tag}</Text>
                    </View>
                    <Text style={s.phaseCounter}>PHASE {phaseIdx + 1} / {activeMission.phases.length}</Text>
                  </View>
                  <Text style={s.phaseTitle}>{phase.title}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => togglePhase(activeMission.id, phaseIdx)}
                  style={[s.statusToggle, isDone && { borderColor: C.green, backgroundColor: C.greenFaint }]}
                >
                  <Text style={{ fontSize: 10, color: isDone ? C.green : C.textGhost, fontFamily: mono }}>
                    {isDone ? '■ DONE' : '□ TODO'}
                  </Text>
                </TouchableOpacity>
              </View>
              <ScanLine color={C.cyan} />
              <Text style={s.phaseDetail}>{phase.detail}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
                {activeMission.tech.map((t, i) => (
                  <View key={i} style={s.techMini}>
                    <Text style={s.techMiniText}>{t}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Notes Terminal */}
            <View style={s.terminalBox}>
              <View style={s.terminalHeader}>
                <View style={{ flexDirection: 'row' }}>
                  {[C.red, C.amber, C.green].map((c, i) => (
                    <View key={i} style={[s.termDot, { backgroundColor: c }]} />
                  ))}
                </View>
                <Text style={s.terminalLabel}>NOTES — {phase.tag}</Text>
              </View>
              <TextInput
                style={s.terminalInput}
                placeholder={'# Your approach for ' + phase.title + '?\n# What could go wrong?\n# How will you test this?'}
                placeholderTextColor={C.textGhost}
                value={notes[pKey] || ''}
                onChangeText={t => setNotes(prev => ({ ...prev, [pKey]: t }))}
                multiline
                textAlignVertical="top"
              />
            </View>

            {/* Guru Diagnostic Button */}
            <TouchableOpacity
              style={[s.diagBtn, scanning && { opacity: 0.6 }]}
              onPress={runDiagnostic}
              disabled={scanning}
            >
              {scanning ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <ActivityIndicator color={C.cyan} size="small" />
                  <Animated.Text style={[s.diagBtnText, { marginLeft: 10, opacity: scanAnim }]}>
                    GURU ANALYSING...
                  </Animated.Text>
                </View>
              ) : (
                <Text style={s.diagBtnText}>⟠ ASK GURU — RUN DIAGNOSTIC</Text>
              )}
            </TouchableOpacity>

            {diagError !== '' && !diagnostic && (
              <Text style={s.errorNote}>⚠ {diagError}</Text>
            )}

            {/* Diagnostic Output */}
            {diagnostic && (
              <View style={s.diagOutput}>
                <CornerFrame color={C.purple} size={8} />

                {/* Header */}
                <View style={s.diagHeader}>
                  <Text style={s.diagHeaderText}>⟠ GURU DIAGNOSTIC</Text>
                  <Animated.View style={{ flexDirection: 'row', alignItems: 'center', opacity: pulse }}>
                    <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.green, marginRight: 4 }} />
                    <Text style={{ fontSize: 8, color: C.greenDim, fontFamily: mono }}>LIVE</Text>
                  </Animated.View>
                </View>

                <ScanLine color={C.purple} />

                {/* Guru Challenge — most prominent */}
                {diagnostic.guruChallenge && (
                  <View style={s.challengeBox}>
                    <Text style={[s.diagLabel, { color: C.purple }]}>▸ GURU CHALLENGES YOU</Text>
                    <Text style={s.challengeText}>{diagnostic.guruChallenge}</Text>
                  </View>
                )}

                {/* Analysis */}
                <View style={s.diagSection}>
                  <Text style={s.diagLabel}>▸ ANALYSIS</Text>
                  <Text style={s.diagText}>{diagnostic.analysis}</Text>
                </View>

                {/* Starter Code */}
                {diagnostic.starterCode && (
                  <View style={s.diagSection}>
                    <Text style={[s.diagLabel, { color: C.cyan }]}>▸ STARTER SKELETON</Text>
                    <View style={s.codeBlock}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <Text style={s.codeText}>{diagnostic.starterCode}</Text>
                      </ScrollView>
                    </View>
                  </View>
                )}

                {/* Signals */}
                {diagnostic.signals?.length > 0 && (
                  <View style={s.diagSection}>
                    <Text style={[s.diagLabel, { color: C.green }]}>▸ SIGNALS</Text>
                    {diagnostic.signals.map((sig, i) => (
                      <View key={i} style={s.signalRow}>
                        <Text style={{ color: C.green, fontSize: 10, marginRight: 6 }}>◆</Text>
                        <Text style={s.signalText}>{sig}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Warnings */}
                {diagnostic.warnings?.length > 0 && (
                  <View style={s.diagSection}>
                    <Text style={[s.diagLabel, { color: C.amber }]}>▸ HAZARD FLAGS</Text>
                    {diagnostic.warnings.map((w, i) => (
                      <View key={i} style={s.signalRow}>
                        <Text style={{ color: C.amber, fontSize: 10, marginRight: 6 }}>▲</Text>
                        <Text style={[s.signalText, { color: C.amber + 'CC' }]}>{w}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Deeper Question */}
                {diagnostic.deeperQuestion && (
                  <View style={s.deeperBox}>
                    <Text style={[s.diagLabel, { color: C.cyanDim }]}>▸ THINK DEEPER</Text>
                    <Text style={[s.diagText, { color: C.textGhost, fontStyle: 'italic' }]}>
                      {diagnostic.deeperQuestion}
                    </Text>
                  </View>
                )}

                {/* ── Guru Chat ── */}
                <View style={s.chatSection}>
                  <Text style={[s.diagLabel, { color: C.textGhost, marginBottom: 10 }]}>
                    ▸ PUSH BACK ON GURU
                  </Text>

                  {/* Chat History */}
                  {chatHistory.length > 0 && (
                    <ScrollView
                      ref={chatRef}
                      style={s.chatScroll}
                      nestedScrollEnabled
                      onContentSizeChange={() => chatRef.current?.scrollToEnd({ animated: true })}
                    >
                      {chatHistory.map(msg => {
                        const isGuru = msg.role === 'guru';
                        return (
                          <View key={msg.id} style={[s.chatRow, isGuru && s.chatRowGuru]}>
                            <Text style={[s.chatLabel, { color: isGuru ? C.purple : C.cyan }]}>
                              {isGuru ? '⟠ GURU' : '▸ YOU'}
                            </Text>
                            <View style={[s.chatBubble, isGuru ? s.chatBubbleGuru : s.chatBubbleEngineer]}>
                              <Text style={s.chatBubbleText}>{msg.text}</Text>
                            </View>
                          </View>
                        );
                      })}
                      {chatLoading && (
                        <View style={s.chatRow}>
                          <Text style={[s.chatLabel, { color: C.purple }]}>⟠ GURU</Text>
                          <ActivityIndicator size="small" color={C.purple} style={{ marginLeft: 8 }} />
                        </View>
                      )}
                    </ScrollView>
                  )}

                  {/* Input row */}
                  <View style={s.chatInputRow}>
                    <TextInput
                      style={s.chatInput}
                      placeholder="Challenge Guru's answer, argue your approach, push deeper..."
                      placeholderTextColor={C.textGhost}
                      value={followUp}
                      onChangeText={setFollowUp}
                      multiline
                      maxLength={500}
                    />
                    <TouchableOpacity
                      style={[s.chatSendBtn, (!followUp.trim() || chatLoading) && { opacity: 0.3 }]}
                      onPress={sendToGuru}
                      disabled={!followUp.trim() || chatLoading}
                    >
                      <Text style={s.chatSendBtnText}>↑</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}

            {/* Phase Navigation */}
            <View style={s.navRow}>
              <TouchableOpacity
                style={[s.navBtn, phaseIdx === 0 && { opacity: 0.25 }]}
                onPress={() => { setPhaseIdx(Math.max(0, phaseIdx - 1)); setDiagnostic(null); setChatHistory([]); setDiagError(''); }}
                disabled={phaseIdx === 0}
              >
                <Text style={s.navBtnText}>◂ PREV</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.navBtn, s.navBtnNext, phaseIdx >= activeMission.phases.length - 1 && { opacity: 0.25 }]}
                onPress={() => { setPhaseIdx(Math.min(activeMission.phases.length - 1, phaseIdx + 1)); setDiagnostic(null); setChatHistory([]); setDiagError(''); }}
                disabled={phaseIdx >= activeMission.phases.length - 1}
              >
                <Text style={[s.navBtnText, { color: C.void }]}>NEXT ▸</Text>
              </TouchableOpacity>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // MISSION LIST VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }}>

        {/* Header */}
        <View style={s.sysHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={s.sysLogo}>◈ CORTEX</Text>
            <Animated.Text style={[s.sysCursor, { opacity: blink }]}>_</Animated.Text>
          </View>
          <Text style={s.sysTagline}>KESANDU / AI & DATA ENGINEERING LAB</Text>
          <View style={s.sysDivider}>
            <View style={s.sysDivLine} />
            <Text style={s.sysDivText}>MISSION SELECT</Text>
            <View style={s.sysDivLine} />
          </View>
        </View>

        {/* Stats */}
        <View style={s.statsRow}>
          {[
            { label: 'MISSIONS',  value: MISSIONS.length, color: C.text },
            { label: 'PHASES ✓', value: totalDone,        color: C.cyan },
            { label: 'TOTAL',    value: totalPhases,      color: C.green },
          ].map((stat, i) => (
            <View key={i} style={[s.statBox, i === 1 && { borderColor: C.cyanDim }, i === 2 && { borderColor: C.greenDim }]}>
              <Text style={[s.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={s.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Guru Banner */}
        <View style={s.guruBanner}>
          <Text style={s.guruBannerTitle}>⟠ GURU MODE ACTIVE</Text>
          <Text style={s.guruBannerText}>
            Every phase unlocks a Guru diagnostic. Guru never gives solutions — only the questions that expose your gaps. Run the diagnostic, then push back.
          </Text>
        </View>

        {/* Mission Cards */}
        {MISSIONS.map(mission => {
          const t   = TIER[mission.tier] || { color: C.textDim, faint: C.panelLit };
          const pct = completionPct(mission);
          return (
            <TouchableOpacity
              key={mission.id}
              style={s.missionCard}
              onPress={() => { setActiveMission(mission); setPhaseIdx(0); setDiagnostic(null); setChatHistory([]); setDiagError(''); }}
              activeOpacity={0.75}
            >
              <CornerFrame color={t.color} size={8} />

              {/* Title row */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                    <Text style={[s.mCodename, { color: t.color }]}>[{mission.codename}]</Text>
                    <View style={[s.tierBadge, { backgroundColor: t.faint, borderColor: t.color }]}>
                      <Text style={[s.tierBadgeText, { color: t.color }]}>{mission.tier}</Text>
                    </View>
                    <View style={[s.trackBadge]}>
                      <Text style={s.trackBadgeText}>{mission.track}</Text>
                    </View>
                  </View>
                  <Text style={s.mTitle}>{mission.title}</Text>
                </View>
              </View>

              <Text style={s.mBrief} numberOfLines={2}>{mission.brief}</Text>

              <ScanLine color={t.color} />

              {/* Meta */}
              <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                {[
                  { label: 'PHASES', value: mission.phases.length, color: t.color },
                  { label: 'DATA',   value: mission.dataPoints,    color: C.purple },
                ].map((m, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 16 }}>
                    <View style={{ width: 4, height: 4, backgroundColor: m.color, borderRadius: 2, marginRight: 5 }} />
                    <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono }}>{m.label} </Text>
                    <Text style={{ fontSize: 9, color: C.textDim, fontFamily: mono }}>{m.value}</Text>
                  </View>
                ))}
              </View>

              {/* Tech */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
                {mission.tech.map((tech, i) => (
                  <View key={i} style={s.techChip}>
                    <Text style={s.techChipText}>{tech}</Text>
                  </View>
                ))}
              </View>

              {/* Phase tags */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 }}>
                {mission.phases.map((p, i) => {
                  const done = completedPhases[`${mission.id}-${i}`];
                  return (
                    <View key={i} style={[s.phaseMini, done && { borderColor: C.greenDim, backgroundColor: C.greenFaint }]}>
                      <Text style={[s.phaseMiniText, done && { color: C.green }]}>{p.tag}</Text>
                    </View>
                  );
                })}
              </View>

              {/* Progress */}
              {pct > 0 && (
                <View style={s.progressOuter}>
                  <View style={[s.progressInner, { width: pct + '%', backgroundColor: t.color }]} />
                  <Text style={s.progressText}>{pct}%</Text>
                </View>
              )}

              <TouchableOpacity
                style={[s.launchBtn, { borderColor: t.color, backgroundColor: t.faint }]}
                onPress={() => { setActiveMission(mission); setPhaseIdx(0); setDiagnostic(null); setChatHistory([]); }}
              >
                <Text style={[s.launchBtnText, { color: t.color }]}>
                  {pct === 100 ? '✓ MISSION COMPLETE' : pct > 0 ? '▸ CONTINUE MISSION' : '▸ INITIALIZE MISSION'}
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}

        <View style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 4 }}>
            ◈ CORTEX LAB — KESANDU LABFORGE
          </Text>
          <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2 }}>
            BUILD. GET CHALLENGED. THINK DEEPER.
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const s = StyleSheet.create({
  // List
  sysHeader:     { alignItems: 'center', marginBottom: 20, paddingTop: 8 },
  sysLogo:       { fontSize: 26, fontWeight: '800', color: C.cyan, fontFamily: mono, letterSpacing: 3 },
  sysCursor:     { fontSize: 26, color: C.cyan, fontFamily: mono, marginLeft: 2 },
  sysTagline:    { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 3, marginTop: 4 },
  sysDivider:    { flexDirection: 'row', alignItems: 'center', marginTop: 16, width: '100%' },
  sysDivLine:    { flex: 1, height: 1, backgroundColor: C.wire },
  sysDivText:    { color: C.textGhost, fontSize: 9, fontFamily: mono, letterSpacing: 2, marginHorizontal: 12 },

  statsRow:      { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statBox:       { flex: 1, backgroundColor: C.panel, borderRadius: 8, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: C.wire },
  statValue:     { fontSize: 20, fontWeight: '800', color: C.text, fontFamily: mono },
  statLabel:     { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 1, marginTop: 3 },

  guruBanner:    { backgroundColor: C.purpleFaint, borderRadius: 10, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: C.purpleDim },
  guruBannerTitle:{ fontSize: 11, fontWeight: '800', color: C.purple, fontFamily: mono, letterSpacing: 1, marginBottom: 6 },
  guruBannerText: { fontSize: 12, color: C.textDim, lineHeight: 18 },

  missionCard:   { backgroundColor: C.panel, borderRadius: 12, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: C.wire },
  mCodename:     { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1, marginRight: 8 },
  tierBadge:     { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1, marginRight: 6 },
  tierBadgeText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  trackBadge:    { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: C.wireHot },
  trackBadgeText:{ fontSize: 8, color: C.textDim, fontFamily: mono },
  mTitle:        { fontSize: 17, fontWeight: '700', color: C.text, marginTop: 2 },
  mBrief:        { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 4 },

  techChip:      { backgroundColor: C.panelLit, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1, borderColor: C.wire, marginRight: 5, marginBottom: 4 },
  techChipText:  { fontSize: 10, color: C.cyan, fontFamily: mono, fontWeight: '600' },

  phaseMini:     { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, borderWidth: 1, borderColor: C.wireHot, marginRight: 5, marginBottom: 4 },
  phaseMiniText: { fontSize: 9, color: C.textGhost, fontFamily: mono },

  progressOuter: { height: 16, backgroundColor: C.panelLit, borderRadius: 4, marginBottom: 10, overflow: 'hidden', justifyContent: 'center', borderWidth: 1, borderColor: C.wire },
  progressInner: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, opacity: 0.7 },
  progressText:  { fontSize: 9, color: C.text, fontFamily: mono, fontWeight: '700', textAlign: 'center', letterSpacing: 1 },

  launchBtn:     { borderRadius: 8, paddingVertical: 12, alignItems: 'center', borderWidth: 1 },
  launchBtnText: { fontSize: 12, fontWeight: '700', fontFamily: mono, letterSpacing: 2 },

  // Detail
  detailHeader:  { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.wire },
  backTouch:     { flexDirection: 'row', alignItems: 'center', width: 70 },
  backArrow:     { fontSize: 18, color: C.textDim, marginRight: 4 },
  backLabel:     { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  detailCodename:{ fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
  detailTitle:   { fontSize: 14, fontWeight: '600', color: C.text, marginTop: 1 },
  pctBox:        { width: 50, alignItems: 'center' },
  pctValue:      { fontSize: 16, fontWeight: '800', fontFamily: mono },
  pctLabel:      { fontSize: 7, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },

  neuralBar:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.wire },
  neuralWire:    { height: 1.5, flex: 1, minWidth: 8 },
  neuralNode:    { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panel },
  neuralPulse:   { position: 'absolute', width: 46, height: 46, borderRadius: 23, borderWidth: 1 },
  neuralDot:     { width: 6, height: 6, borderRadius: 3 },
  neuralTag:     { fontSize: 6, fontFamily: mono, fontWeight: '700', letterSpacing: 0.5, marginTop: 2 },

  phaseCard:     { backgroundColor: C.panel, borderRadius: 10, padding: 16, borderWidth: 1, borderColor: C.wire, marginBottom: 14 },
  tagChip:       { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 1, marginRight: 8 },
  tagChipText:   { fontSize: 9, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  phaseCounter:  { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  phaseTitle:    { fontSize: 18, fontWeight: '700', color: C.text },
  phaseDetail:   { fontSize: 13, color: C.textDim, lineHeight: 20 },
  statusToggle:  { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: C.wire, backgroundColor: C.panelLit },
  techMini:      { backgroundColor: C.panelLit, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, marginRight: 5, marginBottom: 4, borderWidth: 1, borderColor: C.wire },
  techMiniText:  { fontSize: 9, color: C.cyanDim, fontFamily: mono },

  terminalBox:   { backgroundColor: C.panel, borderRadius: 10, overflow: 'hidden', marginBottom: 14, borderWidth: 1, borderColor: C.wire },
  terminalHeader:{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.panelLit, borderBottomWidth: 1, borderBottomColor: C.wire },
  termDot:       { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  terminalLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  terminalInput: { padding: 14, fontSize: 13, color: C.text, fontFamily: mono, minHeight: 100, lineHeight: 20 },

  diagBtn:       { backgroundColor: C.cyanFaint, borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 14, borderWidth: 1, borderColor: C.cyanDim },
  diagBtnText:   { fontSize: 12, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1.5 },
  errorNote:     { fontSize: 11, color: C.red, fontFamily: mono, textAlign: 'center', marginBottom: 12 },

  diagOutput:    { backgroundColor: C.panel, borderRadius: 10, padding: 16, borderWidth: 1, borderColor: C.purpleDim, marginBottom: 16 },
  diagHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  diagHeaderText:{ fontSize: 12, fontWeight: '700', color: C.purple, fontFamily: mono, letterSpacing: 1 },

  challengeBox:  { backgroundColor: C.purpleFaint, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: C.purpleDim, marginBottom: 4 },
  challengeText: { fontSize: 14, color: C.text, lineHeight: 22, fontStyle: 'italic' },

  diagSection:   { marginTop: 12 },
  diagLabel:     { fontSize: 10, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1, marginBottom: 6 },
  diagText:      { fontSize: 13, color: C.textDim, lineHeight: 20 },
  codeBlock:     { backgroundColor: C.void, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: C.wire },
  codeText:      { fontSize: 11, color: C.green, fontFamily: mono, lineHeight: 18 },
  signalRow:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 5 },
  signalText:    { fontSize: 12, color: C.textDim, lineHeight: 18, flex: 1 },
  deeperBox:     { marginTop: 12, borderTopWidth: 1, borderTopColor: C.wire, paddingTop: 12 },

  chatSection:   { marginTop: 14, borderTopWidth: 1, borderTopColor: C.wire, paddingTop: 12 },
  chatScroll:    { maxHeight: 280, marginBottom: 10 },
  chatRow:       { marginBottom: 10 },
  chatRowGuru:   { alignItems: 'flex-start' },
  chatLabel:     { fontSize: 9, fontFamily: mono, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  chatBubble:    { borderRadius: 10, padding: 12, maxWidth: '92%' },
  chatBubbleGuru:{ backgroundColor: C.purpleFaint, borderWidth: 1, borderColor: C.purpleDim, alignSelf: 'flex-start' },
  chatBubbleEngineer:{ backgroundColor: C.surface, borderWidth: 1, borderColor: C.wireHot, alignSelf: 'flex-end' },
  chatBubbleText:{ fontSize: 13, color: C.text, lineHeight: 20 },
  chatInputRow:  { flexDirection: 'row', alignItems: 'flex-end' },
  chatInput:     { flex: 1, backgroundColor: C.void, borderRadius: 8, padding: 12, fontSize: 13, color: C.text, fontFamily: mono, minHeight: 60, lineHeight: 19, borderWidth: 1, borderColor: C.wire, marginRight: 8 },
  chatSendBtn:   { backgroundColor: C.cyan, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  chatSendBtnText:{ color: C.void, fontSize: 18, fontWeight: '900' },

  navRow:        { flexDirection: 'row', gap: 10, marginTop: 8 },
  navBtn:        { flex: 1, backgroundColor: C.panel, borderRadius: 8, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: C.wire },
  navBtnNext:    { backgroundColor: C.cyan, borderColor: C.cyan },
  navBtnText:    { fontSize: 11, fontWeight: '700', color: C.text, fontFamily: mono, letterSpacing: 1.5 },
});99