import React, { useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, resetNotesSection } from '../db';
import { Note, NoteAttachment, NoteScope } from '../types';
import { FilePreviewModal } from '../components/notes/FilePreviewModal';
import {
  detectFileCategory,
  formatFileSize,
  getAttachmentLocationLabel,
  triggerBlobDownload,
} from '../utils/fileHelpers';
import {
  FileText,
  Plus,
  Pin,
  Search,
  Network,
  X,
  Trash2,
  CheckSquare,
  Square,
  Link2,
  GitBranch,
  RotateCcw,
  Download,
  GraduationCap,
  FolderOpen,
  LayoutGrid,
  Layers,
  Upload,
  Paperclip,
  Eye,
  Image as ImageIcon,
  File as FileIcon,
  HardDrive,
} from 'lucide-react';

const DEFAULT_YEARS = ['Year 1', 'Year 2', 'Year 3', 'Year 4'];
const DEFAULT_SEMESTERS = [
  'Sem 1',
  'Sem 2',
  'Sem 3',
  'Sem 4',
  'Sem 5',
  'Sem 6',
  'Sem 7',
  'Sem 8',
];

const ACCEPTED_FILE_TYPES =
  '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.csv,.json,.zip,.rar,image/*';

export const NotesView: React.FC = () => {
  const notes = useLiveQuery(() => db.notes.toArray(), []) || [];
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) || [];
  const noteFiles = useLiveQuery(() => db.noteFiles.toArray(), []) || [];

  // Scope, Content Type & Academic / Subject Filters
  const [scopeFilter, setScopeFilter] = useState<'all' | NoteScope>('all');
  const [contentFilter, setContentFilter] = useState<'all' | 'notes' | 'files'>('all');
  const [selectedYear, setSelectedYear] = useState<string>('All');
  const [selectedSemester, setSelectedSemester] = useState<string>('All');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'grouped'>('grid');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [previewFile, setPreviewFile] = useState<NoteAttachment | null>(null);

  // Edit Note state (includes content + Year/Sem/Subject reclassification)
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editScope, setEditScope] = useState<NoteScope>('semester');
  const [editYear, setEditYear] = useState('Year 1');
  const [editSemester, setEditSemester] = useState('Sem 1');
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editTags, setEditTags] = useState('');

  // Mindmap node addition state
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeParentId, setNewNodeParentId] = useState('1');

  // Add note modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newType, setNewType] = useState<'standard' | 'mindmap'>('standard');
  const [newScope, setNewScope] = useState<NoteScope>('semester');
  const [newYear, setNewYear] = useState('Year 1');
  const [newCustomYear, setNewCustomYear] = useState('');
  const [newSemester, setNewSemester] = useState('Sem 1');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newNoteFiles, setNewNoteFiles] = useState<File[]>([]);

  // Upload PDF / File modal
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadScope, setUploadScope] = useState<NoteScope>('semester');
  const [uploadYear, setUploadYear] = useState('Year 1');
  const [uploadCustomYear, setUploadCustomYear] = useState('');
  const [uploadSemester, setUploadSemester] = useState('Sem 1');
  const [uploadSubjectName, setUploadSubjectName] = useState('');
  const [uploadLinkedNoteId, setUploadLinkedNoteId] = useState<string>('');
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSavingFiles, setIsSavingFiles] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const noteDrawerAttachRef = useRef<HTMLInputElement | null>(null);

  // Resolve effective scope & subject label for any note (including older notes)
  const getNoteScope = (note: Note): NoteScope => {
    if (note.noteScope) return note.noteScope;
    if (note.academicYear || note.semester) return 'semester';
    return 'other';
  };

  const getNoteSubjectLabel = (note: Note): string => {
    if (note.subjectName && note.subjectName.trim()) return note.subjectName.trim();
    const linked = subjects.find((s) => s.id === note.linkedSubjectId)?.name;
    if (linked) return linked;
    return getNoteScope(note) === 'semester' ? 'General Subject' : 'Other / Self-Study';
  };

  const getNoteLocationLabel = (note: Note): string => {
    const scope = getNoteScope(note);
    const subj = getNoteSubjectLabel(note);
    if (scope === 'semester') {
      const parts = [note.academicYear, note.semester, subj].filter(Boolean);
      return parts.join(' · ');
    }
    return `Other · ${subj}`;
  };

  const getFileSubjectLabel = (file: NoteAttachment): string => {
    if (file.subjectName && file.subjectName.trim()) return file.subjectName.trim();
    return file.noteScope === 'semester' ? 'General Subject' : 'Other / Self-Study';
  };

  const activeNotes = useMemo(() => notes.filter((n) => !n.archived), [notes]);

  const filesByNoteId = useMemo(() => {
    const map = new Map<string, NoteAttachment[]>();
    noteFiles.forEach((f) => {
      if (f.noteId) {
        const list = map.get(f.noteId) || [];
        list.push(f);
        map.set(f.noteId, list);
      }
    });
    return map;
  }, [noteFiles]);

  const totalStorageBytes = useMemo(
    () => noteFiles.reduce((sum, f) => sum + (f.size || 0), 0),
    [noteFiles]
  );

  const semesterCount = useMemo(() => {
    const nCount = activeNotes.filter((n) => getNoteScope(n) === 'semester').length;
    const fCount = noteFiles.filter((f) => f.noteScope === 'semester').length;
    return nCount + fCount;
  }, [activeNotes, noteFiles]);

  const otherCount = useMemo(() => {
    const nCount = activeNotes.filter((n) => getNoteScope(n) === 'other').length;
    const fCount = noteFiles.filter((f) => f.noteScope === 'other').length;
    return nCount + fCount;
  }, [activeNotes, noteFiles]);

  // Dynamic options for Year, Semester, and Subject filters & autocomplete
  const availableYears = useMemo(() => {
    const set = new Set<string>(DEFAULT_YEARS);
    activeNotes.forEach((n) => {
      if (n.academicYear?.trim()) set.add(n.academicYear.trim());
    });
    noteFiles.forEach((f) => {
      if (f.academicYear?.trim()) set.add(f.academicYear.trim());
    });
    return Array.from(set);
  }, [activeNotes, noteFiles]);

  const availableSemesters = useMemo(() => {
    const set = new Set<string>(DEFAULT_SEMESTERS);
    activeNotes.forEach((n) => {
      if (n.semester?.trim()) set.add(n.semester.trim());
    });
    noteFiles.forEach((f) => {
      if (f.semester?.trim()) set.add(f.semester.trim());
    });
    return Array.from(set);
  }, [activeNotes, noteFiles]);

  const semesterSubjectSuggestions = useMemo(() => {
    const set = new Set<string>();
    activeNotes.forEach((n) => {
      if (getNoteScope(n) === 'semester') {
        const label = getNoteSubjectLabel(n);
        if (label) set.add(label);
      }
    });
    noteFiles.forEach((f) => {
      if (f.noteScope === 'semester') {
        const label = getFileSubjectLabel(f);
        if (label) set.add(label);
      }
    });
    return Array.from(set).sort();
  }, [activeNotes, noteFiles, subjects]);

  const otherSubjectSuggestions = useMemo(() => {
    const set = new Set<string>(subjects.map((s) => s.name));
    activeNotes.forEach((n) => {
      if (getNoteScope(n) === 'other') {
        const label = getNoteSubjectLabel(n);
        if (label) set.add(label);
      }
    });
    noteFiles.forEach((f) => {
      if (f.noteScope === 'other') {
        const label = getFileSubjectLabel(f);
        if (label) set.add(label);
      }
    });
    return Array.from(set).sort();
  }, [activeNotes, noteFiles, subjects]);

  const availableSubjectsForFilter = useMemo(() => {
    const set = new Set<string>();
    activeNotes.forEach((n) => {
      const scope = getNoteScope(n);
      if (scopeFilter !== 'all' && scope !== scopeFilter) return;
      if (scope === 'semester') {
        if (selectedYear !== 'All' && (n.academicYear || '') !== selectedYear) return;
        if (selectedSemester !== 'All' && (n.semester || '') !== selectedSemester) return;
      }
      set.add(getNoteSubjectLabel(n));
    });
    noteFiles.forEach((f) => {
      if (scopeFilter !== 'all' && f.noteScope !== scopeFilter) return;
      if (f.noteScope === 'semester') {
        if (selectedYear !== 'All' && (f.academicYear || '') !== selectedYear) return;
        if (selectedSemester !== 'All' && (f.semester || '') !== selectedSemester) return;
      }
      set.add(getFileSubjectLabel(f));
    });
    return Array.from(set).sort();
  }, [activeNotes, noteFiles, scopeFilter, selectedYear, selectedSemester, subjects]);

  const allTags = useMemo(
    () => ['All', ...Array.from(new Set(activeNotes.flatMap((n) => n.tags)))],
    [activeNotes]
  );

  const filteredNotes = useMemo(() => {
    if (contentFilter === 'files') return [];
    return activeNotes.filter((n) => {
      const scope = getNoteScope(n);
      const subj = getNoteSubjectLabel(n);

      if (scopeFilter !== 'all' && scope !== scopeFilter) return false;
      if (scopeFilter !== 'other') {
        if (selectedYear !== 'All' && (n.academicYear || '') !== selectedYear) return false;
        if (selectedSemester !== 'All' && (n.semester || '') !== selectedSemester) return false;
      }
      if (selectedSubjectFilter !== 'All' && subj !== selectedSubjectFilter) return false;
      if (selectedTag !== 'All' && !n.tags.includes(selectedTag)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          subj.toLowerCase().includes(q) ||
          (n.academicYear || '').toLowerCase().includes(q) ||
          (n.semester || '').toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [
    activeNotes,
    contentFilter,
    scopeFilter,
    selectedYear,
    selectedSemester,
    selectedSubjectFilter,
    selectedTag,
    searchQuery,
    subjects,
  ]);

  const filteredFiles = useMemo(() => {
    if (contentFilter === 'notes') return [];
    return noteFiles
      .filter((f) => {
        const subj = getFileSubjectLabel(f);
        if (scopeFilter !== 'all' && f.noteScope !== scopeFilter) return false;
        if (scopeFilter !== 'other') {
          if (selectedYear !== 'All' && (f.academicYear || '') !== selectedYear) return false;
          if (selectedSemester !== 'All' && (f.semester || '') !== selectedSemester) return false;
        }
        if (selectedSubjectFilter !== 'All' && subj !== selectedSubjectFilter) return false;
        if (selectedTag !== 'All') {
          const matchesTag = f.tags?.includes(selectedTag) || subj === selectedTag;
          if (!matchesTag) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            f.name.toLowerCase().includes(q) ||
            subj.toLowerCase().includes(q) ||
            f.category.toLowerCase().includes(q) ||
            (f.academicYear || '').toLowerCase().includes(q) ||
            (f.semester || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [
    noteFiles,
    contentFilter,
    scopeFilter,
    selectedYear,
    selectedSemester,
    selectedSubjectFilter,
    selectedTag,
    searchQuery,
  ]);

  const pinnedNotes = filteredNotes.filter((n) => n.pinned);
  const otherNotes = filteredNotes.filter((n) => !n.pinned);

  // Grouped folders view (combines Notes + PDFs/Files under Year · Sem · Subject OR Other · Subject)
  const groupedSections = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; scope: NoteScope; notes: Note[]; files: NoteAttachment[] }
    >();

    filteredNotes.forEach((note) => {
      const scope = getNoteScope(note);
      const label = getNoteLocationLabel(note);
      const existing = groups.get(label);
      if (existing) {
        existing.notes.push(note);
      } else {
        groups.set(label, { label, scope, notes: [note], files: [] });
      }
    });

    filteredFiles.forEach((file) => {
      const label = getAttachmentLocationLabel(file);
      const existing = groups.get(label);
      if (existing) {
        existing.files.push(file);
      } else {
        groups.set(label, { label, scope: file.noteScope, notes: [], files: [file] });
      }
    });

    return Array.from(groups.values()).sort((a, b) => {
      if (a.scope !== b.scope) return a.scope === 'semester' ? -1 : 1;
      return a.label.localeCompare(b.label);
    });
  }, [filteredNotes, filteredFiles, subjects]);

  const handleScopeChange = (nextScope: 'all' | NoteScope) => {
    setScopeFilter(nextScope);
    setSelectedSubjectFilter('All');
    if (nextScope === 'other') {
      setSelectedYear('All');
      setSelectedSemester('All');
    }
  };

  const openAddModalWithContext = () => {
    const defaultScope: NoteScope = scopeFilter === 'other' ? 'other' : 'semester';
    setNewScope(defaultScope);
    setNewYear(selectedYear !== 'All' ? selectedYear : 'Year 1');
    setNewCustomYear('');
    setNewSemester(selectedSemester !== 'All' ? selectedSemester : 'Sem 1');
    setNewSubjectName(selectedSubjectFilter !== 'All' ? selectedSubjectFilter : '');
    setNewNoteFiles([]);
    setIsAddOpen(true);
  };

  const openUploadModalWithContext = (linkedNoteId = '') => {
    const defaultScope: NoteScope = scopeFilter === 'other' ? 'other' : 'semester';
    setUploadScope(defaultScope);
    setUploadYear(selectedYear !== 'All' ? selectedYear : 'Year 1');
    setUploadCustomYear('');
    setUploadSemester(selectedSemester !== 'All' ? selectedSemester : 'Sem 1');
    setUploadSubjectName(selectedSubjectFilter !== 'All' ? selectedSubjectFilter : '');
    setUploadLinkedNoteId(linkedNoteId);
    setQueuedFiles([]);
    setUploadError(null);
    setIsUploadOpen(true);
  };

  const togglePin = async (e: React.MouseEvent, note: Note) => {
    e.stopPropagation();
    await db.notes.update(note.id, { pinned: !note.pinned });
  };

  const handleOpenNote = (note: Note) => {
    const scope = getNoteScope(note);
    setActiveNote(note);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditScope(scope);
    setEditYear(note.academicYear || 'Year 1');
    setEditSemester(note.semester || 'Sem 1');
    setEditSubjectName(getNoteSubjectLabel(note));
    setEditTags(note.tags.join(', '));
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (!activeNote) return;
    const cleanedSubject =
      editSubjectName.trim() ||
      (editScope === 'semester' ? 'General Subject' : 'Other / Self-Study');
    const parsedTags = editTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const matchedSubject = subjects.find(
      (s) => s.name.toLowerCase() === cleanedSubject.toLowerCase()
    );

    const updates: Partial<Note> = {
      title: editTitle.trim() || activeNote.title,
      content: editContent,
      noteScope: editScope,
      academicYear: editScope === 'semester' ? editYear.trim() || 'Year 1' : undefined,
      semester: editScope === 'semester' ? editSemester.trim() || 'Sem 1' : undefined,
      subjectName: cleanedSubject,
      linkedSubjectId: matchedSubject?.id,
      tags: parsedTags,
      updatedAt: new Date().toISOString(),
    };

    await db.notes.update(activeNote.id, updates);

    // Keep files attached directly to this note synced with its new Year/Sem/Subject
    const attached = await db.noteFiles.where('noteId').equals(activeNote.id).toArray();
    if (attached.length > 0) {
      await Promise.all(
        attached.map((f) =>
          db.noteFiles.update(f.id, {
            noteScope: editScope,
            academicYear: updates.academicYear,
            semester: updates.semester,
            subjectName: cleanedSubject,
          })
        )
      );
    }

    setActiveNote({
      ...activeNote,
      ...updates,
    });
    setIsEditing(false);
  };

  const handleAddMindmapNode = async () => {
    if (!activeNote || !newNodeLabel.trim()) return;
    const existingNodes = activeNote.mindmapData?.nodes || [
      { id: '1', label: activeNote.title, color: '#6366f1' },
    ];
    const colors = ['#6366f1', '#10b981', '#38bdf8', '#f59e0b', '#ec4899'];
    const nextNode = {
      id: `node-${Date.now()}`,
      label: newNodeLabel.trim(),
      parentId: newNodeParentId || '1',
      color: colors[existingNodes.length % colors.length],
    };
    const updatedMindmap = { nodes: [...existingNodes, nextNode] };
    await db.notes.update(activeNote.id, { mindmapData: updatedMindmap });
    setActiveNote({ ...activeNote, mindmapData: updatedMindmap });
    setNewNodeLabel('');
  };

  const toggleChecklistLine = async (lineIdx: number) => {
    if (!activeNote) return;
    const lines = activeNote.content.split('\n');
    const line = lines[lineIdx];
    if (line.includes('- [ ]')) {
      lines[lineIdx] = line.replace('- [ ]', '- [x]');
    } else if (line.includes('- [x]')) {
      lines[lineIdx] = line.replace('- [x]', '- [ ]');
    }
    const updatedContent = lines.join('\n');
    await db.notes.update(activeNote.id, { content: updatedContent });
    setActiveNote({ ...activeNote, content: updatedContent });
    setEditContent(updatedContent);
  };

  const handleWikiLinkClick = (linkedTitle: string) => {
    const target = notes.find((n) =>
      n.title.toLowerCase().includes(linkedTitle.toLowerCase())
    );
    if (target) {
      handleOpenNote(target);
    }
  };

  const saveFilesToDb = async (
    filesToStore: File[],
    meta: {
      noteId?: string;
      noteScope: NoteScope;
      academicYear?: string;
      semester?: string;
      subjectName: string;
    }
  ) => {
    const now = Date.now();
    const records: NoteAttachment[] = filesToStore.map((file, idx) => ({
      id: `file-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      noteId: meta.noteId || undefined,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      category: detectFileCategory(file),
      blob: file,
      noteScope: meta.noteScope,
      academicYear: meta.noteScope === 'semester' ? meta.academicYear : undefined,
      semester: meta.noteScope === 'semester' ? meta.semester : undefined,
      subjectName: meta.subjectName,
      createdAt: new Date().toISOString(),
    }));
    await db.noteFiles.bulkAdd(records);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const finalYear =
      newScope === 'semester'
        ? (newYear === '__custom__' ? newCustomYear.trim() : newYear) || 'Year 1'
        : undefined;
    const finalSemester = newScope === 'semester' ? newSemester || 'Sem 1' : undefined;
    const finalSubject =
      newSubjectName.trim() ||
      (newScope === 'semester' ? 'General Subject' : 'Other / Self-Study');
    const matchedSubject = subjects.find(
      (s) => s.name.toLowerCase() === finalSubject.toLowerCase()
    );

    const parsedTags = newTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const mindmapNodes =
      newType === 'mindmap'
        ? [
            { id: '1', label: newTitle.trim(), color: '#6366f1' },
            { id: '2', label: 'Core Concepts', parentId: '1', color: '#38bdf8' },
            { id: '3', label: 'Examples & Practice', parentId: '1', color: '#10b981' },
            { id: '4', label: 'Exam / Key Takeaways', parentId: '1', color: '#f59e0b' },
          ]
        : undefined;

    const newNoteId = `note-${Date.now()}`;
    await db.notes.add({
      id: newNoteId,
      title: newTitle.trim(),
      content:
        newContent.trim() ||
        `# ${newTitle.trim()}\n\n- [ ] Review key definitions\n- [ ] Practice sample problems\n`,
      type: newType,
      noteScope: newScope,
      academicYear: finalYear,
      semester: finalSemester,
      subjectName: finalSubject,
      tags: parsedTags.length > 0 ? parsedTags : [finalSubject],
      pinned: false,
      archived: false,
      linkedSubjectId: matchedSubject?.id,
      coverColor: newType === 'mindmap' ? '#ffffff' : '#0f172a',
      mindmapData: mindmapNodes ? { nodes: mindmapNodes } : undefined,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    if (newNoteFiles.length > 0) {
      await saveFilesToDb(newNoteFiles, {
        noteId: newNoteId,
        noteScope: newScope,
        academicYear: finalYear,
        semester: finalSemester,
        subjectName: finalSubject,
      });
    }

    setNewTitle('');
    setNewContent('');
    setNewSubjectName('');
    setNewTags('');
    setNewNoteFiles([]);
    setIsAddOpen(false);
  };

  const handleUploadFilesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queuedFiles.length === 0) {
      setUploadError('Please select or drop at least one PDF or file to store.');
      return;
    }

    setIsSavingFiles(true);
    setUploadError(null);
    try {
      const finalYear =
        uploadScope === 'semester'
          ? (uploadYear === '__custom__' ? uploadCustomYear.trim() : uploadYear) || 'Year 1'
          : undefined;
      const finalSemester = uploadScope === 'semester' ? uploadSemester || 'Sem 1' : undefined;
      const finalSubject =
        uploadSubjectName.trim() ||
        (uploadScope === 'semester' ? 'General Subject' : 'Other / Self-Study');

      await saveFilesToDb(queuedFiles, {
        noteId: uploadLinkedNoteId || undefined,
        noteScope: uploadScope,
        academicYear: finalYear,
        semester: finalSemester,
        subjectName: finalSubject,
      });

      setQueuedFiles([]);
      setUploadSubjectName('');
      setUploadLinkedNoteId('');
      setIsUploadOpen(false);
    } catch (err) {
      console.error('Failed to store files:', err);
      setUploadError('Could not save files to local storage. Try a smaller file.');
    } finally {
      setIsSavingFiles(false);
    }
  };

  const handleAttachToActiveNote = async (files: FileList | null) => {
    if (!activeNote || !files || files.length === 0) return;
    const scope = getNoteScope(activeNote);
    await saveFilesToDb(Array.from(files), {
      noteId: activeNote.id,
      noteScope: scope,
      academicYear: scope === 'semester' ? activeNote.academicYear || 'Year 1' : undefined,
      semester: scope === 'semester' ? activeNote.semester || 'Sem 1' : undefined,
      subjectName: getNoteSubjectLabel(activeNote),
    });
  };

  const deleteNote = async (id: string) => {
    const attached = await db.noteFiles.where('noteId').equals(id).primaryKeys();
    if (attached.length > 0) {
      await db.noteFiles.bulkDelete(attached);
    }
    await db.notes.delete(id);
    if (activeNote?.id === id) setActiveNote(null);
  };

  const deleteStoredFile = async (id: string) => {
    await db.noteFiles.delete(id);
    if (previewFile?.id === id) setPreviewFile(null);
  };

  const updateStoredFile = async (id: string, updates: Partial<NoteAttachment>) => {
    await db.noteFiles.update(id, updates);
    if (previewFile?.id === id) {
      setPreviewFile({ ...previewFile, ...updates });
    }
  };

  const addQueuedFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;
    setQueuedFiles((prev) => [...prev, ...list]);
    setUploadError(null);
  };

  const renderFileCard = (file: NoteAttachment) => {
    const locationLabel = getAttachmentLocationLabel(file);
    const linkedNote = file.noteId ? activeNotes.find((n) => n.id === file.noteId) : undefined;
    const ext = file.name.split('.').pop()?.toUpperCase() || file.category.toUpperCase();

    const badgeStyle =
      file.category === 'pdf'
        ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
        : file.category === 'image'
        ? 'bg-sky-500/15 text-sky-400 border-sky-500/30'
        : file.category === 'document'
        ? 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30'
        : 'bg-slate-800 text-slate-300 border-slate-700';

    return (
      <div
        key={file.id}
        onClick={() => setPreviewFile(file)}
        className="group flex flex-col justify-between p-4 rounded-[12px] bg-[#0f172a] border border-white/[0.08] hover:border-indigo-500/40 transition duration-150 cursor-pointer shadow-sm"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className={`p-2 rounded-lg border shrink-0 ${badgeStyle}`}>
                {file.category === 'image' ? (
                  <ImageIcon className="w-4 h-4" />
                ) : file.category === 'pdf' ? (
                  <FileText className="w-4 h-4" />
                ) : (
                  <FileIcon className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                  {ext} · {formatFileSize(file.size)}
                </div>
                <div
                  className={`text-[11px] font-mono truncate ${
                    file.noteScope === 'semester' ? 'text-emerald-400' : 'text-indigo-400'
                  }`}
                >
                  {locationLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerBlobDownload(file.blob, file.name);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition"
                title="Download file"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteStoredFile(file.id);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition"
                title="Delete stored file"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <h3 className="text-xs sm:text-sm font-bold text-slate-100 group-hover:text-indigo-300 transition leading-snug line-clamp-2 break-all">
            {file.name}
          </h3>

          {linkedNote && (
            <div className="flex items-center gap-1 text-[11px] text-slate-400 truncate">
              <Paperclip className="w-3 h-3 shrink-0 text-indigo-400" />
              <span className="truncate">Attached to: {linkedNote.title}</span>
            </div>
          )}
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1 text-indigo-400 font-semibold">
            <Eye className="w-3 h-3" />
            <span>{file.category === 'pdf' ? 'Read PDF' : 'Open File'}</span>
          </span>
          <span className="font-mono">{file.createdAt.slice(0, 10)}</span>
        </div>
      </div>
    );
  };

  const renderNoteCard = (note: Note) => {
    const isWhiteCard = note.type === 'mindmap';
    const scope = getNoteScope(note);
    const locationLabel = getNoteLocationLabel(note);
    const attachedCount = filesByNoteId.get(note.id)?.length || 0;

    if (isWhiteCard) {
      return (
        <div
          key={note.id}
          onClick={() => handleOpenNote(note)}
          className="group flex flex-col justify-between p-5 rounded-[12px] bg-white text-slate-900 border border-slate-200 hover:shadow-xl hover:scale-[1.01] transition duration-150 cursor-pointer relative overflow-hidden"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 min-w-0">
                <Network className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">{locationLabel}</span>
              </div>

              <button
                onClick={(e) => togglePin(e, note)}
                className={`p-1 rounded text-slate-400 hover:text-amber-500 transition shrink-0 ${
                  note.pinned ? 'text-amber-500' : ''
                }`}
              >
                <Pin className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>

            <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-indigo-600 transition leading-snug">
              {note.title}
            </h3>

            <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
              {note.content.replace(/#|\*|`|\[\[|\]\]/g, '')}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate font-medium text-slate-700 flex items-center gap-1.5">
              <span>{scope === 'semester' ? 'Semester Mind Map' : 'Mind Map'}</span>
              {attachedCount > 0 && (
                <span className="inline-flex items-center gap-0.5 text-indigo-600 font-semibold">
                  <Paperclip className="w-3 h-3" />
                  {attachedCount}
                </span>
              )}
            </span>
            <span className="font-mono shrink-0">{note.updatedAt.slice(0, 10)}</span>
          </div>
        </div>
      );
    }

    return (
      <div
        key={note.id}
        onClick={() => handleOpenNote(note)}
        className="group flex flex-col justify-between p-5 rounded-[12px] bg-[#0f172a] border border-white/[0.08] hover:border-indigo-500/40 transition duration-150 cursor-pointer shadow-sm relative overflow-hidden"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div
              className={`flex items-center gap-1.5 text-xs font-medium min-w-0 ${
                scope === 'semester' ? 'text-emerald-400' : 'text-indigo-400'
              }`}
            >
              {scope === 'semester' ? (
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="font-mono text-[11px] truncate">{locationLabel}</span>
            </div>

            <button
              onClick={(e) => togglePin(e, note)}
              className={`p-1 rounded text-slate-500 hover:text-amber-400 transition shrink-0 ${
                note.pinned ? 'text-amber-400' : ''
              }`}
            >
              <Pin className="w-3.5 h-3.5 fill-current" />
            </button>
          </div>

          <h3 className="text-sm font-bold text-slate-100 group-hover:text-indigo-300 transition leading-snug">
            {note.title}
          </h3>

          <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed font-sans">
            {note.content.replace(/#|\*|`|\[\[|\]\]/g, '')}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="truncate flex items-center gap-2">
            <span className="truncate">{note.tags.join(' · ') || 'Markdown Note'}</span>
            {attachedCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-indigo-400 font-semibold shrink-0">
                <Paperclip className="w-3 h-3" />
                {attachedCount}
              </span>
            )}
          </span>
          <span className="font-mono shrink-0">{note.updatedAt.slice(0, 10)}</span>
        </div>
      </div>
    );
  };

  const activeNoteAttachments = activeNote ? filesByNoteId.get(activeNote.id) || [] : [];
  const hasAnyItems = filteredNotes.length > 0 || filteredFiles.length > 0;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0f172a] border border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-100">Notes, Mind Maps & PDF Vault</h1>
            <p className="text-xs text-slate-400">
              Organized by Year · Semester · Subject, plus Other Subjects & offline PDF/file storage
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, PDFs, sem..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={() => openUploadModalWithContext()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/30 rounded-lg transition whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload PDF / File</span>
          </button>

          <button
            onClick={openAddModalWithContext}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow-sm transition whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Note / Map</span>
          </button>

          <button
            onClick={() => resetNotesSection()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-950/50 border border-rose-500/30 rounded-lg hover:bg-rose-900/60 transition"
            title="Reset notes and checklists"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Scope Switcher + Content Type + Cascading Year / Sem / Subject Filters */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-white/[0.07] space-y-3.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Segmented Scope Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => handleScopeChange('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  scopeFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All ({activeNotes.length + noteFiles.length})
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('semester')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  scopeFilter === 'semester'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Semester ({semesterCount})</span>
              </button>
              <button
                type="button"
                onClick={() => handleScopeChange('other')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  scopeFilter === 'other'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Other Subjects ({otherCount})</span>
              </button>
            </div>

            {/* Notes vs Files Filter */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setContentFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  contentFilter === 'all'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Notes + Files
              </button>
              <button
                type="button"
                onClick={() => setContentFilter('notes')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  contentFilter === 'notes'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Notes ({activeNotes.length})
              </button>
              <button
                type="button"
                onClick={() => setContentFilter('files')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                  contentFilter === 'files'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Paperclip className="w-3 h-3" />
                <span>PDFs & Files ({noteFiles.length})</span>
              </button>
            </div>
          </div>

          {/* Grid vs Grouped View Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 self-start">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grouped')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === 'grouped'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>By Folder</span>
            </button>
          </div>
        </div>

        {/* Academic Year / Semester / Subject Filter Selectors */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800/80">
          {scopeFilter !== 'other' && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">Year:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value);
                    setSelectedSubjectFilter('All');
                  }}
                  aria-label="Filter by Academic Year"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="All">All Years</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">Semester:</span>
                <select
                  value={selectedSemester}
                  onChange={(e) => {
                    setSelectedSemester(e.target.value);
                    setSelectedSubjectFilter('All');
                  }}
                  aria-label="Filter by Semester"
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="All">All Semesters</option>
                  {availableSemesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400">
              {scopeFilter === 'other' ? 'Other Subject:' : 'Subject:'}
            </span>
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              aria-label="Filter by Subject"
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 max-w-[220px]"
            >
              <option value="All">
                {scopeFilter === 'other' ? 'All Other Subjects' : 'All Subjects'}
              </option>
              {availableSubjectsForFilter.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {noteFiles.length > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  {noteFiles.length} {noteFiles.length === 1 ? 'file' : 'files'} ·{' '}
                  {formatFileSize(totalStorageBytes)} offline
                </span>
              </span>
            )}

            {(selectedYear !== 'All' ||
              selectedSemester !== 'All' ||
              selectedSubjectFilter !== 'All' ||
              selectedTag !== 'All' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSelectedYear('All');
                  setSelectedSemester('All');
                  setSelectedSubjectFilter('All');
                  setSelectedTag('All');
                  setSearchQuery('');
                }}
                className="text-xs font-semibold text-indigo-400 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter Tag Bar */}
      {allTags.length > 1 && contentFilter !== 'files' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setSelectedTag(tag)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition border ${
                selectedTag === tag
                  ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm font-semibold'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Main Content Area: Empty State, By Folder, or Cards Grid */}
      {!hasAnyItems ? (
        <div className="p-10 text-center space-y-3 border border-dashed border-slate-700 rounded-2xl bg-[#0f172a]">
          <FileText className="w-8 h-8 text-slate-500 mx-auto" />
          <div className="text-sm font-bold text-slate-200">
            {contentFilter === 'files'
              ? 'No PDFs or files stored in this view yet'
              : 'No notes or files found in this view'}
          </div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {contentFilter === 'files'
              ? 'Upload lecture PDFs, syllabus documents, lab sheets, or photos of handwritten notes—stored privately offline by Year, Semester, and Subject.'
              : scopeFilter === 'semester'
              ? 'Store your college notes and PDFs by Year, Semester, and Subject so exam revision stays organized.'
              : scopeFilter === 'other'
              ? 'Store notes and PDFs for subjects outside your semester syllabus like AI Bootcamp, side projects, or interview prep.'
              : 'No notes or files match your current filters. Clear filters, upload a PDF, or create a new note.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => openUploadModalWithContext()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/70 border border-emerald-500/30 rounded-lg transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload PDF / File</span>
            </button>
            <button
              type="button"
              onClick={openAddModalWithContext}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New Note</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'grouped' ? (
        <div className="space-y-6">
          {groupedSections.map((group) => (
            <div key={group.label} className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                  {group.scope === 'semester' ? (
                    <GraduationCap className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <FolderOpen className="w-4 h-4 text-indigo-400" />
                  )}
                  <span>{group.label}</span>
                  <span className="text-[11px] font-mono text-slate-400 font-normal">
                    · {group.notes.length} {group.notes.length === 1 ? 'note' : 'notes'}
                    {group.files.length > 0
                      ? ` · ${group.files.length} ${group.files.length === 1 ? 'file' : 'files'}`
                      : ''}
                  </span>
                </div>
              </div>

              {group.files.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {group.files.map(renderFileCard)}
                </div>
              )}

              {group.notes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {group.notes.map(renderNoteCard)}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Stored PDFs & Files Shelf */}
          {filteredFiles.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Stored PDFs & Files ({filteredFiles.length})</span>
                </div>
                <button
                  type="button"
                  onClick={() => openUploadModalWithContext()}
                  className="text-xs font-semibold text-indigo-400 hover:underline"
                >
                  + Add more files
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredFiles.map(renderFileCard)}
              </div>
            </div>
          )}

          {/* Pinned Notes Section */}
          {pinnedNotes.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                <Pin className="w-3.5 h-3.5 fill-current" />
                <span>Pinned Knowledge Cards</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </div>
          )}

          {/* Other Notes Grid */}
          {otherNotes.length > 0 && (
            <div className="space-y-3">
              {(pinnedNotes.length > 0 || filteredFiles.length > 0) && (
                <div className="text-xs font-semibold text-slate-400">
                  Notes ({otherNotes.length})
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {otherNotes.map(renderNoteCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Note View & Interactive Mind-Map / Markdown Drawer */}
      {activeNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-[#0f172a] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-800 bg-slate-950/90">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {activeNote.type === 'mindmap' ? (
                  <Network className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded px-2.5 py-1 text-sm font-bold text-slate-100 focus:outline-none focus:border-indigo-500"
                    />
                  ) : (
                    <>
                      <h2 className="text-base font-bold text-slate-100 truncate">
                        {activeNote.title}
                      </h2>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {getNoteLocationLabel(activeNote)}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={noteDrawerAttachRef}
                  type="file"
                  multiple
                  accept={ACCEPTED_FILE_TYPES}
                  className="hidden"
                  onChange={(e) => {
                    handleAttachToActiveNote(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => noteDrawerAttachRef.current?.click()}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-lg"
                  title="Attach PDF or file to this note"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Attach PDF / File</span>
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([activeNote.content], { type: 'text/markdown' });
                    triggerBlobDownload(
                      blob,
                      `${activeNote.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`
                    );
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg"
                  title="Download Note as Markdown (.md)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Export .md</span>
                </button>
                {isEditing ? (
                  <button
                    onClick={handleSaveEdit}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
                  >
                    Save Changes
                  </button>
                ) : (
                  <button
                    onClick={() => setIsEditing(true)}
                    className="px-3.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg"
                  >
                    Edit Note
                  </button>
                )}
                <button
                  onClick={() => deleteNote(activeNote.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-400"
                  title="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveNote(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Edit Metadata Bar (Year / Sem / Subject / Other) */}
            {isEditing && (
              <div className="px-6 py-3 border-b border-slate-800 bg-slate-900/70 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setEditScope('semester')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                        editScope === 'semester'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Semester Subject
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditScope('other')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                        editScope === 'other'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Other Subject
                    </button>
                  </div>

                  {editScope === 'semester' && (
                    <>
                      <select
                        value={editYear}
                        onChange={(e) => setEditYear(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200"
                      >
                        {availableYears.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>

                      <select
                        value={editSemester}
                        onChange={(e) => setEditSemester(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200"
                      >
                        {availableSemesters.map((sem) => (
                          <option key={sem} value={sem}>
                            {sem}
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  <input
                    type="text"
                    value={editSubjectName}
                    onChange={(e) => setEditSubjectName(e.target.value)}
                    list={editScope === 'semester' ? 'sem-subjects-list' : 'other-subjects-list'}
                    placeholder={
                      editScope === 'semester'
                        ? 'Subject (e.g., DBMS, OS, Networks)'
                        : 'Other subject (e.g., AI Bootcamp, DSA)'
                    }
                    className="flex-1 min-w-[160px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />

                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="Tags (comma-separated)"
                    className="w-44 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            )}

            {/* Note Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {/* Attached PDFs & Files Section inside the Note */}
              {activeNoteAttachments.length > 0 && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Attached PDFs & Files ({activeNoteAttachments.length})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => noteDrawerAttachRef.current?.click()}
                      className="text-[11px] font-semibold text-indigo-400 hover:underline"
                    >
                      + Attach more
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeNoteAttachments.map((file) => (
                      <div
                        key={file.id}
                        onClick={() => setPreviewFile(file)}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-indigo-500/40 cursor-pointer transition"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {file.category === 'pdf' ? (
                            <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                          ) : file.category === 'image' ? (
                            <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" />
                          ) : (
                            <FileIcon className="w-4 h-4 text-indigo-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {file.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {formatFileSize(file.size)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerBlobDownload(file.blob, file.name);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-indigo-300"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteStoredFile(file.id);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-rose-400"
                            title="Remove attachment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mind Map Node Tree Visualizer & Builder */}
              {activeNote.type === 'mindmap' && (
                <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                      <GitBranch className="w-4 h-4" />
                      <span>Mind Map Node Tree Architecture</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {activeNote.mindmapData?.nodes.length || 0} connected nodes
                    </span>
                  </div>

                  {/* Hierarchical Tree View */}
                  <div className="space-y-3 pt-1">
                    {(activeNote.mindmapData?.nodes || [])
                      .filter((n) => !n.parentId)
                      .map((rootNode) => (
                        <div key={rootNode.id} className="space-y-2">
                          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-200 text-xs font-bold">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
                            <span>{rootNode.label}</span>
                          </div>

                          <div className="pl-6 border-l-2 border-slate-800 space-y-2 ml-3">
                            {(activeNote.mindmapData?.nodes || [])
                              .filter((child) => child.parentId === rootNode.id)
                              .map((child) => (
                                <div key={child.id} className="space-y-1.5">
                                  <div
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold"
                                    style={{
                                      backgroundColor: `${child.color || '#10b981'}15`,
                                      borderColor: `${child.color || '#10b981'}40`,
                                      color: child.color || '#34d399',
                                    }}
                                  >
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{ backgroundColor: child.color || '#34d399' }}
                                    />
                                    <span>{child.label}</span>
                                  </div>

                                  {/* Grandchildren */}
                                  <div className="pl-6 border-l border-slate-800/80 flex flex-wrap gap-2 ml-2">
                                    {(activeNote.mindmapData?.nodes || [])
                                      .filter((gc) => gc.parentId === child.id)
                                      .map((gc) => (
                                        <div
                                          key={gc.id}
                                          className="px-2.5 py-1 rounded-md bg-slate-900 border border-slate-700 text-[11px] text-slate-300"
                                        >
                                          {gc.label}
                                        </div>
                                      ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      ))}
                  </div>

                  {/* Add Node Controls */}
                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2">
                    <select
                      value={newNodeParentId}
                      onChange={(e) => setNewNodeParentId(e.target.value)}
                      className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-300"
                    >
                      {(activeNote.mindmapData?.nodes || []).map((n) => (
                        <option key={n.id} value={n.id}>
                          Parent: {n.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newNodeLabel}
                      onChange={(e) => setNewNodeLabel(e.target.value)}
                      placeholder="New child concept node..."
                      className="flex-1 min-w-[160px] bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      onClick={handleAddMindmapNode}
                      className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg"
                    >
                      + Add Node
                    </button>
                  </div>
                </div>
              )}

              {/* Editor or Interactive Markdown Renderer */}
              {isEditing ? (
                <textarea
                  rows={15}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500 leading-relaxed custom-scrollbar"
                />
              ) : (
                <div className="space-y-2 text-xs text-slate-300 leading-relaxed font-sans">
                  {activeNote.content.split('\n').map((line, idx) => {
                    if (line.startsWith('# ')) {
                      return (
                        <h2
                          key={idx}
                          className="text-lg font-extrabold text-slate-900 dark:text-white pt-2"
                        >
                          {line.replace('# ', '')}
                        </h2>
                      );
                    }
                    if (line.startsWith('### ')) {
                      return (
                        <h3 key={idx} className="text-sm font-bold text-indigo-300 pt-3">
                          {line.replace('### ', '')}
                        </h3>
                      );
                    }
                    if (line.includes('- [ ]') || line.includes('- [x]')) {
                      const checked = line.includes('- [x]');
                      const label = line.replace(/- \[[ x]\]\s*/, '');
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleChecklistLine(idx)}
                          className="flex items-center gap-2.5 py-1 px-2 rounded-lg hover:bg-slate-900 cursor-pointer"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span className={checked ? 'line-through text-slate-500' : 'text-slate-200'}>
                            {label}
                          </span>
                        </div>
                      );
                    }
                    if (line.includes('[[') && line.includes(']]')) {
                      const parts = line.split(/(\[\[.*?\]\])/g);
                      return (
                        <p key={idx} className="py-0.5">
                          {parts.map((part, pIdx) => {
                            if (part.startsWith('[[') && part.endsWith(']]')) {
                              const linkName = part.slice(2, -2);
                              return (
                                <button
                                  key={pIdx}
                                  onClick={() => handleWikiLinkClick(linkName)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded bg-indigo-950/80 border border-indigo-500/40 text-indigo-300 hover:text-white font-medium"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>{linkName}</span>
                                </button>
                              );
                            }
                            return <span key={pIdx}>{part}</span>;
                          })}
                        </p>
                      );
                    }
                    return (
                      <p key={idx} className="font-mono text-xs text-slate-300 whitespace-pre-wrap">
                        {line}
                      </p>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Autocomplete Datalists for Semester & Non-Semester Subjects */}
      <datalist id="sem-subjects-list">
        {semesterSubjectSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
        <option value="Data Structures & Algorithms" />
        <option value="Operating Systems" />
        <option value="Database Management Systems (DBMS)" />
        <option value="Computer Networks" />
        <option value="Machine Learning" />
        <option value="Discrete Mathematics" />
        <option value="Software Engineering" />
      </datalist>

      <datalist id="other-subjects-list">
        {otherSubjectSuggestions.map((s) => (
          <option key={s} value={s} />
        ))}
        <option value="AI & Deep Learning" />
        <option value="Interview Prep & System Design" />
        <option value="Side Projects" />
        <option value="Personal Research" />
      </datalist>

      {/* Upload PDF / File Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-400" />
                <h3 className="text-base font-bold text-slate-100">Store PDFs & Study Files</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadFilesSubmit} className="mt-4 space-y-3.5">
              {/* Scope Selector */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Where should these files be stored?
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setUploadScope('semester')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                      uploadScope === 'semester'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Semester Subject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadScope('other')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                      uploadScope === 'other'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Other (Non-Semester)</span>
                  </button>
                </div>
              </div>

              {/* Conditional Year & Semester */}
              {uploadScope === 'semester' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Academic Year</label>
                    <select
                      value={uploadYear}
                      onChange={(e) => setUploadYear(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      {availableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Year...</option>
                    </select>
                    {uploadYear === '__custom__' && (
                      <input
                        type="text"
                        required
                        value={uploadCustomYear}
                        onChange={(e) => setUploadCustomYear(e.target.value)}
                        placeholder="e.g., Year 5 or 2026-27"
                        className="mt-1.5 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Semester</label>
                    <select
                      value={uploadSemester}
                      onChange={(e) => setUploadSemester(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      {availableSemesters.map((sem) => (
                        <option key={sem} value={sem}>
                          {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Subject + Optional Linked Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">
                    {uploadScope === 'semester'
                      ? 'Semester Subject Name'
                      : 'Other Subject / Topic'}
                  </label>
                  <input
                    type="text"
                    required
                    list={uploadScope === 'semester' ? 'sem-subjects-list' : 'other-subjects-list'}
                    value={uploadSubjectName}
                    onChange={(e) => setUploadSubjectName(e.target.value)}
                    placeholder={
                      uploadScope === 'semester'
                        ? 'e.g., DBMS, Operating Systems'
                        : 'e.g., AI Papers, DSA Sheets'
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">
                    Attach to Note (Optional)
                  </label>
                  <select
                    value={uploadLinkedNoteId}
                    onChange={(e) => setUploadLinkedNoteId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Standalone Subject File</option>
                    {activeNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Drag & Drop File Zone */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ACCEPTED_FILE_TYPES}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addQueuedFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    if (e.dataTransfer.files) addQueuedFiles(e.dataTransfer.files);
                  }}
                  className={`p-6 rounded-xl border-2 border-dashed text-center cursor-pointer transition space-y-2 ${
                    isDragging
                      ? 'border-indigo-400 bg-indigo-950/40'
                      : 'border-slate-700 bg-slate-950/70 hover:border-indigo-500/60'
                  }`}
                >
                  <Upload className="w-7 h-7 text-indigo-400 mx-auto" />
                  <div className="text-xs font-semibold text-slate-200">
                    Click to pick PDFs, slides, docs, or images — or drag &amp; drop here
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Stored offline on your device in IndexedDB · Supports PDF, PNG/JPG, DOCX, PPTX, TXT, MD, ZIP
                  </div>
                </div>
              </div>

              {/* Queued Files List */}
              {queuedFiles.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
                  {queuedFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-slate-200 truncate">{file.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono text-slate-400">
                          {formatFileSize(file.size)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {uploadError && (
                <div className="text-xs text-rose-400 font-medium">{uploadError}</div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingFiles || queuedFiles.length === 0}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition"
                >
                  {isSavingFiles
                    ? 'Saving...'
                    : `Save ${queuedFiles.length || ''} ${
                        queuedFiles.length === 1 ? 'File' : 'Files'
                      } Offline`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Note Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-[#0f172a] border border-slate-700 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100">Create New Note or Mind Map</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNote} className="mt-4 space-y-3.5">
              {/* Scope Selector: Semester vs Other Subject */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Where should this note be stored?
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setNewScope('semester')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                      newScope === 'semester'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Semester Subject</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewScope('other')}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                      newScope === 'other'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Other (Non-Semester)</span>
                  </button>
                </div>
              </div>

              {/* Conditional Academic Year & Semester fields */}
              {newScope === 'semester' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Academic Year</label>
                    <select
                      value={newYear}
                      onChange={(e) => setNewYear(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      {availableYears.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                      <option value="__custom__">+ Custom Year...</option>
                    </select>
                    {newYear === '__custom__' && (
                      <input
                        type="text"
                        required
                        value={newCustomYear}
                        onChange={(e) => setNewCustomYear(e.target.value)}
                        placeholder="e.g., Year 5 or 2026-27"
                        className="mt-1.5 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">Semester</label>
                    <select
                      value={newSemester}
                      onChange={(e) => setNewSemester(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      {availableSemesters.map((sem) => (
                        <option key={sem} value={sem}>
                          {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Subject Input + Card Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-300 block mb-1">
                    {newScope === 'semester'
                      ? 'Semester Subject Name'
                      : 'Other Subject / Topic Name'}
                  </label>
                  <input
                    type="text"
                    required
                    list={newScope === 'semester' ? 'sem-subjects-list' : 'other-subjects-list'}
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder={
                      newScope === 'semester'
                        ? 'e.g., Operating Systems, DBMS'
                        : 'e.g., AI Bootcamp, System Design'
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-300 block mb-1">Card Style &amp; Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as 'standard' | 'mindmap')}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="standard">Markdown Note</option>
                    <option value="mindmap">Mind Map Card (Node Tree)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">Note Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={
                    newScope === 'semester'
                      ? 'e.g., Unit 2: Process Scheduling & Deadlocks'
                      : 'e.g., KV Cache Optimization Notes'
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">
                  Tags (Optional, comma-separated)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="e.g., Unit 2, Midterm, Formulas"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-xs text-slate-300 block mb-1">
                  Markdown Content (Supports - [ ] checklists &amp; [[links]])
                </label>
                <textarea
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Write initial notes, - [ ] checklists, or [[Note Links]]..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Optional PDF / File Attachments right inside New Note */}
              <div>
                <label className="text-xs text-slate-300 block mb-1">
                  Attach PDFs or Files (Optional)
                </label>
                <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-dashed border-slate-700 hover:border-indigo-500 cursor-pointer text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-400" />
                    <span>
                      {newNoteFiles.length > 0
                        ? `${newNoteFiles.length} ${newNoteFiles.length === 1 ? 'file' : 'files'} attached`
                        : 'Select PDFs, slides, or images to attach...'}
                    </span>
                  </span>
                  <span className="text-[11px] text-indigo-400 font-semibold">Browse</span>
                  <input
                    type="file"
                    multiple
                    accept={ACCEPTED_FILE_TYPES}
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) {
                        setNewNoteFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {newNoteFiles.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {newNoteFiles.map((f, i) => (
                      <div
                        key={`${f.name}-${i}`}
                        className="flex items-center justify-between text-[11px] px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300"
                      >
                        <span className="truncate">{f.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setNewNoteFiles((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="text-slate-400 hover:text-rose-400 ml-2"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full-screen Inline PDF / Image / Text File Preview Modal */}
      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          availableYears={availableYears}
          availableSemesters={availableSemesters}
          onClose={() => setPreviewFile(null)}
          onDelete={deleteStoredFile}
          onUpdate={updateStoredFile}
        />
      )}
    </div>
  );
};
