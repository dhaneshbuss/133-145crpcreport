import React from 'react';
import Link from 'next/link';
import { Shield } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#f4f6fa] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-center">
        <div className="bg-[#0f2544] text-white p-5 flex items-center justify-center gap-3 border-b-4 border-[#c28e2b]">
          <Shield className="w-7 h-7 text-[#eab308]" />
          <h1 className="text-base font-bold">UP Police Section 133 / 145 Portal</h1>
        </div>
        <div className="p-6 space-y-4">
          <div className="text-3xl font-bold text-[#0f2544]">404</div>
          <p className="text-sm font-semibold text-slate-800">
            यह पृष्ठ उपलब्ध नहीं है / Page Not Found
          </p>
          <p className="text-xs text-slate-500">
            संभवतः यह प्रकरण हटा दिया गया है या लिंक अधूरा है। कृपया डैशबोर्ड पर वापस जाएँ।
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] text-white text-xs font-semibold"
            >
              डैशबोर्ड / Dashboard
            </Link>
            <Link
              href="/cases"
              className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              समस्त प्रकरण / All Cases
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
