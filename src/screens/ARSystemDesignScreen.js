import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, SafeAreaView,
  TextInput, StyleSheet, Dimensions, Alert, Modal,
  Platform, ActivityIndicator, Animated,
} from 'react-native';
import { callGemini } from '../geminiClient';

const { width } = Dimensions.get('window');

const C = {
  bg:       '#060A10',
  ink:      '#0A1018',
  card:     '#0F1520',
  panel:    '#141C28',
  surface:  '#1A2435',
  border:   '#1E2D44',
  borderLit:'#2A3D5A',
  fg:       '#E4ECF8',
  fgDim:    '#6882A8',
  fgMuted:  '#384860',
  cyan:     '#00D4FF',
  teal:     '#18DDB8',
  sky:      '#3A9FFF',
  violet:   '#8B6FFF',
  purple:   '#A855F7',
  gold:     '#F0BE30',
  green:    '#22E88A',
  red:      '#FF3D60',
  orange:   '#FF7A30',
  rose:     '#FF5580',
  pink:     '#EC4899',
  lime:     '#84CC16',
};

// ═══════════════════════════════════════════════════════════════
// DESIGN MISSIONS — Clear end-goals for what you're building
// ═══════════════════════════════════════════════════════════════
const DESIGN_MISSIONS = [
  {
    id: 'rag_pipeline',
    icon: '🧠',
    title: 'RAG Pipeline',
    subtitle: 'Retrieval-Augmented Generation System',
    color: C.cyan,
    description: 'Design a production RAG system that ingests documents, creates embeddings, stores them in a vector DB, and serves augmented LLM responses.',
    stages: ['Ingest', 'Embed', 'Store', 'Retrieve', 'Generate', 'Serve', 'Monitor'],
    objectives: [
      { label: 'Document ingestion pipeline', required: ['s3_lake', 'doc_processor'], icon: '📥' },
      { label: 'Embedding generation service', required: ['embedding_service'], icon: '🔢' },
      { label: 'Vector database for retrieval', required: ['vector_db'], icon: '🧬' },
      { label: 'LLM inference endpoint', required: ['llm_gateway'], icon: '🤖' },
      { label: 'API gateway for serving', required: ['api_gateway'], icon: '🚪' },
      { label: 'Observability & tracing', required: ['llm_observability'], icon: '📊' },
    ],
    recommended: ['s3_lake', 'doc_processor', 'embedding_service', 'vector_db', 'llm_gateway', 'api_gateway', 'redis_cache', 'llm_observability', 'api_server'],
  },
  {
    id: 'realtime_ml',
    icon: '⚡',
    title: 'Real-Time ML Platform',
    subtitle: 'Stream Processing + Online Inference',
    color: C.violet,
    description: 'Build a platform that processes streaming events, computes real-time features, serves online predictions, and retrains models on fresh data.',
    stages: ['Stream', 'Process', 'Feature Store', 'Train', 'Serve', 'Monitor'],
    objectives: [
      { label: 'Event streaming ingestion', required: ['kafka', 'stream_processor'], icon: '🌊' },
      { label: 'Real-time feature computation', required: ['feature_store'], icon: '🗂' },
      { label: 'Model training pipeline', required: ['training_cluster', 'experiment_tracker'], icon: '🏋️' },
      { label: 'Online inference endpoint', required: ['model_server'], icon: '🎯' },
      { label: 'Model registry & versioning', required: ['model_registry'], icon: '📦' },
      { label: 'ML monitoring & drift detection', required: ['ml_monitor'], icon: '📉' },
    ],
    recommended: ['kafka', 'stream_processor', 'feature_store', 'training_cluster', 'model_server', 'model_registry', 'experiment_tracker', 'ml_monitor', 'redis_cache', 'postgres'],
  },
  {
    id: 'data_lakehouse',
    icon: '🏗',
    title: 'Data Lakehouse',
    subtitle: 'Modern Analytics Architecture',
    color: C.teal,
    description: 'Design a lakehouse that unifies batch and streaming data, supports SQL analytics, powers dashboards, and feeds ML pipelines.',
    stages: ['Extract', 'Load', 'Transform', 'Catalog', 'Query', 'Visualize'],
    objectives: [
      { label: 'Data ingestion (batch + CDC)', required: ['ingestion_service', 'cdc_connector'], icon: '📥' },
      { label: 'Object storage data lake', required: ['s3_lake'], icon: '🪣' },
      { label: 'Table format (Iceberg/Delta)', required: ['table_format'], icon: '🧊' },
      { label: 'Transformation layer (dbt/Spark)', required: ['dbt_transform'], icon: '🔄' },
      { label: 'Query engine', required: ['query_engine'], icon: '🔍' },
      { label: 'Orchestration (Airflow/Dagster)', required: ['orchestrator'], icon: '🎼' },
    ],
    recommended: ['ingestion_service', 'cdc_connector', 's3_lake', 'table_format', 'dbt_transform', 'query_engine', 'orchestrator', 'data_catalog', 'quality_checks', 'postgres'],
  },
  {
    id: 'llm_ops',
    icon: '🔧',
    title: 'LLMOps Platform',
    subtitle: 'Full Lifecycle LLM Management',
    color: C.gold,
    description: 'Build the infrastructure to fine-tune, evaluate, deploy, and monitor LLMs in production with guardrails and cost controls.',
    stages: ['Data Prep', 'Fine-Tune', 'Evaluate', 'Deploy', 'Guard', 'Monitor'],
    objectives: [
      { label: 'Training data pipeline', required: ['data_pipeline', 's3_lake'], icon: '📊' },
      { label: 'Fine-tuning infrastructure', required: ['training_cluster'], icon: '🏋️' },
      { label: 'Evaluation & benchmarking', required: ['eval_harness'], icon: '📏' },
      { label: 'Model serving (vLLM/TGI)', required: ['model_server'], icon: '🚀' },
      { label: 'Guardrails & safety layer', required: ['guardrails'], icon: '🛡' },
      { label: 'Cost & latency monitoring', required: ['llm_observability'], icon: '💰' },
    ],
    recommended: ['data_pipeline', 's3_lake', 'training_cluster', 'eval_harness', 'model_server', 'model_registry', 'guardrails', 'llm_observability', 'api_gateway', 'redis_cache'],
  },
  {
    id: 'agent_infra',
    icon: '🤖',
    title: 'AI Agent Infrastructure',
    subtitle: 'Autonomous Agent Orchestration',
    color: C.pink,
    description: 'Design the backend for autonomous AI agents with tool-use, long-term memory, planning, and human-in-the-loop workflows.',
    stages: ['Orchestrate', 'Reason', 'Remember', 'Act', 'Guard', 'Observe'],
    objectives: [
      { label: 'Agent orchestration engine', required: ['agent_orchestrator'], icon: '🎭' },
      { label: 'LLM backbone for reasoning', required: ['llm_gateway'], icon: '🧠' },
      { label: 'Long-term memory (vector + graph)', required: ['vector_db', 'graph_db'], icon: '💾' },
      { label: 'Tool execution sandbox', required: ['tool_sandbox'], icon: '🔧' },
      { label: 'Human-in-the-loop queue', required: ['task_queue'], icon: '👤' },
      { label: 'Agent trace & evaluation', required: ['llm_observability'], icon: '🔬' },
    ],
    recommended: ['agent_orchestrator', 'llm_gateway', 'vector_db', 'graph_db', 'tool_sandbox', 'task_queue', 'redis_cache', 'llm_observability', 'guardrails', 'postgres'],
  },
  {
    id: 'freeform',
    icon: '✏️',
    title: 'Freeform Design',
    subtitle: 'Build anything from scratch',
    color: C.fgDim,
    description: 'No constraints — design any system architecture you want. Perfect for custom or hybrid designs.',
    stages: [],
    objectives: [],
    recommended: [],
  },
];

// ═══════════════════════════════════════════════════════════════
// COMPONENT LIBRARY — AI/Data Engineering focused
// ═══════════════════════════════════════════════════════════════
const LIBRARY = [
  {
    cat: 'Ingestion & Sources',
    icon: '📥',
    color: C.sky,
    items: [
      { id: 'ingestion_service', icon: '📥', label: 'Ingestion Service',   desc: 'Airbyte / Fivetran — batch & API extraction',  cost: 80  },
      { id: 'cdc_connector',     icon: '🔄', label: 'CDC Connector',      desc: 'Debezium — change data capture from DBs',       cost: 40  },
      { id: 'doc_processor',     icon: '📄', label: 'Document Processor', desc: 'Unstructured / LlamaParse — PDF, HTML, DOCX',   cost: 30  },
      { id: 'web_scraper',       icon: '🕷', label: 'Web Scraper',        desc: 'Crawl4AI / Scrapy — structured web extraction', cost: 20  },
      { id: 'kafka',             icon: '🌊', label: 'Kafka / Kinesis',    desc: 'Distributed event streaming platform',          cost: 150 },
      { id: 'webhook_receiver',  icon: '🪝', label: 'Webhook Receiver',   desc: 'Ingest events from third-party APIs',          cost: 10  },
    ],
  },
  {
    cat: 'Processing & Transform',
    icon: '⚙️',
    color: C.teal,
    items: [
      { id: 'stream_processor',  icon: '⚡', label: 'Stream Processor',   desc: 'Flink / Spark Streaming — real-time compute',   cost: 120 },
      { id: 'dbt_transform',     icon: '🔧', label: 'dbt / Transforms',  desc: 'SQL-based transformations with testing',         cost: 40  },
      { id: 'spark_cluster',     icon: '✨', label: 'Spark Cluster',      desc: 'Distributed batch processing (EMR/Databricks)', cost: 200 },
      { id: 'data_pipeline',     icon: '🔀', label: 'Data Pipeline',      desc: 'Python ETL — pandas / polars / DuckDB',        cost: 30  },
      { id: 'embedding_service', icon: '🔢', label: 'Embedding Service',  desc: 'Text → vector embeddings (OpenAI/Cohere)',     cost: 60  },
      { id: 'quality_checks',    icon: '✅', label: 'Data Quality',       desc: 'Great Expectations / Soda — validation rules',  cost: 20  },
    ],
  },
  {
    cat: 'Storage & Databases',
    icon: '💾',
    color: C.gold,
    items: [
      { id: 'postgres',          icon: '🐘', label: 'PostgreSQL',         desc: 'RDBMS — ACID transactions, OLTP',              cost: 100 },
      { id: 'redis_cache',       icon: '🔴', label: 'Redis',              desc: 'In-memory cache, sessions, pub/sub',           cost: 50  },
      { id: 's3_lake',           icon: '🪣', label: 'Data Lake (S3/GCS)', desc: 'Object storage — Parquet, JSON, raw files',    cost: 40  },
      { id: 'table_format',      icon: '🧊', label: 'Iceberg / Delta',    desc: 'Open table format — time-travel, schema evo',  cost: 60  },
      { id: 'vector_db',         icon: '🧬', label: 'Vector DB',          desc: 'Pinecone / Weaviate — similarity search',      cost: 80  },
      { id: 'graph_db',          icon: '🕸', label: 'Graph DB',           desc: 'Neo4j — relationships & knowledge graphs',     cost: 90  },
      { id: 'elasticsearch',     icon: '🔍', label: 'Elasticsearch',      desc: 'Full-text search & log analytics',             cost: 120 },
      { id: 'warehouse',         icon: '🏭', label: 'Data Warehouse',     desc: 'BigQuery / Snowflake — OLAP analytics',        cost: 200 },
      { id: 'data_catalog',      icon: '📚', label: 'Data Catalog',       desc: 'DataHub / Amundsen — metadata & lineage',      cost: 30  },
    ],
  },
  {
    cat: 'ML & AI Services',
    icon: '🤖',
    color: C.rose,
    items: [
      { id: 'llm_gateway',       icon: '🧠', label: 'LLM Gateway',       desc: 'LiteLLM / AI gateway — route to LLM providers',cost: 40  },
      { id: 'model_server',      icon: '🚀', label: 'Model Server',      desc: 'vLLM / TGI / Triton — GPU inference serving',  cost: 300 },
      { id: 'training_cluster',  icon: '🏋️', label: 'Training Cluster',  desc: 'GPU cluster — fine-tuning & training jobs',    cost: 500 },
      { id: 'feature_store',     icon: '🗂', label: 'Feature Store',      desc: 'Feast / Tecton — online + offline features',   cost: 80  },
      { id: 'model_registry',    icon: '📦', label: 'Model Registry',     desc: 'MLflow — model versioning & artifacts',        cost: 20  },
      { id: 'experiment_tracker', icon: '🧪', label: 'Experiment Tracker', desc: 'W&B / MLflow — metrics, params, artifacts',   cost: 30  },
      { id: 'eval_harness',      icon: '📏', label: 'Eval Harness',       desc: 'LLM benchmarks — MMLU, HumanEval, custom',    cost: 20  },
      { id: 'guardrails',        icon: '🛡', label: 'Guardrails',         desc: 'NeMo / Guardrails AI — safety & validation',   cost: 30  },
      { id: 'agent_orchestrator', icon: '🎭', label: 'Agent Orchestrator',desc: 'LangGraph / CrewAI — multi-agent workflows',   cost: 50  },
      { id: 'tool_sandbox',      icon: '🔧', label: 'Tool Sandbox',       desc: 'Sandboxed code execution for AI agents',       cost: 40  },
    ],
  },
  {
    cat: 'Serving & Networking',
    icon: '🌐',
    color: C.purple,
    items: [
      { id: 'api_server',        icon: '⚙️', label: 'API Server',        desc: 'FastAPI / Node — application backend',          cost: 80  },
      { id: 'api_gateway',       icon: '🚪', label: 'API Gateway',       desc: 'Kong / AWS Gateway — rate limit, auth, route', cost: 35  },
      { id: 'load_balancer',     icon: '⚖️', label: 'Load Balancer',     desc: 'ALB / NLB — traffic distribution',             cost: 25  },
      { id: 'cdn',               icon: '🌍', label: 'CDN',                desc: 'CloudFront / Fastly — edge caching',           cost: 50  },
      { id: 'websocket_server',  icon: '🔌', label: 'WebSocket Server',   desc: 'Real-time bidirectional communication',        cost: 60  },
      { id: 'task_queue',        icon: '📬', label: 'Task Queue',         desc: 'Celery / SQS — async background jobs',         cost: 25  },
      { id: 'query_engine',      icon: '🔎', label: 'Query Engine',       desc: 'Trino / DuckDB — federated SQL analytics',    cost: 100 },
    ],
  },
  {
    cat: 'Orchestration & Ops',
    icon: '🎼',
    color: C.orange,
    items: [
      { id: 'orchestrator',      icon: '🎼', label: 'Orchestrator',       desc: 'Airflow / Dagster — DAG-based scheduling',     cost: 60  },
      { id: 'kubernetes',        icon: '☸️', label: 'Kubernetes',         desc: 'Container orchestration & auto-scaling',        cost: 100 },
      { id: 'ci_cd',             icon: '🔁', label: 'CI/CD Pipeline',     desc: 'GitHub Actions / ArgoCD — deploy automation',  cost: 20  },
      { id: 'secrets_manager',   icon: '🔑', label: 'Secrets Manager',    desc: 'Vault / AWS Secrets — key management',         cost: 15  },
      { id: 'terraform',         icon: '🏗', label: 'IaC (Terraform)',    desc: 'Infrastructure as Code — reproducible infra',   cost: 0   },
    ],
  },
  {
    cat: 'Observability',
    icon: '📊',
    color: C.green,
    items: [
      { id: 'llm_observability',  icon: '🔬', label: 'LLM Observability', desc: 'Langfuse / LangSmith — traces, cost, evals',  cost: 40  },
      { id: 'ml_monitor',         icon: '📉', label: 'ML Monitoring',     desc: 'Evidently / WhyLabs — drift & performance',    cost: 35  },
      { id: 'logging',            icon: '📋', label: 'Logging (ELK)',     desc: 'Centralized log aggregation & search',          cost: 80  },
      { id: 'metrics_grafana',    icon: '📊', label: 'Metrics + Grafana', desc: 'Prometheus + Grafana — system metrics',        cost: 40  },
      { id: 'tracing',            icon: '🔭', label: 'Distributed Tracing',desc: 'Jaeger / OpenTelemetry — request flows',      cost: 30  },
      { id: 'alerting',           icon: '🚨', label: 'Alerting',          desc: 'PagerDuty / OpsGenie — on-call routing',       cost: 25  },
    ],
  },
];

const ALL_ITEMS = LIBRARY.flatMap(cat =>
  cat.items.map(item => ({ ...item, catLabel: cat.cat, catColor: cat.color, catIcon: cat.icon }))
);

// ═══════════════════════════════════════════════════════════════
// AI REVIEW

// ═══════════════════════════════════════════════════════════════
// FAILURE SCENARIOS
// ═══════════════════════════════════════════════════════════════
const FAILURES = [
  l => `🔴 ${l} returned 503 — all downstream services are cascading failures.`,
  l => `🐌 ${l} p99 latency spiked to 12s — upstream timeouts triggering retries.`,
  l => `💾 ${l} storage at 99% — writes rejected, data loss imminent.`,
  l => `🌊 ${l} receiving 50× normal traffic — potential DDoS or viral event.`,
  l => `☠️ ${l} deployed a bad config — returning corrupt / hallucinated responses.`,
  l => `🔑 ${l} credentials expired — all authenticated requests failing silently.`,
  l => `📡 ${l} lost network partition — split-brain scenario detected.`,
  l => `🧠 ${l} OOM killed — model too large for allocated GPU memory.`,
];

// ═══════════════════════════════════════════════════════════════
// PIPELINE STAGE COLORS
// ═══════════════════════════════════════════════════════════════
const STAGE_COLORS = [C.sky, C.teal, C.gold, C.violet, C.rose, C.green, C.orange, C.pink, C.cyan];

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function SandboxScreen({ onBack, callGemini }) {
  const [mission, setMission]           = useState(null);
  const [search, setSearch]             = useState('');
  const [openCat, setOpenCat]           = useState(null);
  const [placed, setPlaced]             = useState([]);
  const [connections, setConnections]   = useState([]);
  const [connectMode, setConnectMode]   = useState(false);
  const [connectFrom, setConnectFrom]   = useState(null);
  const [failed, setFailed]             = useState([]);
  const [incident, setIncident]         = useState(null);
  const [libOpen, setLibOpen]           = useState(false);
  const [reviewOpen, setReviewOpen]     = useState(false);
  const [reviewText, setReviewText]     = useState('');
  const [reviewing, setReviewing]       = useState(false);
  const [stageFilter, setStageFilter]   = useState(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const idRef = useRef(0);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [mission]);

  const monthlyCost = placed.reduce((n, c) => n + (c.cost || 0), 0);

  // Objectives completion
  const objectivesStatus = mission?.objectives?.map(obj => {
    const met = obj.required.every(reqId =>
      placed.some(p => p.id === reqId)
    );
    return { ...obj, met };
  }) || [];

  const completedCount = objectivesStatus.filter(o => o.met).length;
  const totalObjectives = objectivesStatus.length;
  const completionPct = totalObjectives > 0 ? Math.round((completedCount / totalObjectives) * 100) : 0;

  const addComponent = useCallback((item) => {
    const instanceId = `${item.id}_${idRef.current++}`;
    setPlaced(p => [...p, { ...item, instanceId }]);
    setLibOpen(false);
    setSearch('');
    setOpenCat(null);
  }, []);

  const removeComponent = useCallback((instanceId) => {
    setPlaced(p => p.filter(c => c.instanceId !== instanceId));
    setConnections(c => c.filter(x => x.from !== instanceId && x.to !== instanceId));
    setFailed(f => f.filter(id => id !== instanceId));
    if (incident?.id === instanceId) setIncident(null);
  }, [incident]);

  const handleTap = useCallback((instanceId) => {
    if (!connectMode) return;
    if (!connectFrom) { setConnectFrom(instanceId); return; }
    if (connectFrom === instanceId) { setConnectFrom(null); return; }
    const exists = connections.find(
      c => (c.from === connectFrom && c.to === instanceId) ||
           (c.from === instanceId && c.to === connectFrom)
    );
    if (!exists) setConnections(p => [...p, { from: connectFrom, to: instanceId }]);
    setConnectFrom(null);
  }, [connectMode, connectFrom, connections]);

  const removeConnection = useCallback((i) => {
    setConnections(p => p.filter((_, idx) => idx !== i));
  }, []);

  const injectFailure = useCallback((comp) => {
    setFailed(f => [...f, comp.instanceId]);
    const msg = FAILURES[Math.floor(Math.random() * FAILURES.length)](comp.label);
    setIncident({ id: comp.instanceId, msg });
  }, []);

  const healComponent = useCallback((instanceId) => {
    setFailed(f => f.filter(id => id !== instanceId));
    if (incident?.id === instanceId) setIncident(null);
  }, [incident]);

  const addRecommended = useCallback(() => {
    if (!mission?.recommended) return;
    const toAdd = mission.recommended.filter(
      recId => !placed.some(p => p.id === recId)
    );
    const newItems = toAdd.map(recId => {
      const item = ALL_ITEMS.find(i => i.id === recId);
      if (!item) return null;
      const instanceId = `${item.id}_${idRef.current++}`;
      return { ...item, instanceId };
    }).filter(Boolean);
    setPlaced(p => [...p, ...newItems]);
  }, [mission, placed]);

  const clearAll = () => {
    setPlaced([]);
    setConnections([]);
    setFailed([]);
    setIncident(null);
    setConnectMode(false);
    setConnectFrom(null);
  };

  // ═══════════════════════════════════════════════════════════
  // AI REVIEW
  // ═══════════════════════════════════════════════════════════
  const runReview = async () => {
    if (placed.length === 0) return;
    setReviewing(true);
    setReviewOpen(true);

    const missionCtx = mission && mission.id !== 'freeform'
      ? `\n\nDESIGN MISSION: ${mission.title} — ${mission.description}\n\nOBJECTIVES STATUS (${completedCount}/${totalObjectives} complete):\n${objectivesStatus.map(o => `  ${o.met ? '✅' : '❌'} ${o.label}`).join('\n')}`
      : '';

    const compList = placed.map(c => `${c.icon} ${c.label} (
$$
{c.cost}/mo)`).join('\n  ');
    const connList = connections.map(c => {
      const f = placed.find(p => p.instanceId === c.from);
      const t = placed.find(p => p.instanceId === c.to);
      return `${f?.label} → ${t?.label}`;
    }).join('\n  ');

    const failedList = failed.length > 0
      ? `\n\n⚠️ CURRENTLY DOWN: ${failed.map(id => placed.find(p => p.instanceId === id)?.label).filter(Boolean).join(', ')}`
      : '';

    const prompt = `You are a principal architect specializing in AI Engineering and Data Engineering systems.
You are reviewing a system design. Be specific, technical, and constructive.
Reference actual component names. Consider scalability, reliability, cost, and data flow.
${missionCtx}

ARCHITECTURE UNDER REVIEW:

Components (${placed.length}):
  ${compList}

Data Flows:
  ${connList || 'None defined'}

Est. Monthly Cost:
$$
{monthlyCost}${failedList}

Provide your review in this exact format:

⚖️ VERDICT
(1-2 lines — would you ship this? Overall assessment.)

📐 DESIGN COMPLETENESS: ${completionPct}%
(Comment on what's present vs. what's missing for the stated mission)

🟢 STRENGTHS (2-3 specific)
- (reference actual components)

🔴 CRITICAL GAPS (2-3 specific)
- (what's missing or dangerous — name specific components that should be added)

🔀 DATA FLOW ANALYSIS
- (are the connections logical? What flows are missing?)

💡 SUGGESTIONS (2-3 actionable)
- (specific component additions or architectural changes)

💰 COST ANALYSIS
(Is 
$$
{monthlyCost}/mo reasonable? What's over/under-provisioned?)

❓ KEY QUESTION
(1 critical question the architect must answer)
${failed.length > 0 ? '\n🚨 INCIDENT ANALYSIS\n(Blast radius? What else breaks? Recovery steps?)' : ''}`;

    try {
      const text = await askAI(callGemini, prompt);
      setReviewText(text);
    } catch (e) {
      setReviewText('Could not reach API. ' + (e.message || 'Check your connection.'));
    }
    setReviewing(false);
  };

  const searchTerm = search.trim().toLowerCase();
  const searchResults = searchTerm.length > 0
    ? ALL_ITEMS.filter(i =>
        i.label.toLowerCase().includes(searchTerm) ||
        i.desc.toLowerCase().includes(searchTerm) ||
        i.catLabel.toLowerCase().includes(searchTerm)
      )
    : null;

  // ═══════════════════════════════════════════════════════════
  // MISSION SELECTION SCREEN
  // ═══════════════════════════════════════════════════════════
  if (!mission) {
    return (
      <SafeAreaView style={st.safe}>
        <View style={st.topBar}>
          {onBack && (
            <TouchableOpacity onPress={onBack}>
              <Text style={st.back}>← Back</Text>
            </TouchableOpacity>
          )}
          <Text style={st.topTitle}>System Design Lab</Text>
          <View style={{ width: 50 }} />
        </View>

        <ScrollView style={st.root} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            {/* Hero */}
            <View style={st.heroSection}>
              <View style={st.heroBadge}>
                <Text style={st.heroBadgeText}>◉ INTERACTIVE SANDBOX</Text>
              </View>
              <Text style={st.heroTitle}>
                {'Design Production\n'}
                <Text style={{ color: C.cyan }}>AI & Data Systems</Text>
              </Text>
              <Text style={st.heroSubtitle}>
                Choose a mission below. Each gives you a clear goal, required components, and AI-powered architecture review.
              </Text>
            </View>

            {/* Pipeline Missions */}
            <Text style={st.missionSectionTitle}>Choose Your Design Mission</Text>

            {DESIGN_MISSIONS.map((m, idx) => (
              <TouchableOpacity
                key={m.id}
                style={[st.missionCard, { borderColor: m.color + '25' }]}
                onPress={() => setMission(m)}
                activeOpacity={0.8}
              >
                <View style={[st.missionGlow, { backgroundColor: m.color + '08' }]} />
                <View style={st.missionCardTop}>
                  <View style={[st.missionIconBox, { backgroundColor: m.color + '18', borderColor: m.color + '30' }]}>
                    <Text style={st.missionIconText}>{m.icon}</Text>
                  </View>
                  <View style={st.missionCardInfo}>
                    <Text style={st.missionCardTitle}>{m.title}</Text>
                    <Text style={[st.missionCardSub, { color: m.color }]}>{m.subtitle}</Text>
                  </View>
                  <Text style={[st.missionArrow, { color: m.color }]}>→</Text>
                </View>
                <Text style={st.missionCardDesc} numberOfLines={2}>{m.description}</Text>
                {m.stages.length > 0 && (
                  <View style={st.missionStages}>
                    {m.stages.map((s, i) => (
                      <React.Fragment key={s}>
                        <View style={[st.missionStageChip, { backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length] + '15', borderColor: STAGE_COLORS[i % STAGE_COLORS.length] + '30' }]}>
                          <Text style={[st.missionStageText, { color: STAGE_COLORS[i % STAGE_COLORS.length] }]}>{s}</Text>
                        </View>
                        {i < m.stages.length - 1 && <Text style={st.missionStageArrow}>→</Text>}
                      </React.Fragment>
                    ))}
                  </View>
                )}
                {m.objectives.length > 0 && (
                  <Text style={st.missionObjCount}>{m.objectives.length} objectives to complete</Text>
                )}
              </TouchableOpacity>
            ))}

            {/* What You'll Do */}
            <View style={st.whatSection}>
              <Text style={st.whatTitle}>How It Works</Text>
              {[
                { icon: '🎯', text: 'Pick a mission with clear design objectives' },
                { icon: '🧩', text: 'Add components from the AI/Data engineering library' },
                { icon: '🔗', text: 'Connect them to define your data flow' },
                { icon: '💀', text: 'Inject failures to test resilience' },
                { icon: '🤖', text: 'Get AI-powered architecture review' },
              ].map((step, i) => (
                <View key={i} style={st.whatRow}>
                  <Text style={st.whatIcon}>{step.icon}</Text>
                  <Text style={st.whatText}>{step.text}</Text>
                </View>
              ))}
            </View>

            <View style={{ height: 40 }} />
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // MAIN DESIGN VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={st.safe}>
      <View style={st.topBar}>
        <TouchableOpacity onPress={() => {
          if (placed.length > 0) {
            Alert.alert('Leave design?', 'Your current architecture will be lost.', [
              { text: 'Stay', style: 'cancel' },
              { text: 'Leave', style: 'destructive', onPress: () => { clearAll(); setMission(null); } },
            ]);
          } else {
            setMission(null);
          }
        }}>
          <Text style={st.back}>← Missions</Text>
        </TouchableOpacity>
        <View style={st.topTitleRow}>
          <Text style={st.topMissionIcon}>{mission.icon}</Text>
          <Text style={st.topTitle} numberOfLines={1}>{mission.title}</Text>
        </View>
        <TouchableOpacity
          onPress={() => placed.length > 0
            ? Alert.alert('Clear all components?', '', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Clear', style: 'destructive', onPress: clearAll },
              ])
            : null
          }
        >
          <Text style={[st.clearBtn, placed.length === 0 && { opacity: 0.3 }]}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={st.root} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

          {/* Mission Header */}
          {mission.id !== 'freeform' && (
            <View style={[st.missionBanner, { borderColor: mission.color + '20' }]}>
              <View style={[st.missionBannerGlow, { backgroundColor: mission.color + '06' }]} />

              {/* Pipeline Stages */}
              {mission.stages.length > 0 && (
                <View style={st.pipelineRow}>
                  {mission.stages.map((s, i) => (
                    <React.Fragment key={s}>
                      <View style={[
                        st.pipelinePill,
                        { backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length] + '12', borderColor: STAGE_COLORS[i % STAGE_COLORS.length] + '30' },
                        stageFilter === s && { backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length] + '30', borderColor: STAGE_COLORS[i % STAGE_COLORS.length] }
                      ]}>
                        <Text style={[st.pipelinePillText, { color: STAGE_COLORS[i % STAGE_COLORS.length] }]}>{s}</Text>
                      </View>
                      {i < mission.stages.length - 1 && <Text style={st.pipelineArrow}>›</Text>}
                    </React.Fragment>
                  ))}
                </View>
              )}

              {/* Completion Bar */}
              <View style={st.completionSection}>
                <View style={st.completionHeader}>
                  <Text style={st.completionLabel}>Design Completeness</Text>
                  <Text style={[st.completionPct, { color: completionPct === 100 ? C.green : completionPct > 50 ? C.gold : C.fgDim }]}>
                    {completionPct}%
                  </Text>
                </View>
                <View style={st.completionTrack}>
                  <View style={[st.completionFill, {
                    width: `${completionPct}%`,
                    backgroundColor: completionPct === 100 ? C.green : completionPct > 50 ? C.gold : C.cyan,
                  }]} />
                </View>
              </View>

              {/* Objectives */}
              <View style={st.objectivesGrid}>
                {objectivesStatus.map((obj, i) => (
                  <View key={i} style={[st.objectiveRow, obj.met && st.objectiveRowMet]}>
                    <Text style={st.objectiveIcon}>{obj.met ? '✅' : obj.icon}</Text>
                    <Text style={[st.objectiveText, obj.met && st.objectiveTextMet]}>{obj.label}</Text>
                  </View>
                ))}
              </View>

              {/* Quick Add Recommended */}
              {placed.length === 0 && mission.recommended.length > 0 && (
                <TouchableOpacity style={[st.quickAddBtn, { borderColor: mission.color + '40', backgroundColor: mission.color + '10' }]} onPress={addRecommended}>
                  <Text style={[st.quickAddText, { color: mission.color }]}>⚡ Auto-add recommended components</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Toolbar */}
          <View style={st.toolbar}>
            <TouchableOpacity style={st.toolBtn} onPress={() => setLibOpen(true)}>
              <Text style={st.toolIcon}>➕</Text>
              <Text style={st.toolLabel}>Add</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[st.toolBtn, connectMode && st.toolBtnActive]}
              onPress={() => { setConnectMode(m => !m); setConnectFrom(null); }}
            >
              <Text style={st.toolIcon}>🔗</Text>
              <Text style={[st.toolLabel, connectMode && { color: C.teal }]}>
                {connectMode ? (connectFrom ? 'Target' : 'Source') : 'Connect'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[st.toolBtn, placed.length === 0 && { opacity: 0.35 }]}
              onPress={runReview}
              disabled={placed.length === 0}
            >
              <Text style={st.toolIcon}>🤖</Text>
              <Text style={st.toolLabel}>Review</Text>
            </TouchableOpacity>

            <View style={st.costChip}>
              <Text style={st.costN}>${monthlyCost}</Text>
              <Text style={st.costLabel}>/mo</Text>
            </View>
          </View>

          {/* Connect Hint */}
          {connectMode && (
            <View style={st.connectHint}>
              <Text style={st.connectHintText}>
                {connectFrom
                  ? `📌 Source selected — now tap the target component`
                  : `Tap a component to start a data flow connection`}
              </Text>
            </View>
          )}

          {/* Incident Banner */}
          {incident && (
            <View style={st.incidentBanner}>
              <Text style={st.incidentTitle}>🚨 PRODUCTION INCIDENT</Text>
              <Text style={st.incidentMsg}>{incident.msg}</Text>
              <Text style={st.incidentQ}>What's the blast radius? How do you recover?</Text>
              <TouchableOpacity
                style={st.resolveBtn}
                onPress={() => { setIncident(null); setFailed([]); }}
              >
                <Text style={st.resolveBtnText}>✅ Mark Resolved</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Data Flows */}
          {connections.length > 0 && (
            <View style={st.connBox}>
              <Text style={st.connTitle}>DATA FLOWS ({connections.length})</Text>
              {connections.map((conn, i) => {
                const f = placed.find(p => p.instanceId === conn.from);
                const t = placed.find(p => p.instanceId === conn.to);
                const fFailed = failed.includes(conn.from);
                const tFailed = failed.includes(conn.to);
                return (
                  <View key={i} style={[st.connRow, (fFailed || tFailed) && st.connRowFailed]}>
                    <Text style={st.connText} numberOfLines={1}>
                      {f?.icon} <Text style={[fFailed && { color: C.red }]}>{f?.label}</Text>
                      {'  →  '}
                      {t?.icon} <Text style={[tFailed && { color: C.red }]}>{t?.label}</Text>
                    </Text>
                    {(fFailed || tFailed) && <Text style={st.connWarn}>⚠️</Text>}
                    <TouchableOpacity onPress={() => removeConnection(i)}>
                      <Text style={st.connRemove}>✕</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

          {/* Architecture Canvas */}
          <View style={st.canvas}>
            <View style={st.canvasHeader}>
              <Text style={st.canvasTitle}>
                Architecture
                {placed.length > 0 && <Text style={st.canvasCount}> · {placed.length} components</Text>}
              </Text>
              {placed.length > 0 && (
                <View style={st.canvasStats}>
                  {failed.length > 0 && (
                    <View style={st.canvasStatBadge}>
                      <Text style={st.canvasStatRed}>{failed.length} down</Text>
                    </View>
                  )}
                </View>
              )}
            </View>

            {placed.length === 0 ? (
              <View style={st.emptyState}>
                <Text style={st.emptyIcon}>{mission.icon}</Text>
                <Text style={st.emptyTitle}>Start building your {mission.title}</Text>
                <Text style={st.emptyDesc}>Tap ➕ Add to place components, or use the auto-add button above</Text>
              </View>
            ) : (
              <View style={st.compGrid}>
                {placed.map(comp => {
                  const isFailed  = failed.includes(comp.instanceId);
                  const isSource  = connectFrom === comp.instanceId;
                  const connected = connections.some(
                    c => c.from === comp.instanceId || c.to === comp.instanceId
                  );
                  const isRecommended = mission.recommended?.includes(comp.id);
                  return (
                    <TouchableOpacity
                      key={comp.instanceId}
                      style={[
                        st.compCard,
                        connectMode && st.compCardConnectMode,
                        isSource && st.compCardSource,
                        isFailed && st.compCardFailed,
                        connected && !isFailed && !isSource && st.compCardConnected,
                      ]}
                      onPress={() => handleTap(comp.instanceId)}
                      onLongPress={() =>
                        Alert.alert(comp.label, `${comp.desc}\n\n
$$
{comp.cost}/mo`, [
                          { text: 'Cancel', style: 'cancel' },
                          isFailed
                            ? { text: '💚 Heal', onPress: () => healComponent(comp.instanceId) }
                            : { text: '💀 Inject Failure', onPress: () => injectFailure(comp) },
                          { text: '🗑 Remove', style: 'destructive', onPress: () => removeComponent(comp.instanceId) },
                        ])
                      }
                      activeOpacity={0.7}
                    >
                      {isRecommended && !isFailed && (
                        <View style={[st.recDot, { backgroundColor: mission.color }]} />
                      )}
                      <Text style={st.compIcon}>{isFailed ? '💀' : comp.icon}</Text>
                      <Text style={[st.compLabel, isFailed && { color: C.red }]} numberOfLines={2}>
                        {comp.label}
                      </Text>
                      {comp.cost > 0 && !isFailed && (
                        <Text style={st.compCost}>${comp.cost}</Text>
                      )}
                      {isFailed && <Text style={st.compDown}>DOWN</Text>}
                      {isSource && <Text style={st.compSource}>SOURCE</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Tips */}
          <View style={st.tips}>
            <Text style={st.tipsTitle}>CONTROLS</Text>
            <Text style={st.tipsText}>
              {'➕ Add  →  pick components from the library\n'}
              {'🔗 Connect  →  tap source, then target\n'}
              {'Long-press  →  inject failure or remove\n'}
              {'🤖 Review  →  AI critiques your design\n'}
              {'✕ on a flow  →  removes that connection'}
            </Text>
          </View>

          <View style={{ height: 40 }} />
        </Animated.View>
      </ScrollView>

      {/* ═══════════════════════════════════════════════════════
          COMPONENT LIBRARY MODAL
          ═══════════════════════════════════════════════════════ */}
      <Modal visible={libOpen} transparent animationType="slide">
        <View style={st.modalBg}>
          <View style={st.modalSheet}>
            <View style={st.modalHeader}>
              <Text style={st.modalTitle}>Component Library</Text>
              <TouchableOpacity
                onPress={() => { setLibOpen(false); setSearch(''); setOpenCat(null); }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={st.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Mission hint */}
            {mission?.id !== 'freeform' && (
              <View style={[st.libMissionHint, { borderColor: mission.color + '30', backgroundColor: mission.color + '08' }]}>
                <Text style={[st.libMissionHintText, { color: mission.color }]}>
                  {mission.icon} Building: {mission.title}
                </Text>
                {mission.recommended.length > 0 && (
                  <Text style={st.libMissionHintSub}>
                    Components marked with ◈ are recommended for this mission
                  </Text>
                )}
              </View>
            )}

            <View style={st.searchRow}>
              <Text style={st.searchIcon}>🔍</Text>
              <TextInput
                style={st.searchInput}
                placeholder="Search components..."
                placeholderTextColor={C.fgMuted}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                returnKeyType="search"
                blurOnSubmit={false}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Text style={st.searchClear}>✕</Text>
                </TouchableOpacity>
              )}
            </View>

            <ScrollView
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="always"
              showsVerticalScrollIndicator={true}
            >
              {searchResults ? (
                <View style={{ padding: 12 }}>
                  {searchResults.length === 0 ? (
                    <Text style={st.noResults}>No components match "{search}"</Text>
                  ) : (
                    searchResults.map((item, index) => {
                      const isRec = mission?.recommended?.includes(item.id);
                      const alreadyPlaced = placed.some(p => p.id === item.id);
                      return (
                        <TouchableOpacity
                          key={`s_${item.id}_${index}`}
                          style={[st.libItem, isRec && st.libItemRec]}
                          onPress={() => addComponent(item)}
                          activeOpacity={0.6}
                        >
                          <Text style={st.libItemIcon}>{item.icon}</Text>
                          <View style={{ flex: 1 }}>
                            <View style={st.libItemLabelRow}>
                              <Text style={st.libItemLabel}>{item.label}</Text>
                              {isRec && <View style={[st.recTag, { backgroundColor: mission.color + '22', borderColor: mission.color + '44' }]}>
                                <Text style={[st.recTagText, { color: mission.color }]}>◈ REC</Text>
                              </View>}
                              {alreadyPlaced && <View style={st.addedTag}>
                                <Text style={st.addedTagText}>ADDED</Text>
                              </View>}
                              <View style={[st.catTag, { backgroundColor: item.catColor + '18', borderColor: item.catColor + '30' }]}>
                                <Text style={[st.catTagText, { color: item.catColor }]}>{item.catLabel}</Text>
                              </View>
                            </View>
                            <Text style={st.libItemDesc}>{item.desc}</Text>
                          </View>
                          {item.cost > 0 && <Text style={st.libItemCost}>${item.cost}</Text>}
                          <View style={st.addPill}><Text style={st.addPillText}>+</Text></View>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </View>
              ) : (
                LIBRARY.map(cat => (
                  <View key={cat.cat}>
                    <TouchableOpacity
                      style={[st.catHeader, { borderLeftColor: cat.color }]}
                      onPress={() => setOpenCat(openCat === cat.cat ? null : cat.cat)}
                      activeOpacity={0.75}
                    >
                      <View style={st.catHeaderLeft}>
                        <Text style={st.catHeaderIcon}>{cat.icon}</Text>
                        <Text style={[st.catHeaderText, { color: cat.color }]}>{cat.cat}</Text>
                      </View>
                      <View style={st.catHeaderRight}>
                        <Text style={st.catCount}>{cat.items.length}</Text>
                        <Text style={[st.catChevron, openCat === cat.cat && { transform: [{ rotate: '90deg' }] }]}>›</Text>
                      </View>
                    </TouchableOpacity>

                    {openCat === cat.cat && (
                      <View style={st.catItems}>
                        {cat.items.map((item, index) => {
                          const isRec = mission?.recommended?.includes(item.id);
                          const alreadyPlaced = placed.some(p => p.id === item.id);
                          return (
                            <TouchableOpacity
                              key={`c_${item.id}_${index}`}
                              style={[st.libItem, isRec && st.libItemRec]}
                              onPress={() => addComponent(item)}
                              activeOpacity={0.6}
                            >
                              <Text style={st.libItemIcon}>{item.icon}</Text>
                              <View style={{ flex: 1 }}>
                                <View style={st.libItemLabelRow}>
                                  <Text style={st.libItemLabel}>{item.label}</Text>
                                  {isRec && <View style={[st.recTag, { backgroundColor: mission.color + '22', borderColor: mission.color + '44' }]}>
                                    <Text style={[st.recTagText, { color: mission.color }]}>◈ REC</Text>
                                  </View>}
                                  {alreadyPlaced && <View style={st.addedTag}>
                                    <Text style={st.addedTagText}>✓</Text>
                                  </View>}
                                </View>
                                <Text style={st.libItemDesc}>{item.desc}</Text>
                              </View>
                              {item.cost > 0 && <Text style={st.libItemCost}>${item.cost}</Text>}
                              <View style={st.addPill}><Text style={st.addPillText}>+</Text></View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ))
              )}
              <View style={{ height: 32 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ═══════════════════════════════════════════════════════
          AI REVIEW MODAL
          ═══════════════════════════════════════════════════════ */}
      <Modal visible={reviewOpen} transparent animationType="slide">
        <View style={st.modalBg}>
          <View style={st.modalSheet}>
            <View style={st.modalHeader}>
              <Text style={st.modalTitle}>🤖 Architecture Review</Text>
              <TouchableOpacity
                onPress={() => setReviewOpen(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={st.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {!reviewing && reviewText !== '' && (
              <View style={st.reviewMeta}>
                <Text style={st.reviewMetaText}>
                  {mission.icon} {mission.title} · {placed.length} components · ${monthlyCost}/mo
                </Text>
              </View>
            )}

            <ScrollView style={{ flex: 1, padding: 16 }}>
              {reviewing ? (
                <View style={st.reviewLoading}>
                  <ActivityIndicator size="large" color={mission?.color || C.cyan} />
                  <Text style={st.reviewLoadingText}>Analysing your {mission?.title || 'architecture'}...</Text>
                  <Text style={st.reviewLoadingSub}>Checking components, data flows, and gaps</Text>
                </View>
              ) : (
                <View>
                  <Text style={st.reviewText}>{reviewText}</Text>
                  <TouchableOpacity
                    style={[st.reviewClose, { backgroundColor: mission?.color || C.teal }]}
                    onPress={() => setReviewOpen(false)}
                  >
                    <Text style={st.reviewCloseText}>Continue Designing</Text>
                  </TouchableOpacity>
                  <View style={{ height: 30 }} />
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const st = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  root: { flex: 1 },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
    paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  back:     { color: C.sky, fontSize: 14, fontWeight: '600', marginRight: 8 },
  topTitle: { flex: 1, fontSize: 16, fontWeight: '800', color: C.fg },
  topTitleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  topMissionIcon: { fontSize: 18 },
  clearBtn: { color: C.red, fontSize: 12, fontWeight: '700' },

  // Hero
  heroSection: { marginBottom: 24 },
  heroBadge: {
    alignSelf: 'flex-start', borderWidth: 1, borderColor: C.cyan + '30',
    backgroundColor: C.cyan + '08', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20, marginBottom: 14,
  },
  heroBadgeText: { color: C.cyan, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  heroTitle: {
    fontSize: 30, fontWeight: '900', color: C.fg, lineHeight: 38,
    marginBottom: 10, letterSpacing: -0.5,
  },
  heroSubtitle: { fontSize: 14, color: C.fgDim, lineHeight: 22 },

  // Mission Selection
    missionSectionTitle: {
    fontSize: 13, fontWeight: '800', color: C.fgDim, letterSpacing: 1.5,
    marginBottom: 14, textTransform: 'uppercase',
  },
  missionCard: {
    backgroundColor: C.card, borderRadius: 16, padding: 18, marginBottom: 12,
    borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  missionGlow: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 60,
  },
  missionCardTop: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 10,
  },
  missionIconBox: {
    width: 46, height: 46, borderRadius: 14, justifyContent: 'center',
    alignItems: 'center', borderWidth: 1, marginRight: 12,
  },
  missionIconText: { fontSize: 22 },
  missionCardInfo: { flex: 1 },
  missionCardTitle: { fontSize: 17, fontWeight: '800', color: C.fg, marginBottom: 2 },
  missionCardSub: { fontSize: 12, fontWeight: '600', letterSpacing: 0.3 },
  missionArrow: { fontSize: 22, fontWeight: '300' },
  missionCardDesc: { fontSize: 13, color: C.fgDim, lineHeight: 19, marginBottom: 12 },
  missionStages: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginBottom: 10,
  },
  missionStageChip: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1,
  },
  missionStageText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  missionStageArrow: { fontSize: 10, color: C.fgMuted, marginHorizontal: 1 },
  missionObjCount: { fontSize: 11, color: C.fgMuted, fontWeight: '600' },

  // What section
  whatSection: {
    backgroundColor: C.card, borderRadius: 14, padding: 18, marginTop: 8,
    borderWidth: 1, borderColor: C.border,
  },
  whatTitle: { fontSize: 14, fontWeight: '800', color: C.fg, marginBottom: 14 },
  whatRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  whatIcon: { fontSize: 18, width: 26, textAlign: 'center' },
  whatText: { fontSize: 13, color: C.fgDim, flex: 1, lineHeight: 18 },

  // Mission Banner (in design view)
  missionBanner: {
    backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 14,
    borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  missionBannerGlow: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
  },
  pipelineRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center',
    gap: 4, marginBottom: 14,
  },
  pipelinePill: {
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, borderWidth: 1,
  },
  pipelinePillText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  pipelineArrow: { fontSize: 12, color: C.fgMuted, marginHorizontal: 1 },

  // Completion
  completionSection: { marginBottom: 14 },
  completionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6,
  },
  completionLabel: { fontSize: 11, fontWeight: '700', color: C.fgDim, letterSpacing: 0.5 },
  completionPct: { fontSize: 13, fontWeight: '900' },
  completionTrack: {
    height: 6, backgroundColor: C.surface, borderRadius: 3, overflow: 'hidden',
  },
  completionFill: { height: 6, borderRadius: 3 },

  // Objectives
  objectivesGrid: { gap: 6, marginBottom: 12 },
  objectiveRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8,
    backgroundColor: C.surface + '60',
  },
  objectiveRowMet: { backgroundColor: C.green + '0A' },
  objectiveIcon: { fontSize: 14, width: 22, textAlign: 'center' },
  objectiveText: { fontSize: 12, color: C.fgDim, fontWeight: '500', flex: 1 },
  objectiveTextMet: { color: C.green, textDecorationLine: 'line-through' },

  // Quick Add
  quickAddBtn: {
    borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 1,
  },
  quickAddText: { fontSize: 13, fontWeight: '700' },

  // Toolbar
  toolbar: { flexDirection: 'row', marginBottom: 12, alignItems: 'center', gap: 6 },
  toolBtn: {
    flex: 1, backgroundColor: C.card, borderRadius: 10, paddingVertical: 10,
    alignItems: 'center', borderWidth: 1, borderColor: C.border,
  },
  toolBtnActive: { backgroundColor: C.teal + '18', borderColor: C.teal },
  toolIcon: { fontSize: 17, marginBottom: 2 },
  toolLabel: { fontSize: 10, fontWeight: '700', color: C.fgDim, letterSpacing: 0.5 },

  // Cost
  costChip: {
    backgroundColor: C.gold + '14', borderRadius: 10, paddingHorizontal: 12,
    paddingVertical: 10, borderWidth: 1, borderColor: C.gold + '30', alignItems: 'center',
  },
  costN: { fontSize: 14, fontWeight: '900', color: C.gold },
  costLabel: { fontSize: 8, fontWeight: '700', color: C.gold + 'AA' },

  // Connect
  connectHint: {
    backgroundColor: C.teal + '0C', borderRadius: 10, padding: 12, marginBottom: 12,
    borderWidth: 1, borderColor: C.teal + '25', alignItems: 'center',
  },
  connectHintText: { fontSize: 12, color: C.teal, fontWeight: '600', textAlign: 'center' },

  // Incident
  incidentBanner: {
    backgroundColor: C.red + '0A', borderRadius: 12, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: C.red + '30',
  },
  incidentTitle: { fontSize: 13, fontWeight: '800', color: C.red, marginBottom: 8, letterSpacing: 0.5 },
  incidentMsg: { fontSize: 13, color: C.fg, lineHeight: 21, marginBottom: 8 },
  incidentQ: { fontSize: 11, color: C.fgDim, fontStyle: 'italic', marginBottom: 12 },
  resolveBtn: {
    backgroundColor: C.green + '15', borderRadius: 8, padding: 10,
    alignItems: 'center', borderWidth: 1, borderColor: C.green + '30',
  },
  resolveBtnText: { color: C.green, fontSize: 12, fontWeight: '700' },

  // Connections
  connBox: {
    backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: C.border,
  },
  connTitle: { fontSize: 11, fontWeight: '800', color: C.fgDim, marginBottom: 8, letterSpacing: 1 },
  connRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.border + '66',
  },
  connRowFailed: { backgroundColor: C.red + '08', borderRadius: 6, paddingHorizontal: 6 },
  connText: { flex: 1, fontSize: 12, color: C.fg },
  connWarn: { fontSize: 12, marginRight: 4 },
  connRemove: { color: C.red, fontSize: 14, paddingHorizontal: 8, fontWeight: '600' },

  // Canvas
  canvas: {
    backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: C.border, minHeight: 180,
  },
  canvasHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14,
  },
  canvasTitle: { fontSize: 14, fontWeight: '800', color: C.fg },
  canvasCount: { color: C.fgDim, fontWeight: '400' },
  canvasStats: { flexDirection: 'row', gap: 6 },
  canvasStatBadge: {
    backgroundColor: C.red + '18', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, borderWidth: 1, borderColor: C.red + '30',
  },
  canvasStatRed: { fontSize: 10, fontWeight: '700', color: C.red },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 36 },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: C.fgDim, marginBottom: 6, textAlign: 'center' },
  emptyDesc: { fontSize: 12, color: C.fgMuted, textAlign: 'center', lineHeight: 18, paddingHorizontal: 20 },

  // Component Grid
  compGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  compCard: {
    width: (width - 68) / 3, backgroundColor: C.panel, borderRadius: 12,
    paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center',
    borderWidth: 1, borderColor: C.border, margin: 3, position: 'relative',
  },
  compCardConnectMode: { borderColor: C.sky + '40' },
  compCardSource: { borderColor: C.teal, backgroundColor: C.teal + '10' },
  compCardFailed: { borderColor: C.red, backgroundColor: C.red + '0A' },
  compCardConnected: { borderColor: C.violet + '50' },
  recDot: {
    position: 'absolute', top: 5, right: 5, width: 6, height: 6, borderRadius: 3,
  },
  compIcon: { fontSize: 22, marginBottom: 5 },
  compLabel: {
    fontSize: 9, fontWeight: '700', color: C.fg, textAlign: 'center', lineHeight: 13,
  },
  compCost: { fontSize: 8, color: C.gold, marginTop: 3, fontWeight: '600' },
  compDown: { fontSize: 8, color: C.red, fontWeight: '800', marginTop: 2 },
  compSource: { fontSize: 8, color: C.teal, fontWeight: '800', marginTop: 2 },

  // Tips
  tips: {
    backgroundColor: C.card, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.border,
  },
  tipsTitle: { fontSize: 11, fontWeight: '800', color: C.fgDim, marginBottom: 8, letterSpacing: 1 },
  tipsText: { fontSize: 11, color: C.fgMuted, lineHeight: 20 },

  // Modal
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalSheet: {
    flex: 1, backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    maxHeight: '90%', paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: C.border,
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: C.fg },
  modalClose: { fontSize: 20, color: C.fgDim, padding: 8 },

  // Lib mission hint
  libMissionHint: {
    marginHorizontal: 12, marginTop: 10, padding: 10, borderRadius: 10, borderWidth: 1,
  },
  libMissionHintText: { fontSize: 12, fontWeight: '700' },
  libMissionHintSub: { fontSize: 10, color: C.fgDim, marginTop: 3 },

  // Search
  searchRow: {
    flexDirection: 'row', alignItems: 'center', margin: 12, marginBottom: 4,
    backgroundColor: C.panel, borderRadius: 12, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchIcon: { fontSize: 15, color: C.fgMuted, marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: C.fg, paddingVertical: 0 },
  searchClear: { fontSize: 14, color: C.fgDim, padding: 4, marginLeft: 8 },
  noResults: { fontSize: 13, color: C.fgMuted, textAlign: 'center', marginTop: 32 },

  // Category Headers
  catHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 13,
    borderBottomWidth: 1, borderBottomColor: C.border, borderLeftWidth: 3,
  },
  catHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  catHeaderIcon: { fontSize: 16 },
  catHeaderText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  catHeaderRight: { flexDirection: 'row', alignItems: 'center' },
  catCount: {
    fontSize: 10, color: C.fgMuted, backgroundColor: C.panel,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, marginRight: 8,
    overflow: 'hidden', fontWeight: '600',
  },
  catChevron: { fontSize: 18, color: C.fgDim, fontWeight: '300' },
  catItems: { backgroundColor: C.ink },

  // Lib Items
  libItem: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 11,
    paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.border + '55',
  },
  libItemRec: { backgroundColor: C.cyan + '04' },
  libItemIcon: { fontSize: 20, width: 28, textAlign: 'center', marginRight: 10 },
  libItemLabelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2, flexWrap: 'wrap', gap: 4 },
  libItemLabel: { fontSize: 13, fontWeight: '700', color: C.fg },
  libItemDesc: { fontSize: 10, color: C.fgDim, lineHeight: 15 },
  libItemCost: { fontSize: 10, color: C.gold, fontWeight: '700', marginRight: 6 },

  addPill: {
    backgroundColor: C.sky + '1A', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: C.sky + '30', marginLeft: 4,
  },
  addPillText: { fontSize: 13, fontWeight: '800', color: C.sky },

  recTag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, borderWidth: 1 },
  recTagText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.5 },

  addedTag: {
    paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4,
    backgroundColor: C.green + '18', borderWidth: 1, borderColor: C.green + '30',
  },
  addedTagText: { fontSize: 8, fontWeight: '800', color: C.green },

  catTag: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, borderWidth: 1 },
  catTagText: { fontSize: 8, fontWeight: '700' },

  // Review
  reviewMeta: {
    paddingHorizontal: 16, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: C.border,
    backgroundColor: C.ink,
  },
  reviewMetaText: { fontSize: 11, color: C.fgDim, fontWeight: '600' },
  reviewLoading: { paddingVertical: 60, alignItems: 'center' },
  reviewLoadingText: { color: C.fgDim, fontSize: 14, marginTop: 16, fontWeight: '600' },
  reviewLoadingSub: { color: C.fgMuted, fontSize: 12, marginTop: 6 },
  reviewText: { fontSize: 13, color: C.fg, lineHeight: 22 },
  reviewClose: {
    borderRadius: 12, paddingVertical: 14,
    alignItems: 'center', marginTop: 24,
  },
  reviewCloseText: { color: C.bg, fontSize: 14, fontWeight: '800' },
});