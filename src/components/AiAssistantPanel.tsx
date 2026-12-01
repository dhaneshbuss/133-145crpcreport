'use client';

import React, { useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import type { AiAssistantMode, AiAssistantResult } from '@/lib/ai/assistant';

const MODES: Array<{ id: AiAssistantMode; labelHi: string; labelEn: string }> = [
  { id: 'completeness_check', labelHi: 'अपूर्ण सूचना जाँच', labelEn: 'Check Missing Mandatory Info' },
  { id: 'polish_hindi', labelHi: 'रफ नोट्स → औपचारिक पुलिस हिन्दी', labelEn: 'Convert Notes to Formal Police Hindi' },
  { id: 'chronological_arrange', labelHi: 'कालक्रमानुसार तथ्य विन्यास', labelEn: 'Arrange Facts Chronologically' },
  { id: 'inconsistency_check', labelHi: 'बयानों में विरोधाभास जाँच', labelEn: 'Highlight Statement Inconsistencies' },
  { id: 'summarize_witnesses', labelHi: 'गवाह बयान सारांश', labelEn: 'Summarize Witness Statements' },
  { id: 'suggest_questions', labelHi: 'अग्रिम जांच प्रश्न सुझाव', labelEn: 'Suggest Further Inquiry Questions' },
  { id: 'senior_officer_summary', labelHi: 'उच्चाधिकारी संक्षिप्त सार', labelEn: 'Senior Officer Concise Summary' },
  { id: 'draft_report_section', labelHi: 'आख्या अनुच्छेद प्रारूप', labelEn: 'Draft Report Paragraph' },
];

export function AiAssistantPanel({ caseId }: { caseId: string }) {
  const [mode, setMode] = useState<AiAssistantMode>('completeness_check');
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiAssistantResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAssist = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          case_id: caseId,
          input_text: inputText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'AI assistant failed');
      } else {
        setResult(data as AiAssistantResult);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0f2544] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#c28e2b]" />
            वैकल्पिक AI पुलिस ड्राफ्टिंग सहायक / Optional Police AI Assistant
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            AI कोई नया तथ्य, तिथि, साक्ष्य या विधिक निष्कर्ष नहीं बनाता। सभी आउटपुट अधिकारी द्वारा समीक्षा तक केवल DRAFT रहते हैं।
          </p>
        </div>
      </div>

      <form onSubmit={runAssist} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`text-left p-2.5 rounded-lg border text-xs transition-colors ${
                mode === m.id
                  ? 'bg-[#0f2544] text-white border-[#0f2544]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <div className="font-semibold">{m.labelHi}</div>
              <div className={`text-[10px] ${mode === m.id ? 'text-blue-200' : 'text-slate-500'}`}>
                {m.labelEn}
              </div>
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="वैकल्पिक रफ नोट्स / बयान यहाँ लिखें (प्रकरण का डेटा स्वतः शामिल किया जाएगा)..."
          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0f2544] hover:bg-[#16345f] disabled:opacity-60 text-white text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loading ? 'विश्लेषण हो रहा है...' : 'AI सहायता चलाएँ (Generate Draft)'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {result && (
        <div className="p-4 rounded-xl border-2 border-amber-300 bg-amber-50/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-200 text-amber-950 text-[11px] font-bold">
              <AlertTriangle className="w-3.5 h-3.5" /> AI DRAFT — अधिकारी सत्यापन आवश्यक
            </span>
            <span className="text-[11px] text-slate-500">Engine: {result.provider}</span>
          </div>
          <p className="text-[11px] text-amber-900">{result.disclaimerHi}</p>
          <pre className="whitespace-pre-wrap font-sans text-xs text-slate-900 bg-white p-3 rounded-lg border border-amber-200 leading-relaxed">
            {result.outputText}
          </pre>
        </div>
      )}
    </div>
  );
}
