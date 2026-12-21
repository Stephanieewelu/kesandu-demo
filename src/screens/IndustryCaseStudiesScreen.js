import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  ActivityIndicator, StyleSheet, SafeAreaView, Platform, Animated,
} from 'react-native';

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════ PRISM COLOR SYSTEM ═══════════════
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

// ═══════════════ CASE STUDY DATA ═══════════════
const DOSSIERS = [
  {
    id: 'dossier-01',
    codename: 'STREAMLINE',
    company: 'Netflix',
    icon: '🎬',
    title: 'How Netflix Handles 200M+ Subscribers',
    classification: 'SCALABILITY',
    threatColor: C.red,
    overview: 'Netflix serves 200M+ subscribers across 190 countries, streaming billions of hours of content monthly. Their architecture handles massive scale while maintaining high availability.',
    challenges: [
      'Serving personalized content to 200M+ users simultaneously',
      'Streaming video with minimal buffering worldwide',
      'Handling traffic spikes when popular shows launch',
      'Managing a microservices architecture with 1000+ services',
    ],
    architecture: {
      title: 'Key Architecture Decisions',
      points: [
        { label: 'CDN (Open Connect)', detail: 'Custom CDN with servers in ISP networks. Content is cached close to users, reducing latency and backbone traffic.' },
        { label: 'Microservices', detail: '1000+ microservices, each owning its data. Enables independent deployment and scaling of individual features.' },
        { label: 'Chaos Engineering', detail: 'Chaos Monkey randomly kills services in production. Forces engineers to build resilient systems that handle failure gracefully.' },
        { label: 'Adaptive Streaming', detail: 'Multiple quality encodings per video. Client automatically switches quality based on bandwidth, preventing buffering.' },
        { label: 'Recommendation Engine', detail: 'ML models process viewing history, time of day, device type to personalize the entire UI for each user.' },
      ],
    },
    techStack: ['Java', 'Python', 'Node.js', 'Cassandra', 'Redis', 'Kafka', 'AWS'],
    lessons: [
      'Design for failure — assume everything will break',
      'Cache aggressively and close to the user',
      'Microservices enable team autonomy but add operational complexity',
      'Personalization at scale requires sophisticated ML pipelines',
    ],
    questions: [
      'Why did Netflix build their own CDN instead of using existing ones?',
      'How does Chaos Monkey improve system reliability?',
      'What are the tradeoffs of 1000+ microservices vs a monolith?',
      'How would you design the recommendation system from scratch?',
    ],
    stats: { scale: '200M+', services: '1000+', countries: '190', uptime: '99.99%' },
  },
  {
    id: 'dossier-02',
    codename: 'DISPATCH',
    company: 'Uber',
    icon: '🚗',
    title: 'Real-Time Matching at Uber Scale',
    classification: 'REAL-TIME',
    threatColor: C.blue,
    overview: 'Uber processes millions of ride requests daily, matching riders with drivers in real-time across thousands of cities. Their system must handle extreme geographic scale and time sensitivity.',
    challenges: [
      'Matching riders with the optimal driver in under 5 seconds',
      'Real-time location tracking of millions of active drivers',
      'Dynamic pricing (surge) based on supply/demand',
      'Handling city-specific regulations and map data',
    ],
    architecture: {
      title: 'Key Architecture Decisions',
      points: [
        { label: 'Geospatial Indexing', detail: 'H3 hexagonal grid system divides the world into cells. Enables fast "find nearby drivers" queries without expensive distance calculations.' },
        { label: 'DISCO (Dispatch)', detail: 'The matching engine considers distance, ETA, driver rating, trip type, and supply/demand. Uses a scoring function to find the best match.' },
        { label: 'Ringpop', detail: 'Consistent hashing ring for distributing real-time state across servers. Each server owns a geographic region.' },
        { label: 'Surge Pricing', detail: 'Real-time analysis of rider demand vs driver supply per H3 cell. Prices increase to attract more drivers to high-demand areas.' },
        { label: 'Event Sourcing', detail: 'Every state change is an immutable event. Enables replay, debugging, and building new features from historical data.' },
      ],
    },
    techStack: ['Go', 'Java', 'Python', 'MySQL', 'Redis', 'Kafka', 'Cassandra'],
    lessons: [
      'Geospatial problems need specialized data structures',
      'Real-time systems require careful consistency tradeoffs',
      'Dynamic pricing is a supply/demand optimization problem',
      'Event sourcing gives you a complete audit trail for free',
    ],
    questions: [
      'How would you design a geospatial index for "find nearest driver"?',
      'What consistency level is appropriate for ride matching?',
      'How would you implement surge pricing from scratch?',
      'What happens when a server in the dispatch ring fails?',
    ],
    stats: { scale: '19M trips/day', latency: '<5s match', cities: '10K+', events: '1M/sec' },
  },
  {
    id: 'dossier-03',
    codename: 'RELAY',
    company: 'Slack',
    icon: '💬',
    title: 'Building Real-Time Messaging at Scale',
    classification: 'MESSAGING',
    threatColor: C.gold,
    overview: 'Slack handles billions of messages across millions of workspaces. Messages must be delivered in real-time, persisted reliably, and searchable instantly.',
    challenges: [
      'Real-time message delivery with < 200ms latency',
      'Maintaining message ordering across distributed systems',
      'Full-text search across billions of messages',
      'Managing WebSocket connections for millions of concurrent users',
    ],
    architecture: {
      title: 'Key Architecture Decisions',
      points: [
        { label: 'Channel Servers', detail: 'Each channel is assigned to a server. All messages for that channel flow through one point, ensuring ordering without distributed consensus.' },
        { label: 'WebSocket Gateway', detail: 'Edge servers maintain WebSocket connections. When a message arrives, it\'s fanned out to all connected members of that channel.' },
        { label: 'Vitess (MySQL Sharding)', detail: 'Messages stored in MySQL, sharded by workspace. Vitess provides transparent sharding, connection pooling, and query routing.' },
        { label: 'Elasticsearch', detail: 'Messages indexed in Elasticsearch for search. Background workers process new messages and update the search index.' },
        { label: 'Flannel (Edge Cache)', detail: 'Client-side lazy loading with server-side caching. Only loads recent messages initially, fetches history on scroll.' },
      ],
    },
    techStack: ['PHP/Hack', 'Java', 'Go', 'MySQL', 'Redis', 'Elasticsearch', 'Kafka'],
    lessons: [
      'Single-writer per channel simplifies message ordering dramatically',
      'WebSocket connections need careful management at scale',
      'Sharding strategy (by workspace) aligns with access patterns',
      'Search and messaging have very different infrastructure needs',
    ],
    questions: [
      'How do you ensure messages are delivered in order?',
      'What happens when a channel server goes down?',
      'How would you design the read/unread tracking system?',
      'Why shard by workspace instead of by channel?',
    ],
    stats: { scale: '1B+ msgs/day', latency: '<200ms', shards: '10K+', connections: '5M+' },
  },
  {
    id: 'dossier-04',
    codename: 'VAULT',
    company: 'Stripe',
    icon: '💳',
    title: 'Payment Processing at Internet Scale',
    classification: 'FINANCIAL',
    threatColor: C.green,
    overview: 'Stripe processes hundreds of billions of dollars annually. Their system must be correct (never lose money), available (downtime = lost revenue), and compliant (PCI-DSS, regulations).',
    challenges: [
      'Exactly-once payment processing (no double charges)',
      'Sub-second API response times for payment intents',
      'PCI-DSS compliance for storing card data',
      'Supporting 135+ currencies and country-specific regulations',
    ],
    architecture: {
      title: 'Key Architecture Decisions',
      points: [
        { label: 'Idempotency Keys', detail: 'Every API request includes an idempotency key. If a request is retried (network issues), Stripe returns the original result instead of processing again.' },
        { label: 'State Machine', detail: 'Payments follow a strict state machine: created → processing → succeeded/failed. Each transition is validated and logged. No invalid states possible.' },
        { label: 'Tokenization', detail: 'Card numbers are immediately tokenized. Actual card data only exists in an isolated PCI-compliant vault. Application code never sees raw card numbers.' },
        { label: 'Distributed Transactions', detail: 'Saga pattern for multi-step operations (charge card → update balance → send receipt). Each step has a compensating action for rollback.' },
        { label: 'Rate Limiting', detail: 'Per-merchant rate limits prevent abuse. Token bucket algorithm with burst allowance. Returns 429 with retry-after header.' },
      ],
    },
    techStack: ['Ruby', 'Go', 'Scala', 'PostgreSQL', 'Redis', 'Kafka', 'AWS'],
    lessons: [
      'Idempotency is essential for any payment system',
      'State machines prevent invalid business states',
      'Tokenization isolates sensitive data from application logic',
      'Saga pattern handles distributed transactions without 2PC',
    ],
    questions: [
      'How do idempotency keys prevent double charges?',
      'Design a state machine for a payment lifecycle',
      'How would you implement the tokenization vault?',
      'What happens when step 3 of a saga fails?',
    ],
    stats: { volume: '\$640B+/yr', currencies: '135+', uptime: '99.999%', latency: '<300ms' },
  },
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

const ClassBadge = ({ label, color }) => (
  <View style={[sx.classBadge, { backgroundColor: color + '15', borderColor: color + '40' }]}>
    <Text style={[sx.classBadgeText, { color }]}>{label}</Text>
  </View>
);

// ═══════════════ MAIN COMPONENT ═══════════════
const IndustryCaseStudiesScreen = ({ userData, callGemini }) => {
  const [selectedCase, setSelectedCase] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedQuestion, setSelectedQuestion] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expandedPoints, setExpandedPoints] = useState({});
  const [revealedLessons, setRevealedLessons] = useState({});

  const blink = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0.3)).current;
  const scanAnim = useRef(new Animated.Value(0)).current;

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

  const togglePoint = (i) => setExpandedPoints(p => ({ ...p, [i]: !p[i] }));
  const toggleLesson = (i) => setRevealedLessons(p => ({ ...p, [i]: !p[i] }));

  const submitAnswer = async () => {
    if (!userAnswer.trim()) return;
    setLoading(true);
    setFeedback(null);

    Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      ])
    ).start();

    try {
      if (callGemini) {
        const prompt = `You are evaluating a student's answer about ${selectedCase.company}'s architecture.
Context: ${selectedCase.overview}
Question: "${selectedQuestion}"
Student's answer: "${userAnswer}"
Evaluate in JSON (no markdown):
{
  "score": 0-100,
  "feedback": "2-3 sentences on their answer quality",
  "keyPoints": ["point they should have mentioned 1", "point 2"],
  "improvement": "Specific suggestion to improve their answer"
}`;
        const raw = await callGemini(prompt);
        const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        setFeedback(JSON.parse(cleaned));
      } else {
        setFeedback({
          score: 60,
          feedback: 'Decent start. You covered the basics but could dive deeper into the architectural tradeoffs and failure scenarios.',
          keyPoints: [
            'Consider the scalability implications at their scale',
            'Think about failure scenarios and recovery',
            'Mention specific technologies and why they were chosen',
          ],
          improvement: 'Try to explain not just WHAT but WHY — what problem does each decision solve?',
        });
      }
    } catch {
      setFeedback({
        score: 0,
        feedback: 'Could not evaluate — review the architecture section for key insights.',
        keyPoints: [],
        improvement: 'Compare your answer against the architecture details provided.',
      });
    } finally {
      setLoading(false);
      scanAnim.stopAnimation();
    }
  };

  const getScoreColor = (s) => s >= 80 ? C.green : s >= 60 ? C.cyan : s >= 40 ? C.amber : C.red;

  const TABS = [
    { id: 'overview', label: 'OVERVIEW', icon: '◇' },
    { id: 'architecture', label: 'ARCH', icon: '△' },
    { id: 'practice', label: 'DRILLS', icon: '⟐' },
  ];

  // ═══════════════════════════════════════
  //          DOSSIER DETAIL VIEW
  // ═══════════════════════════════════════
  if (selectedCase) {
    const tc = selectedCase.threatColor;

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        {/* Header */}
        <View style={sx.detailHeader}>
          <TouchableOpacity
            onPress={() => {
              setSelectedCase(null);
              setActiveTab('overview');
              setSelectedQuestion(null);
              setFeedback(null);
              setUserAnswer('');
              setExpandedPoints({});
              setRevealedLessons({});
            }}
            style={sx.backTouch}
          >
            <Text style={sx.backArrow}>◂</Text>
            <Text style={sx.backLabel}>PRISM</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[sx.detailTag, { color: tc }]}>[{selectedCase.codename}]</Text>
            <Text style={sx.detailTitleSmall} numberOfLines={1}>
              {selectedCase.icon} {selectedCase.company}
            </Text>
          </View>
          <ClassBadge label={selectedCase.classification} color={tc} />
        </View>

        {/* Tab Bar */}
        <View style={sx.tabBar}>
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[sx.tabBtn, isActive && { borderBottomColor: tc, borderBottomWidth: 2 }]}
                onPress={() => { setActiveTab(tab.id); setSelectedQuestion(null); setFeedback(null); }}
              >
                <Text style={[sx.tabIcon, isActive && { color: tc }]}>{tab.icon}</Text>
                <Text style={[sx.tabLabel, isActive && { color: tc }]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

          {/* ══════ OVERVIEW TAB ══════ */}
          {activeTab === 'overview' && (
            <View>
              {/* Title Card */}
              <View style={sx.titleCard}>
                <CornerFrame color={tc} size={8} />
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ fontSize: 30, marginRight: 12 }}>{selectedCase.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={sx.dossierCompany}>{selectedCase.company}</Text>
                    <Text style={[sx.dossierClass, { color: tc }]}>{selectedCase.classification}</Text>
                  </View>
                </View>
                <Text style={sx.dossierTitle}>{selectedCase.title}</Text>
                <ScanLine color={tc} />
                <Text style={sx.dossierOverview}>{selectedCase.overview}</Text>

                {/* Stats */}
                <View style={sx.statsGrid}>
                  {Object.entries(selectedCase.stats).map(([key, val]) => (
                    <View key={key} style={[sx.statBox, { borderColor: tc + '30' }]}>
                      <Text style={[sx.statVal, { color: tc }]}>{val}</Text>
                      <Text style={sx.statKey}>{key.toUpperCase()}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Challenges */}
              <View style={sx.sectionBox}>
                <Text style={[sx.sectionLabel, { color: C.amber }]}>▲ IDENTIFIED CHALLENGES</Text>
                {selectedCase.challenges.map((ch, i) => (
                  <View key={i} style={sx.challengeRow}>
                    <View style={sx.challengeNum}>
                      <Text style={sx.challengeNumText}>{String(i + 1).padStart(2, '0')}</Text>
                    </View>
                    <Text style={sx.challengeText}>{ch}</Text>
                  </View>
                ))}
              </View>

              {/* Tech Stack */}
              <View style={sx.sectionBox}>
                <Text style={[sx.sectionLabel, { color: C.cyan }]}>◈ TECHNOLOGY MATRIX</Text>
                <View style={sx.techGrid}>
                  {selectedCase.techStack.map((tech, i) => (
                    <View key={i} style={[sx.techChip, { borderColor: tc + '40' }]}>
                      <Text style={[sx.techChipText, { color: tc }]}>{tech}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Lessons */}
              <View style={sx.sectionBox}>
                <Text style={[sx.sectionLabel, { color: C.green }]}>◈ EXTRACTED INTELLIGENCE</Text>
                {selectedCase.lessons.map((lesson, i) => {
                  const revealed = revealedLessons[i];
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[sx.lessonCard, revealed && { borderColor: C.greenDim }]}
                      onPress={() => toggleLesson(i)}
                      activeOpacity={0.75}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={[sx.lessonIcon, revealed && { borderColor: C.green, backgroundColor: C.greenFaint }]}>
                          <Text style={{ fontSize: 10 }}>{revealed ? '◆' : '◇'}</Text>
                        </View>
                        {revealed ? (
                          <Text style={sx.lessonText}>{lesson}</Text>
                        ) : (
                          <Text style={sx.lessonLocked}>TAP TO DECLASSIFY INTEL #{i + 1}</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Next tab */}
              <TouchableOpacity
                style={[sx.nextBtn, { borderColor: tc, backgroundColor: tc + '10' }]}
                onPress={() => setActiveTab('architecture')}
              >
                <Text style={[sx.nextBtnText, { color: tc }]}>▸ EXPLORE ARCHITECTURE</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ══════ ARCHITECTURE TAB ══════ */}
          {activeTab === 'architecture' && (
            <View>
              <View style={sx.archHeader}>
                <Text style={[sx.sectionLabel, { color: tc, fontSize: 13 }]}>
                  ◈ {selectedCase.architecture.title.toUpperCase()}
                </Text>
                <Text style={sx.archSubtext}>
                  Tap each component to expand technical details
                </Text>
              </View>

              {selectedCase.architecture.points.map((point, i) => {
                const isOpen = expandedPoints[i];
                return (
                  <TouchableOpacity
                    key={i}
                    style={[sx.archCard, { borderLeftColor: tc }]}
                    onPress={() => togglePoint(i)}
                    activeOpacity={0.75}
                  >
                    <CornerFrame color={isOpen ? tc : C.wire} size={6} />

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <View style={[sx.archNum, { backgroundColor: isOpen ? tc + '20' : C.panelLit, borderColor: isOpen ? tc : C.wire }]}>
                          <Text style={[sx.archNumText, { color: isOpen ? tc : C.textGhost }]}>
                            {String(i + 1).padStart(2, '0')}
                          </Text>
                        </View>
                        <Text style={[sx.archLabel, isOpen && { color: tc }]}>{point.label}</Text>
                      </View>
                      <Text style={{ color: isOpen ? tc : C.textGhost, fontFamily: mono, fontSize: 10 }}>
                        {isOpen ? '▼' : '▸'}
                      </Text>
                    </View>

                    {isOpen && (
                      <View style={sx.archDetailBox}>
                        <ScanLine color={tc} />
                        <Text style={sx.archDetail}>{point.detail}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                style={[sx.nextBtn, { borderColor: tc, backgroundColor: tc + '10' }]}
                onPress={() => setActiveTab('practice')}
              >
                <Text style={[sx.nextBtnText, { color: tc }]}>▸ BEGIN DRILLS</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ══════ PRACTICE TAB ══════ */}
          {activeTab === 'practice' && (
            <View>
              <View style={sx.drillHeader}>
                <Text style={[sx.sectionLabel, { color: C.purple, fontSize: 13 }]}>
                  ⟐ ASSESSMENT DRILLS
                </Text>
                <Text style={sx.drillSubtext}>
                  Answer as if in a system design interview
                </Text>
              </View>

              {/* Question Cards */}
              {selectedCase.questions.map((q, i) => {
                const isSelected = selectedQuestion === q;
                return (
                  <TouchableOpacity
                    key={i}
                    style={[sx.questionCard, isSelected && { borderColor: C.purpleDim, backgroundColor: C.panelLit }]}
                    onPress={() => {
                      setSelectedQuestion(q);
                      setUserAnswer('');
                      setFeedback(null);
                    }}
                    activeOpacity={0.75}
                  >
                    <CornerFrame color={isSelected ? C.purple : C.wire} size={5} />
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                      <View style={[sx.qNum, isSelected && { borderColor: C.purple, backgroundColor: C.purpleFaint }]}>
                        <Text style={[sx.qNumText, isSelected && { color: C.purple }]}>Q{i + 1}</Text>
                      </View>
                      <Text style={[sx.qText, isSelected && { color: C.text }]}>{q}</Text>
                    </View>
                    {isSelected && (
                      <Text style={sx.qSelectedTag}>▼ SELECTED</Text>
                    )}
                  </TouchableOpacity>
                );
              })}

              {/* Answer Terminal */}
              {selectedQuestion && (
                <View style={sx.answerTerminal}>
                  <View style={sx.termHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={[sx.termDot, { backgroundColor: C.red }]} />
                      <View style={[sx.termDot, { backgroundColor: C.amber }]} />
                      <View style={[sx.termDot, { backgroundColor: C.green }]} />
                    </View>
                    <Text style={sx.termLabel}>RESPONSE INPUT</Text>
                  </View>
                  <TextInput
                    style={sx.answerInput}
                    placeholder="Think about the architecture and tradeoffs..."
                    placeholderTextColor={C.textGhost}
                    value={userAnswer}
                    onChangeText={setUserAnswer}
                    multiline
                    textAlignVertical="top"
                  />
                  <View style={sx.termFooter}>
                    <Text style={sx.termFooterText}>{userAnswer.length} CHARS</Text>
                  </View>

                  {/* Submit */}
                  <TouchableOpacity
                    style={[sx.evalBtn, (!userAnswer.trim() || loading) && { opacity: 0.3 }]}
                    onPress={submitAnswer}
                    disabled={!userAnswer.trim() || loading}
                  >
                    {loading ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <ActivityIndicator color={C.cyan} size="small" />
                        <Animated.Text style={[sx.evalBtnText, { marginLeft: 8, opacity: scanAnim }]}>
                          ANALYZING RESPONSE...
                        </Animated.Text>
                      </View>
                    ) : (
                      <Text style={sx.evalBtnText}>⟐ EVALUATE RESPONSE</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Feedback */}
              {feedback && (
                <View style={sx.feedbackCard}>
                  <CornerFrame color={getScoreColor(feedback.score)} size={8} />

                  <View style={sx.feedbackHeader}>
                    <Text style={sx.feedbackTitle}>◈ ASSESSMENT RESULT</Text>
                    <View style={[sx.feedbackScoreBadge, { borderColor: getScoreColor(feedback.score) }]}>
                      <Text style={[sx.feedbackScoreText, { color: getScoreColor(feedback.score) }]}>
                        {feedback.score}
                      </Text>
                    </View>
                  </View>

                  <ScanLine color={getScoreColor(feedback.score)} />

                  <Text style={sx.feedbackText}>{feedback.feedback}</Text>

                  {feedback.keyPoints?.length > 0 && (
                    <View style={{ marginTop: 12 }}>
                      <Text style={[sx.feedbackSubLabel, { color: C.cyan }]}>▸ KEY SIGNALS MISSED</Text>
                      {feedback.keyPoints.map((kp, i) => (
                        <View key={i} style={sx.keyPointRow}>
                          <Text style={{ color: C.cyan, fontSize: 8, marginRight: 6 }}>◆</Text>
                          <Text style={sx.keyPointText}>{kp}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {feedback.improvement && (
                    <View style={sx.improvBox}>
                      <Text style={sx.improvLabel}>▸ OPTIMIZATION VECTOR</Text>
                      <Text style={sx.improvText}>{feedback.improvement}</Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //          DOSSIER LIST VIEW
  // ═══════════════════════════════════════
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* System Header */}
        <View style={sx.sysHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={sx.sysLogo}>◈ PRISM</Text>
            <Animated.Text style={[sx.sysCursor, { opacity: blink }]}>_</Animated.Text>
          </View>
          <Text style={sx.sysTagline}>ARCHITECTURE INTELLIGENCE</Text>
          <View style={sx.sysDivider}>
            <View style={sx.sysDivLine} />
            <Text style={sx.sysDivText}>CLASSIFIED DOSSIERS</Text>
            <View style={sx.sysDivLine} />
          </View>
        </View>

        {/* Stats Bar */}
        <View style={sx.listStats}>
          <CornerFrame color={C.cyan} size={6} />
          <View style={sx.listStatsRow}>
            <View style={sx.listStatItem}>
              <Text style={[sx.listStatVal, { color: C.cyan }]}>{DOSSIERS.length}</Text>
              <Text style={sx.listStatLabel}>DOSSIERS</Text>
            </View>
            <View style={[sx.listStatDivider, { backgroundColor: C.wire }]} />
            <View style={sx.listStatItem}>
              <Text style={[sx.listStatVal, { color: C.purple }]}>
                {DOSSIERS.reduce((a, d) => a + d.architecture.points.length, 0)}
              </Text>
              <Text style={sx.listStatLabel}>PATTERNS</Text>
            </View>
            <View style={[sx.listStatDivider, { backgroundColor: C.wire }]} />
            <View style={sx.listStatItem}>
              <Text style={[sx.listStatVal, { color: C.amber }]}>
                {DOSSIERS.reduce((a, d) => a + d.questions.length, 0)}
              </Text>
              <Text style={sx.listStatLabel}>DRILLS</Text>
            </View>
          </View>
        </View>

        {/* Dossier Cards */}
        {DOSSIERS.map((dossier) => {
          const tc = dossier.threatColor;
          return (
            <TouchableOpacity
              key={dossier.id}
              style={sx.dossierCard}
              onPress={() => setSelectedCase(dossier)}
              activeOpacity={0.75}
            >
              <CornerFrame color={tc} size={8} />

              {/* Top */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 }}>
                <View style={[sx.dossierIconBox, { borderColor: tc }]}>
                  <Text style={{ fontSize: 22 }}>{dossier.icon}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
                    <Text style={[sx.dossierCodename, { color: tc }]}>[{dossier.codename}]</Text>
                    <ClassBadge label={dossier.classification} color={tc} />
                  </View>
                  <Text style={sx.dossierCompanyList}>{dossier.company}</Text>
                </View>
              </View>

              <Text style={sx.dossierTitleList}>{dossier.title}</Text>
              <Text style={sx.dossierOverviewList} numberOfLines={2}>{dossier.overview}</Text>

              <ScanLine color={tc} />

              {/* Meta */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
                {Object.entries(dossier.stats).slice(0, 3).map(([key, val]) => (
                  <DataTag key={key} label={key.toUpperCase()} value={val} color={tc} />
                ))}
                <DataTag label="ARCH" value={`${dossier.architecture.points.length} patterns`} color={C.purple} />
              </View>

              {/* Tech */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 12 }}>
                {dossier.techStack.slice(0, 5).map((tech, i) => (
                  <View key={i} style={sx.techChipSmall}>
                    <Text style={sx.techChipSmallText}>{tech}</Text>
                  </View>
                ))}
                {dossier.techStack.length > 5 && (
                  <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono, alignSelf: 'center' }}>
                    +{dossier.techStack.length - 5}
                  </Text>
                )}
              </View>

              {/* CTA */}
              <TouchableOpacity
                style={[sx.openBtn, { borderColor: tc, backgroundColor: tc + '10' }]}
                onPress={() => setSelectedCase(dossier)}
              >
                <Text style={[sx.openBtnText, { color: tc }]}>▸ ACCESS DOSSIER</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}

        {/* Footer */}
        <View style={sx.footer}>
          <Text style={sx.footerText}>◈ PRISM v2.4 — ARCHITECTURE INTELLIGENCE</Text>
          <Text style={sx.footerText}>STUDY. ANALYZE. INTERNALIZE. DESIGN.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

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

  // List Stats
  listStats: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  listStatsRow: { flexDirection: 'row', alignItems: 'center' },
  listStatItem: { flex: 1, alignItems: 'center' },
  listStatVal: { fontSize: 22, fontWeight: '800', fontFamily: mono },
  listStatLabel: { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginTop: 3 },
  listStatDivider: { width: 1, height: 30, marginHorizontal: 4 },

  // Classification Badge
  classBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1 },
  classBadgeText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },

  // Dossier Card (List)
  dossierCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 14,
  },
  dossierIconBox: {
    width: 46, height: 46, borderRadius: 12, borderWidth: 1,
    backgroundColor: C.panelLit, alignItems: 'center', justifyContent: 'center',
  },
  dossierCodename: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1, marginRight: 8 },
  dossierCompanyList: { fontSize: 17, fontWeight: '700', color: C.text, marginTop: 2 },
  dossierTitleList: { fontSize: 14, fontWeight: '600', color: C.text, marginBottom: 6 },
  dossierOverviewList: { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 4 },
  techChipSmall: {
    backgroundColor: C.panelLit, paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: 4, borderWidth: 1, borderColor: C.wire,
  },
  techChipSmallText: { fontSize: 9, color: C.textDim, fontFamily: mono },
  openBtn: { borderRadius: 8, paddingVertical: 12, alignItems: 'center', borderWidth: 1 },
  openBtnText: { fontSize: 11, fontWeight: '700', fontFamily: mono, letterSpacing: 2 },

  // Detail Header
  detailHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  backTouch: { flexDirection: 'row', alignItems: 'center', width: 70 },
  backArrow: { fontSize: 18, color: C.textDim, marginRight: 4 },
  backLabel: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  detailTag: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
  detailTitleSmall: { fontSize: 14, fontWeight: '600', color: C.text, marginTop: 1 },

  // Tab Bar
  tabBar: {
    flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.wire,
    paddingHorizontal: 16,
  },
  tabBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' },
  tabIcon: { fontSize: 12, color: C.textGhost, fontFamily: mono, marginRight: 5 },
  tabLabel: { fontSize: 10, color: C.textGhost, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },

  // Title Card
  titleCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 16,
  },
  dossierCompany: { fontSize: 18, fontWeight: '700', color: C.text },
  dossierClass: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1, marginTop: 2 },
  dossierTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 4 },
  dossierOverview: { fontSize: 13, color: C.textDim, lineHeight: 20 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  statBox: {
    flex: 1, minWidth: '45%', backgroundColor: C.panelLit, borderRadius: 8,
    padding: 10, borderWidth: 1, alignItems: 'center',
  },
  statVal: { fontSize: 14, fontWeight: '800', fontFamily: mono },
  statKey: { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 1, marginTop: 3 },

  // Sections
  sectionBox: { marginBottom: 18 },
  sectionLabel: { fontSize: 11, fontWeight: '700', fontFamily: mono, letterSpacing: 1, marginBottom: 10 },

  // Challenges
  challengeRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  challengeNum: {
    width: 24, height: 24, borderRadius: 6, backgroundColor: C.amberFaint,
    borderWidth: 1, borderColor: C.amberDim,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  challengeNumText: { fontSize: 9, color: C.amber, fontFamily: mono, fontWeight: '700' },
  challengeText: { flex: 1, fontSize: 13, color: C.textDim, lineHeight: 19 },

  // Tech Grid
  techGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  techChip: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6,
    borderWidth: 1, backgroundColor: C.panelLit,
  },
  techChipText: { fontSize: 11, fontWeight: '600', fontFamily: mono },

  // Lessons
  lessonCard: {
    backgroundColor: C.panel, borderRadius: 8, padding: 12,
    marginBottom: 8, borderWidth: 1, borderColor: C.wire,
  },
  lessonIcon: {
    width: 26, height: 26, borderRadius: 6, borderWidth: 1,
    borderColor: C.wire, backgroundColor: C.panelLit,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  lessonText: { flex: 1, fontSize: 13, color: C.text, lineHeight: 19 },
  lessonLocked: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1, flex: 1 },

  // Next Button
  nextBtn: { borderRadius: 10, paddingVertical: 14, alignItems: 'center', borderWidth: 1, marginTop: 8 },
  nextBtnText: { fontSize: 12, fontWeight: '700', fontFamily: mono, letterSpacing: 2 },

  // Architecture
  archHeader: { marginBottom: 14 },
  archSubtext: { fontSize: 11, color: C.textGhost, fontFamily: mono, marginTop: 4 },
  archCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: C.wire, borderLeftWidth: 3,
  },
  archNum: {
    width: 26, height: 26, borderRadius: 6, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  archNumText: { fontSize: 9, fontFamily: mono, fontWeight: '700' },
  archLabel: { fontSize: 14, fontWeight: '700', color: C.text, flex: 1 },
  archDetailBox: { marginTop: 4 },
  archDetail: { fontSize: 13, color: C.textDim, lineHeight: 20 },

  // Practice
  drillHeader: { marginBottom: 14 },
  drillSubtext: { fontSize: 11, color: C.textGhost, fontFamily: mono, marginTop: 4 },
  questionCard: {
    backgroundColor: C.panel, borderRadius: 8, padding: 12,
    marginBottom: 10, borderWidth: 1, borderColor: C.wire,
  },
  qNum: {
    width: 28, height: 24, borderRadius: 6, borderWidth: 1,
    borderColor: C.wire, backgroundColor: C.panelLit,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  qNumText: { fontSize: 9, color: C.textGhost, fontFamily: mono, fontWeight: '700' },
  qText: { flex: 1, fontSize: 13, color: C.textDim, lineHeight: 19 },
  qSelectedTag: { fontSize: 9, color: C.purple, fontFamily: mono, letterSpacing: 1, textAlign: 'right', marginTop: 6 },

  // Answer Terminal
  answerTerminal: {
    backgroundColor: C.panel, borderRadius: 10, overflow: 'hidden',
    marginTop: 12, marginBottom: 12, borderWidth: 1, borderColor: C.wire,
  },
  termHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.panelLit,
    borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  termDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  termLabel: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  answerInput: {
    padding: 14, fontSize: 13, color: C.text, fontFamily: mono,
    minHeight: 110, lineHeight: 20,
  },
  termFooter: {
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: C.panelLit,
    borderTopWidth: 1, borderTopColor: C.wire,
  },
  termFooterText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 0.5 },
  evalBtn: {
    backgroundColor: C.cyanFaint, padding: 14, alignItems: 'center',
    borderTopWidth: 1, borderTopColor: C.wire,
  },
  evalBtnText: { fontSize: 12, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1.5 },

  // Feedback
  feedbackCard: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginTop: 4, marginBottom: 16,
  },
  feedbackHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  feedbackTitle: { fontSize: 12, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1 },
  feedbackScoreBadge: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelLit,
  },
  feedbackScoreText: { fontSize: 14, fontWeight: '800', fontFamily: mono },
  feedbackText: { fontSize: 13, color: C.textDim, lineHeight: 20 },
  feedbackSubLabel: { fontSize: 10, fontWeight: '700', fontFamily: mono, letterSpacing: 1, marginBottom: 6 },
  keyPointRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 5 },
  keyPointText: { flex: 1, fontSize: 12, color: C.textDim, lineHeight: 18 },
  improvBox: {
    backgroundColor: C.amberFaint, borderRadius: 8, padding: 12,
    marginTop: 12, borderWidth: 1, borderColor: C.amberDim,
  },
  improvLabel: { fontSize: 9, fontWeight: '700', color: C.amber, fontFamily: mono, letterSpacing: 1, marginBottom: 4 },
  improvText: { fontSize: 12, color: C.amber, lineHeight: 18 },

  // Footer
  footer: { alignItems: 'center', paddingVertical: 24 },
  footerText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 4 },
});

export default IndustryCaseStudiesScreen;