'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileIcon, FolderTree, Trash2, Upload } from 'lucide-react';
import { EVIDENCE_CATEGORIES } from '@/lib/constants/legal';
import type { EvidenceFile } from '@/types/database';

interface EvidenceWithUrl extends EvidenceFile {
  signed_url?: string | null;
}

export function EvidenceManager({
  caseId,
  canUpload,
}: {
  caseId: string;
  canUpload: boolean;
}) {
  const [files, setFiles] = useState<EvidenceWithUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState('site_photo');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/cases/${caseId}/evidence`);
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('evidence_category', category);
      formData.append('description', description);

      const res = await fetch(`/api/cases/${caseId}/evidence`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed');
      } else {
        setSelectedFile(null);
        setDescription('');
        await loadFiles();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (fileId: string) => {
    const res = await fetch(`/api/cases/${caseId}/evidence/${fileId}`, { method: 'DELETE' });
    if (res.ok) {
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    }
  };

  return (
    <div className="space-y-5">
      {canUpload && (
        <form
          onSubmit={handleUpload}
          className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
        >
          <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
            <Upload className="w-4 h-4" /> साक्ष्य एवं अभिलेख अपलोड (Upload Evidence)
          </h3>
          <p className="text-[11px] text-slate-500">
            अनुमत प्रारूप: PDF, JPG, PNG, DOCX, MP4, WebM, MOV (अधिकतम 50 MB)। फ़ाइल स्वतः जनपद/थाना/वर्ष/धारा/प्रकरण संख्या फोल्डर में सुरक्षित होगी।
          </p>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {EVIDENCE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.labelHi} ({c.labelEn})
                </option>
              ))}
            </select>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="संक्षिप्त विवरण (Description)"
              className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="file"
              required
              accept=".pdf,.jpg,.jpeg,.png,.docx,.mp4,.webm,.mov"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#0f2544] file:text-white file:text-xs"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] disabled:opacity-50 text-white text-xs font-semibold"
            >
              {uploading ? 'Uploading...' : 'Upload Evidence File'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0f2544] mb-3">संलग्न साक्ष्य सूची ({files.length})</h3>
        {loading ? (
          <div className="text-xs text-slate-500 py-6 text-center">Loading evidence files...</div>
        ) : files.length === 0 ? (
          <div className="text-xs text-slate-500 py-6 text-center">कोई साक्ष्य अभिलेख अपलोड नहीं किया गया है।</div>
        ) : (
          <div className="space-y-2.5">
            {files.map((f) => (
              <div
                key={f.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 bg-slate-50"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <FileIcon className="w-5 h-5 text-[#0f2544] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{f.original_file_name}</div>
                    <div className="text-[11px] text-slate-600">
                      {f.evidence_category} • {Math.round(f.file_size_bytes / 1024)} KB
                      {f.description ? ` • ${f.description}` : ''}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1 truncate">
                      <FolderTree className="w-3 h-3 shrink-0" />
                      <span className="truncate">{f.storage_path}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {f.signed_url && (
                    <a
                      href={f.signed_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-medium hover:bg-slate-100"
                    >
                      <Download className="w-3.5 h-3.5" /> View / Download
                    </a>
                  )}
                  {canUpload && (
                    <button
                      type="button"
                      onClick={() => handleDelete(f.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
