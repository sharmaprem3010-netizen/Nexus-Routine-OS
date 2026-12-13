import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetMoodsSection } from '../db';
import { EnergyLevel, MoodEmoji } from '../types';
import { Zap, Clock, RotateCcw, Trash2 } from 'lucide-react';

export const EnergyMoodView: React.FC = () => {
  const moods = useLiveQuery(() => db.moods.toArray(), []) || [];

  const [energy, setEnergy] = useState<EnergyLevel>('high');
  const [moodEmoji, setMoodEmoji] = useState<MoodEmoji>('⚡');
  const [note, setNote] = useState('');
  const [slot, setSlot] = useState<'morning' | 'afternoon' | 'evening'>('morning');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.moods.add({
      id: `m-${Date.now()}`,
      date: todayStr,
      timeSlot: slot,
      energy,
      mood: moodEmoji,
      note: note.trim() || undefined,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    setNote('');
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  // Compute most productive hours from logs
  const morningHighs = moods.filter((m) => m.timeSlot === 'morning' && m.energy === 'high').length;
  const afternoonHighs = moods.filter((m) => m.timeSlot === 'afternoon' && m.energy === 'high').length;
  const eveningHighs = moods.filter((m) => m.timeSlot === 'evening' && m.energy === 'high').length;

  let peakWindow = '08:00 – 11:30 (Morning Focus)';
  if (afternoonHighs > morningHighs && afternoonHighs >= eveningHighs) {
    peakWindow = '14:00 – 17:00 (Afternoon Flow)';
  } else if (eveningHighs > morningHighs && eveningHighs > afternoonHighs) {
    peakWindow = '19:00 – 22:00 (Evening Deep Work)';
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-600/20 text-amber-400 border border-amber-500/30">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Energy & Mood Intelligence</h1>
            <p className="text-xs text-slate-400">
              Circadian rhythm analytics · Peak productive hours detection · 3x daily log
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-mono">
                Calculated Peak Window
              </span>
              <span className="font-bold text-slate-100">{peakWindow}</span>
            </div>
          </div>

          <button
            onClick={() => resetMoodsSection()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset all energy & mood logs"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Log Form + Insights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Check-in Form */}
        <div className="md:col-span-1 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-sm font-bold text-slate-100">New Check-In</h3>
            <button
              type="button"
              onClick={() => {
                setEnergy('high');
                setMoodEmoji('⚡');
                setNote('');
                setSlot('morning');
              }}
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] text-slate-400 hover:text-rose-300 bg-slate-900 border border-slate-800"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              <span>Reset</span>
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="text-xs text-slate-300 block mb-1">Time Slot</label>
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value as any)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
              >
                <option value="morning">Morning (Wake-up to Noon)</option>
                <option value="afternoon">Afternoon (Noon to 6 PM)</option>
                <option value="evening">Evening (6 PM to Bed)</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1.5">Energy Level</label>
              <div className="grid grid-cols-3 gap-2">
                {(['low', 'normal', 'high'] as EnergyLevel[]).map((lvl) => (
                  <button
                    type="button"
                    key={lvl}
                    onClick={() => setEnergy(lvl)}
                    className={`py-2 text-xs font-semibold rounded-lg capitalize transition border ${
                      energy === lvl
                        ? 'bg-indigo-600/20 text-indigo-300 border-indigo-500'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {lvl === 'low' ? '😴 Low' : lvl === 'normal' ? '😐 Normal' : '⚡ High'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1.5">Mood State</label>
              <div className="flex items-center justify-between gap-1 bg-slate-900 p-1.5 rounded-xl border border-slate-800">
                {(['⚡', '🔥', '🧠', '🎯', '🧘', '😐', '😴'] as MoodEmoji[]).map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    onClick={() => setMoodEmoji(emoji)}
                    className={`w-8 h-8 rounded-lg text-sm flex items-center justify-center transition ${
                      moodEmoji === emoji
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs text-slate-300 block mb-1">Observation Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Felt super sharp after cold shower"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition"
            >
              {savedSuccess ? '✓ Logged Successfully' : 'Submit Check-In'}
            </button>
          </form>
        </div>

        {/* Recent Mood History Log */}
        <div className="md:col-span-2 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-slate-100">
              Check-In History ({moods.length})
            </h3>
            <button
              onClick={() => resetMoodsSection()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-300 bg-slate-800/90 hover:bg-slate-700 border border-slate-700 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {moods.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
              No energy or mood check-ins logged yet. Submit a check-in on the left to track your circadian peak hours!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto custom-scrollbar">
              {moods
                .slice()
                .reverse()
                .map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{m.mood}</span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-200 capitalize">
                            {m.timeSlot}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {m.date} at {m.timestamp}
                          </span>
                        </div>
                        {m.note && <p className="text-xs text-slate-400 mt-0.5">{m.note}</p>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                          m.energy === 'high'
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                            : m.energy === 'normal'
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-blue-950/60 text-blue-300'
                        }`}
                      >
                        {m.energy.toUpperCase()}
                      </span>
                      <button
                        onClick={() => db.moods.delete(m.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 transition"
                        title="Remove entry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
