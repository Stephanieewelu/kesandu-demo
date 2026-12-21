import React, { useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Platform, Animated,
} from 'react-native';
import { callGemini } from '../geminiClient';

// ── Design tokens ─────────────────────────────────────────────────────────────
const C = {
  void: '#04040A', deep: '#080810', surface: '#0F0F1C', elevated: '#16162A',
  border: '#252538', dim: '#32324E',
  text: '#EEEEFF', sub: '#8888AA', muted: '#44445A',
  plasma: '#A78BFA', tide: '#2DD4BF', ember: '#FB923C',
  nova: '#34D399', warn: '#FBBF24', danger: '#F87171', pulse: '#60A5FA',
};

const TRACK_META = {
  'AI Engineering':          { color: C.plasma, icon: '◈', abbr: 'AIE'  },
  'Data Engineering':        { color: C.tide,   icon: '◉', abbr: 'DE'   },
  'Forward Deployed Eng':    { color: C.ember,  icon: '◐', abbr: 'FDE'  },
};

// ════════════════════════════════════════════════════════════════════════════════
// PROJECT BANK — real, hireable, PhD-discussable
// ════════════════════════════════════════════════════════════════════════════════
const PROJECTS = [

  // ─────────────────────────────────────────────────
  // AI ENGINEERING
  // ─────────────────────────────────────────────────
  {
    id: 'aie-01',
    track: 'AI Engineering',
    tier: 'Portfolio',
    title: 'Production RAG System with Drift Detection',
    tagline: 'Build the retrieval layer, monitor it, and watch it degrade in real time.',
    why_hireable: 'Every AI team is building RAG. Most have no idea when it breaks. This project demonstrates you can build AND observe it — that combination is rare.',
    what_you_build: 'An end-to-end RAG pipeline (chunking → embedding → retrieval → generation) with a live monitoring dashboard that detects when semantic drift makes retrieval unreliable.',
    tech: ['Python', 'FAISS / Pinecone', 'LangChain', 'Evidently AI', 'FastAPI', 'Streamlit'],
    duration: '3–4 weeks',
    difficulty: 'Expert',
    phd_relevance: 'Directly relevant to responsible AI, evaluation methodology, and production ML systems research.',
    discussion_angles: [
      'How do you measure when a RAG system is producing wrong answers vs. when it just doesn\'t know?',
      'Chunk size and overlap dramatically affect recall — how did you determine yours?',
      'When retrieval returns semantically similar but factually wrong chunks, how do you detect it?',
      'How does your drift detector distinguish input drift from concept drift?',
    ],
    steps: [
      {
        title: 'Design the Ingestion Pipeline',
        detail: 'Load a real corpus (e.g. arXiv papers on transformers). Implement chunking strategies: fixed-size, sentence-boundary, and semantic. Compare retrieval quality across strategies using RAGAS recall metric.',
        key_insight: 'Chunking strategy is an architectural decision, not a hyperparameter. Wrong chunk boundaries destroy context.',
        code_hook: 'RecursiveCharacterTextSplitter vs. SemanticChunker — implement both and benchmark.',
      },
      {
        title: 'Build the Embedding Layer',
        detail: 'Embed chunks with sentence-transformers (all-mpnet-base-v2). Store in FAISS with metadata. Implement hybrid search: dense (semantic) + sparse (BM25) with RRF fusion.',
        key_insight: 'Dense search misses exact terminology. Sparse search misses synonyms. Hybrid finds both.',
        code_hook: 'Reciprocal Rank Fusion: rrf_score = Σ 1/(k + rank_i) where k=60.',
      },
      {
        title: 'Wire the Generation Layer',
        detail: 'Connect retrieval to an LLM with a structured prompt. Implement citation tracking — every claim in the output must link to a source chunk. Add confidence scoring via self-consistency sampling.',
        key_insight: 'Without citations, RAG is just hallucination with a bibliography.',
        code_hook: 'Self-consistency: sample N=5 completions, measure answer agreement as confidence proxy.',
      },
      {
        title: 'Build the Evaluation Suite',
        detail: 'Implement RAGAS metrics: faithfulness, answer relevancy, context precision, context recall. Create a golden dataset of 50 Q&A pairs. Run automated eval on every change.',
        key_insight: 'RAGAS faithfulness = fraction of answer claims supported by context. Score < 0.7 means your system is fabricating.',
        code_hook: 'Use GPT-4 as judge for faithfulness scoring (LLM-as-judge pattern).',
      },
      {
        title: 'Implement Drift Detection',
        detail: 'Track embedding distribution of incoming queries over time. Use MMD (Maximum Mean Discrepancy) to detect when query distribution shifts from training distribution. Alert when retrieval precision drops below threshold.',
        key_insight: 'Models trained on 2022 data receive 2024 queries. The distribution shift is silent and deadly.',
        code_hook: 'MMD²(P,Q) = E[k(x,x\')] - 2E[k(x,y)] + E[k(y,y\')] using RBF kernel.',
      },
      {
        title: 'Ship the Monitoring Dashboard',
        detail: 'Streamlit dashboard showing: retrieval latency p50/p95/p99, faithfulness scores over time, drift alerts, top failing query patterns, and a query debugger showing retrieved chunks.',
        key_insight: 'A RAG system without observability is a black box that breaks silently.',
        code_hook: 'Log every retrieval event: query, retrieved_chunks, generation, user_feedback to a SQLite store.',
      },
    ],
    architecture_diagram: 'Query → Hybrid Retrieval (Dense+Sparse) → Reranker → Context Assembly → LLM → Citation Check → Response\n                                                                      ↓\n                                               Monitoring: Faithfulness, Drift, Latency',
    papers: ['RAGAS: Automated Evaluation of RAG (2023)', 'Retrieval-Augmented Generation for NLP (Lewis 2020)', 'Hybrid Sparse-Dense Retrieval (Thakur 2021)'],
    interview_story: 'I built a RAG system that scored 94% on faithfulness but 71% on answer relevancy — meaning the system was truthful but not useful. That gap taught me that RAG quality is multi-dimensional and optimizing one metric can silently hurt another.',
  },

  {
    id: 'aie-02',
    track: 'AI Engineering',
    tier: 'Flagship',
    title: 'Multi-Agent Research Orchestrator',
    tagline: 'Build the coordination layer — the hardest part of agentic AI.',
    why_hireable: 'Single-agent systems hit a wall. Every serious AI product needs orchestration. This project proves you understand agent communication, state management, and failure recovery.',
    what_you_build: 'A multi-agent system where a Planner agent decomposes research tasks, spawns Researcher agents in parallel, a Critic agent evaluates quality, and a Synthesiser agent produces the final output — with full observability.',
    tech: ['Python', 'LangGraph', 'Redis (agent state)', 'FastAPI', 'Anthropic API', 'PostgreSQL'],
    duration: '4–5 weeks',
    difficulty: 'Expert',
    phd_relevance: 'Core to multi-agent systems research, LLM alignment in agentic contexts, and AI safety.',
    discussion_angles: [
      'How do you prevent agents from getting stuck in loops without hard-coding timeouts?',
      'The Planner assigns tasks — what happens when a Researcher reports back that the task is impossible?',
      'How do you handle partial failure: 3 of 5 researchers complete, 2 time out?',
      'What\'s your coordination protocol — blackboard, message-passing, or direct calls?',
    ],
    steps: [
      {
        title: 'Design the Agent Topology',
        detail: 'Define agent roles and communication contracts. Planner: decomposes a research question into N parallel sub-questions. Researcher: executes one sub-question using web search + RAG. Critic: evaluates each Researcher output against criteria. Synthesiser: merges outputs into a coherent report.',
        key_insight: 'Topology is architecture. Wrong topology = emergent deadlocks and contradictions you can\'t debug.',
        code_hook: 'Define each agent as a typed function: AgentInput → AgentOutput. Communication via Redis pub/sub.',
      },
      {
        title: 'Implement the Planner Agent',
        detail: 'Planner receives a complex question and uses chain-of-thought to decompose into atomic, answerable sub-questions. Outputs a directed acyclic graph of tasks with dependencies. Must detect and prevent circular dependencies.',
        key_insight: 'Task decomposition is the system\'s IQ. A poor planner creates redundant, conflicting sub-tasks.',
        code_hook: 'Represent task graph as JSON DAG. Use topological sort to determine execution order.',
      },
      {
        title: 'Build the Researcher Agent + Tool Use',
        detail: 'Each Researcher has tools: web_search (SerpAPI), read_url (Playwright), rag_query (your RAG system from AIE-01), calculator. Implement ReAct (Reason-Act-Observe) loop. Cap at 10 iterations with graceful degradation.',
        key_insight: 'Unbounded ReAct loops are a production disaster. Every agent needs a termination guarantee.',
        code_hook: 'ReAct step: thought = llm(prompt + history); action = parse_action(thought); obs = execute(action).',
      },
      {
        title: 'Build the Critic Agent',
        detail: 'Critic evaluates each Researcher output for: factual grounding (all claims cited), coverage (does it answer the sub-question?), and quality (is it coherent?). Returns a structured score + revision request if score < threshold.',
        key_insight: 'Without a Critic, multi-agent systems hallucinate confidently. The Critic is the conscience.',
        code_hook: 'Critic prompt: "You are a rigorous editor. Score 1-10 on [groundedness, coverage, coherence]. Return JSON."',
      },
      {
        title: 'Implement State Management & Recovery',
        detail: 'Store all agent state in Redis with TTL. Implement checkpoint/resume: if orchestrator crashes mid-run, it can recover from last checkpoint. Handle agent timeout: Planner re-assigns timed-out tasks.',
        key_insight: 'Production agents run for minutes to hours. State persistence is non-negotiable.',
        code_hook: 'Redis key: agent:{run_id}:{agent_id}:state → JSON blob. Checkpoint on every state transition.',
      },
      {
        title: 'Build Observability & the Trace Viewer',
        detail: 'Log every agent action, LLM call, tool invocation with timestamps and tokens used. Build a timeline UI showing agent interactions as a Gantt chart. Track: total run time, LLM cost, tool call counts, Critic rejection rate.',
        key_insight: 'You cannot improve what you cannot see. Traces are your debugger for non-deterministic systems.',
        code_hook: 'OpenTelemetry spans for every agent action. Jaeger or Langfuse for trace visualisation.',
      },
    ],
    architecture_diagram: 'User Query → Planner → Task DAG → [Researcher×N] → Critic → [Revision?] → Synthesiser → Report\n                                    ↑______________________________________|',
    papers: ['ReAct: Synergizing Reasoning and Acting in LLMs (Yao 2022)', 'LangGraph: Building Stateful Multi-Actor Applications (2024)', 'Communicative Agents for Software Development (Qian 2023)'],
    interview_story: 'My Critic agent rejected 34% of Researcher outputs in the first version. Instead of lowering the threshold, I analysed the rejections and found Researchers were citing paywalled papers they\'d hallucinated. I added a URL validator as a mandatory first tool call — rejections dropped to 8%.',
  },

  {
    id: 'aie-03',
    track: 'AI Engineering',
    tier: 'Research',
    title: 'LLM Evaluation Framework from First Principles',
    tagline: 'Don\'t use benchmarks. Build them. Understand what you\'re actually measuring.',
    why_hireable: 'Every company claims their model is "evaluated" but no one knows what that means. If you can build evaluation infrastructure, you are the most valuable person in the room.',
    what_you_build: 'A custom evaluation framework for a specific domain (e.g. medical triage or legal reasoning), with automated LLM-as-judge, adversarial test case generation, and a capability regression dashboard.',
    tech: ['Python', 'Anthropic API', 'OpenAI API', 'Prometheus', 'Grafana', 'SQLite'],
    duration: '3–4 weeks',
    difficulty: 'Guru',
    phd_relevance: 'Directly relevant to PhD research in LLM evaluation, AI safety benchmarking, and responsible AI.',
    discussion_angles: [
      'Your eval uses LLM-as-judge — how do you measure the judge\'s reliability? How do you catch when the judge hallucinates?',
      'Goodhart\'s Law: once you publish your benchmark, models are optimised for it. How do you build an eval that resists gaming?',
      'How do you separate "model capability" from "prompt sensitivity" in your scores?',
      'What\'s the difference between evaluating for safety and evaluating for capability?',
    ],
    steps: [
      {
        title: 'Define the Evaluation Taxonomy',
        detail: 'Choose a domain (medical, legal, coding, or reasoning). Define capability dimensions: factual accuracy, reasoning depth, uncertainty calibration, refusal appropriateness, and consistency. Each dimension gets a rubric.',
        key_insight: 'Undefined evaluation = measuring vibes. A rubric forces you to be precise about what "good" means.',
        code_hook: 'Capability = TypedDict with fields: dimension, rubric, scoring_fn, weight.',
      },
      {
        title: 'Build the Test Case Generator',
        detail: 'Use an LLM to generate adversarial test cases for each capability dimension. For factual accuracy: generate questions with plausible wrong answers. For reasoning: generate multi-step problems where shortcuts fail.',
        key_insight: 'Human-written test cases test what humans think is hard. LLM-generated adversarials test actual model weaknesses.',
        code_hook: 'Adversarial prompt: "Generate 10 questions that test X where a smart but wrong model would score well."',
      },
      {
        title: 'Implement Multi-Model Evaluation',
        detail: 'Run your test suite against 3+ models (GPT-4o, Claude 3.5, Gemini 1.5). Implement the LLM-as-judge pattern with majority voting across 3 judge LLMs to reduce bias. Score each model on each capability dimension.',
        key_insight: 'Single-judge evaluation has bias baked in. The judge\'s training influences what it considers "good".',
        code_hook: 'Judge ensemble: score = majority_vote([judge1(q,a), judge2(q,a), judge3(q,a)]). Confidence = agreement rate.',
      },
      {
        title: 'Measure Calibration',
        detail: 'A well-calibrated model\'s confidence should match its accuracy. When a model says "I\'m 80% confident", it should be correct 80% of the time. Implement Expected Calibration Error (ECE) measurement.',
        key_insight: 'Uncalibrated models are more dangerous than dumb ones — they\'re confidently wrong.',
        code_hook: 'ECE = Σ_b (|B_b|/n) |acc(B_b) - conf(B_b)| where B_b are confidence buckets.',
      },
      {
        title: 'Build the Regression Dashboard',
        detail: 'Track model performance over time as you change your prompts, swap models, or update your system. Alert when any capability score drops > 5%. Show capability radar charts comparing models.',
        key_insight: 'Evals without tracking are autopsies. You need to catch regressions before users do.',
        code_hook: 'Prometheus metrics: eval_score{model, capability, version}. Grafana for radar charts.',
      },
      {
        title: 'Write the Findings Report',
        detail: 'Document: what you measured, what each model is good and bad at, where judges disagreed (and why), surprising findings, and what you would change about your eval design. This is your research output.',
        key_insight: 'The most important part of evaluation is documenting what you learned, not the scores.',
        code_hook: 'Structured findings: {model, strength, weakness, most_surprising_failure, confidence_in_eval}.',
      },
    ],
    architecture_diagram: 'Taxonomy → Test Generator → Test Cases → [Model×N] → LLM Judge Ensemble → Scores → Dashboard → Regression Alerts',
    papers: ['HELM: Holistic Evaluation of Language Models (Liang 2022)', 'Judging LLM-as-a-Judge (Zheng 2023)', 'Calibration of Large Language Models (Kadavath 2022)'],
    interview_story: 'My judge LLMs agreed with each other 78% of the time. On the 22% where they disagreed, I found the test cases were genuinely ambiguous — not model failures. That disagreement rate became my eval\'s confidence metric: if judges disagree > 30% on a test case, I flag it for human review.',
  },

  // ─────────────────────────────────────────────────
  // DATA ENGINEERING
  // ─────────────────────────────────────────────────
  {
    id: 'de-01',
    track: 'Data Engineering',
    tier: 'Portfolio',
    title: 'Streaming CDC Pipeline with Schema Evolution',
    tagline: 'Build the hardest part of data infrastructure: keeping two systems in sync without losing a byte.',
    why_hireable: 'Every company struggles with CDC. If you can explain exactly-once semantics, Debezium internals, and schema evolution strategies — you will be the most impressive candidate in the room.',
    what_you_build: 'A Change Data Capture pipeline from PostgreSQL to a data lake (Delta Lake), using Debezium + Kafka, with automatic schema evolution handling and a data quality contract enforcement layer.',
    tech: ['PostgreSQL', 'Debezium', 'Kafka', 'Apache Spark', 'Delta Lake', 'Great Expectations', 'Docker'],
    duration: '3–4 weeks',
    difficulty: 'Expert',
    phd_relevance: 'Relevant to distributed systems research, data provenance, and stream processing theory.',
    discussion_angles: [
      'Debezium uses the PostgreSQL WAL — what happens to your pipeline when WAL retention is too short and you fall behind?',
      'You chose at-least-once delivery. Describe a scenario where this causes a data quality issue and how your idempotency layer prevents it.',
      'A column is dropped from the source schema. What happens to your pipeline without schema evolution handling?',
      'How does Delta Lake\'s ACID guarantee work — what is it actually preventing?',
    ],
    steps: [
      {
        title: 'Set Up the Source Database with Realistic Load',
        detail: 'Create a PostgreSQL database simulating an e-commerce system (orders, customers, products). Enable WAL logical replication. Use pgbench + custom scripts to generate continuous INSERT/UPDATE/DELETE at 500 events/sec.',
        key_insight: 'CDC pipelines that only handle INSERTs are not CDC pipelines. DELETEs and UPDATEs are where real complexity lives.',
        code_hook: 'ALTER SYSTEM SET wal_level = logical; CREATE PUBLICATION my_pub FOR TABLE orders, customers;',
      },
      {
        title: 'Deploy Debezium and Understand the WAL',
        detail: 'Deploy Debezium PostgreSQL connector. Inspect the raw change events in Kafka — understand the before/after structure. Implement a dead letter queue for events that fail to parse.',
        key_insight: 'Debezium\'s before/after structure is everything. It gives you the full audit trail, not just the final state.',
        code_hook: '{"before": {"id": 1, "status": "pending"}, "after": {"id": 1, "status": "shipped"}, "op": "u"}',
      },
      {
        title: 'Implement Schema Evolution Handling',
        detail: 'Simulate a breaking schema change: add a NOT NULL column, rename a column, change a type. Your pipeline must not crash. Implement: backward compatible changes (pass through), breaking changes (alert + pause + manual approval).',
        key_insight: 'Schema evolution is the #1 cause of data pipeline outages. Most pipelines treat it as an edge case. It\'s not.',
        code_hook: 'Schema Registry: register schema v1, v2. Consumer: if schema_id != expected → route to evolution_handler.',
      },
      {
        title: 'Write to Delta Lake with ACID Guarantees',
        detail: 'Consume Kafka events with Spark Structured Streaming. Write to Delta Lake using MERGE (upsert) not append — so the lake reflects current state. Implement compaction and Z-ordering for query performance.',
        key_insight: 'Append-only lakes drift from source truth. MERGE keeps them in sync — at the cost of write amplification.',
        code_hook: 'deltaTable.alias("t").merge(source.alias("s"), "t.id = s.id").whenMatchedUpdateAll().whenNotMatchedInsertAll().execute()',
      },
      {
        title: 'Enforce Data Quality Contracts',
        detail: 'Define Great Expectations contracts for each table: no null IDs, order amounts > 0, timestamps in valid range. Run contracts on every micro-batch. Route failed records to quarantine table with failure reason.',
        key_insight: 'Garbage in, garbage out — but silently. Quality contracts make failures loud and traceable.',
        code_hook: 'expect_column_values_to_not_be_null("order_id"); expect_column_values_to_be_between("amount", 0, 1000000)',
      },
      {
        title: 'Build End-to-End Observability',
        detail: 'Track: events per second (Kafka consumer lag), schema change events, quality failures per table, end-to-end latency (WAL → Delta). Alert on: lag > 10K events, quality failure rate > 1%, latency > 30s.',
        key_insight: 'Kafka consumer lag is your heartbeat. Rising lag means your pipeline is falling behind — silently, until it\'s not.',
        code_hook: 'kafka_consumer_lag{topic, partition} metric. Alert: lag > 10000 for 5 minutes.',
      },
    ],
    architecture_diagram: 'PostgreSQL WAL → Debezium → Kafka → Schema Registry → Spark Structured Streaming → Quality Check → Delta Lake\n                                    ↓                                                       ↓\n                             Dead Letter Queue                                        Quarantine Table',
    papers: ['Delta Lake: High-Performance ACID Table Storage (Armbrust 2020)', 'Debezium: Change Data Capture (Ksqldb Docs)', 'Exactly-Once Semantics in Kafka (Narkhede 2017)'],
    interview_story: 'During load testing, my pipeline fell behind by 50K events when Spark had a GC pause. Recovery took 12 minutes and caused duplicate records in the lake. I implemented offset checkpointing every 1K events and tested recovery explicitly — now recovery from any lag state is deterministic and idempotent.',
  },

  {
    id: 'de-02',
    track: 'Data Engineering',
    tier: 'Portfolio',
    title: 'Self-Healing dbt Data Platform',
    tagline: 'Build a data transformation layer that tests itself, documents itself, and alerts before business finds the bug.',
    why_hireable: 'dbt is the lingua franca of modern data engineering. Knowing how to use it is table stakes. Understanding how to build observability, lineage, and anomaly detection on top of it is what separates mid from senior.',
    what_you_build: 'A dbt project on a real dataset (NYC taxi or GitHub archive) with full model documentation, automated anomaly detection using dbt-expectations, lineage visualisation, and a Slack-integrated alerting system.',
    tech: ['dbt', 'DuckDB / Snowflake', 'dbt-expectations', 'Elementary Data', 'Python', 'Airflow', 'Slack API'],
    duration: '2–3 weeks',
    difficulty: 'Practitioner',
    phd_relevance: 'Data provenance, data quality in ML pipelines, reproducible research infrastructure.',
    discussion_angles: [
      'What is the difference between dbt tests and data contracts? When would you use each?',
      'Your model takes 45 minutes to run. Walk me through how you would debug and optimise it.',
      'Explain the difference between ref() and source() in dbt — why does it matter for lineage?',
      'A business analyst says "the numbers changed yesterday." How do you use your platform to diagnose this?',
    ],
    steps: [
      {
        title: 'Design the Layered Architecture',
        detail: 'Implement the medallion architecture in dbt: staging (raw → typed, renamed), intermediate (joins, business logic), marts (aggregated, business-facing). Each layer has different materialisation strategies.',
        key_insight: 'The mart layer is what the business sees. All complexity belongs upstream. Marts should be clean, fast, obvious.',
        code_hook: 'staging: materialized=\'view\'. intermediate: materialized=\'ephemeral\'. marts: materialized=\'table\' with incremental strategy.',
      },
      {
        title: 'Build Comprehensive Tests',
        detail: 'Every model has: not_null + unique on primary keys, accepted_values for enums, relationships (foreign key integrity), and custom dbt-expectations tests: row count bounds, column value distributions, no anomalous spikes.',
        key_insight: 'Tests without thresholds are binary — pass/fail. Statistical tests catch drift before it becomes a failure.',
        code_hook: 'expect_column_quantile_values_to_be_between: column: trip_duration, quantile: 0.95, min: 600, max: 7200',
      },
      {
        title: 'Implement Incremental Models Correctly',
        detail: 'Build an incremental model for daily trip aggregations. Handle: late-arriving data (lookback window), duplicates (unique_key), and schema changes (on_schema_change: append_new_columns).',
        key_insight: 'Incremental models that don\'t handle late data silently miss records. Every data engineer has this bug in production.',
        code_hook: 'WHERE updated_at >= (SELECT MAX(updated_at) - interval \'3 days\' FROM {{ this }})',
      },
      {
        title: 'Add Automated Anomaly Detection',
        detail: 'Use Elementary Data to track historical metric distributions. Configure monitors: volume anomaly (> 2σ from rolling 14-day mean), freshness anomaly, null rate spike, distribution shift on key metrics.',
        key_insight: 'Manual monitoring is human-speed. Automated anomaly detection is the difference between proactive and reactive data teams.',
        code_hook: 'elementary: monitors: volume_anomaly: sensitivity: 3  null_count_anomaly: sensitivity: 2',
      },
      {
        title: 'Build the Lineage + Impact Analysis Tool',
        detail: 'Parse dbt\'s manifest.json to extract the full DAG. Build a Python tool that answers: "If I change model X, what downstream models and BI dashboards are affected?" Output as an impact report.',
        key_insight: 'Lineage without impact analysis is a map without roads. You need to know what breaks before you change anything.',
        code_hook: 'nx.DiGraph from manifest.json nodes/edges. impact_set = nx.descendants(G, changed_model_node)',
      },
      {
        title: 'Integrate Slack Alerting with Context',
        detail: 'When a test fails or anomaly is detected, Slack message must include: what failed, which models are downstream, who owns this model (from dbt meta), last known good run, and a one-click link to the failing rows.',
        key_insight: 'Alerts that just say "test failed" create alert fatigue. Alerts with context create immediate action.',
        code_hook: '{"text": f"🚨 {test} failed on {model}. Owner: {meta.owner}. {len(failures)} bad rows. Downstream: {downstream_models}"}',
      },
    ],
    architecture_diagram: 'Raw Data → dbt Staging → dbt Intermediate → dbt Marts → BI Tools\n                                                              ↓\n                              Elementary Monitors → Anomaly Detection → Slack Alerts',
    papers: ['The Data Engineering Lifecycle (Reis & Housley 2022)', 'Data Contracts (Chad Sanderson 2023)', 'Analytics Engineering with dbt (Dbt Labs)'],
    interview_story: 'My anomaly detector fired on a Saturday at 2am — revenue was down 40%. The Slack alert showed the exact upstream model, the owner, and that the cause was a timezone bug introduced in a Friday deploy. Root cause to fix took 12 minutes instead of 2 hours because the alert had all the context.',
  },

  {
    id: 'de-03',
    track: 'Data Engineering',
    tier: 'Research',
    title: 'Feature Store from Scratch',
    tagline: 'The infrastructure that makes ML reproducible. Build it and you\'ll understand why MLOps is hard.',
    why_hireable: 'Feature stores are the bridge between data engineering and ML. Engineers who understand both sides are extremely rare and extremely valuable.',
    what_you_build: 'A lightweight feature store with online (Redis) and offline (Parquet) stores, point-in-time correct feature serving for training, feature versioning, and a lineage tracker.',
    tech: ['Python', 'Redis', 'Apache Arrow / Parquet', 'FastAPI', 'SQLite (registry)', 'Great Expectations'],
    duration: '4–5 weeks',
    difficulty: 'Expert',
    phd_relevance: 'ML reproducibility research, data provenance, feature engineering at scale.',
    discussion_angles: [
      'Explain point-in-time correctness — why does training on future features cause a specific class of production failures?',
      'Your online store (Redis) and offline store (Parquet) are out of sync by 3 minutes. What ML outcomes does this affect?',
      'A data scientist changes a feature definition. How does your versioning system prevent breaking all existing models?',
      'How would you test that your feature store is not leaking target data into training features?',
    ],
    steps: [
      {
        title: 'Design the Feature Registry',
        detail: 'Build a SQLite-backed registry that stores: feature group definitions, schemas, owners, versions, and materialisation schedules. Every feature has a semantic version (major.minor.patch) with migration notes.',
        key_insight: 'The registry is the contract. Without it, features are undiscoverable and untrustworthy.',
        code_hook: 'FeatureDefinition(name, dtype, entity_keys, source_query, version, owner, freshness_sla)',
      },
      {
        title: 'Build Point-in-Time Correct Retrieval',
        detail: 'Implement as_of(entity_ids, timestamp) — retrieve the feature values as they existed AT that timestamp, not now. This prevents data leakage in training. Use event_time + created_time to reconstruct history.',
        key_insight: 'Training without point-in-time correct features is the #1 cause of models that work in training and fail in production.',
        code_hook: 'SELECT * FROM features WHERE entity_id = ? AND event_time <= ? ORDER BY event_time DESC LIMIT 1',
      },
      {
        title: 'Implement the Offline Store',
        detail: 'Materialise features to partitioned Parquet files (partitioned by date). Implement incremental materialisation (only recompute changed features). Expose a pandas-compatible API for data scientists.',
        key_insight: 'Parquet partition strategy determines query cost. Time-partition for temporal features, entity-partition for lookup features.',
        code_hook: 'feature_store.get_historical_features(entity_df=training_df, feature_list=["user:age", "user:spend_30d"])',
      },
      {
        title: 'Build the Online Store',
        detail: 'Materialise low-latency features to Redis using a streaming job (Kafka consumer). API: get_online_features(entity_ids, feature_names) → JSON response < 10ms. Implement cache warming on startup.',
        key_insight: 'Online serving latency is a product requirement, not an engineering nice-to-have. p99 > 50ms = user-facing failures.',
        code_hook: 'Redis key: feature:{feature_group}:{entity_id}. Value: serialised dict. TTL: feature.freshness_sla * 2.',
      },
      {
        title: 'Implement Feature Versioning + Migration',
        detail: 'When a feature definition changes, old models must keep working. Implement: version pinning (model declares feature version), automatic backfill when version increments, deprecation warnings for old versions.',
        key_insight: 'Features used by production models cannot change without a migration plan. Treat features like APIs — they have consumers.',
        code_hook: '@feature_group(version="2.0.0", migration_from="1.0.0", breaking_change=True)',
      },
      {
        title: 'Add Feature Monitoring',
        detail: 'Track feature distributions in both online and offline stores. Alert when: feature values drift from historical distribution, freshness SLA is violated, null rates increase, online/offline values diverge.',
        key_insight: 'Features degrade silently. A feature that was correct when the model trained may be wrong when it predicts.',
        code_hook: 'feature_health = {name: psi(current_distribution, baseline_distribution) for name in feature_registry}',
      },
    ],
    architecture_diagram: 'Raw Data → Feature Computation Jobs → Offline Store (Parquet) → Training\n                                              ↓\n                                     Online Store (Redis) → Inference API\n                                              ↓\n                                    Feature Registry (SQLite) → Versioning + Monitoring',
    papers: ['Feature Stores for ML (Feast Docs)', 'Michelangelo: Uber\'s ML Platform (Hermann 2017)', 'Rethinking Feature Stores (Lakshmanan 2021)'],
    interview_story: 'My first version had a subtle bug: training features were computed with data that included the test period. Models trained at 97% accuracy and deployed at 71%. The bug was invisible until I implemented strict point-in-time correctness and the training accuracy "dropped" to 74% — which was the real accuracy all along.',
  },

  // ─────────────────────────────────────────────────
  // FORWARD DEPLOYED ENGINEERING
  // ─────────────────────────────────────────────────
  {
    id: 'fde-01',
    track: 'Forward Deployed Eng',
    tier: 'Portfolio',
    title: 'AI-Powered Deployment Rollback Decision Engine',
    tagline: 'The FDE problem: a customer is bleeding, you have 15 minutes, and the data is ambiguous.',
    why_hireable: 'This project proves you can take a real operational problem, scope a solution under pressure, build it with AI, and demonstrate measurable value. This is the FDE interview in project form.',
    what_you_build: 'An AI system that monitors deployment metrics in real-time and produces a structured rollback recommendation with confidence score, supporting evidence, and risk assessment — in under 60 seconds.',
    tech: ['Python', 'FastAPI', 'Gemini API', 'Prometheus client', 'SQLite', 'Streamlit'],
    duration: '2–3 weeks',
    difficulty: 'Practitioner',
    phd_relevance: 'AI-assisted decision support, human-AI collaboration in high-stakes contexts.',
    discussion_angles: [
      'Your system recommends rollback with 72% confidence. The on-call engineer disagrees. Who wins — and how does your system handle this?',
      'How do you prevent alert fatigue? If your system fires on every deployment, engineers will ignore it.',
      'What signals did you choose and why? What did you deliberately exclude?',
      'A rollback itself can cause an outage. How does your system account for rollback risk?',
    ],
    steps: [
      {
        title: 'Define the Decision Framework',
        detail: 'Research what signals matter for rollback decisions: error rate delta, latency p99 change, throughput drop, CPU/memory anomaly, and business metrics (conversion rate, transaction volume). Define thresholds that trigger analysis.',
        key_insight: 'The hardest part of decision support is knowing what NOT to include. More signals = more noise.',
        code_hook: 'RollbackSignal(name, current, baseline, delta_pct, weight, direction) → weighted_urgency_score',
      },
      {
        title: 'Build the Metrics Ingestion Layer',
        detail: 'Create a mock Prometheus metrics server that simulates a deployment gone wrong (inject errors, latency spikes, throughput drops at configurable rates). Your engine subscribes and maintains a rolling 10-minute window.',
        key_insight: 'Simulating realistic incidents is harder than building the engine. Spend time here — it\'s what you demo.',
        code_hook: 'PromQL: rate(http_errors_total[5m]) / rate(http_requests_total[5m]) → error_rate. Compare vs baseline window.',
      },
      {
        title: 'Build the AI Analysis Engine',
        detail: 'Pass the metrics window to Gemini with a structured prompt: current vs baseline for all signals, deployment diff summary, and historical incident context. Ask for: rollback recommendation (yes/no/monitor), confidence (0-100), top 3 evidence items, risk assessment, and next action.',
        key_insight: 'The prompt is the product. Spend as much time on the prompt as on the code.',
        code_hook: '"You are a site reliability expert. A deployment occurred 8 minutes ago. Here are the metric changes: {metrics}. Deployment diff: {diff}. Recommend: rollback/monitor/no_action with reasoning."',
      },
      {
        title: 'Implement the Evidence Chain',
        detail: 'Every recommendation must show its working: which metrics drove the decision, what the historical baseline was, what similar past incidents looked like, and what the cost of being wrong in each direction is (false positive = unnecessary rollback, false negative = continued outage).',
        key_insight: 'Unexplained AI decisions are not trusted. Evidence chains turn a black box into a trusted advisor.',
        code_hook: 'decision.evidence = [Evidence(metric, value, baseline, delta, contribution_to_score)]',
      },
      {
        title: 'Add Feedback Loop + Learning',
        detail: 'After each incident, the on-call engineer records: what actually happened, was the recommendation correct, and what signals were misleading. Store in SQLite. Include recent feedback in future prompts as few-shot examples.',
        key_insight: 'A decision engine that doesn\'t learn from its mistakes is a liability. Feedback loops make it an asset.',
        code_hook: 'few_shot = db.get_recent_incidents(n=5, outcome="incorrect"). Include in prompt as "Past incidents where similar signals were misleading:"',
      },
      {
        title: 'Build the Incident Response Dashboard',
        detail: 'Streamlit dashboard: real-time metric graphs, recommendation panel with confidence bar, evidence list, one-click rollback trigger (with confirmation), incident history, and recommendation accuracy over time.',
        key_insight: 'Dashboard design is not cosmetic — the layout of information determines how fast engineers act.',
        code_hook: 'Decision panel layout: [RECOMMENDATION in large font] → [confidence bar] → [3 evidence items] → [ROLLBACK / MONITOR / DISMISS] buttons',
      },
    ],
    architecture_diagram: 'Prometheus Metrics → 10-min Rolling Window → Signal Extractor → Gemini Analysis → Decision + Evidence → Dashboard\n                                                                                                    ↓\n                                                                                          Feedback Store → Future Context',
    papers: ['SRE: How Google Runs Production Systems (Beyer 2016)', 'AI-Assisted Incident Management (PagerDuty Research 2023)', 'Decision Support Systems in High-Stakes Domains (Klein 2008)'],
    interview_story: 'In testing, my engine had 89% precision but 61% recall — it missed 39% of real incidents. When I analysed the misses, they were all incidents where only ONE signal spiked (not multiple). I added a single-signal alert at lower confidence threshold, and recall jumped to 84% with only a 3% precision drop. That trade-off conversation is what FDE interviews are about.',
  },

  {
    id: 'fde-02',
    track: 'Forward Deployed Eng',
    tier: 'Flagship',
    title: 'Zero-Trust Data Access Auditor for Enterprise AI',
    tagline: 'The unglamorous project that gets you hired: build the thing enterprises are terrified to deploy without.',
    why_hireable: 'Every enterprise deploying AI needs to answer: "Who accessed what data, when, and why?" This project shows you understand both the technical and compliance dimensions — rare in AI engineers.',
    what_you_build: 'A middleware layer that intercepts all AI model API calls in an enterprise environment, logs them with full context, enforces access policies, generates compliance reports, and provides an audit interface for security teams.',
    tech: ['Python', 'FastAPI', 'OpenTelemetry', 'PostgreSQL', 'Redis', 'Anthropic API', 'React (audit UI)'],
    duration: '4–5 weeks',
    difficulty: 'Expert',
    phd_relevance: 'AI governance, responsible AI deployment, privacy-preserving AI, and enterprise AI safety.',
    discussion_angles: [
      'How do you audit a prompt without storing sensitive data? What is your PII detection and redaction strategy?',
      'An employee uses the AI to query customer data they\'re not authorised to see — how does your system detect this?',
      'What is the difference between audit logging and monitoring? When does each apply?',
      'GDPR requires data minimisation — how do you reconcile this with audit log retention?',
    ],
    steps: [
      {
        title: 'Design the Access Control Model',
        detail: 'Define a policy model: User has roles → roles have permissions → permissions grant access to data domains → AI requests are tagged with data domains. Implement ABAC (Attribute-Based Access Control) not RBAC — more expressive for AI use cases.',
        key_insight: 'RBAC says "Sales can access customer data." ABAC says "Sales can access customer data IF the customer is in their territory AND it\'s business hours." AI needs ABAC.',
        code_hook: 'Policy(subject_attrs, resource_attrs, action, conditions) → allow/deny + reason',
      },
      {
        title: 'Build the Interception Proxy',
        detail: 'FastAPI proxy that sits between your application and the AI provider API. Every request passes through: PII detection (using a local model), policy evaluation, and enrichment (add user context, session ID, data domain tags).',
        key_insight: 'The proxy must add < 50ms latency. Above that, engineers route around it. Security that is bypassed is not security.',
        code_hook: '@app.post("/proxy/completions") → policy_check() → pii_scan() → forward_to_provider() → log_and_return()',
      },
      {
        title: 'Implement PII Detection and Redaction',
        detail: 'Use Microsoft Presidio (local, no data sent externally) to detect PII in prompts and responses. For logging: store redacted version. For policy: flag if prompt contains PII categories the user shouldn\'t be accessing.',
        key_insight: 'Storing full prompts is a GDPR liability. Redacting before storage means you can comply with deletion requests without destroying your audit trail.',
        code_hook: 'analyzer.analyze(text, entities=["PERSON", "EMAIL", "CREDIT_CARD", "NHS_NUMBER"]) → redacted_text',
      },
      {
        title: 'Build the Audit Log Store',
        detail: 'PostgreSQL with append-only audit log (no updates, no deletes — enforced at DB level). Schema: user_id, timestamp, request_hash, data_domains_accessed, policy_result, pii_detected, response_hash, session_id. Index for time-range and user queries.',
        key_insight: 'Append-only is not just a best practice — it\'s legally required in many jurisdictions. Mutable audit logs are legally worthless.',
        code_hook: 'CREATE TABLE audit_log (...) WITH (autovacuum_enabled = false); REVOKE UPDATE, DELETE ON audit_log FROM app_user;',
      },
      {
        title: 'Implement Anomaly Detection on Access Patterns',
        detail: 'Build a behaviour baseline per user: typical query volume, data domains accessed, time of day. Flag anomalies: 3x normal volume, new data domain access, access outside business hours, rapid sequential queries (scraping pattern).',
        key_insight: 'Malicious insiders don\'t set off explicit policy violations — they slowly probe boundaries. Behavioural anomalies catch them.',
        code_hook: 'z_score = (current_volume - rolling_mean) / rolling_std. Flag if z_score > 3.',
      },
      {
        title: 'Build the Compliance Report Generator',
        detail: 'Generate structured compliance reports for: GDPR Article 30 (record of processing), SOC2 audit trails, and internal security reviews. Reports are signed with a hash of all constituent log entries — tamper-evident.',
        key_insight: 'Compliance reports that auditors trust are signed and reproducible. A report you can\'t verify is worth nothing in a legal proceeding.',
        code_hook: 'report_hash = sha256(concat(sorted(audit_event_hashes))). Sign with private key. Verifiable with public key.',
      },
    ],
    architecture_diagram: 'App → Audit Proxy → [PII Detection, Policy Check, Enrichment] → AI Provider\n              ↓                                                              ↓\n         Audit Log DB ←──────────────────────────────────────────── Response Logging\n              ↓\n    Anomaly Detector → Security Alerts\n              ↓\n    Compliance Report Generator',
    papers: ['NIST AI RMF (2023)', 'GDPR Article 22 — Automated Decision-Making', 'Microsoft Presidio: PII Detection (2022)', 'Zero Trust Architecture (NIST SP 800-207)'],
    interview_story: 'During testing, I found that 23% of prompts contained what Presidio classified as PII, but only 4% were actually sensitive — the rest were job titles and company names. I built a confidence-weighted escalation: low-confidence detections were flagged but not blocked, allowing security review without blocking legitimate work. That nuance is what makes it production-ready.',
  },
];

// ── Mentor system prompt ──────────────────────────────────────────────────────
const MENTOR_SYSTEM = `You are a Staff Engineer who has worked at Google Brain, Palantir, and Anthropic. 
You are mentoring a talented AI/Data Engineer preparing for senior roles and PhD interviews.
Your guidance is technically precise, opinionated, and draws from real production experience.
You never give generic advice. Every response connects to the specific project, cites relevant concepts, and prepares the engineer to discuss this at a PhD or staff engineer interview level.
Respond in JSON only.`;

// ════════════════════════════════════════════════════════════════════════════════
export default function ProjectGalleryScreen({ userData, userProfile, onNavigate, callGemini }) {
  const [view, setView]             = useState('gallery');    // gallery | detail | discuss
  const [activeProject, setActive]  = useState(null);
  const [activeStep, setStep]       = useState(0);
  const [filterTrack, setFilter]    = useState('All');
  const [notes, setNotes]           = useState({});
  const [completed, setCompleted]   = useState({});
  const [aiGuidance, setGuidance]   = useState(null);
  const [aiLoading, setAiLoading]   = useState(false);
  const [discussQ, setDiscussQ]     = useState('');
  const [discussion, setDiscussion] = useState(null);
  const [discussing, setDiscussing] = useState(false);
  const [discussHistory, setHistory] = useState([]);

  const trackColor = (t) => TRACK_META[t]?.color || C.plasma;
  const trackIcon  = (t) => TRACK_META[t]?.icon  || '◈';

  const filtered = PROJECTS.filter(p =>
    filterTrack === 'All' || p.track === filterTrack
  );

  const doneCount = (p) =>
    p.steps.filter((_, i) => completed[`${p.id}-${i}`]).length;

  const toggleStep = (p, i) => {
    const key = `${p.id}-${i}`;
    setCompleted(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // ── AI step guidance ─────────────────────────────────────────────────────────
  const getGuidance = async (project, step) => {
    setAiLoading(true);
    setGuidance(null);
    try {
      const prompt = `Project: "${project.title}" (${project.track})
Step: "${step.title}" — ${step.detail}
Key insight the engineer must grasp: "${step.key_insight}"
Code hook they should implement: "${step.code_hook}"

Give concrete, production-level guidance for THIS step. Return JSON:
{
  "what_to_build": "Precise description of the artefact to produce in this step",
  "first_command": "The exact first bash/code command to run",
  "code_example": "20-30 lines of the most important code for this step — real, runnable",
  "pitfalls": ["specific pitfall 1 with consequence", "pitfall 2", "pitfall 3"],
  "how_to_test_it_works": "Exact test to verify this step is correct before moving on",
  "interview_soundbite": "One sentence that sounds brilliant when discussing this step in an interview"
}`;
      const raw = await askGemini(MENTOR_SYSTEM, prompt);
      setGuidance(JSON.parse(raw));
    } catch (e) {
      setGuidance({ what_to_build: 'Could not fetch guidance — check connection.', code_example: step.code_hook, pitfalls: [], how_to_test_it_works: '', interview_soundbite: step.key_insight, first_command: '' });
    } finally {
      setAiLoading(false);
    }
  };

  // ── Discussion mode ───────────────────────────────────────────────────────────
  const discuss = async () => {
    if (!discussQ.trim()) return;
    setDiscussing(true);
    const q = discussQ;
    setDiscussQ('');
    const newHistory = [...discussHistory, { role: 'engineer', text: q }];
    setHistory(newHistory);
    try {
      const historyText = newHistory.map(m => `${m.role === 'engineer' ? 'Engineer' : 'Mentor'}: ${m.text}`).join('\n');
      const prompt = `Project context: "${activeProject.title}" (${activeProject.track})
Project summary: ${activeProject.what_you_build}
Architecture: ${activeProject.architecture_diagram}

Conversation so far:
${historyText}

The engineer just asked: "${q}"

This could be asked in a PhD interview or senior engineering interview. Respond with depth.
Return JSON:
{
  "response": "Your detailed mentor response (200-400 words) — technically precise, opinionated, drawing from production experience",
  "follow_up": "The next question a PhD interviewer would ask after your response",
  "key_concept_to_master": "One concept the engineer should study to answer even better next time"
}`;
      const raw = await askGemini(MENTOR_SYSTEM, prompt);
      const parsed = JSON.parse(raw);
      setHistory(prev => [...prev, { role: 'mentor', ...parsed }]);
      setDiscussion(parsed);
    } catch (e) {
      const fallback = { response: 'Mentor is offline. Review the discussion angles in the project detail.', follow_up: '', key_concept_to_master: '' };
      setHistory(prev => [...prev, { role: 'mentor', ...fallback }]);
    } finally {
      setDiscussing(false);
    }
  };

  // ════════════════════════════════════════════════════════════════════════════════
  // DISCUSS VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'discuss' && activeProject) {
    const tc = trackColor(activeProject.track);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <View style={s.discussHeader}>
          <TouchableOpacity style={s.backBtn} onPress={() => setView('detail')}>
            <Text style={s.backBtnText}>← Back</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.discussTrack, { color: tc }]}>{trackIcon(activeProject.track)} {activeProject.track}</Text>
            <Text style={s.discussTitle} numberOfLines={1}>{activeProject.title}</Text>
          </View>
        </View>
        <View style={[s.colorBar, { backgroundColor: tc }]} />

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }}>
          {/* Discussion angles starter */}
          {discussHistory.length === 0 && (
            <View>
              <Text style={s.discussIntro}>
                You're in a PhD interview or staff engineer loop. Your interviewer knows this project deeply.
                Pick a question or ask your own.
              </Text>
              {activeProject.discussion_angles.map((q, i) => (
                <TouchableOpacity
                  key={i}
                  style={[s.starterQ, { borderColor: tc + '30' }]}
                  onPress={() => setDiscussQ(q)}
                >
                  <Text style={s.starterQNum}>{i + 1}</Text>
                  <Text style={s.starterQText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* History */}
          {discussHistory.map((msg, i) => (
            <View key={i} style={[
              s.msgBubble,
              msg.role === 'engineer' ? s.engineerBubble : [s.mentorBubble, { borderColor: tc + '30' }],
            ]}>
              <Text style={[s.msgRole, { color: msg.role === 'engineer' ? C.sub : tc }]}>
                {msg.role === 'engineer' ? 'YOU' : 'MENTOR'}
              </Text>
              <Text style={s.msgText}>{msg.response || msg.text}</Text>
              {msg.follow_up && (
                <View style={s.followUpStrip}>
                  <Text style={s.followUpLabel}>INTERVIEWER FOLLOWS UP →</Text>
                  <TouchableOpacity onPress={() => setDiscussQ(msg.follow_up)}>
                    <Text style={[s.followUpQ, { color: tc }]}>{msg.follow_up}</Text>
                  </TouchableOpacity>
                </View>
              )}
              {msg.key_concept_to_master && (
                <View style={s.conceptStrip}>
                  <Text style={s.conceptLabel}>STUDY THIS NEXT</Text>
                  <Text style={s.conceptText}>{msg.key_concept_to_master}</Text>
                </View>
              )}
            </View>
          ))}
          {discussing && (
            <View style={[s.mentorBubble, { alignItems: 'center', padding: 20 }]}>
              <ActivityIndicator color={tc} size="small" />
              <Text style={{ color: C.muted, marginTop: 8, fontSize: 12 }}>Mentor is formulating...</Text>
            </View>
          )}
          <View style={{ height: 20 }} />
        </ScrollView>

        <View style={s.discussInput}>
          <TextInput
            style={s.discussTextInput}
            placeholder="Ask anything about your project..."
            placeholderTextColor={C.muted}
            value={discussQ}
            onChangeText={setDiscussQ}
            multiline
          />
          <TouchableOpacity
            style={[s.discussSend, { backgroundColor: tc }, (!discussQ.trim() || discussing) && { opacity: 0.3 }]}
            onPress={discuss}
            disabled={!discussQ.trim() || discussing}
          >
            <Text style={s.discussSendText}>→</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // DETAIL VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  if (view === 'detail' && activeProject) {
    const p = activeProject;
    const tc = trackColor(p.track);
    const step = p.steps[activeStep];
    const stepKey = `${p.id}-${activeStep}`;
    const done = doneCount(p);
    const pct = Math.round((done / p.steps.length) * 100);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <View style={s.detailHeader}>
          <TouchableOpacity style={s.backBtn} onPress={() => { setView('gallery'); setGuidance(null); }}>
            <Text style={s.backBtnText}>← Gallery</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.detailTrack, { color: tc }]}>{trackIcon(p.track)} {p.track} · {p.tier}</Text>
            <Text style={s.detailTitle} numberOfLines={1}>{p.title}</Text>
          </View>
          <TouchableOpacity
            style={[s.discussBtn, { borderColor: tc + '50' }]}
            onPress={() => { setHistory([]); setView('discuss'); }}
          >
            <Text style={[s.discussBtnText, { color: tc }]}>Discuss →</Text>
          </TouchableOpacity>
        </View>
        <View style={[s.colorBar, { backgroundColor: tc }]} />

        {/* Progress */}
        <View style={s.progressRow}>
          <View style={s.progressBg}>
            <View style={[s.progressFill, { width: `${pct}%`, backgroundColor: tc }]} />
          </View>
          <Text style={s.progressLabel}>{pct}%</Text>
        </View>

        {/* Step dots */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingVertical: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16 }}>
            {p.steps.map((st, i) => {
              const isDone = completed[`${p.id}-${i}`];
              const isCur  = i === activeStep;
              return (
                <TouchableOpacity
                  key={i}
                  style={[s.stepDot,
                    isCur && { backgroundColor: tc, borderColor: tc },
                    isDone && { backgroundColor: C.nova + '30', borderColor: C.nova },
                  ]}
                  onPress={() => { setStep(i); setGuidance(null); }}
                >
                  <Text style={[s.stepDotText,
                    (isCur || isDone) && { color: isCur ? C.void : C.nova },
                  ]}>
                    {isDone ? '✓' : i + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
          {/* Step card */}
          <View style={[s.stepCard, { borderColor: tc + '30' }]}>
            <View style={s.stepCardHeader}>
              <Text style={[s.stepCardTitle, { color: tc }]}>{step.title}</Text>
              <TouchableOpacity onPress={() => toggleStep(p, activeStep)}>
                <Text style={{ fontSize: 20 }}>{completed[stepKey] ? '✓' : '○'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.stepCardDetail}>{step.detail}</Text>

            <View style={s.insightStrip}>
              <Text style={s.insightLabel}>KEY INSIGHT</Text>
              <Text style={s.insightText}>{step.key_insight}</Text>
            </View>
            <View style={s.codeHookStrip}>
              <Text style={s.codeHookLabel}>CODE HOOK</Text>
              <Text style={s.codeHookText}>{step.code_hook}</Text>
            </View>
          </View>

          {/* Notes */}
          <TextInput
            style={s.notesInput}
            placeholder="Your notes, decisions, what you discovered..."
            placeholderTextColor={C.muted}
            value={notes[stepKey] || ''}
            onChangeText={t => setNotes(prev => ({ ...prev, [stepKey]: t }))}
            multiline textAlignVertical="top"
          />

          {/* AI Guidance button */}
          <TouchableOpacity
            style={[s.guidanceBtn, { borderColor: tc + '40' }]}
            onPress={() => getGuidance(p, step)}
            disabled={aiLoading}
          >
            {aiLoading
              ? <ActivityIndicator color={tc} size="small" />
              : <Text style={[s.guidanceBtnText, { color: tc }]}>◈ GET STAFF ENGINEER GUIDANCE</Text>}
          </TouchableOpacity>

          {/* AI Guidance display */}
          {aiGuidance && (
            <View style={[s.guidanceBox, { borderColor: tc + '20' }]}>
              {aiGuidance.what_to_build && (
                <View style={s.guidanceSection}>
                  <Text style={[s.guidanceSectionLabel, { color: tc }]}>WHAT TO BUILD</Text>
                  <Text style={s.guidanceSectionText}>{aiGuidance.what_to_build}</Text>
                </View>
              )}
              {aiGuidance.first_command && (
                <View style={s.guidanceSection}>
                  <Text style={[s.guidanceSectionLabel, { color: tc }]}>FIRST COMMAND</Text>
                  <Text style={s.codeText}>{aiGuidance.first_command}</Text>
                </View>
              )}
              {aiGuidance.code_example && (
                <View style={s.guidanceSection}>
                  <Text style={[s.guidanceSectionLabel, { color: tc }]}>CODE EXAMPLE</Text>
                  <View style={s.codeBlock}>
                    <Text style={s.codeText}>{aiGuidance.code_example}</Text>
                  </View>
                </View>
              )}
              {aiGuidance.pitfalls?.length > 0 && (
                <View style={s.guidanceSection}>
                  <Text style={[s.guidanceSectionLabel, { color: C.danger }]}>PITFALLS</Text>
                  {aiGuidance.pitfalls.map((p, i) => (
                    <View key={i} style={s.pitfallRow}>
                      <Text style={{ color: C.danger }}>✗ </Text>
                      <Text style={s.pitfallText}>{p}</Text>
                    </View>
                  ))}
                </View>
              )}
              {aiGuidance.how_to_test_it_works && (
                <View style={s.guidanceSection}>
                  <Text style={[s.guidanceSectionLabel, { color: C.nova }]}>HOW TO TEST</Text>
                  <Text style={s.guidanceSectionText}>{aiGuidance.how_to_test_it_works}</Text>
                </View>
              )}
              {aiGuidance.interview_soundbite && (
                <View style={[s.soundbiteCard, { borderColor: tc + '40' }]}>
                  <Text style={[s.soundbiteLabel, { color: tc }]}>INTERVIEW SOUNDBITE</Text>
                  <Text style={s.soundbiteText}>"{aiGuidance.interview_soundbite}"</Text>
                </View>
              )}
            </View>
          )}

          {/* Nav */}
          <View style={s.navRow}>
            <TouchableOpacity
              style={[s.navBtn, activeStep === 0 && { opacity: 0.25 }]}
              onPress={() => { setStep(Math.max(0, activeStep - 1)); setGuidance(null); }}
              disabled={activeStep === 0}
            >
              <Text style={s.navBtnText}>← Prev</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.navBtn, s.navBtnNext, { backgroundColor: tc }, activeStep >= p.steps.length - 1 && { opacity: 0.25 }]}
              onPress={() => { setStep(Math.min(p.steps.length - 1, activeStep + 1)); setGuidance(null); }}
              disabled={activeStep >= p.steps.length - 1}
            >
              <Text style={[s.navBtnText, { color: C.void }]}>Next →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════════
  // GALLERY VIEW
  // ════════════════════════════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        {/* Header */}
        <View style={s.galleryHeader}>
          <View>
            <Text style={s.galleryTitle}>PROJECT FORGE</Text>
            <Text style={s.gallerySub}>6 projects · 3 tracks · Build a Guru portfolio</Text>
          </View>
          <View style={s.guruOrb}>
            <Text style={s.guruOrbText}>GURU</Text>
          </View>
        </View>

        {/* Track filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ paddingLeft: 16, paddingBottom: 16 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {['All', ...Object.keys(TRACK_META)].map(t => {
              const active = filterTrack === t;
              const color  = TRACK_META[t]?.color || C.text;
              return (
                <TouchableOpacity
                  key={t}
                  style={[s.filterChip, active && { backgroundColor: color + '20', borderColor: color }]}
                  onPress={() => setFilter(t)}
                >
                  {t !== 'All' && <Text style={{ fontSize: 12, marginRight: 5 }}>{TRACK_META[t].icon}</Text>}
                  <Text style={[s.filterChipText, active && { color, fontWeight: '800' }]}>{t}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Project cards */}
        {filtered.map(p => {
          const tc   = trackColor(p.track);
          const done = doneCount(p);
          const pct  = Math.round((done / p.steps.length) * 100);
          return (
            <TouchableOpacity
              key={p.id}
              style={[s.card, { borderLeftColor: tc, borderLeftWidth: 3 }]}
              onPress={() => { setActive(p); setStep(0); setGuidance(null); setView('detail'); }}
              activeOpacity={0.8}
            >
              <View style={s.cardTop}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginBottom: 6 }}>
                    <View style={[s.trackPill, { backgroundColor: tc + '18', borderColor: tc + '40' }]}>
                      <Text style={[s.trackPillText, { color: tc }]}>{trackIcon(p.track)} {p.track}</Text>
                    </View>
                    <View style={[s.tierPill, p.tier === 'Flagship' && { borderColor: C.warn + '40' }, p.tier === 'Research' && { borderColor: C.plasma + '40' }]}>
                      <Text style={[s.tierPillText, p.tier === 'Flagship' && { color: C.warn }, p.tier === 'Research' && { color: C.plasma }]}>
                        {p.tier}
                      </Text>
                    </View>
                    <Text style={s.durationText}>{p.duration}</Text>
                  </View>
                  <Text style={s.cardTitle}>{p.title}</Text>
                  <Text style={s.cardTagline}>{p.tagline}</Text>
                </View>
              </View>

              <Text style={s.cardWhy} numberOfLines={2}>{p.why_hireable}</Text>

              <View style={s.techWrap}>
                {p.tech.slice(0, 5).map((t, i) => (
                  <View key={i} style={s.techPill}>
                    <Text style={s.techPillText}>{t}</Text>
                  </View>
                ))}
              </View>

              {pct > 0 && (
                <View style={s.cardProgress}>
                  <View style={s.cardProgressBg}>
                    <View style={[s.cardProgressFill, { width: `${pct}%`, backgroundColor: tc }]} />
                  </View>
                  <Text style={[s.cardProgressLabel, { color: tc }]}>{pct}%</Text>
                </View>
              )}

              <View style={s.cardFooter}>
                <TouchableOpacity
                  style={[s.startBtn, { borderColor: tc + '50' }]}
                  onPress={() => { setActive(p); setStep(0); setGuidance(null); setView('detail'); }}
                >
                  <Text style={[s.startBtnText, { color: tc }]}>
                    {pct > 0 ? `CONTINUE · ${p.steps.length - done} steps left` : `START · ${p.steps.length} steps`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.discussCardBtn}
                  onPress={() => { setActive(p); setHistory([]); setView('discuss'); }}
                >
                  <Text style={s.discussCardBtnText}>DISCUSS</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  // Gallery
  galleryHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: C.border },
  galleryTitle:     { fontSize: 20, fontWeight: '900', color: C.text, letterSpacing: 3 },
  gallerySub:       { fontSize: 11, color: C.muted, marginTop: 3, fontWeight: '600' },
  guruOrb:          { backgroundColor: C.plasma + '15', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: C.plasma + '40' },
  guruOrbText:      { fontSize: 12, fontWeight: '900', color: C.plasma, letterSpacing: 2 },
  filterChip:       { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
  filterChipText:   { fontSize: 12, color: C.sub, fontWeight: '600' },

  // Cards
  card:             { backgroundColor: C.surface, borderRadius: 16, padding: 18, marginHorizontal: 16, marginBottom: 14, borderWidth: 1, borderColor: C.border },
  cardTop:          { marginBottom: 10 },
  trackPill:        { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20, borderWidth: 1 },
  trackPillText:    { fontSize: 10, fontWeight: '800' },
  tierPill:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: C.border, backgroundColor: C.elevated },
  tierPillText:     { fontSize: 10, fontWeight: '700', color: C.muted },
  durationText:     { fontSize: 10, color: C.muted, fontWeight: '600' },
  cardTitle:        { fontSize: 16, fontWeight: '800', color: C.text, lineHeight: 24, marginBottom: 4 },
  cardTagline:      { fontSize: 13, color: C.sub, fontStyle: 'italic', marginBottom: 10 },
  cardWhy:          { fontSize: 13, color: C.muted, lineHeight: 20, marginBottom: 12 },
  techWrap:         { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  techPill:         { backgroundColor: C.elevated, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: C.border },
  techPillText:     { fontSize: 10, color: C.muted, fontWeight: '600' },
  cardProgress:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardProgressBg:   { flex: 1, height: 3, backgroundColor: C.border, borderRadius: 2 },
  cardProgressFill: { height: 3, borderRadius: 2 },
  cardProgressLabel:{ fontSize: 11, fontWeight: '800' },
  cardFooter:       { flexDirection: 'row', gap: 10 },
  startBtn:         { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  startBtnText:     { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  discussCardBtn:   { paddingHorizontal: 16, borderRadius: 10, paddingVertical: 12, alignItems: 'center', backgroundColor: C.elevated, borderWidth: 1, borderColor: C.border },
  discussCardBtnText:{ fontSize: 12, fontWeight: '800', color: C.sub, letterSpacing: 1 },

  // Detail
  detailHeader:     { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: C.border, gap: 10 },
  backBtn:          { paddingHorizontal: 8, paddingVertical: 6 },
  backBtnText:      { fontSize: 13, color: C.sub, fontWeight: '700' },
  detailTrack:      { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  detailTitle:      { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 2 },
  discussBtn:       { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  discussBtnText:   { fontSize: 12, fontWeight: '800' },
  colorBar:         { height: 2 },
  progressRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8 },
  progressBg:       { flex: 1, height: 3, backgroundColor: C.border, borderRadius: 2 },
  progressFill:     { height: 3, borderRadius: 2 },
  progressLabel:    { fontSize: 11, color: C.muted, fontWeight: '700', width: 32 },
  stepDot:          { width: 34, height: 34, borderRadius: 17, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  stepDotText:      { fontSize: 12, fontWeight: '800', color: C.muted },

  // Step card
  stepCard:         { backgroundColor: C.elevated, borderRadius: 14, padding: 18, borderWidth: 1, marginBottom: 14 },
  stepCardHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  stepCardTitle:    { fontSize: 16, fontWeight: '800', flex: 1, lineHeight: 24 },
  stepCardDetail:   { fontSize: 14, color: C.sub, lineHeight: 23, marginBottom: 14 },
  insightStrip:     { backgroundColor: C.plasma + '08', borderRadius: 10, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: C.plasma + '20' },
  insightLabel:     { fontSize: 9, fontWeight: '900', color: C.plasma, letterSpacing: 2, marginBottom: 4 },
  insightText:      { fontSize: 13, color: C.text, lineHeight: 21 },
  codeHookStrip:    { backgroundColor: C.tide + '08', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: C.tide + '20' },
  codeHookLabel:    { fontSize: 9, fontWeight: '900', color: C.tide, letterSpacing: 2, marginBottom: 4 },
  codeHookText:     { fontSize: 12, color: C.sub, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 19 },

  // Notes
  notesInput:       { backgroundColor: C.elevated, borderRadius: 12, padding: 14, fontSize: 14, color: C.text, minHeight: 80, borderWidth: 1, borderColor: C.border, marginBottom: 14 },

  // AI Guidance
  guidanceBtn:      { borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 14, backgroundColor: C.surface },
  guidanceBtnText:  { fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  guidanceBox:      { backgroundColor: C.elevated, borderRadius: 14, padding: 16, borderWidth: 1, marginBottom: 16 },
  guidanceSection:  { marginBottom: 16 },
  guidanceSectionLabel:{ fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 6 },
  guidanceSectionText: { fontSize: 13, color: C.sub, lineHeight: 22 },
  codeBlock:        { backgroundColor: C.void, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: C.border },
  codeText:         { fontSize: 12, color: C.text, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', lineHeight: 19 },
  pitfallRow:       { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  pitfallText:      { flex: 1, fontSize: 13, color: C.sub, lineHeight: 20 },
  soundbiteCard:    { borderWidth: 1, borderRadius: 10, padding: 14, marginTop: 4 },
  soundbiteLabel:   { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 6 },
  soundbiteText:    { fontSize: 14, color: C.text, lineHeight: 23, fontStyle: 'italic' },

  // Nav
  navRow:           { flexDirection: 'row', gap: 12, marginTop: 8 },
  navBtn:           { flex: 1, backgroundColor: C.surface, borderRadius: 10, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: C.border },
  navBtnNext:       { flex: 2 },
  navBtnText:       { fontSize: 13, fontWeight: '700', color: C.sub },

  // Discuss view
  discussHeader:    { flexDirection: 'row', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: C.border, gap: 10 },
  discussTrack:     { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  discussTitle:     { fontSize: 15, fontWeight: '800', color: C.text, marginTop: 2 },
  discussIntro:     { fontSize: 13, color: C.muted, lineHeight: 21, marginBottom: 14, fontStyle: 'italic' },
  starterQ:         { backgroundColor: C.elevated, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  starterQNum:      { fontSize: 10, fontWeight: '900', color: C.muted, width: 16, marginTop: 2 },
  starterQText:     { flex: 1, fontSize: 14, color: C.sub, lineHeight: 22 },
  msgBubble:        { borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1 },
  engineerBubble:   { backgroundColor: C.surface, borderColor: C.border, marginLeft: 24 },
  mentorBubble:     { backgroundColor: C.elevated, marginRight: 24 },
  msgRole:          { fontSize: 9, fontWeight: '900', letterSpacing: 2, marginBottom: 8 },
  msgText:          { fontSize: 14, color: C.sub, lineHeight: 24 },
  followUpStrip:    { backgroundColor: C.void, borderRadius: 8, padding: 10, marginTop: 12 },
  followUpLabel:    { fontSize: 8, fontWeight: '900', color: C.muted, letterSpacing: 1, marginBottom: 4 },
  followUpQ:        { fontSize: 13, fontStyle: 'italic', lineHeight: 20 },
  conceptStrip:     { backgroundColor: C.nova + '08', borderRadius: 8, padding: 10, marginTop: 8, borderWidth: 1, borderColor: C.nova + '20' },
  conceptLabel:     { fontSize: 8, fontWeight: '900', color: C.nova, letterSpacing: 1, marginBottom: 3 },
  conceptText:      { fontSize: 12, color: C.sub, lineHeight: 19 },
  discussInput:     { flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: C.border },
  discussTextInput: { flex: 1, backgroundColor: C.elevated, borderRadius: 12, padding: 12, fontSize: 14, color: C.text, maxHeight: 100, borderWidth: 1, borderColor: C.border },
  discussSend:      { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  discussSendText:  { fontSize: 18, fontWeight: '900', color: C.void },
});