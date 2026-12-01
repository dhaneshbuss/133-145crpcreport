export type AiAssistantMode =
  | 'polish_hindi'
  | 'chronological_arrange'
  | 'completeness_check'
  | 'inconsistency_check'
  | 'summarize_witnesses'
  | 'suggest_questions'
  | 'senior_officer_summary'
  | 'draft_report_section';

export interface AiAssistantResult {
  isAiDraft: true;
  provider: 'openai' | 'gemini' | 'deterministic_police_engine';
  disclaimerHi: string;
  disclaimerEn: string;
  outputText: string;
  missingFields?: string[];
  warnings?: string[];
}

const SYSTEM_GUARDRAIL = `You are a formal Uttar Pradesh Police drafting assistant for Section 133/145 CrPC and Section 152/164 BNSS inquiry reports.
STRICT LEGAL & FACTUAL RULES:
1. NEVER invent or fabricate any date, name, witness statement, khasra/khata number, evidence item, or legal conclusion.
2. NEVER declare any person guilty or decide civil land ownership/title.
3. Use formal, neutral, departmental Hindi (e.g. "महोदय, सादर अवगत कराना है कि...").
4. Only process facts explicitly provided in the input. If something is missing, explicitly point out that it is missing rather than guessing.
5. Keep output concise, structured, and clearly marked as a DRAFT for officer verification.`;

function runDeterministicFallback(
  mode: AiAssistantMode,
  inputText: string,
  casePayload?: Record<string, unknown>
): AiAssistantResult {
  const missingFields: string[] = [];
  const warnings: string[] = [];

  if (casePayload) {
    if (!casePayload.gd_entry_number) missingFields.push('जी०डी० प्रविष्टि संख्या (GD Entry Number)');
    if (!casePayload.complaint_number) missingFields.push('प्रार्थना पत्र संख्या (Complaint Number)');
    if (!casePayload.complaint_date) missingFields.push('प्रार्थना पत्र दिनांक (Complaint Date)');
    if (!casePayload.inquiry_date) missingFields.push('जांच दिनांक (Inquiry Date)');
    if (!casePayload.provision_verified) {
      warnings.push('प्रयोज्य विधिक धारा (CrPC बनाम BNSS) का सत्यापन अभी लम्बित है।');
    }

    const complainants = Array.isArray(casePayload.complainants) ? casePayload.complainants : [];
    const oppositeParties = Array.isArray(casePayload.opposite_parties) ? casePayload.opposite_parties : [];
    const statements = Array.isArray(casePayload.statements) ? casePayload.statements : [];

    if (complainants.length === 0) missingFields.push('शिकायतकर्ता / प्रथम पक्ष का विवरण');
    if (oppositeParties.length === 0) missingFields.push('विपक्षी / द्वितीय पक्ष का विवरण');
    if (statements.length === 0) missingFields.push('पक्षकारों / स्वतंत्र गवाहों के बयान');

    if (casePayload.case_category === 'land_water_dispute') {
      const prop = (casePayload.disputed_property ?? {}) as Record<string, unknown>;
      const poss = (casePayload.actual_possession_details ?? {}) as Record<string, unknown>;
      const breach = (casePayload.breach_of_peace_assessment ?? {}) as Record<string, unknown>;
      if (!prop.village_mohalla) missingFields.push('ग्राम / मोहल्ला');
      if (!prop.khasra_number && !prop.gata_number) missingFields.push('खसरा / गाटा संख्या');
      if (!poss.party_in_actual_possession) missingFields.push('वास्तविक भौतिक कब्जे की स्थिति');
      if (breach.likelihood_of_breach_of_peace === undefined) {
        missingFields.push('शांति भंग की आशंका का आकलन');
      }
    }
  }

  let outputText = '';
  switch (mode) {
    case 'completeness_check':
      outputText =
        missingFields.length === 0 && warnings.length === 0
          ? '[AI मसौदा - सत्यापन आवश्यक] प्रविष्ट प्रकरण में सभी अनिवार्य मूलभूत सूचनाएँ उपलब्ध हैं। अंतिम आख्या जनरेट करने से पूर्व सभी तिथियों एवं नामों का मिलान कर लें।'
          : `[AI मसौदा - सत्यापन आवश्यक]\nअपूर्ण / आवश्यक प्रविष्टियाँ:\n${
              missingFields.map((f, i) => `${i + 1}. ${f}`).join('\n') || 'कोई मुख्य फील्ड रिक्त नहीं।'
            }${warnings.length ? `\n\nचेतावनी:\n- ${warnings.join('\n- ')}` : ''}`;
      break;
    case 'suggest_questions':
      outputText =
        '[AI मसौदा - सत्यापन आवश्यक] जांच अधिकारी हेतु संभावित पूछताछ प्रश्न:\n' +
        '1. विवादित स्थल/अवरोध की स्थिति सर्वप्रथम किस दिनांक से उत्पन्न हुई?\n' +
        '2. क्या मौके पर स्वतंत्र पड़ोसी/ग्रामवासी इस तथ्य की पुष्टि करते हैं?\n' +
        '3. (धारा 145/164 हेतु) वर्तमान फसल/निर्माण/भौतिक कब्जा वास्तव में किस पक्ष द्वारा किया जा रहा है?\n' +
        '4. क्या दोनों पक्षों के मध्य पूर्व में कोई दीवानी वाद, राजस्व वाद या निरोधात्मक कार्रवाई हुई है?\n' +
        '5. क्या वर्तमान में परिशांति भंग होने की तात्कालिक आशंका विद्यमान है?';
      break;
    case 'polish_hindi': {
      const cleaned = inputText
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/।\s*/g, '।\n');
      outputText = cleaned
        ? `[AI मसौदा - सत्यापन आवश्यक]\nमहोदय, सादर अवगत कराना है कि जांच के क्रम में प्राप्त तथ्यों के अनुसार ${cleaned}`
        : '[AI मसौदा] कृपया औपचारिक हिन्दी में रूपान्तरण हेतु रफ नोट्स दर्ज करें।';
      break;
    }
    case 'chronological_arrange': {
      const lines = inputText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      outputText = lines.length
        ? `[AI मसौदा - सत्यापन आवश्यक]\nकालक्रमानुसार विवरण:\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}`
        : 'कालक्रम व्यवस्थित करने हेतु तथ्य दर्ज करें।';
      break;
    }
    case 'inconsistency_check':
      outputText =
        '[AI मसौदा - सत्यापन आवश्यक]\nबयानों एवं तथ्यों के मिलान हेतु जांच बिन्दु:\n' +
        '• प्रथम पक्ष व द्वितीय पक्ष द्वारा बताये गये कब्जे/अवरोध की तिथि में अन्तर की जांच करें।\n' +
        '• मौका मुआयना पर पाये गये भौतिक चिह्नों (फसल/निर्माण/चौहद्दी) से बयानों का मिलान करें।\n' +
        '• यदि स्वतंत्र गवाहों के बयान पक्षकारों से भिन्न हैं, तो उसका स्पष्ट उल्लेख जांच निष्कर्ष में करें।';
      break;
    case 'summarize_witnesses':
    case 'senior_officer_summary':
    case 'draft_report_section':
      outputText = inputText.trim()
        ? `[AI मसौदा - सत्यापन आवश्यक]\nसारांश:\n${inputText.trim()}`
        : '[AI मसौदा - सत्यापन आवश्यक]\nसारांश तैयार करने हेतु पर्याप्त पाठ उपलब्ध नहीं है।';
      break;
  }

  return {
    isAiDraft: true,
    provider: 'deterministic_police_engine',
    disclaimerHi: 'चेतावनी: यह सामग्री केवल सहायक मसौदा (DRAFT) है। अधिकृत अधिकारी द्वारा तथ्य-जांच के बिना उपयोग न करें।',
    disclaimerEn: 'DRAFT ONLY: Must be verified against actual case records by an authorized officer.',
    outputText,
    missingFields,
    warnings,
  };
}

export async function runPoliceAiAssistant(params: {
  mode: AiAssistantMode;
  inputText?: string;
  casePayload?: Record<string, unknown>;
}): Promise<AiAssistantResult> {
  const inputText = params.inputText?.trim() ?? '';
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  const promptByMode: Record<AiAssistantMode, string> = {
    polish_hindi:
      'Convert the following rough police notes into formal UP Police departmental Hindi without adding any new facts, dates, or names. Correct grammar and spelling.',
    chronological_arrange:
      'Arrange the explicitly stated events below in chronological order in formal Hindi. Do not invent missing dates.',
    completeness_check:
      'Inspect the provided case JSON and list missing mandatory facts or fields required for a Section 133/152 or 145/164 report in Hindi.',
    inconsistency_check:
      'Compare the provided statements and spot inspection facts. Highlight any factual contradictions neutrally in Hindi without concluding who is right.',
    summarize_witnesses:
      'Summarize the provided witness and party statements neutrally in formal police Hindi.',
    suggest_questions:
      'Based only on the gaps in the provided case details, suggest relevant neutral inquiry questions in Hindi for the Investigating Officer.',
    senior_officer_summary:
      'Generate a crisp, factual executive brief in Hindi for SHO/CO/SP review based strictly on the provided data.',
    draft_report_section:
      'Draft a formal police report paragraph in UP Police Hindi using only the provided facts.',
  };

  const userContent = `${promptByMode[params.mode]}\n\nINPUT TEXT:\n${inputText || 'N/A'}\n\nCASE DATA JSON:\n${
    params.casePayload ? JSON.stringify(params.casePayload).slice(0, 8000) : 'N/A'
  }`;

  if (openAiKey) {
    try {
      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          messages: [
            { role: 'system', content: SYSTEM_GUARDRAIL },
            { role: 'user', content: userContent },
          ],
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            isAiDraft: true,
            provider: 'openai',
            disclaimerHi: 'चेतावनी: यह AI द्वारा तैयार मसौदा (DRAFT) है। अधिकारी द्वारा सत्यापन अनिवार्य है।',
            disclaimerEn: 'AI-GENERATED DRAFT: Review and verify against case records before finalizing.',
            outputText: text,
          };
        }
      }
    } catch (err) {
      console.error('OpenAI call failed, falling back to deterministic engine:', err);
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_GUARDRAIL }] },
            contents: [{ role: 'user', parts: [{ text: userContent }] }],
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            isAiDraft: true,
            provider: 'gemini',
            disclaimerHi: 'चेतावनी: यह AI द्वारा तैयार मसौदा (DRAFT) है। अधिकारी द्वारा सत्यापन अनिवार्य है।',
            disclaimerEn: 'AI-GENERATED DRAFT: Review and verify against case records before finalizing.',
            outputText: text,
          };
        }
      }
    } catch (err) {
      console.error('Gemini call failed, falling back to deterministic engine:', err);
    }
  }

  return runDeterministicFallback(params.mode, inputText, params.casePayload);
}
