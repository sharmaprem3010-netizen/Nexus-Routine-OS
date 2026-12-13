import React, { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { useAppStore } from '../../store/useAppStore';
import { Compass, Play, X, Zap, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { evaluateDeadlineRisk } from '../../utils/priorityScorer';

export const WhatShouldIDoNowModal: React.FC = () => {
  const { isWhatNowOpen, setIsWhatNowOpen, setActiveTab, setActiveFocusTaskId, setIsFocusRunning } = useAppStore();

  const tasks = useLiveQuery(() => db.tasks.toArray(), []) || [];
  const blocks = useLiveQuery(() => db.blocks.toArray(), []) || [];
  const moods = useLiveQuery(() => db.moods.toArray(), []) || [];

  const recommendation = useMemo(() => {
    const activeTasks = tasks.filter(t => t.status !== 'done');
    if (activeTasks.length === 0) {
      return {
        task: null,
        title: "All current tasks completed!",
        reason: "You have zero pending tasks. Review your 40-Day Bootcamp curriculum or take a healthy recovery break.",
        durationMinutes: 30,
        energyAlignment: "Rest & Recovery",
      };
    }

    // Sort active tasks by urgency and priorityScore
    const sorted = [...activeTasks].sort((a, b) => {
      const riskA = evaluateDeadlineRisk(a);
      const riskB = evaluateDeadlineRisk(b);
      if (riskA.riskLevel === 'critical' && riskB.riskLevel !== 'critical') return -1;
      if (riskB.riskLevel === 'critical' && riskA.riskLevel !== 'critical') return 1;
      return (b.priorityScore || 50) - (a.priorityScore || 50);
    });

    const topTask = sorted[0];
    const risk = evaluateDeadlineRisk(topTask);
    const recentMood = moods[moods.length - 1];
    const energy = recentMood?.energy || 'high';

    let reason = `High priority score (${topTask.priorityScore || 85}/100) with category focus on ${topTask.category}.`;
    if (risk.isRisky) {
      reason = `Critical deadline risk: ${risk.riskMessage} Highest leverage action to prevent schedule bottleneck.`;
    } else if (topTask.status === 'doing') {
      reason = `Already in progress (${topTask.actualMinutes || 0}m logged). Finish this block to maintain cognitive momentum.`;
    }

    return {
      task: topTask,
      title: topTask.title,
      reason,
      durationMinutes: Math.min(topTask.estimatedMinutes, 60),
      energyAlignment: energy === 'high' ? 'High Energy Peak: Ideal for Deep Code' : 'Moderate Energy: Structured Execution',
    };
  }, [tasks, blocks, moods]);

  if (!isWhatNowOpen) return null;

  const handleStartFocus = () => {
    if (recommendation.task) {
      setActiveFocusTaskId(recommendation.task.id);
      setIsFocusRunning(true);
      db.tasks.update(recommendation.task.id, { status: 'doing' });
    }
    setIsWhatNowOpen(false);
    setActiveTab('focus');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-[#0f172a] border border-indigo-500/30 p-6 shadow-2xl relative overflow-hidden">
        {/* Subtle indigo gradient blur accent */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-36 h-36 bg-emerald-500/15 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100">What Should I Do Now?</h2>
              <p className="text-xs text-slate-400">Contextual priority & energy analysis</p>
            </div>
          </div>
          <button
            onClick={() => setIsWhatNowOpen(false)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">Top Recommendation</span>
            <h3 className="mt-1 text-lg font-bold text-slate-100 leading-snug">
              {recommendation.title}
            </h3>
            <p className="mt-2 text-xs text-slate-300 leading-relaxed">
              {recommendation.reason}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-800/80">
              <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
              <div>
                <span className="text-slate-400 block text-[11px]">Recommended Sprint</span>
                <span className="font-semibold text-slate-200">{recommendation.durationMinutes} Minutes</span>
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-800/80">
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <span className="text-slate-400 block text-[11px]">State Match</span>
                <span className="font-semibold text-slate-200 truncate block">{recommendation.energyAlignment}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-800/80">
          <button
            onClick={() => setIsWhatNowOpen(false)}
            className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
          >
            Dismiss
          </button>
          <button
            onClick={handleStartFocus}
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-lg shadow-indigo-500/25 transition"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Start Focus Session Now</span>
          </button>
        </div>
      </div>
    </div>
  );
};
