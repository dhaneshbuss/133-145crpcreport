import React from 'react';
import Link from 'next/link';
import { FilePlus2, Scale } from 'lucide-react';

export default function NewCaseSelectPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0f2544]">
          नया प्रकरण चुनें / Select Case Category
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          दं०प्र०सं० (CrPC) अथवा भा०ना०सु०सं० (BNSS) के अन्तर्गत नया प्रकरण पंजीकृत करने हेतु श्रेणी चुनें।
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Link
          href="/cases/new/133"
          className="bg-white rounded-xl border border-slate-200 hover:border-[#0f2544] p-6 shadow-sm transition-colors space-y-2"
        >
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#0f2544] flex items-center justify-center">
            <FilePlus2 className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-[#0f2544]">
            दं०प्र०सं० धारा 133 / भा०ना०सु०सं० धारा 152 (लोक न्यूसेंस)
          </h3>
          <p className="text-xs text-slate-600">
            सार्वजनिक मार्ग अवरोध, अवैध अतिक्रमण, जल निकासी बाधा, खतरनाक भवन/वृक्ष/पशु एवं जन-स्वास्थ्य संकट विषयक आख्या।
          </p>
        </Link>

        <Link
          href="/cases/new/145"
          className="bg-white rounded-xl border border-slate-200 hover:border-[#0f2544] p-6 shadow-sm transition-colors space-y-2"
        >
          <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-800 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-[#0f2544]">
            दं०प्र०सं० धारा 145 / भा०ना०सु०सं० धारा 164 (भूमि / जल विवाद)
          </h3>
          <p className="text-xs text-slate-600">
            भूमि, मेड़, फसल, मकान, रास्ता एवं जल स्रोत के वास्तविक भौतिक कब्जे तथा परिशांति भंग की आशंका विषयक आख्या।
          </p>
        </Link>
      </div>
    </div>
  );
}
