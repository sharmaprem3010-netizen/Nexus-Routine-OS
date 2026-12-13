import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetBootcampSection, resetSubjectsAndTopicsSection, SEED_TOPICS } from '../db';
import { useAppStore } from '../store/useAppStore';
import { CourseDay, BootcampSession, Topic, FlashcardItem } from '../types';
import { BOOTCAMP_PHASES } from '../db/seedBootcamp';
import confetti from 'canvas-confetti';
import {
  GraduationCap,
  CheckCircle2,
  Circle,
  Clock,
  BookOpen,
  ChevronDown,
  ChevronUp,
  RotateCw,
  RotateCcw,
  Plus,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  Code2,
  Brain,
  Trash2,
} from 'lucide-react';

const SM2_QUALITY_RATINGS: {
  q: number;
  label: string;
  desc: string;
  colorClass: string;
}[] = [
  {
    q: 0,
    label: '0 · Blackout',
    desc: 'Total blank -> 1d',
    colorClass: 'bg-rose-950/70 hover:bg-rose-900 border-rose-500/40 text-rose-200',
  },
  {
    q: 1,
    label: '1 · Incorrect',
    desc: 'Wrong recall -> 1d',
    colorClass: 'bg-rose-950/50 hover:bg-rose-900/70 border-rose-500/30 text-rose-300',
  },
  {
    q: 2,
    label: '2 · Almost',
    desc: 'Familiar -> 1d',
    colorClass: 'bg-amber-950/60 hover:bg-amber-900/70 border-amber-500/40 text-amber-200',
  },
  {
    q: 3,
    label: '3 · Hard',
    desc: 'High effort pass',
    colorClass: 'bg-sky-950/60 hover:bg-sky-900/70 border-sky-500/40 text-sky-200',
  },
  {
    q: 4,
    label: '4 · Good',
    desc: 'Solid recall',
    colorClass: 'bg-indigo-950/70 hover:bg-indigo-900 border-indigo-500/40 text-indigo-200',
  },
  {
    q: 5,
    label: '5 · Perfect',
    desc: 'Instant mastery',
    colorClass: 'bg-emerald-950/70 hover:bg-emerald-900 border-emerald-500/40 text-emerald-200',
  },
];

export const StudyView: React.FC = () => {
  const { setActiveFocusTaskId, setIsFocusRunning, setActiveTab } = useAppStore();
  const [activePhaseId, setActivePhaseId] = useState<number>(1);
  const [expandedDayId, setExpandedDayId] = useState<string | null>('day-3');

  // Add new spaced repetition topic state
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicSubjectId, setNewTopicSubjectId] = useState('sub-ai');

  // Interactive Flashcards Deck state
  const [selectedDeckTopicId, setSelectedDeckTopicId] = useState<string>('all');
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);
  const [isCardFlipped, setIsCardFlipped] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [showAddCardModal, setShowAddCardModal] = useState<boolean>(false);
  const [cardTargetTopicId, setCardTargetTopicId] = useState<string>('top-1');
  const [newCardQuestion, setNewCardQuestion] = useState<string>('');
  const [newCardAnswer, setNewCardAnswer] = useState<string>('');
  const [newCardCode, setNewCardCode] = useState<string>('');
  const [newCardHint, setNewCardHint] = useState<string>('');
  const [lastRatedFeedback, setLastRatedFeedback] = useState<string>('');

  const days = useLiveQuery(() => db.courseDays.toArray(), []) || [];
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) || [];
  const topics = useLiveQuery(() => db.topics.toArray(), []) || [];

  // Flatten flashcards across selected topic(s), falling back to SEED_TOPICS if a topic has none yet
  const deckCards = useMemo(() => {
    const list: { topic: Topic; card: FlashcardItem }[] = [];
    const targetTopics =
      selectedDeckTopicId === 'all'
        ? topics
        : topics.filter((t) => t.id === selectedDeckTopicId);

    targetTopics.forEach((topic) => {
      const seedFallback = SEED_TOPICS.find((s) => s.id === topic.id)?.flashcards;
      const cards =
        topic.flashcards && topic.flashcards.length > 0
          ? topic.flashcards
          : seedFallback && seedFallback.length > 0
          ? seedFallback
          : [
              {
                id: `auto-${topic.id}`,
                question: `Explain the core architecture, mathematical intuition, and engineering trade-offs of "${topic.title}".`,
                answer: `Key review checklist for ${topic.title}: 1) Define primary equations/complexity, 2) Identify production bottlenecks, 3) Write a clean implementation from scratch.`,
              },
            ];
      cards.forEach((card) => {
        list.push({ topic, card });
      });
    });
    return list;
  }, [topics, selectedDeckTopicId]);

  const safeCardIndex = deckCards.length > 0 ? Math.min(currentCardIndex, deckCards.length - 1) : 0;
  const activeDeckEntry = deckCards[safeCardIndex] || null;

  const filteredDays = days
    .filter((d) => activePhaseId === 0 || d.phaseId === activePhaseId)
    .sort((a, b) => a.dayNumber - b.dayNumber);

  // Compute total sessions completed
  const totalSessions = 160;
  let completedSessions = 0;
  days.forEach((d) => {
    d.sessions.forEach((s) => {
      if (s.completed) completedSessions++;
    });
  });
  const progressPct = Math.round((completedSessions / totalSessions) * 100);

  // Toggle session task completion & persist to both IndexedDB and localStorage
  const toggleSession = async (dayId: string, sessionId: string) => {
    const day = days.find((d) => d.id === dayId);
    if (!day) return;

    const updatedSessions = day.sessions.map((s) =>
      s.id === sessionId ? { ...s, completed: !s.completed } : s
    );
    const allDone = updatedSessions.every((s) => s.completed);

    await db.courseDays.update(dayId, {
      sessions: updatedSessions,
      completed: allDone,
    });

    try {
      const savedMap = JSON.parse(localStorage.getItem('routineos_bootcamp_progress') || '{}');
      const target = updatedSessions.find((s) => s.id === sessionId);
      if (target) savedMap[sessionId] = target.completed;
      localStorage.setItem('routineos_bootcamp_progress', JSON.stringify(savedMap));
    } catch {
      // ignore storage errors
    }
  };

  /**
   * Authentic SuperMemo SM-2 Spaced Repetition Algorithm (Recall Quality 0..5)
   */
  const handleRateTopicSM2 = async (topicId: string, quality: number, advanceCard = false) => {
    const topic = await db.topics.get(topicId);
    if (!topic) return;

    const prevEF = topic.easeFactor ?? 2.5;
    const prevReps = topic.repetitions ?? (topic.revisionStage || 0);
    const prevInterval = topic.intervalDays ?? 1;

    // SM-2 Ease Factor update formula
    const newEF = Math.max(
      1.3,
      Number((prevEF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2))
    );

    let newReps = prevReps;
    let newInterval = 1;
    let newStage = topic.revisionStage || 1;

    if (quality < 3) {
      // Failed recall: reset repetitions to 0 and review tomorrow (1 day)
      newReps = 0;
      newInterval = 1;
      newStage = 1;
    } else {
      newReps = prevReps + 1;
      if (newReps === 1) {
        newInterval = 1;
      } else if (newReps === 2) {
        newInterval = 6;
      } else {
        newInterval = Math.max(1, Math.round(prevInterval * newEF));
      }
      newStage = Math.min(5, newReps);
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + newInterval);
    const nextDateStr = nextDate.toISOString().split('T')[0];

    await db.topics.update(topicId, {
      easeFactor: newEF,
      repetitions: newReps,
      intervalDays: newInterval,
      lastQuality: quality,
      revisionStage: newStage,
      lastRevisedDate: new Date().toISOString().split('T')[0],
      nextRevisionDate: nextDateStr,
      status: quality >= 4 && newInterval >= 6 ? 'mastered' : 'in_progress',
    });

    if (quality === 5) {
      confetti({ particleCount: 45, spread: 55, origin: { y: 0.75 } });
    }

    setLastRatedFeedback(
      `Rated "${topic.title}" Q=${quality}/5 → Next review in ${newInterval}d (${nextDateStr}, EF ${newEF})`
    );
    setTimeout(() => setLastRatedFeedback(''), 4000);

    if (advanceCard && deckCards.length > 0) {
      setIsCardFlipped(false);
      setShowHint(false);
      setCurrentCardIndex((prev) => (prev + 1) % deckCards.length);
    }
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const newId = `top-${Date.now()}`;
    const trimmed = newTopicTitle.trim();
    await db.topics.add({
      id: newId,
      subjectId: newTopicSubjectId,
      title: trimmed,
      status: 'in_progress',
      revisionStage: 1,
      easeFactor: 2.5,
      repetitions: 0,
      intervalDays: 1,
      lastRevisedDate: new Date().toISOString().split('T')[0],
      nextRevisionDate: tomorrow.toISOString().split('T')[0],
      flashcards: [
        {
          id: `fc-${Date.now()}`,
          question: `What are the core principles, equations, and edge cases of ${trimmed}?`,
          answer: `Summarize the mechanism, time/space complexity, and practical implementation details for ${trimmed}.`,
        },
      ],
    });
    setNewTopicTitle('');
  };

  const handleCreateFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardQuestion.trim() || !newCardAnswer.trim() || !cardTargetTopicId) return;
    const topic = await db.topics.get(cardTargetTopicId);
    if (!topic) return;

    const newCard: FlashcardItem = {
      id: `fc-${Date.now()}`,
      question: newCardQuestion.trim(),
      answer: newCardAnswer.trim(),
      codeSnippet: newCardCode.trim() || undefined,
      hint: newCardHint.trim() || undefined,
    };

    const existingCards =
      topic.flashcards && topic.flashcards.length > 0
        ? topic.flashcards
        : SEED_TOPICS.find((s) => s.id === topic.id)?.flashcards || [];

    await db.topics.update(cardTargetTopicId, {
      flashcards: [...existingCards, newCard],
    });

    setNewCardQuestion('');
    setNewCardAnswer('');
    setNewCardCode('');
    setNewCardHint('');
    setShowAddCardModal(false);
    setSelectedDeckTopicId(cardTargetTopicId);
  };

  const handleDeleteCurrentCard = async () => {
    if (!activeDeckEntry) return;
    const { topic, card } = activeDeckEntry;
    const currentList =
      topic.flashcards && topic.flashcards.length > 0
        ? topic.flashcards
        : SEED_TOPICS.find((s) => s.id === topic.id)?.flashcards || [];
    if (currentList.length <= 1) return;

    const updated = currentList.filter((c) => c.id !== card.id);
    await db.topics.update(topic.id, { flashcards: updated });
    setIsCardFlipped(false);
    setCurrentCardIndex(0);
  };

  // Launch focus Pomodoro on a session
  const startSessionFocus = async (day: CourseDay, session: BootcampSession) => {
    const existing = await db.tasks.get(`bootcamp-${session.id}`);
    if (!existing) {
      await db.tasks.add({
        id: `bootcamp-${session.id}`,
        title: `${day.date} (${day.title.split(':')[0]}): ${session.title}`,
        priority: 'high',
        status: 'doing',
        estimatedMinutes: session.durationMin,
        category: 'Study',
        subtasks: [],
        priorityScore: 92,
        createdAt: new Date().toISOString(),
      });
    }
    setActiveFocusTaskId(`bootcamp-${session.id}`);
    setIsFocusRunning(true);
    setActiveTab('focus');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Course Header Banner */}
      <div className="p-5 sm:p-6 lg:p-8 rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-slate-900 dark:via-[#131d33] dark:to-[#0a2e26] border border-slate-200 dark:border-white/[0.08] shadow-sm dark:shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 tracking-wide">
              <GraduationCap className="w-4 h-4" />
              <span>Seeded Bootcamp Curriculum (Oct 23 – Dec 1)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              40-Day Pure AI Engineer Bootcamp & SM-2 Flashcards
            </h1>
            <p className="text-xs lg:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
              5 comprehensive phases from mathematical fundamentals to scaled transformers, agentic RAG systems, and vLLM production inference serving—paired with interactive Spaced Repetition (SM-2) Q&A flashcards.
            </p>
          </div>

          {/* Progress Ring / Bar */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 shrink-0 min-w-[230px]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-400 mb-1.5">
              <span>Bootcamp Progress</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-emerald-400 font-bold">{progressPct}%</span>
                <button
                  onClick={() => resetBootcampSection()}
                  className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/60 transition"
                  title="Reset all 160 sessions"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
            <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-indigo-500 to-emerald-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>
                {completedSessions} / {totalSessions} sessions
              </span>
              <span>40 Days</span>
            </div>
          </div>
        </div>
      </div>

      {/* INTERACTIVE SM-2 FLASHCARDS DECK */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#0f172a] border border-indigo-500/30 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-100">
                  Interactive Spaced Repetition (SM-2) Flashcards Deck
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/30 text-[10px] font-mono font-semibold text-emerald-300">
                  {deckCards.length} Cards
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Quiz yourself with active recall before rating recall quality (0–5) to schedule your next SM-2 revision interval.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (topics.length > 0) setCardTargetTopicId(topics[0].id);
                setShowAddCardModal(!showAddCardModal);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Flashcard</span>
            </button>
          </div>
        </div>

        {/* Topic Filter Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setSelectedDeckTopicId('all');
              setCurrentCardIndex(0);
              setIsCardFlipped(false);
              setShowHint(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
              selectedDeckTopicId === 'all'
                ? 'bg-indigo-600 text-white border-indigo-500'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            All Topics ({topics.length})
          </button>
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedDeckTopicId(t.id);
                setCurrentCardIndex(0);
                setIsCardFlipped(false);
                setShowHint(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                selectedDeckTopicId === t.id
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {t.title}
            </button>
          ))}
        </div>

        {lastRatedFeedback && (
          <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{lastRatedFeedback}</span>
          </div>
        )}

        {/* Add Custom Flashcard Form */}
        {showAddCardModal && (
          <form
            onSubmit={handleCreateFlashcard}
            className="p-4 rounded-xl bg-slate-900/90 border border-indigo-500/40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300">
                Create New Q&A Flashcard
              </span>
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                className="text-xs text-slate-400 hover:text-slate-200"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Topic</label>
                <select
                  value={cardTargetTopicId}
                  onChange={(e) => setCardTargetTopicId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
                >
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Optional Hint (shown before flipping)
                </label>
                <input
                  type="text"
                  value={newCardHint}
                  onChange={(e) => setNewCardHint(e.target.value)}
                  placeholder="e.g., Think about matrix rank r << d..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 block mb-1">
                Front: Question Prompt *
              </label>
              <input
                type="text"
                required
                value={newCardQuestion}
                onChange={(e) => setNewCardQuestion(e.target.value)}
                placeholder="Ask a specific conceptual, mathematical, or coding question..."
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Back: Detailed Answer *
                </label>
                <textarea
                  required
                  rows={2}
                  value={newCardAnswer}
                  onChange={(e) => setNewCardAnswer(e.target.value)}
                  placeholder="Clear, concise explanation..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">
                  Optional PyTorch / SQL / Formula Snippet
                </label>
                <textarea
                  rows={2}
                  value={newCardCode}
                  onChange={(e) => setNewCardCode(e.target.value)}
                  placeholder="e.g., attn = F.softmax(Q @ K.T / sqrt(d_k), dim=-1)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs font-mono text-emerald-300"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition"
              >
                Save Flashcard to Topic
              </button>
            </div>
          </form>
        )}

        {/* Active Flip Card Display */}
        {activeDeckEntry ? (
          <div className="space-y-4">
            <div
              onClick={() => setIsCardFlipped(!isCardFlipped)}
              className={`cursor-pointer rounded-2xl p-5 sm:p-7 border transition-all select-none relative overflow-hidden ${
                isCardFlipped
                  ? 'bg-gradient-to-br from-emerald-50 via-white to-indigo-50 dark:from-slate-900 dark:via-[#111c35] dark:to-[#0b2922] border-emerald-300 dark:border-emerald-500/40 shadow-md dark:shadow-lg'
                  : 'bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950 border-indigo-200 dark:border-indigo-500/30 hover:border-indigo-400 dark:hover:border-indigo-500/60'
              }`}
            >
              {/* Card Top Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase font-bold ${
                      isCardFlipped
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/30'
                        : 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-500/30'
                    }`}
                  >
                    {isCardFlipped ? 'Answer Revealed' : 'Question Prompt'}
                  </span>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-200 truncate">
                    {activeDeckEntry.topic.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <span>
                    EF: {(activeDeckEntry.topic.easeFactor ?? 2.5).toFixed(2)} · Interval:{' '}
                    {activeDeckEntry.topic.intervalDays ?? 1}d
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-transparent">
                    Card {safeCardIndex + 1} / {deckCards.length}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="py-6 space-y-4">
                <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                  Q: {activeDeckEntry.card.question}
                </div>

                {!isCardFlipped && activeDeckEntry.card.hint && (
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowHint(!showHint);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/50 border border-amber-500/30 text-amber-200 text-xs cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {showHint ? `Hint: ${activeDeckEntry.card.hint}` : 'Show Hint'}
                    </span>
                  </div>
                )}

                {isCardFlipped && (
                  <div className="pt-3 border-t border-slate-800/90 space-y-3 animate-in fade-in duration-150">
                    <div className="text-xs sm:text-sm text-emerald-100 leading-relaxed bg-emerald-950/30 border border-emerald-500/20 p-4 rounded-xl">
                      <span className="font-bold text-emerald-400 block mb-1 uppercase text-[10px] tracking-wider font-mono">
                        Key Answer & Intuition
                      </span>
                      {activeDeckEntry.card.answer}
                    </div>

                    {activeDeckEntry.card.codeSnippet && (
                      <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-indigo-300 overflow-x-auto">
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mb-1.5">
                          <Code2 className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Implementation / Formula Reference</span>
                        </div>
                        <pre className="whitespace-pre-wrap break-words">
                          {activeDeckEntry.card.codeSnippet}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Card Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsCardFlipped(!isCardFlipped);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-xs font-semibold text-white transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isCardFlipped ? 'Flip Back to Question' : 'Flip Card to Reveal Answer'}</span>
                </button>

                <div
                  className="flex items-center gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsCardFlipped(false);
                      setShowHint(false);
                      setCurrentCardIndex(
                        (prev) => (prev - 1 + deckCards.length) % deckCards.length
                      );
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    title="Previous Flashcard"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCardFlipped(false);
                      setShowHint(false);
                      setCurrentCardIndex((prev) => (prev + 1) % deckCards.length);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                    title="Next Flashcard"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {deckCards.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrentCard}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300 border border-slate-800"
                      title="Delete custom flashcard"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* SM-2 Recall Quality Rating Bar (0 - 5) */}
            <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">
                  Rate Your Recall Quality (SM-2 Algorithm 0–5):
                </span>
                <span className="text-[11px] text-slate-400">
                  Schedules next revision interval & adjusts topic Ease Factor
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {SM2_QUALITY_RATINGS.map((item) => (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() =>
                      handleRateTopicSM2(activeDeckEntry.topic.id, item.q, true)
                    }
                    className={`p-2.5 rounded-xl border text-left transition active:scale-95 ${item.colorClass}`}
                  >
                    <div className="text-xs font-bold">{item.label}</div>
                    <div className="text-[10px] opacity-80 font-mono mt-0.5">
                      {item.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Phase Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 custom-scrollbar">
        <button
          onClick={() => setActivePhaseId(0)}
          className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition border ${
            activePhaseId === 0
              ? 'bg-white text-slate-900 border-white shadow-sm'
              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
          }`}
        >
          All 40 Days
        </button>
        {BOOTCAMP_PHASES.map((phase) => (
          <button
            key={phase.id}
            onClick={() => setActivePhaseId(phase.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap transition border ${
              activePhaseId === phase.id
                ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {phase.name}
          </button>
        ))}
      </div>

      {/* Days & Sessions Accordion Grid */}
      <div className="space-y-3">
        {filteredDays.map((day) => {
          const isExpanded = expandedDayId === day.id;
          const completedCount = day.sessions.filter((s) => s.completed).length;

          return (
            <div
              key={day.id}
              className={`rounded-2xl border transition-all ${
                day.completed
                  ? 'bg-slate-900/60 border-emerald-500/30'
                  : isExpanded
                  ? 'bg-slate-900 border-indigo-500/40 shadow-lg'
                  : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Day Header Accordion */}
              <div
                onClick={() => setExpandedDayId(isExpanded ? null : day.id)}
                className="flex items-center justify-between p-4 cursor-pointer select-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                      day.completed
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    D{day.dayNumber}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-400">{day.date}</span>
                      <span className="text-[11px] text-indigo-400 font-semibold">
                        {day.phaseName.split(':')[0]}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-100 truncate mt-0.5">
                      {day.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono text-slate-400">
                    {completedCount}/4 done
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {/* Sessions Details */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-1 space-y-2 border-t border-slate-800/80">
                  {day.sessions.map((session) => (
                    <div
                      key={session.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border transition ${
                        session.completed
                          ? 'bg-emerald-950/20 border-emerald-500/30 text-slate-300'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700 text-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          onClick={() => toggleSession(day.id, session.id)}
                          className="mt-0.5 text-slate-500 hover:text-emerald-400 transition"
                        >
                          {session.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <span
                            className={`text-xs font-semibold block ${
                              session.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-100'
                            }`}
                          >
                            {session.title}
                          </span>
                          <span className="text-[11px] text-slate-400 block mt-0.5">
                            {session.topic}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                        <span className="text-xs font-mono text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {session.durationMin}m
                        </span>

                        <button
                          onClick={() => startSessionFocus(day, session)}
                          className="px-2.5 py-1 text-xs font-semibold text-indigo-300 bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-500/30 rounded-lg transition"
                        >
                          Pomodoro
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Spaced Repetition Revision Schedule & Subjects */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Spaced-Repetition Revision Queue
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-mono">SM-2 (0–5)</span>
              <button
                onClick={() => resetSubjectsAndTopicsSection()}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/60 transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            {topics.map((topic) => {
              const interval = topic.intervalDays || 1;
              const ef = (topic.easeFactor ?? 2.5).toFixed(2);
              const cardCount =
                topic.flashcards?.length ||
                SEED_TOPICS.find((s) => s.id === topic.id)?.flashcards?.length ||
                1;

              return (
                <div
                  key={topic.id}
                  className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200 block truncate">
                        {topic.title}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        Interval: {interval}d · EF: {ef} · Next:{' '}
                        {topic.nextRevisionDate || 'Today'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDeckTopicId(topic.id);
                        setCurrentCardIndex(0);
                        setIsCardFlipped(false);
                        window.scrollTo({ top: 160, behavior: 'smooth' });
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold shrink-0 transition"
                    >
                      <Layers className="w-3 h-3" />
                      <span>Quiz ({cardCount})</span>
                    </button>
                  </div>

                  {/* Quick 0-5 Recall Rating Pills */}
                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-slate-800/80">
                    <span className="text-[10px] text-slate-400">Quick SM-2 Recall:</span>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 4, 5].map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleRateTopicSM2(topic.id, q, false)}
                          className={`w-6 h-6 rounded text-[11px] font-mono font-bold border transition ${
                            q < 3
                              ? 'bg-rose-950/50 border-rose-500/30 text-rose-300 hover:bg-rose-900'
                              : q === 3
                              ? 'bg-amber-950/50 border-amber-500/30 text-amber-300 hover:bg-amber-900'
                              : 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300 hover:bg-emerald-900'
                          }`}
                          title={`Rate recall quality ${q}/5`}
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Add Topic for Spaced Repetition */}
          <form onSubmit={handleAddTopic} className="pt-2 border-t border-slate-800 flex gap-2">
            <input
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="Add topic to spaced repetition (e.g., BPE Tokenizer)..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Subjects & Exam Tracker */}
        <div className="p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-bold text-slate-100">Core Subject Mastery</h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">
                {subjects.length} active subjects
              </span>
              <button
                onClick={() => resetSubjectsAndTopicsSection()}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 hover:bg-rose-900/60 transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {subjects.map((sub) => (
              <div
                key={sub.id}
                className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">{sub.name}</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {sub.progressPercentage}%
                  </span>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${sub.progressPercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
