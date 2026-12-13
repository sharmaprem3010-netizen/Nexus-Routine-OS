import {
  BootcampSession,
  CourseDay,
  Course,
  RoutineBlock,
  RoutineProfile,
  Task,
  Habit,
  HabitLog,
  Subject,
  Lecture,
  Note,
  Goal,
  AppSettings,
  MoodLog,
  HealthLog,
  Expense
} from '../types';

export const BOOTCAMP_PHASES = [
  { id: 1, name: "Phase 1: Foundations & Math for AI", dayRange: "Days 1–8 (Oct 23 – Oct 30)", color: "#38bdf8" },
  { id: 2, name: "Phase 2: Deep Learning & Architectures", dayRange: "Days 9–16 (Oct 31 – Nov 7)", color: "#818cf8" },
  { id: 3, name: "Phase 3: Large Language Models & Pretraining", dayRange: "Days 17–24 (Nov 8 – Nov 15)", color: "#a855f7" },
  { id: 4, name: "Phase 4: Agentic Systems & RAG", dayRange: "Days 25–32 (Nov 16 – Nov 23)", color: "#10b981" },
  { id: 5, name: "Phase 5: Production & Capstone", dayRange: "Days 33–40 (Nov 24 – Dec 1)", color: "#f59e0b" },
];

export const generateBootcampCurriculum = (): { course: Course; days: CourseDay[] } => {
  const dayTitles = [
    // Phase 1
    "Day 1: Linear Algebra & Matrix Decompositions (SVD, Eigendecomposition)",
    "Day 2: Vectorized NumPy & Tensor Transformations from Scratch",
    "Day 3: Multivariable Calculus & Automatic Differentiation Foundations",
    "Day 4: Probability, Maximum Likelihood & Bayesian Inference for ML",
    "Day 5: Python Metaprogramming, Generators & Memory Profiling",
    "Day 6: Asynchronous Python (asyncio) & Concurrent Data Ingestion",
    "Day 7: PyTorch Tensor Internals, Autograd & Computation Graphs",
    "Day 8: Custom PyTorch Autograd Function & Micrograd Implementation",
    // Phase 2
    "Day 9: Multi-Layer Perceptrons & Backpropagation Math",
    "Day 10: Convolutional Neural Nets & Modern Vision Backbones",
    "Day 11: Recurrent Networks, LSTMs & Sequence-to-Sequence Modeling",
    "Day 12: Transformers: Scaled Dot-Product Attention from Scratch",
    "Day 13: Multi-Head Attention, RoPE (Rotary Position Embeddings) & ALiBi",
    "Day 14: Key-Value Caching & FlashAttention Math & Memory Bound Analysis",
    "Day 15: Normalization Strategies: LayerNorm, RMSNorm, DeepNorm",
    "Day 16: Modern Optimizers: AdamW, Lion, Muon & Cosine Annealing",
    // Phase 3
    "Day 17: Tokenization: Byte-Pair Encoding (BPE), SentencePiece & Tiktoken",
    "Day 18: Causal Language Model Pretraining Architecture (GPT-style)",
    "Day 19: Data Filtering, Deduplication & Synthetic Data Generation",
    "Day 20: Distributed Training: DDP, FSDP & DeepSpeed ZeRO-1/2/3",
    "Day 21: Model Quantization: INT8, INT4, GPTQ, AWQ & GGUF Formats",
    "Day 22: Parameter-Efficient Fine-Tuning: LoRA, QLoRA & DoRA",
    "Day 23: Alignment: Supervised Fine-Tuning (SFT) & DPO (Direct Preference)",
    "Day 24: Model Evaluation: MT-Bench, GSM8K & LLM-as-a-Judge Workflows",
    // Phase 4
    "Day 25: Modern RAG Architecture: Dense Embeddings & Vector Stores",
    "Day 26: Hybrid Search: BM25 + Vector Embeddings with Reciprocal Rank Fusion",
    "Day 27: Reranking Models (Cross-Encoders) & Dynamic Semantic Chunking",
    "Day 28: Function Calling, JSON Schema Encoders & Tool Integration",
    "Day 29: Autonomous Agents: ReAct, Plan-and-Solve & Reflection Loops",
    "Day 30: Multi-Agent Collaboration & Orchestration Frameworks",
    "Day 31: Long-Term Agent Memory, GraphRAG & Context Compaction",
    "Day 32: Multimodal Gemini Interactions & Real-time Live Voice Streaming",
    // Phase 5
    "Day 33: High-Throughput Model Serving: vLLM, PagedAttention & Continuous Batching",
    "Day 34: Triton Inference Server & TensorRT-LLM Acceleration",
    "Day 35: Low-Latency Streaming Gateways & WebSocket Audio Protocols",
    "Day 36: Semantic Cache & Guardrails against Jailbreaks and Injections",
    "Day 37: End-to-End Autonomous Agent Architecture & System Design",
    "Day 38: Capstone Project: Full-Stack Implementation & Benchmarking",
    "Day 39: Capstone Optimization: Latency Profiling & Stress Testing",
    "Day 40: Portfolio Defense, Open-Source Packaging & Production Launch",
  ];

  const days: CourseDay[] = [];
  const startDate = new Date(2026, 9, 23); // Oct 23, 2026

  for (let i = 0; i < 40; i++) {
    const dayNum = i + 1;
    let phaseId = 1;
    let phaseName = BOOTCAMP_PHASES[0].name;
    if (dayNum > 32) {
      phaseId = 5;
      phaseName = BOOTCAMP_PHASES[4].name;
    } else if (dayNum > 24) {
      phaseId = 4;
      phaseName = BOOTCAMP_PHASES[3].name;
    } else if (dayNum > 16) {
      phaseId = 3;
      phaseName = BOOTCAMP_PHASES[2].name;
    } else if (dayNum > 8) {
      phaseId = 2;
      phaseName = BOOTCAMP_PHASES[1].name;
    }

    const currentDate = new Date(startDate);
    currentDate.setDate(startDate.getDate() + i);
    const dateStr = currentDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    // Seed completion on the first 2 days
    const isCompletedDay = dayNum <= 2;
    const isPartialDay = dayNum === 3;

    const sessions: BootcampSession[] = [
      {
        id: `d${dayNum}-s1`,
        code: 's1',
        title: "Session 1: Core Mathematical Theory & Formal Proofs",
        topic: "Theory deep-dive, derivations and conceptual foundation",
        durationMin: 90,
        completed: isCompletedDay || isPartialDay,
      },
      {
        id: `d${dayNum}-s2`,
        code: 's2',
        title: "Session 2: Implementation from Scratch (Python/PyTorch)",
        topic: "Clean vectorized code with type annotations and assertions",
        durationMin: 120,
        completed: isCompletedDay,
      },
      {
        id: `d${dayNum}-s3`,
        code: 's3',
        title: "Session 3: Benchmark Lab & Research Paper Dissection",
        topic: "Profiling execution memory, reading seminal arXiv papers",
        durationMin: 90,
        completed: isCompletedDay,
      },
      {
        id: `d${dayNum}-s4`,
        code: 's4',
        title: "Session 4: Flash Recall, Spaced Repetition & Daily Synthesis",
        topic: "Active recall flashcards, edge-case testing, markdown summary",
        durationMin: 60,
        completed: isCompletedDay,
      },
    ];

    days.push({
      id: `day-${dayNum}`,
      dayNumber: dayNum,
      date: dateStr,
      phaseId,
      phaseName,
      title: dayTitles[i],
      sessions,
      completed: isCompletedDay,
    });
  }

  const course: Course = {
    id: "bootcamp-40",
    title: "40-Day Pure AI Engineer Bootcamp",
    description: "Intensive 160-session curriculum from mathematical foundations to custom transformers, agentic RAG, and production serving.",
    totalDays: 40,
    currentDay: 3,
    phases: BOOTCAMP_PHASES,
  };

  return { course, days };
};

export const SEED_PROFILES: RoutineProfile[] = [
  { id: 'bootcamp', name: 'Bootcamp', description: '4 intensive sessions per day aligned with 40-Day AI Engineer track', isDefault: true, color: '#10b981' },
  { id: 'college', name: 'College', description: 'Classes, lab hours, evening study, and fitness buffer', color: '#6366f1' },
  { id: 'exam', name: 'Exam Sprint', description: 'High-density revision sprints with spaced pomodoro breaks', color: '#f59e0b' },
  { id: 'work', name: 'Deep Work', description: '9-to-5 synchronous focus with evening personal coding', color: '#38bdf8' },
  { id: 'vacation', name: 'Vacation & Rest', description: 'Recharging routine with relaxed reading and wellness', color: '#ec4899' },
];

export const SEED_BLOCKS: RoutineBlock[] = [
  // Bootcamp routine schedule
  { id: 'b1', profileId: 'bootcamp', title: 'Wake-Up, Hydration & Cold Shower', type: 'wake-up', startTime: '06:30', endTime: '07:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },
  { id: 'b2', profileId: 'bootcamp', title: 'Session 1: Theory Deep Dive (s1)', type: 'study', startTime: '07:00', endTime: '08:30', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },
  { id: 'b3', profileId: 'bootcamp', title: 'Nutritious Breakfast & Sunlight', type: 'meals', startTime: '08:30', endTime: '09:15', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'medium', isFlexible: true },
  { id: 'b4', profileId: 'bootcamp', title: 'Session 2: PyTorch Lab & Code (s2)', type: 'study', startTime: '09:15', endTime: '11:15', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },
  { id: 'b5', profileId: 'bootcamp', title: 'College / Work Deep Focus', type: 'college/work', startTime: '11:30', endTime: '15:30', daysOfWeek: [1, 2, 3, 4, 5], priority: 'high', isFlexible: false },
  { id: 'b6', profileId: 'bootcamp', title: 'Healthy Lunch & Power Walk', type: 'meals', startTime: '15:30', endTime: '16:15', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'medium', isFlexible: true },
  { id: 'b7', profileId: 'bootcamp', title: 'Gym Workout / Cardio Run', type: 'exercise', startTime: '16:30', endTime: '17:45', daysOfWeek: [1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: true },
  { id: 'b8', profileId: 'bootcamp', title: 'Session 3: Benchmark & Papers (s3)', type: 'study', startTime: '18:15', endTime: '19:45', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },
  { id: 'b9', profileId: 'bootcamp', title: 'Dinner with Family', type: 'meals', startTime: '20:00', endTime: '20:45', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'medium', isFlexible: true },
  { id: 'b10', profileId: 'bootcamp', title: 'Session 4: Spaced Recall & Synthesis (s4)', type: 'study', startTime: '21:00', endTime: '22:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },
  { id: 'b11', profileId: 'bootcamp', title: 'Free Leisure / Documentary', type: 'entertainment', startTime: '22:00', endTime: '22:45', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'low', isFlexible: true },
  { id: 'b12', profileId: 'bootcamp', title: 'Sleep & Night Recovery', type: 'sleep', startTime: '23:00', endTime: '06:30', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], priority: 'high', isFlexible: false },

  // College Profile
  { id: 'c1', profileId: 'college', title: 'Morning Routine & Commute', type: 'wake-up', startTime: '07:00', endTime: '08:15', daysOfWeek: [1, 2, 3, 4, 5], priority: 'high', isFlexible: false },
  { id: 'c2', profileId: 'college', title: 'Campus Lectures & Seminars', type: 'college/work', startTime: '08:30', endTime: '14:30', daysOfWeek: [1, 2, 3, 4, 5], priority: 'high', isFlexible: false },
  { id: 'c3', profileId: 'college', title: 'Library Study & Project Tasks', type: 'study', startTime: '15:00', endTime: '17:30', daysOfWeek: [1, 2, 3, 4, 5], priority: 'high', isFlexible: true },
  { id: 'c4', profileId: 'college', title: 'Athletics & Fitness', type: 'exercise', startTime: '18:00', endTime: '19:15', daysOfWeek: [1, 2, 3, 4, 5], priority: 'medium', isFlexible: true },
  { id: 'c5', profileId: 'college', title: 'Evening Social & Rest', type: 'entertainment', startTime: '20:30', endTime: '22:30', daysOfWeek: [1, 2, 3, 4, 5], priority: 'low', isFlexible: true },
  { id: 'c6', profileId: 'college', title: 'Sleep Cycle', type: 'sleep', startTime: '23:00', endTime: '07:00', daysOfWeek: [1, 2, 3, 4, 5], priority: 'high', isFlexible: false },
];

export const SEED_TASKS: Task[] = [
  {
    id: 't-1',
    title: 'Implement Multi-Head Attention & RoPE in pure PyTorch',
    notes: 'Include rotary matrix computation and einsum batched multiplication. Verify against HuggingFace LLaMA output.',
    priority: 'high',
    status: 'doing',
    deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    estimatedMinutes: 120,
    actualMinutes: 45,
    category: 'Study',
    subtasks: [
      { id: 'st-1', title: 'Compute theta frequency grid', completed: true },
      { id: 'st-2', title: 'Apply complex rotation to Q and K', completed: true },
      { id: 'st-3', title: 'Implement scaled dot-product masking', completed: false },
      { id: 'st-4', title: 'Benchmark speed against FlashAttention', completed: false },
    ],
    priorityScore: 94,
    createdAt: new Date().toISOString(),
  },
  {
    id: 't-2',
    title: 'Finish SQL Window Functions & Indexing Problem Set',
    notes: 'Solve LeetCode Hard SQL questions: cumulative sums, rolling 3-day metrics and lead/lag.',
    priority: 'high',
    status: 'todo',
    deadline: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
    estimatedMinutes: 90,
    category: 'Study',
    subtasks: [
      { id: 'st-5', title: 'Window framing unbounded preceding', completed: false },
      { id: 'st-6', title: 'B-Tree vs Hash index scan cost comparison', completed: false },
    ],
    priorityScore: 89,
    createdAt: new Date().toISOString(),
  },
  {
    id: 't-3',
    title: 'Vector Database RAG Evaluation & Chunk Sizing Benchmark',
    notes: 'Test 256 vs 512 vs 1024 token chunks using Hit@5 and NDCG@10 metrics on arXiv dataset.',
    priority: 'medium',
    status: 'todo',
    deadline: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
    estimatedMinutes: 150,
    category: 'Work',
    subtasks: [
      { id: 'st-7', title: 'Generate embeddings with text-embedding-3-small', completed: false },
      { id: 'st-8', title: 'Run cross-encoder reranker', completed: false },
    ],
    priorityScore: 76,
    createdAt: new Date().toISOString(),
  },
  {
    id: 't-4',
    title: 'Evening 5km Recovery Run & Mobility Stretch',
    notes: 'Zone 2 cardio cadence to clear mental fatigue after deep study.',
    priority: 'medium',
    status: 'todo',
    estimatedMinutes: 45,
    category: 'Health',
    subtasks: [],
    priorityScore: 70,
    createdAt: new Date().toISOString(),
  },
  {
    id: 't-5',
    title: 'Prepare AI Engineer Portfolio Readme & Architecture Diagrams',
    notes: 'Create Mermaid.js charts for vLLM distributed pipeline.',
    priority: 'low',
    status: 'todo',
    deadline: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    estimatedMinutes: 60,
    category: 'Personal',
    subtasks: [],
    priorityScore: 52,
    createdAt: new Date().toISOString(),
  },
  {
    id: 't-6',
    title: 'Complete Day 2 Vectorized NumPy Matrix Operations',
    notes: 'Verified broadcasting rules and memory strides.',
    priority: 'high',
    status: 'done',
    estimatedMinutes: 90,
    actualMinutes: 85,
    category: 'Study',
    subtasks: [{ id: 'st-9', title: 'SVD decomposition tests', completed: true }],
    priorityScore: 40,
    createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    completedAt: new Date().toISOString(),
  },
];

export const SEED_HABITS: Habit[] = [
  { id: 'h1', name: 'AI Coding & Implementation', category: 'Coding', type: 'boolean', streak: 14, bestStreak: 21, createdAt: '2026-10-01' },
  { id: 'h2', name: 'Technical Paper / Book Reading', category: 'Reading', type: 'boolean', streak: 9, bestStreak: 18, createdAt: '2026-10-01' },
  { id: 'h3', name: 'Workout / Cardio Fitness', category: 'Exercise', type: 'boolean', streak: 5, bestStreak: 12, createdAt: '2026-10-01' },
  { id: 'h4', name: '7.5+ Hours Sleep Recovery', category: 'Sleep', type: 'boolean', streak: 6, bestStreak: 10, createdAt: '2026-10-01' },
  { id: 'h5', name: '3 Liters Hydration', category: 'Water', type: 'count', targetCount: 3, unit: 'L', streak: 12, bestStreak: 15, createdAt: '2026-10-01' },
  { id: 'h6', name: 'Morning Focus & Breathwork', category: 'Meditation', type: 'boolean', streak: 8, bestStreak: 14, createdAt: '2026-10-01' },
];

export const generateSeedHabitLogs = (): HabitLog[] => {
  const logs: HabitLog[] = [];
  const today = new Date();
  for (let d = 0; d < 14; d++) {
    const logDate = new Date(today);
    logDate.setDate(today.getDate() - d);
    const dateStr = logDate.toISOString().split('T')[0];

    SEED_HABITS.forEach((h, idx) => {
      // simulate realistic completion pattern
      const completed = (d + idx) % 5 !== 0;
      logs.push({
        id: `hl-${h.id}-${dateStr}`,
        habitId: h.id,
        date: dateStr,
        completed,
        count: h.type === 'count' ? (completed ? 3 : 1.5) : undefined,
      });
    });
  }
  return logs;
};

export const SEED_SUBJECTS: Subject[] = [
  { id: 'sub-ai', name: 'Deep Learning & LLM Systems', color: '#818cf8', progressPercentage: 68 },
  { id: 'sub-py', name: 'Advanced Python & Concurrency', color: '#38bdf8', progressPercentage: 85 },
  { id: 'sub-sql', name: 'SQL & Database Systems', color: '#10b981', progressPercentage: 72 },
  { id: 'sub-math', name: 'Linear Algebra & Optimization', color: '#f59e0b', progressPercentage: 90 },
  { id: 'sub-arch', name: 'Distributed Systems & Serving', color: '#ec4899', progressPercentage: 45 },
];

export const SEED_LECTURES: Lecture[] = [
  {
    id: 'lec-1',
    title: 'Let\'s build GPT: from scratch, in code, spelled out.',
    youtubeUrl: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
    youtubeId: 'kCc8FmEb1nY',
    thumbnailUrl: 'https://img.youtube.com/vi/kCc8FmEb1nY/hqdefault.jpg',
    duration: '1:56:24',
    channelTitle: 'Andrej Karpathy',
    tags: ['Transformer', 'PyTorch', 'LLMs', 'GPT'],
    watchedPercentage: 85,
    lastPositionSeconds: 5800,
    linkedSubjectId: 'sub-ai',
    notes: 'Detailed notes on causal attention mask, positional embeddings, and residual stream scaling.',
    createdAt: '2026-10-10',
  },
  {
    id: 'lec-2',
    title: 'Attention in transformers, visually explained | Deep Learning, Chapter 6',
    youtubeUrl: 'https://www.youtube.com/watch?v=eMlx5fFNoYc',
    youtubeId: 'eMlx5fFNoYc',
    thumbnailUrl: 'https://img.youtube.com/vi/eMlx5fFNoYc/hqdefault.jpg',
    duration: '22:15',
    channelTitle: '3Blue1Brown',
    tags: ['Intuition', 'Math', 'Self-Attention', 'Visualization'],
    watchedPercentage: 100,
    linkedSubjectId: 'sub-math',
    notes: 'Q, K, V geometric dot product projections and softmax temperature scaling factor sqrt(d_k).',
    createdAt: '2026-10-12',
  },
  {
    id: 'lec-3',
    title: 'Stanford CS25: Transformers United - FlashAttention 1, 2 & 3',
    youtubeUrl: 'https://www.youtube.com/watch?v=FThv_xV335k',
    youtubeId: 'FThv_xV335k',
    thumbnailUrl: 'https://img.youtube.com/vi/FThv_xV335k/hqdefault.jpg',
    duration: '48:30',
    channelTitle: 'Stanford Online',
    tags: ['FlashAttention', 'CUDA', 'SRAM', 'IO-Aware'],
    watchedPercentage: 40,
    lastPositionSeconds: 1150,
    linkedSubjectId: 'sub-ai',
    notes: 'Tiling algorithm, online softmax calculation, saving HBM memory reads by keeping intermediate values in GPU SRAM.',
    createdAt: '2026-10-18',
  },
  {
    id: 'lec-4',
    title: 'Fast & Low-Memory Inference: KV Caching & vLLM PagedAttention',
    youtubeUrl: 'https://www.youtube.com/watch?v=5ZlavRFKB88',
    youtubeId: '5ZlavRFKB88',
    thumbnailUrl: 'https://img.youtube.com/vi/5ZlavRFKB88/hqdefault.jpg',
    duration: '34:40',
    channelTitle: 'Yannic Kilcher',
    tags: ['Inference', 'vLLM', 'PagedAttention', 'Production'],
    watchedPercentage: 15,
    linkedSubjectId: 'sub-arch',
    notes: 'How OS virtual memory concepts like paging eliminate internal and external memory fragmentation in autoregressive generation.',
    createdAt: '2026-10-20',
  },
];

export const SEED_NOTES: Note[] = [
  {
    id: 'note-1',
    title: 'Discover Mind Maps: Transformer Attention & Backprop Flow',
    content: `# Transformer Self-Attention & Information Routing

The core mechanism of modern autoregressive models is **Scaled Dot-Product Attention**:

$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$

### Key Intuitions
- **Queries ($Q$)**: What each token is seeking in context.
- **Keys ($K$)**: What each token offers / announces about itself.
- **Values ($V$)**: The actual content/representation passed down the residual stream.

### [[PyTorch FlashAttention Notes]] & Memory Hierarchy
Standard attention requires $O(N^2)$ memory to store the attention matrix before multiplying by $V$. FlashAttention tiles $Q, K, V$ into blocks that fit within the GPU SRAM ($20\\text{MB}$–$50\\text{MB}$ per SM), computing the softmax online without ever materializing the $N \\times N$ matrix in high-bandwidth memory (HBM).

\`\`\`python
import torch
import torch.nn.functional as F

def scaled_dot_product_attention(q, k, v, mask=None):
    d_k = q.size(-1)
    scores = torch.matmul(q, k.transpose(-2, -1)) / (d_k ** 0.5)
    if mask is not None:
        scores = scores.masked_fill(mask == 0, -1e9)
    weights = F.softmax(scores, dim=-1)
    return torch.matmul(weights, v), weights
\`\`\`

- [x] Implement vectorized multi-head splitting
- [x] Apply RoPE rotational positional embedding
- [ ] Add sliding-window local attention for long contexts
`,
    type: 'mindmap',
    noteScope: 'other',
    subjectName: 'AI & Deep Learning',
    coverColor: '#1e1b4b',
    tags: ['Transformer', 'Math', 'PyTorch', 'FlashAttention'],
    pinned: true,
    archived: false,
    linkedSubjectId: 'sub-ai',
    mindmapData: {
      nodes: [
        { id: '1', label: 'Transformer Attention', color: '#6366f1' },
        { id: '2', label: 'Scaled Dot-Product', parentId: '1', color: '#818cf8' },
        { id: '3', label: 'Queries, Keys & Values', parentId: '2', color: '#38bdf8' },
        { id: '4', label: 'FlashAttention Tiling', parentId: '1', color: '#10b981' },
        { id: '5', label: 'GPU SRAM vs HBM', parentId: '4', color: '#34d399' },
        { id: '6', label: 'RoPE Embeddings', parentId: '1', color: '#f59e0b' },
      ],
    },
    updatedAt: new Date().toISOString(),
    createdAt: '2026-10-15',
  },
  {
    id: 'note-2',
    title: 'Distributed Training: FSDP vs DeepSpeed ZeRO-3',
    content: `# Distributed Training Strategies for 70B+ Parameter Models

When a model cannot fit in a single GPU's VRAM ($80\\text{GB}$ on H100):

1. **ZeRO-1**: Shards optimizer states across data-parallel ranks ($4\\times$ memory reduction).
2. **ZeRO-2**: Shards optimizer states + gradients ($8\\times$ memory reduction).
3. **ZeRO-3 / PyTorch FSDP**: Shards optimizer states, gradients, AND model parameters.

### Communication Overhead
FSDP incurs an extra All-Gather during the forward pass and another All-Gather during the backward pass, plus a Reduce-Scatter for gradients. On fast NVLink interconnects ($900\\text{GB/s}$), this overhead is almost completely masked by compute overlap.
`,
    type: 'standard',
    noteScope: 'other',
    subjectName: 'Systems Architecture',
    coverColor: '#064e3b',
    tags: ['Distributed', 'FSDP', 'PyTorch', 'Hardware'],
    pinned: false,
    archived: false,
    linkedSubjectId: 'sub-arch',
    updatedAt: new Date().toISOString(),
    createdAt: '2026-10-19',
  },
];

export const SEED_GOALS: Goal[] = [
  {
    id: 'g-1',
    title: 'Complete 40-Day Pure AI Engineer Bootcamp',
    description: 'Master 160 core sessions, build custom models from scratch, and pass capstone defense.',
    targetDate: '2026-12-01',
    category: 'Study',
    level: 'long_term',
    progressPercentage: 15,
  },
  {
    id: 'g-2',
    title: 'Maintain Routine Health Score Above 85/100',
    description: 'Keep schedule consistency, hit 7.5h sleep daily, and achieve 90% habit streaks.',
    targetDate: '2026-11-30',
    category: 'Health',
    level: 'monthly',
    progressPercentage: 88,
  },
];

export const SEED_MOODS: MoodLog[] = [
  { id: 'm-1', date: '2026-10-21', timeSlot: 'morning', energy: 'high', mood: '⚡', note: 'Woke up energized, completed session 1 cleanly.', timestamp: '07:15' },
  { id: 'm-2', date: '2026-10-21', timeSlot: 'afternoon', energy: 'normal', mood: '🧠', note: 'Deep focus on PyTorch tensor code.', timestamp: '14:30' },
  { id: 'm-3', date: '2026-10-21', timeSlot: 'evening', energy: 'high', mood: '🔥', note: 'Great 5km run and solid dinner.', timestamp: '19:40' },
  { id: 'm-4', date: '2026-10-22', timeSlot: 'morning', energy: 'high', mood: '⚡', note: 'Ready for today’s bootcamp sessions.', timestamp: '07:05' },
];

export const SEED_HEALTH: HealthLog[] = [
  { id: 'h-1', date: '2026-10-21', sleepHours: 7.8, sleepQuality: 'optimal', waterOz: 105, exerciseMinutes: 50, workoutType: 'Cardio & Mobility' },
  { id: 'h-2', date: '2026-10-20', sleepHours: 7.4, sleepQuality: 'good', waterOz: 95, exerciseMinutes: 45, workoutType: 'Strength Training' },
];

export const SEED_EXPENSES: Expense[] = [
  { id: 'exp-1', date: '2026-10-20', title: 'GPU Cloud Compute Credits (Lambda)', amount: 25.00, category: 'Tech' },
  { id: 'exp-2', date: '2026-10-18', title: 'Deep Learning Mathematics Textbook', amount: 48.50, category: 'Study' },
  { id: 'exp-3', date: '2026-10-17', title: 'Healthy Meal Prep Groceries', amount: 62.00, category: 'Food' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user-settings',
  theme: 'dark',
  passcodeEnabled: false,
  pomodoroWorkMinutes: 25,
  pomodoroBreakMinutes: 5,
  wakeTime: '06:30',
  sleepTime: '23:00',
  aiProvider: 'gemini',
  ambientSound: 'none',
};
