import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Platform,
  Dimensions, Animated, StatusBar,
} from 'react-native';

const { width } = Dimensions.get('window');

const C = {
  bg: '#030712',
  ink: '#0A1018',
  surface: '#0D1117',
  surfaceLight: '#161B22',
  surfaceElevated: '#1C2333',
  border: '#21262D',
  borderLight: '#30363D',
  text: '#E6EDF3',
  textSecondary: '#8B949E',
  textMuted: '#484F58',
  cyan: '#00D4FF',
  violet: '#A855F7',
  pink: '#EC4899',
  green: '#00FF88',
  blue: '#3B82F6',
  orange: '#F97316',
  yellow: '#FACC15',
  red: '#FF4757',
  teal: '#14B8A6',
  gold: '#EAB308',
  lime: '#84CC16',
};

const STAR_LABELS = {
  situation: {
    label: 'S — Situation',
    color: C.blue,
    icon: '◉',
    hint: 'Set the scene. What was the context, scale, and stakes?',
  },
  task: {
    label: 'T — Task',
    color: C.violet,
    icon: '◎',
    hint: 'What was YOUR specific responsibility or challenge?',
  },
  action: {
    label: 'A — Action',
    color: C.orange,
    icon: '◈',
    hint: 'What did YOU specifically do? Be precise about decisions.',
  },
  result: {
    label: 'R — Result',
    color: C.green,
    icon: '◆',
    hint: 'Measurable outcome. Quantify everything possible.',
  },
};

// ═══════════════════════════════════════════════════════════════
// QUESTION BANK — AI, Data, FDE, Behavioural
// ═══════════════════════════════════════════════════════════════

const QUESTIONS = [
  // ── AI ENGINEERING ─────────────────────────────────────────
  {
    id: 'ai1',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '🚀',
    title: 'Model Deployment & Reliability',
    difficulty: 'Senior',
    scenario: 'Production MLOps',
    question: 'Tell me about a time you deployed an ML model to production and had to ensure reliability at scale.',
    why: 'Tests whether you understand the gap between notebook and production — monitoring, drift, rollbacks, SLAs.',
    starGuide: {
      situation: 'Describe the model type, the scale (requests/day, latency SLA), and the business criticality.',
      task: 'What were you responsible for — full MLOps pipeline, just deployment, or monitoring?',
      action: 'Walk through: containerisation, versioning strategy, A/B or canary rollout, monitoring setup (data drift, prediction drift, latency), alerting, and rollback plan.',
      result: 'Uptime %, latency p99, drift detection catches, or avoided incidents. Ideally a number.',
    },
    probeQuestions: [
      'How did you detect model drift versus data pipeline issues?',
      'What triggered a rollback, and how long did it take?',
      'How did you version your features alongside the model?',
    ],
    redFlags: [
      'Conflates model accuracy with production reliability',
      'No mention of monitoring beyond basic error logging',
      'Cannot articulate training-serving skew',
    ],
    strongAnswer: 'Deployed a recommendation model serving 2M requests/day. Used SageMaker canary with 5% traffic split. Instrumented feature distributions with Evidently AI. Caught a 15% target distribution shift at week 3; rolled back in 8 minutes without customer impact.',
  },
  {
    id: 'ai2',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '🧠',
    title: 'LLM Integration & Prompt Engineering',
    difficulty: 'Mid',
    scenario: 'LLM in Production',
    question: 'Describe a project where you integrated an LLM into a product feature. What challenges did you face?',
    why: 'Reveals understanding of real pain points: latency, cost, hallucination, evaluation, prompt brittleness.',
    starGuide: {
      situation: 'Product context — internal tooling, customer-facing? What domain?',
      task: 'What feature did you own? What were the success criteria?',
      action: 'Cover: prompt iteration, evaluation harness, edge cases, cost/latency optimisation, output parsing, fallback strategy.',
      result: 'User adoption, task completion rate, latency/cost metrics, or reduction in manual work.',
    },
    probeQuestions: [
      'How did you evaluate prompt quality systematically — not just vibes?',
      'What was your strategy when the model hallucinated?',
      'How did you handle prompt injection or adversarial inputs?',
    ],
    redFlags: [
      'Evaluation is manual / ad hoc, no test suite',
      'No discussion of cost or latency trade-offs',
      'Treats LLM output as ground truth',
    ],
    strongAnswer: 'Built document extraction for legal SaaS. Created 200-case golden eval set. Iterated 12 prompt versions; F1 from 0.61 to 0.89. Added output schema validation and deterministic fallback. Reduced manual review time by 70%.',
  },
  {
    id: 'ai3',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '⚡',
    title: 'Inference Performance Optimisation',
    difficulty: 'Senior',
    scenario: 'Cost & Latency',
    question: 'Walk me through a time you significantly improved inference performance or cost of an AI system.',
    why: 'Tests practical knowledge of quantisation, batching, caching, and the engineering trade-offs.',
    starGuide: {
      situation: 'Baseline — latency, cost per request, throughput? What caused the problem?',
      task: 'Target — latency SLA breach, cost overrun, scaling event?',
      action: 'Techniques: quantisation (INT8/FP16), distillation, dynamic batching, caching, model pruning, inference engines (TensorRT, vLLM, ONNX).',
      result: 'Latency reduction %, cost reduction %, requests/second increase. Be specific.',
    },
    probeQuestions: [
      'What accuracy did you sacrifice and how did you decide that was acceptable?',
      'How did you profile to find the actual bottleneck?',
      'What was your rollback plan if the optimised model degraded?',
    ],
    redFlags: [
      'Jumped to solutions without profiling',
      'Cannot quantify accuracy/latency trade-off',
      'Only tried one technique',
    ],
    strongAnswer: 'Inference cost was \$40K/month growing 25% monthly. Profiled with Py-Spy — 60% time in tokenisation. Applied INT8 quantisation; 0.8% accuracy drop. Added semantic caching. Cost fell to \$11K/month, p95 latency from 2.1s to 340ms.',
  },
  {
    id: 'ai4',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '🔍',
    title: 'Debugging a Broken ML Pipeline',
    difficulty: 'Mid',
    scenario: 'Incident Response',
    question: 'Tell me about a time an ML model that had been working well suddenly started performing poorly in production.',
    why: 'Assesses debugging rigour, data intuition, and systematic thinking before reaching for retraining.',
    starGuide: {
      situation: 'The model, business context, and what "broke" — metrics dropped, complaints, monitoring alert?',
      task: 'Were you on-call, model owner, or brought in to help?',
      action: 'Debugging checklist: data pipeline first (schema drift, volume drop, upstream change), feature distributions, model predictions, external factors.',
      result: 'Root cause identified, time to resolution, impact mitigated.',
    },
    probeQuestions: [
      'How did you distinguish a data problem from a model problem?',
      'What monitoring would catch this earlier next time?',
      'Did you retrain, roll back, or fix the data — and why?',
    ],
    redFlags: [
      'First instinct was to retrain rather than investigate',
      'No systematic debugging approach',
      'No post-mortem or preventative action',
    ],
    strongAnswer: 'Fraud model AUC dropped from 0.94 to 0.81 overnight. Checked data pipeline first — upstream team silently changed categorical encoding. Fixed encoding; model recovered to 0.93 in 2 hours. Added schema contract tests and feature distribution alerts.',
  },
  {
    id: 'ai5',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '📏',
    title: 'Building an AI Evaluation Framework',
    difficulty: 'Senior',
    scenario: 'Eval & Quality',
    question: 'How have you built or improved a system for evaluating AI model quality beyond accuracy on a held-out test set?',
    why: 'Strong AI engineers know offline metrics are necessary but not sufficient. Tests evaluation maturity.',
    starGuide: {
      situation: 'The model and gap in current evaluation — why was existing approach insufficient?',
      task: 'What did you need to measure that you couldn\'t? Safety, coherence, business outcomes, edge cases?',
      action: 'Framework: human eval, LLM-as-judge, shadow testing, AB testing, domain metrics, golden datasets, regression suites.',
      result: 'Improved release confidence, caught regressions, or correlated offline metrics with business outcomes.',
    },
    probeQuestions: [
      'Cost/speed trade-off between human eval and automated eval?',
      'How did you prevent eval set from going stale or leaking into training?',
      'How did you get stakeholder buy-in for evaluation as a priority?',
    ],
    redFlags: [
      'Eval is just accuracy/loss on static test set',
      'No mechanism to detect eval-train contamination',
      'Cannot connect evaluation metrics to business metrics',
    ],
    strongAnswer: 'RAG system had 91% retrieval accuracy but 63% user satisfaction. Built three-tier eval: automated coherence checks (LLM-as-judge), 50-case human golden set weekly, shadow deployment logging. Discovered faithfulness was the real problem. After fixing grounding, satisfaction rose to 79%.',
  },
  {
    id: 'ai6',
    track: 'AI Engineering',
    trackColor: C.cyan,
    trackIcon: '⟠',
    icon: '🔗',
    title: 'RAG System Design & Iteration',
    difficulty: 'Senior',
    scenario: 'RAG Pipeline',
    question: 'Walk me through how you designed, evaluated, and iterated on a Retrieval-Augmented Generation system.',
    why: 'RAG is the most common LLM application pattern. Tests depth: chunking strategy, retrieval quality, faithfulness, and production hardening.',
    starGuide: {
      situation: 'What was the knowledge base (size, type), who were the users, and what quality bar was needed?',
      task: 'Were you responsible for the full pipeline or a specific stage (retrieval, generation, evaluation)?',
      action: 'Cover: document processing, chunking strategy, embedding model selection, hybrid search, reranking, prompt design for grounding, faithfulness evaluation, and iteration loop.',
      result: 'Retrieval accuracy, answer quality metrics, user satisfaction, or reduction in support tickets.',
    },
    probeQuestions: [
      'How did you decide on chunk size and overlap — what trade-offs did you consider?',
      'How did you measure faithfulness vs. retrieval quality separately?',
      'What happened when the retriever returned irrelevant results — how did the system handle it?',
    ],
    redFlags: [
      'Treats RAG as plug-and-play with no iteration',
      'No evaluation beyond "it looks good"',
      'Cannot separate retrieval failures from generation failures',
    ],
    strongAnswer: 'Built RAG for 50K internal docs. Started with naive chunking — retrieval precision was 0.62. Switched to semantic chunking + Cohere reranker — precision jumped to 0.84. Added faithfulness checks using LLM-as-judge (RAGAS framework). Final system: 91% retrieval precision, 87% faithfulness score, reduced support ticket volume by 35%.',
  },

  // ── DATA ENGINEERING ───────────────────────────────────────
  {
    id: 'de1',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '🏗️',
    title: 'Designing a Pipeline at Scale',
    difficulty: 'Senior',
    scenario: 'Pipeline Architecture',
    question: 'Tell me about the most complex data pipeline you\'ve designed and built from scratch.',
    why: 'Evaluates architectural thinking: ingestion, transformation, orchestration, failure handling, and scalability.',
    starGuide: {
      situation: 'Data sources, volume (GB/day, events/sec), downstream consumers — dashboards, ML models, APIs?',
      task: 'Full design, just implementation, or migration from existing system?',
      action: 'Source integration, ingestion strategy (batch/streaming/CDC), transformation layer, orchestration, storage, SLA guarantees.',
      result: 'Data freshness SLA met, pipeline reliability %, cost vs previous, business outcome enabled.',
    },
    probeQuestions: [
      'How did you handle schema evolution in upstream sources?',
      'What was your SLA and how did you design to meet it?',
      'What happens when one stage fails — how does the pipeline recover?',
    ],
    redFlags: [
      'No discussion of failure modes or idempotency',
      'Chose technology without explaining why',
      'SLA and monitoring as afterthought',
    ],
    strongAnswer: 'Built event-sourced pipeline for 3B events/day from 40 microservices. Kafka ingestion, Flink real-time aggregations (15-min SLA), dbt on Snowflake for daily ML feature tables. Idempotent writes via upsert keys. Dead-letter queues and PagerDuty alerting. Freshness SLA compliance: 99.2% over 12 months.',
  },
  {
    id: 'de2',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '💥',
    title: 'Production Data Incident',
    difficulty: 'Mid',
    scenario: 'Incident Response',
    question: 'Describe a time a data pipeline failure caused significant downstream impact.',
    why: 'Tests incident response quality, communication under pressure, and preventative design.',
    starGuide: {
      situation: 'What failed, what downstream systems were affected, business impact?',
      task: 'Were you on-call, pipeline owner, or called in?',
      action: 'Detection (monitoring or complaint?), triage, stakeholder communication, fix, interim mitigation.',
      result: 'Time to detection, time to resolution, impact scope. What you added to prevent recurrence.',
    },
    probeQuestions: [
      'How did you communicate to non-technical stakeholders during the incident?',
      'What would have caught this earlier in the pipeline?',
      'Did you have a data quality check that should have caught this?',
    ],
    redFlags: [
      'Detected by complaint, not monitoring',
      'No communication plan during incident',
      'Fixed bug but added no preventative measure',
    ],
    strongAnswer: 'Timezone normalisation bug corrupted 6 weeks of revenue attribution. Detected via data quality test comparing day-over-day aggregates — caught at day 1. Communicated to Finance within 30 minutes. Backfilled in 4 hours. Added 14 new dbt tests and reconciliation job.',
  },
  {
    id: 'de3',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '🔄',
    title: 'Legacy System Migration',
    difficulty: 'Senior',
    scenario: 'Migration',
    question: 'Walk me through a major data system migration you led or significantly contributed to.',
    why: 'Migrations reveal planning, risk management, stakeholder management, and execution under pressure.',
    starGuide: {
      situation: 'Legacy system, why it needed to change, risks — data loss, downtime, stakeholder dependency?',
      task: 'Technical execution, stakeholder management, target architecture selection?',
      action: 'Migration strategy (big bang vs parallel vs incremental), validation, cutover plan, rollback plan, communication.',
      result: 'Completion timeline, downtime, data fidelity, cost/performance improvement.',
    },
    probeQuestions: [
      'How did you validate new system produced identical outputs?',
      'What was your rollback plan and did you test it?',
      'How did you manage the dual-write period?',
    ],
    redFlags: [
      'Big-bang with no rollback plan',
      'No validation methodology',
      'Underestimated stakeholder dependencies',
    ],
    strongAnswer: 'Migrated 5TB warehouse from on-prem Teradata to BigQuery for 47 downstream consumers. Dual-write for 8 weeks. Automated reconciliation comparing row counts and aggregates daily. Parallel dashboards for 3 weeks before cutover. Zero downtime, 100% data fidelity, \$240K/year saving.',
  },
  {
    id: 'de4',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '⚡',
    title: 'Query & Pipeline Performance',
    difficulty: 'Mid',
    scenario: 'Performance',
    question: 'Tell me about a time you significantly improved the performance of a slow data pipeline or query.',
    why: 'Tests whether you profile before optimising and understand the underlying engine.',
    starGuide: {
      situation: 'Pipeline or query, how slow, impact — missed SLA, high cost, blocking downstream?',
      task: 'Asked to fix this or proactively identified?',
      action: 'Profiling (EXPLAIN, Spark UI), bottleneck identification, changes made, what you didn\'t change and why.',
      result: 'Runtime reduction %, cost reduction, SLA met.',
    },
    probeQuestions: [
      'How did you identify the bottleneck — what tooling?',
      'What did you try that didn\'t work?',
      'What maintenance burden did your optimisation add?',
    ],
    redFlags: [
      'Optimised without profiling',
      'Only one technique attempted',
      'Cannot explain WHY the optimisation worked',
    ],
    strongAnswer: 'Critical dbt model took 4.5 hours, \$800/run in BigQuery. Used INFORMATION_SCHEMA — 3.2TB scanned from missing partition filter. Added date partition pruning + clustering on account_id. Runtime to 18 minutes, cost to \$23/run. Added bytes-scanned budget check in CI.',
  },
  {
    id: 'de5',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '🏛️',
    title: 'Data Modelling Decision',
    difficulty: 'Senior',
    scenario: 'Data Modelling',
    question: 'Describe a complex data modelling decision you made. Why did you choose that approach over alternatives?',
    why: 'Distinguishes engineers who cargo-cult patterns from those who reason from first principles.',
    starGuide: {
      situation: 'Domain, access patterns, consumer types (BI, ML, API), constraints?',
      task: 'Greenfield or rethinking existing? Sole decision-maker or facilitating consensus?',
      action: 'Options considered (star schema, OBT, Data Vault, normalised, document), trade-offs, why you chose what you did.',
      result: 'Adoption, query performance, downstream ease-of-use. What you\'d do differently.',
    },
    probeQuestions: [
      'How did you handle tension between BI performance and ML feature requirements?',
      'What changed 6 months later that you didn\'t anticipate?',
      'How did you get alignment from all data consumers?',
    ],
    redFlags: [
      'Only knows one modelling paradigm',
      'Decision without understanding access patterns',
      'No consideration of downstream consumers',
    ],
    strongAnswer: 'Needed model supporting real-time fraud ML features and weekly BI for 200 analysts. Hybrid: normalised source layer, wide OBT feature store for ML refreshed hourly, Kimball star schema for BI. ML feature generation time dropped 4x vs querying normalised tables.',
  },
  {
    id: 'de6',
    track: 'Data Engineering',
    trackColor: C.green,
    trackIcon: '⬡',
    icon: '🌊',
    title: 'Streaming vs Batch Architecture',
    difficulty: 'Senior',
    scenario: 'Architecture Decision',
    question: 'Tell me about a time you had to decide between a streaming and batch architecture — or implement both. What drove the decision?',
    why: 'Tests understanding of the Lambda/Kappa debate, exactly-once semantics, and pragmatic trade-offs between freshness and complexity.',
    starGuide: {
      situation: 'What was the data freshness requirement? Who were the consumers? What was the existing architecture?',
      task: 'Were you making the architecture decision, implementing it, or migrating from one to the other?',
      action: 'How you evaluated: freshness requirements per consumer, operational complexity, cost, team skill set. What you chose and why. How you handled the dual path if you had both.',
      result: 'Freshness SLA met, operational burden, cost comparison, team velocity impact.',
    },
    probeQuestions: [
      'How did you handle exactly-once semantics in the streaming path?',
      'If you had both streaming and batch, how did you ensure consistency between them?',
      'What would make you switch from your current architecture?',
    ],
    redFlags: [
      'Defaulted to streaming without evaluating if batch was sufficient',
      'No discussion of operational complexity trade-offs',
      'Cannot explain exactly-once semantics',
    ],
    strongAnswer: 'Analytics needed 15-minute freshness but ML features needed sub-second for fraud detection. Implemented Kappa: Kafka + Flink for real-time fraud features, same Flink jobs backfill historical. BI got materialised views refreshed every 15min from the stream. Eliminated batch entirely — reduced infrastructure by 40% and removed the reconciliation headache.',
  },

  // ── FORWARD DEPLOYED ENGINEERING ────────────────────────────
  {
    id: 'fde1',
    track: 'Forward Deployed',
    trackColor: C.orange,
    trackIcon: '◈',
    icon: '🚢',
    title: 'Deploying at a Client Site',
    difficulty: 'Senior',
    scenario: 'Client Deployment',
    question: 'Tell me about a time you deployed a complex system at a client site where the environment was constrained or unfamiliar.',
    why: 'FDE core skill: shipping in environments you don\'t control. Tests adaptability, communication, and operational rigour under constraints.',
    starGuide: {
      situation: 'What was the client, what system were you deploying, and what constraints existed (network, compliance, legacy infra, on-prem)?',
      task: 'Were you the sole deployer, leading a team, or collaborating with client engineers?',
      action: 'How you discovered the constraints, adapted the architecture, communicated changes to stakeholders, tested in the constrained environment, and ensured operability post-handoff.',
      result: 'Deployment timeline, uptime post-deployment, client satisfaction, anything you\'d do differently.',
    },
    probeQuestions: [
      'How did you handle a constraint you only discovered during deployment?',
      'How did you ensure the client team could operate the system after you left?',
      'What was the most significant architectural compromise you made for the client environment?',
    ],
    redFlags: [
      'Treated client environment as identical to internal',
      'No handoff plan — left client dependent on you',
      'Cannot describe adapting to unexpected constraints',
    ],
    strongAnswer: 'Deployed an ML inference pipeline at a healthcare client with strict HIPAA requirements — no data could leave their VPC. Adapted our cloud-native architecture to run entirely on-prem K8s. Discovered their GPU drivers were 2 versions behind during setup — rebuilt containers for compatibility in 4 hours. Created runbooks for 15 common scenarios. System ran 99.7% uptime for 6 months with zero escalations back to us.',
  },
  {
    id: 'fde2',
    track: 'Forward Deployed',
    trackColor: C.orange,
    trackIcon: '◈',
    icon: '🔥',
    title: 'Customer Escalation Under Pressure',
    difficulty: 'Mid',
    scenario: 'Escalation Management',
    question: 'Describe a time a customer escalated a critical issue and you had to resolve it while maintaining the relationship.',
    why: 'FDEs are the face of the company. Tests technical debugging under relationship pressure, communication, and composure.',
    starGuide: {
      situation: 'What was the customer, the issue severity, and the business relationship at stake?',
      task: 'Were you the primary point of contact, or pulled in to help? What was expected of you specifically?',
      action: 'How you triaged technically while managing customer expectations. Communication cadence, interim mitigations, root cause analysis, and resolution.',
      result: 'Resolution time, customer retention/satisfaction, internal process improvements.',
    },
    probeQuestions: [
      'How did you manage customer expectations when you didn\'t yet know the root cause?',
      'What was the hardest part — the technical fix or the relationship management?',
      'How did you prevent this class of issue from recurring across all customers?',
    ],
    redFlags: [
      'Focused only on technical fix, ignored relationship',
      'Made promises before understanding the problem',
      'No systemic fix — just patched the one customer',
    ],
    strongAnswer: 'Enterprise client\'s real-time dashboard went stale during their board meeting. I joined their war room within 20 minutes, gave honest status updates every 30 min. Root cause: a CDC connector silently dropped events after a schema change. Fixed the connector, backfilled 6 hours of data. Shipped schema change detection alerting to all customers within a week. Client renewed their contract.',
  },
  {
    id: 'fde3',
    track: 'Forward Deployed',
    trackColor: C.orange,
    trackIcon: '◈',
    icon: '🏗️',
    title: 'Building a Custom Integration',
    difficulty: 'Senior',
    scenario: 'System Integration',
    question: 'Walk me through a time you built a custom integration between your product and a client\'s existing systems.',
    why: 'FDE differentiator: bridging your clean product with messy real-world systems. Tests pragmatism, error handling, and API design.',
    starGuide: {
      situation: 'What was your product, what was the client\'s system (legacy, API quality, data formats), and what was the integration goal?',
      task: 'Were you designing the integration pattern, implementing it, or both?',
      action: 'How you mapped data between systems, handled mismatches, designed for failure (retries, circuit breakers, dead-letter queues), tested, and documented.',
      result: 'Integration reliability, data consistency, maintenance burden, and whether the pattern was reusable for other clients.',
    },
    probeQuestions: [
      'How did you handle data format mismatches between the two systems?',
      'What happened when the client\'s API was unreliable — how did you design for that?',
      'How reusable was this integration for the next client with a similar system?',
    ],
    redFlags: [
      'Built a brittle point-to-point integration',
      'No error handling or retry logic',
      'Custom code that can\'t be reused or maintained',
    ],
    strongAnswer: 'Client had a 15-year-old SOAP API for their ERP with inconsistent XML schemas. Built an adapter layer with: XML→JSON normalisation, configurable field mapping, circuit breaker with exponential backoff, and a dead-letter queue for failed syncs. Processed 200K records/day at 99.4% success rate. Abstracted the adapter pattern — reused it for 3 more ERP integrations with config changes only.',
  },
  {
    id: 'fde4',
    track: 'Forward Deployed',
    trackColor: C.orange,
    trackIcon: '◈',
    icon: '📐',
    title: 'Scoping Work with Ambiguous Requirements',
    difficulty: 'Mid',
    scenario: 'Requirements Discovery',
    question: 'Tell me about a time a client came to you with a vague or contradictory set of requirements. How did you turn that into a deliverable?',
    why: 'FDEs must navigate ambiguity. Tests ability to extract real requirements, set expectations, and ship incrementally.',
    starGuide: {
      situation: 'Who was the client, what did they ask for, and what was ambiguous or contradictory?',
      task: 'Were you responsible for scoping, or also for delivery?',
      action: 'How you clarified requirements (discovery sessions, prototypes, design docs), how you managed scope creep, how you broke it into deliverable milestones.',
      result: 'Was the final deliverable what they actually needed? How close to the original timeline? Client satisfaction.',
    },
    probeQuestions: [
      'How did you distinguish what the client asked for from what they actually needed?',
      'At what point did you push back on scope — and how?',
      'How did you handle changing requirements mid-project?',
    ],
    redFlags: [
      'Took requirements at face value without discovery',
      'Scope crept continuously with no pushback',
      'Delivered what was asked instead of what was needed',
    ],
    strongAnswer: 'Client asked for a "real-time analytics dashboard" but couldn\'t define what "real-time" meant. Ran a 2-hour discovery session with 4 stakeholders — turned out 2 needed 15-min freshness, 1 needed sub-second for fraud, and 1 just needed daily reports. Scoped 3 phases: daily dashboards (week 1), streaming fraud alerts (week 3), 15-min analytics (week 5). Delivered all 3 on time; client said it was the best vendor experience they\'d had.',
  },
  {
    id: 'fde5',
    track: 'Forward Deployed',
    trackColor: C.orange,
    trackIcon: '◈',
    icon: '⚙️',
    title: 'Production Observability for Client Systems',
    difficulty: 'Senior',
    scenario: 'Observability & SRE',
    question: 'How have you set up monitoring and observability for a system running in a client\'s environment that you don\'t have direct access to?',
    why: 'FDEs must ensure systems work even when they can\'t SSH in. Tests remote operability thinking, proactive monitoring, and handoff quality.',
    starGuide: {
      situation: 'What system, what was the client\'s monitoring maturity, and what access constraints existed?',
      task: 'Were you building the observability stack from scratch, or integrating with their existing tools?',
      action: 'What you instrumented (metrics, logs, traces), how you exposed health signals externally, alerting design, runbook creation, and how you empowered the client\'s team to self-serve.',
      result: 'MTTR improvement, reduction in escalations back to your team, client team confidence.',
    },
    probeQuestions: [
      'How do you debug an issue when you can\'t access the client\'s environment?',
      'What was the most valuable single metric or alert you set up?',
      'How did you balance comprehensive monitoring with not overwhelming the client\'s ops team?',
    ],
    redFlags: [
      'No monitoring — relied on client to report issues',
      'Monitoring but no runbooks — client can\'t self-serve',
      'Alerting that\'s too noisy, leading to alert fatigue',
    ],
    strongAnswer: 'Deployed ML pipeline on client\'s air-gapped infra — we had zero remote access. Instrumented with OpenTelemetry: request latency histograms, prediction confidence distributions, data pipeline freshness gauges, and GPU memory utilisation. Built a health dashboard the client\'s NOC could read. Created 12 runbooks for common scenarios. Escalations to our team dropped from 8/week to 1/month within 3 months.',
  },

  // ── BEHAVIOURAL / CROSS-CUTTING ────────────────────────────
  {
    id: 'bh1',
    track: 'Behavioural',
    trackColor: C.gold,
    trackIcon: '◉',
    icon: '🤝',
    title: 'Influencing Without Authority',
    difficulty: 'Senior',
    scenario: 'Leadership',
    question: 'Tell me about a time you drove a significant technical change that required persuading people who didn\'t report to you.',
    why: 'Senior IC and staff roles require lateral influence. Tests communication, political awareness, and consensus building.',
    starGuide: {
      situation: 'The change, the stakeholders, and why they initially resisted.',
      task: 'Just the proposal, or also driving adoption?',
      action: 'Understanding objections, gathering evidence, framing for different audiences, pilots/POCs, building a coalition.',
      result: 'Change adopted (or not, and what you learned), timeline, measurable impact.',
    },
    probeQuestions: [
      'What was the strongest objection and how did you address it?',
      'Was there anyone you couldn\'t convince — how did you handle that?',
      'What would you do differently to get buy-in faster?',
    ],
    redFlags: [
      'Bypassed resistant stakeholders',
      'Relied on authority rather than persuasion',
      'Cannot articulate the other party\'s legitimate concerns',
    ],
    strongAnswer: 'Proposed deprecating home-grown orchestrator for Airflow — three senior engineers resisted. Ran 2-week spike documenting their pain points and showing Airflow solved each one. Phased migration plan with rollback points. Two joined as co-owners. Completed in one quarter; on-call incidents down 60%.',
  },
  {
    id: 'bh2',
    track: 'Behavioural',
    trackColor: C.gold,
    trackIcon: '◉',
    icon: '⚖️',
    title: 'Technical Debt Trade-off',
    difficulty: 'Mid',
    scenario: 'Pragmatism',
    question: 'Describe a situation where you had to make a pragmatic trade-off between doing it "right" and shipping quickly.',
    why: 'Tests maturity — neither extreme is correct. Looking for deliberate trade-offs with eyes open.',
    starGuide: {
      situation: 'Business pressure, technical ideal, and the gap between them.',
      task: 'Your call, or did you need to escalate?',
      action: 'Assessing actual cost of the shortcut (probability, severity, cost to fix later). Documentation. What you shipped.',
      result: 'Did it cause problems? Did you pay it back? What did you learn?',
    },
    probeQuestions: [
      'How did you document the decision for the next engineer?',
      'Did the tech debt actually bite you later?',
      'When would you have refused the shortcut?',
    ],
    redFlags: [
      'Presents either extreme — never cuts corners or always ships fast',
      'No documentation or tracking of debt',
      'Cannot articulate when they\'d refuse a shortcut',
    ],
    strongAnswer: 'Needed feature in 5 days for major customer demo. Proper fix: 3-week refactor. Scoped a targeted hack — hardcoded config for that customer only — with JIRA ticket, 1-week deadline for proper fix, and EM sign-off. Shipped in 2 days. Cleaned up the following sprint.',
  },
  {
    id: 'bh3',
    track: 'Behavioural',
    trackColor: C.gold,
    trackIcon: '◉',
    icon: '🎓',
    title: 'Mentoring / Levelling Up a Teammate',
    difficulty: 'Senior',
    scenario: 'People Growth',
    question: 'Tell me about a time you helped a less experienced engineer grow significantly. What was your approach?',
    why: 'Tests ability to multiply impact through others — critical for senior+ roles.',
    starGuide: {
      situation: 'Who was the person, what was their level, and what was the growth gap?',
      task: 'Was this formal mentorship, informal coaching, or part of your team lead responsibilities?',
      action: 'How you diagnosed the gap, designed learning opportunities, gave feedback, and measured progress. Specific examples of teaching moments.',
      result: 'Did they level up? Promotion, increased scope, independence on previously-blocked tasks?',
    },
    probeQuestions: [
      'How did you balance doing it yourself faster vs. letting them struggle and learn?',
      'What feedback did you give that was hard to deliver?',
      'How do you know your mentorship actually caused the growth vs. they would have grown anyway?',
    ],
    redFlags: [
      'Mentorship was just code review',
      'Cannot give a specific example of growth',
      'Took over instead of coaching when things got hard',
    ],
    strongAnswer: 'Junior DE was afraid of production pipelines — only wanted to work on dev. Paired with them on 3 incident responses so they could see the debugging process. Gave them ownership of a non-critical pipeline with weekly check-ins. Within 4 months they were leading incident response independently and got promoted to mid-level.',
  },
];

const DIFFICULTY_CONFIG = {
  Mid: { color: C.yellow, bg: C.yellow + '12', border: C.yellow + '30' },
  Senior: { color: C.orange, bg: C.orange + '12', border: C.orange + '30' },
  Staff: { color: C.pink, bg: C.pink + '12', border: C.pink + '30' },
};

const TRACKS = [
  { id: 'All', label: 'All', icon: '◉', color: C.text },
  { id: 'AI Engineering', label: 'AI Eng', icon: '⟠', color: C.cyan },
  { id: 'Data Engineering', label: 'Data Eng', icon: '⬡', color: C.green },
  { id: 'Forward Deployed', label: 'FDE', icon: '◈', color: C.orange },
  { id: 'Behavioural', label: 'Behavioural', icon: '◉', color: C.gold },
];

// ═══════════════════════════════════════════════════════════════
// AI REVIEW (DEMO — sample response, no network call, no API key)
// ═══════════════════════════════════════════════════════════════
async function callGeminiInternal(prompt) {
  // Demo build: no network call and no API key. Returns a clearly labelled
  // sample feedback object in the same JSON shape the reviewer UI expects.
  console.log('[demo aiClient] study materials review — returning sample response (no network)');
  return JSON.stringify({
    _demo: '[DEMO SAMPLE RESPONSE — no network call was made]',
    overallScore: 78,
    starScores: { situation: 20, task: 19, action: 20, result: 19 },
    strengths: [
      'Sample strength: clear situation and task framing',
      'Sample strength: quantified result',
      'Sample strength: concise delivery',
    ],
    gaps: ['Sample gap: add more explicit trade-off reasoning'],
    redFlagHits: [],
    probeReadiness: 'Sample: this is placeholder feedback for the demo build — live evaluation is disabled.',
    improvedResult: 'Sample rewrite that adds measurable impact and clearer ownership.',
    nextSteps: 'Sample: practise two more STAR answers with quantified results.',
    verdict: 'Hire (sample)',
  });
}

// ═══════════════════════════════════════════════════════════════
// ANIMATED COMPONENTS
// ═══════════════════════════════════════════════════════════════

const PulsingDot = ({ color, size = 6 }) => {
  const pulse = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: pulse }} />;
};

const ScoreRing = ({ score, color, size = 100 }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: score, duration: 1000, useNativeDriver: false }).start();
  }, [score]);

  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{
        position: 'absolute', width: size, height: size, borderRadius: size / 2,
        borderWidth: 4, borderColor: C.border, opacity: 0.3,
      }} />
      <View style={{
        position: 'absolute', width: size, height: size, borderRadius: size / 2,
        borderWidth: 4, borderColor: color, borderTopColor: 'transparent',
        transform: [{ rotate: `${(score / 100) * 360}deg` }],
      }} />
      <Text style={{ fontSize: size * 0.32, fontWeight: '900', color: C.text }}>{score}</Text>
    </View>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════

const PracticeProblemsScreen = ({ onBack }) => {
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [activeTrack, setActiveTrack] = useState('All');
  const [activeTab, setActiveTab] = useState('guide');
  const [answers, setAnswers] = useState({ situation: '', task: '', action: '', result: '' });
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, [selectedQuestion]);

  const setAnswer = (key, val) => setAnswers(prev => ({ ...prev, [key]: val }));
  const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;
  const totalWords = Object.values(answers).reduce((sum, a) => sum + wordCount(a), 0);

  const filtered = activeTrack === 'All'
    ? QUESTIONS
    : QUESTIONS.filter(q => q.track === activeTrack);

  const trackCounts = TRACKS.reduce((acc, t) => {
    acc[t.id] = t.id === 'All' ? QUESTIONS.length : QUESTIONS.filter(q => q.track === t.id).length;
    return acc;
  }, {});

  // ── Submit for AI feedback ──
  const submitForFeedback = async () => {
    if (totalWords < 50 || loading) return;
    setLoading(true);
    setFeedback(null);

    const fullAnswer = `SITUATION: ${answers.situation}\nTASK: ${answers.task}\nACTION: ${answers.action}\nRESULT: ${answers.result}`;

    try {
      const prompt = `You are evaluating a STAR method answer for this ${selectedQuestion.track} interview question:
"${selectedQuestion.question}"

Track: ${selectedQuestion.track}
Difficulty: ${selectedQuestion.difficulty}
Scenario: ${selectedQuestion.scenario}

The candidate's answer:
${fullAnswer}

Known probe questions the interviewer might ask:
${selectedQuestion.probeQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Known red flags:
${selectedQuestion.redFlags.map(r => `- ${r}`).join('\n')}

Evaluate and respond ONLY with valid JSON:
{
  "overallScore": 0-100,
  "starScores": { "situation": 0-25, "task": 0-25, "action": 0-25, "result": 0-25 },
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "gaps": ["gap 1", "gap 2"],
  "redFlagHits": ["any red flags from the list above that this answer triggers"],
  "probeReadiness": "2-3 sentences on how well they pre-empted the probe questions",
  "improvedResult": "A rewritten Result section that is more quantified and impactful",
  "nextSteps": "1-2 sentences of specific practice advice",
  "verdict": "Strong Hire / Hire / Lean Hire / Lean No Hire / No Hire"
}`;
      const raw = await callGeminiInternal(prompt);
      const clean = raw.replace(/```json|```/g, '').trim();
      setFeedback(JSON.parse(clean));
      setActiveTab('feedback');
    } catch (e) {
      setFeedback({ error: 'Could not parse feedback. Please try again.' });
      setActiveTab('feedback');
    }
    setLoading(false);
  };

  // ═══════════════════════════════════════════════════════════
  // QUESTION DETAIL VIEW
  // ═══════════════════════════════════════════════════════════
  if (selectedQuestion) {
    const q = selectedQuestion;
    const diffCfg = DIFFICULTY_CONFIG[q.difficulty] || DIFFICULTY_CONFIG['Mid'];
    const allFilled = Object.values(answers).every(a => a.trim().length > 20);

    return (
      <SafeAreaView style={s.safe}>
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={[s.detailHeader, { borderBottomColor: q.trackColor + '20' }]}>
          <TouchableOpacity onPress={() => {
            setSelectedQuestion(null);
            setAnswers({ situation: '', task: '', action: '', result: '' });
            setFeedback(null);
            setActiveTab('guide');
          }} style={s.backBtn}>
            <Text style={[s.backIcon, { color: q.trackColor }]}>‹</Text>
            <Text style={[s.backText, { color: q.trackColor }]}>Bank</Text>
          </TouchableOpacity>

          <View style={s.detailHeaderInfo}>
            <View style={s.detailHeaderRow}>
              <Text style={[s.detailTrackLabel, { color: q.trackColor }]}>{q.trackIcon} {q.track}</Text>
              <View style={[s.diffBadge, { backgroundColor: diffCfg.bg, borderColor: diffCfg.border }]}>
                <Text style={[s.diffBadgeText, { color: diffCfg.color }]}>{q.difficulty}</Text>
              </View>
            </View>
            <Text style={s.detailTitle} numberOfLines={1}>{q.title}</Text>
            <Text style={s.detailScenario}>{q.scenario}</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={s.tabBar}>
          {[
            { key: 'guide', label: 'Guide', icon: '📋' },
            { key: 'answer', label: 'Answer', icon: '✍️' },
            { key: 'feedback', label: 'Feedback', icon: '📊' },
          ].map(tab => (
            <TouchableOpacity
              key={tab.key}
              style={[s.tab, activeTab === tab.key && { borderBottomColor: q.trackColor, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[s.tabLabel, activeTab === tab.key && { color: q.trackColor }]}>
                {tab.icon} {tab.label}
              </Text>
              {tab.key === 'feedback' && feedback && !feedback.error && (
                <View style={[s.tabDot, { backgroundColor: feedback.overallScore >= 70 ? C.green : C.yellow }]} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

            {/* ── GUIDE TAB ── */}
            {activeTab === 'guide' && (
              <View>
                {/* Question */}
                <View style={[s.questionCard, { borderColor: q.trackColor + '20' }]}>
                  <View style={[s.questionCardGlow, { backgroundColor: q.trackColor + '06' }]} />
                  <View style={s.questionCardBadge}>
                    <PulsingDot color={q.trackColor} />
                    <Text style={[s.questionCardBadgeText, { color: q.trackColor }]}>INTERVIEW QUESTION</Text>
                  </View>
                  <Text style={s.questionCardText}>"{q.question}"</Text>
                </View>

                {/* Why */}
                <View style={[s.whyCard, { borderLeftColor: C.gold }]}>
                  <Text style={s.whyLabel}>💡 WHY THEY ASK THIS</Text>
                  <Text style={s.whyText}>{q.why}</Text>
                </View>

                {/* STAR Guide */}
                <View style={s.sectionHeader}>
                  <View style={[s.sectionDot, { backgroundColor: q.trackColor }]} />
                  <Text style={s.sectionTitle}>STAR Framework Guide</Text>
                </View>
                {Object.entries(q.starGuide).map(([key, text]) => {
                  const cfg = STAR_LABELS[key];
                  return (
                    <View key={key} style={[s.starCard, { borderLeftColor: cfg.color }]}>
                      <View style={s.starCardHeader}>
                        <Text style={[s.starCardIcon, { color: cfg.color }]}>{cfg.icon}</Text>
                        <Text style={[s.starCardLabel, { color: cfg.color }]}>{cfg.label}</Text>
                      </View>
                      <Text style={s.starCardHint}>{cfg.hint}</Text>
                      <Text style={s.starCardGuide}>{text}</Text>
                    </View>
                  );
                })}

                {/* Probe Questions */}
                <View style={s.sectionHeader}>
                  <View style={[s.sectionDot, { backgroundColor: C.blue }]} />
                  <Text style={s.sectionTitle}>Expect These Follow-ups</Text>
                </View>
                {q.probeQuestions.map((pq, i) => (
                  <View key={i} style={s.probeItem}>
                    <View style={[s.probeNum, { borderColor: C.blue + '40' }]}>
                      <Text style={[s.probeNumText, { color: C.blue }]}>?</Text>
                    </View>
                    <Text style={s.probeText}>{pq}</Text>
                  </View>
                ))}

                {/* Red Flags */}
                <View style={s.sectionHeader}>
                  <View style={[s.sectionDot, { backgroundColor: C.red }]} />
                  <Text style={s.sectionTitle}>Red Flags — Avoid These</Text>
                </View>
                {q.redFlags.map((rf, i) => (
                  <View key={i} style={s.redFlagItem}>
                    <Text style={s.redFlagIcon}>✗</Text>
                    <Text style={s.redFlagText}>{rf}</Text>
                  </View>
                ))}

                {/* Strong Example */}
                <View style={[s.strongCard, { borderColor: C.green + '25' }]}>
                  <View style={[s.strongCardGlow, { backgroundColor: C.green + '06' }]} />
                  <Text style={s.strongLabel}>💎 STRONG ANSWER EXAMPLE</Text>
                  <Text style={s.strongText}>{q.strongAnswer}</Text>
                </View>

                <TouchableOpacity style={[s.ctaButton, { backgroundColor: q.trackColor }]} onPress={() => setActiveTab('answer')}>
                  <Text style={s.ctaButtonText}>Start My Answer →</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* ── ANSWER TAB ── */}
            {activeTab === 'answer' && (
              <View>
                <Text style={s.answerQuestionMini}>"{q.question}"</Text>

                {Object.entries(STAR_LABELS).map(([key, cfg]) => {
                  const wc = wordCount(answers[key]);
                  const filled = answers[key].trim().length > 20;
                  return (
                    <View key={key} style={s.answerBlock}>
                      <View style={s.answerBlockHeader}>
                        <View style={s.answerBlockLabelRow}>
                          <Text style={[s.answerBlockIcon, { color: cfg.color }]}>{cfg.icon}</Text>
                          <Text style={[s.answerBlockLabel, { color: cfg.color }]}>{cfg.label}</Text>
                        </View>
                        <View style={s.answerWordCount}>
                          <Text style={[s.answerWordCountText, { color: wc > 30 ? C.green : wc > 10 ? C.yellow : C.textMuted }]}>{wc}w</Text>
                        </View>
                      </View>
                      <Text style={s.answerHint}>{cfg.hint}</Text>
                      <TextInput
                        style={[s.answerInput, {
                          borderColor: filled ? cfg.color + '40' : C.border,
                        }]}
                        placeholder={`Write your ${key}...`}
                        placeholderTextColor={C.textMuted}
                        value={answers[key]}
                        onChangeText={(v) => setAnswer(key, v)}
                        multiline
                        textAlignVertical="top"
                        autoCapitalize="sentences"
                        autoCorrect
                      />
                      {filled && (
                        <View style={[s.answerCheck, { backgroundColor: cfg.color + '15' }]}>
                          <Text style={[s.answerCheckText, { color: cfg.color }]}>✓ Looks good</Text>
                        </View>
                      )}
                    </View>
                  );
                })}

                {/* Word count summary */}
                <View style={s.wordSummary}>
                  <View style={s.wordSummaryLeft}>
                    <Text style={s.wordSummaryLabel}>Total words</Text>
                    <Text style={s.wordSummaryTarget}>Target: 150–350 words (~2–3 min spoken)</Text>
                  </View>
                  <Text style={[s.wordSummaryCount, {
                    color: totalWords >= 150 ? C.green : totalWords >= 80 ? C.yellow : C.textMuted
                  }]}>{totalWords}</Text>
                </View>

                {/* Progress bar */}
                <View style={s.wordProgressTrack}>
                  <View style={[s.wordProgressFill, {
                    width: `${Math.min(100, (totalWords / 300) * 100)}%`,
                    backgroundColor: totalWords >= 150 ? C.green : totalWords >= 80 ? C.yellow : C.textMuted,
                  }]} />
                  <View style={[s.wordProgressMarker, { left: '50%' }]} />
                  <View style={[s.wordProgressMarker, { left: '100%' }]} />
                </View>
                <View style={s.wordProgressLabels}>
                  <Text style={s.wordProgressLabel}>0</Text>
                  <Text style={s.wordProgressLabel}>150</Text>
                  <Text style={s.wordProgressLabel}>300+</Text>
                </View>

                <TouchableOpacity
                  style={[s.submitButton, { backgroundColor: q.trackColor, opacity: (!allFilled || loading) ? 0.35 : 1 }]}
                  onPress={submitForFeedback}
                  disabled={!allFilled || loading}
                >
                  {loading ? (
                    <View style={s.submitLoading}>
                      <ActivityIndicator color={C.bg} size="small" />
                      <Text style={s.submitButtonText}>Analyzing...</Text>
                    </View>
                  ) : (
                    <Text style={s.submitButtonText}>🤖 Get AI Feedback</Text>
                  )}
                </TouchableOpacity>

                {!allFilled && (
                  <Text style={s.submitHint}>Fill all 4 STAR sections (20+ characters each) to submit</Text>
                )}
              </View>
            )}

            {/* ── FEEDBACK TAB ── */}
            {activeTab === 'feedback' && (
              <View>
                {!feedback ? (
                  <View style={s.emptyFeedback}>
                    <Text style={s.emptyFeedbackIcon}>🤖</Text>
                    <Text style={s.emptyFeedbackTitle}>No feedback yet</Text>
                    <Text style={s.emptyFeedbackSub}>Write your STAR answer first, then submit for AI grading.</Text>
                    <TouchableOpacity style={[s.ctaButton, { backgroundColor: q.trackColor }]} onPress={() => setActiveTab('answer')}>
                      <Text style={s.ctaButtonText}>Go to Answer →</Text>
                    </TouchableOpacity>
                  </View>
                ) : feedback.error ? (
                  <View style={s.errorCard}>
                    <Text style={s.errorText}>{feedback.error}</Text>
                    <TouchableOpacity style={[s.ctaButton, { backgroundColor: C.orange }]} onPress={submitForFeedback}>
                      <Text style={s.ctaButtonText}>Retry</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View>
                    {/* Verdict Card */}
                    <View style={[s.verdictCard, {
                      borderColor: feedback.verdict?.includes('No') ? C.red + '30' :
                        feedback.verdict === 'Strong Hire' ? C.green + '40' :
                          feedback.verdict === 'Hire' ? C.green + '30' : C.yellow + '30',
                    }]}>
                      <ScoreRing
                        score={feedback.overallScore}
                        color={feedback.overallScore >= 80 ? C.green :
                          feedback.overallScore >= 60 ? C.yellow : C.red}
                      />
                      <Text style={[s.verdictLabel, {
                        color: feedback.verdict?.includes('No') ? C.red :
                          feedback.verdict?.includes('Strong') ? C.green :
                            feedback.verdict === 'Hire' ? C.green : C.yellow,
                      }]}>{feedback.verdict}</Text>
                      <Text style={s.verdictTrack}>{q.track} · {q.difficulty}</Text>
                    </View>

                    {/* STAR Breakdown */}
                    <View style={s.sectionHeader}>
                      <View style={[s.sectionDot, { backgroundColor: C.violet }]} />
                      <Text style={s.sectionTitle}>STAR Breakdown</Text>
                    </View>
                    <View style={s.starScoreGrid}>
                      {Object.entries(feedback.starScores || {}).map(([key, score]) => {
                        const cfg = STAR_LABELS[key];
                        const pct = (score / 25) * 100;
                        return (
                          <View key={key} style={s.starScoreCard}>
                            <Text style={[s.starScoreIcon, { color: cfg.color }]}>{cfg.icon}</Text>
                            <Text style={[s.starScoreLetter, { color: cfg.color }]}>
                              {key.charAt(0).toUpperCase()}
                            </Text>
                            <View style={s.starScoreBar}>
                              <View style={[s.starScoreBarFill, {
                                width: `${pct}%`,
                                backgroundColor: pct >= 80 ? C.green : pct >= 50 ? C.yellow : C.red,
                              }]} />
                            </View>
                            <Text style={s.starScoreNum}>{score}/25</Text>
                          </View>
                        );
                      })}
                    </View>

                    {/* Strengths */}
                    {feedback.strengths?.length > 0 && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.green }]}>
                        <Text style={[s.feedbackLabel, { color: C.green }]}>✓ STRENGTHS</Text>
                        {feedback.strengths.map((item, i) => (
                          <View key={i} style={s.feedbackItem}>
                            <Text style={[s.feedbackBullet, { color: C.green }]}>▸</Text>
                            <Text style={s.feedbackText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Gaps */}
                                        {/* Gaps */}
                    {feedback.gaps?.length > 0 && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.red }]}>
                        <Text style={[s.feedbackLabel, { color: C.red }]}>✗ GAPS TO ADDRESS</Text>
                        {feedback.gaps.map((item, i) => (
                          <View key={i} style={s.feedbackItem}>
                            <Text style={[s.feedbackBullet, { color: C.red }]}>▸</Text>
                            <Text style={s.feedbackText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Red Flag Hits */}
                    {feedback.redFlagHits?.length > 0 && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.pink }]}>
                        <Text style={[s.feedbackLabel, { color: C.pink }]}>🚩 RED FLAGS TRIGGERED</Text>
                        {feedback.redFlagHits.map((item, i) => (
                          <View key={i} style={s.feedbackItem}>
                            <Text style={[s.feedbackBullet, { color: C.pink }]}>▸</Text>
                            <Text style={s.feedbackText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Probe Readiness */}
                    {feedback.probeReadiness && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.blue }]}>
                        <Text style={[s.feedbackLabel, { color: C.blue }]}>? PROBE QUESTION READINESS</Text>
                        <Text style={s.feedbackBody}>{feedback.probeReadiness}</Text>
                      </View>
                    )}

                    {/* Improved Result */}
                    {feedback.improvedResult && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.gold }]}>
                        <Text style={[s.feedbackLabel, { color: C.gold }]}>💎 STRONGER RESULT SECTION</Text>
                        <Text style={s.feedbackBody}>{feedback.improvedResult}</Text>
                      </View>
                    )}

                    {/* Next Steps */}
                    {feedback.nextSteps && (
                      <View style={[s.feedbackSection, { borderLeftColor: C.violet }]}>
                        <Text style={[s.feedbackLabel, { color: C.violet }]}>🎯 NEXT STEPS</Text>
                        <Text style={s.feedbackBody}>{feedback.nextSteps}</Text>
                      </View>
                    )}

                    {/* Action Buttons */}
                    <View style={s.feedbackActions}>
                      <TouchableOpacity
                        style={[s.retryButton, { borderColor: q.trackColor + '40' }]}
                        onPress={() => {
                          setAnswers({ situation: '', task: '', action: '', result: '' });
                          setFeedback(null);
                          setActiveTab('answer');
                        }}
                      >
                        <Text style={[s.retryButtonText, { color: q.trackColor }]}>↻ Retry Answer</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[s.ctaButton, { backgroundColor: q.trackColor, flex: 1 }]}
                        onPress={() => {
                          setSelectedQuestion(null);
                          setAnswers({ situation: '', task: '', action: '', result: '' });
                          setFeedback(null);
                          setActiveTab('guide');
                        }}
                      >
                        <Text style={s.ctaButtonText}>Next Question →</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            <View style={{ height: 40 }} />
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // QUESTION BANK LIST VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>

          {/* Hero Header */}
          <View style={s.heroSection}>
            {onBack && (
              <TouchableOpacity onPress={onBack} style={{ marginBottom: 12 }}>
                <Text style={{ color: C.blue, fontSize: 14, fontWeight: '600' }}>← Back</Text>
              </TouchableOpacity>
            )}

            <View style={s.heroBadge}>
              <PulsingDot color={C.cyan} size={6} />
              <Text style={s.heroBadgeText}>INTERVIEW PREP</Text>
            </View>

            <Text style={s.heroTitle}>
              {'Interview\n'}
              <Text style={{ color: C.cyan }}>Question Bank</Text>
            </Text>

            <Text style={s.heroSubtitle}>
              Practice with the STAR method. Get AI-powered coaching on your responses.
            </Text>

            {/* Track Stats */}
            <View style={s.statsRow}>
              <View style={s.statItem}>
                <Text style={s.statNumber}>{QUESTIONS.length}</Text>
                <Text style={s.statLabel}>Questions</Text>
              </View>
              <View style={s.statDivider} />
              <View style={s.statItem}>
                <Text style={s.statNumber}>4</Text>
                <Text style={s.statLabel}>Tracks</Text>
              </View>
              <View style={s.statDivider} />
              <View style={s.statItem}>
                <Text style={s.statNumber}>AI</Text>
                <Text style={s.statLabel}>Graded</Text>
              </View>
            </View>
          </View>

          {/* Track Filter */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll} contentContainerStyle={s.filterContent}>
            {TRACKS.map(track => {
              const isActive = activeTrack === track.id;
              return (
                <TouchableOpacity
                  key={track.id}
                  style={[
                    s.filterChip,
                    isActive && { backgroundColor: track.color + '15', borderColor: track.color + '40' },
                  ]}
                  onPress={() => setActiveTrack(track.id)}
                >
                  <Text style={[s.filterChipIcon, isActive && { color: track.color }]}>{track.icon}</Text>
                  <Text style={[s.filterChipLabel, isActive && { color: track.color }]}>{track.label}</Text>
                  <View style={[s.filterChipCount, isActive && { backgroundColor: track.color + '20' }]}>
                    <Text style={[s.filterChipCountText, isActive && { color: track.color }]}>{trackCounts[track.id]}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Questions */}
          <Text style={s.listSectionTitle}>
            {activeTrack === 'All' ? 'All Questions' : activeTrack}
            <Text style={s.listSectionCount}> · {filtered.length}</Text>
          </Text>

          {filtered.map((q, index) => {
            const diffCfg = DIFFICULTY_CONFIG[q.difficulty] || DIFFICULTY_CONFIG['Mid'];
            return (
              <TouchableOpacity
                key={q.id}
                style={[s.questionListCard, { borderColor: q.trackColor + '12' }]}
                onPress={() => { setSelectedQuestion(q); setActiveTab('guide'); }}
                activeOpacity={0.8}
              >
                <View style={[s.questionListGlow, { backgroundColor: q.trackColor + '05' }]} />

                {/* Top Row */}
                <View style={s.questionListTop}>
                  <View style={[s.questionListIconBox, { backgroundColor: q.trackColor + '12', borderColor: q.trackColor + '25' }]}>
                    <Text style={s.questionListIcon}>{q.icon}</Text>
                  </View>
                  <View style={s.questionListBadges}>
                    <View style={[s.scenarioBadge, { backgroundColor: q.trackColor + '10', borderColor: q.trackColor + '25' }]}>
                      <Text style={[s.scenarioBadgeText, { color: q.trackColor }]}>{q.scenario}</Text>
                    </View>
                    <View style={[s.diffBadge, { backgroundColor: diffCfg.bg, borderColor: diffCfg.border }]}>
                      <Text style={[s.diffBadgeText, { color: diffCfg.color }]}>{q.difficulty}</Text>
                    </View>
                  </View>
                </View>

                {/* Title & Track */}
                <Text style={[s.questionListTrack, { color: q.trackColor }]}>{q.trackIcon} {q.track}</Text>
                <Text style={s.questionListTitle}>{q.title}</Text>

                {/* Question Preview */}
                <Text style={s.questionListPreview} numberOfLines={2}>"{q.question}"</Text>

                {/* Features Preview */}
                <View style={s.questionListFeatures}>
                  <View style={s.questionListFeatureItem}>
                    <Text style={s.questionListFeatureIcon}>📋</Text>
                    <Text style={s.questionListFeatureText}>STAR guide</Text>
                  </View>
                  <View style={s.questionListFeatureItem}>
                    <Text style={s.questionListFeatureIcon}>❓</Text>
                    <Text style={s.questionListFeatureText}>{q.probeQuestions.length} probes</Text>
                  </View>
                  <View style={s.questionListFeatureItem}>
                    <Text style={s.questionListFeatureIcon}>🤖</Text>
                    <Text style={s.questionListFeatureText}>AI grading</Text>
                  </View>
                </View>

                {/* Footer */}
                <View style={s.questionListFooter}>
                  <View style={[s.openBtn, { borderColor: q.trackColor + '30' }]}>
                    <Text style={[s.openBtnText, { color: q.trackColor }]}>Practice →</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}

          {/* How It Works */}
          <View style={s.howItWorks}>
            <Text style={s.howItWorksTitle}>How It Works</Text>
            {[
              { icon: '📋', title: 'Read the Guide', desc: 'Understand what interviewers look for and review the STAR framework' },
              { icon: '✍️', title: 'Write Your Answer', desc: 'Structure your response using Situation, Task, Action, Result' },
              { icon: '🤖', title: 'Get AI Feedback', desc: 'Receive a detailed score breakdown, gap analysis, and improvement suggestions' },
              { icon: '↻', title: 'Iterate', desc: 'Refine your answer based on feedback until you hit "Hire" or above' },
            ].map((step, i) => (
              <View key={i} style={s.howItWorksStep}>
                <View style={s.howItWorksIconBox}>
                  <Text style={s.howItWorksIcon}>{step.icon}</Text>
                  {i < 3 && <View style={s.howItWorksLine} />}
                </View>
                <View style={s.howItWorksContent}>
                  <Text style={s.howItWorksStepTitle}>{step.title}</Text>
                  <Text style={s.howItWorksStepDesc}>{step.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ height: 40 }} />
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
};

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  // ── Hero ──
  heroSection: { marginBottom: 20 },
  heroBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
    borderWidth: 1, borderColor: C.cyan + '30', backgroundColor: C.cyan + '08',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, marginBottom: 14,
  },
  heroBadgeText: { color: C.cyan, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  heroTitle: {
    fontSize: 32, fontWeight: '900', color: C.text, lineHeight: 40,
    letterSpacing: -0.5, marginBottom: 10,
  },
  heroSubtitle: { fontSize: 15, color: C.textSecondary, lineHeight: 22, marginBottom: 18 },
  statsRow: {
    flexDirection: 'row', backgroundColor: C.surface, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 20, borderWidth: 1, borderColor: C.border,
  },
  statItem: { flex: 1, alignItems: 'center' },
  statNumber: { fontSize: 20, fontWeight: '900', color: C.text, marginBottom: 2 },
  statLabel: { fontSize: 11, color: C.textMuted, fontWeight: '500' },
  statDivider: { width: 1, height: 28, backgroundColor: C.border },

  // ── Filter ──
  filterScroll: { marginBottom: 18 },
  filterContent: { gap: 8 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20,
    borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
  },
  filterChipIcon: { fontSize: 12, color: C.textMuted },
  filterChipLabel: { fontSize: 12, fontWeight: '700', color: C.textSecondary },
  filterChipCount: {
    backgroundColor: C.surfaceLight, paddingHorizontal: 6, paddingVertical: 1,
    borderRadius: 8,
  },
  filterChipCountText: { fontSize: 10, fontWeight: '700', color: C.textMuted },

  // ── List ──
  listSectionTitle: { fontSize: 14, fontWeight: '800', color: C.text, marginBottom: 14 },
  listSectionCount: { color: C.textMuted, fontWeight: '400' },
  questionListCard: {
    backgroundColor: C.surface, borderRadius: 16, padding: 18,
    marginBottom: 12, borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  questionListGlow: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 60,
  },
  questionListTop: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12,
  },
  questionListIconBox: {
    width: 44, height: 44, borderRadius: 12, justifyContent: 'center',
    alignItems: 'center', borderWidth: 1,
  },
  questionListIcon: { fontSize: 22 },
  questionListBadges: { flexDirection: 'row', gap: 6 },
  scenarioBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1,
  },
  scenarioBadgeText: { fontSize: 10, fontWeight: '700' },
  diffBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1,
  },
  diffBadgeText: { fontSize: 10, fontWeight: '800' },
  questionListTrack: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 3 },
  questionListTitle: { fontSize: 18, fontWeight: '800', color: C.text, marginBottom: 8, letterSpacing: -0.3 },
  questionListPreview: {
    fontSize: 13, color: C.textSecondary, lineHeight: 20,
    fontStyle: 'italic', marginBottom: 12,
  },
  questionListFeatures: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  questionListFeatureItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  questionListFeatureIcon: { fontSize: 12 },
  questionListFeatureText: { fontSize: 11, color: C.textMuted, fontWeight: '500' },
  questionListFooter: { flexDirection: 'row', justifyContent: 'flex-end' },
  openBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, borderWidth: 1 },
  openBtnText: { fontSize: 13, fontWeight: '700' },

  // ── How It Works ──
  howItWorks: {
    backgroundColor: C.surface, borderRadius: 16, padding: 20, marginTop: 8,
    borderWidth: 1, borderColor: C.border,
  },
  howItWorksTitle: { fontSize: 16, fontWeight: '800', color: C.text, marginBottom: 18 },
  howItWorksStep: { flexDirection: 'row', marginBottom: 20, gap: 14 },
  howItWorksIconBox: { alignItems: 'center', width: 36 },
  howItWorksIcon: { fontSize: 20, marginBottom: 4 },
  howItWorksLine: { width: 1, flex: 1, backgroundColor: C.border, marginTop: 4 },
  howItWorksContent: { flex: 1 },
  howItWorksStepTitle: { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 3 },
  howItWorksStepDesc: { fontSize: 12, color: C.textSecondary, lineHeight: 18 },

  // ── Detail Header ──
  detailHeader: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, borderBottomWidth: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, marginBottom: 10 },
  backIcon: { fontSize: 26, fontWeight: '300', marginTop: -2 },
  backText: { fontSize: 14, fontWeight: '600' },
  detailHeaderInfo: {},
  detailHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  detailTrackLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  detailTitle: { fontSize: 22, fontWeight: '800', color: C.text, letterSpacing: -0.3, marginBottom: 2 },
  detailScenario: { fontSize: 12, color: C.textMuted, fontWeight: '500' },

  // ── Tab Bar ──
  tabBar: {
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.border,
    paddingHorizontal: 12,
  },
  tab: {
    paddingVertical: 12, paddingHorizontal: 16, position: 'relative',
  },
  tabLabel: { fontSize: 13, color: C.textMuted, fontWeight: '600' },
  tabDot: {
    position: 'absolute', top: 8, right: 8, width: 6, height: 6, borderRadius: 3,
  },

  // ── Guide Tab ──
  questionCard: {
    backgroundColor: C.surface, borderRadius: 14, padding: 18, marginBottom: 14,
    borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  questionCardGlow: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
  },
  questionCardBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12,
  },
  questionCardBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  questionCardText: {
    fontSize: 16, fontWeight: '700', color: C.text, lineHeight: 25, fontStyle: 'italic',
  },
  whyCard: {
    borderLeftWidth: 3, paddingLeft: 14, paddingVertical: 10, marginBottom: 20,
    backgroundColor: C.gold + '06', borderRadius: 0,
  },
  whyLabel: { fontSize: 10, fontWeight: '800', color: C.gold, letterSpacing: 1.5, marginBottom: 6 },
  whyText: { fontSize: 13, color: C.textSecondary, lineHeight: 20 },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, marginTop: 8,
  },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: C.text, letterSpacing: 0.5 },

  starCard: {
    borderLeftWidth: 3, paddingLeft: 14, marginBottom: 16, paddingVertical: 4,
  },
  starCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  starCardIcon: { fontSize: 14, fontWeight: '800' },
  starCardLabel: { fontSize: 14, fontWeight: '800' },
  starCardHint: { fontSize: 11, color: C.textMuted, fontStyle: 'italic', marginBottom: 6 },
  starCardGuide: { fontSize: 13, color: C.textSecondary, lineHeight: 20 },

  probeItem: { flexDirection: 'row', gap: 10, marginBottom: 10, alignItems: 'flex-start' },
  probeNum: {
    width: 24, height: 24, borderRadius: 12, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },
  probeNumText: { fontSize: 12, fontWeight: '800' },
  probeText: { flex: 1, fontSize: 13, color: C.textSecondary, lineHeight: 20 },

  redFlagItem: { flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'flex-start' },
  redFlagIcon: { color: C.red, fontSize: 14, fontWeight: '800', marginTop: 1 },
  redFlagText: { flex: 1, fontSize: 13, color: C.textSecondary, lineHeight: 20 },

  strongCard: {
    backgroundColor: C.green + '06', borderRadius: 12, padding: 16, marginTop: 8,
    borderWidth: 1, overflow: 'hidden', position: 'relative',
  },
  strongCardGlow: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  strongLabel: { fontSize: 11, fontWeight: '800', color: C.green, letterSpacing: 1, marginBottom: 8 },
  strongText: { fontSize: 13, color: C.textSecondary, lineHeight: 21 },

  ctaButton: {
    borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 16,
  },
  ctaButtonText: { fontSize: 15, fontWeight: '800', color: C.bg },

  // ── Answer Tab ──
  answerQuestionMini: {
    fontSize: 13, fontStyle: 'italic', color: C.textMuted,
    marginBottom: 18, lineHeight: 20, paddingHorizontal: 4,
  },
  answerBlock: { marginBottom: 20 },
  answerBlockHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4,
  },
  answerBlockLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  answerBlockIcon: { fontSize: 14, fontWeight: '800' },
  answerBlockLabel: { fontSize: 14, fontWeight: '800' },
  answerWordCount: {
    backgroundColor: C.surfaceLight, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8,
  },
  answerWordCountText: { fontSize: 11, fontWeight: '700' },
  answerHint: { fontSize: 11, color: C.textMuted, marginBottom: 8, fontStyle: 'italic' },
  answerInput: {
    backgroundColor: C.surfaceLight, borderRadius: 12, padding: 14,
    fontSize: 14, color: C.text, minHeight: 100, lineHeight: 22,
    borderWidth: 1, textAlignVertical: 'top',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
  },
  answerCheck: {
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 8, marginTop: 6,
  },
  answerCheckText: { fontSize: 11, fontWeight: '700' },

  wordSummary: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: 8, marginBottom: 6,
  },
  wordSummaryLeft: {},
  wordSummaryLabel: { fontSize: 13, fontWeight: '700', color: C.text },
  wordSummaryTarget: { fontSize: 11, color: C.textMuted, marginTop: 2 },
  wordSummaryCount: { fontSize: 28, fontWeight: '900' },

  wordProgressTrack: {
    height: 4, backgroundColor: C.surfaceLight, borderRadius: 2,
    marginBottom: 4, position: 'relative', overflow: 'hidden',
  },
  wordProgressFill: { height: 4, borderRadius: 2 },
  wordProgressMarker: {
    position: 'absolute', top: -2, width: 1, height: 8,
    backgroundColor: C.textMuted,
  },
  wordProgressLabels: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16,
  },
  wordProgressLabel: { fontSize: 9, color: C.textMuted },

  submitButton: { borderRadius: 12, paddingVertical: 16, alignItems: 'center', marginTop: 4 },
  submitLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  submitButtonText: { fontSize: 15, fontWeight: '800', color: C.bg },
  submitHint: { fontSize: 11, color: C.textMuted, textAlign: 'center', marginTop: 8 },

  // ── Feedback Tab ──
  emptyFeedback: { alignItems: 'center', paddingVertical: 40 },
  emptyFeedbackIcon: { fontSize: 44, marginBottom: 12 },
  emptyFeedbackTitle: { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 6 },
  emptyFeedbackSub: { fontSize: 13, color: C.textMuted, textAlign: 'center', marginBottom: 8, lineHeight: 20 },
  errorCard: { padding: 20, alignItems: 'center' },
  errorText: { color: C.red, fontSize: 14, marginBottom: 16, textAlign: 'center' },

  verdictCard: {
    alignItems: 'center', borderRadius: 16, padding: 24, borderWidth: 2,
    backgroundColor: C.surface, marginBottom: 20,
  },
  verdictLabel: { fontSize: 20, fontWeight: '900', marginTop: 12 },
  verdictTrack: { fontSize: 12, color: C.textMuted, marginTop: 4 },

  starScoreGrid: { gap: 8, marginBottom: 20 },
  starScoreCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: C.border,
  },
  starScoreIcon: { fontSize: 14, fontWeight: '800', width: 20, textAlign: 'center' },
  starScoreLetter: { fontSize: 16, fontWeight: '900', width: 20, textAlign: 'center' },
  starScoreBar: {
    flex: 1, height: 6, backgroundColor: C.surfaceLight, borderRadius: 3, overflow: 'hidden',
  },
  starScoreBarFill: { height: 6, borderRadius: 3 },
  starScoreNum: { fontSize: 13, fontWeight: '800', color: C.text, width: 40, textAlign: 'right' },

  feedbackSection: { borderLeftWidth: 3, paddingLeft: 14, paddingVertical: 8, marginBottom: 16 },
  feedbackLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8 },
  feedbackItem: { flexDirection: 'row', gap: 8, marginBottom: 4, alignItems: 'flex-start' },
  feedbackBullet: { fontSize: 12, fontWeight: '800', marginTop: 2 },
  feedbackText: { flex: 1, fontSize: 13, color: C.textSecondary, lineHeight: 20 },
  feedbackBody: { fontSize: 13, color: C.textSecondary, lineHeight: 21 },

  feedbackActions: {
    flexDirection: 'row', gap: 10, marginTop: 20,
  },
  retryButton: {
    borderRadius: 12, paddingVertical: 15, paddingHorizontal: 20,
    alignItems: 'center', borderWidth: 1,
  },
  retryButtonText: { fontSize: 14, fontWeight: '700' },
});

export default PracticeProblemsScreen;