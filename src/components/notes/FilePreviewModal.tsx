import React, { useEffect, useState } from 'react';
import { NoteAttachment, NoteScope } from '../../types';
import {
  formatFileSize,
  getAttachmentLocationLabel,
  isTextPreviewable,
  triggerBlobDownload,
} from '../../utils/fileHelpers';
import {
  X,
  Download,
  Trash2,
  FileText,
  Image as ImageIcon,
  File,
  Edit3,
  Check,
  GraduationCap,
  FolderOpen,
} from 'lucide-react';

interface FilePreviewModalProps {
  file: NoteAttachment;
  availableYears: string[];
  availableSemesters: string[];
  onClose: () => void;
  onDelete: (id: string) => Promise<void> | void;
  onUpdate: (id: string, updates: Partial<NoteAttachment>) => Promise<void> | void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  availableYears,
  availableSemesters,
  onClose,
  onDelete,
  onUpdate,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  const [editName, setEditName] = useState(file.name);
  const [editScope, setEditScope] = useState<NoteScope>(file.noteScope);
  const [editYear, setEditYear] = useState(file.academicYear || 'Year 1');
  const [editSemester, setEditSemester] = useState(file.semester || 'Sem 1');
  const [editSubject, setEditSubject] = useState(file.subjectName || '');

  const canPreviewText = isTextPreviewable(file);

  useEffect(() => {
    setEditName(file.name);
    setEditScope(file.noteScope);
    setEditYear(file.academicYear || 'Year 1');
    setEditSemester(file.semester || 'Sem 1');
    setEditSubject(file.subjectName || '');
    setIsEditingMeta(false);
  }, [file]);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;

    if (file.category === 'pdf' || file.category === 'image') {
      url = URL.createObjectURL(file.blob);
      setObjectUrl(url);
      setTextContent(null);
    } else if (canPreviewText && file.size <= 2 * 1024 * 1024) {
      setObjectUrl(null);
      file.blob
        .text()
        .then((txt) => {
          if (!cancelled) setTextContent(txt);
        })
        .catch(() => {
          if (!cancelled) setTextContent(null);
        });
    } else {
      setObjectUrl(null);
      setTextContent(null);
    }

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, canPreviewText]);

  const handleSaveMeta = async () => {
    const cleanedSubject =
      editSubject.trim() ||
      (editScope === 'semester' ? 'General Subject' : 'Other / Self-Study');
    await onUpdate(file.id, {
      name: editName.trim() || file.name,
      noteScope: editScope,
      academicYear: editScope === 'semester' ? editYear : undefined,
      semester: editScope === 'semester' ? editSemester : undefined,
      subjectName: cleanedSubject,
    });
    setIsEditingMeta(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-[#0f172a] border border-slate-700 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`p-2 rounded-xl border shrink-0 ${
                file.category === 'pdf'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                  : file.category === 'image'
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-400'
                  : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
              }`}
            >
              {file.category === 'image' ? (
                <ImageIcon className="w-4 h-4" />
              ) : file.category === 'pdf' ? (
                <FileText className="w-4 h-4" />
              ) : (
                <File className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                {file.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                <span className="truncate">{getAttachmentLocationLabel(file)}</span>
                <span>·</span>
                <span>{formatFileSize(file.size)}</span>
                <span>·</span>
                <span>{file.createdAt.slice(0, 10)}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => triggerBlobDownload(file.blob, file.name)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={() => setIsEditingMeta((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition"
              title="Rename or move to another Year / Semester / Subject"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Move / Rename</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await onDelete(file.id);
                onClose();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 transition"
              title="Delete stored file"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Rename / Reclassify Bar */}
        {isEditingMeta && (
          <div className="px-4 sm:px-6 py-3 border-b border-slate-800 bg-slate-900/80 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="File name"
                className="flex-1 min-w-[180px] bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
              />

              <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditScope('semester')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    editScope === 'semester'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <GraduationCap className="w-3 h-3" />
                  <span>Semester</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditScope('other')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                    editScope === 'other'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FolderOpen className="w-3 h-3" />
                  <span>Other</span>
                </button>
              </div>

              {editScope === 'semester' && (
                <>
                  <select
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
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
                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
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
                value={editSubject}
                onChange={(e) => setEditSubject(e.target.value)}
                list={editScope === 'semester' ? 'sem-subjects-list' : 'other-subjects-list'}
                placeholder={editScope === 'semester' ? 'Semester subject...' : 'Other subject...'}
                className="w-44 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />

              <button
                type="button"
                onClick={handleSaveMeta}
                className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>
        )}

        {/* Preview Canvas */}
        <div className="flex-1 overflow-auto bg-slate-950 flex flex-col">
          {file.category === 'pdf' && objectUrl ? (
            <div className="flex-1 flex flex-col min-h-[68vh]">
              <iframe
                src={objectUrl}
                title={file.name}
                className="w-full flex-1 min-h-[68vh] border-0 bg-white"
              />
              <div className="px-4 py-2 bg-slate-900/90 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Stored offline in your device IndexedDB vault.</span>
                <button
                  type="button"
                  onClick={() => triggerBlobDownload(file.blob, file.name)}
                  className="text-indigo-400 hover:underline font-semibold shrink-0"
                >
                  Download PDF copy
                </button>
              </div>
            </div>
          ) : file.category === 'image' && objectUrl ? (
            <div className="flex-1 flex items-center justify-center p-4 sm:p-8 min-h-[55vh]">
              <img
                src={objectUrl}
                alt={file.name}
                className="max-w-full max-h-[72vh] rounded-xl object-contain shadow-xl border border-slate-800"
              />
            </div>
          ) : textContent !== null ? (
            <div className="p-5 sm:p-6 overflow-auto max-h-[72vh]">
              <pre className="text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-900/70 border border-slate-800 rounded-xl p-4">
                {textContent}
              </pre>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 min-h-[42vh] space-y-4">
              <div className="p-4 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
                <File className="w-9 h-9" />
              </div>
              <div className="space-y-1 max-w-md">
                <h3 className="text-sm font-bold text-slate-100">{file.name}</h3>
                <p className="text-xs text-slate-400">
                  {file.mimeType || 'Binary document'} · {formatFileSize(file.size)} · Stored locally for offline access.
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  This file format cannot be previewed directly inside the browser. Download it anytime to open with your system app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerBlobDownload(file.blob, file.name)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition"
              >
                <Download className="w-4 h-4" />
                <span>Download {file.name}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
