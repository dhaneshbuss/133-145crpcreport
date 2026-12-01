import React from 'react';
import Link from 'next/link';
import { FolderTree, FileIcon } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DocumentsHubPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('evidence_files')
    .select(
      `
      id,
      case_id,
      original_file_name,
      mime_type,
      file_size_bytes,
      evidence_category,
      storage_path,
      created_at,
      case:cases(case_number, applicable_provision)
    `
    )
    .eq('is_deleted', false)
    .order('created_at', { ascending: false })
    .limit(100);

  const files = (data ?? []) as unknown as Array<{
    id: string;
    case_id: string;
    original_file_name: string;
    mime_type: string;
    file_size_bytes: number;
    evidence_category: string;
    storage_path: string;
    created_at: string;
    case?: { case_number: string; applicable_provision: string } | null;
  }>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          अभिलेख एवं साक्ष्य भण्डार / Document &amp; Evidence Repository
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          व्यवस्थित फोल्डर संरचना: जनपद → थाना → वर्ष → धारा → प्रकरण संख्या (District / PS / Year / Section / Case No.)
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3">फ़ाइल नाम / File</th>
              <th className="px-4 py-3">प्रकरण संख्या</th>
              <th className="px-4 py-3">श्रेणी / Category</th>
              <th className="px-4 py-3">फ़ोल्डर पथ / Folder Path</th>
              <th className="px-4 py-3">आकार / Size</th>
              <th className="px-4 py-3 text-right">प्रकरण खोलें</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {files.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  अभी तक कोई साक्ष्य अभिलेख अपलोड नहीं किया गया है।
                </td>
              </tr>
            ) : (
              files.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800 flex items-center gap-2">
                    <FileIcon className="w-4 h-4 text-[#0f2544] shrink-0" />
                    <span>{f.original_file_name}</span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#0f2544]">
                    {f.case?.case_number ?? '—'}
                  </td>
                  <td className="px-4 py-3">{f.evidence_category}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 flex items-center gap-1">
                    <FolderTree className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-xs">{f.storage_path}</span>
                  </td>
                  <td className="px-4 py-3">{Math.round(f.file_size_bytes / 1024)} KB</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/cases/${f.case_id}?tab=evidence`}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-[#0f2544] hover:text-white font-medium"
                    >
                      देखें / Manage
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
