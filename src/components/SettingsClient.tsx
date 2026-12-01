'use client';

import React, { useState } from 'react';
import { Building2, FileText, History, Plus, Settings as SettingsIcon } from 'lucide-react';
import type { AuditLog, District, PoliceStation, ReportTemplate } from '@/types/database';
import { usePortal } from './PortalContext';

export function SettingsClient({
  districts: initDistricts,
  stations: initStations,
  templates,
  auditLogs,
}: {
  districts: District[];
  stations: PoliceStation[];
  templates: ReportTemplate[];
  auditLogs: AuditLog[];
}) {
  const { profile, lang, setLang } = usePortal();
  const isAdmin = profile?.role === 'admin';

  const [districts, setDistricts] = useState(initDistricts);
  const [stations, setStations] = useState(initStations);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [newDistCode, setNewDistCode] = useState('');
  const [newDistEn, setNewDistEn] = useState('');
  const [newDistHi, setNewDistHi] = useState('');

  const [psDistId, setPsDistId] = useState(initDistricts[0]?.id ?? '');
  const [psCode, setPsCode] = useState('');
  const [psEn, setPsEn] = useState('');
  const [psHi, setPsHi] = useState('');
  const [psCircle, setPsCircle] = useState('');

  const addDistrict = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/master-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'district',
        code: newDistCode,
        name_en: newDistEn,
        name_hi: newDistHi,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setDistricts((prev) => [...prev, d.data]);
      setNewDistCode('');
      setNewDistEn('');
      setNewDistHi('');
      setStatusMsg('District added successfully.');
    }
  };

  const addStation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/master-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'police_station',
        district_id: psDistId,
        code: psCode,
        name_en: psEn,
        name_hi: psHi,
        circle_name: psCircle,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setStations((prev) => [...prev, d.data]);
      setPsCode('');
      setPsEn('');
      setPsHi('');
      setPsCircle('');
      setStatusMsg('Police station added successfully.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          प्रणाली सेटिंग्स एवं ऑडिट लॉग / System Settings &amp; Audit Trail
        </h2>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* User Preferences */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
          <SettingsIcon className="w-4 h-4" /> पोर्टल भाषा एवं प्रोफ़ाइल प्राथमिकताएँ / Interface Preferences
        </h3>
        <div className="flex items-center gap-3 text-xs">
          <span>Interface Language:</span>
          <button
            onClick={() => setLang('hi')}
            className={`px-3 py-1.5 rounded-lg border font-medium ${
              lang === 'hi' ? 'bg-[#0f2544] text-white border-[#0f2544]' : 'border-slate-300'
            }`}
          >
            हिन्दी (Hindi)
          </button>
          <button
            onClick={() => setLang('en')}
            className={`px-3 py-1.5 rounded-lg border font-medium ${
              lang === 'en' ? 'bg-[#0f2544] text-white border-[#0f2544]' : 'border-slate-300'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Admin Master Data Management */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={addDistrict} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
              <Building2 className="w-4 h-4" /> जनपद प्रबन्धन ({districts.length})
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                value={newDistCode}
                onChange={(e) => setNewDistCode(e.target.value)}
                placeholder="Code (e.g. VNS)"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                required
                value={newDistEn}
                onChange={(e) => setNewDistEn(e.target.value)}
                placeholder="Name (EN)"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                required
                value={newDistHi}
                onChange={(e) => setNewDistHi(e.target.value)}
                placeholder="नाम (हिन्दी)"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f2544] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add District
            </button>
          </form>

          <form onSubmit={addStation} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
              <Building2 className="w-4 h-4" /> थाना प्रबन्धन ({stations.length})
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={psDistId}
                onChange={(e) => setPsDistId(e.target.value)}
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name_en}
                  </option>
                ))}
              </select>
              <input
                required
                value={psCode}
                onChange={(e) => setPsCode(e.target.value)}
                placeholder="PS Code"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                required
                value={psEn}
                onChange={(e) => setPsEn(e.target.value)}
                placeholder="PS Name (EN)"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                required
                value={psHi}
                onChange={(e) => setPsHi(e.target.value)}
                placeholder="थाना नाम (हिन्दी)"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                value={psCircle}
                onChange={(e) => setPsCircle(e.target.value)}
                placeholder="Circle Name"
                className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0f2544] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Police Station
            </button>
          </form>
        </div>
      )}

      {/* Templates Overview */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4" /> आख्या प्रारूप टेम्पलेट / Report Templates
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {templates.map((tpl) => (
            <div key={tpl.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
              <div className="font-bold text-[#0f2544]">{tpl.template_name_hi}</div>
              <div className="text-slate-500">{tpl.template_name} ({tpl.provision})</div>
              <div className="text-[11px] text-slate-600 mt-1">{tpl.header_template}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit Logs */}
      {auditLogs.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2 mb-3">
            <History className="w-4 h-4" /> ऑडिट ट्रेल / Recent Security &amp; Action Audit Logs
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Entity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                    <td className="px-3 py-2 font-semibold text-[#0f2544]">{log.action}</td>
                    <td className="px-3 py-2">{log.actor_role}</td>
                    <td className="px-3 py-2">{log.entity_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
