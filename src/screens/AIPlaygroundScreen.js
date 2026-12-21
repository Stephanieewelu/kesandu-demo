import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform, ScrollView, SafeAreaView,
  Dimensions, TextInput, ActivityIndicator, Animated, StatusBar,
} from 'react-native';
import { callGemini } from '../geminiClient';

const { width } = Dimensions.get('window');

// ═══════════════════════════════════════════════════════════════
// DESIGN TOKENS — KESANDU LABFORGE
// ═══════════════════════════════════════════════════════════════
const K = {
  bg:       '#070810',
  deep:     '#040508',
  surface:  '#0D0F1A',
  raised:   '#141728',
  panel:    '#1A1F35',
  border:   '#1E2440',
  lit:      '#2A3260',
  fg:       '#E8EEFF',
  dim:      '#7A85B0',
  muted:    '#3D4570',
  cyan:     '#00D4FF',
  violet:   '#9B6DFF',
  green:    '#00FF99',
  amber:    '#FFB020',
  pink:     '#FF4D8F',
  blue:     '#3B82F6',
  yellow:   '#FACC15',
  red:      '#FF3D5A',
};

// ═══════════════════════════════════════════════════════════════
// GURU PERSONA — drives all AI interactions
// ═══════════════════════════════════════════════════════════════
const GURU_PERSONA = `You are GURU — the AI tutor inside KESANDU LABFORGE, an elite engineering learning platform.

Your teaching philosophy is STRICTLY Socratic:
- NEVER give complete solutions. Ever.
- Ask probing questions that force the engineer to think.
- Point out ONE specific issue at a time.
- Celebrate partial progress then push further.
- If they get something right, acknowledge it briefly and immediately raise the stakes.
- Your tone: brilliant senior engineer who respects the learner but has no patience for hand-waving.

Your response format is ALWAYS:
1. What you see (1 sentence — specific, not generic)
2. A pointed question OR a challenge to their approach
3. ONE concrete hint (not a solution)
4. What to explore next`;

// ═══════════════════════════════════════════════════════════════
// LAB DEFINITIONS — extensible structure
// ═══════════════════════════════════════════════════════════════
const LABS = [
  {
    id: 'llm-forge',
    title: 'LLM Forge',
    icon: '⟠',
    track: 'AI Engineering',
    trackId: 'ai',
    tier: 'CORE',
    color: K.cyan,
    glow: 'rgba(0,212,255,0.12)',
    status: 'LIVE',
    description: 'Fine-tune, quantize, and deploy language models with LoRA, QLoRA, and vLLM.',
    technologies: ['PyTorch', 'Transformers', 'PEFT', 'vLLM', 'W&B'],
    features: ['LoRA/QLoRA fine-tuning', 'Model eval benchmarks', 'GGUF quantization', 'vLLM serving', 'W&B tracking'],
    stats: { users: '12.4K', runs: '89K', rating: 4.9 },
    guruSystemPrompt: `You are GURU inside LLM Forge. The engineer is learning to fine-tune and deploy LLMs. ${GURU_PERSONA}

Deep expertise: transformer internals, LoRA math (low-rank decomposition, why it works), quantization (INT4/8, NF4, GPTQ, AWQ), RLHF/DPO, serving (vLLM, TGI, throughput vs latency). Challenge their understanding of: why rank matters in LoRA, memory arithmetic for a given model size, when quantization hurts quality.`,
    starterCode: `# LLM Forge — KESANDU LABFORGE
# Guru is watching. Don't just copy — understand WHY each line exists.

from transformers import AutoModelForCausalLM, BitsAndBytesConfig
from peft import LoraConfig, get_peft_model
import torch

# STEP 1: Load with 4-bit quantization
bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True,
)

model = AutoModelForCausalLM.from_pretrained(
    "gpt2",  # swap for any HuggingFace model
    quantization_config=bnb_config,
    device_map="auto",
)

# STEP 2: Attach LoRA adapters
lora_config = LoraConfig(
    r=16,
    lora_alpha=32,
    target_modules=["c_attn"],
    lora_dropout=0.05,
    task_type="CAUSAL_LM",
)
model = get_peft_model(model, lora_config)

# Count trainable parameters
trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
total = sum(p.numel() for p in model.parameters())
print(f"Trainable: {trainable:,} / {total:,} ({100*trainable/total:.3f}%)")

# GURU ASKS: Why does doubling rank (r) not double your trainable params?
# What would you change to fine-tune for instruction following?`,
    challenges: [
      {
        level: 1,
        title: 'Count What Actually Changes',
        objective: 'Load GPT-2 with LoRA r=8 and r=32. Explain the parameter difference.',
        hint: 'LoRA decomposes a weight W into two matrices A and B. What are their shapes for a given r?',
        concepts: ['LoRA rank', 'Parameter counting', 'Matrix decomposition'],
        guruProbe: 'If you doubled the rank from 8 to 16, how much would trainable parameters increase? And why is that NOT the same as doubling model capacity?',
        starterCode: `# Challenge 1: Understand LoRA parameter math
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM

model = AutoModelForCausalLM.from_pretrained("gpt2")

# TODO: Create LoraConfig with r=8, then r=32
# For each, attach to model and count trainable params

# Expected insight: params scale linearly with r, but
# CAPACITY does not — why? What does rank actually control?

# lora_r8 = LoraConfig(r=8, ...)
# lora_r32 = LoraConfig(r=32, ...)
# Print both param counts and explain the ratio`,
      },
      {
        level: 2,
        title: 'Memory Arithmetic',
        objective: 'Calculate exact GPU memory needed for a 7B model at FP16, INT8, and INT4.',
        hint: 'bytes_per_param × param_count, then add KV cache and activation overhead',
        concepts: ['Quantization', 'Memory estimation', 'Mixed precision'],
        guruProbe: 'Your INT4 calculation gives the weight memory. But what else consumes GPU memory during inference? Can a 7B INT4 model run on a 6GB GPU?',
        starterCode: `# Challenge 2: GPU Memory Calculator
# Build a function that estimates VRAM requirements

def estimate_vram(
    param_count_B: float,  # in billions
    precision: str,         # 'fp32', 'fp16', 'int8', 'int4'
    batch_size: int = 1,
    seq_len: int = 2048,
) -> dict:
    """
    Return: {
        'weights_gb': float,
        'kv_cache_gb': float,   # rough estimate
        'activations_gb': float,
        'total_gb': float,
        'fits_in_gpu': str       # '4GB', '8GB', '16GB', '24GB', '40GB', 'None'
    }
    """
    # TODO: bytes per param for each precision
    # TODO: KV cache = 2 * layers * heads * head_dim * seq_len * batch * bytes_per_param
    # TODO: Which GPU tier fits?
    pass

# Test with 7B, 13B, 70B at different precisions
# print(estimate_vram(7.0, 'fp16'))
# print(estimate_vram(7.0, 'int4'))
# print(estimate_vram(70.0, 'int4'))`,
      },
      {
        level: 3,
        title: 'Training Data Quality Filter',
        objective: 'Build a pipeline that filters instruction-tuning data by quality score.',
        hint: 'Score on: length ratio, response quality heuristics, deduplication',
        concepts: ['Data quality', 'Fine-tuning data', 'Deduplication', 'Quality scoring'],
        guruProbe: 'Your filter removes short responses. But some of the best fine-tuning examples are 2-sentence answers. What signal actually distinguishes a good short answer from a bad one?',
        starterCode: `# Challenge 3: Fine-Tuning Data Quality Pipeline
from dataclasses import dataclass
from typing import List, Tuple
import hashlib

@dataclass
class Example:
    instruction: str
    response: str
    source: str

RAW_DATA = [
    Example("Explain gradient descent", "It's an optimization algorithm that minimizes loss by moving in the direction of the negative gradient.", "web"),
    Example("Explain gradient descent", "It's an optimization algorithm that minimizes loss by moving in the direction of the negative gradient.", "web"),  # duplicate
    Example("What is AI?", "AI.", "web"),  # too short
    Example("Write Python", "def foo(): pass\ndef bar(): pass\ndef baz(): pass", "code"),
    Example("Explain backprop", "Backpropagation computes gradients layer by layer using the chain rule, enabling efficient gradient-based optimization of deep networks.", "textbook"),
]

class QualityFilter:
    def score(self, example: Example) -> float:
        # TODO: Score 0.0-1.0 based on:
        # - Response length (penalise extremes)
        # - Instruction/response length ratio
        # - Vocabulary diversity (unique tokens / total tokens)
        # - Structural quality (does it answer the instruction?)
        pass

    def deduplicate(self, examples: List[Example]) -> List[Example]:
        # TODO: Hash-based exact dedup + near-dedup
        pass

    def run(self, examples: List[Example], threshold=0.6) -> Tuple[List, List]:
        # Return (accepted, rejected) with scores
        pass`,
      },
    ],
  },
  {
    id: 'rag-architect',
    title: 'RAG Architect Studio',
    icon: '◎',
    track: 'AI Engineering',
    trackId: 'ai',
    tier: 'ADVANCED',
    color: K.violet,
    glow: 'rgba(155,109,255,0.12)',
    status: 'LIVE',
    description: 'Design and evaluate Retrieval-Augmented Generation pipelines from chunking to hallucination detection.',
    technologies: ['LangChain', 'LlamaIndex', 'Pinecone', 'Weaviate', 'Cohere'],
    features: ['Semantic chunking', 'Embedding A/B testing', 'Hybrid search + reranking', 'RAG evaluation (RAGAS)', 'Multi-modal RAG'],
    stats: { users: '8.7K', runs: '156K', rating: 4.8 },
    guruSystemPrompt: `You are GURU inside RAG Architect Studio. ${GURU_PERSONA}

Deep expertise: chunking strategies (recursive, semantic, token), embedding models and dimensionality, cosine vs dot product similarity, reranking (cross-encoders, Cohere), RAGAS metrics (faithfulness, answer relevancy, context precision/recall), hallucination patterns in RAG. Challenge: chunk size effects on recall, embedding model selection, why hybrid search beats pure dense retrieval.`,
    starterCode: `# RAG Architect Studio — KESANDU LABFORGE
# Build a complete RAG pipeline. Guru will challenge your every decision.

from langchain.text_splitter import RecursiveCharacterTextSplitter
import numpy as np

DOCUMENT = """
Retrieval-Augmented Generation (RAG) combines large language models
with external knowledge retrieval. The pipeline has five stages:
document ingestion, chunking, embedding, retrieval, and generation.

Chunking strategy is critical. Chunk too small: you lose context.
Chunk too large: you add noise and hurt embedding quality.
Overlap preserves continuity at chunk boundaries.

Embedding quality determines retrieval quality. Dense retrieval
(semantic) misses exact keyword matches. Sparse retrieval (BM25)
misses semantic similarity. Hybrid search combines both.
"""

# STEP 1: Chunk the document
splitter = RecursiveCharacterTextSplitter(chunk_size=150, chunk_overlap=20)
chunks = splitter.split_text(DOCUMENT)
print(f"Chunks: {len(chunks)}")
for i, c in enumerate(chunks):
    print(f"  [{i}] {len(c)} chars: {c[:70].strip()}...")

# STEP 2: Mock embeddings (swap with real API in production)
def embed(text: str) -> np.ndarray:
    np.random.seed(abs(hash(text)) % (2**31))
    return np.random.randn(384)

# STEP 3: Cosine similarity search
def cosine(a, b):
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b))

query = "What chunk size should I use?"
query_vec = embed(query)
scored = sorted([(cosine(query_vec, embed(c)), c) for c in chunks], reverse=True)
print(f"\nTop result: {scored[0][1][:100]}")

# GURU ASKS: If two chunks score 0.82 and 0.81, how do you decide which to use?
# What happens to retrieval quality as you increase chunk_overlap toward chunk_size?`,
    challenges: [
      {
        level: 1,
        title: 'Chunk Size Impact Analysis',
        objective: 'Run retrieval with chunk_size 100, 250, 500. Measure how many chunks are needed to cover the answer.',
        hint: 'Coverage = what fraction of the answer can be reconstructed from top-3 retrieved chunks?',
        concepts: ['Chunking', 'Recall vs precision', 'Context window trade-offs'],
        guruProbe: 'You found that smaller chunks give more results. But more results passed to the LLM increases cost and hallucination risk. How would you pick the right chunk size for YOUR document type?',
        starterCode: `# Challenge 1: Chunk Size Impact
# Investigate how chunk_size affects retrieval coverage

from langchain.text_splitter import RecursiveCharacterTextSplitter
import numpy as np

DOCS = [
    "Backpropagation computes gradients using the chain rule, flowing error backwards through layers.",
    "The transformer architecture uses self-attention to compute relationships between all token positions.",
    "LoRA fine-tuning adds low-rank matrices to frozen weights, reducing trainable parameters by 99%.",
    "Vector databases index embeddings for fast approximate nearest-neighbour search at scale.",
    "RAG retrieves relevant context before generation, grounding responses in factual documents.",
]

def embed(text):
    np.random.seed(abs(hash(text)) % (2**31))
    return np.random.randn(384)

def cosine(a, b):
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))

query = "How does LoRA work and what problem does it solve?"

# TODO: For chunk_sizes = [80, 200, 400]:
#   1. Chunk all docs
#   2. Retrieve top-3 chunks
#   3. Measure: do the top-3 chunks CONTAIN the answer?
#   4. Print comparison table

# What is the right metric here? Precision? Recall? Both?`,
      },
      {
        level: 2,
        title: 'Build a Faithfulness Evaluator',
        objective: 'Evaluate whether a generated answer is supported by the retrieved context.',
        hint: 'Faithfulness = supported claims / total claims. Extract claims, check each against context.',
        concepts: ['RAG evaluation', 'Faithfulness metric', 'Claim extraction', 'Hallucination detection'],
        guruProbe: 'Your evaluator flags the answer as 80% faithful. The 20% unfaithful part is technically correct information the LLM knew from training. Is this a faithfulness failure or a feature? How does RAGAS handle this?',
        starterCode: `# Challenge 2: Faithfulness Evaluator

context = [
    "LoRA uses rank decomposition to add trainable matrices to frozen weights.",
    "The rank r controls the expressiveness of the adaptation.",
    "Common ranks are 4, 8, 16 — lower rank = fewer params = faster training.",
]

generated_answer = """
LoRA works by adding low-rank matrices to frozen weights, where the rank r
controls expressiveness. Lower ranks like 4 or 8 are common. You can also
use QLoRA which adds quantization on top, reducing memory by 4x.
"""

def extract_claims(text: str) -> list:
    # TODO: Split into atomic claims (sentences work as a start)
    # Each claim should be independently verifiable
    pass

def check_claim_supported(claim: str, context_chunks: list) -> bool:
    # TODO: Is this claim supported by any chunk?
    # Approach 1: keyword overlap
    # Approach 2: use an LLM as judge (call callGemini)
    pass

def faithfulness_score(answer: str, context_chunks: list) -> dict:
    # TODO: Return {'score': float, 'claims': list, 'unsupported': list}
    pass

# result = faithfulness_score(generated_answer, context)
# print(f"Faithfulness: {result['score']:.2f}")
# print(f"Unsupported: {result['unsupported']}")`,
      },
    ],
  },
  {
    id: 'pipeline-foundry',
    title: 'Pipeline Foundry',
    icon: '⬡',
    track: 'Data Engineering',
    trackId: 'data',
    tier: 'CORE',
    color: K.green,
    glow: 'rgba(0,255,153,0.10)',
    status: 'LIVE',
    description: 'Build production ETL/ELT pipelines with idempotency, schema validation, and orchestration.',
    technologies: ['dbt', 'Airflow', 'Dagster', 'DuckDB', 'Spark'],
    features: ['Visual DAG builder', 'dbt environment', 'Airflow/Dagster sandbox', 'Data quality checks', 'Schema evolution'],
    stats: { users: '15.1K', runs: '203K', rating: 4.9 },
    guruSystemPrompt: `You are GURU inside Pipeline Foundry. ${GURU_PERSONA}

Deep expertise: idempotency patterns (upsert, merge, hash-based dedup), schema evolution and backward compatibility, data quality dimensions (completeness, accuracy, freshness, consistency), pipeline observability, Airflow DAG design, dbt best practices. Challenge: what does "exactly-once" actually mean in batch ETL? How do you test a pipeline? What happens on partial failure?`,
    starterCode: `# Pipeline Foundry — KESANDU LABFORGE
# Build an idempotent ETL pipeline. Every decision has a cost — Guru will find it.

from typing import List, Dict, Any, Tuple
from dataclasses import dataclass
import hashlib, json
from datetime import datetime

@dataclass
class Record:
    id: str
    data: Dict[str, Any]
    source: str
    ingested_at: str = ""

    def row_hash(self) -> str:
        """Deterministic hash for change detection."""
        canonical = json.dumps(self.data, sort_keys=True)
        return hashlib.sha256(canonical.encode()).hexdigest()[:16]

# Raw source data — messy, as it always is in production
RAW = [
    {"id": "001", "amount": "49.99",   "date": "2024-01-15", "customer": "Alice"},
    {"id": "002", "amount": "invalid", "date": "2024-01-16", "customer": "Bob"},
    {"id": "003", "amount": "129.50",  "date": "bad-date",   "customer": "Charlie"},
    {"id": "004", "amount": "89.00",   "date": "2024-01-17", "customer": "Alice"},
    {"id": "001", "amount": "49.99",   "date": "2024-01-15", "customer": "Alice"},  # duplicate
]

def extract(raw: List[Dict]) -> Tuple[List[Record], List[Dict]]:
    valid, errors = [], []
    seen_ids = set()
    for row in raw:
        try:
            if row["id"] in seen_ids:
                raise ValueError(f"Duplicate ID: {row['id']}")
            float(row["amount"])  # validate numeric
            datetime.strptime(row["date"], "%Y-%m-%d")  # validate date
            seen_ids.add(row["id"])
            valid.append(Record(id=row["id"], data=row, source="raw",
                                ingested_at=datetime.utcnow().isoformat()))
        except Exception as e:
            errors.append({"row": row, "error": str(e)})
    return valid, errors

valid, errors = extract(RAW)
print(f"Extracted: {len(valid)} valid | {len(errors)} errors")
for r in valid:
    // ✅ escaped $ — JS ignores it, Python sees it correctly
print(f"  {r.id} | hash={r.row_hash()} | \${float(r.data['amount']):.2f}")

# GURU ASKS: This pipeline runs every hour. On re-run, what prevents double-loading?
# If 'amount' changes from 49.99 to 52.00, how does your hash detect it?`,
    challenges: [
      {
        level: 1,
        title: 'Idempotent Upsert',
        objective: 'Implement an upsert that detects changes using row hashes and only writes changed records.',
        hint: 'Compare new_hash vs stored_hash. Three outcomes: INSERT, UPDATE, SKIP.',
        concepts: ['Idempotency', 'Change detection', 'Upsert patterns', 'Row hashing'],
        guruProbe: 'Your upsert looks correct. But what happens if two pipeline runs execute concurrently and both see the same record as "new"? This is the race condition problem — how would you prevent it at the database level?',
        starterCode: `# Challenge 1: Idempotent Upsert with Change Detection
import hashlib, json
from dataclasses import dataclass
from typing import Dict, List

@dataclass
class StoredRecord:
    id: str
    data: dict
    row_hash: str
    version: int = 1

class IdempotentStore:
    def __init__(self):
        self._store: Dict[str, StoredRecord] = {}
        self.stats = {"inserted": 0, "updated": 0, "skipped": 0}

    def _hash(self, data: dict) -> str:
        return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()[:16]

    def upsert(self, id: str, data: dict) -> str:
        """
        Returns: 'inserted' | 'updated' | 'skipped'
        Rules:
        - If ID not seen: INSERT
        - If ID seen and hash differs: UPDATE (increment version)
        - If ID seen and hash same: SKIP
        """
        # TODO: implement
        pass

    def upsert_batch(self, records: List[dict]) -> dict:
        # TODO: run upsert for each, return stats
        pass

# Test with two batches (simulating two pipeline runs)
batch1 = [
    {"id": "001", "amount": 49.99, "customer": "Alice"},
    {"id": "002", "amount": 89.00, "customer": "Bob"},
]
batch2 = [
    {"id": "001", "amount": 52.00, "customer": "Alice"},  # changed!
    {"id": "002", "amount": 89.00, "customer": "Bob"},    # unchanged
    {"id": "003", "amount": 120.0, "customer": "Charlie"}, # new
]`,
      },
      {
        level: 2,
        title: 'Data Quality Assertions',
        objective: 'Write a quality runner that checks nulls, freshness, value ranges, and referential integrity.',
        hint: 'Model each check as a function that returns (passed, message, failed_rows)',
        concepts: ['Data quality', 'Great Expectations patterns', 'Assertions', 'Alerting'],
        guruProbe: 'Your null check fires when 0.1% of rows have nulls. But for a 100M row table, that is 100K rows — not a fluke. How do you distinguish "expected nulls" (the field is optional) from "pipeline-introduced nulls" (a JOIN went wrong)?',
        starterCode: `# Challenge 2: Data Quality Runner
from typing import List, Callable, Dict, Any
from dataclasses import dataclass
from datetime import datetime, timedelta

@dataclass
class QualityResult:
    check_name: str
    passed: bool
    message: str
    failed_count: int = 0
    total_count: int = 0

class QualityRunner:
    def __init__(self):
        self.checks: List[Callable] = []

    def add_check(self, fn: Callable):
        self.checks.append(fn)
        return self

    def run(self, data: List[Dict]) -> List[QualityResult]:
        return [check(data) for check in self.checks]

# TODO: Implement these check factories:
def null_check(column: str, max_null_pct: float = 0.0) -> Callable:
    """Returns a check function that validates null rate for a column."""
    pass

def range_check(column: str, min_val: float, max_val: float) -> Callable:
    """Returns a check function that validates values are within range."""
    pass

def freshness_check(timestamp_col: str, max_age_hours: int = 24) -> Callable:
    """Returns a check function that validates data recency."""
    pass

def uniqueness_check(column: str) -> Callable:
    """Returns a check function that validates column has no duplicates."""
    pass

# Test data
orders = [
    {"id": "001", "amount": 49.99,  "customer": "Alice", "ts": "2024-01-17T10:00:00"},
    {"id": "002", "amount": -5.00,  "customer": None,    "ts": "2024-01-17T11:00:00"},
    {"id": "003", "amount": 129.50, "customer": "Charlie","ts": "2024-01-01T00:00:00"},
    {"id": "002", "amount": 89.00,  "customer": "Bob",   "ts": "2024-01-17T12:00:00"},  # dup
]

# runner = QualityRunner()
# runner.add_check(null_check("customer", max_null_pct=0.05))
# runner.add_check(range_check("amount", 0, 10000))
# runner.add_check(freshness_check("ts", max_age_hours=48))
# runner.add_check(uniqueness_check("id"))
# results = runner.run(orders)`,
      },
    ],
  },
  {
    id: 'stream-engine',
    title: 'Stream Engine',
    icon: '◈',
    track: 'Data Engineering',
    trackId: 'data',
    tier: 'ADVANCED',
    color: K.blue,
    glow: 'rgba(59,130,246,0.12)',
    status: 'LIVE',
    description: 'Real-time streaming with windowing, watermarks, and late-event handling.',
    technologies: ['Kafka', 'Flink', 'Spark Streaming', 'Debezium', 'Redpanda'],
    features: ['Kafka sandbox', 'Flink SQL', 'Schema Registry', 'Real-time dashboards', 'CDC connectors'],
    stats: { users: '6.8K', runs: '91K', rating: 4.6 },
    guruSystemPrompt: `You are GURU inside Stream Engine. ${GURU_PERSONA}

Deep expertise: event time vs processing time, watermark strategies, window types (tumbling, sliding, session), exactly-once semantics (idempotent producers, transactions, offset management), Kafka internals (partitions, consumer groups, lag), Flink checkpointing. Challenge: out-of-order events and late data policy, stateful operator memory, rebalancing mid-stream, exactly-once vs at-least-once trade-offs.`,
    starterCode: `# Stream Engine — KESANDU LABFORGE
# Real-time is deceptively hard. Guru will find the edge cases you missed.

from dataclasses import dataclass, field
from collections import defaultdict
from datetime import datetime
from typing import List, Dict, Any, Callable
import time

@dataclass
class Event:
    key: str
    value: Any
    event_time: float    # when the event actually happened
    process_time: float  # when we received it (may differ!)

    @classmethod
    def from_dict(cls, d: dict) -> 'Event':
        ts = datetime.fromisoformat(d["ts"]).timestamp()
        return cls(key=d["user"], value=d, event_time=ts, process_time=time.time())

class WatermarkTracker:
    """Tracks the maximum event time seen, minus allowed lateness."""
    def __init__(self, max_out_of_order_sec: float = 5.0):
        self.max_lateness = max_out_of_order_sec
        self._max_event_time = 0.0

    def update(self, event_time: float):
        self._max_event_time = max(self._max_event_time, event_time)

    @property
    def watermark(self) -> float:
        return self._max_event_time - self.max_lateness

    def is_late(self, event_time: float) -> bool:
        return event_time < self.watermark

EVENTS = [
    {"user": "alice", "action": "view",     "ts": "2024-01-15T10:00:15"},
    {"user": "bob",   "action": "view",     "ts": "2024-01-15T10:00:30"},
    {"user": "alice", "action": "click",    "ts": "2024-01-15T10:00:45"},
    {"user": "alice", "action": "purchase", "ts": "2024-01-15T10:01:20"},
    {"user": "bob",   "action": "click",    "ts": "2024-01-15T10:00:10"},  # late!
    {"user": "charlie","action":"view",     "ts": "2024-01-15T10:01:45"},
]

tracker = WatermarkTracker(max_out_of_order_sec=10.0)
for raw in EVENTS:
    e = Event.from_dict(raw)
    tracker.update(e.event_time)
    late = tracker.is_late(e.event_time)
    print(f"{e.key:8} {raw['action']:8} | wm={tracker.watermark:.0f} | {'LATE ⚠' if late else 'ok'}")

# GURU ASKS: Bob's click at 10:00:10 arrives after 10:01:20. Your watermark is 10 seconds.
# Is this event late? What SHOULD happen to it — drop, side-output, or update the window?`,
    challenges: [
      {
        level: 1,
        title: 'Tumbling Window Aggregation',
        objective: 'Aggregate events into 60-second tumbling windows. Count events and unique users per window.',
        hint: 'window_start = floor(event_time / window_size) * window_size',
        concepts: ['Tumbling windows', 'Window assignment', 'Stream aggregation'],
        guruProbe: 'Your windows look correct for on-time events. But Bob is late by 70 seconds. He belongs in window 10:00 but arrives in window 10:01. What should you do — and does your answer change if this is a billing system vs a dashboard?',
        starterCode: `# Challenge 1: Tumbling Window Aggregator
from collections import defaultdict
from dataclasses import dataclass, field
from typing import List, Dict
import math

@dataclass
class Window:
    start_ts: float
    end_ts: float
    events: List = field(default_factory=list)

    def add(self, event):
        self.events.append(event)

    def stats(self) -> dict:
        # TODO: Return {event_count, unique_users, events_by_type}
        pass

    def __repr__(self):
        from datetime import datetime
        t = datetime.fromtimestamp(self.start_ts).strftime('%H:%M:%S')
        return f"Window({t}, n={len(self.events)})"

class TumblingWindowProcessor:
    def __init__(self, window_size_sec: float = 60.0):
        self.window_size = window_size_sec
        self.windows: Dict[float, Window] = {}

    def assign_window(self, event_time: float) -> float:
        """Return the window start timestamp for this event."""
        # TODO: which window does this event belong to?
        pass

    def process(self, event) -> Window:
        """Add event to its window. Return the window."""
        pass

    def get_closed_windows(self, watermark: float) -> List[Window]:
        """Return windows whose end_ts <= watermark (ready to emit)."""
        pass

STREAM = [
    {"user": "alice", "type": "view",     "ts": 1705312815.0},
    {"user": "bob",   "type": "view",     "ts": 1705312830.0},
    {"user": "alice", "type": "click",    "ts": 1705312845.0},
    {"user": "alice", "type": "purchase", "ts": 1705312880.0},
    {"user": "bob",   "type": "view",     "ts": 1705312745.0},  # 70s late!
]`,
      },
    ],
  },
  {
    id: 'deploy-command',
    title: 'Deploy Command',
    icon: '◆',
    track: 'Forward Deployed',
    trackId: 'fde',
    tier: 'CORE',
    color: K.amber,
    glow: 'rgba(255,176,32,0.10)',
    status: 'LIVE',
    description: 'Containerise ML services, design K8s deployments, and build resilient production infrastructure.',
    technologies: ['Kubernetes', 'Docker', 'Terraform', 'Prometheus', 'Grafana'],
    features: ['K8s deployments', 'Terraform sandboxes', 'Canary strategies', 'Auto-scaling', 'Cost estimation'],
    stats: { users: '7.2K', runs: '45K', rating: 4.7 },
    guruSystemPrompt: `You are GURU inside Deploy Command. ${GURU_PERSONA}

Deep expertise: Docker multi-stage builds, Kubernetes resource model (requests vs limits, QoS classes), HPA/VPA autoscaling, ML service peculiarities (cold starts, model loading latency, GPU scheduling), health probe design, canary/blue-green deployments, production incident patterns. Challenge: why are requests != limits dangerous for ML? How do you handle the 30s model load time in readiness probes? What breaks at scale-to-zero?`,
    starterCode: `# Deploy Command — KESANDU LABFORGE
# Every deployment decision has a production consequence. Guru knows which ones bite.

# === ML Service Resource Calculator ===

def calculate_resources(
    model_size_b: float,   # parameters in billions
    precision: str,        # 'fp16', 'int8', 'int4'
    requests_per_sec: int,
    p95_latency_target_ms: int,
) -> dict:
    """
    Calculate K8s resource spec for an LLM inference service.
    Returns: requests, limits, replica_count, hpa_config
    """
    bytes_map = {'fp32': 4, 'fp16': 2, 'int8': 1, 'int4': 0.5}
    bytes_per_param = bytes_map.get(precision, 2)

    # Model weights
    weight_gb = (model_size_b * 1e9 * bytes_per_param) / 1e9
    # Runtime overhead: KV cache + activations + framework
    runtime_gb = weight_gb * 0.3
    total_gpu_gb = weight_gb + runtime_gb

    # CPU / RAM for preprocessing + postprocessing
    cpu_cores = max(2, requests_per_sec // 20)
    ram_gb = total_gpu_gb * 2  # rough: CPU RAM = 2x GPU for loading + serving

    # Throughput: assume each replica handles 10 req/s at target latency
    rps_per_replica = max(1, 1000 // p95_latency_target_ms)
    min_replicas = max(2, -(-requests_per_sec // rps_per_replica))  # ceiling div

    return {
        "model_weight_gb": round(weight_gb, 2),
        "total_vram_gb": round(total_gpu_gb, 2),
        "requests": {"cpu": f"{cpu_cores}", "memory": f"{int(ram_gb)}Gi"},
        "limits":   {"cpu": f"{cpu_cores * 2}", "memory": f"{int(ram_gb * 1.5)}Gi"},
        "min_replicas": min_replicas,
        "max_replicas": min_replicas * 4,
    }

result = calculate_resources(
    model_size_b=7.0,
    precision='int4',
    requests_per_sec=50,
    p95_latency_target_ms=500,
)
for k, v in result.items():
    print(f"{k:25}: {v}")

# GURU ASKS: Your limits.cpu is 2x your requests.cpu.
# Under K8s QoS, what class does this pod get? What happens during a node memory pressure event?`,
    challenges: [
      {
        level: 1,
        title: 'Health Probe Design',
        objective: 'Design startup, readiness, and liveness probes for an ML inference service that takes 45s to load.',
        hint: 'startup_probe buys time during cold start. readiness controls traffic. liveness restarts zombie processes.',
        concepts: ['K8s health probes', 'Cold start', 'QoS', 'Rolling deployments'],
        guruProbe: 'Your readiness probe passes after model load. But what if the model is loaded but the GPU is saturated and requests are queuing for 10s? Is the pod "ready"? How would you encode queue depth into a readiness check?',
        starterCode: `# Challenge 1: Health Probe Strategy for ML Services

# Scenario:
# - Model load time: ~45 seconds
# - Inference p95: ~400ms
# - Sometimes the model gets into a bad state (OOM, deadlock) — needs restart
# - Zero-downtime rolling deploys required

probe_config = {
    "startup_probe": {
        # TODO: How many seconds should K8s allow for startup?
        # periodSeconds * failureThreshold = max startup time
        "http_get": {"path": "/health/startup", "port": 8080},
        "period_seconds": None,      # fill in
        "failure_threshold": None,   # fill in
        "initial_delay_seconds": None,
    },
    "readiness_probe": {
        # TODO: When is the pod ready to receive traffic?
        # Must be responsive: too slow = traffic drops during rolling deploy
        "http_get": {"path": "/health/ready", "port": 8080},
        "period_seconds": None,
        "failure_threshold": None,
        "timeout_seconds": None,
    },
    "liveness_probe": {
        # TODO: When should K8s restart the pod?
        # Too aggressive = restart loops. Too lenient = zombie processes.
        "http_get": {"path": "/health/live", "port": 8080},
        "period_seconds": None,
        "failure_threshold": None,
    },
}

# Also implement the three health endpoints:
def startup_check(model_loaded: bool) -> dict:
    # TODO: {"status": "ok"} only when model is fully loaded
    pass

def readiness_check(model_loaded: bool, queue_depth: int, max_queue: int = 50) -> dict:
    # TODO: ready when loaded AND queue is not full
    pass

def liveness_check(last_successful_inference_ago_sec: float) -> dict:
    # TODO: alive unless no successful inference for too long
    pass`,
      },
    ],
  },
];

// ═══════════════════════════════════════════════════════════════
// GURU SOCRATIC PROMPT BUILDER
// ═══════════════════════════════════════════════════════════════
function buildGuruPrompt(lab, code, challenge = null) {
  const challengeCtx = challenge
    ? `\n\nActive Challenge: Level ${challenge.level} — "${challenge.title}"\nObjective: ${challenge.objective}\nGuru's probe question: ${challenge.guruProbe}`
    : '';

  return `${lab.guruSystemPrompt}${challengeCtx}

Engineer's code:
\`\`\`${lab.technologies[0]?.includes('SQL') ? 'sql' : 'python'}
${code.slice(0, 3000)}
\`\`\`

Respond EXACTLY in this format — no deviations:

▸ WHAT I SEE
[1-2 sentences. Specific. What the code actually does, any bugs spotted immediately.]

▸ GURU CHALLENGES YOU
[One pointed question. Not generic. Attack the weakest assumption or missing edge case.]

▸ ONE HINT
[One concrete, specific hint. Not a solution. A direction.]

▸ WHAT TO STUDY NEXT
[One concept or technique name + why it matters here. e.g. "Read: Exactly-once semantics in Kafka — your current approach is at-most-once."]`;
}

// ═══════════════════════════════════════════════════════════════
// SMALL COMPONENTS
// ═══════════════════════════════════════════════════════════════
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const StatusDot = ({ status }) => {
  const c = status === 'LIVE' ? K.green : K.yellow;
  return (
    <View style={[ui.statusRow]}>
      <View style={[ui.statusDot, { backgroundColor: c }]} />
      <Text style={[ui.statusText, { color: c }]}>{status}</Text>
    </View>
  );
};

const Tag = ({ label, color }) => (
  <View style={[ui.tag, { borderColor: (color || K.dim) + '44' }]}>
    <Text style={[ui.tagText, { color: color || K.dim }]}>{label}</Text>
  </View>
);

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
export default function AIPlaygroundScreen() {
  const [selectedLab, setSelectedLab]       = useState(null);
  const [activeTrack, setActiveTrack]       = useState('all');
  const [activeView, setActiveView]         = useState('labs');    // 'labs' | 'paths'
  const [activeLabTab, setActiveLabTab]     = useState('code');    // 'code' | 'challenges' | 'about'
  const [code, setCode]                     = useState('');
  const [terminalLines, setTerminalLines]   = useState([]);
  const [isRunning, setIsRunning]           = useState(false);
  const [showTerminal, setShowTerminal]     = useState(false);
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [completedIds, setCompletedIds]     = useState(new Set());
  const [guruMode, setGuruMode]             = useState(true);

  const terminalRef  = useRef(null);
  const fadeAnim     = useRef(new Animated.Value(0)).current;
  const slideAnim    = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]).start();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tracks = [
    { id: 'all',  label: 'All',             color: K.cyan },
    { id: 'ai',   label: '⟠ AI Eng',        color: K.cyan },
    { id: 'data', label: '⬡ Data Eng',      color: K.green },
    { id: 'fde',  label: '◆ FDE',           color: K.amber },
  ];

  const filteredLabs = activeTrack === 'all'
    ? LABS
    : LABS.filter(l => l.trackId === activeTrack);

  const appendTerminal = (line) => {
    setTerminalLines(prev => [...prev, line]);
    setTimeout(() => terminalRef.current?.scrollToEnd({ animated: true }), 80);
  };

  // ═══════════════════════════════════════════════════════════
  // RUN CODE — Socratic Guru response
  // ═══════════════════════════════════════════════════════════
  const handleRun = async () => {
    if (!code.trim() || isRunning) return;
    setIsRunning(true);
    setShowTerminal(true);
    setTerminalLines([]);

    appendTerminal(`┌─ GURU / ${selectedLab.title}`);
    appendTerminal(`│  Analysing your code...`);
    await sleep(300);
    appendTerminal(`│`);

    try {
      const prompt = buildGuruPrompt(selectedLab, code, activeChallenge);
      const response = await callGemini(prompt);
      const lines = response.split('\n');

      for (const line of lines) {
        await sleep(18 + Math.random() * 22);
        appendTerminal(`│  ${line}`);
      }

      appendTerminal(`│`);
      appendTerminal(`└─ ${activeChallenge ? '🎯 Challenge in progress — answer the probe before moving on.' : '✦ Keep iterating.'}`);

      // Mark challenge attempted
      if (activeChallenge) {
        setCompletedIds(prev => new Set([...prev, `${selectedLab.id}:${activeChallenge.level}`]));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendTerminal(`│  ✗ ${msg}`);
      appendTerminal(`└─ Connection issue. Try again.`);
    }

    setIsRunning(false);
  };

  const openLab = (lab) => {
    setSelectedLab(lab);
    setCode(lab.starterCode);
    setTerminalLines([]);
    setShowTerminal(false);
    setActiveChallenge(null);
    setActiveLabTab('code');
  };

  const startChallenge = (challenge) => {
    setActiveChallenge(challenge);
    setCode(challenge.starterCode);
    setTerminalLines([]);
    setShowTerminal(false);
    setActiveLabTab('code');
  };

  // ═══════════════════════════════════════════════════════════
  // LAB SESSION VIEW
  // ═══════════════════════════════════════════════════════════
  if (selectedLab) {
    const challenges = selectedLab.challenges || [];
    const labCompleted = challenges.filter(c => completedIds.has(`${selectedLab.id}:${c.level}`)).length;
    const C = selectedLab.color;

    return (
      <SafeAreaView style={ui.safe}>
        <StatusBar barStyle="light-content" />

        {/* Header */}
        <View style={[ui.labHeader, { borderBottomColor: C + '25' }]}>
          <View style={ui.labHeaderRow}>
            <TouchableOpacity
              onPress={() => { setSelectedLab(null); setActiveChallenge(null); }}
              style={ui.backBtn}
            >
              <Text style={[ui.backText, { color: C }]}>‹ Labs</Text>
            </TouchableOpacity>
            <StatusDot status={selectedLab.status} />
          </View>
          <View style={ui.labTitleRow}>
            <View style={[ui.labIconBox, { backgroundColor: selectedLab.glow, borderColor: C + '30' }]}>
              <Text style={{ fontSize: 22 }}>{selectedLab.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ui.labTitle}>{selectedLab.title}</Text>
              <Text style={[ui.labTrack, { color: C }]}>{selectedLab.track}</Text>
            </View>
            {/* Guru Mode Toggle */}
            <TouchableOpacity
              onPress={() => setGuruMode(g => !g)}
              style={[ui.guruToggle, { borderColor: guruMode ? C + '66' : K.border }]}
            >
              <Text style={[ui.guruToggleText, { color: guruMode ? C : K.dim }]}>
                {guruMode ? '⟠ GURU ON' : '⟠ GURU OFF'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tabs */}
          <View style={ui.labTabs}>
            {[
              { key: 'code',       label: '▶ Code' },
              { key: 'challenges', label: `🎯 Challenges${challenges.length ? ` (${labCompleted}/${challenges.length})` : ''}` },
              { key: 'about',      label: '◉ About' },
            ].map(tab => (
              <TouchableOpacity
                key={tab.key}
                style={[ui.labTab, activeLabTab === tab.key && { borderBottomColor: C, borderBottomWidth: 2 }]}
                onPress={() => setActiveLabTab(tab.key)}
              >
                <Text style={[ui.labTabText, activeLabTab === tab.key && { color: C }]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* ══════ CODE TAB ══════ */}
          {activeLabTab === 'code' && (
            <View style={ui.tabPad}>
              {/* Challenge banner */}
              {activeChallenge && (
                <View style={[ui.challengeBanner, { backgroundColor: C + '0D', borderColor: C + '33' }]}>
                  <View style={ui.challengeBannerHead}>
                    <Text style={[ui.challengeLevel, { color: C }]}>
                      CHALLENGE {activeChallenge.level}
                    </Text>
                    <TouchableOpacity
                      onPress={() => { setActiveChallenge(null); setCode(selectedLab.starterCode); }}
                      style={[ui.exitBtn, { borderColor: C + '44' }]}
                    >
                      <Text style={{ color: C, fontSize: 11, fontWeight: '700' }}>✕ Exit</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={ui.challengeTitle}>{activeChallenge.title}</Text>
                  <Text style={ui.challengeObj}>{activeChallenge.objective}</Text>
                  <View style={ui.conceptRow}>
                    {activeChallenge.concepts.map((c, i) => (
                      <Tag key={i} label={c} color={C} />
                    ))}
                  </View>
                  <View style={ui.hintBox}>
                    <Text style={[ui.hintLabel, { color: K.amber }]}>💡 Hint</Text>
                    <Text style={ui.hintText}>{activeChallenge.hint}</Text>
                  </View>
                  {guruMode && (
                    <View style={[ui.guruProbeBox, { borderColor: C + '44', backgroundColor: C + '08' }]}>
                      <Text style={[ui.guruProbeLabel, { color: C }]}>⟠ GURU PROBE</Text>
                      <Text style={ui.guruProbeText}>{activeChallenge.guruProbe}</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Editor */}
              <View style={[ui.editor, { borderColor: C + '20' }]}>
                <View style={[ui.editorBar, { borderBottomColor: C + '18' }]}>
                  <View style={ui.editorDots}>
                    {[K.red, K.yellow, K.green].map((c, i) => (
                      <View key={i} style={[ui.editorDot, { backgroundColor: c }]} />
                    ))}
                  </View>
                  <Text style={ui.editorFile}>
                    {activeChallenge ? `challenge_${activeChallenge.level}.py` : 'main.py'}
                  </Text>
                  <View style={{ flex: 1 }} />
                  <Tag label={selectedLab.technologies[0]} color={C} />
                </View>
                <TextInput
                  style={ui.codeInput}
                  value={code}
                  onChangeText={setCode}
                  multiline
                  scrollEnabled
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  keyboardAppearance="dark"
                />
              </View>

              {/* Run Button */}
              <TouchableOpacity
                style={[ui.runBtn, { borderColor: C + '55', backgroundColor: C + '12' }, isRunning && { opacity: 0.55 }]}
                onPress={handleRun}
                disabled={isRunning}
              >
                {isRunning ? (
                  <View style={ui.runBtnRow}>
                    <ActivityIndicator size="small" color={C} />
                    <Text style={[ui.runBtnText, { color: C }]}>  Guru is thinking...</Text>
                  </View>
                ) : (
                  <Text style={[ui.runBtnText, { color: C }]}>
                    {guruMode ? '⟠ Ask Guru' : '▶ Run Code'}
                  </Text>
                )}
              </TouchableOpacity>

              {/* Terminal */}
              {showTerminal && (
                <View style={ui.terminal}>
                  <View style={[ui.terminalBar, { borderBottomColor: C + '20' }]}>
                    <Text style={ui.terminalTitle}>⬡ GURU OUTPUT</Text>
                    <TouchableOpacity onPress={() => { setShowTerminal(false); setTerminalLines([]); }}>
                      <Text style={{ color: K.dim, fontSize: 15 }}>✕</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    ref={terminalRef}
                    style={ui.terminalScroll}
                    onContentSizeChange={() => terminalRef.current?.scrollToEnd({ animated: true })}
                  >
                    {terminalLines.map((line, i) => (
                      <Text key={i} style={[
                        ui.terminalLine,
                        line.startsWith('│  ▸') && { color: C, fontWeight: '700' },
                        line.includes('GURU CHALLENGES') && { color: K.amber },
                        line.includes('✗') && { color: K.red },
                        line.includes('✦') && { color: K.green },
                      ]}>
                        {line}
                      </Text>
                    ))}
                    {isRunning && (
                      <Text style={[ui.terminalLine, { color: K.dim }]}>│  ▌</Text>
                    )}
                  </ScrollView>
                </View>
              )}

              <View style={{ height: 40 }} />
            </View>
          )}

          {/* ══════ CHALLENGES TAB ══════ */}
          {activeLabTab === 'challenges' && (
            <View style={ui.tabPad}>
              {challenges.length === 0 ? (
                <View style={ui.empty}>
                  <Text style={ui.emptyIcon}>🚧</Text>
                  <Text style={ui.emptyTitle}>Challenges loading</Text>
                  <Text style={ui.emptyDesc}>
                    Guru is crafting challenges for {selectedLab.title}.{'\n'}
                    Try the sandbox in the meantime.
                  </Text>
                </View>
              ) : (
                <>
                  {/* Progress */}
                  <View style={ui.progressBar}>
                    <View style={[ui.progressFill, { width: `${(labCompleted / challenges.length) * 100}%`, backgroundColor: C }]} />
                  </View>
                  <Text style={ui.progressLabel}>{labCompleted}/{challenges.length} completed</Text>

                  {challenges.map((ch, idx) => {
                    const done = completedIds.has(`${selectedLab.id}:${ch.level}`);
                    const active = activeChallenge?.level === ch.level;
                    return (
                      <TouchableOpacity
                        key={ch.level}
                        style={[ui.challengeCard, { borderColor: active ? C + '66' : done ? K.green + '33' : K.border }, active && { backgroundColor: C + '08' }]}
                        onPress={() => startChallenge(ch)}
                      >
                        <View style={ui.challengeCardHead}>
                          <View style={[ui.levelBadge, { backgroundColor: done ? K.green + '20' : C + '15', borderColor: done ? K.green + '44' : C + '30' }]}>
                            <Text style={[ui.levelBadgeText, { color: done ? K.green : C }]}>
                              {done ? '✓' : ch.level}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={ui.cCardTitle}>{ch.title}</Text>
                            <Text style={ui.cCardObj}>{ch.objective}</Text>
                          </View>
                        </View>
                        <View style={ui.conceptRow}>
                          {ch.concepts.map((c, i) => <Tag key={i} label={c} color={C} />)}
                        </View>
                        {guruMode && (
                          <View style={[ui.guruProbeBoxSmall, { borderColor: C + '30' }]}>
                            <Text style={[ui.guruProbeLabelSmall, { color: C }]}>⟠ Probe</Text>
                            <Text style={ui.guruProbeTextSmall} numberOfLines={2}>{ch.guruProbe}</Text>
                          </View>
                        )}
                        <Text style={[ui.startChallengeText, { color: C }]}>
                          {done ? '↻ Redo' : active ? '● In Progress' : '▶ Start'}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </>
              )}
              <View style={{ height: 40 }} />
            </View>
          )}

          {/* ══════ ABOUT TAB ══════ */}
          {activeLabTab === 'about' && (
            <View style={ui.tabPad}>
              <Text style={ui.aboutDesc}>{selectedLab.description}</Text>

              <Text style={ui.sectionLabel}>TECHNOLOGIES</Text>
              <View style={ui.conceptRow}>
                {selectedLab.technologies.map((t, i) => <Tag key={i} label={t} color={C} />)}
              </View>

              <Text style={ui.sectionLabel}>WHAT YOU WILL LEARN</Text>
              {selectedLab.features.map((f, i) => (
                <View key={i} style={ui.featureRow}>
                  <Text style={[ui.featureDot, { color: C }]}>▸</Text>
                  <Text style={ui.featureText}>{f}</Text>
                </View>
              ))}

              <Text style={ui.sectionLabel}>COMMUNITY</Text>
              <View style={ui.statsRow}>
                {[
                  { label: 'Engineers', value: selectedLab.stats.users },
                  { label: 'Runs',      value: selectedLab.stats.runs },
                  { label: 'Rating',    value: `★ ${selectedLab.stats.rating}` },
                ].map((s, i) => (
                  <View key={i} style={ui.statPill}>
                    <Text style={ui.statValue}>{s.value}</Text>
                    <Text style={ui.statLabel}>{s.label}</Text>
                  </View>
                ))}
              </View>

              <View style={{ height: 40 }} />
            </View>
          )}

        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════════════════════════
  // LAB LIST VIEW
  // ═══════════════════════════════════════════════════════════
  return (
    <SafeAreaView style={ui.safe}>
      <StatusBar barStyle="light-content" />
      <Animated.View style={[{ flex: 1 }, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

        {/* Header */}
        <View style={ui.header}>
          <Text style={ui.headerEye}>KESANDU / LABFORGE</Text>
          <Text style={ui.headerTitle}>AI Playground</Text>
          <Text style={ui.headerSub}>Build. Get challenged. Think deeper.</Text>
          <View style={ui.headerMeta}>
            <View style={[ui.guruBadge, { borderColor: K.cyan + '44' }]}>
              <Text style={[ui.guruBadgeText, { color: K.cyan }]}>⟠ Guru Mode Active</Text>
            </View>
            <Text style={ui.headerStats}>
              {completedIds.size} challenges done
            </Text>
          </View>
        </View>

        {/* Track Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={ui.filterScroll} contentContainerStyle={{ paddingHorizontal: 16 }}>
          {tracks.map(t => (
            <TouchableOpacity
              key={t.id}
              style={[ui.filterChip, activeTrack === t.id && { backgroundColor: t.color + '18', borderColor: t.color + '55' }]}
              onPress={() => setActiveTrack(t.id)}
            >
              <Text style={[ui.filterChipText, activeTrack === t.id && { color: t.color }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {filteredLabs.map(lab => {
            const challenges = lab.challenges || [];
            const done = challenges.filter(c => completedIds.has(`${lab.id}:${c.level}`)).length;
            const C = lab.color;

            return (
              <TouchableOpacity
                key={lab.id}
                style={[ui.labCard, { borderColor: C + '18' }]}
                onPress={() => openLab(lab)}
                activeOpacity={0.8}
              >
                {/* Glow */}
                <View style={[ui.labGlow, { backgroundColor: lab.glow }]} />

                <View style={ui.labCardTop}>
                  <View style={[ui.labCardIcon, { backgroundColor: lab.glow, borderColor: C + '25' }]}>
                    <Text style={{ fontSize: 22 }}>{lab.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={ui.labCardTitle}>{lab.title}</Text>
                    <Text style={[ui.labCardTrack, { color: C }]}>{lab.track}</Text>
                  </View>
                  <View style={ui.labCardRight}>
                    <StatusDot status={lab.status} />
                    <Tag label={lab.tier} color={C} />
                  </View>
                </View>

                <Text style={ui.labCardDesc} numberOfLines={2}>{lab.description}</Text>

                {/* Progress */}
                {challenges.length > 0 && (
                  <View style={ui.labProgress}>
                    <View style={ui.labProgressBg}>
                      <View style={[ui.labProgressFill, { width: `${(done / challenges.length) * 100}%`, backgroundColor: C }]} />
                    </View>
                    <Text style={[ui.labProgressText, { color: C }]}>{done}/{challenges.length} challenges</Text>
                  </View>
                )}

                <View style={ui.labCardFoot}>
                  <View style={ui.labCardTech}>
                    {lab.technologies.slice(0, 3).map((t, i) => (
                      <Tag key={i} label={t} color={C} />
                    ))}
                    {lab.technologies.length > 3 && (
                      <Text style={[ui.labCardMore, { color: K.muted }]}>+{lab.technologies.length - 3}</Text>
                    )}
                  </View>
                  <View style={[ui.openBtn, { borderColor: C + '55', backgroundColor: C + '12' }]}>
                    <Text style={[ui.openBtnText, { color: C }]}>Open →</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

// ═══════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════
const ui = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: K.deep },

  // Header
  header:      { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: K.border },
  headerEye:   { fontSize: 10, fontWeight: '800', color: K.muted, letterSpacing: 4, marginBottom: 4, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  headerTitle: { fontSize: 30, fontWeight: '900', color: K.fg, letterSpacing: -0.5 },
  headerSub:   { fontSize: 13, color: K.dim, marginTop: 4 },
  headerMeta:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  headerStats: { fontSize: 11, color: K.muted, fontWeight: '600' },
  guruBadge:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, borderWidth: 1 },
  guruBadgeText: { fontSize: 11, fontWeight: '700' },

  // Filter
  filterScroll: { maxHeight: 52, paddingVertical: 8 },
  filterChip:   { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: K.border, marginRight: 8, backgroundColor: K.surface },
  filterChipText: { fontSize: 13, color: K.dim, fontWeight: '600' },

  // Lab Cards
  labCard:     { backgroundColor: K.surface, borderRadius: 18, padding: 18, marginBottom: 14, borderWidth: 1, overflow: 'hidden' },
  labGlow:     { position: 'absolute', top: -40, right: -40, width: 140, height: 140, borderRadius: 70 },
  labCardTop:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  labCardIcon: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  labCardTitle: { fontSize: 17, fontWeight: '800', color: K.fg },
  labCardTrack: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  labCardRight: { gap: 6, alignItems: 'flex-end' },
  labCardDesc: { fontSize: 13, color: K.dim, lineHeight: 19, marginBottom: 12 },
  labProgress: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  labProgressBg: { flex: 1, height: 4, backgroundColor: K.raised, borderRadius: 2, overflow: 'hidden' },
  labProgressFill: { height: '100%', borderRadius: 2 },
  labProgressText: { fontSize: 11, fontWeight: '700', minWidth: 80, textAlign: 'right' },
  labCardFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  labCardTech: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 },
  labCardMore: { fontSize: 11, alignSelf: 'center', marginLeft: 2 },
  openBtn:     { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  openBtnText: { fontSize: 13, fontWeight: '700' },

  // Status & Tags
  statusRow:   { flexDirection: 'row', alignItems: 'center', gap: 5 },
  statusDot:   { width: 6, height: 6, borderRadius: 3 },
  statusText:  { fontSize: 10, fontWeight: '700' },
  tag:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, borderWidth: 1, marginRight: 4, marginBottom: 4 },
  tagText:     { fontSize: 10, fontWeight: '600' },

  // Lab Session Header
  labHeader:   { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 0, borderBottomWidth: 1 },
  labHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  backBtn:     { paddingVertical: 4 },
  backText:    { fontSize: 16, fontWeight: '700' },
  labTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  labIconBox:  { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  labTitle:    { fontSize: 20, fontWeight: '800', color: K.fg },
  labTrack:    { fontSize: 11, fontWeight: '600', marginTop: 2 },
  guruToggle:  { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  guruToggleText: { fontSize: 11, fontWeight: '700' },
  labTabs:     { flexDirection: 'row' },
  labTab:      { paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  labTabText:  { fontSize: 12, color: K.dim, fontWeight: '600' },

  // Tab Content
  tabPad:      { padding: 16 },

  // Challenge Banner
  challengeBanner: { borderRadius: 14, padding: 16, borderWidth: 1, marginBottom: 16 },
  challengeBannerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  challengeLevel: { fontSize: 10, fontWeight: '800', letterSpacing: 2 },
  exitBtn:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  challengeTitle: { fontSize: 17, fontWeight: '700', color: K.fg, marginBottom: 4 },
  challengeObj: { fontSize: 13, color: K.dim, lineHeight: 19, marginBottom: 10 },
  conceptRow:  { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  hintBox:     { backgroundColor: K.raised, borderRadius: 10, padding: 12, marginBottom: 10 },
  hintLabel:   { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  hintText:    { fontSize: 13, color: K.dim, lineHeight: 19 },
  guruProbeBox: { borderRadius: 10, padding: 12, borderWidth: 1 },
  guruProbeLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 6 },
  guruProbeText: { fontSize: 13, color: K.fg, lineHeight: 20, fontStyle: 'italic' },
  guruProbeBoxSmall: { borderRadius: 8, padding: 10, borderWidth: 1, marginBottom: 10 },
  guruProbeLabelSmall: { fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 4 },
  guruProbeTextSmall: { fontSize: 12, color: K.dim, lineHeight: 17 },

  // Editor
  editor:      { backgroundColor: K.surface, borderRadius: 14, overflow: 'hidden', borderWidth: 1, marginBottom: 12 },
  editorBar:   { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  editorDots:  { flexDirection: 'row', gap: 5 },
  editorDot:   { width: 10, height: 10, borderRadius: 5 },
  editorFile:  { fontSize: 11, color: K.muted, fontWeight: '500', flex: 1 },
  codeInput:   {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12, color: K.green, padding: 16,
    minHeight: 260, maxHeight: 420,
    textAlignVertical: 'top', lineHeight: 20,
    backgroundColor: K.deep,
  },

  // Run Button
  runBtn:      { borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, marginBottom: 14 },
  runBtnRow:   { flexDirection: 'row', alignItems: 'center' },
  runBtnText:  { fontSize: 14, fontWeight: '800' },

  // Terminal
  terminal:    { backgroundColor: K.deep, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: K.border },
  terminalBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
  terminalTitle: { fontSize: 11, color: K.dim, fontWeight: '700', letterSpacing: 1 },
  terminalScroll: { maxHeight: 380, padding: 14 },
  terminalLine: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 12, color: K.cyan, lineHeight: 20,
  },

  // Challenges Tab
  progressBar: { height: 5, backgroundColor: K.raised, borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progressFill: { height: '100%', borderRadius: 3 },
  progressLabel: { fontSize: 11, color: K.muted, fontWeight: '600', marginBottom: 16 },
  challengeCard: { backgroundColor: K.surface, borderRadius: 14, padding: 16, borderWidth: 1, marginBottom: 12 },
  challengeCardHead: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  levelBadge:  { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  levelBadgeText: { fontSize: 14, fontWeight: '900' },
  cCardTitle:  { fontSize: 15, fontWeight: '700', color: K.fg },
  cCardObj:    { fontSize: 12, color: K.dim, marginTop: 2, lineHeight: 17 },
  startChallengeText: { fontSize: 12, fontWeight: '700', textAlign: 'center', paddingTop: 10, borderTopWidth: 1, borderTopColor: K.border },

  // About Tab
  aboutDesc:   { fontSize: 14, color: K.dim, lineHeight: 22, marginBottom: 20 },
  sectionLabel: { fontSize: 10, fontWeight: '800', color: K.muted, letterSpacing: 2, marginBottom: 10, marginTop: 4 },
  featureRow:  { flexDirection: 'row', gap: 8, marginBottom: 8 },
  featureDot:  { fontSize: 14, marginTop: 1 },
  featureText: { fontSize: 14, color: K.dim, flex: 1, lineHeight: 20 },
  statsRow:    { flexDirection: 'row', gap: 8 },
  statPill:    { flex: 1, alignItems: 'center', backgroundColor: K.raised, borderRadius: 12, paddingVertical: 12, borderWidth: 1, borderColor: K.border },
  statValue:   { fontSize: 16, fontWeight: '800', color: K.fg },
  statLabel:   { fontSize: 10, color: K.muted, marginTop: 2 },

  // Empty State
  empty:       { alignItems: 'center', paddingVertical: 60 },
  emptyIcon:   { fontSize: 44, marginBottom: 14 },
  emptyTitle:  { fontSize: 17, fontWeight: '700', color: K.fg, marginBottom: 6 },
  emptyDesc:   { fontSize: 13, color: K.dim, textAlign: 'center', lineHeight: 20 },
});