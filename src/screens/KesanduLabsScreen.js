import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView,
  Dimensions, TextInput, Animated, Modal
} from 'react-native';

const { width, height } = Dimensions.get('window');

const C = {
  bg: '#0A0A0F',
  panel: '#0F0F1A',
  surface: '#141420',
  border: '#1E1E35',
  borderHot: '#3B3B6B',
  text: '#E8E8F0',
  textDim: '#8888AA',
  textMuted: '#4A4A6A',
  green: '#00FF88',
  greenDim: '#00BB66',
  red: '#FF3366',
  redDim: '#991133',
  yellow: '#FFD700',
  blue: '#4488FF',
  purple: '#9966FF',
  cyan: '#00DDFF',
  orange: '#FF8833',
};

// ─── Lab Curriculum ───────────────────────────────────────────────
const LABS = [
  {
    id: 'kafka-1',
    track: 'Data Engineering',
    title: 'Kafka: Debug a Broken Producer',
    difficulty: 'Intermediate',
    xp: 150,
    icon: '⚡',
    concept: 'Kafka Producer Config',
    objective: 'Your Kafka producer is silently dropping messages. Fix the config to guarantee delivery.',
    context: `You're on-call. The data pipeline dashboard shows 0 messages ingested for the last 5 minutes.
No errors in the app logs. CEO is asking why the analytics dashboard is frozen.`,
    brokenCode: `from kafka import KafkaProducer
import json

producer = KafkaProducer(
    bootstrap_servers=['kafka:9092'],
    value_serializer=lambda v: json.dumps(v).encode()
    # Missing configs here...
)

def send_event(event):
    producer.send('user-events', event)
    # Fire and forget - what could go wrong?

send_event({"user_id": 123, "action": "purchase", "amount": 99.99})
print("Done!")`,
    hint: `The producer is using fire-and-forget mode (acks=0). Messages are sent but never confirmed.
Also missing: retries config, and producer.flush() before exit.`,
    solution: `from kafka import KafkaProducer
import json

producer = KafkaProducer(
    bootstrap_servers=['kafka:9092'],
    value_serializer=lambda v: json.dumps(v).encode(),
    acks='all',          # Wait for ALL replicas to confirm
    retries=3,           # Retry on transient failures
    max_block_ms=10000   # Timeout if broker unreachable
)

def send_event(event):
    future = producer.send('user-events', event)
    record_metadata = future.get(timeout=10)  # Block until confirmed
    return record_metadata

send_event({"user_id": 123, "action": "purchase", "amount": 99.99})
producer.flush()  # Ensure all buffered messages are sent
print("Done!")`,
    terminalSteps: {
      broken: [
        { delay: 300, line: '$ python producer.py', type: 'cmd' },
        { delay: 600, line: 'Done!', type: 'out' },
        { delay: 400, line: '', type: 'out' },
        { delay: 200, line: '# Checking Kafka topic...', type: 'comment' },
        { delay: 800, line: '$ kafka-console-consumer --topic user-events --from-beginning', type: 'cmd' },
        { delay: 1200, line: '(no messages received after 30s)', type: 'error' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: '# Messages were "sent" but never confirmed by broker', type: 'comment' },
        { delay: 300, line: '# Broker was momentarily slow → messages silently dropped', type: 'error' },
      ],
      fixed: [
        { delay: 300, line: '$ python producer.py', type: 'cmd' },
        { delay: 800, line: 'Sending to topic user-events partition 2 offset 18441...', type: 'out' },
        { delay: 400, line: '✓ Message confirmed: partition=2, offset=18441', type: 'success' },
        { delay: 300, line: 'Done!', type: 'out' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: '# Verifying delivery...', type: 'comment' },
        { delay: 600, line: '$ kafka-console-consumer --topic user-events --from-beginning', type: 'cmd' },
        { delay: 600, line: '{"user_id": 123, "action": "purchase", "amount": 99.99}', type: 'success' },
        { delay: 300, line: '', type: 'out' },
        { delay: 200, line: '✓ Message confirmed in topic. Pipeline restored.', type: 'success' },
      ]
    },
    quiz: {
      question: "What does acks='all' mean in Kafka?",
      options: [
        "All consumers must acknowledge the message",
        "The leader AND all in-sync replicas must confirm the write",
        "The producer waits for acknowledgment from all brokers in the cluster",
        "Message is written to disk before acknowledging"
      ],
      correct: 1,
      explanation: "acks='all' (or acks=-1) means the leader partition waits for all ISR (In-Sync Replicas) to confirm the write before sending ack to the producer. This prevents data loss if the leader crashes immediately after writing."
    }
  },
  {
    id: 'spark-2',
    track: 'Data Engineering',
    title: 'Spark: Fix the Data Skew',
    difficulty: 'Advanced',
    xp: 200,
    icon: '🔥',
    concept: 'Spark Shuffle & Salting',
    objective: 'A Spark join is taking 3 hours. One task is processing 95% of the data. Fix it.',
    context: `Daily aggregation job started failing SLA. Looking at Spark UI:
- Task 0: 2h 58min (processing 950GB)
- Tasks 1-199: 45 seconds each (processing ~2.5GB each)
The join key is user_id, and user_id=1 is Elon Musk (500M tweets).`,
    brokenCode: `from pyspark.sql import SparkSession
from pyspark.sql import functions as F

spark = SparkSession.builder.getOrCreate()

tweets = spark.read.parquet("s3://data/tweets/")
users = spark.read.parquet("s3://data/users/")

# This join causes extreme skew because user_id=1 has 500M rows
result = tweets.join(users, "user_id", "left") \\
               .groupBy("user_id", "country") \\
               .agg(F.count("*").alias("tweet_count"))

result.write.parquet("s3://output/tweet_counts/")`,
    hint: `Apply "salting" to break the hot key into multiple partitions.
Add a random salt (0-9) to the skewed key, replicate the small table with all salt values,
then join on (user_id + salt). Remove salt after join.`,
    solution: `from pyspark.sql import SparkSession
from pyspark.sql import functions as F
from pyspark.sql.types import IntegerType

spark = SparkSession.builder.getOrCreate()

tweets = spark.read.parquet("s3://data/tweets/")
users = spark.read.parquet("s3://data/users/")

SALT_FACTOR = 10  # Split hot key into 10 partitions

# Step 1: Add random salt to the large table
tweets_salted = tweets.withColumn(
    "salt", (F.rand() * SALT_FACTOR).cast(IntegerType())
).withColumn(
    "salted_key", F.concat(F.col("user_id").cast("string"), F.lit("_"), F.col("salt"))
)

# Step 2: Explode the small table to match all salt values
salt_range = spark.range(SALT_FACTOR).select(
    F.col("id").alias("salt")
)
users_exploded = users.crossJoin(salt_range).withColumn(
    "salted_key", F.concat(F.col("user_id").cast("string"), F.lit("_"), F.col("salt"))
)

# Step 3: Join on salted key (data evenly distributed now)
result = tweets_salted.join(users_exploded, "salted_key", "left") \\
               .groupBy("user_id", "country") \\
               .agg(F.count("*").alias("tweet_count"))

result.write.parquet("s3://output/tweet_counts/")`,
    terminalSteps: {
      broken: [
        { delay: 300, line: '$ spark-submit job.py', type: 'cmd' },
        { delay: 600, line: '[Stage 3] Shuffle Write: 1.1 TB', type: 'out' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: 'Tasks Progress:', type: 'comment' },
        { delay: 200, line: '  Task 000: [████████████████████] 2h 58m  950.2 GB', type: 'error' },
        { delay: 200, line: '  Task 001: [████████████████████] 0h 00m  2.3 GB  ✓', type: 'out' },
        { delay: 200, line: '  Task 002: [████████████████████] 0h 00m  2.1 GB  ✓', type: 'out' },
        { delay: 200, line: '  Task 003: [████████████████████] 0h 01m  2.4 GB  ✓', type: 'out' },
        { delay: 300, line: '  ... (196 tasks idle, waiting for Task 000)', type: 'error' },
        { delay: 500, line: '', type: 'out' },
        { delay: 300, line: 'ERROR: SLA breach. Job exceeded 3h limit.', type: 'error' },
        { delay: 300, line: 'Cause: Data skew on user_id=1 (500M rows)', type: 'error' },
      ],
      fixed: [
        { delay: 300, line: '$ spark-submit job_salted.py', type: 'cmd' },
        { delay: 600, line: '[Stage 3] Shuffle Write: 1.1 TB (salted)', type: 'out' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: 'Tasks Progress (salt_factor=10):', type: 'comment' },
        { delay: 200, line: '  Task 000: [████████████████████] 0h 18m  97.2 GB  ✓', type: 'success' },
        { delay: 200, line: '  Task 001: [████████████████████] 0h 17m  95.8 GB  ✓', type: 'success' },
        { delay: 200, line: '  Task 002: [████████████████████] 0h 18m  98.1 GB  ✓', type: 'success' },
        { delay: 200, line: '  ... (all 200 tasks balanced)', type: 'success' },
        { delay: 500, line: '', type: 'out' },
        { delay: 400, line: '✓ Job completed in 22 minutes. SLA met.', type: 'success' },
        { delay: 300, line: 'Hot key user_id=1 distributed across 10 partitions.', type: 'success' },
      ]
    },
    quiz: {
      question: "Why does data skew cause the entire job to slow down, even though only one task is slow?",
      options: [
        "Spark has a global memory limit that gets exhausted by the large partition",
        "All downstream stages wait for ALL tasks in the previous stage to complete",
        "The slow task blocks the Spark driver from scheduling new jobs",
        "Large partitions cause GC pauses that affect the whole cluster"
      ],
      correct: 1,
      explanation: "Spark stages are synchronous barriers — every task in Stage N must complete before Stage N+1 begins. So if 199 tasks finish in 45 seconds but 1 task takes 3 hours, the entire job takes 3 hours. This is why eliminating skew is critical."
    }
  },
  {
    id: 'sql-3',
    track: 'Data Engineering',
    title: 'SQL: Optimize a Slow Query',
    difficulty: 'Intermediate',
    xp: 120,
    icon: '🐢',
    concept: 'Query Optimization & Indexes',
    objective: 'This query runs in 47 seconds on production. Make it run in under 200ms.',
    context: `User profile API endpoint is timing out. Profiling shows it's a single SQL query.
Table: events (2.3 billion rows)
Current query time: 47.3 seconds
SLA requirement: < 500ms`,
    brokenCode: `-- Finding all purchase events for a user in the last 30 days
-- This runs in 47 seconds on prod. The table has 2.3B rows.

SELECT 
    user_id,
    event_type,
    event_data,
    created_at
FROM events
WHERE 
    created_at > NOW() - INTERVAL '30 days'
    AND event_type = 'purchase'
    AND user_id = 12345
ORDER BY created_at DESC;

-- EXPLAIN shows: Seq Scan on events (cost=0.00..892341.20 rows=2300000000)
-- It's scanning ALL 2.3 billion rows!`,
    hint: `The query scans the entire table. You need a composite index.
Rule of thumb: Most selective column first.
user_id has high cardinality → put it first.
Also consider a partial index on event_type='purchase' if you query it often.`,
    solution: `-- Step 1: Create composite index (most selective first)
CREATE INDEX CONCURRENTLY idx_events_user_type_time 
ON events (user_id, event_type, created_at DESC);

-- Step 2: Optional - partial index for common filter
CREATE INDEX CONCURRENTLY idx_events_purchases
ON events (user_id, created_at DESC)
WHERE event_type = 'purchase';

-- Same query now uses index:
SELECT 
    user_id,
    event_type,
    event_data,
    created_at
FROM events
WHERE 
    created_at > NOW() - INTERVAL '30 days'
    AND event_type = 'purchase'
    AND user_id = 12345
ORDER BY created_at DESC;

-- EXPLAIN now shows: 
-- Index Scan using idx_events_user_type_time (cost=0.57..128.30 rows=47)
-- Query time: 12ms ✓`,
    terminalSteps: {
      broken: [
        { delay: 300, line: '$ psql -c "EXPLAIN ANALYZE SELECT ..."', type: 'cmd' },
        { delay: 800, line: 'Seq Scan on events', type: 'error' },
        { delay: 200, line: '  (cost=0.00..892341.20 rows=2300000000 width=256)', type: 'error' },
        { delay: 200, line: '  Filter: ((user_id = 12345) AND (event_type = \'purchase\'))', type: 'out' },
        { delay: 200, line: '  Rows Removed by Filter: 2299999953', type: 'error' },
        { delay: 300, line: '', type: 'out' },
        { delay: 400, line: 'Planning Time: 2.3 ms', type: 'out' },
        { delay: 400, line: 'Execution Time: 47341.8 ms  ← 47 SECONDS', type: 'error' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: 'ERROR: Scanned 2.3B rows to return 47 rows. 99.999% waste.', type: 'error' },
      ],
      fixed: [
        { delay: 300, line: '$ psql -c "CREATE INDEX CONCURRENTLY ..."', type: 'cmd' },
        { delay: 1000, line: 'CREATE INDEX (building... 2.3B rows)', type: 'out' },
        { delay: 800, line: '✓ Index created successfully', type: 'success' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: '$ psql -c "EXPLAIN ANALYZE SELECT ..."', type: 'cmd' },
        { delay: 600, line: 'Index Scan using idx_events_user_type_time on events', type: 'success' },
        { delay: 200, line: '  (cost=0.57..128.30 rows=47 width=256)', type: 'success' },
        { delay: 200, line: '  Index Cond: (user_id = 12345 AND event_type = \'purchase\')', type: 'out' },
        { delay: 300, line: '', type: 'out' },
        { delay: 300, line: 'Planning Time: 0.4 ms', type: 'out' },
        { delay: 300, line: 'Execution Time: 12.1 ms  ← 3,900x faster ✓', type: 'success' },
      ]
    },
    quiz: {
      question: "Why should user_id come before event_type in the composite index?",
      options: [
        "Alphabetical ordering improves B-tree performance",
        "user_id has higher cardinality — it filters more rows, making subsequent filters cheaper",
        "The WHERE clause order must match the index column order",
        "Postgres requires primary-key-related columns to be listed first"
      ],
      correct: 1,
      explanation: "Index column order matters. Postgres can use a composite index (a, b, c) for queries filtering on (a), (a,b), or (a,b,c) — but NOT for queries filtering only on (b) or (c). Put the most selective (highest cardinality) column first to maximize rows filtered early."
    }
  },
  {
    id: 'airflow-4',
    track: 'Data Engineering',
    title: 'Airflow: Fix the Broken DAG',
    difficulty: 'Intermediate',
    xp: 130,
    icon: '🌊',
    concept: 'Airflow DAG Design & Scheduling',
    objective: 'Your Airflow DAG is running tasks in parallel that need to be sequential. Add dependencies.',
    context: `ETL pipeline for a financial reporting system. Tasks are:
1. extract_data → Must run first
2. validate_data → Must run AFTER extract
3. transform_data → Must run AFTER validate
4. load_to_warehouse → Must run AFTER transform
5. send_report → Must run AFTER load

Currently: ALL tasks start simultaneously. validate runs before extract finishes.
Result: Downstream tasks fail with "No data found" errors.`,
    brokenCode: `from airflow import DAG
from airflow.operators.python import PythonOperator
from datetime import datetime, timedelta

with DAG(
    'financial_etl',
    start_date=datetime(2024, 1, 1),
    schedule_interval='0 6 * * *',
    catchup=False
) as dag:

    extract = PythonOperator(
        task_id='extract_data',
        python_callable=extract_from_source
    )

    validate = PythonOperator(
        task_id='validate_data',
        python_callable=validate_schema
    )

    transform = PythonOperator(
        task_id='transform_data',
        python_callable=apply_transformations
    )

    load = PythonOperator(
        task_id='load_to_warehouse',
        python_callable=load_to_bigquery
    )

    report = PythonOperator(
        task_id='send_report',
        python_callable=email_stakeholders
    )
    # WHERE ARE THE DEPENDENCIES?!`,
    hint: `Use the >> operator (or set_downstream()) to define task dependencies.
extract >> validate means "validate runs after extract completes successfully".
Chain them: extract >> validate >> transform >> load >> report`,
    solution: `from airflow import DAG
from airflow.operators.python import PythonOperator
from datetime import datetime, timedelta

default_args = {
    'retries': 2,
    'retry_delay': timedelta(minutes=5),
    'email_on_failure': True,
}

with DAG(
    'financial_etl',
    default_args=default_args,
    start_date=datetime(2024, 1, 1),
    schedule_interval='0 6 * * *',
    catchup=False,
    max_active_runs=1  # Prevent concurrent runs
) as dag:

    extract = PythonOperator(
        task_id='extract_data',
        python_callable=extract_from_source
    )

    validate = PythonOperator(
        task_id='validate_data',
        python_callable=validate_schema
    )

    transform = PythonOperator(
        task_id='transform_data',
        python_callable=apply_transformations
    )

    load = PythonOperator(
        task_id='load_to_warehouse',
        python_callable=load_to_bigquery
    )

    report = PythonOperator(
        task_id='send_report',
        python_callable=email_stakeholders
    )

    # Define sequential dependencies ✓
    extract >> validate >> transform >> load >> report`,
    terminalSteps: {
      broken: [
        { delay: 300, line: '$ airflow dags trigger financial_etl', type: 'cmd' },
        { delay: 600, line: '[2024-01-15 06:00:01] extract_data    RUNNING', type: 'out' },
        { delay: 200, line: '[2024-01-15 06:00:01] validate_data   RUNNING  ← starts immediately!', type: 'error' },
        { delay: 200, line: '[2024-01-15 06:00:01] transform_data  RUNNING  ← no data yet!', type: 'error' },
        { delay: 200, line: '[2024-01-15 06:00:01] load_to_warehouse RUNNING', type: 'error' },
        { delay: 200, line: '[2024-01-15 06:00:01] send_report     RUNNING', type: 'error' },
        { delay: 600, line: '', type: 'out' },
        { delay: 300, line: '[2024-01-15 06:00:05] validate_data   FAILED', type: 'error' },
        { delay: 200, line: '  FileNotFoundError: /tmp/extract_output.parquet not found', type: 'error' },
        { delay: 200, line: '[2024-01-15 06:00:06] transform_data  FAILED', type: 'error' },
        { delay: 200, line: '[2024-01-15 06:00:06] send_report     FAILED', type: 'error' },
      ],
      fixed: [
        { delay: 300, line: '$ airflow dags trigger financial_etl', type: 'cmd' },
        { delay: 600, line: '[06:00:01] extract_data    RUNNING...', type: 'out' },
        { delay: 800, line: '[06:00:43] extract_data    SUCCESS  (42s, 1.2M rows)', type: 'success' },
        { delay: 400, line: '[06:00:43] validate_data   RUNNING...', type: 'out' },
        { delay: 600, line: '[06:00:51] validate_data   SUCCESS  (8s, schema OK)', type: 'success' },
        { delay: 400, line: '[06:00:51] transform_data  RUNNING...', type: 'out' },
        { delay: 800, line: '[06:02:14] transform_data  SUCCESS  (83s)', type: 'success' },
        { delay: 400, line: '[06:02:14] load_to_warehouse RUNNING...', type: 'out' },
        { delay: 700, line: '[06:03:58] load_to_warehouse SUCCESS  (104s, BigQuery loaded)', type: 'success' },
        { delay: 400, line: '[06:03:58] send_report     RUNNING...', type: 'out' },
        { delay: 400, line: '[06:04:03] send_report     SUCCESS  (5s, email sent)', type: 'success' },
      ]
    },
    quiz: {
      question: "What happens in Airflow if extract_data fails? (with proper dependencies: extract >> validate >> transform >> load >> report)",
      options: [
        "All tasks are marked as failed immediately",
        "validate_data and all downstream tasks are marked as 'upstream_failed' and skipped",
        "Airflow retries extract_data indefinitely until it succeeds",
        "Only validate_data fails; transform and load run independently"
      ],
      correct: 1,
      explanation: "When a task fails, all downstream tasks (that depend on it) are marked as 'upstream_failed' and do not run. This prevents wasted compute and misleading partial results. Configure retries on the failing task to handle transient issues automatically."
    }
  },
  {
    id: 'cap-5',
    track: 'AI Engineering',
    title: 'RAG: Fix Hallucinating LLM',
    difficulty: 'Advanced',
    xp: 250,
    icon: '🤖',
    concept: 'RAG Pipeline Debugging',
    objective: 'Your RAG chatbot is confidently answering with wrong information. Debug and fix the retrieval pipeline.',
    context: `Medical Q&A chatbot for a clinic. Users ask about drug interactions.
Bug reported: "I asked about aspirin + warfarin interaction. The bot said it's safe.
It's NOT safe — it can cause severe bleeding."

The vector store has the correct document. The LLM is ignoring retrieved context.`,
    brokenCode: `from openai import OpenAI
from pinecone import Pinecone

client = OpenAI()
pc = Pinecone(api_key="...")
index = pc.Index("medical-docs")

def answer_medical_question(question: str) -> str:
    # Retrieve relevant context
    embedding = client.embeddings.create(
        input=question,
        model="text-embedding-3-small"
    ).data[0].embedding
    
    results = index.query(vector=embedding, top_k=3)
    context = "\\n".join([r['metadata']['text'] for r in results['matches']])
    
    # Generate answer - BUG IS HERE
    response = client.chat.completions.create(
        model="gpt-4",
        messages=[
            {"role": "system", "content": "You are a helpful medical assistant."},
            {"role": "user", "content": question}
            # WHERE IS THE CONTEXT?!
        ]
    )
    return response.choices[0].message.content`,
    hint: `The context is retrieved but never passed to the LLM!
The user message should include the retrieved context.
Also: system prompt should instruct the model to ONLY use provided context,
not its training data (which may be outdated or wrong for specific medical guidelines).`,
    solution: `from openai import OpenAI
from pinecone import Pinecone

client = OpenAI()
pc = Pinecone(api_key="...")
index = pc.Index("medical-docs")

SYSTEM_PROMPT = """You are a medical information assistant.
CRITICAL RULES:
1. ONLY answer using the provided CONTEXT below
2. If the context doesn't contain enough information, say "I don't have enough information"
3. NEVER use your training knowledge for medical facts — it may be outdated
4. Always cite which document your answer comes from
5. For drug interactions, explicitly state the severity level"""

def answer_medical_question(question: str) -> str:
    # Retrieve relevant context
    embedding = client.embeddings.create(
        input=question,
        model="text-embedding-3-small"
    ).data[0].embedding
    
    results = index.query(
        vector=embedding,
        top_k=5,  # Increased for better recall
        include_metadata=True
    )
    
    # Check retrieval quality
    if not results['matches'] or results['matches'][0]['score'] < 0.7:
        return "I couldn't find relevant information in our medical database."
    
    context_parts = []
    for i, match in enumerate(results['matches']):
        context_parts.append(
            f"[Doc {i+1} - Score: {match['score']:.2f}]\\n{match['metadata']['text']}"
        )
    context = "\\n\\n".join(context_parts)
    
    # Pass context explicitly in the prompt ✓
    response = client.chat.completions.create(
        model="gpt-4",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"CONTEXT:\\n{context}\\n\\nQUESTION: {question}"}
        ],
        temperature=0.1  # Lower temp for factual medical info
    )
    return response.choices[0].message.content`,
    terminalSteps: {
      broken: [
        { delay: 300, line: '>>> answer_medical_question("aspirin + warfarin interaction?")', type: 'cmd' },
        { delay: 1200, line: 'Retrieving from vector store... [3 docs found, score: 0.89]', type: 'out' },
        { delay: 600, line: '', type: 'out' },
        { delay: 300, line: 'LLM Response:', type: 'comment' },
        { delay: 400, line: '"Aspirin and warfarin can generally be taken together.', type: 'error' },
        { delay: 200, line: ' Low-dose aspirin is often used alongside warfarin', type: 'error' },
        { delay: 200, line: ' for cardiovascular protection with minimal risk."', type: 'error' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: '⚠ WRONG! Context retrieved but NEVER sent to LLM!', type: 'error' },
        { delay: 300, line: '⚠ LLM answered from training data (generalized, not specific)', type: 'error' },
        { delay: 300, line: '⚠ Actual guidance: HIGH bleeding risk, requires careful monitoring', type: 'error' },
      ],
      fixed: [
        { delay: 300, line: '>>> answer_medical_question("aspirin + warfarin interaction?")', type: 'cmd' },
        { delay: 1200, line: 'Retrieving from vector store... [5 docs found]', type: 'out' },
        { delay: 300, line: '  Doc 1: Drug Interactions DB (score: 0.94) ✓', type: 'success' },
        { delay: 200, line: '  Doc 2: BNF Guidelines Ch.2 (score: 0.91) ✓', type: 'success' },
        { delay: 200, line: 'Passing context to LLM...', type: 'out' },
        { delay: 800, line: '', type: 'out' },
        { delay: 300, line: 'LLM Response (grounded in retrieved context):', type: 'comment' },
        { delay: 400, line: '"⚠ HIGH RISK INTERACTION (Source: Drug Interactions DB)', type: 'success' },
        { delay: 200, line: ' Concomitant use significantly increases bleeding risk.', type: 'success' },
        { delay: 200, line: ' INR must be monitored closely. Consult prescribing physician', type: 'success' },
        { delay: 200, line: ' before combining. See BNF 2024 section 2.8.2."', type: 'success' },
        { delay: 400, line: '', type: 'out' },
        { delay: 300, line: '✓ Answer grounded in retrieved documents. Hallucination prevented.', type: 'success' },
      ]
    },
    quiz: {
      question: "What is 'hallucination' in the context of RAG pipelines?",
      options: [
        "When the vector store returns irrelevant documents",
        "When the LLM generates plausible-sounding but factually incorrect information, not grounded in retrieved context",
        "When the embedding model produces incorrect vector representations",
        "When the LLM refuses to answer due to safety filters"
      ],
      correct: 1,
      explanation: "Hallucination occurs when an LLM generates confident-sounding text that isn't grounded in the provided context or factual reality. In RAG, this often happens when context isn't properly injected into the prompt, or when the model is allowed to use its parametric (training) knowledge instead of retrieved knowledge."
    }
  },
];

// ─── Terminal Component ──────────────────────────────────────────
function Terminal({ lines, isRunning }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollToEnd({ animated: true });
    }
  }, [lines]);

  const getLineStyle = (type) => {
    switch (type) {
      case 'cmd': return { color: C.cyan };
      case 'success': return { color: C.green };
      case 'error': return { color: C.red };
      case 'comment': return { color: C.textDim, fontStyle: 'italic' };
      default: return { color: C.text };
    }
  };

  const getPrefix = (type) => {
    switch (type) {
      case 'cmd': return '';
      case 'success': return '';
      case 'error': return '';
      case 'comment': return '';
      default: return '';
    }
  };

  return (
    <View style={styles.terminal}>
      <View style={styles.terminalHeader}>
        <View style={[styles.termDot, { backgroundColor: C.red }]} />
        <View style={[styles.termDot, { backgroundColor: C.yellow }]} />
        <View style={[styles.termDot, { backgroundColor: C.green }]} />
        <Text style={styles.terminalTitle}>terminal</Text>
      </View>
      <ScrollView ref={scrollRef} style={styles.terminalBody} nestedScrollEnabled>
        {lines.map((line, i) => (
          <Text key={i} style={[styles.termLine, getLineStyle(line.type)]}>
            {line.type === 'cmd' ? '$ ' : '  '}{line.line}
          </Text>
        ))}
        {isRunning && (
          <Text style={[styles.termLine, { color: C.yellow }]}>  ▌</Text>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Code Editor Component ──────────────────────────────────────
function CodeBlock({ code, editable, value, onChangeText, label, labelColor }) {
  return (
    <View style={styles.codeContainer}>
      {label && (
        <View style={[styles.codeLabel, { borderLeftColor: labelColor || C.blue }]}>
          <Text style={[styles.codeLabelText, { color: labelColor || C.blue }]}>{label}</Text>
        </View>
      )}
      {editable ? (
        <TextInput
          style={styles.codeEditor}
          value={value}
          onChangeText={onChangeText}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
        />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text style={styles.codeText}>{code}</Text>
        </ScrollView>
      )}
    </View>
  );
}

// ─── Main Lab Screen ─────────────────────────────────────────────
export default function KesanduLabsScreen() {
  const [view, setView] = useState('home'); // home | lab | complete
  const [selectedLab, setSelectedLab] = useState(null);
  const [stage, setStage] = useState('context'); // context | broken | editor | solution | quiz | done
  const [terminalLines, setTerminalLines] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [userCode, setUserCode] = useState('');
  const [showSolution, setShowSolution] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState(null);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [completedLabs, setCompletedLabs] = useState([]);
  const [totalXP, setTotalXP] = useState(0);
  const [activeTrack, setActiveTrack] = useState('All');

  const tracks = ['All', 'Data Engineering', 'AI Engineering'];

  const filteredLabs = activeTrack === 'All'
    ? LABS
    : LABS.filter(l => l.track === activeTrack);

  const runTerminal = useCallback((steps, onDone) => {
    setTerminalLines([]);
    setIsRunning(true);
    let i = 0;
    let accumulated = 0;

    steps.forEach((step, idx) => {
      accumulated += step.delay;
      setTimeout(() => {
        setTerminalLines(prev => [...prev, { line: step.line, type: step.type }]);
        if (idx === steps.length - 1) {
          setIsRunning(false);
          if (onDone) setTimeout(onDone, 800);
        }
      }, accumulated);
    });
  }, []);

  const openLab = (lab) => {
    setSelectedLab(lab);
    setStage('context');
    setTerminalLines([]);
    setUserCode(lab.brokenCode);
    setShowSolution(false);
    setQuizAnswer(null);
    setQuizSubmitted(false);
    setView('lab');
  };

  const handleRunBroken = () => {
    setStage('broken');
    runTerminal(selectedLab.terminalSteps.broken, () => setStage('editor'));
  };

  const handleRunFixed = () => {
    runTerminal(selectedLab.terminalSteps.fixed, () => setStage('quiz'));
  };

  const handleSubmitQuiz = () => {
    if (quizAnswer === null) return;
    setQuizSubmitted(true);
    if (quizAnswer === selectedLab.quiz.correct) {
      setTimeout(() => {
        setStage('done');
        if (!completedLabs.includes(selectedLab.id)) {
          setCompletedLabs(prev => [...prev, selectedLab.id]);
          setTotalXP(prev => prev + selectedLab.xp);
        }
      }, 1500);
    }
  };

  const difficultyColor = (d) => {
    if (d === 'Beginner') return C.green;
    if (d === 'Intermediate') return C.blue;
    if (d === 'Advanced') return C.orange;
    return C.red;
  };

  // ── HOME VIEW ──────────────────────────────────────────────────
  if (view === 'home') {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.homeHeader}>
            <View style={styles.xpBadge}>
              <Text style={styles.xpBadgeText}>⚡ {totalXP} XP</Text>
            </View>
            <Text style={styles.homeTitle}>KESANDU</Text>
            <Text style={styles.homeSubTitle}>LABS</Text>
            <Text style={styles.homeTagline}>
              Real broken code. Real debugging. Real skills.
            </Text>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{completedLabs.length}</Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{LABS.length - completedLabs.length}</Text>
                <Text style={styles.statLabel}>Remaining</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statNum}>{LABS.reduce((a, b) => a + b.xp, 0)}</Text>
                <Text style={styles.statLabel}>Total XP</Text>
              </View>
            </View>
          </View>

          {/* Tracks */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.trackScroll}
            contentContainerStyle={styles.trackContainer}
          >
            {tracks.map(t => (
              <TouchableOpacity
                key={t}
                style={[styles.trackChip, activeTrack === t && styles.trackChipActive]}
                onPress={() => setActiveTrack(t)}
              >
                <Text style={[styles.trackChipText, activeTrack === t && styles.trackChipTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Lab Cards */}
          <View style={styles.labsList}>
            {filteredLabs.map(lab => {
              const done = completedLabs.includes(lab.id);
              return (
                <TouchableOpacity
                  key={lab.id}
                  style={[styles.labCard, done && styles.labCardDone]}
                  onPress={() => openLab(lab)}
                  activeOpacity={0.8}
                >
                  {done && (
                    <View style={styles.doneRibbon}>
                      <Text style={styles.doneRibbonText}>✓ DONE</Text>
                    </View>
                  )}
                  <View style={styles.labCardTop}>
                    <Text style={styles.labCardIcon}>{lab.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.labCardTrack}>{lab.track}</Text>
                      <Text style={styles.labCardTitle}>{lab.title}</Text>
                      <Text style={styles.labCardConcept}>{lab.concept}</Text>
                    </View>
                    <View style={styles.labXP}>
                      <Text style={styles.labXPText}>+{lab.xp}</Text>
                      <Text style={styles.labXPLabel}>XP</Text>
                    </View>
                  </View>

                  <Text style={styles.labCardObjective} numberOfLines={2}>
                    {lab.objective}
                  </Text>

                  <View style={styles.labCardFooter}>
                    <View style={[styles.diffChip, { borderColor: difficultyColor(lab.difficulty) }]}>
                      <Text style={[styles.diffChipText, { color: difficultyColor(lab.difficulty) }]}>
                        {lab.difficulty}
                      </Text>
                    </View>
                    <Text style={styles.labCardArrow}>Start Lab →</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* What this actually is */}
          <View style={styles.methodCard}>
            <Text style={styles.methodTitle}>How It Works</Text>
            <View style={styles.methodStep}>
              <Text style={styles.methodNum}>01</Text>
              <Text style={styles.methodText}>Read the real-world incident scenario</Text>
            </View>
            <View style={styles.methodStep}>
              <Text style={styles.methodNum}>02</Text>
              <Text style={styles.methodText}>Run the broken code — watch it fail in the terminal</Text>
            </View>
            <View style={styles.methodStep}>
              <Text style={styles.methodNum}>03</Text>
              <Text style={styles.methodText}>Fix the code in the editor (hint available)</Text>
            </View>
            <View style={styles.methodStep}>
              <Text style={styles.methodNum}>04</Text>
              <Text style={styles.methodText}>Run your fix — see the terminal output change</Text>
            </View>
            <View style={styles.methodStep}>
              <Text style={styles.methodNum}>05</Text>
              <Text style={styles.methodText}>Answer a concept question to lock in the learning</Text>
            </View>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ── LAB VIEW ──────────────────────────────────────────────────
  if (view === 'lab' && selectedLab) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.labTopBar}>
          <TouchableOpacity onPress={() => setView('home')} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Labs</Text>
          </TouchableOpacity>
          <Text style={styles.labTopTitle} numberOfLines={1}>{selectedLab.title}</Text>
          <View style={styles.labXPSmall}>
            <Text style={styles.labXPSmallText}>+{selectedLab.xp} XP</Text>
          </View>
        </View>

        {/* Stage Progress */}
        <View style={styles.progressBar}>
          {['context', 'broken', 'editor', 'quiz', 'done'].map((s, i) => (
            <View
              key={s}
              style={[
                styles.progressStep,
                ['context', 'broken', 'editor', 'quiz', 'done'].indexOf(stage) >= i
                  ? styles.progressStepActive
                  : {}
              ]}
            />
          ))}
        </View>

        <ScrollView style={styles.labContent} showsVerticalScrollIndicator={false}>

          {/* CONTEXT STAGE */}
          {(stage === 'context') && (
            <View>
              <View style={styles.incidentBanner}>
                <Text style={styles.incidentIcon}>🚨</Text>
                <Text style={styles.incidentLabel}>INCIDENT</Text>
              </View>
              <Text style={styles.labObjective}>{selectedLab.objective}</Text>
              <View style={styles.contextBox}>
                <Text style={styles.contextLabel}>SITUATION</Text>
                <Text style={styles.contextText}>{selectedLab.context}</Text>
              </View>

              <Text style={styles.sectionLabel}>THE BROKEN CODE</Text>
              <CodeBlock
                code={selectedLab.brokenCode}
                label="⚠ BROKEN — Do not run in prod"
                labelColor={C.red}
              />

              <TouchableOpacity style={styles.primaryBtn} onPress={handleRunBroken}>
                <Text style={styles.primaryBtnText}>▶ Run Broken Code</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* BROKEN / RUNNING STAGE */}
          {(stage === 'broken' || stage === 'editor') && (
            <View>
              <Text style={styles.sectionLabel}>TERMINAL OUTPUT</Text>
              <Terminal lines={terminalLines} isRunning={isRunning} />

              {stage === 'editor' && (
                <View>
                  <Text style={styles.sectionLabel}>YOUR TURN: FIX THE CODE</Text>
                  <Text style={styles.editorHint}>
                    Edit the code below to fix the bug. The terminal showed you what went wrong.
                  </Text>
                  <CodeBlock
                    editable
                    value={userCode}
                    onChangeText={setUserCode}
                    label="✏ Editor — fix the bug here"
                    labelColor={C.cyan}
                  />

                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.hintBtn}
                      onPress={() => setShowSolution(!showSolution)}
                    >
                      <Text style={styles.hintBtnText}>
                        {showSolution ? '▲ Hide Hint' : '💡 Show Hint'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.primaryBtn} onPress={handleRunFixed}>
                      <Text style={styles.primaryBtnText}>▶ Run My Fix</Text>
                    </TouchableOpacity>
                  </View>

                  {showSolution && (
                    <View>
                      <View style={styles.hintBox}>
                        <Text style={styles.hintBoxTitle}>💡 Hint</Text>
                        <Text style={styles.hintBoxText}>{selectedLab.hint}</Text>
                      </View>
                      <Text style={styles.sectionLabel}>REFERENCE SOLUTION</Text>
                      <CodeBlock
                        code={selectedLab.solution}
                        label="✓ Solution"
                        labelColor={C.green}
                      />
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* QUIZ STAGE */}
          {stage === 'quiz' && (
            <View>
              <Text style={styles.sectionLabel}>TERMINAL OUTPUT</Text>
              <Terminal lines={terminalLines} isRunning={isRunning} />

              <View style={styles.quizContainer}>
                <Text style={styles.quizTitle}>Concept Check</Text>
                <Text style={styles.quizQuestion}>{selectedLab.quiz.question}</Text>

                {selectedLab.quiz.options.map((opt, i) => {
                  let btnStyle = styles.quizOption;
                  let textStyle = styles.quizOptionText;

                  if (quizSubmitted) {
                    if (i === selectedLab.quiz.correct) {
                      btnStyle = [styles.quizOption, styles.quizCorrect];
                      textStyle = [styles.quizOptionText, { color: C.green }];
                    } else if (i === quizAnswer && i !== selectedLab.quiz.correct) {
                      btnStyle = [styles.quizOption, styles.quizWrong];
                      textStyle = [styles.quizOptionText, { color: C.red }];
                    }
                  } else if (quizAnswer === i) {
                    btnStyle = [styles.quizOption, styles.quizSelected];
                  }

                  return (
                    <TouchableOpacity
                      key={i}
                      style={btnStyle}
                      onPress={() => !quizSubmitted && setQuizAnswer(i)}
                    >
                      <Text style={styles.quizLetter}>
                        {String.fromCharCode(65 + i)}
                      </Text>
                      <Text style={textStyle}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })}

                {quizSubmitted && (
                  <View style={[
                    styles.explanationBox,
                    quizAnswer === selectedLab.quiz.correct ? styles.explanationCorrect : styles.explanationWrong
                  ]}>
                    <Text style={styles.explanationTitle}>
                      {quizAnswer === selectedLab.quiz.correct ? '✓ Correct!' : '✗ Not quite'}
                    </Text>
                    <Text style={styles.explanationText}>{selectedLab.quiz.explanation}</Text>
                  </View>
                )}

                {!quizSubmitted ? (
                  <TouchableOpacity
                    style={[styles.primaryBtn, quizAnswer === null && styles.primaryBtnDisabled]}
                    onPress={handleSubmitQuiz}
                    disabled={quizAnswer === null}
                  >
                    <Text style={styles.primaryBtnText}>Submit Answer</Text>
                  </TouchableOpacity>
                ) : quizAnswer !== selectedLab.quiz.correct ? (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => { setQuizAnswer(null); setQuizSubmitted(false); }}
                  >
                    <Text style={styles.primaryBtnText}>Try Again</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}

          {/* DONE STAGE */}
          {stage === 'done' && (
            <View style={styles.completionContainer}>
              <Text style={styles.completionEmoji}>🎉</Text>
              <Text style={styles.completionTitle}>Lab Complete!</Text>
              <View style={styles.xpEarned}>
                <Text style={styles.xpEarnedNum}>+{selectedLab.xp}</Text>
                <Text style={styles.xpEarnedLabel}>XP EARNED</Text>
              </View>
              <Text style={styles.completionConcept}>
                You mastered: {selectedLab.concept}
              </Text>

              <View style={styles.completionSummary}>
                <Text style={styles.completionSummaryTitle}>What you just did:</Text>
                <Text style={styles.completionSummaryText}>
                  ✓ Diagnosed a real-world {selectedLab.track} incident{'\n'}
                  ✓ Read and understood broken code{'\n'}
                  ✓ Fixed the bug{'\n'}
                  ✓ Verified the fix via terminal output{'\n'}
                  ✓ Explained the underlying concept
                </Text>
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => setView('home')}
              >
                <Text style={styles.primaryBtnText}>← Back to Labs</Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 60 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return null;
}

// ─── Styles ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  root: { flex: 1 },

  // Home
  homeHeader: {
    padding: 24,
    paddingTop: 16,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  xpBadge: {
    alignSelf: 'flex-end',
    backgroundColor: C.yellow + '22',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: C.yellow + '66',
    marginBottom: 16,
  },
  xpBadgeText: { color: C.yellow, fontSize: 13, fontWeight: '700' },
  homeTitle: {
    fontSize: 42,
    fontWeight: '900',
    color: C.text,
    letterSpacing: 8,
  },
  homeSubTitle: {
    fontSize: 20,
    fontWeight: '300',
    color: C.cyan,
    letterSpacing: 12,
    marginTop: -4,
    marginBottom: 12,
  },
  homeTagline: {
    color: C.textDim,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  statItem: { alignItems: 'center', minWidth: 60 },
  statNum: { fontSize: 28, fontWeight: '800', color: C.text },
  statLabel: { fontSize: 11, color: C.textMuted, marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: C.border },

  // Tracks
  trackScroll: { marginBottom: 8 },
  trackContainer: { paddingHorizontal: 16, gap: 8, flexDirection: 'row', paddingVertical: 12 },
  trackChip: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  trackChipActive: { backgroundColor: C.cyan + '22', borderColor: C.cyan },
  trackChipText: { color: C.textDim, fontSize: 13 },
  trackChipTextActive: { color: C.cyan, fontWeight: '600' },

  // Lab Cards
  labsList: { paddingHorizontal: 16, gap: 12, marginBottom: 24 },
  labCard: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
  },
  labCardDone: { borderColor: C.greenDim + '66', backgroundColor: C.green + '08' },
  doneRibbon: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: C.green + '22',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.green + '44',
  },
  doneRibbonText: { color: C.green, fontSize: 10, fontWeight: '700' },
  labCardTop: { flexDirection: 'row', gap: 12, marginBottom: 10, alignItems: 'flex-start' },
  labCardIcon: { fontSize: 32, lineHeight: 40 },
  labCardTrack: { fontSize: 11, color: C.purple, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  labCardTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginTop: 2 },
  labCardConcept: { fontSize: 12, color: C.textMuted, marginTop: 2 },
  labXP: { alignItems: 'flex-end' },
  labXPText: { fontSize: 20, fontWeight: '900', color: C.yellow },
  labXPLabel: { fontSize: 10, color: C.yellow + '88', fontWeight: '600' },
  labCardObjective: { fontSize: 13, color: C.textDim, lineHeight: 20, marginBottom: 12 },
  labCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diffChip: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  diffChipText: { fontSize: 12, fontWeight: '600' },
  labCardArrow: { color: C.cyan, fontSize: 13, fontWeight: '600' },

  // Method Card
  methodCard: {
    marginHorizontal: 16,
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: C.border,
  },
  methodTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 16 },
  methodStep: { flexDirection: 'row', gap: 12, marginBottom: 12, alignItems: 'flex-start' },
  methodNum: { fontSize: 16, fontWeight: '900', color: C.cyan, minWidth: 28 },
  methodText: { fontSize: 14, color: C.textDim, flex: 1, lineHeight: 20 },

  // Lab Top Bar
  labTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 12,
  },
  backBtn: { paddingVertical: 4, paddingRight: 4 },
  backBtnText: { color: C.cyan, fontSize: 14, fontWeight: '600' },
  labTopTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: C.text },
  labXPSmall: {
    backgroundColor: C.yellow + '22',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  labXPSmallText: { color: C.yellow, fontSize: 12, fontWeight: '700' },

  // Progress
  progressBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6,
    backgroundColor: C.panel,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  progressStep: {
    flex: 1,
    height: 3,
    backgroundColor: C.border,
    borderRadius: 2,
  },
  progressStepActive: { backgroundColor: C.cyan },

  // Lab Content
  labContent: { flex: 1, paddingHorizontal: 16 },
  incidentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
    marginBottom: 12,
  },
  incidentIcon: { fontSize: 24 },
  incidentLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: C.red,
    letterSpacing: 2,
  },
  labObjective: {
    fontSize: 18,
    fontWeight: '700',
    color: C.text,
    lineHeight: 26,
    marginBottom: 16,
  },
  contextBox: {
    backgroundColor: C.panel,
    borderRadius: 10,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.borderHot,
  },
  contextLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: C.orange,
    letterSpacing: 2,
    marginBottom: 8,
  },
  contextText: {
    fontSize: 13,
    color: C.textDim,
    lineHeight: 22,
    fontFamily: 'monospace',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: C.textMuted,
    letterSpacing: 2,
    marginTop: 20,
    marginBottom: 8,
  },

  // Code
  codeContainer: {
    backgroundColor: '#080810',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 4,
  },
  codeLabel: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderLeftWidth: 3,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  codeLabelText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  codeText: {
    padding: 14,
    fontSize: 12,
    color: '#ABB2BF',
    fontFamily: 'monospace',
    lineHeight: 20,
  },
  codeEditor: {
    padding: 14,
    fontSize: 12,
    color: '#ABB2BF',
    fontFamily: 'monospace',
    lineHeight: 20,
    minHeight: 300,
    textAlignVertical: 'top',
  },

  // Terminal
  terminal: {
    backgroundColor: '#050508',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.border,
    height: 260,
    marginBottom: 4,
  },
  terminalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    backgroundColor: '#0C0C14',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  termDot: { width: 10, height: 10, borderRadius: 5 },
  terminalTitle: { color: C.textMuted, fontSize: 12, marginLeft: 8 },
  terminalBody: { flex: 1, padding: 12 },
  termLine: {
    fontSize: 12,
    fontFamily: 'monospace',
    lineHeight: 20,
  },

  // Actions
  editorHint: {
    fontSize: 13,
    color: C.textDim,
    marginBottom: 10,
    lineHeight: 20,
  },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  primaryBtn: {
    backgroundColor: C.cyan,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 12,
    flex: 1,
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryBtnText: { color: '#000', fontSize: 15, fontWeight: '800' },
  hintBtn: {
    backgroundColor: C.yellow + '22',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    flex: 1,
    borderWidth: 1,
    borderColor: C.yellow + '44',
  },
  hintBtnText: { color: C.yellow, fontSize: 14, fontWeight: '700' },
  hintBox: {
    backgroundColor: C.yellow + '11',
    borderRadius: 10,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.yellow + '44',
  },
  hintBoxTitle: { fontSize: 13, fontWeight: '700', color: C.yellow, marginBottom: 8 },
  hintBoxText: { fontSize: 13, color: C.textDim, lineHeight: 21 },

  // Quiz
  quizContainer: {
    marginTop: 20,
    marginBottom: 20,
  },
  quizTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: C.purple,
    letterSpacing: 2,
    marginBottom: 10,
  },
  quizQuestion: {
    fontSize: 17,
    fontWeight: '700',
    color: C.text,
    lineHeight: 26,
    marginBottom: 16,
  },
  quizOption: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'flex-start',
  },
  quizSelected: { borderColor: C.blue, backgroundColor: C.blue + '11' },
  quizCorrect: { borderColor: C.green, backgroundColor: C.green + '11' },
  quizWrong: { borderColor: C.red, backgroundColor: C.red + '11' },
  quizLetter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: C.border,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: 12,
    fontWeight: '700',
    color: C.textDim,
  },
  quizOptionText: { flex: 1, fontSize: 14, color: C.textDim, lineHeight: 21 },

  explanationBox: {
    borderRadius: 10,
    padding: 14,
    marginVertical: 12,
    borderWidth: 1,
  },
  explanationCorrect: {
    backgroundColor: C.green + '11',
    borderColor: C.green + '44',
  },
  explanationWrong: {
    backgroundColor: C.red + '11',
    borderColor: C.red + '44',
  },
  explanationTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginBottom: 8 },
  explanationText: { fontSize: 13, color: C.textDim, lineHeight: 21 },

  // Completion
  completionContainer: {
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: 20,
  },
  completionEmoji: { fontSize: 64, marginBottom: 16 },
  completionTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: C.text,
    marginBottom: 20,
  },
  xpEarned: {
    alignItems: 'center',
    backgroundColor: C.yellow + '22',
    borderRadius: 20,
    paddingHorizontal: 32,
    paddingVertical: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: C.yellow + '44',
  },
  xpEarnedNum: { fontSize: 48, fontWeight: '900', color: C.yellow },
  xpEarnedLabel: { fontSize: 13, fontWeight: '700', color: C.yellow + '88', letterSpacing: 3 },
  completionConcept: {
    fontSize: 16,
    color: C.cyan,
    fontWeight: '600',
    marginBottom: 24,
    textAlign: 'center',
  },
  completionSummary: {
    backgroundColor: C.surface,
    borderRadius: 12,
    padding: 20,
    width: '100%',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: C.border,
  },
  completionSummaryTitle: { fontSize: 13, fontWeight: '700', color: C.text, marginBottom: 10 },
  completionSummaryText: { fontSize: 14, color: C.textDim, lineHeight: 26 },
});