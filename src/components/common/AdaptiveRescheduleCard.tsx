import React from 'react';
import { useAppStore } from '../../store/useAppStore';
import { db } from '../../db';
import { Sparkles, ArrowRight, Check, X, Clock } from 'lucide-react';

export const AdaptiveRescheduleCard: React.FC = () => {
  const { activeRescheduleProposal, setActiveRescheduleProposal } = useAppStore();

  if (!activeRescheduleProposal) return null;

  const handleAccept = async () => {
    // Apply reschedule to database
    const block = await db.blocks.get(activeRescheduleProposal.originalBlockId);
    if (block) {
      await db.blocks.update(block.id, {
        startTime: activeRescheduleProposal.suggestedStartTime,
        endTime: activeRescheduleProposal.suggestedEndTime,
      });
    }
    setActiveRescheduleProposal(null);
  };

  const handleDismiss = () => {
    setActiveRescheduleProposal(null);
  };

  return (
    <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-indigo-50 via-white to-emerald-50 dark:from-indigo-950/70 dark:via-slate-900 dark:to-emerald-950/50 border border-indigo-200 dark:border-indigo-500/30 shadow-sm dark:shadow-lg animate-in slide-in-from-top-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Adaptive Routine Assistant</span>
              <span className="text-[11px] text-slate-400">· Schedule re-balance</span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-100">
              {activeRescheduleProposal.explanation}
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs font-mono text-indigo-300">
              <Clock className="w-3.5 h-3.5" />
              <span>{activeRescheduleProposal.missedTime}</span>
              <ArrowRight className="w-3 h-3 text-slate-400" />
              <span className="text-emerald-400 font-semibold">{activeRescheduleProposal.suggestedStartTime} – {activeRescheduleProposal.suggestedEndTime}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            onClick={handleDismiss}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition"
          >
            <X className="w-3.5 h-3.5" />
            <span>Dismiss</span>
          </button>
          <button
            onClick={handleAccept}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Accept Schedule</span>
          </button>
        </div>
      </div>
    </div>
  );
};
