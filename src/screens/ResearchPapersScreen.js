import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  TextInput, Dimensions, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { askGemini, askGeminiDirect } from '../geminiClient';
const { width } = Dimensions.get('window');

const P = {
  bg: '#080B10',
  ink: '#0C1018',
  card: '#101520',
  panel: '#141C28',
  border: '#1A2235',
  borderLit: '#253045',
  fg: '#E8EEF8',
  fgDim: '#7A90B0',
  fgMuted: '#3A4860',
  gold: '#F0C040',
  goldDim: '#806820',
  green: '#30E8A0',
  red: '#FF4466',
  sky: '#40B8FF',
  teal: '#20D8C0',
  orange: '#FF8844',
  violet: '#9080FF',
};

// ── Flatten messages array into single prompt ─────────────────────────────
function flattenMessages(messages) {
  return messages
    .map(m => `${m.role === 'user' ? 'STUDENT' : 'TUTOR'}: ${m.content}`)
    .join('\n\n');
}

// ── Papers ────────────────────────────────────────────────────────────────
const PAPERS = [
  {
    id: 'attention',
    icon: '🤖',
    title: 'Attention Is All You Need',
    authors: 'Vaswani et al., 2017',
    track: 'AI/ML',
    difficulty: 'Advanced',
    why: 'Every LLM you use — GPT, Claude, Gemini — is built on this. Understanding it deeply separates ML practitioners from tourists.',
    abstract:
      'We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. On two machine translation tasks, these models are superior in quality while being more parallelizable and requiring significantly less time to train.',
    sections: [
      {
        title: 'The Motivation',
        summary:
          "RNNs process sequences step-by-step. This is slow (can't parallelize) and struggles with long-range dependencies due to vanishing gradients. The paper asks: what if we dropped recurrence entirely?",
        socratics: [
          "Why can't RNNs process sequences in parallel? What specifically forces the sequential constraint?",
          'What happens to gradient information in an RNN when the sequence is 512 tokens long?',
          'CNNs can parallelize — why did the authors prefer attention over CNNs for this problem?',
        ],
      },
      {
        title: 'Self-Attention Mechanism',
        summary:
          'Every token creates three vectors: Query (what am I looking for?), Key (what do I contain?), Value (what will I output?). Attention score = softmax(QK^T / √d_k) × V.',
        socratics: [
          'The formula divides by √d_k. What problem does this solve, and what would happen without it?',
          'Attention is O(n²) with sequence length. When does this become a practical problem?',
          'Explain in plain English what "the query attends to the key" actually means for, say, the word "it" in a sentence.',
        ],
      },
      {
        title: 'Multi-Head Attention',
        summary:
          'Instead of one attention function, run h parallel attention heads, then concatenate and project. Each head can learn different relationship types.',
        socratics: [
          'What empirical evidence do the authors give that different heads learn different patterns?',
          "If you're given a budget of d_model=512 dimensions and 8 heads, what is each head's dimension? Why?",
          'Could you achieve the same expressivity with one large attention head? What would be the cost?',
        ],
      },
      {
        title: 'Positional Encoding',
        summary:
          "Self-attention is permutation-invariant — it doesn't know word order. Sinusoidal positional encodings inject position information as additive vectors.",
        socratics: [
          'Prove that pure self-attention (no positional encoding) would give identical output for "dog bites man" and "man bites dog".',
          'Why sinusoidal functions specifically? What property do they have that makes them useful for positions?',
          'What are learned positional encodings and when might they outperform sinusoidal ones?',
        ],
      },
    ],
    bigIdeas: [
      'Parallelism over recurrence — training speed was the key unlocking factor',
      'Attention as a soft lookup table — any token can directly attend to any other',
      'Inductive bias reduction — Transformers have fewer assumptions than RNNs/CNNs',
    ],
    critiques: [
      'O(n²) memory and compute makes long sequences expensive — no solution in this paper',
      'No positional inductive bias: must learn position from scratch (or inject it)',
      'The ablation study is thin — hard to know which design choices actually matter',
      'Claims to remove recurrence but the decoder still has auto-regressive generation',
    ],
    examQ:
      "Explain the Transformer architecture to a software engineer who knows ML basics but hasn't read this paper. Cover: why it was needed, how self-attention works, and what the main limitation is.",
  },
  {
    id: 'mapreduce',
    icon: '🗺️',
    title: 'MapReduce: Simplified Data Processing',
    authors: 'Dean & Ghemawat, Google 2004',
    track: 'Data Engineering',
    difficulty: 'Medium',
    why: "Understanding MapReduce shows you why Spark, Flink, and modern data systems are designed the way they are. It's the original pattern for distributed data processing.",
    abstract:
      'MapReduce is a programming model and associated implementation for processing and generating large data sets. Users specify a map function that processes a key/value pair to generate intermediate key/value pairs, and a reduce function that merges all intermediate values associated with the same intermediate key.',
    sections: [
      {
        title: 'The Programming Model',
        summary:
          'Two functions: Map(k1,v1) → list(k2,v2) and Reduce(k2, list(v2)) → list(v2). The framework handles distribution, parallelism, and fault tolerance. Users write only business logic.',
        socratics: [
          'Why just two operations — Map and Reduce? What algorithmic property makes this sufficient for so many tasks?',
          "What class of problems doesn't fit the MapReduce model well? Give a concrete example.",
          'The paper frames this as "for programmers without distributed systems experience." What complexity is hidden from them?',
        ],
      },
      {
        title: 'Fault Tolerance',
        summary:
          'Workers are assumed to fail. The master re-executes map tasks on failure (output is local). Reduce tasks write to GFS so partial results survive.',
        socratics: [
          'Map tasks must be idempotent to be safely re-executed. What happens if your map function has a side effect?',
          'Why must completed map tasks be re-executed on worker failure, but completed reduce tasks need not be?',
          "What is the master's single point of failure, and why did the authors consider it acceptable?",
        ],
      },
      {
        title: 'Data Locality Optimization',
        summary:
          'Network bandwidth is the bottleneck. The scheduler tries to run map tasks on machines that already have the input data stored locally (GFS replicas).',
        socratics: [
          'In 2004, why was network bandwidth the bottleneck rather than CPU or disk?',
          'If GFS stores 3 replicas of each block, what is the probability that no replica is on an idle machine?',
          'How has cloud computing changed the relevance of this optimization?',
        ],
      },
      {
        title: 'Performance Results',
        summary:
          'On a cluster of 1800 machines: grep over 1TB in 150 seconds, sort of 1TB in 891 seconds. The key metric is time-to-result, not throughput.',
        socratics: [
          'The sort benchmark was 891 seconds for 1TB. What was the bottleneck — compute, disk, or network? How can you tell?',
          'The paper shows a "backup tasks" optimization. What problem does it solve and how?',
          "What would Spark's time be on the same benchmark, and why?",
        ],
      },
    ],
    bigIdeas: [
      'Fault tolerance through re-execution, not checkpointing — simpler and sufficient',
      'Data locality as a first-class scheduling concern — move compute to data, not data to compute',
      'Restricted programming model enables massive automation of distribution',
    ],
    critiques: [
      'No support for iteration — machine learning is iterative, so MapReduce is a poor fit',
      "Every job starts from disk — no in-memory caching between stages (Spark's killer feature)",
      'The shuffle phase is a global synchronization barrier — a major latency source',
      'Too low-level for most analysts — SQL over MapReduce (Hive) was quickly needed',
    ],
    examQ:
      "You're a senior engineer in 2024. A junior asks why we use Spark instead of MapReduce. Explain the core limitation of MapReduce that Spark solves, and describe a concrete scenario where the difference matters.",
  },
  {
    id: 'bigtable',
    icon: '📊',
    title: 'Bigtable: A Distributed Storage System',
    authors: 'Chang et al., Google 2006',
    track: 'Databases',
    difficulty: 'Expert',
    why: "Bigtable's design decisions — sparse rows, column families, LSM trees — directly influenced Cassandra, HBase, DynamoDB, and every wide-column store in production today.",
    abstract:
      'Bigtable is a distributed storage system for managing structured data designed to scale to a very large size: petabytes of data across thousands of commodity servers. Many Google products use Bigtable, including web indexing, Google Earth, and Google Finance.',
    sections: [
      {
        title: 'The Data Model',
        summary:
          'A sparse, distributed, persistent sorted multi-dimensional map: (row, column, timestamp) → value. Rows are sorted lexicographically. Column families are the unit of access control and compression.',
        socratics: [
          'Why is the primary key (row, column, timestamp) rather than just (row, column)? What does timestamp enable?',
          'The paper says rows are sorted lexicographically. How would you design a row key for a web crawl to maximize locality?',
          'What is a "column family" and why is it the unit of compression rather than individual columns?',
        ],
      },
      {
        title: 'Tablet Architecture & SSTable',
        summary:
          'Tables are split into tablets (~200MB). Each tablet is served by exactly one tablet server. Data is stored in SSTables — immutable sorted files on GFS.',
        socratics: [
          'SSTables are immutable — you never update them in place. How then do you handle updates and deletes?',
          'Why exactly one tablet server per tablet? What would happen with two servers serving the same tablet?',
          'Trace a write request from client to durable storage. How many network round trips minimum?',
        ],
      },
      {
        title: 'Compaction',
        summary:
          'Three levels: minor compaction (memtable → SSTable), merging compaction (few SSTables → one), major compaction (all SSTables → one, removes deleted data permanently).',
        socratics: [
          'Without major compaction, what happens to deleted data over time? Why is this a problem?',
          'Compaction is I/O intensive and competes with serving live traffic. How does Bigtable manage this tension?',
          "How does the number of SSTables affect read performance? What's the worst case for a point lookup?",
        ],
      },
      {
        title: 'Real-World Performance',
        summary:
          'Results across 8 applications including web indexing, Google Analytics, and Personalization. Read performance varies 10x across use cases due to access pattern differences.',
        socratics: [
          'Random reads are 1,200 per second per server. Sequential reads are 2,000+. Why the difference with an immutable sorted structure?',
          'Google Analytics uses Bigtable for write-heavy analytics. What schema design makes this work efficiently?',
          'The paper reports "tablet server failures" as routine. What does this say about their reliability assumptions?',
        ],
      },
    ],
    bigIdeas: [
      'Immutable storage (SSTable) + write-ahead log enables both durability and high write throughput',
      'Hierarchical tablet location (like a B+ tree) solves the distributed directory problem',
      'Column families as the schema unit — enforced grouping improves compression and access patterns',
    ],
    critiques: [
      'Single tablet server per tablet = hot spot risk; no intra-tablet parallelism',
      'No cross-row transactions in original design — applications must handle consistency',
      'Tightly coupled to GFS/Chubby — not portable outside Google infrastructure',
      'Row key design completely on the user — poor key design causes severe hot spots',
    ],
    examQ:
      "A startup asks whether to use Bigtable (Cloud Bigtable) or PostgreSQL for a sensor data pipeline receiving 500K writes/sec from IoT devices, needing 90-day retention and time-range queries. Walk through your decision.",
  },
  {
    id: 'raft',
    icon: '🤝',
    title: 'In Search of an Understandable Consensus Algorithm (Raft)',
    authors: 'Ongaro & Ousterhout, 2014',
    track: 'Distributed Systems',
    difficulty: 'Expert',
    why: 'Raft is how etcd, CockroachDB, TiKV, and dozens of production systems achieve distributed consensus. Understanding it gives you the mental model for correctness in distributed systems.',
    abstract:
      'Raft is a consensus algorithm designed as an alternative to Paxos. It was meant to be more understandable than Paxos but equivalent to it in fault-tolerance and performance. Raft decomposes consensus into leader election, log replication, and safety.',
    sections: [
      {
        title: 'Leader Election',
        summary:
          "One leader at a time. Leaders are elected via randomized timeouts — if a follower doesn't hear from the leader, it starts an election. Leaders are authoritative for one \"term.\"",
        socratics: [
          'Why randomized timeouts rather than a fixed timeout for all nodes? What failure mode does randomization prevent?',
          'What is a "split vote" and how does the algorithm recover from it?',
          'Two nodes each believe they are the leader for different terms. Can both accept writes simultaneously? Why or why not?',
        ],
      },
      {
        title: 'Log Replication',
        summary:
          'The leader appends to its log, sends AppendEntries RPCs to followers, commits when a majority acknowledges, then tells followers to commit.',
        socratics: [
          'A log entry is "committed" once a majority acknowledges it. Why a majority specifically — why not all nodes?',
          'The leader crashes after committing entry 100 locally but before notifying followers. What happens?',
          'Why does Raft replicate a log rather than just replicating the state machine directly?',
        ],
      },
      {
        title: 'Safety Guarantee',
        summary:
          'The "leader completeness property": if an entry is committed, every future leader will have it. Enforced by the election restriction: only nodes with up-to-date logs can win elections.',
        socratics: [
          'Walk through the specific scenario where a leader with a stale log could corrupt the cluster without the election restriction.',
          'Raft guarantees "at most one leader per term." Prove that two nodes cannot both win an election in the same term.',
          "What is the difference between Raft's safety guarantee and liveness guarantee? Can it violate liveness?",
        ],
      },
      {
        title: 'Comparison to Paxos',
        summary:
          'Paxos is notoriously hard to understand and implement correctly. Raft makes strong structural choices (strong leader, randomized timeouts) to reduce the state space.',
        socratics: [
          "The paper's primary claim is understandability — how did they measure this? Is it a rigorous metric?",
          'What performance does Raft sacrifice for understandability compared to Multi-Paxos?',
          'Name one property of Paxos that Raft deliberately does not have, and explain the trade-off.',
        ],
      },
    ],
    bigIdeas: [
      'Decomposition: separating leader election, log replication, and safety makes the algorithm teachable',
      'Strong leader simplifies the protocol — all complexity routes through one node',
      'Majority quorums ensure any two quorums overlap — guaranteeing the committed log is always reachable',
    ],
    critiques: [
      'Strong leader = throughput bottleneck in geo-distributed deployments with high-latency leader',
      'Understandability claim is measured by a student study — not a rigorous engineering metric',
      'Joint consensus (membership changes) is complex and often implemented incorrectly',
      "Like Paxos, doesn't specify how to handle Byzantine (malicious) failures",
    ],
    examQ:
      'Your team is building a distributed key-value store that must tolerate f node failures. Walk through how Raft handles: (1) a leader crash mid-write, (2) a network partition isolating 2 of 5 nodes, (3) a new node joining the cluster.',
  },
];

// ════════════════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ════════════════════════════════════════════════════════════════════════════
export default function ResearchPapersScreen() {
  const [view, setView] = useState('home');
  const [paper, setPaper] = useState(null);
  const [section, setSection] = useState(null);
  const [sectionIdx, setSectionIdx] = useState(0);

  const [chatHistory, setChatHistory] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [examAnswer, setExamAnswer] = useState('');
  const [examFeedback, setExamFeedback] = useState('');
  const [examLoading, setExamLoading] = useState(false);

  const [completedSections, setCompletedSections] = useState({});
  const [completedPapers, setCompletedPapers] = useState([]);

  const scrollRef = useRef(null);

  const scrollDown = useCallback(
    () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120),
    [],
  );

  // ── Build system prompt ─────────────────────────────────────────────────
  const buildSocraticSystem = useCallback((p, sec) => {
    return `You are a rigorous academic tutor running a Socratic seminar on the paper "${p.title}" by ${p.authors}.

Section being discussed: "${sec.title}"
Section summary: ${sec.summary}

The key Socratic questions for this section are:
${sec.socratics.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Your role:
- Ask ONE question at a time from the list above (or follow-up questions when the student's answer is incomplete)
- When a student answers, evaluate it: acknowledge what's right, correct what's wrong, probe deeper
- NEVER just give the answer — always make the student work for it
- If they're stuck, give a hint that steers without revealing
- After all 3 questions are covered adequately, say "Section complete — you've covered the key ideas here." and give a 2-sentence summary of what they should take away
- Be direct and intellectually demanding. This is graduate-level content.`;
  }, []);

  // ── Start a socratic section ────────────────────────────────────────────
  const openSection = useCallback(
    async (p, sec, si) => {
      setPaper(p);
      setSection(sec);
      setSectionIdx(si);
      setChatHistory([]);
      setInput('');
      setLoading(true);
      setView('socratic');

      const sys = buildSocraticSystem(p, sec);
      const userPrompt = `I'm ready to discuss "${sec.title}" from "${p.title}". Start the Socratic dialogue with the first question.`;

      try {
        const opening = await askGemini(sys, userPrompt);
        setChatHistory([{ role: 'assistant', content: opening }]);
      } catch (err) {
        console.error('[openSection]', err);
        setChatHistory([
          {
            role: 'assistant',
            content: `Let's discuss ${sec.title}. ${sec.socratics[0]}`,
          },
        ]);
      }
      setLoading(false);
    },
    [buildSocraticSystem],
  );

  // ── Send message in socratic session ────────────────────────────────────
  const sendMessage = useCallback(async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput('');
    const newHistory = [...chatHistory, { role: 'user', content: msg }];
    setChatHistory(newHistory);
    setLoading(true);
    scrollDown();

    try {
      const sys = buildSocraticSystem(paper, section);
      const conversationStr = flattenMessages(newHistory);
      const prompt = `CONVERSATION SO FAR:\n${conversationStr}\n\nContinue the Socratic dialogue. Respond to the student's latest answer. Evaluate what's right, correct what's wrong, then ask the next question or probe deeper.`;

      // askGeminiDirect bypasses the cache so conversation turns are never stale
      const reply = await askGeminiDirect(sys, prompt);

      setChatHistory(h => [...h, { role: 'assistant', content: reply }]);

      if (reply.toLowerCase().includes('section complete')) {
        const key = paper.id;
        setCompletedSections(prev => {
          const existing = new Set(prev[key] || []);
          existing.add(sectionIdx);
          return { ...prev, [key]: existing };
        });
      }
      scrollDown();
    } catch (err) {
      console.error('[sendMessage]', err);
      setChatHistory(h => [
        ...h,
        { role: 'assistant', content: `Error: ${err.message}` },
      ]);
    }
    setLoading(false);
  }, [input, loading, chatHistory, paper, section, sectionIdx, buildSocraticSystem, scrollDown]);

  // ── Submit exam answer ──────────────────────────────────────────────────
  const submitExam = useCallback(async () => {
    if (!examAnswer.trim() || examLoading) return;
    setExamLoading(true);

    const sys = `You are a professor grading a final exam question about the paper "${paper.title}".
Be rigorous but fair. Grade on: technical accuracy, depth of understanding, correct identification of trade-offs, and clarity.
Format your response as:
GRADE: [A/B/C/D/F]
SCORE: [0-100]
WHAT YOU NAILED: [specific things done well]
CRITICAL GAPS: [what was missing or wrong]
WHAT A-LEVEL ANSWER INCLUDES: [the key insight or framing they may have missed]`;

    const prompt = `Exam question: ${paper.examQ}\n\nStudent answer: ${examAnswer}`;

    try {
      const feedback = await askGemini(sys, prompt);
      setExamFeedback(feedback);
      if (!completedPapers.includes(paper.id)) {
        setCompletedPapers(prev => [...prev, paper.id]);
      }
      setView('examResult');
    } catch (err) {
      console.error('[submitExam]', err);
      setExamFeedback(`Evaluation failed: ${err.message}`);
      setView('examResult');
    }
    setExamLoading(false);
  }, [examAnswer, examLoading, paper, completedPapers]);

  // ── Parse structured exam feedback ──────────────────────────────────────
  const parseExamFeedback = useCallback(text => {
    const grade = text.match(/GRADE:\s*([A-F][+-]?)/)?.[1];
    const score = text.match(/SCORE:\s*(\d+)/)?.[1];
    const nailed = text.match(/WHAT YOU NAILED:\s*(.+?)(?=CRITICAL|$)/si)?.[1]?.trim();
    const gaps = text.match(/CRITICAL GAPS:\s*(.+?)(?=WHAT A-LEVEL|$)/si)?.[1]?.trim();
    const aLevel = text.match(/WHAT A-LEVEL ANSWER INCLUDES:\s*(.+?)$/si)?.[1]?.trim();
    return { grade, score, nailed, gaps, aLevel };
  }, []);

  // ── Helpers ─────────────────────────────────────────────────────────────
  const diffColor = d =>
    d === 'Medium' ? P.green : d === 'Advanced' ? P.orange : P.red;

  const trackColor = t => {
    if (t === 'AI/ML') return P.violet;
    if (t === 'Data Engineering') return P.sky;
    if (t === 'Databases') return P.teal;
    return P.gold;
  };

  const sectionsDone = p => completedSections[p.id]?.size || 0;

  // ══════════════════════════════════════════════════════════════════════════
  // HOME
  // ══════════════════════════════════════════════════════════════════════════
  if (view === 'home') {
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView style={s.root} contentContainerStyle={{ padding: 20 }}>
          <View style={s.homeHead}>
            <Text style={s.homeEye}>KESANDU</Text>
            <Text style={s.homeH1}>PAPERS</Text>
            <Text style={s.homeSub}>
              Read papers. Defend ideas. Think like a researcher.
            </Text>
          </View>

          <View style={s.howBox}>
            <Text style={s.howTitle}>This is not passive reading.</Text>
            <Text style={s.howBody}>
              Each paper has 3–4 sections. For each section, AI runs a Socratic
              dialogue — asking questions, challenging your answers, and pushing
              until you understand the underlying ideas. Then you take a final
              exam.
            </Text>
          </View>

          {PAPERS.map(p => {
            const done = completedPapers.includes(p.id);
            const secDone = sectionsDone(p);
            const secTotal = p.sections.length;
            const pct = (secDone / secTotal) * 100;
            return (
              <TouchableOpacity
                key={p.id}
                style={[s.card, done && s.cardDone]}
                onPress={() => {
                  setPaper(p);
                  setView('sections');
                }}
                activeOpacity={0.85}
              >
                {done && (
                  <View style={s.donePill}>
                    <Text style={s.donePillText}>DONE</Text>
                  </View>
                )}
                <View style={s.cardRow}>
                  <Text style={s.cardIcon}>{p.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.cardTrack, { color: trackColor(p.track) }]}>
                      {p.track}
                    </Text>
                    <Text style={s.cardTitle}>{p.title}</Text>
                    <Text style={s.cardAuthors}>{p.authors}</Text>
                  </View>
                  <View
                    style={[s.diffPill, { borderColor: diffColor(p.difficulty) }]}
                  >
                    <Text
                      style={[
                        s.diffPillText,
                        { color: diffColor(p.difficulty) },
                      ]}
                    >
                      {p.difficulty}
                    </Text>
                  </View>
                </View>
                <Text style={s.cardWhy}>{p.why}</Text>
                {secDone > 0 && (
                  <View style={s.progWrap}>
                    <View style={s.progBg}>
                      <View style={[s.progFill, { width: `${pct}%` }]} />
                    </View>
                    <Text style={s.progLabel}>
                      {secDone}/{secTotal} sections
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SECTIONS VIEW
  // ══════════════════════════════════════════════════════════════════════════
  if (view === 'sections' && paper) {
    const done = completedSections[paper.id] || new Set();
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.topBar}>
          <TouchableOpacity onPress={() => setView('home')}>
            <Text style={s.back}>← Papers</Text>
          </TouchableOpacity>
          <Text style={s.topBarTitle} numberOfLines={1}>
            {paper.title}
          </Text>
        </View>
        <ScrollView style={s.root} contentContainerStyle={{ padding: 20 }}>
          <View style={s.abstractBox}>
            <Text style={s.abstractLabel}>ABSTRACT</Text>
            <Text style={s.abstractText}>{paper.abstract}</Text>
          </View>

          <View style={s.whyBox}>
            <Text style={s.whyLabel}>WHY THIS MATTERS TO YOU</Text>
            <Text style={s.whyText}>{paper.why}</Text>
          </View>

          <Text style={s.sectionHeading}>Sections — Socratic Dialogue</Text>
          {paper.sections.map((sec, i) => {
            const secDone = done.has(i);
            return (
              <TouchableOpacity
                key={i}
                style={[s.secCard, secDone && s.secCardDone]}
                onPress={() => openSection(paper, sec, i)}
                activeOpacity={0.85}
              >
                <View style={s.secCardRow}>
                  <View
                    style={[s.secNum, secDone && { backgroundColor: P.green }]}
                  >
                    <Text
                      style={[s.secNumText, secDone && { color: P.bg }]}
                    >
                      {secDone ? '✓' : i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[s.secTitle, secDone && { color: P.green }]}
                    >
                      {sec.title}
                    </Text>
                    <Text style={s.secSummary} numberOfLines={2}>
                      {sec.summary}
                    </Text>
                  </View>
                  <Text style={s.secArrow}>→</Text>
                </View>
                <Text style={s.secQCount}>
                  {sec.socratics.length} Socratic questions
                </Text>
              </TouchableOpacity>
            );
          })}

          <Text style={s.sectionHeading}>Big Ideas</Text>
          {paper.bigIdeas.map((idea, i) => (
            <View key={i} style={s.ideaRow}>
              <Text style={s.ideaDot}>◆</Text>
              <Text style={s.ideaText}>{idea}</Text>
            </View>
          ))}

          <Text style={s.sectionHeading}>Legitimate Critiques</Text>
          {paper.critiques.map((c, i) => (
            <View key={i} style={s.critiqueRow}>
              <Text style={s.critiqueDot}>⚠</Text>
              <Text style={s.critiqueText}>{c}</Text>
            </View>
          ))}

          <View style={s.examCTA}>
            <Text style={s.examCTATitle}>Final Exam</Text>
            <Text style={s.examCTAQ} numberOfLines={3}>
              {paper.examQ}
            </Text>
            <TouchableOpacity
              style={[
                s.examBtn,
                done.size < paper.sections.length && s.examBtnDim,
              ]}
              onPress={() => {
                setExamAnswer('');
                setExamFeedback('');
                setView('exam');
              }}
            >
              <Text style={s.examBtnText}>
                {done.size < paper.sections.length
                  ? `Complete ${paper.sections.length - done.size} more section(s) first`
                  : 'Take Final Exam →'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SOCRATIC CHAT
  // ══════════════════════════════════════════════════════════════════════════
  if (view === 'socratic' && paper && section) {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.topBar}>
            <TouchableOpacity onPress={() => setView('sections')}>
              <Text style={s.back}>← Sections</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={s.topBarTitle} numberOfLines={1}>
                {section.title}
              </Text>
              <Text style={s.topBarSub}>{paper.title}</Text>
            </View>
          </View>

          <View style={s.contextBanner}>
            <Text style={s.contextBannerText} numberOfLines={2}>
              {section.summary}
            </Text>
          </View>

          <ScrollView
            ref={scrollRef}
            style={s.root}
            contentContainerStyle={{ padding: 16 }}
            showsVerticalScrollIndicator={false}
          >
            {chatHistory.map((m, i) => (
              <View
                key={i}
                style={[
                  s.bubble,
                  m.role === 'user' ? s.bubbleUser : s.bubbleAI,
                ]}
              >
                {m.role === 'assistant' && (
                  <Text style={s.bubbleRole}>TUTOR</Text>
                )}
                <Text style={s.bubbleText}>{m.content}</Text>
              </View>
            ))}
            {loading && (
              <View style={[s.bubble, s.bubbleAI]}>
                <ActivityIndicator color={P.teal} size="small" />
              </View>
            )}
            <View style={{ height: 20 }} />
          </ScrollView>

          <View style={s.inputBar}>
            <TextInput
              style={s.inputField}
              placeholder="Your answer..."
              placeholderTextColor={P.fgMuted}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={800}
            />
            <TouchableOpacity
              style={[
                s.sendBtn,
                (!input.trim() || loading) && s.sendBtnDim,
              ]}
              onPress={sendMessage}
              disabled={!input.trim() || loading}
            >
              <Text style={s.sendBtnText}>→</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EXAM
  // ══════════════════════════════════════════════════════════════════════════
  if (view === 'exam' && paper) {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.topBar}>
            <TouchableOpacity onPress={() => setView('sections')}>
              <Text style={s.back}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.topBarTitle}>Final Exam</Text>
          </View>
          <ScrollView
            style={s.root}
            contentContainerStyle={{ padding: 20 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={s.examHeader}>
              <Text style={s.examPaperTitle}>{paper.title}</Text>
              <Text style={s.examAuthors}>{paper.authors}</Text>
            </View>
            <View style={s.examQBox}>
              <Text style={s.examQLabel}>EXAM QUESTION</Text>
              <Text style={s.examQText}>{paper.examQ}</Text>
            </View>
            <Text style={s.examInstr}>
              Answer thoroughly. Demonstrate technical understanding, correct use
              of terminology, and awareness of trade-offs. There is no time
              limit.
            </Text>
            <TextInput
              style={s.examInput}
              placeholder="Write your answer here..."
              placeholderTextColor={P.fgMuted}
              multiline
              value={examAnswer}
              onChangeText={setExamAnswer}
              textAlignVertical="top"
            />
            <Text style={s.charCount}>{examAnswer.length} chars</Text>
            <TouchableOpacity
              style={[
                s.genBtn,
                (!examAnswer.trim() || examLoading) && s.genBtnDim,
              ]}
              onPress={submitExam}
              disabled={!examAnswer.trim() || examLoading}
            >
              {examLoading ? (
                <ActivityIndicator color={P.bg} />
              ) : (
                <Text style={s.genBtnText}>Submit for Grading →</Text>
              )}
            </TouchableOpacity>
            <View style={{ height: 40 }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EXAM RESULT
  // ══════════════════════════════════════════════════════════════════════════
  if (view === 'examResult' && paper) {
    const parsed = parseExamFeedback(examFeedback);
    const gradeColor =
      parsed.grade === 'A'
        ? P.green
        : parsed.grade === 'B'
          ? P.teal
          : parsed.grade === 'C'
            ? P.orange
            : P.red;

    return (
      <SafeAreaView style={s.safe}>
        <ScrollView style={s.root} contentContainerStyle={{ padding: 24 }}>
          <Text style={s.resultPaper}>{paper.title}</Text>
          <Text style={s.resultHeading}>Exam Graded</Text>

          <View style={[s.gradeBlock, { borderColor: gradeColor + '66' }]}>
            <Text style={[s.gradeN, { color: gradeColor }]}>
              {parsed.grade || '?'}
            </Text>
            {parsed.score && (
              <Text style={s.gradeScore}>{parsed.score}/100</Text>
            )}
          </View>

          {parsed.nailed && (
            <View style={[s.feedSection, { borderLeftColor: P.green }]}>
              <Text style={[s.feedLabel, { color: P.green }]}>
                WHAT YOU NAILED
              </Text>
              <Text style={s.feedText}>{parsed.nailed}</Text>
            </View>
          )}

          {parsed.gaps && (
            <View style={[s.feedSection, { borderLeftColor: P.red }]}>
              <Text style={[s.feedLabel, { color: P.red }]}>
                CRITICAL GAPS
              </Text>
              <Text style={s.feedText}>{parsed.gaps}</Text>
            </View>
          )}

          {parsed.aLevel && (
            <View style={[s.feedSection, { borderLeftColor: P.gold }]}>
              <Text style={[s.feedLabel, { color: P.gold }]}>
                WHAT AN A-LEVEL ANSWER INCLUDES
              </Text>
              <Text style={s.feedText}>{parsed.aLevel}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[s.genBtn, { marginTop: 8 }]}
            onPress={() => {
              setExamAnswer('');
              setExamFeedback('');
              setView('exam');
            }}
          >
            <Text style={s.genBtnText}>Retry Exam</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              s.genBtn,
              {
                backgroundColor: 'transparent',
                borderWidth: 1,
                borderColor: P.sky,
                marginTop: 10,
              },
            ]}
            onPress={() => setView('home')}
          >
            <Text style={[s.genBtnText, { color: P.sky }]}>← All Papers</Text>
          </TouchableOpacity>
          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

// ── Styles ────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: P.bg },
  root: { flex: 1 },

  homeHead: { alignItems: 'center', marginBottom: 24, paddingTop: 8 },
  homeEye: {
    fontSize: 11,
    fontWeight: '800',
    color: P.fgMuted,
    letterSpacing: 5,
    marginBottom: 4,
  },
  homeH1: { fontSize: 48, fontWeight: '900', color: P.fg, letterSpacing: 6 },
  homeSub: { fontSize: 14, color: P.fgDim, marginTop: 6, textAlign: 'center' },

  howBox: {
    backgroundColor: P.card,
    borderRadius: 12,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: P.border,
  },
  howTitle: { fontSize: 15, fontWeight: '800', color: P.fg, marginBottom: 8 },
  howBody: { fontSize: 13, color: P.fgDim, lineHeight: 22 },

  card: {
    backgroundColor: P.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: P.border,
  },
  cardDone: { borderColor: P.green + '55', backgroundColor: P.green + '06' },
  donePill: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: P.green + '22',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: P.green + '44',
  },
  donePillText: {
    color: P.green,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
  },
  cardRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
    alignItems: 'flex-start',
  },
  cardIcon: { fontSize: 34, lineHeight: 42 },
  cardTrack: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: P.fg, lineHeight: 22 },
  cardAuthors: { fontSize: 12, color: P.fgMuted, marginTop: 2 },
  diffPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  diffPillText: { fontSize: 11, fontWeight: '700' },
  cardWhy: { fontSize: 13, color: P.fgDim, lineHeight: 20, marginBottom: 10 },
  progWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progBg: {
    flex: 1,
    height: 4,
    backgroundColor: P.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progFill: { height: '100%', backgroundColor: P.green, borderRadius: 2 },
  progLabel: { fontSize: 11, color: P.fgMuted },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: P.border,
    gap: 10,
  },
  back: { color: P.sky, fontSize: 14, fontWeight: '600' },
  topBarTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: P.fg },
  topBarSub: { fontSize: 11, color: P.fgMuted, marginTop: 1 },

  abstractBox: {
    backgroundColor: P.panel,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: P.borderLit,
  },
  abstractLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: P.sky,
    letterSpacing: 2,
    marginBottom: 8,
  },
  abstractText: {
    fontSize: 13,
    color: P.fgDim,
    lineHeight: 22,
    fontStyle: 'italic',
  },

  whyBox: {
    backgroundColor: P.gold + '0D',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: P.gold + '33',
  },
  whyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: P.gold,
    letterSpacing: 2,
    marginBottom: 6,
  },
  whyText: { fontSize: 14, color: P.fg, lineHeight: 22 },

  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: P.fgMuted,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 8,
  },
  secCard: {
    backgroundColor: P.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: P.border,
  },
  secCardDone: { borderColor: P.green + '55' },
  secCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  secNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: P.panel,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: P.border,
  },
  secNumText: { fontSize: 13, fontWeight: '800', color: P.fgDim },
  secTitle: { fontSize: 15, fontWeight: '700', color: P.fg, marginBottom: 4 },
  secSummary: { fontSize: 12, color: P.fgDim, lineHeight: 19 },
  secArrow: { color: P.sky, fontSize: 18, paddingTop: 2 },
  secQCount: { fontSize: 11, color: P.fgMuted, marginLeft: 40 },

  ideaRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  ideaDot: { color: P.teal, fontSize: 12, marginTop: 3 },
  ideaText: { flex: 1, fontSize: 13, color: P.fgDim, lineHeight: 21 },

  critiqueRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  critiqueDot: { color: P.orange, fontSize: 12, marginTop: 2 },
  critiqueText: { flex: 1, fontSize: 13, color: P.fgDim, lineHeight: 21 },

  examCTA: {
    backgroundColor: P.violet + '11',
    borderRadius: 14,
    padding: 18,
    marginTop: 16,
    borderWidth: 1,
    borderColor: P.violet + '44',
  },
  examCTATitle: {
    fontSize: 13,
    fontWeight: '800',
    color: P.violet,
    letterSpacing: 2,
    marginBottom: 8,
  },
  examCTAQ: { fontSize: 14, color: P.fg, lineHeight: 22, marginBottom: 14 },
  examBtn: {
    backgroundColor: P.violet,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  examBtnDim: { backgroundColor: P.fgMuted },
  examBtnText: { color: P.bg, fontSize: 14, fontWeight: '800' },

  contextBanner: {
    backgroundColor: P.panel,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: P.border,
  },
  contextBannerText: { fontSize: 12, color: P.fgDim, lineHeight: 18 },

  bubble: { borderRadius: 12, padding: 14, marginBottom: 10, maxWidth: '94%' },
  bubbleAI: {
    backgroundColor: P.card,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: P.border,
  },
  bubbleUser: {
    backgroundColor: P.teal + '18',
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: P.teal + '44',
  },
  bubbleRole: {
    fontSize: 9,
    fontWeight: '800',
    color: P.teal,
    letterSpacing: 2,
    marginBottom: 6,
  },
  bubbleText: { fontSize: 14, color: P.fg, lineHeight: 22 },

  inputBar: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: P.border,
    backgroundColor: P.bg,
  },
  inputField: {
    flex: 1,
    backgroundColor: P.card,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: P.fg,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: P.border,
  },
  sendBtn: {
    backgroundColor: P.teal,
    width: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDim: { opacity: 0.35 },
  sendBtnText: { color: P.bg, fontSize: 20, fontWeight: '900' },

  examHeader: { marginBottom: 20 },
  examPaperTitle: { fontSize: 20, fontWeight: '900', color: P.fg },
  examAuthors: { fontSize: 13, color: P.fgMuted, marginTop: 4 },
  examQBox: {
    backgroundColor: P.panel,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: P.borderLit,
  },
  examQLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: P.violet,
    letterSpacing: 2,
    marginBottom: 8,
  },
  examQText: {
    fontSize: 15,
    fontWeight: '700',
    color: P.fg,
    lineHeight: 24,
  },
  examInstr: {
    fontSize: 13,
    color: P.fgDim,
    lineHeight: 21,
    marginBottom: 12,
  },
  examInput: {
    backgroundColor: P.card,
    borderRadius: 12,
    padding: 14,
    fontSize: 14,
    color: P.fg,
    lineHeight: 22,
    minHeight: 260,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: P.border,
  },
  charCount: {
    fontSize: 11,
    color: P.fgMuted,
    textAlign: 'right',
    marginTop: 4,
    marginBottom: 4,
  },
  genBtn: {
    backgroundColor: P.teal,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 12,
  },
  genBtnDim: { opacity: 0.35 },
  genBtnText: { color: P.bg, fontSize: 16, fontWeight: '800' },

  resultPaper: { fontSize: 12, color: P.fgMuted, marginBottom: 4 },
  resultHeading: {
    fontSize: 32,
    fontWeight: '900',
    color: P.fg,
    marginBottom: 20,
  },
  gradeBlock: {
    alignSelf: 'center',
    alignItems: 'center',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderWidth: 2,
    marginBottom: 24,
  },
  gradeN: { fontSize: 64, fontWeight: '900' },
  gradeScore: { fontSize: 16, color: P.fgDim, marginTop: 4 },
  feedSection: {
    borderLeftWidth: 4,
    paddingLeft: 14,
    marginBottom: 16,
    paddingVertical: 4,
  },
  feedLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 6,
  },
  feedText: { fontSize: 14, color: P.fg, lineHeight: 23 },
});