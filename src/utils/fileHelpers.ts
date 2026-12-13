import { NoteAttachment, NoteFileCategory } from '../types';

export function detectFileCategory(file: { name: string; type?: string }): NoteFileCategory {
  const mime = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext)
  ) {
    return 'image';
  }
  if (
    mime.includes('word') ||
    mime.includes('presentation') ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('powerpoint') ||
    mime.startsWith('text/') ||
    ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'md', 'csv', 'rtf', 'odt', 'json', 'py', 'ts', 'tsx', 'js', 'sql'].includes(ext)
  ) {
    return 'document';
  }
  return 'other';
}

export function isTextPreviewable(file: { name: string; mimeType?: string }): boolean {
  const mime = (file.mimeType || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (mime.startsWith('text/') || mime === 'application/json') return true;
  return [
    'txt',
    'md',
    'markdown',
    'csv',
    'json',
    'py',
    'js',
    'ts',
    'tsx',
    'jsx',
    'html',
    'css',
    'sql',
    'yaml',
    'yml',
    'xml',
    'c',
    'cpp',
    'java',
    'sh',
  ].includes(ext);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getAttachmentLocationLabel(file: NoteAttachment): string {
  const subject = file.subjectName?.trim() || (file.noteScope === 'semester' ? 'General Subject' : 'Other / Self-Study');
  if (file.noteScope === 'semester') {
    return [file.academicYear, file.semester, subject].filter(Boolean).join(' · ');
  }
  return `Other · ${subject}`;
}
