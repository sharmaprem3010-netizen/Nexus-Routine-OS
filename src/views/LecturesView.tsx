import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetLecturesSection } from '../db';
import { useAppStore } from '../store/useAppStore';
import { Lecture } from '../types';
import {
  Video,
  Plus,
  Play,
  Search,
  CheckCircle2,
  Clock,
  MoreVertical,
  X,
  FileText,
  Network,
  Trash2,
  ArrowUpRight,
  Bookmark,
  RotateCcw
} from 'lucide-react';

export const LecturesView: React.FC = () => {
  const { setActiveTab } = useAppStore();
  const lectures = useLiveQuery(() => db.lectures.toArray(), []) || [];
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) || [];

  const [searchFilter, setSearchFilter] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [activeLecture, setActiveLecture] = useState<Lecture | null>(null);
  const [seekSeconds, setSeekSeconds] = useState<number>(0);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Add lecture modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [channelTitle, setChannelTitle] = useState('');
  const [duration, setDuration] = useState('45:00');
  const [tagsInput, setTagsInput] = useState('Transformer, PyTorch');
  const [linkedSubjectId, setLinkedSubjectId] = useState('sub-ai');

  // Active watching note state
  const [newTimestamp, setNewTimestamp] = useState('14:20');
  const [newNoteText, setNewNoteText] = useState('');

  const extractYouTubeId = (url: string): string => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : '';
  };

  const handleUrlBlur = () => {
    const id = extractYouTubeId(videoUrl);
    if (id && !videoTitle) {
      setVideoTitle(`AI Engineering Lecture (${id})`);
    }
  };

  const handleAddLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim() || !videoTitle.trim()) return;

    const ytId = extractYouTubeId(videoUrl);
    const thumb = ytId
      ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
      : 'https://img.youtube.com/vi/kCc8FmEb1nY/hqdefault.jpg';

    await db.lectures.add({
      id: `lec-${Date.now()}`,
      title: videoTitle.trim(),
      youtubeUrl: videoUrl.trim(),
      youtubeId: ytId || undefined,
      thumbnailUrl: thumb,
      duration: duration || '30:00',
      channelTitle: channelTitle.trim() || 'AI Engineering',
      tags: tagsInput.split(',').map(t => t.trim()).filter(Boolean),
      watchedPercentage: 0,
      linkedSubjectId: linkedSubjectId || undefined,
      createdAt: new Date().toISOString().split('T')[0],
    });

    setVideoUrl('');
    setVideoTitle('');
    setChannelTitle('');
    setIsAddOpen(false);
  };

  const markWatched = async (id: string, pct: number) => {
    await db.lectures.update(id, { watchedPercentage: pct });
    if (activeLecture && activeLecture.id === id) {
      setActiveLecture({ ...activeLecture, watchedPercentage: pct });
    }
    setOpenMenuId(null);
  };

  const deleteLecture = async (id: string) => {
    await db.lectures.delete(id);
    if (activeLecture?.id === id) setActiveLecture(null);
    setOpenMenuId(null);
  };

  const handleSaveLectureNote = async () => {
    if (!activeLecture || !newNoteText.trim()) return;
    const entry = `[${newTimestamp || '00:00'}] ${newNoteText.trim()}`;
    const updatedNotes = (activeLecture.notes ? activeLecture.notes + '\n' : '') + entry;
    await db.lectures.update(activeLecture.id, { notes: updatedNotes });
    setActiveLecture({ ...activeLecture, notes: updatedNotes });
    setNewNoteText('');
  };

  const parseTimestampToSeconds = (ts: string): number => {
    const parts = ts.replace(/[\[\]]/g, '').split(':').map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    return 0;
  };

  const allTags = ['All', ...Array.from(new Set(lectures.flatMap(l => l.tags)))];

  const filteredLectures = lectures.filter(l => {
    if (selectedTag !== 'All' && !l.tags.includes(selectedTag)) return false;
    if (selectedSubject !== 'All' && l.linkedSubjectId !== selectedSubject) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return l.title.toLowerCase().includes(q) || l.channelTitle.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Video Lectures Library</h1>
            <p className="text-xs text-slate-400">
              YouTube-style 12px cards · Synchronized timestamped notes · Subject playlists
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
          >
            <option value="All">All Subjects</option>
            {subjects.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <div className="relative w-48 sm:w-60">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search lectures & channels..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <button
            onClick={() => resetLecturesSection()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset lecture watched progress"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            onClick={() => setIsAddOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add YouTube URL</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        {allTags.map((tag) => (
          <button
            key={tag}
            onClick={() => setSelectedTag(tag)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition border ${
              selectedTag === tag
                ? 'bg-slate-100 text-slate-900 border-white shadow-sm font-semibold'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Screenshot-Accurate 1–4 Column Responsive Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredLectures.map((lecture) => (
          <div
            key={lecture.id}
            className="group relative flex flex-col rounded-[12px] bg-[#0f172a] border border-white/[0.07] hover:border-indigo-500/40 p-2.5 transition duration-150"
          >
            {/* Thumbnail with duration badge and watched progress bar */}
            <div
              onClick={() => {
                setActiveLecture(lecture);
                setSeekSeconds(lecture.lastPositionSeconds || 0);
              }}
              className="relative aspect-video w-full bg-slate-950 rounded-[10px] overflow-hidden cursor-pointer"
            >
              <img
                src={lecture.thumbnailUrl}
                alt={lecture.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-200"
              />

              {/* Duration badge in bottom-right */}
              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[11px] font-mono font-semibold text-white tracking-wide">
                {lecture.duration}
              </div>

              {/* Watched progress bar along bottom edge */}
              {lecture.watchedPercentage > 0 && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/70">
                  <div
                    className="h-full bg-rose-600"
                    style={{ width: `${lecture.watchedPercentage}%` }}
                  />
                </div>
              )}

              {/* Play icon overlay on hover */}
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                <div className="w-11 h-11 rounded-full bg-indigo-600/95 flex items-center justify-center text-white shadow-xl">
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </div>
              </div>
            </div>

            {/* Video Metadata details row: Avatar + 2-line title + meta line + 3-dot menu */}
            <div className="mt-3 flex items-start gap-2.5 px-0.5 pb-1">
              {/* Channel Avatar */}
              <div
                onClick={() => setActiveLecture(lecture)}
                className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500/30 to-emerald-500/30 border border-indigo-500/30 flex items-center justify-center text-[11px] font-bold font-mono text-indigo-300 shrink-0 cursor-pointer mt-0.5"
              >
                {lecture.channelTitle.slice(0, 2).toUpperCase()}
              </div>

              <div
                onClick={() => setActiveLecture(lecture)}
                className="flex-1 min-w-0 cursor-pointer"
              >
                {/* 2-line title */}
                <h3 className="text-xs font-bold text-slate-100 line-clamp-2 leading-snug group-hover:text-indigo-300 transition">
                  {lecture.title}
                </h3>
                {/* Channel Name & Meta line */}
                <div className="text-[11px] text-slate-400 mt-1 truncate">
                  {lecture.channelTitle}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                  <span>{lecture.tags.slice(0, 2).join(' · ')}</span>
                  <span>·</span>
                  <span className="font-mono text-emerald-400">{lecture.watchedPercentage}% watched</span>
                </div>
              </div>

              {/* 3-Dot Menu */}
              <div className="relative shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuId(openMenuId === lecture.id ? null : lecture.id);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
                  title="Lecture options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {openMenuId === lecture.id && (
                  <div className="absolute right-0 bottom-8 w-44 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl py-1.5 z-30 text-xs">
                    <button
                      onClick={() => {
                        setActiveLecture(lecture);
                        setOpenMenuId(null);
                      }}
                      className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Play className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Watch & Take Notes</span>
                    </button>
                    <button
                      onClick={() => markWatched(lecture.id, lecture.watchedPercentage === 100 ? 0 : 100)}
                      className="w-full px-3 py-1.5 text-left text-slate-200 hover:bg-slate-800 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{lecture.watchedPercentage === 100 ? 'Reset Progress' : 'Mark 100% Watched'}</span>
                    </button>
                    <button
                      onClick={() => deleteLecture(lecture.id)}
                      className="w-full px-3 py-1.5 text-left text-rose-400 hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Lecture</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* White "Discover Mind Maps" Companion Card (From Reference Screenshot) */}
        <div
          onClick={() => setActiveTab('notes')}
          className="group flex flex-col justify-between rounded-[12px] bg-white text-slate-900 p-5 shadow-xl cursor-pointer hover:scale-[1.01] transition duration-150 border border-slate-200"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md">
                <Network className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono font-bold text-indigo-600 uppercase tracking-wider">
                Interactive Tree
              </span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 leading-snug pt-1">
              Discover Mind Maps
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Connect video lecture concepts into visual node trees, scaled dot-product attention flows, and linked Markdown notes.
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-indigo-600">
            <span>Open Mind Maps Library</span>
            <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
          </div>
        </div>
      </div>

      {/* Embedded Player & Timestamped Notes Modal */}
      {activeLecture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-6xl h-[86vh] rounded-2xl bg-[#0f172a] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/90">
              <div className="flex items-center gap-3 truncate">
                <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <Video className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <h2 className="text-sm font-bold text-slate-100 truncate">
                    {activeLecture.title}
                  </h2>
                  <p className="text-[11px] text-slate-400">{activeLecture.channelTitle} · {activeLecture.duration}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="hidden sm:flex items-center gap-2 mr-2 text-xs text-slate-400">
                  <span>Progress:</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={activeLecture.watchedPercentage}
                    onChange={(e) => markWatched(activeLecture.id, Number(e.target.value))}
                    className="w-24 accent-emerald-400 cursor-pointer"
                  />
                  <span className="font-mono text-emerald-400 w-9">{activeLecture.watchedPercentage}%</span>
                </div>
                <button
                  onClick={() => markWatched(activeLecture.id, activeLecture.watchedPercentage === 100 ? 0 : 100)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-950/70 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-900"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{activeLecture.watchedPercentage === 100 ? 'Watched ✓' : 'Mark Watched'}</span>
                </button>
                <button
                  onClick={() => setActiveLecture(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Split: Left Player + Right Timestamped Notes */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 overflow-hidden">
              {/* Left 2 Cols: Video Iframe */}
              <div className="lg:col-span-2 bg-black flex flex-col justify-center">
                {activeLecture.youtubeId ? (
                  <iframe
                    key={`${activeLecture.youtubeId}-${seekSeconds}`}
                    src={`https://www.youtube.com/embed/${activeLecture.youtubeId}?autoplay=1&start=${seekSeconds}`}
                    title={activeLecture.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full aspect-video border-0"
                  />
                ) : (
                  <div className="p-8 text-center text-slate-400">
                    <p>External video link: <a href={activeLecture.youtubeUrl} target="_blank" rel="noreferrer" className="text-indigo-400 underline">{activeLecture.youtubeUrl}</a></p>
                  </div>
                )}
              </div>

              {/* Right 1 Col: Synchronized Timestamped Notes Side Panel */}
              <div className="p-4 border-l border-slate-800 flex flex-col bg-slate-900/60 overflow-hidden">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-400" />
                    Timestamped Lecture Notes
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">Click timestamp to seek</span>
                </div>

                {/* Existing Notes Display with Clickable Timestamps */}
                <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs text-slate-300 custom-scrollbar">
                  {activeLecture.notes ? (
                    activeLecture.notes.split('\n').filter(Boolean).map((line, idx) => {
                      const tsMatch = line.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*(.*)/);
                      if (tsMatch) {
                        const ts = tsMatch[1];
                        const body = tsMatch[2];
                        return (
                          <div key={idx} className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 hover:border-indigo-500/40 transition">
                            <button
                              onClick={() => setSeekSeconds(parseTimestampToSeconds(ts))}
                              className="text-[11px] font-mono font-bold text-indigo-400 hover:text-emerald-400 mr-2"
                            >
                              [{ts}]
                            </button>
                            <span className="text-slate-200 leading-relaxed">{body}</span>
                          </div>
                        );
                      }
                      return (
                        <div key={idx} className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 text-slate-200 leading-relaxed">
                          {line}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-slate-500 italic text-center py-6">
                      No timestamp notes yet. Add a timestamped note below!
                    </p>
                  )}
                </div>

                {/* Add Timestamped Note Form */}
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    <input
                      type="text"
                      value={newTimestamp}
                      onChange={(e) => setNewTimestamp(e.target.value)}
                      placeholder="14:20"
                      className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-emerald-400 focus:outline-none focus:border-indigo-500"
                    />
                    <span className="text-[11px] text-slate-400">Timestamp (MM:SS)</span>
                  </div>
                  <textarea
                    rows={2}
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    placeholder="Key derivation or PyTorch implementation detail..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    onClick={handleSaveLectureNote}
                    className="w-full py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition"
                  >
                    Add Timestamp Note
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Lecture Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-100 pb-3 border-b border-slate-800">Add YouTube Video Lecture</h3>
            <form onSubmit={handleAddLecture} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-slate-300 block mb-1">YouTube Video URL</label>
                <input
                  type="url"
                  required
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  onBlur={handleUrlBlur}
                  placeholder="https://www.youtube.com/watch?v=kCc8FmEb1nY"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">Lecture Title</label>
                <input
                  type="text"
                  required
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                  placeholder="e.g., Let's build GPT from scratch"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Channel / Speaker</label>
                  <input
                    type="text"
                    value={channelTitle}
                    onChange={(e) => setChannelTitle(e.target.value)}
                    placeholder="e.g. Andrej Karpathy"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Duration</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="e.g. 1:56:24"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Linked Subject</label>
                  <select
                    value={linkedSubjectId}
                    onChange={(e) => setLinkedSubjectId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200"
                  >
                    {subjects.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Tags</label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="Transformer, PyTorch"
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg"
                >
                  Save to Library
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
