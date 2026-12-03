'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { ROLE_LABELS } from '@/lib/constants/workflow';
import { isValidIndianMobile, isValidPersonName, sanitizeMobileInput } from '@/lib/validation/field-rules';
import type { District, PoliceStation, Profile, UserRole } from '@/types/database';

export function AdminUsersClient({
  initialUsers,
  districts,
  stations,
}: {
  initialUsers: Profile[];
  districts: District[];
  stations: PoliceStation[];
}) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [fullNameHi, setFullNameHi] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [designation, setDesignation] = useState('Computer Operator');
  const [pnoBadge, setPnoBadge] = useState('');
  const [phone, setPhone] = useState('');
  const [districtId, setDistrictId] = useState(districts[0]?.id ?? '');
  const [stationId, setStationId] = useState('');
  const [circleName, setCircleName] = useState('');

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDistrictId, setFilterDistrictId] = useState('');
  const [filterRole, setFilterRole] = useState('');

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (filterDistrictId && u.district_id !== filterDistrictId) return false;
      if (filterRole && u.role !== filterRole) return false;
      if (q) {
        const hay = `${u.full_name} ${u.full_name_hi ?? ''} ${u.email} ${u.phone ?? ''} ${
          u.police_station?.name_en ?? ''
        } ${u.police_station?.name_hi ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, searchQuery, filterDistrictId, filterRole]);

  const filteredStations = stations.filter((s) => !districtId || s.district_id === districtId);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!isValidPersonName(fullName)) {
      setError('कृपया वैध नाम दर्ज करें (अंक या चिह्न मान्य नहीं) / Enter a valid full name without digits.');
      return;
    }
    if (phone && !isValidIndianMobile(phone)) {
      setError('मोबाइल / CUG नंबर ठीक 10 अंकों का (6-9 से प्रारम्भ) होना चाहिए।');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          full_name: fullName,
          full_name_hi: fullNameHi || null,
          role,
          designation,
          pno_badge_number: pnoBadge || null,
          phone: phone || null,
          district_id: districtId || null,
          police_station_id: stationId || null,
          circle_name: circleName || null,
          preferred_language: 'hi',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Failed to create user');
      } else {
        setMessage(`User created: ${data.user.email}`);
        const listRes = await fetch('/api/admin/users');
        if (listRes.ok) {
          const listData = await listRes.json();
          setUsers(listData.users);
        }
        setEmail('');
        setPassword('');
        setFullName('');
        setFullNameHi('');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (user: Profile) => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: user.id, is_active: !user.is_active }),
    });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_active: !u.is_active } : u))
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          उपयोगकर्ता एवं भूमिका प्रबन्धन / User &amp; Role Management
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          अधिकृत पुलिस कर्मियों के खाते, भूमिका (Operator, IO/SI, SHO, CO, SP, Admin) एवं जनपद/थाना क्षेत्राधिकार निर्धारित करें।
        </p>
      </div>

      <form
        onSubmit={handleCreateUser}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
          <Plus className="w-4 h-4" /> नया उपयोगकर्ता बनाएँ / Provision New Officer Account
        </h3>

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Official Email *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Initial Password (min 8 chars) *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name (English) *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            value={fullNameHi}
            onChange={(e) => setFullNameHi(e.target.value)}
            placeholder="पूरा नाम (हिन्दी)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <select
            value={role}
            onChange={(e) => {
              const nextRole = e.target.value as UserRole;
              setRole(nextRole);
              if (['admin', 'sp', 'co'].includes(nextRole)) {
                setStationId('');
              }
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            {Object.entries(ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.en} / {v.hi}
              </option>
            ))}
          </select>
          <input
            required
            value={designation}
            onChange={(e) => setDesignation(e.target.value)}
            placeholder="Designation *"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            value={pnoBadge}
            onChange={(e) => setPnoBadge(e.target.value)}
            placeholder="PNO / Badge Number"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(sanitizeMobileInput(e.target.value))}
            placeholder="Mobile / CUG (10 digits)"
            className={`px-3 py-2 text-xs border rounded-lg ${
              phone && !isValidIndianMobile(phone) ? 'border-red-500 bg-red-50' : 'border-slate-300'
            }`}
          />
          <select
            value={districtId}
            onChange={(e) => {
              setDistrictId(e.target.value);
              setStationId('');
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- District (Optional for Admin) --</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name_en} ({d.name_hi})
              </option>
            ))}
          </select>
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Police Station (Required for Operator/IO/SHO) --</option>
            {filteredStations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name_en} ({s.name_hi})
              </option>
            ))}
          </select>
          <input
            value={circleName}
            onChange={(e) => setCircleName(e.target.value)}
            placeholder="Circle Name (for CO role)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
          >
            {creating ? 'Creating...' : 'Create User Account'}
          </button>
        </div>
      </form>

      {/* Search & Filter Directory */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="नाम, ईमेल, थाना या CUG नंबर से खोजें..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={filterDistrictId}
          onChange={(e) => setFilterDistrictId(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">सभी जनपद (All Districts)</option>
          {districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name_hi} ({d.name_en})
            </option>
          ))}
        </select>
        <select
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="">सभी भूमिकाएँ (All Roles)</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.hi} ({v.en})
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3">Name / Email / CUG</th>
              <th className="px-4 py-3">Role / Designation</th>
              <th className="px-4 py-3">Jurisdiction</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">
                    {u.full_name} {u.full_name_hi ? `(${u.full_name_hi})` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">{u.email}</div>
                  {u.phone && <div className="text-[11px] text-blue-800 font-medium">CUG: {u.phone}</div>}
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-900 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {ROLE_LABELS[u.role]?.en ?? u.role}
                  </span>
                  <div className="text-[11px] text-slate-500 mt-0.5">{u.designation}</div>
                </td>
                <td className="px-4 py-3">
                  <div>{u.district?.name_en ?? 'All Districts'}</div>
                  <div className="text-[11px] text-slate-500">
                    {u.police_station?.name_en ?? (u.circle_name ? `Circle: ${u.circle_name}` : 'District-wide')}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      u.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActive(u)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-50 text-xs"
                  >
                    {u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span>{u.is_active ? 'Disable' : 'Activate'}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
