'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Shield, AlertCircle } from 'lucide-react';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setErrorMsg((err as Error).message || 'Authentication failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#09182e] via-[#0f2544] to-[#1a3a6c] p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-[#0f2544] text-white px-6 py-6 text-center border-b-4 border-[#c28e2b]">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#c28e2b]/20 border border-[#c28e2b] flex items-center justify-center mb-3">
            <Shield className="w-8 h-8 text-[#eab308]" />
          </div>
          <h1 className="text-lg font-bold tracking-wide">उत्तर प्रदेश पुलिस</h1>
          <p className="text-xs text-blue-200 mt-1">
            धारा 133 / 145 दं०प्र०सं० एवं धारा 152 / 164 भा०ना०सु०सं० आख्या प्रबन्धन पोर्टल
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              आधिकारिक ईमेल / Official Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sho.lanka.vns@uppolice.gov.in"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f2544]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              पासवर्ड / Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f2544]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0f2544] hover:bg-[#16345f] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {loading ? 'सत्यापन हो रहा है...' : 'लॉगिन करें / Sign In'}
          </button>

          <p className="text-[11px] text-center text-slate-500 pt-2">
            केवल अधिकृत पुलिस कर्मियों एवं प्रशासनिक अधिकारियों के उपयोग हेतु। सभी गतिविधियाँ ऑडिट लॉग में सुरक्षित की जाती हैं।
          </p>
        </form>
      </div>
    </div>
  );
}
