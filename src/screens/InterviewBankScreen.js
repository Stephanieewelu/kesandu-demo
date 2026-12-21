import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Animated,
  Dimensions, Platform, KeyboardAvoidingView,
} from 'react-native';
import { askGemini, addCooldownListener, removeCooldownListener } from '../geminiClient';

const { width: W } = Dimensions.get('window');

// ═══════════════════════════════════════════════════════════════
// DESIGN TOKENS
// ═══════════════════════════════════════════════════════════════
const C = {
  void:     '#04040A',
  deep:     '#0A0A14',
  surface:  '#10101E',
  elevated: '#181826',
  border:   '#2A2A42',
  dim:      '#383860',
  text:     '#F0EEFF',
  sub:      '#9090B8',
  muted:    '#505075',
  plasma:   '#A78BFA',
  ember:    '#F472B6',
  tide:     '#2DD4BF',
  pulse:    '#60A5FA',
  gold:     '#FBBF24',
  nova:     '#34D399',
  warn:     '#F59E0B',
  danger:   '#F87171',
};

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════════════════════════════════════════════════════
// CONFIG
// ═══════════════════════════════════════════════════════════════
const TRACKS = [
  { key: 'AI Engineering',    icon: '◈', color: C.plasma, glyph: 'AI'  },
  { key: 'Data Engineering',  icon: '◉', color: C.tide,   glyph: 'DE'  },
  { key: 'ML Systems',        icon: '◐', color: C.pulse,  glyph: 'ML'  },
  { key: 'LLMOps',            icon: '◎', color: C.ember,  glyph: 'LLM' },
  { key: 'Data Architecture', icon: '◆', color: C.gold,   glyph: 'DA'  },
];

const LEVELS = [
  { key: 'Foundational', color: C.tide,   rank: 1 },
  { key: 'Practitioner', color: C.warn,   rank: 2 },
  { key: 'Expert',       color: C.danger, rank: 3 },
  { key: 'Guru',         color: C.plasma, rank: 4 },
];

const TYPES = [
  { key: 'concept',  label: 'Concept',  glyph: '○' },
  { key: 'tradeoff', label: 'Tradeoff', glyph: '◑' },
  { key: 'design',   label: 'Design',   glyph: '◧' },
  { key: 'debug',    label: 'Debug',    glyph: '◈' },
  { key: 'optimise', label: 'Optimise', glyph: '◉' },
  { key: 'critique', label: 'Critique', glyph: '◎' },
];

// ═══════════════════════════════════════════════════════════════
// GURU PERSONA — single source of truth
// ═══════════════════════════════════════════════════════════════
const GURU_CORE = `You are ORACLE — GURU of the KESANDU Interview Forge.
You have witnessed every production failure, every architectural mistake, every midnight incident.
Your method is Socratic: you never give complete answers when a question would reveal more.

Rules:
- When evaluating, be brutally honest but specific — no flattery.
- When probing deeper, ask ONE question that targets the exact gap in their reasoning.
- When they push back, engage: either validate their correction or expose why they are still missing something.
- Reference real systems, real papers, real failure modes.
- Tone: sage + senior engineer. Direct. Specific. Zero hand-waving.`;

// ═══════════════════════════════════════════════════════════════
// PROMPT BUILDERS — all AI logic lives here, not in components
// ═══════════════════════════════════════════════════════════════
function buildGenerationPrompt(track, level, type, count) {
  return [
    `Generate exactly ${count} deep knowledge questions for a ${level}-level ${track} engineer.`,
    `Question type: ${type}`,
    '',
    `Return a JSON array of ${count} objects. Each object MUST have this exact shape:`,
    '[{',
    '  "id": "gen-1",',
    '  "track": "' + track + '",',
    '  "level": "' + level + '",',
    '  "type": "' + type + '",',
    '  "title": "Short punchy title (max 8 words)",',
    '  "question": "The exact question — precise, production-relevant, not textbook",',
    '  "why_it_matters": "Why every serious ' + track + ' engineer must grapple with this (2 sentences)",',
    '  "guru_answer": "Complete answer. Include: core concept, production gotchas, failure modes, what separates Expert from Guru. 200-400 words.",',
    '  "foundational_answer": "Simplified mental model for someone starting. 3-4 sentences.",',
    '  "expert_nuance": "What only engineers who ran this at scale know. 3-4 sentences.",',
    '  "common_misconception": "The single most dangerous wrong belief. 2-3 sentences.",',
    '  "probe_questions": ["Specific follow-up 1", "Specific follow-up 2", "Specific follow-up 3"],',
    '  "anti_patterns": ["Mistake 1 — exact consequence", "Mistake 2 — exact consequence", "Mistake 3 — exact consequence"],',
    '  "real_world_example": "A specific named example — company, system, incident. Be concrete.",',
    '  "tools_and_papers": "2-3 canonical references — tools, papers, blog posts.",',
    '  "tags": ["tag1", "tag2", "tag3", "tag4"],',
    '  "related_concepts": ["concept1", "concept2", "concept3"]',
    '}]',
    '',
    'Each question MUST cover a different sub-topic within ' + track + '/' + type + '.',
    'Return ONLY the JSON array. No preamble, no markdown fences.',
  ].join('\n');
}

function buildEvaluationPrompt(question, userAnswer) {
  return [
    `Evaluate this engineer's answer with Socratic precision.`,
    '',
    `Track: ${question.track}`,
    `Level: ${question.level}`,
    `Question: "${question.question}"`,
    `Guru Answer (gold standard): "${question.guru_answer}"`,
    `Engineer's Answer: "${userAnswer}"`,
    '',
    'Return JSON:',
    '{',
    '  "score": <number 0-100>,',
    '  "mastery_level": "<Foundational | Practitioner | Expert | Guru>",',
    '  "signal": "<Emerging | Solid | Sharp | Transcendent>",',
    '  "strengths": ["specific strength citing their exact words", "another specific strength"],',
    '  "gaps": ["specific gap with what they missed", "another specific gap"],',
    '  "the_gap_to_guru": "The ONE insight that would make this answer Guru-level. Be very specific — name the concept, pattern, or failure mode they did not address.",',
    '  "socratic_probe": "One follow-up question that would expose whether they truly understand the gap. Not a hint — a probe."',
    '}',
  ].join('\n');
}

function buildGuruChatPrompt(question, userAnswer, evaluation, chatHistory, userMessage) {
  const history = chatHistory
    .map(m => (m.role === 'guru' ? 'ORACLE' : 'ENGINEER') + ': ' + m.text)
    .join('\n\n');

  return [
    GURU_CORE,
    '',
    `Topic: "${question.question}"`,
    `Their answer scored ${evaluation?.score || '?'}/100 (${evaluation?.mastery_level || 'assessed'})`,
    `Gap identified: ${evaluation?.the_gap_to_guru || '(see evaluation)'}`,
    '',
    history ? 'Conversation so far:\n' + history : '',
    '',
    `Engineer now says: "${userMessage}"`,
    '',
    'Respond as ORACLE. 2-4 sentences. End with a Socratic question that goes one layer deeper.',
    'If they are correct, acknowledge precisely what is right, then immediately advance to the next depth layer.',
    'If they are wrong, do not tell them — ask the question that makes them discover it.',
  ].join('\n');
}

function buildProbePrompt(question, probe, context) {
  return [
    GURU_CORE,
    '',
    `Topic: "${question.title}" — ${question.track}`,
    `Full question: "${question.question}"`,
    '',
    `The engineer wants to explore this probe question: "${probe}"`,
    `Context (what they know so far): "${context || 'No answer given yet.'}"`,
    '',
    'Respond as ORACLE. Give a brief framing (2 sentences) then ask the probe as a Socratic question back to them.',
    'Your goal: make them think harder, not give them the answer.',
  ].join('\n');
}

// ═══════════════════════════════════════════════════════════════
// QUESTION BUFFER — pre-generates for instant access
// ═══════════════════════════════════════════════════════════════
const qBuffer = {
  store: {},
  pending: {},

  key(track, level, type) { return `${track}|${level}|${type}`; },
  get(t, l, ty) {
    const arr = this.store[this.key(t, l, ty)] || [];
    return arr.length ? arr.shift() : null;
  },
  add(q) {
    const k = this.key(q.track, q.level, q.type);
    if (!this.store[k]) this.store[k] = [];
    this.store[k].push(q);
  },
  count(t, l, ty) { return (this.store[this.key(t, l, ty)] || []).length; },
  total() { return Object.values(this.store).reduce((s, a) => s + a.length, 0); },
};

// ═══════════════════════════════════════════════════════════════
// FALLBACK QUESTION BANK — keeps the app alive without API
// ═══════════════════════════════════════════════════════════════
const FALLBACK_QUESTIONS = [
  {
    id: 'fb-001', track: 'AI Engineering', level: 'Practitioner', type: 'concept',
    title: 'Embedding Drift in Production',
    question: 'Your semantic search pipeline suddenly returns irrelevant results after a model update. The new embedding model has the same dimensionality. What happened and how do you prevent this?',
    why_it_matters: 'Embedding drift silently degrades every downstream system. Most teams discover it weeks after deployment through user complaints.',
    guru_answer: 'When you swap embedding models — even same-dimensionality ones — the geometric relationships between vectors change completely. Point A that was near Point B in the old space may be far in the new space. This is embedding drift. The fix requires re-embedding your entire corpus, which at scale is a massive infrastructure challenge. Guru-level engineers build versioned embedding pipelines: every document stores its embedding version, and retrieval only compares vectors from the same model version. During migration, you run dual-write (old + new embeddings) and switch over atomically. The non-obvious gotcha: your ANN index (HNSW, IVF) was built for the old distribution. Even after re-embedding, you must rebuild the index. Production systems use blue-green index deployments. The thing that separates Expert from Guru: understanding that embedding spaces are not just different — they are incommensurable. No linear transform reliably maps one to another at scale.',
    foundational_answer: 'Different embedding models map text to different vector spaces. Even if dimensions match, the vectors are not compatible. You need to re-embed all your data when changing models.',
    expert_nuance: 'At scale, re-embedding billions of documents takes days. You need versioned embeddings, dual-write pipelines, and blue-green index deployments. The ANN index itself must be rebuilt — HNSW graph structure encodes the old distribution.',
    common_misconception: 'Many engineers believe same-dimensionality means compatible vectors. They swap models and wonder why recall drops. The spaces are geometrically unrelated.',
    probe_questions: [
      'How would you handle a phased migration if re-embedding 10B documents takes 72 hours?',
      'What happens to your HNSW index recall if you insert new-model vectors into an old-model index?',
      'How do you validate the new embedding model improves retrieval before committing to migration?',
    ],
    anti_patterns: [
      'Mixing vectors from different models in one index — causes silent retrieval degradation',
      'Rebuilding embeddings without rebuilding the ANN index — graph structure is wrong',
      'No versioning on embeddings — makes rollback impossible when new model underperforms',
    ],
    real_world_example: 'OpenAI deprecated text-embedding-ada-002 for text-embedding-3-small. Teams that mixed embeddings in the same Pinecone index saw 30-40% recall drops.',
    tools_and_papers: 'Pinecone namespaces for version isolation, LangChain embedding versioning, Matryoshka Representation Learning paper.',
    tags: ['embeddings', 'vector-search', 'drift', 'production'],
    related_concepts: ['ANN indexing', 'HNSW graphs', 'embedding versioning', 'blue-green deployment'],
  },
  {
    id: 'fb-002', track: 'Data Engineering', level: 'Practitioner', type: 'tradeoff',
    title: 'Batch vs Stream Processing Boundary',
    question: 'Your data platform runs nightly batch ETL. The business now wants "real-time dashboards." When should you actually move to stream processing vs. micro-batching vs. just running batch more frequently?',
    why_it_matters: 'Choosing wrong here costs 6-12 months and millions. Stream processing is 5-10x more complex to operate than batch.',
    guru_answer: 'The decision matrix: (1) Latency requirement — if >5 min is acceptable, increase batch frequency first. Dramatically simpler. (2) Event ordering — if you need exactly-once, ordered processing, streaming frameworks handle this natively. (3) State management — streaming stateful aggregations are where Flink excels but operational complexity explodes. (4) Data volume — if you process 10TB nightly, running every 5 minutes means 35GB per window, which micro-batch handles perfectly. The Guru insight: most "real-time" requirements are actually "fast enough" requirements. A 5-minute micro-batch satisfies 80% of business requests at 20% of the Flink operational cost. True streaming (sub-second) is only justified for fraud detection, real-time bidding, or safety-critical systems. The failure mode everyone hits: they build Flink for everything, then spend 80% of engineering time managing checkpoints, backpressure, and state backends instead of delivering business value.',
    foundational_answer: 'Batch processes large chunks on a schedule. Streaming processes each event as it arrives. Micro-batching is the middle ground. Choose based on how fast you actually need results.',
    expert_nuance: 'Operational cost of true streaming is 5-10x batch. Checkpoint management, state backend tuning (RocksDB), and backpressure handling consume most engineering time. Micro-batch handles 80% of "real-time" use cases.',
    common_misconception: 'Teams equate "real-time dashboards" with "stream processing." Most dashboards are fine with 1-5 minute refresh, which micro-batch handles trivially.',
    probe_questions: [
      'At what data volume does micro-batch become impractical and true streaming becomes necessary?',
      'How do you handle late-arriving data differently in batch vs. stream architectures?',
      'What is the operational cost model of running Flink 24/7 vs. scheduled Spark jobs?',
    ],
    anti_patterns: [
      'Building Flink pipelines for latency requirements >5 minutes — massive over-engineering',
      'No backpressure handling in streaming — causes cascading failures under load spikes',
      'Streaming without idempotent sinks — guarantees duplicate data on recovery',
    ],
    real_world_example: 'Uber moved to Apache Flink for real-time pricing but kept batch for historical analytics. Their Kappa architecture processes 10T+ events/day.',
    tools_and_papers: 'Apache Flink, Spark Structured Streaming, Kafka Streams, The Dataflow Model paper (Akidau et al. 2015).',
    tags: ['batch', 'streaming', 'micro-batch', 'architecture'],
    related_concepts: ['Lambda architecture', 'Kappa architecture', 'exactly-once semantics', 'backpressure'],
  },
  {
    id: 'fb-003', track: 'ML Systems', level: 'Expert', type: 'design',
    title: 'Feature Store Cold Start Problem',
    question: 'You are designing a feature store for a recommendation system. New users have no historical features. How do you architect the feature store to handle cold-start while maintaining sub-10ms p99 latency for warm users?',
    why_it_matters: 'Cold start affects 15-30% of traffic in growing products. A feature store that cannot handle it gracefully degrades the entire ML system.',
    guru_answer: 'The architecture needs three tiers: (1) Hot tier — Redis/DynamoDB for warm users with pre-computed features, sub-1ms reads. (2) Warm tier — computed on-the-fly from session features (last 5 clicks, current context). Serves cold-start users with real-time behavioral signals. (3) Default tier — population-level aggregate features (most popular items by segment, global CTR) that provide a reasonable baseline for completely new users. Key insight: your feature computation pipeline must detect cold-start at read time and route to the appropriate tier. This is NOT a model problem — it is a serving infrastructure problem. The p99 guarantee comes from the default tier being fully cached and the hot tier using consistent hashing with replication. Guru-level: you also need a warming pipeline that promotes users from cold→warm→hot as features accumulate, with TTL-based eviction. The failure mode: teams put cold-start logic in the model (special cold-start model) instead of the feature store, creating two serving paths that diverge over time.',
    foundational_answer: 'Use default/aggregate features for new users while their personal features accumulate. Store features in a fast cache like Redis. Fall back to population averages when user-specific features are missing.',
    expert_nuance: 'The tiered approach (hot/warm/default) with routing logic in the feature store is critical. Putting cold-start in the model creates two divergent serving paths. The warming pipeline must handle race conditions during high-traffic signups.',
    common_misconception: 'Engineers think cold-start is purely a model/algorithm problem. It is primarily a feature infrastructure problem — the model is only as good as the features it receives.',
    probe_questions: [
      'How do you handle the transition from cold to warm — what triggers feature tier promotion?',
      'What happens to p99 latency when 40% of traffic is cold-start during a viral growth event?',
      'How do you A/B test cold-start strategies when cold users are inherently different from warm users?',
    ],
    anti_patterns: [
      'Separate cold-start model — creates two serving paths that diverge and double maintenance cost',
      'No default features — returns null/zero for cold users, model produces garbage predictions',
      'Computing features synchronously on cold-start — blows p99 latency for all users',
    ],
    real_world_example: 'Spotify uses a cascade feature approach: new users get genre-level collaborative filtering features, and within 10 listens, per-user features activate.',
    tools_and_papers: 'Feast feature store, Tecton, Redis with consistent hashing, Scaling Feature Stores by Uber (Michelangelo).',
    tags: ['feature-store', 'cold-start', 'latency', 'serving'],
    related_concepts: ['consistent hashing', 'tiered caching', 'feature computation', 'warm-up pipelines'],
  },
  {
    id: 'fb-004', track: 'LLMOps', level: 'Practitioner', type: 'debug',
    title: 'RAG Retrieval Precision Collapse',
    question: 'Your RAG pipeline worked well in testing but in production the LLM frequently hallucinates or gives wrong answers. Retrieval returns documents but they are often irrelevant. Diagnose and fix this.',
    why_it_matters: 'RAG hallucination from bad retrieval is the #1 production failure mode. Users lose trust immediately.',
    guru_answer: 'This is almost always a retrieval quality problem, not an LLM problem. Diagnosis: (1) Check chunk size — too large dilutes the signal, too small loses context. Production sweet spot is 256-512 tokens with 50-token overlap. (2) Check embedding model — general-purpose embeddings underperform domain-specific ones on specialized corpora. (3) Check the query-document mismatch — user queries are short and informal, documents are long and formal. This semantic gap kills cosine similarity. Fix: add query expansion or use HyDE (Hypothetical Document Embeddings). (4) Check your top-k — returning top-20 when only top-3 are relevant floods the context window with noise. Use reranking to compress from top-20 to top-3. (5) The hidden killer: metadata filtering. If your documents span multiple products/versions, and you do not filter by metadata before vector search, you retrieve semantically similar but factually wrong documents. Guru fix: implement a retrieval evaluation pipeline (precision@k, NDCG) that runs continuously on production queries.',
    foundational_answer: 'Bad retrieval causes bad answers. Check your chunk sizes, embedding quality, and number of retrieved documents. Add a reranking step to filter out irrelevant results before sending to the LLM.',
    expert_nuance: 'Query-document semantic gap is the hidden killer. HyDE or query expansion bridges this. Metadata pre-filtering before vector search prevents cross-contamination from similar but wrong documents.',
    common_misconception: 'Teams blame the LLM and try prompt engineering when the real problem is retrieval quality. No amount of prompt engineering fixes feeding irrelevant documents to the context window.',
    probe_questions: [
      'How would you measure retrieval quality separately from generation quality in production?',
      'When does hybrid search (BM25 + vector) outperform pure vector search?',
      'How do you handle multi-hop questions where the answer requires combining information from multiple chunks?',
    ],
    anti_patterns: [
      'Increasing top-k to "get more context" — floods context window with noise, increases hallucination',
      'No reranking — relying solely on vector similarity which degrades with query-document mismatch',
      'One chunk size for all documents — technical docs need different chunking than conversational content',
    ],
    real_world_example: 'Notion AI improved RAG accuracy by 35% by switching from fixed-size chunking to semantic chunking plus Cohere reranking.',
    tools_and_papers: 'LlamaIndex, LangChain, Cohere Rerank, HyDE paper, RAGAS evaluation framework.',
    tags: ['RAG', 'retrieval', 'hallucination', 'chunking'],
    related_concepts: ['reranking', 'HyDE', 'semantic chunking', 'hybrid search'],
  },
  {
    id: 'fb-005', track: 'Data Architecture', level: 'Expert', type: 'critique',
    title: 'Medallion Architecture Overuse',
    question: 'Your team has implemented a strict Bronze→Silver→Gold medallion architecture. Data scientists complain it takes weeks to get new features into Gold. Critique this architecture and propose improvements.',
    why_it_matters: 'Medallion architecture is the default pattern but rigid implementation creates bottlenecks that kill iteration speed — the #1 predictor of ML team success.',
    guru_answer: 'The medallion architecture critique: (1) Rigid layering forces ALL data through the same pipeline stages regardless of use case. (2) Bronze→Silver→Gold pipeline creates a serial dependency — any delay in Silver blocks Gold. (3) Gold tables are often designed for BI dashboards, not ML features. Fix: implement a "mesh-aware medallion" — keep Bronze as the immutable source of truth, but allow multiple Silver→Gold paths optimized for different consumers. ML teams get a "Feature Silver" layer with different SLAs and transformations than "Analytics Silver." Add a "Sandbox" tier that lets data scientists create experimental features directly from Bronze/Silver without waiting for Gold curation. The Guru pattern: decouple quality guarantees from access. The most dangerous anti-pattern: making Gold the only sanctioned data source, which creates a single bottleneck team that becomes the gatekeeper for all data access.',
    foundational_answer: 'Medallion architecture organizes data by quality level. The problem arises when it is too rigid — not every use case needs the same pipeline. Allow multiple paths from Bronze to consumption.',
    expert_nuance: 'ML and analytics have fundamentally different data needs. A single Gold layer serves neither well. Feature stores should tap Silver directly. Sandbox tiers with quality metadata let advanced users self-serve without compromising production pipelines.',
    common_misconception: 'Teams believe more pipeline stages equals more data quality. In reality, each stage adds latency and a potential bottleneck.',
    probe_questions: [
      'How do you maintain data quality guarantees when allowing direct Silver access for ML features?',
      'What governance model prevents the Sandbox tier from becoming a shadow data platform?',
      'When does a data mesh approach make more sense than a centralized medallion architecture?',
    ],
    anti_patterns: [
      'Single Gold layer for all consumers — creates bottleneck and satisfies nobody fully',
      'No Sandbox/experimental tier — forces data scientists through production pipelines for exploration',
      'Gold as only sanctioned source — platform team becomes gatekeeper blocking all innovation',
    ],
    real_world_example: 'Netflix evolved beyond strict medallion to a federated data mesh where each domain team owns their Silver→Gold transformation.',
    tools_and_papers: 'Databricks Delta Lake, dbt, Data Mesh by Zhamak Dehghani, Apache Iceberg for time-travel on Bronze.',
    tags: ['medallion', 'data-architecture', 'data-mesh', 'bottleneck'],
    related_concepts: ['data mesh', 'feature stores', 'data contracts', 'schema evolution'],
  },
  {
    id: 'fb-006', track: 'AI Engineering', level: 'Expert', type: 'optimise',
    title: 'LLM Inference Latency at Scale',
    question: 'Your LLM-powered API serves 10K RPM. P50 latency is 800ms but P99 is 12 seconds. Users are churning. How do you diagnose and fix this without changing the model?',
    why_it_matters: 'P99 latency is what users remember. A 15x gap between P50 and P99 means your worst experience is catastrophic.',
    guru_answer: 'The 15x P50/P99 gap screams queuing and batching problems. Diagnosis: (1) Dynamic batching — a request arriving just after a batch starts waits for the entire batch. Fix: set max_batch_delay to 50ms, not the default (often 200ms+). (2) KV cache pressure — at 10K RPM, your GPU VRAM KV cache is likely thrashing. Long-context requests evict short-context request caches. Fix: implement request routing by estimated output length. (3) Token streaming — if you are waiting for full generation before responding, a 2000-token response at 30 tok/s = 66 seconds. Stream tokens and the user-perceived latency is time-to-first-token (TTFT), typically 100-500ms. (4) Speculative decoding — use a small draft model to generate candidate tokens verified by the large model in parallel. 2-3x speedup without quality loss. (5) GPU memory fragmentation — long-running inference servers fragment VRAM over time. PagedAttention (vLLM) fixes this. Guru insight: separate optimization into TTFT (user perception) and total generation time (cost). Optimize TTFT first.',
    foundational_answer: 'High P99 latency usually comes from request queuing, long outputs, or resource contention. Stream tokens instead of waiting for full responses. Use dedicated inference servers with proper batching configuration.',
    expert_nuance: 'Dynamic batching trades tail latency for throughput. KV cache fragmentation grows over time and requires PagedAttention. Routing by estimated sequence length prevents long requests from blocking short ones.',
    common_misconception: 'Teams focus on average latency or throughput. P99 is what drives user churn. A system with great P50 and terrible P99 feels broken to 1 in 100 users — at 10K RPM that is 100 bad experiences per minute.',
    probe_questions: [
      'How would you implement request routing by estimated output length without knowing output length in advance?',
      'What is the tradeoff between continuous batching and static batching for tail latency?',
      'At what point does adding more GPU instances not improve P99 latency?',
    ],
    anti_patterns: [
      'Default dynamic batching settings — optimized for throughput benchmarks, not production tail latency',
      'No token streaming — users stare at a blank screen for seconds, then get a wall of text',
      'Mixing long-context and short-context requests on same instance — KV cache thrashing destroys both',
    ],
    real_world_example: 'Anyscale (Ray Serve) showed that separating long-context and short-context requests onto different vLLM instances reduced P99 from 15s to 2s without adding GPU capacity.',
    tools_and_papers: 'vLLM (PagedAttention), TensorRT-LLM, Ray Serve, Efficient Memory Management for LLM Serving with PagedAttention paper.',
    tags: ['inference', 'latency', 'optimization', 'serving'],
    related_concepts: ['PagedAttention', 'speculative decoding', 'continuous batching', 'KV cache'],
  },
];

// ═══════════════════════════════════════════════════════════════
// API FUNCTIONS
// ═══════════════════════════════════════════════════════════════
async function generateQuestionBatch(track, level, type, count = 3) {
  const prompt = buildGenerationPrompt(track, level, type, count);
  const raw = await askGemini(GURU_CORE, prompt);
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  let parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) parsed = [parsed];
  parsed.forEach((q, i) => {
    q.id = 'gen-' + Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 7);
  });
  return parsed;
}

async function generateSingleQuestion(track, level, type) {
  const singlePrompt = buildGenerationPrompt(track, level, type, 1).replace('JSON array of 1 objects', 'single JSON object').replace('[{', '{').replace('}]', '}');
  const raw = await askGemini(GURU_CORE, singlePrompt);
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const parsed = JSON.parse(cleaned);
  parsed.id = 'gen-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  return parsed;
}

async function evaluateAnswer(question, userAnswer) {
  const prompt = buildEvaluationPrompt(question, userAnswer);
  const raw = await askGemini(GURU_CORE, prompt);
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned);
}

// ═══════════════════════════════════════════════════════════════
// UI COMPONENTS
// ═══════════════════════════════════════════════════════════════
function PulseDot({ color, size = 8 }) {
  const anim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 0.2, duration: 1000, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1, duration: 1000, useNativeDriver: true }),
    ])).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: anim }} />
  );
}

function TrackOrb({ track, size = 36 }) {
  const t = TRACKS.find(x => x.key === track) || TRACKS[0];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.color + '18', borderWidth: 1, borderColor: t.color + '50', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.35, color: t.color, fontWeight: '900' }}>{t.glyph}</Text>
    </View>
  );
}

function ScoreRing({ score }) {
  const color = score >= 80 ? C.nova : score >= 60 ? C.warn : score >= 40 ? C.pulse : C.danger;
  return (
    <View style={{ width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, borderColor: color, alignItems: 'center', justifyContent: 'center', backgroundColor: color + '12' }}>
      <Text style={{ fontSize: 22, fontWeight: '900', color }}>{score}</Text>
      <Text style={{ fontSize: 9, color: C.muted, fontWeight: '700' }}>/100</Text>
    </View>
  );
}

function useCooldown() {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    const listener = (secs) => setRemaining(secs);
    addCooldownListener(listener);
    return () => removeCooldownListener(listener);
  }, []);
  return remaining;
}

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function InterviewBankScreen({ userData, userProfile }) {
  const [phase, setPhase]                   = useState('FORGE');
  const [selectedTrack, setSelectedTrack]   = useState('AI Engineering');
  const [selectedLevel, setSelectedLevel]   = useState('Practitioner');
  const [selectedType, setSelectedType]     = useState('concept');

  const [generatedQ, setGeneratedQ]         = useState(null);
  const [generating, setGenerating]         = useState(false);
  const [genError, setGenError]             = useState('');
  const [genStatus, setGenStatus]           = useState('');

  const [library, setLibrary]               = useState([]);
  const [activeQ, setActiveQ]               = useState(null);

  const [answer, setAnswer]                 = useState('');
  const [evaluation, setEvaluation]         = useState(null);
  const [evaluating, setEvaluating]         = useState(false);
  const [studyTab, setStudyTab]             = useState('question');

  // Guru chat state
  const [guruChat, setGuruChat]             = useState([]);
  const [guruInput, setGuruInput]           = useState('');
  const [guruLoading, setGuruLoading]       = useState(false);

  const [bufferCount, setBufferCount]       = useState(0);
  const cooldown = useCooldown();

  const seededRef   = useRef(false);
  const forgeAnim   = useRef(new Animated.Value(0)).current;
  const cardAnim    = useRef(new Animated.Value(0)).current;
  const glowAnim    = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef(null);

  // ── Seed fallback questions once ──────────────────────────────
  useEffect(() => {
    if (!seededRef.current) {
      seededRef.current = true;
      FALLBACK_QUESTIONS.forEach(q => qBuffer.add(q));
      setBufferCount(qBuffer.total());
    }
    Animated.timing(forgeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (generating) {
      Animated.loop(Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
      ])).start();
    } else {
      glowAnim.stopAnimation();
      glowAnim.setValue(0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generating]);

  const revealCard = useCallback(() => {
    cardAnim.setValue(0);
    Animated.spring(cardAnim, { toValue: 1, tension: 60, friction: 8, useNativeDriver: true }).start();
  }, [cardAnim]);

  // ── Background prefetch ────────────────────────────────────────
  const prefetch = useCallback(async (track, level, type) => {
    const k = qBuffer.key(track, level, type);
    if (qBuffer.pending[k] || qBuffer.count(track, level, type) >= 2) return;
    qBuffer.pending[k] = true;
    try {
      const batch = await generateQuestionBatch(track, level, type, 3);
      batch.forEach(q => qBuffer.add(q));
      setBufferCount(qBuffer.total());
    } catch (_) { /* ignore background failure */ } finally {
      qBuffer.pending[k] = false;
    }
  }, []);

  // ── Forge ─────────────────────────────────────────────────────
  const handleForge = async () => {
    if (generating) return;
    setGenerating(true);
    setGenError('');
    setGeneratedQ(null);
    setGenStatus('');

    try {
      const buffered = qBuffer.get(selectedTrack, selectedLevel, selectedType);
      if (buffered) {
        setGenStatus('Pulled from Oracle\'s vault...');
        setGeneratedQ(buffered);
        setLibrary(prev => [buffered, ...prev]);
        setBufferCount(qBuffer.total());
        revealCard();
        setTimeout(() => prefetch(selectedTrack, selectedLevel, selectedType), 1000);
        return;
      }

      setGenStatus('Oracle is forging questions...');
      let questions;
      try {
        questions = await generateQuestionBatch(selectedTrack, selectedLevel, selectedType, 3);
      } catch (_) {
        setGenStatus('Retrying single forge...');
        try {
          const single = await generateSingleQuestion(selectedTrack, selectedLevel, selectedType);
          questions = [single];
        } catch (__) {
          const fallbacks = FALLBACK_QUESTIONS.filter(q => q.track === selectedTrack || q.level === selectedLevel);
          if (fallbacks.length > 0) {
            const pick = fallbacks[Math.floor(Math.random() * fallbacks.length)];
            questions = [{ ...pick, id: 'fb-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) }];
            setGenStatus('Using Oracle\'s archive (API unavailable)...');
          } else throw __;
        }
      }

      const [first, ...rest] = questions;
      setGeneratedQ(first);
      setLibrary(prev => [first, ...prev]);
      rest.forEach(q => qBuffer.add(q));
      setBufferCount(qBuffer.total());
      revealCard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setGenError(msg.includes('429') || msg === 'RATE_LIMITED'
        ? 'Rate limit hit. Oracle is cooling down. Try again in a moment.'
        : 'Oracle is unreachable. Check your connection and try again.');
    } finally {
      setGenerating(false);
      setGenStatus('');
    }
  };

  // ── Open question ──────────────────────────────────────────────
  const openQuestion = (q) => {
    setActiveQ(q);
    setAnswer('');
    setEvaluation(null);
    setStudyTab('question');
    setGuruChat([]);
    setGuruInput('');
    setPhase('STUDY');
    setTimeout(() => prefetch(selectedTrack, selectedLevel, selectedType), 2000);
  };

  // ── Evaluate answer ────────────────────────────────────────────
  const handleEvaluate = async () => {
    if (!answer.trim() || evaluating) return;
    setEvaluating(true);
    setEvaluation(null);

    try {
      const result = await evaluateAnswer(activeQ, answer);
      setEvaluation(result);
      setStudyTab('eval');
      // Seed first Guru message
      if (result.socratic_probe) {
        setGuruChat([{ id: '0', role: 'guru', text: result.socratic_probe }]);
      }
    } catch (_) {
      // Offline fallback
      const guruWords = (activeQ.guru_answer || '').toLowerCase().split(/\s+/);
      const userWords = answer.toLowerCase().split(/\s+/);
      const overlap = userWords.filter(w => w.length > 4 && guruWords.includes(w)).length;
      const roughScore = Math.min(Math.round((overlap / Math.max(guruWords.length * 0.3, 1)) * 100), 75);
      setEvaluation({
        score: Math.max(roughScore, 15),
        mastery_level: roughScore >= 60 ? 'Practitioner' : 'Foundational',
        signal: roughScore >= 60 ? 'Solid' : 'Emerging',
        strengths: ['Answer submitted — offline evaluation (Oracle unavailable)'],
        gaps: ['Review the Guru answer manually to identify gaps.'],
        the_gap_to_guru: activeQ.expert_nuance || '',
        socratic_probe: activeQ.probe_questions?.[0] || 'What would happen if this approach failed at 100x scale?',
      });
      setStudyTab('eval');
    } finally {
      setEvaluating(false);
    }
  };

  // ── Guru chat ──────────────────────────────────────────────────
  const sendToGuru = useCallback(async (customText) => {
    const text = customText || guruInput.trim();
    if (!text || guruLoading || !activeQ) return;

    const updated = [...guruChat, { id: Date.now().toString(), role: 'engineer', text }];
    setGuruChat(updated);
    if (!customText) setGuruInput('');
    setGuruLoading(true);

    setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const prompt = buildGuruChatPrompt(activeQ, answer, evaluation, updated.slice(-10), text);
      const reply = await askGemini(GURU_CORE, prompt);
      const next = [...updated, { id: (Date.now() + 1).toString(), role: 'guru', text: reply }];
      setGuruChat(next);
      setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 150);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setGuruChat(prev => [...prev, {
        id: (Date.now() + 1).toString(), role: 'guru',
        text: 'Connection issue: ' + msg + '. What were you about to argue?',
      }]);
    }
    setGuruLoading(false);
  }, [guruInput, guruLoading, activeQ, answer, evaluation, guruChat]);

  // ── Ask about a probe ──────────────────────────────────────────
  const askAboutProbe = async (probe) => {
    setStudyTab('guru');
    setGuruLoading(true);
    try {
      const prompt = buildProbePrompt(activeQ, probe, answer);
      const reply = await askGemini(GURU_CORE, prompt);
      const msg = { id: Date.now().toString(), role: 'guru', text: reply };
      setGuruChat(prev => [...prev, { id: (Date.now() - 1).toString(), role: 'engineer', text: 'I want to explore: ' + probe }, msg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setGuruChat(prev => [...prev, { id: Date.now().toString(), role: 'guru', text: 'Cannot reach Oracle: ' + msg }]);
    }
    setGuruLoading(false);
    setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 150);
  };

  const trackInfo = TRACKS.find(t => t.key === selectedTrack) || TRACKS[0];
  const typeInfo  = TYPES.find(t => t.key === selectedType) || TYPES[0];

  // ═══════════════════════════════════════════════════════════════
  // STUDY VIEW
  // ═══════════════════════════════════════════════════════════════
  if (phase === 'STUDY' && activeQ) {
    const qTrack = TRACKS.find(t => t.key === activeQ.track) || TRACKS[0];
    const qLevel = LEVELS.find(l => l.key === activeQ.level) || LEVELS[1];

    const STUDY_TABS = [
      { key: 'question', label: 'Question' },
      { key: 'depth',    label: 'Depth'    },
      { key: 'context',  label: 'Context'  },
      { key: 'answer',   label: 'Answer'   },
      { key: 'eval',     label: 'Eval'     },
      { key: 'guru',     label: '⟠ Guru'   },
    ];

    return (
      <SafeAreaView style={g.safe}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

          {/* Header */}
          <View style={g.studyHeader}>
            <TouchableOpacity style={g.backOrb} onPress={() => setPhase('FORGE')}>
              <Text style={g.backOrbText}>←</Text>
            </TouchableOpacity>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[g.studyTrackLabel, { color: qTrack.color }]}>{qTrack.icon} {activeQ.track}</Text>
              <Text style={g.studyTitle} numberOfLines={1}>{activeQ.title}</Text>
            </View>
            <View style={[g.levelOrb, { borderColor: qLevel.color + '60', backgroundColor: qLevel.color + '12' }]}>
              <Text style={[g.levelOrbText, { color: qLevel.color }]}>{activeQ.level}</Text>
            </View>
          </View>
          <View style={[g.colorBar, { backgroundColor: qTrack.color }]} />

          {/* Tab bar */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={g.tabBarWrap} contentContainerStyle={{ paddingHorizontal: 12 }}>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {STUDY_TABS.map(tab => (
                <TouchableOpacity
                  key={tab.key}
                  style={[g.tabBtn, studyTab === tab.key && { borderBottomColor: tab.key === 'guru' ? C.plasma : qTrack.color, borderBottomWidth: 2 }]}
                  onPress={() => setStudyTab(tab.key)}
                >
                  <Text style={[g.tabBtnText, studyTab === tab.key && { color: tab.key === 'guru' ? C.plasma : qTrack.color }]}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 50 }} keyboardShouldPersistTaps="handled">

            {/* ── QUESTION TAB ── */}
            {studyTab === 'question' && (
              <View style={g.tabContent}>
                <View style={[g.questionSlab, { borderColor: qTrack.color + '30' }]}>
                  <Text style={[g.questionSlabLabel, { color: qTrack.color }]}>QUESTION</Text>
                  <Text style={g.questionSlabText}>{activeQ.question}</Text>
                  {activeQ.why_it_matters && (
                    <View style={g.whyStrip}>
                      <Text style={g.whyStripLabel}>WHY THIS MATTERS</Text>
                      <Text style={g.whyStripText}>{activeQ.why_it_matters}</Text>
                    </View>
                  )}
                </View>

                {/* Guru Answer */}
                <View style={[g.guruSlab, { borderColor: C.plasma + '30' }]}>
                  <View style={g.guruSlabHeader}>
                    <PulseDot color={C.plasma} size={6} />
                    <Text style={[g.guruSlabLabel, { color: C.plasma }]}>GURU ANSWER</Text>
                  </View>
                  <Text style={g.guruSlabText}>{activeQ.guru_answer}</Text>
                </View>

                {/* Probe questions — clickable */}
                {activeQ.probe_questions?.length > 0 && (
                  <View>
                    <Text style={[g.sectionLabel, { marginHorizontal: 0, marginBottom: 10 }]}>
                      PROBE QUESTIONS — tap to ask ORACLE
                    </Text>
                    {activeQ.probe_questions.map((q, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[g.probeItem, { borderColor: qTrack.color + '30' }]}
                        onPress={() => askAboutProbe(q)}
                        activeOpacity={0.75}
                      >
                        <View style={[g.probeGlyph, { borderColor: qTrack.color + '40' }]}>
                          <Text style={[g.probeGlyphText, { color: qTrack.color }]}>{i + 1}</Text>
                        </View>
                        <Text style={g.probeText}>{q}</Text>
                        <Text style={{ color: qTrack.color, fontSize: 16 }}>→</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* ── DEPTH TAB ── */}
            {studyTab === 'depth' && (
              <View style={g.tabContent}>
                {activeQ.foundational_answer && (
                  <View style={[g.depthCard, { borderLeftColor: C.tide }]}>
                    <Text style={[g.depthCardLabel, { color: C.tide }]}>◈ FOUNDATIONAL</Text>
                    <Text style={g.depthCardText}>{activeQ.foundational_answer}</Text>
                  </View>
                )}
                {activeQ.expert_nuance && (
                  <View style={[g.depthCard, { borderLeftColor: C.danger }]}>
                    <Text style={[g.depthCardLabel, { color: C.danger }]}>◉ EXPERT NUANCE</Text>
                    <Text style={g.depthCardText}>{activeQ.expert_nuance}</Text>
                  </View>
                )}
                {activeQ.common_misconception && (
                  <View style={[g.depthCard, { borderLeftColor: C.warn }]}>
                    <Text style={[g.depthCardLabel, { color: C.warn }]}>◐ MISCONCEPTION</Text>
                    <Text style={g.depthCardText}>{activeQ.common_misconception}</Text>
                  </View>
                )}
                {activeQ.anti_patterns?.map((a, i) => (
                  <View key={i} style={g.antiRow}>
                    <Text style={g.antiGlyph}>✗</Text>
                    <Text style={g.antiText}>{a}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* ── CONTEXT TAB ── */}
            {studyTab === 'context' && (
              <View style={g.tabContent}>
                {activeQ.real_world_example && (
                  <View style={g.contextCard}>
                    <Text style={g.contextLabel}>REAL WORLD</Text>
                    <Text style={g.contextText}>{activeQ.real_world_example}</Text>
                  </View>
                )}
                {activeQ.tools_and_papers && (
                  <View style={g.contextCard}>
                    <Text style={g.contextLabel}>TOOLS & PAPERS</Text>
                    <Text style={g.contextText}>{activeQ.tools_and_papers}</Text>
                  </View>
                )}
                {activeQ.tags?.length > 0 && (
                  <View style={g.tagWrap}>
                    {activeQ.tags.map((tag, i) => (
                      <View key={i} style={[g.tagPill, { borderColor: qTrack.color + '40' }]}>
                        <Text style={[g.tagPillText, { color: qTrack.color }]}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {activeQ.related_concepts?.length > 0 && (
                  <View>
                    <Text style={g.sectionLabel}>RELATED CONCEPTS</Text>
                    <View style={g.tagWrap}>
                      {activeQ.related_concepts.map((c, i) => (
                        <View key={i} style={[g.tagPill, { borderColor: C.pulse + '40' }]}>
                          <Text style={[g.tagPillText, { color: C.pulse }]}>{c}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ── ANSWER TAB ── */}
            {studyTab === 'answer' && (
              <View style={g.tabContent}>
                <Text style={g.answerPrompt}>
                  Respond as if in a senior engineering review. Show depth, cite trade-offs, surface failure modes.
                </Text>
                <TextInput
                  style={g.answerInput}
                  placeholder="Begin your answer..."
                  placeholderTextColor={C.muted}
                  value={answer}
                  onChangeText={setAnswer}
                  multiline
                  textAlignVertical="top"
                />
                {cooldown > 0 && (
                  <View style={g.cooldownBar}>
                    <PulseDot color={C.warn} size={6} />
                    <Text style={g.cooldownText}>Oracle cooldown: {cooldown}s</Text>
                  </View>
                )}
                <TouchableOpacity
                  style={[g.evalButton, (!answer.trim() || evaluating) && { opacity: 0.35 }]}
                  onPress={handleEvaluate}
                  disabled={!answer.trim() || evaluating}
                >
                  {evaluating
                    ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <ActivityIndicator color={C.void} size="small" />
                        <Text style={g.evalButtonText}>EVALUATING...</Text>
                      </View>
                    : <Text style={g.evalButtonText}>SUBMIT TO ORACLE</Text>
                  }
                </TouchableOpacity>
              </View>
            )}

            {/* ── EVAL TAB ── */}
            {studyTab === 'eval' && (
              <View style={g.tabContent}>
                {!evaluation ? (
                  <View style={g.evalEmpty}>
                    <Text style={g.evalEmptyGlyph}>◎</Text>
                    <Text style={g.evalEmptyText}>Answer the question{'\n'}then submit to Oracle</Text>
                    <TouchableOpacity onPress={() => setStudyTab('answer')}>
                      <Text style={{ color: qTrack.color, fontSize: 13, marginTop: 12 }}>→ Go to Answer</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    <View style={g.evalScoreRow}>
                      <ScoreRing score={evaluation.score} />
                      <View style={{ flex: 1, marginLeft: 16 }}>
                        <Text style={g.evalSignal}>{evaluation.signal}</Text>
                        <Text style={[g.evalMastery, { color: LEVELS.find(l => l.key === evaluation.mastery_level)?.color || C.text }]}>
                          {evaluation.mastery_level}
                        </Text>
                      </View>
                    </View>

                    {evaluation.strengths?.length > 0 && (
                      <View style={[g.evalSection, { borderColor: C.nova + '30' }]}>
                        <Text style={[g.evalSectionLabel, { color: C.nova }]}>CONFIRMED</Text>
                        {evaluation.strengths.map((s, i) => (
                          <View key={i} style={g.evalRow}>
                            <Text style={{ color: C.nova, marginRight: 8 }}>✓</Text>
                            <Text style={g.evalRowText}>{s}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {evaluation.gaps?.length > 0 && (
                      <View style={[g.evalSection, { borderColor: C.warn + '30' }]}>
                        <Text style={[g.evalSectionLabel, { color: C.warn }]}>GAPS DETECTED</Text>
                        {evaluation.gaps.map((gap, i) => (
                          <View key={i} style={g.evalRow}>
                            <Text style={{ color: C.warn, marginRight: 8 }}>△</Text>
                            <Text style={g.evalRowText}>{gap}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {evaluation.the_gap_to_guru && (
                      <View style={g.guruGapCard}>
                        <View style={g.guruGapHeader}>
                          <PulseDot color={C.plasma} size={5} />
                          <Text style={g.guruGapLabel}>THE GAP TO GURU</Text>
                        </View>
                        <Text style={g.guruGapText}>{evaluation.the_gap_to_guru}</Text>
                      </View>
                    )}

                    {/* CTA to Guru dialogue */}
                    {evaluation.socratic_probe && (
                      <TouchableOpacity
                        style={[g.guruCTABtn, { borderColor: C.plasma + '60' }]}
                        onPress={() => setStudyTab('guru')}
                      >
                        <PulseDot color={C.plasma} size={6} />
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={[g.guruCTALabel, { color: C.plasma }]}>⟠ ORACLE ASKS</Text>
                          <Text style={g.guruCTAText}>{evaluation.socratic_probe}</Text>
                        </View>
                        <Text style={{ color: C.plasma, fontSize: 16 }}>→</Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={g.retryBtn}
                      onPress={() => { setAnswer(''); setEvaluation(null); setGuruChat([]); setStudyTab('answer'); }}
                    >
                      <Text style={g.retryBtnText}>ATTEMPT AGAIN</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* ── GURU DIALOGUE TAB ── */}
            {studyTab === 'guru' && (
              <View style={g.tabContent}>
                <View style={g.guruDialogueHeader}>
                  <PulseDot color={C.plasma} size={8} />
                  <Text style={[g.guruDialogueTitle, { color: C.plasma }]}>⟠ ORACLE DIALOGUE</Text>
                </View>
                <Text style={g.guruDialogueSub}>
                  Push back. Argue your position. The Oracle responds Socratically — it never just gives answers.
                </Text>

                {/* Chat messages */}
                <ScrollView
                  ref={chatScrollRef}
                  style={g.chatScroll}
                  nestedScrollEnabled
                  onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
                >
                  {guruChat.length === 0 && !guruLoading && (
                    <View style={g.chatEmpty}>
                      <Text style={g.chatEmptyText}>
                        {evaluation
                          ? 'Oracle is waiting. Answer the probe above, or ask anything about this topic.'
                          : 'Submit your answer first to unlock Oracle dialogue, or tap a probe question above.'}
                      </Text>
                    </View>
                  )}
                  {guruChat.map(msg => {
                    const isGuru = msg.role === 'guru';
                    return (
                      <View key={msg.id} style={g.chatMsgRow}>
                        <Text style={[g.chatMsgLabel, { color: isGuru ? C.plasma : C.tide }]}>
                          {isGuru ? '⟠ ORACLE' : '▸ YOU'}
                        </Text>
                        <View style={[g.chatBubble, isGuru ? g.chatBubbleGuru : g.chatBubbleEngineer]}>
                          <Text style={g.chatBubbleText}>{msg.text}</Text>
                        </View>
                      </View>
                    );
                  })}
                  {guruLoading && (
                    <View style={g.chatMsgRow}>
                      <Text style={[g.chatMsgLabel, { color: C.plasma }]}>⟠ ORACLE</Text>
                      <ActivityIndicator size="small" color={C.plasma} style={{ marginLeft: 8 }} />
                    </View>
                  )}
                </ScrollView>

                {/* Quick probe buttons */}
                {activeQ.probe_questions?.length > 0 && guruChat.length === 0 && (
                  <View style={{ marginBottom: 10 }}>
                    <Text style={[g.sectionLabel, { marginBottom: 8 }]}>QUICK PROBES</Text>
                    {activeQ.probe_questions.map((p, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[g.quickProbeBtn, { borderColor: C.plasma + '40' }]}
                        onPress={() => sendToGuru(p)}
                        disabled={guruLoading}
                      >
                        <Text style={[g.quickProbeBtnText, { color: C.plasma }]}>{p}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Input */}
                <View style={g.chatInputRow}>
                  <TextInput
                    style={g.chatInput}
                    placeholder="Argue your point, ask why, push deeper..."
                    placeholderTextColor={C.muted}
                    value={guruInput}
                    onChangeText={setGuruInput}
                    multiline
                    maxLength={600}
                  />
                  <TouchableOpacity
                    style={[g.chatSendBtn, (!guruInput.trim() || guruLoading) && { opacity: 0.3 }]}
                    onPress={() => sendToGuru()}
                    disabled={!guruInput.trim() || guruLoading}
                  >
                    <Text style={g.chatSendBtnText}>↑</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════════
  // FORGE VIEW
  // ═══════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={g.safe}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>

        {/* Oracle header */}
        <Animated.View style={[g.oracleHeader, { opacity: forgeAnim }]}>
          <View style={g.oracleTitleRow}>
            <View style={g.oracleOrb}>
              <PulseDot color={C.plasma} size={10} />
            </View>
            <View>
              <Text style={g.oracleTitle}>ORACLE</Text>
              <Text style={g.oracleSub}>KESANDU · Knowledge Forge · Birth of a Guru</Text>
            </View>
          </View>
          <View style={g.oracleStats}>
            <Text style={g.oracleStatNum}>{library.length}</Text>
            <Text style={g.oracleStatLabel}>forged</Text>
          </View>
        </Animated.View>

        {/* Status strips */}
        {cooldown > 0 && (
          <View style={g.cooldownStrip}>
            <PulseDot color={C.warn} size={6} />
            <Text style={g.cooldownStripText}>
              Oracle cooldown: {cooldown}s · {bufferCount} questions buffered
            </Text>
          </View>
        )}
        {bufferCount > 0 && cooldown === 0 && (
          <View style={g.bufferStrip}>
            <Text style={g.bufferStripText}>◈ {bufferCount} questions pre-loaded · Instant forge available</Text>
          </View>
        )}

        {/* Guru intro */}
        <View style={[g.guruIntro, { borderColor: C.plasma + '30' }]}>
          <Text style={[g.guruIntroTitle, { color: C.plasma }]}>⟠ SOCRATIC MODE ACTIVE</Text>
          <Text style={g.guruIntroText}>
            Oracle never gives you the answer. It gives you the question that makes you discover it. Submit your answer, Oracle evaluates, then the real dialogue begins.
          </Text>
        </View>

        {/* Track selector */}
        <View style={g.section}>
          <Text style={g.sectionLabel}>TRACK</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {TRACKS.map(t => {
                const active = selectedTrack === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    style={[g.trackBtn, active && { backgroundColor: t.color + '20', borderColor: t.color }]}
                    onPress={() => setSelectedTrack(t.key)}
                  >
                    <Text style={[g.trackBtnIcon, { color: active ? t.color : C.muted }]}>{t.icon}</Text>
                    <Text style={[g.trackBtnText, { color: active ? t.color : C.sub }]}>{t.key}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        </View>

        {/* Level selector */}
        <View style={g.section}>
          <Text style={g.sectionLabel}>MASTERY LEVEL</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {LEVELS.map(l => {
              const active = selectedLevel === l.key;
              return (
                <TouchableOpacity
                  key={l.key}
                  style={[g.levelBtn, active && { backgroundColor: l.color + '18', borderColor: l.color }]}
                  onPress={() => setSelectedLevel(l.key)}
                >
                  <Text style={[g.levelBtnText, { color: active ? l.color : C.muted }]}>{l.key}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Type selector */}
        <View style={g.section}>
          <Text style={g.sectionLabel}>QUESTION TYPE</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {TYPES.map(t => {
              const active = selectedType === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  style={[g.typeBtn, active && { backgroundColor: trackInfo.color + '18', borderColor: trackInfo.color }]}
                  onPress={() => setSelectedType(t.key)}
                >
                  <Text style={[g.typeBtnGlyph, { color: active ? trackInfo.color : C.muted }]}>{t.glyph}</Text>
                  <Text style={[g.typeBtnText, { color: active ? trackInfo.color : C.sub }]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Forge button */}
        <Animated.View style={[g.forgeWrap, { opacity: glowAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) }]}>
          <TouchableOpacity
            style={[g.forgeBtn, { borderColor: trackInfo.color }]}
            onPress={handleForge}
            disabled={generating}
            activeOpacity={0.8}
          >
            {generating ? (
              <View style={{ alignItems: 'center' }}>
                <ActivityIndicator color={trackInfo.color} size="small" />
                <Text style={[g.forgeBtnText, { color: trackInfo.color, marginTop: 6 }]}>
                  {genStatus || 'ORACLE IS THINKING...'}
                </Text>
              </View>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Text style={[g.forgeBtnGlyph, { color: trackInfo.color }]}>◈</Text>
                <Text style={[g.forgeBtnText, { color: trackInfo.color }]}>FORGE QUESTION</Text>
                <Text style={g.forgeBtnSub}>{selectedLevel} · {selectedTrack} · {typeInfo.label}</Text>
                {qBuffer.count(selectedTrack, selectedLevel, selectedType) > 0 && (
                  <Text style={[g.forgeBtnSub, { color: C.nova, marginTop: 4 }]}>
                    ⚡ {qBuffer.count(selectedTrack, selectedLevel, selectedType)} instant
                  </Text>
                )}
              </View>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Error */}
        {genError !== '' && (
          <View style={g.errorCard}>
            <Text style={g.errorText}>{genError}</Text>
            {cooldown > 0 && (
              <Text style={[g.errorText, { marginTop: 6, color: C.warn }]}>Retry in {cooldown}s</Text>
            )}
          </View>
        )}

        {/* Latest forged question */}
        {generatedQ && (
          <Animated.View style={[g.forgedCard, {
            opacity: cardAnim,
            transform: [{ translateY: cardAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
            borderColor: (TRACKS.find(t => t.key === generatedQ.track)?.color || C.plasma) + '40',
          }]}>
            <View style={g.forgedCardHeader}>
              <TrackOrb track={generatedQ.track} size={32} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={g.forgedCardTrack}>{generatedQ.track}</Text>
                <Text style={g.forgedCardTitle}>{generatedQ.title}</Text>
              </View>
              <View style={[g.levelBadge, { backgroundColor: (LEVELS.find(l => l.key === generatedQ.level)?.color || C.warn) + '20' }]}>
                <Text style={[g.levelBadgeText, { color: LEVELS.find(l => l.key === generatedQ.level)?.color || C.warn }]}>
                  {generatedQ.level}
                </Text>
              </View>
            </View>

            <Text style={g.forgedCardQ} numberOfLines={3}>{generatedQ.question}</Text>

            {generatedQ.tags?.length > 0 && (
              <View style={g.tagWrap}>
                {generatedQ.tags.slice(0, 4).map((tag, i) => (
                  <View key={i} style={[g.tagPill, { borderColor: (TRACKS.find(t => t.key === generatedQ.track)?.color || C.plasma) + '30' }]}>
                    <Text style={[g.tagPillText, { color: TRACKS.find(t => t.key === generatedQ.track)?.color || C.plasma }]}>{tag}</Text>
                  </View>
                ))}
              </View>
            )}

            <TouchableOpacity
              style={[g.studyBtn, { borderColor: (TRACKS.find(t => t.key === generatedQ.track)?.color || C.plasma) + '60' }]}
              onPress={() => openQuestion(generatedQ)}
            >
              <Text style={[g.studyBtnText, { color: TRACKS.find(t => t.key === generatedQ.track)?.color || C.plasma }]}>
                ENTER THE FORGE →
              </Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Session library */}
        {library.length > 1 && (
          <View style={g.section}>
            <Text style={g.sectionLabel}>THIS SESSION — {library.length} QUESTIONS</Text>
            {library.map((q, i) => {
              const qt = TRACKS.find(t => t.key === q.track) || TRACKS[0];
              const ql = LEVELS.find(l => l.key === q.level) || LEVELS[1];
              return (
                <TouchableOpacity
                  key={q.id || i}
                  style={[g.libraryRow, { borderLeftColor: qt.color }]}
                  onPress={() => openQuestion(q)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
                      <Text style={[g.libraryTrack, { color: qt.color }]}>{qt.icon} {q.track}</Text>
                      <Text style={[g.libraryLevel, { color: ql.color }]}>{q.level}</Text>
                    </View>
                    <Text style={g.libraryTitle} numberOfLines={1}>{q.title}</Text>
                  </View>
                  <Text style={{ color: C.muted, fontSize: 16 }}>›</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const g = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.void },

  // Forge header
  oracleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  oracleTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  oracleOrb: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.plasma + '15', borderWidth: 1, borderColor: C.plasma + '40', alignItems: 'center', justifyContent: 'center' },
  oracleTitle: { fontSize: 20, fontWeight: '900', color: C.text, letterSpacing: 4 },
  oracleSub: { fontSize: 10, color: C.muted, fontWeight: '600', letterSpacing: 1, marginTop: 1 },
  oracleStats: { alignItems: 'center' },
  oracleStatNum: { fontSize: 22, fontWeight: '900', color: C.plasma },
  oracleStatLabel: { fontSize: 9, color: C.muted, fontWeight: '700', letterSpacing: 1 },

  cooldownStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 10, backgroundColor: C.warn + '12', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: C.warn + '25' },
  cooldownStripText: { fontSize: 12, color: C.warn, fontWeight: '700' },
  bufferStrip: { marginHorizontal: 20, marginTop: 10, backgroundColor: C.nova + '10', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: C.nova + '25', alignItems: 'center' },
  bufferStripText: { fontSize: 12, color: C.nova, fontWeight: '700' },

  guruIntro: { marginHorizontal: 20, marginTop: 14, backgroundColor: C.plasma + '08', borderRadius: 12, padding: 14, borderWidth: 1 },
  guruIntroTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 6 },
  guruIntroText: { fontSize: 12, color: C.sub, lineHeight: 18 },

  section: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: C.muted, letterSpacing: 2, marginBottom: 10 },

  trackBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 24, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  trackBtnIcon: { fontSize: 14 },
  trackBtnText: { fontSize: 12, fontWeight: '700' },

  levelBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: 'center' },
  levelBtnText: { fontSize: 11, fontWeight: '800' },

  typeBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface },
  typeBtnGlyph: { fontSize: 13, fontWeight: '900' },
  typeBtnText: { fontSize: 12, fontWeight: '700' },

  forgeWrap: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 4 },
  forgeBtn: { borderRadius: 16, borderWidth: 1.5, padding: 24, alignItems: 'center', backgroundColor: C.surface },
  forgeBtnGlyph: { fontSize: 28, marginBottom: 8 },
  forgeBtnText: { fontSize: 14, fontWeight: '900', letterSpacing: 3 },
  forgeBtnSub: { fontSize: 11, color: C.muted, marginTop: 6, fontWeight: '500' },

  errorCard: { marginHorizontal: 20, marginTop: 12, backgroundColor: C.danger + '15', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: C.danger + '30' },
  errorText: { fontSize: 13, color: C.danger, fontWeight: '500' },

  forgedCard: { marginHorizontal: 20, marginTop: 16, backgroundColor: C.elevated, borderRadius: 16, padding: 18, borderWidth: 1 },
  forgedCardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  forgedCardTrack: { fontSize: 10, fontWeight: '800', color: C.muted, letterSpacing: 1 },
  forgedCardTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 2 },
  levelBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  levelBadgeText: { fontSize: 11, fontWeight: '800' },
  forgedCardQ: { fontSize: 14, color: C.sub, lineHeight: 22, marginBottom: 12 },
  studyBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  studyBtnText: { fontSize: 13, fontWeight: '900', letterSpacing: 2 },

  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tagPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1, backgroundColor: C.surface },
  tagPillText: { fontSize: 11, fontWeight: '700' },

  libraryRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.border, borderLeftWidth: 3 },
  libraryTrack: { fontSize: 10, fontWeight: '800' },
  libraryLevel: { fontSize: 10, fontWeight: '700' },
  libraryTitle: { fontSize: 14, fontWeight: '700', color: C.text },

  // Study view
  studyHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  backOrb: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  backOrbText: { fontSize: 16, color: C.sub },
  studyTrackLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  studyTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 1 },
  levelOrb: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
  levelOrbText: { fontSize: 11, fontWeight: '800' },
  colorBar: { height: 2 },

  tabBarWrap: { borderBottomWidth: 1, borderBottomColor: C.border, backgroundColor: C.surface, maxHeight: 48 },
  tabBtn: { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnText: { fontSize: 12, fontWeight: '700', color: C.muted },
  tabContent: { padding: 16 },

  questionSlab: { backgroundColor: C.elevated, borderRadius: 14, padding: 18, borderWidth: 1, marginBottom: 14 },
  questionSlabLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 2, marginBottom: 8 },
  questionSlabText: { fontSize: 16, fontWeight: '700', color: C.text, lineHeight: 26 },
  whyStrip: { backgroundColor: C.surface, borderRadius: 10, padding: 12, marginTop: 14 },
  whyStripLabel: { fontSize: 9, fontWeight: '800', color: C.gold, letterSpacing: 2, marginBottom: 4 },
  whyStripText: { fontSize: 13, color: C.sub, lineHeight: 20 },

  guruSlab: { backgroundColor: C.plasma + '08', borderRadius: 14, padding: 16, borderWidth: 1, marginBottom: 14 },
  guruSlabHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  guruSlabLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 2 },
  guruSlabText: { fontSize: 14, color: C.sub, lineHeight: 23 },

  probeItem: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10, backgroundColor: C.surface, borderRadius: 10, padding: 12, borderWidth: 1 },
  probeGlyph: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.elevated },
  probeGlyphText: { fontSize: 11, fontWeight: '900' },
  probeText: { flex: 1, fontSize: 13, color: C.sub, lineHeight: 20 },

  depthCard: { backgroundColor: C.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border, borderLeftWidth: 3, marginBottom: 10 },
  depthCardLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 6 },
  depthCardText: { fontSize: 13, color: C.sub, lineHeight: 21 },
  antiRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: C.danger + '08', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.danger + '20' },
  antiGlyph: { color: C.danger, fontSize: 14, fontWeight: '900', marginTop: 1 },
  antiText: { flex: 1, fontSize: 13, color: C.sub, lineHeight: 20 },

  contextCard: { backgroundColor: C.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border, marginBottom: 12 },
  contextLabel: { fontSize: 9, fontWeight: '900', color: C.gold, letterSpacing: 2, marginBottom: 6 },
  contextText: { fontSize: 13, color: C.sub, lineHeight: 21 },

  answerPrompt: { fontSize: 12, color: C.muted, fontStyle: 'italic', marginBottom: 12, lineHeight: 18 },
  answerInput: { backgroundColor: C.elevated, borderRadius: 12, padding: 16, fontSize: 14, color: C.text, minHeight: 160, borderWidth: 1, borderColor: C.border, fontFamily: mono, lineHeight: 22, marginBottom: 14 },
  cooldownBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.warn + '10', borderRadius: 8, padding: 8, marginBottom: 10, borderWidth: 1, borderColor: C.warn + '20' },
  cooldownText: { fontSize: 11, color: C.warn, fontWeight: '700' },
  evalButton: { backgroundColor: C.plasma, borderRadius: 12, paddingVertical: 16, alignItems: 'center' },
  evalButtonText: { fontSize: 13, fontWeight: '900', color: C.void, letterSpacing: 3 },

  evalEmpty: { alignItems: 'center', paddingVertical: 50 },
  evalEmptyGlyph: { fontSize: 36, color: C.muted, marginBottom: 12 },
  evalEmptyText: { fontSize: 14, color: C.muted, textAlign: 'center', lineHeight: 22 },
  evalScoreRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.elevated, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: C.border, marginBottom: 14 },
  evalSignal: { fontSize: 22, fontWeight: '900', color: C.text, letterSpacing: 1 },
  evalMastery: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  evalSection: { backgroundColor: C.surface, borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 10 },
  evalSectionLabel: { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  evalRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  evalRowText: { flex: 1, fontSize: 13, color: C.sub, lineHeight: 20 },
  guruGapCard: { backgroundColor: C.plasma + '10', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: C.plasma + '30', marginBottom: 12 },
  guruGapHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  guruGapLabel: { fontSize: 9, fontWeight: '900', color: C.plasma, letterSpacing: 2 },
  guruGapText: { fontSize: 14, color: C.text, lineHeight: 23 },
  guruCTABtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.plasma + '08', borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 12 },
  guruCTALabel: { fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 4 },
  guruCTAText: { fontSize: 13, color: C.sub, lineHeight: 19, fontStyle: 'italic' },
  retryBtn: { backgroundColor: C.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  retryBtnText: { fontSize: 12, fontWeight: '900', color: C.muted, letterSpacing: 2 },

  // Guru dialogue
  guruDialogueHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  guruDialogueTitle: { fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  guruDialogueSub: { fontSize: 12, color: C.muted, lineHeight: 18, marginBottom: 14, fontStyle: 'italic' },
  chatScroll: { maxHeight: 300, marginBottom: 12 },
  chatEmpty: { padding: 20, alignItems: 'center' },
  chatEmptyText: { fontSize: 12, color: C.muted, textAlign: 'center', lineHeight: 20 },
  chatMsgRow: { marginBottom: 12 },
  chatMsgLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  chatBubble: { borderRadius: 12, padding: 12, maxWidth: '94%' },
  chatBubbleGuru: { backgroundColor: C.plasma + '10', borderWidth: 1, borderColor: C.plasma + '30', alignSelf: 'flex-start' },
  chatBubbleEngineer: { backgroundColor: C.tide + '10', borderWidth: 1, borderColor: C.tide + '30', alignSelf: 'flex-end' },
  chatBubbleText: { fontSize: 14, color: C.text, lineHeight: 22 },
  quickProbeBtn: { borderRadius: 10, padding: 12, borderWidth: 1, marginBottom: 8, backgroundColor: C.plasma + '06' },
  quickProbeBtnText: { fontSize: 13, lineHeight: 19 },
  chatInputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  chatInput: { flex: 1, backgroundColor: C.elevated, borderRadius: 12, padding: 12, fontSize: 13, color: C.text, fontFamily: mono, minHeight: 60, lineHeight: 20, borderWidth: 1, borderColor: C.border },
  chatSendBtn: { backgroundColor: C.plasma, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chatSendBtnText: { color: C.void, fontSize: 20, fontWeight: '900' },
});