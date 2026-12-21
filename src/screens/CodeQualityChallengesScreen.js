import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
  ScrollView, SafeAreaView, Dimensions, Animated,
} from 'react-native';

const { width } = Dimensions.get('window');
const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

// ═══════════════ SYNAPSE COLOR SYSTEM ═══════════════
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
};

// ═══════════════ CHALLENGE DATA ═══════════════
const CHALLENGES = [
  {
    id: 1,
    title: 'Debug Memory Leak in Python Service',
    category: 'PERF',
    categoryFull: 'Performance',
    difficulty: 'HARD',
    threat: 'CRITICAL',
    points: 500,
    timeLimit: '30 min',
    icon: '🧨',
    description: 'A Python microservice is consuming increasing memory over time. The service processes batches of user data and crashes after 6 hours of operation.',
    buggyCode: `import requests
from typing import List

class UserDataProcessor:
    def __init__(self):
        self.users = []
        self.cache = {}

    def fetch_users(self, batch_size=1000):
        response = requests.get(
            f'/api/users?limit={batch_size}'
        )
        users = response.json()
        self.users.extend(users)  # ◂ LEAK
        return users

    def process_batch(self):
        users = self.fetch_users()
        for user in users:
            # ◂ UNBOUNDED CACHE
            self.cache[user['id']] = user
            self._enrich_user(user)

    def _enrich_user(self, user):
        # Process user data
        pass`,
    hints: [
      'Check data structures that accumulate over time',
      'Look for collections that never get cleared',
      'Consider cache eviction strategies',
    ],
    solution: {
      fixes: [
        'Clear self.users list after processing each batch',
        'Implement LRU cache with max size limit',
        'Use weakref for cache if appropriate',
        'Add explicit cleanup in process_batch method',
      ],
      fixedCode: `import requests
from typing import List
from functools import lru_cache

class UserDataProcessor:
    def __init__(self, max_cache=1000):
        self.cache = {}
        self.max_cache = max_cache

    def fetch_users(self, batch_size=1000):
        response = requests.get(
            f'/api/users?limit={batch_size}'
        )
        return response.json()  # ◂ NO STORE

    def process_batch(self):
        users = self.fetch_users()
        for user in users:
            self._add_to_cache(user)
            self._enrich_user(user)

    def _add_to_cache(self, user):
        if len(self.cache) >= self.max_cache:
            oldest = next(iter(self.cache))
            del self.cache[oldest]
        self.cache[user['id']] = user

    def _enrich_user(self, user):
        pass`,
    },
    learningPoints: [
      'Always clear temporary data structures',
      'Implement bounded caches with eviction policies',
      'Use profiling tools to identify memory leaks',
      'Consider using weakref for caches',
    ],
  },
  {
    id: 2,
    title: 'Optimize Slow SQL Query (1min → 100ms)',
    category: 'DB',
    categoryFull: 'Database',
    difficulty: 'MED',
    threat: 'HIGH',
    points: 300,
    timeLimit: '20 min',
    icon: '⚡',
    description: 'An analytics query takes 60 seconds. Optimize it to under 100ms without changing the output result set.',
    buggyCode: `-- Top customers by order value (30d)
SELECT
    u.id, u.name, u.email,
    COUNT(*) as order_count,
    SUM(o.total) as total_spent
FROM users u
LEFT JOIN orders o
    ON u.id = o.user_id
WHERE o.created_at >= NOW()
    - INTERVAL '30 days'
GROUP BY u.id, u.name, u.email
ORDER BY total_spent DESC
LIMIT 100;

-- ◂ PROBLEMS:
-- 1. No index on orders.created_at
-- 2. LEFT JOIN fetches all users
-- 3. No index on orders.user_id
-- 4. Sorting massive result set`,
    hints: [
      'Check if indexes exist on filtered/joined columns',
      'Consider changing JOIN type',
      'Look at the execution plan',
      'Think about materialized views',
    ],
    solution: {
      fixes: [
        'Add index on orders(created_at, user_id, total)',
        'Change LEFT JOIN to INNER JOIN',
        'Add composite index for covering query',
        'Consider materialized view for dashboards',
      ],
      fixedCode: `-- Create targeted indexes
CREATE INDEX idx_orders_recent
ON orders(created_at, user_id, total)
WHERE created_at >= NOW()
    - INTERVAL '30 days';

CREATE INDEX idx_orders_user
ON orders(user_id);

-- Optimized query
SELECT
    u.id, u.name, u.email,
    COUNT(*) as order_count,
    SUM(o.total) as total_spent
FROM users u
INNER JOIN orders o          -- ◂ INNER
    ON u.id = o.user_id
WHERE o.created_at >= NOW()
    - INTERVAL '30 days'
GROUP BY u.id, u.name, u.email
ORDER BY total_spent DESC
LIMIT 100;

-- Materialized view for dashboards
CREATE MATERIALIZED VIEW
    top_customers_30d AS
SELECT /* same query */;

REFRESH MATERIALIZED VIEW
    CONCURRENTLY top_customers_30d;`,
    },
    learningPoints: [
      'Always analyze query execution plans',
      'Index filtered and joined columns',
      'Use appropriate JOIN types',
      'Consider materialized views for heavy queries',
    ],
  },
  {
    id: 3,
    title: 'Fix Race Condition in Async Code',
    category: 'SYNC',
    categoryFull: 'Concurrency',
    difficulty: 'HARD',
    threat: 'CRITICAL',
    points: 450,
    timeLimit: '25 min',
    icon: '🔀',
    description: 'An async inventory system occasionally allows overselling. Diagnose and repair the race condition.',
    buggyCode: `import asyncio
from typing import Dict

class InventoryManager:
    def __init__(self):
        self.inventory: Dict[str, int] = {}

    async def check_stock(self, item_id):
        await asyncio.sleep(0.1)  # DB read
        return self.inventory.get(item_id, 0)

    async def reserve_item(self, item_id, qty):
        # ◂ RACE CONDITION
        stock = await self.check_stock(item_id)

        if stock >= qty:
            await asyncio.sleep(0.1)
            self.inventory[item_id] = stock - qty
            return True
        return False

# Timeline:
# T1: User A checks (10 items)
# T2: User B checks (10 items)
# T3: User A reserves 10 → stock = 0
# T4: User B reserves 10 → stock = -10 ❌`,
    hints: [
      'Multiple coroutines can interleave',
      'Need atomic check-and-update',
      'Consider using locks',
      'Database transactions can help',
    ],
    solution: {
      fixes: [
        'Use asyncio.Lock for atomic operations',
        'Implement optimistic locking with versions',
        'Use database transactions with row locks',
        'Consider Redis with atomic operations',
      ],
      fixedCode: `import asyncio
from typing import Dict

class InventoryManager:
    def __init__(self):
        self.inventory: Dict[str, int] = {}
        self.locks: Dict[str, asyncio.Lock] = {}

    def _get_lock(self, item_id):
        if item_id not in self.locks:
            self.locks[item_id] = asyncio.Lock()
        return self.locks[item_id]

    async def check_stock(self, item_id):
        await asyncio.sleep(0.1)
        return self.inventory.get(item_id, 0)

    async def reserve_item(self, item_id, qty):
        # ◂ LOCK ACQUIRED
        async with self._get_lock(item_id):
            stock = await self.check_stock(
                item_id
            )
            if stock >= qty:
                await asyncio.sleep(0.1)
                self.inventory[item_id] = (
                    stock - qty
                )
                return True
            return False

# Optimistic locking alternative:
class InventoryOptimistic:
    def __init__(self):
        self.inventory = {}  # (stock, ver)

    async def reserve(self, id, qty, retries=3):
        for _ in range(retries):
            stock, ver = self.inventory.get(
                id, (0, 0)
            )
            if stock >= qty:
                if self._cas(id, stock-qty, ver):
                    return True
                await asyncio.sleep(0.01)
            else:
                return False
        return False

    def _cas(self, id, new_stock, exp_ver):
        _, cur_ver = self.inventory.get(
            id, (0, 0)
        )
        if cur_ver == exp_ver:
            self.inventory[id] = (
                new_stock, cur_ver + 1
            )
            return True
        return False`,
    },
    learningPoints: [
      'Understand race conditions in async code',
      'Use locks for critical sections',
      'Consider optimistic vs pessimistic locking',
      'Test concurrent scenarios thoroughly',
    ],
  },
  {
    id: 4,
    title: 'Refactor Legacy Code to be Testable',
    category: 'ARCH',
    categoryFull: 'Clean Code',
    difficulty: 'MED',
    threat: 'MODERATE',
    points: 250,
    timeLimit: '20 min',
    icon: '🏗️',
    description: 'Refactor this tightly coupled code to make it unit testable using dependency injection.',
    buggyCode: `import requests
import os

class OrderProcessor:
    def process_order(self, order_id):
        # ◂ TIGHT COUPLING
        api_key = os.environ['API_KEY']

        # ◂ UNMOCKABLE HTTP
        response = requests.get(
            f'https://api.example.com/'
            f'orders/{order_id}',
            headers={
                'Authorization': f'Bearer {api_key}'
            }
        )
        order = response.json()

        # ◂ MIXED CONCERNS
        if order['total'] > 1000:
            self._send_fraud_alert(order)

        # ◂ DIRECT DB WRITE
        import sqlite3
        conn = sqlite3.connect('orders.db')
        conn.execute(
            'INSERT INTO processed VALUES (?)',
            (order_id,)
        )
        conn.commit()

    def _send_fraud_alert(self, order):
        import smtplib
        # Sends real email — untestable!
        pass`,
    hints: [
      'Separate I/O from business logic',
      'Use dependency injection',
      'Create abstractions for external services',
      'Make side effects explicit',
    ],
    solution: {
      fixes: [
        'Extract dependencies into injected interfaces',
        'Separate business logic from I/O operations',
        'Use repository pattern for data access',
        'Create testable pure functions',
      ],
      fixedCode: `from typing import Protocol

class OrderRepo(Protocol):
    def get_order(self, id: str) -> dict: ...
    def mark_done(self, id: str) -> None: ...

class Notifier(Protocol):
    def fraud_alert(self, order: dict): ...

# ◂ PURE BUSINESS LOGIC
class OrderProcessor:
    def __init__(
        self,
        repo: OrderRepo,
        notifier: Notifier
    ):
        self.repo = repo
        self.notifier = notifier

    def process_order(self, order_id):
        order = self.repo.get_order(order_id)

        if self._is_fraud(order):
            self.notifier.fraud_alert(order)

        self.repo.mark_done(order_id)

    def _is_fraud(self, order) -> bool:
        return order['total'] > 1000

# ◂ EASY TO TEST
class MockRepo:
    def __init__(self, orders):
        self.orders = orders
        self.processed = []

    def get_order(self, id):
        return self.orders[id]

    def mark_done(self, id):
        self.processed.append(id)

def test_fraud_detection():
    repo = MockRepo({
        '123': {'total': 2000}
    })
    notif = MockNotifier()
    proc = OrderProcessor(repo, notif)
    proc.process_order('123')
    assert notif.called
    assert '123' in repo.processed`,
    },
    learningPoints: [
      'Dependency injection enables testing',
      'Separate business logic from I/O',
      'Use protocols/interfaces for flexibility',
      'Pure functions are easier to test',
    ],
  },
  {
    id: 5,
    title: 'Add Error Handling to API Pipeline',
    category: 'RESIL',
    categoryFull: 'Reliability',
    difficulty: 'MED',
    threat: 'HIGH',
    points: 300,
    timeLimit: '20 min',
    icon: '🛡️',
    description: 'Add proper error handling, retries, and fallbacks to this fragile API inference pipeline.',
    buggyCode: `import requests

class APIClient:
    def __init__(self, base_url, api_key):
        self.base_url = base_url
        self.api_key = api_key

    def get_response(self, prompt):
        # ◂ NO ERROR HANDLING
        response = requests.post(
            f'{self.base_url}/generate',
            headers={
                'Authorization':
                    f'Bearer {self.api_key}',
                'Content-Type':
                    'application/json',
            },
            json={
                'prompt': prompt,
                'max_tokens': 1024,
            }
        )
        data = response.json()
        return data['choices'][0]['text']

    def process_batch(self, prompts):
        # ◂ FAILS ENTIRE BATCH
        return [
            self.get_response(p)
            for p in prompts
        ]`,
    hints: [
      'Handle API rate limits',
      'Add retry logic with backoff',
      'Implement circuit breaker pattern',
      'Add timeout handling',
    ],
    solution: {
      fixes: [
        'Add exponential backoff for retries',
        'Handle rate limits gracefully',
        'Implement timeout handling',
        'Add fallback responses',
        'Use circuit breaker for repeated failures',
      ],
      fixedCode: `import requests
import time, logging
from typing import Optional

logger = logging.getLogger(__name__)

class APIClient:
    def __init__(
        self, base_url, api_key,
        max_retries=3
    ):
        self.base_url = base_url
        self.api_key = api_key
        self.max_retries = max_retries
        self.cb_threshold = 5
        self.failures = 0

    def get_response(
        self, prompt,
        timeout=30,
        fallback=None
    ):
        # ◂ CIRCUIT BREAKER
        if self.failures >= self.cb_threshold:
            logger.error("Circuit open")
            return fallback or "Unavailable"

        for attempt in range(self.max_retries):
            try:
                res = requests.post(
                    f'{self.base_url}/generate',
                    headers={
                        'Authorization':
                            f'Bearer {self.api_key}',
                        'Content-Type':
                            'application/json',
                    },
                    json={
                        'prompt': prompt,
                        'max_tokens': 1024,
                    },
                    timeout=timeout
                )

                # ◂ CHECK STATUS
                if res.status_code == 429:
                    wait = 2 ** attempt
                    logger.warning(
                        f"Rate limited, "
                        f"wait {wait}s"
                    )
                    time.sleep(wait)
                    continue

                res.raise_for_status()
                self.failures = 0
                data = res.json()
                return data['choices'][0]['text']

            except requests.Timeout:
                logger.error("Timeout")
                if attempt == self.max_retries-1:
                    self.failures += 1
                    return fallback or "Timeout"

            except requests.RequestException as e:
                logger.error(f"API: {e}")
                self.failures += 1
                time.sleep(2 ** attempt)

        return fallback or "Failed"

    def process_batch(self, prompts):
        results = []
        for i, p in enumerate(prompts):
            try:
                r = self.get_response(
                    p, fallback=f"Err #{i}"
                )
                results.append({
                    "ok": True, "data": r
                })
            except Exception as e:
                results.append({
                    "ok": False,
                    "err": str(e)
                })
        return results`,
    },
    learningPoints: [
      'Always handle external API failures',
      'Implement retry with exponential backoff',
      'Use circuit breakers to prevent cascades',
      'Provide meaningful fallback responses',
    ],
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

const ThreatBar = ({ level }) => {
  const segments = level === 'CRITICAL' ? 5 : level === 'HIGH' ? 4 : level === 'MODERATE' ? 3 : 2;
  const color = level === 'CRITICAL' ? C.red : level === 'HIGH' ? C.amber : C.green;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <View
          key={i}
          style={{
            width: 6, height: 10, borderRadius: 1,
            backgroundColor: i <= segments ? color : C.wire,
          }}
        />
      ))}
    </View>
  );
};

// ═══════════════ MAIN COMPONENT ═══════════════
export default function CodeQualityChallengesScreen() {
  const [selectedChallenge, setSelectedChallenge] = useState(null);
  const [showSolution, setShowSolution] = useState(false);
  const [revealedHints, setRevealedHints] = useState([]);
  const [userScore, setUserScore] = useState(0);
  const [completedChallenges, setCompletedChallenges] = useState([]);
  const [activeCodeTab, setActiveCodeTab] = useState('buggy');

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

  const threatColor = (t) => t === 'CRITICAL' ? C.red : t === 'HIGH' ? C.amber : C.green;
  const threatFaint = (t) => t === 'CRITICAL' ? C.redFaint : t === 'HIGH' ? C.amberFaint : C.greenFaint;
  const diffColor = (d) => d === 'HARD' ? C.red : d === 'MED' ? C.amber : C.green;

  const handleComplete = (id, pts) => {
    if (!completedChallenges.includes(id)) {
      setCompletedChallenges([...completedChallenges, id]);
      setUserScore(userScore + pts);
    }
  };

  const revealHint = (index) => {
    if (!revealedHints.includes(index)) {
      setRevealedHints([...revealedHints, index]);
    }
  };

  const totalPoints = CHALLENGES.reduce((a, c) => a + c.points, 0);
  const completionPct = Math.round((completedChallenges.length / CHALLENGES.length) * 100);

  // ═══════════════════════════════════════
  //           CHALLENGE DETAIL
  // ═══════════════════════════════════════
  if (selectedChallenge) {
    const ch = selectedChallenge;
    const isDone = completedChallenges.includes(ch.id);
    const tc = threatColor(ch.threat);

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
        <View style={s.detailHeader}>
          <TouchableOpacity
            onPress={() => {
              setSelectedChallenge(null);
              setShowSolution(false);
              setRevealedHints([]);
              setActiveCodeTab('buggy');
            }}
            style={s.backTouch}
          >
            <Text style={s.backArrow}>◂</Text>
            <Text style={s.backLabel}>SYNAPSE</Text>
          </TouchableOpacity>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={[s.detailTag, { color: tc }]}>[{ch.category}]</Text>
            <Text style={s.detailTitleSmall} numberOfLines={1}>{ch.title}</Text>
          </View>
          <View style={s.headerPts}>
            <Text style={[s.headerPtsVal, { color: C.gold }]}>{ch.points}</Text>
            <Text style={s.headerPtsLabel}>PTS</Text>
          </View>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 50 }}>
          <View style={s.briefCard}>
            <CornerFrame color={tc} size={8} />
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 22, marginRight: 10 }}>{ch.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.briefTitle}>{ch.title}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  <View style={[s.metaChip, { borderColor: diffColor(ch.difficulty) }]}>
                    <Text style={[s.metaChipText, { color: diffColor(ch.difficulty) }]}>{ch.difficulty}</Text>
                  </View>
                  <View style={[s.metaChip, { borderColor: C.cyan }]}>
                    <Text style={[s.metaChipText, { color: C.cyan }]}>⏱ {ch.timeLimit}</Text>
                  </View>
                  <View style={[s.metaChip, { borderColor: tc }]}>
                    <Text style={[s.metaChipText, { color: tc }]}>THREAT: {ch.threat}</Text>
                  </View>
                </View>
              </View>
            </View>
            <ScanLine color={tc} />
            <Text style={s.briefDesc}>{ch.description}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
              <DataTag label="CATEGORY" value={ch.categoryFull} color={tc} />
              <DataTag label="REWARD" value={`${ch.points} pts`} color={C.gold} />
            </View>
          </View>

          <View style={s.terminalBox}>
            <View style={s.terminalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={[s.termDot, { backgroundColor: C.red }]} />
                <View style={[s.termDot, { backgroundColor: C.amber }]} />
                <View style={[s.termDot, { backgroundColor: C.green }]} />
              </View>
              {showSolution ? (
                <View style={{ flexDirection: 'row', gap: 0 }}>
                  <TouchableOpacity
                    style={[s.codeTab, activeCodeTab === 'buggy' && s.codeTabActive]}
                    onPress={() => setActiveCodeTab('buggy')}
                  >
                    <Text style={[s.codeTabText, activeCodeTab === 'buggy' && s.codeTabTextActive]}>
                      DEFECTIVE
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.codeTab, activeCodeTab === 'fixed' && s.codeTabActive]}
                    onPress={() => setActiveCodeTab('fixed')}
                  >
                    <Text style={[s.codeTabText, activeCodeTab === 'fixed' && s.codeTabTextActive]}>
                      REPAIRED
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={s.terminalLabel}>DEFECTIVE CODE</Text>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={s.codeArea}>
                <Text style={s.codeText}>
                  {showSolution && activeCodeTab === 'fixed'
                    ? ch.solution.fixedCode
                    : ch.buggyCode}
                </Text>
              </View>
            </ScrollView>
            <View style={s.terminalFooter}>
              <Text style={s.terminalFooterText}>
                {showSolution && activeCodeTab === 'fixed'
                  ? `◈ PATCH APPLIED — ${ch.solution.fixes.length} FIXES`
                  : `▲ ${ch.hints.length} DEFECTS DETECTED`}
              </Text>
            </View>
          </View>

          <View style={s.sectionBox}>
            <Text style={s.sectionLabel}>◇ INTEL PACKETS</Text>
            {ch.hints.map((hint, index) => {
              const revealed = revealedHints.includes(index);
              return (
                <TouchableOpacity
                  key={index}
                  style={[s.hintCard, revealed && s.hintCardRevealed]}
                  onPress={() => revealHint(index)}
                  activeOpacity={0.7}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[s.hintIcon, revealed && { backgroundColor: C.cyanFaint, borderColor: C.cyan }]}>
                      <Text style={{ fontSize: 12 }}>{revealed ? '💡' : '🔒'}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      {revealed ? (
                        <Text style={s.hintText}>{hint}</Text>
                      ) : (
                        <Text style={s.hintLocked}>TAP TO DECRYPT INTEL #{index + 1}</Text>
                      )}
                    </View>
                    <Text style={[s.hintTag, { color: revealed ? C.cyan : C.textGhost }]}>
                      {revealed ? 'OPEN' : 'LOCKED'}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {!showSolution ? (
            <TouchableOpacity
              style={s.revealBtn}
              onPress={() => { setShowSolution(true); setActiveCodeTab('fixed'); }}
            >
              <Animated.View style={{ flexDirection: 'row', alignItems: 'center', opacity: pulse }}>
                <Text style={s.revealBtnText}>⟐ DECODE SOLUTION</Text>
              </Animated.View>
            </TouchableOpacity>
          ) : (
            <>
              <View style={s.sectionBox}>
                <Text style={[s.sectionLabel, { color: C.green }]}>◈ APPLIED PATCHES</Text>
                {ch.solution.fixes.map((fix, i) => (
                  <View key={i} style={s.fixRow}>
                    <View style={s.fixBullet}>
                      <Text style={{ fontSize: 9, color: C.green, fontFamily: mono }}>✓</Text>
                    </View>
                    <Text style={s.fixText}>{fix}</Text>
                  </View>
                ))}
              </View>

              <View style={s.sectionBox}>
                <Text style={[s.sectionLabel, { color: C.purple }]}>◈ NEURAL IMPRINT</Text>
                <Text style={s.learnSubtext}>Commit these patterns to memory</Text>
                {ch.learningPoints.map((point, i) => (
                  <View key={i} style={s.learnRow}>
                    <View style={s.learnBullet}>
                      <Text style={{ fontSize: 10, color: C.purple }}>◆</Text>
                    </View>
                    <Text style={s.learnText}>{point}</Text>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                style={[s.completeBtn, isDone && s.completeBtnDone]}
                onPress={() => handleComplete(ch.id, ch.points)}
                disabled={isDone}
              >
                <Text style={[s.completeBtnText, isDone && { color: C.green }]}>
                  {isDone ? '■ REPAIR LOGGED' : '▸ LOG REPAIR COMPLETE'}
                </Text>
                {isDone && (
                  <Text style={s.completePts}>+{ch.points} PTS AWARDED</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ═══════════════════════════════════════
  //           CHALLENGE LIST
  // ═══════════════════════════════════════
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.void }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <View style={s.sysHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={s.sysLogo}>◈ SYNAPSE</Text>
            <Animated.Text style={[s.sysCursor, { opacity: blink }]}>_</Animated.Text>
          </View>
          <Text style={s.sysTagline}>CODE REPAIR TERMINAL</Text>
          <View style={s.sysDivider}>
            <View style={s.sysDivLine} />
            <Text style={s.sysDivText}>THREAT QUEUE</Text>
            <View style={s.sysDivLine} />
          </View>
        </View>

        <View style={s.hudContainer}>
          <CornerFrame color={C.gold} size={10} />
          <View style={s.hudRow}>
            <View style={s.hudBlock}>
              <Text style={s.hudLabel}>SCORE</Text>
              <Text style={[s.hudValue, { color: C.gold }]}>{userScore}</Text>
              <Text style={s.hudSub}>/ {totalPoints}</Text>
            </View>
            <View style={[s.hudDivider, { backgroundColor: C.wire }]} />
            <View style={s.hudBlock}>
              <Text style={s.hudLabel}>REPAIRED</Text>
              <Text style={[s.hudValue, { color: C.green }]}>{completedChallenges.length}</Text>
              <Text style={s.hudSub}>/ {CHALLENGES.length}</Text>
            </View>
            <View style={[s.hudDivider, { backgroundColor: C.wire }]} />
            <View style={s.hudBlock}>
              <Text style={s.hudLabel}>PROGRESS</Text>
              <Text style={[s.hudValue, { color: C.cyan }]}>{completionPct}%</Text>
              <View style={s.hudBar}>
                <View style={[s.hudBarFill, { width: `${completionPct}%` }]} />
              </View>
            </View>
          </View>
        </View>

        {CHALLENGES.map((ch) => {
          const isDone = completedChallenges.includes(ch.id);
          const tc = threatColor(ch.threat);
          const tf = threatFaint(ch.threat);

          return (
            <TouchableOpacity
              key={ch.id}
              style={[s.card, isDone && { borderColor: C.greenDim }]}
              onPress={() => setSelectedChallenge(ch)}
              activeOpacity={0.75}
            >
              <CornerFrame color={isDone ? C.green : tc} size={8} />

              <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 }}>
                <View style={[s.cardIcon, { borderColor: tc }]}>
                  <Text style={{ fontSize: 18 }}>{ch.icon}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 3 }}>
                    <Text style={[s.cardTag, { color: tc }]}>[{ch.category}]</Text>
                    <View style={[s.cardDiffChip, { backgroundColor: tf, borderColor: tc }]}>
                      <Text style={[s.cardDiffText, { color: tc }]}>{ch.difficulty}</Text>
                    </View>
                    {isDone && (
                      <View style={[s.cardDiffChip, { backgroundColor: C.greenFaint, borderColor: C.green, marginLeft: 4 }]}>
                        <Text style={[s.cardDiffText, { color: C.green }]}>REPAIRED</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.cardTitle}>{ch.title}</Text>
                </View>
              </View>

              <Text style={s.cardDesc} numberOfLines={2}>{ch.description}</Text>

              <ScanLine color={tc} />

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
                <DataTag label="THREAT" value={ch.threat} color={tc} />
                <DataTag label="TIME" value={ch.timeLimit} color={C.cyan} />
                <DataTag label="REWARD" value={`${ch.points} pts`} color={C.gold} />
                <DataTag label="TYPE" value={ch.categoryFull} color={C.purple} />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ fontSize: 9, color: C.textGhost, fontFamily: mono, marginRight: 6 }}>THREAT LVL</Text>
                  <ThreatBar level={ch.threat} />
                </View>
                <Text style={[s.cardPts, { color: C.gold }]}>{ch.points} PTS</Text>
              </View>

              <TouchableOpacity
                style={[s.engageBtn, { borderColor: tc, backgroundColor: tf }]}
                onPress={() => setSelectedChallenge(ch)}
              >
                <Text style={[s.engageBtnText, { color: tc }]}>
                  {isDone ? '▸ REVIEW REPAIR' : '▸ ENGAGE THREAT'}
                </Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}

        <View style={s.footer}>
          <Text style={s.footerText}>◈ SYNAPSE v3.2 — CODE REPAIR TERMINAL</Text>
          <Text style={s.footerText}>DETECT. DIAGNOSE. REPAIR. HARDEN.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ═══════════════ STYLES ═══════════════
const s = StyleSheet.create({
  sysHeader: { alignItems: 'center', marginBottom: 20, paddingTop: 8 },
  sysLogo: { fontSize: 26, fontWeight: '800', color: C.cyan, fontFamily: mono, letterSpacing: 3 },
  sysCursor: { fontSize: 26, color: C.cyan, fontFamily: mono, marginLeft: 2 },
  sysTagline: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 4, marginTop: 4 },
  sysDivider: { flexDirection: 'row', alignItems: 'center', marginTop: 16, width: '100%' },
  sysDivLine: { flex: 1, height: 1, backgroundColor: C.wire },
  sysDivText: { color: C.textGhost, fontSize: 9, fontFamily: mono, letterSpacing: 2, marginHorizontal: 12 },
  hudContainer: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    marginBottom: 20, borderWidth: 1, borderColor: C.goldDim,
  },
  hudRow: { flexDirection: 'row', alignItems: 'center' },
  hudBlock: { flex: 1, alignItems: 'center' },
  hudLabel: { fontSize: 8, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 4 },
  hudValue: { fontSize: 26, fontWeight: '800', fontFamily: mono },
  hudSub: { fontSize: 10, color: C.textGhost, fontFamily: mono, marginTop: 2 },
  hudDivider: { width: 1, height: 40, marginHorizontal: 8 },
  hudBar: {
    width: '80%', height: 4, backgroundColor: C.wire,
    borderRadius: 2, marginTop: 6, overflow: 'hidden',
  },
  hudBarFill: { height: '100%', backgroundColor: C.cyan, borderRadius: 2 },
  card: {
    backgroundColor: C.panel, borderRadius: 12, padding: 16,
    marginBottom: 14, borderWidth: 1, borderColor: C.wire,
  },
  cardIcon: {
    width: 40, height: 40, borderRadius: 10, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', backgroundColor: C.panelLit,
  },
  cardTag: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1, marginRight: 8 },
  cardDiffChip: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, borderWidth: 1,
  },
  cardDiffText: { fontSize: 8, fontWeight: '800', fontFamily: mono, letterSpacing: 1 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginTop: 2 },
  cardDesc: { fontSize: 12, color: C.textDim, lineHeight: 18, marginBottom: 4 },
  cardPts: { fontSize: 11, fontWeight: '700', fontFamily: mono },
  engageBtn: {
    borderRadius: 8, paddingVertical: 12, alignItems: 'center', borderWidth: 1,
  },
  engageBtnText: { fontSize: 11, fontWeight: '700', fontFamily: mono, letterSpacing: 2 },
  detailHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.wire,
  },
  backTouch: { flexDirection: 'row', alignItems: 'center', width: 80 },
  backArrow: { fontSize: 18, color: C.textDim, marginRight: 4 },
  backLabel: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  detailTag: { fontSize: 10, fontFamily: mono, fontWeight: '700', letterSpacing: 1 },
  detailTitleSmall: { fontSize: 13, fontWeight: '600', color: C.text, marginTop: 1 },
  headerPts: { width: 50, alignItems: 'center' },
  headerPtsVal: { fontSize: 18, fontWeight: '800', fontFamily: mono },
  headerPtsLabel: { fontSize: 7, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  briefCard: {
    backgroundColor: C.panel, borderRadius: 10, padding: 16,
    borderWidth: 1, borderColor: C.wire, marginBottom: 14,
  },
  briefTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  briefDesc: { fontSize: 13, color: C.textDim, lineHeight: 20 },
  metaChip: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4, borderWidth: 1,
  },
  metaChipText: { fontSize: 9, fontWeight: '700', fontFamily: mono, letterSpacing: 0.5 },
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
  codeTab: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4,
    marginLeft: 4,
  },
  codeTabActive: { backgroundColor: C.wireHot },
  codeTabText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  codeTabTextActive: { color: C.cyan },
  codeArea: { padding: 14 },
  codeText: { fontSize: 11, color: C.green, fontFamily: mono, lineHeight: 18 },
  terminalFooter: {
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: C.panelLit,
    borderTopWidth: 1, borderTopColor: C.wire,
  },
  terminalFooterText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 0.5 },
  sectionBox: { marginBottom: 16 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 1, marginBottom: 10 },
  hintCard: {
    backgroundColor: C.panel, borderRadius: 8, padding: 12,
    marginBottom: 8, borderWidth: 1, borderColor: C.wire,
  },
  hintCardRevealed: { borderColor: C.cyanDim, backgroundColor: C.panelLit },
  hintIcon: {
    width: 30, height: 30, borderRadius: 8, borderWidth: 1,
    borderColor: C.wire, backgroundColor: C.panel,
    alignItems: 'center', justifyContent: 'center',
  },
  hintText: { fontSize: 13, color: C.text, lineHeight: 19 },
  hintLocked: { fontSize: 10, color: C.textGhost, fontFamily: mono, letterSpacing: 1 },
  hintTag: { fontSize: 8, fontFamily: mono, letterSpacing: 1 },
  revealBtn: {
    backgroundColor: C.amberFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', marginBottom: 16, borderWidth: 1, borderColor: C.amberDim,
  },
  revealBtnText: { fontSize: 13, fontWeight: '700', color: C.amber, fontFamily: mono, letterSpacing: 2 },
  fixRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  fixBullet: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 1,
    borderColor: C.greenDim, backgroundColor: C.greenFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  fixText: { fontSize: 13, color: C.text, lineHeight: 19, flex: 1 },
  learnSubtext: { fontSize: 10, color: C.textGhost, fontFamily: mono, marginBottom: 10, marginTop: -6 },
  learnRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 8 },
  learnBullet: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 1, borderColor: C.purpleDim,
    backgroundColor: C.purpleFaint,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  learnText: { fontSize: 13, color: C.textDim, lineHeight: 19, flex: 1 },
  completeBtn: {
    backgroundColor: C.cyanFaint, borderRadius: 10, padding: 16,
    alignItems: 'center', marginTop: 8, marginBottom: 20,
    borderWidth: 1, borderColor: C.cyanDim,
  },
  completeBtnDone: {
    backgroundColor: C.greenFaint, borderColor: C.greenDim,
  },
  completeBtnText: { fontSize: 12, fontWeight: '700', color: C.cyan, fontFamily: mono, letterSpacing: 2 },
  completePts: { fontSize: 10, color: C.greenDim, fontFamily: mono, marginTop: 4 },
  footer: { alignItems: 'center', paddingVertical: 24 },
  footerText: { fontSize: 9, color: C.textGhost, fontFamily: mono, letterSpacing: 2, marginBottom: 4 },
});