import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useAppStore } from '../store/useAppStore';
import {
  Bot,
  Send,
  Mic,
  MicOff,
  Sparkles,
  Compass,
  User,
  RotateCcw,
} from 'lucide-react';
import {
  computeTaskPriorityScore,
  parseNaturalLanguageTask,
} from '../utils/priorityScorer';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const CHAT_STORAGE_KEY = 'routineos_ai_chat_history_v1';

const createWelcomeMessage = (): Message => ({
  id: 'm1',
  sender: 'assistant',
  text: "Hello! I am your Personal Routine OS Assistant. I have live access to your active routine schedule, tasks, habits, health logs, bootcamp progress, and notes library. Try typing 'Add task: ...', 'Add block: 14:00-15:30 ...', 'Add note: ...', or ask me to optimize your day!",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
});

const QUICK_PROMPTS = [
  'Add task: Implement Multi-Head Attention tomorrow 5pm high priority',
  'Add block: 14:00-15:30 Deep Work PyTorch Lab',
  'Add note: Sem 4 OS - Deadlock Prevention Checklist',
  'Summarize my real bootcamp, task, and habit progress today',
  'Optimize my schedule for maximum deep work today',
];

export const AiAssistantView: React.FC = () => {
  const { activeProfileId, setIsWhatNowOpen } = useAppStore();

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore invalid stored chat
    }
    return [createWelcomeMessage()];
  });
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const habits = useLiveQuery(() => db.habits.toArray(), []) || [];
  const courseDays = useLiveQuery(() => db.courseDays.toArray(), []) || [];
  const healthLogs = useLiveQuery(() => db.healthLogs.toArray(), []) || [];
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const noteFiles = useLiveQuery(() => db.noteFiles.toArray(), []) || [];
  const blocks =
    useLiveQuery(
      () => db.blocks.where('profileId').equals(activeProfileId).toArray(),
      [activeProfileId]
    ) || [];

  // Live workspace metrics passed to Gemini
  const liveWorkspaceContext = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayHealth = healthLogs.find((h) => h.date === todayStr) || healthLogs[0];

    const completedSessions = courseDays.reduce(
      (sum, d) => sum + d.sessions.filter((s) => s.completed).length,
      0
    );
    const totalSessions = courseDays.reduce((sum, d) => sum + d.sessions.length, 0);
    const nextUnfinishedDay =
      courseDays
        .slice()
        .sort((a, b) => a.dayNumber - b.dayNumber)
        .find((d) => !d.completed)?.dayNumber || courseDays.length || 1;

    const pendingTasks = tasks.filter((t) => t.status !== 'done');
    const completedTasks = tasks.filter((t) => t.status === 'done');

    return {
      date: todayStr,
      activeProfile: activeProfileId,
      bootcamp: {
        currentDay: nextUnfinishedDay,
        totalDays: courseDays.length,
        completedSessions,
        totalSessions,
      },
      tasks: {
        total: tasks.length,
        pending: pendingTasks.length,
        completed: completedTasks.length,
        topPending: pendingTasks
          .slice()
          .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))
          .slice(0, 5)
          .map((t) => ({ title: t.title, priority: t.priority, estimatedMinutes: t.estimatedMinutes })),
      },
      habits: habits.map((h) => ({ name: h.name, streak: h.streak, bestStreak: h.bestStreak })),
      healthToday: todayHealth
        ? {
            sleepHours: todayHealth.sleepHours,
            waterOz: todayHealth.waterOz,
            exerciseMinutes: todayHealth.exerciseMinutes,
          }
        : null,
      notesLibrary: {
        notesCount: notes.filter((n) => !n.archived).length,
        storedFilesCount: noteFiles.length,
      },
      todayScheduleBlocks: blocks
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .map((b) => `${b.startTime}-${b.endTime}: ${b.title} (${b.type})`),
    };
  }, [activeProfileId, courseDays, healthLogs, tasks, habits, notes, noteFiles, blocks]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-50)));
    } catch {
      // Ignore storage quota warnings
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleResetChat = () => {
    const fresh = [createWelcomeMessage()];
    setMessages(fresh);
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(fresh));
    setInputText('');
  };

  // Voice recognition via Web Speech API (without window.alert)
  const toggleVoiceInput = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: 'Speech recognition is not supported in this browser environment. Please use keyboard input or the quick prompt chips below.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInputText(transcript);
      handleSendMessage(transcript);
    };

    recognition.start();
  };

  const handleSendMessage = async (customText?: string) => {
    const query = (customText || inputText).trim();
    if (!query) return;

    const userMsg: Message = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsTyping(true);

    // 1. Check for natural language Routine Block creation command: "Add block: 14:00-15:30 Title"
    const blockMatch = query.match(
      /^(?:add block|schedule block|block):\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s+(.+)/i
    );
    if (blockMatch) {
      const [, startTime, endTime, blockTitle] = blockMatch;
      await db.blocks.add({
        id: `blk-${Date.now()}`,
        profileId: activeProfileId,
        title: blockTitle.trim(),
        type: 'study',
        startTime: startTime.padStart(5, '0'),
        endTime: endTime.padStart(5, '0'),
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        priority: 'high',
        isFlexible: true,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: `Scheduled routine block "${blockTitle.trim()}" (${startTime} – ${endTime}) in your active routine profile.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setIsTyping(false);
      return;
    }

    // 2. Check for natural language Note creation command: "Add note: ..."
    if (/^(add note|create note|note:)/i.test(query)) {
      const noteBody = query.replace(/^(add note|create note|note:)\s*/i, '').trim();
      const semMatch = noteBody.match(/sem\s*(\d+)/i);
      const yearMatch = noteBody.match(/year\s*(\d+)/i);
      const isSemester = Boolean(semMatch || yearMatch);

      await db.notes.add({
        id: `note-${Date.now()}`,
        title: noteBody || 'Quick Assistant Note',
        content: `# ${noteBody || 'Quick Note'}\n\n- [ ] Review key concepts\n`,
        type: 'standard',
        noteScope: isSemester ? 'semester' : 'other',
        academicYear: isSemester ? `Year ${yearMatch ? yearMatch[1] : '1'}` : undefined,
        semester: isSemester ? `Sem ${semMatch ? semMatch[1] : '1'}` : undefined,
        subjectName: isSemester ? 'General Subject' : 'Other / Self-Study',
        tags: isSemester ? ['Semester'] : ['Quick Note'],
        pinned: false,
        archived: false,
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: `Saved note "${noteBody}" into your Notes Library${
            isSemester
              ? ` (${yearMatch ? `Year ${yearMatch[1]}` : 'Year 1'} · Sem ${semMatch ? semMatch[1] : '1'})`
              : ' (Other Subjects)'
          }.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setIsTyping(false);
      return;
    }

    // 3. Check for natural language Task creation command
    if (/^(add task|create task|todo:)/i.test(query)) {
      const taskBody = query.replace(/^(add task|create task|todo:)\s*/i, '');
      const parsed = parseNaturalLanguageTask(taskBody);
      const score = computeTaskPriorityScore({
        priority: parsed.priority,
        deadline: parsed.deadline,
        estimatedMinutes: parsed.estimatedMinutes,
      });

      await db.tasks.add({
        id: `task-${Date.now()}`,
        title: parsed.title,
        priority: parsed.priority,
        status: 'todo',
        deadline: parsed.deadline,
        estimatedMinutes: parsed.estimatedMinutes,
        category: parsed.category,
        subtasks: [],
        priorityScore: score,
        createdAt: new Date().toISOString(),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: `Created task "${parsed.title}" (${parsed.priority} priority, ${parsed.estimatedMinutes}m estimate, Category: ${parsed.category}). It is now tracked in your Kanban queue.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setIsTyping(false);
      return;
    }

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          context: liveWorkspaceContext,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `AI request failed (${res.status})`);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: data.reply || 'No response returned.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: `Unable to reach the AI service right now: ${err?.message || 'Network error'}. You can still use offline commands like "Add task: ...", "Add block: 14:00-15:30 ...", or "Add note: ...".`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleMorningBriefing = async () => {
    setIsTyping(true);
    try {
      const res = await fetch('/api/ai/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'daily',
          stats: {
            bootcampDay: liveWorkspaceContext.bootcamp.currentDay,
            bootcampSessionsDone: liveWorkspaceContext.bootcamp.completedSessions,
            tasksPending: liveWorkspaceContext.tasks.pending,
            tasksCompleted: liveWorkspaceContext.tasks.completed,
            sleepHours: liveWorkspaceContext.healthToday?.sleepHours ?? 0,
            scheduleBlocksCount: liveWorkspaceContext.todayScheduleBlocks.length,
            topPendingTasks: liveWorkspaceContext.tasks.topPending.map((t) => t.title),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Daily briefing failed (${res.status})`);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: data.briefing || 'Briefing generated.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `asst-${Date.now()}`,
          sender: 'assistant',
          text: `Could not generate daily briefing: ${err?.message || 'Please check your connection or API key.'}`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-140px)] rounded-2xl bg-[#0f172a] border border-white/[0.07] overflow-hidden shadow-2xl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-800 bg-slate-950/80">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 p-0.5 flex items-center justify-center">
            <div className="w-full h-full bg-slate-950 rounded-[9px] flex items-center justify-center">
              <Bot className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">Personal AI Assistant</h2>
            <p className="text-[11px] text-slate-400">
              Live context: Day {liveWorkspaceContext.bootcamp.currentDay} · {liveWorkspaceContext.tasks.pending} pending tasks · {liveWorkspaceContext.notesLibrary.notesCount} notes
            </p>
          </div>
        </div>

        {/* Quick Directives + Reset Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleMorningBriefing}
            disabled={isTyping}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900 border border-indigo-500/30 rounded-lg transition disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Daily Briefing</span>
          </button>
          <button
            onClick={() => setIsWhatNowOpen(true)}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-500/30 rounded-lg transition"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">What Now?</span>
          </button>
          <button
            onClick={handleResetChat}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset conversation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-3 ${
              m.sender === 'user' ? 'flex-row-reverse' : ''
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                m.sender === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-800 text-emerald-400 border border-slate-700'
              }`}
            >
              {m.sender === 'user' ? (
                <User className="w-4 h-4" />
              ) : (
                <Bot className="w-4 h-4" />
              )}
            </div>

            <div
              className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-200 border border-slate-800'
              }`}
            >
              <div className="whitespace-pre-wrap font-sans">{m.text}</div>
              <span
                className={`text-[10px] block mt-1.5 font-mono ${
                  m.sender === 'user' ? 'text-indigo-200 text-right' : 'text-slate-500'
                }`}
              >
                {m.timestamp}
              </span>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex items-center gap-2 text-xs text-slate-400 p-2 italic">
            <Bot className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span>Assistant is reasoning with your live schedule...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 1-Click Smart Prompt Chips */}
      <div className="px-4 py-2 bg-slate-950/60 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto custom-scrollbar">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handleSendMessage(prompt)}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 hover:text-indigo-300 whitespace-nowrap transition"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Bar */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/80">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleVoiceInput}
            className={`p-2.5 rounded-xl border transition ${
              isListening
                ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle Web Speech voice input"
          >
            {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder="Ask anything, 'Add task: ...', 'Add block: 14:00-15:30 ...', or 'Add note: ...'"
            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />

          <button
            onClick={() => handleSendMessage()}
            disabled={isTyping}
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
