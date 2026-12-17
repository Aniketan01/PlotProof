import React, { useState } from 'react';
import { MessageCircle, X, Send, Sparkles } from 'lucide-react';

const QUICK_QUESTIONS = [
  'Which documents are missing?',
  'Why was my application rejected?',
  'How does EC 30-day rule work?',
  'How is Karnataka stamp duty calculated?'
];

function buildReply(query, apps = []) {
  const q = query.toLowerCase();
  const latest = apps?.[0];

  if (q.includes('missing') || q.includes('document')) {
    if (latest) {
      const missing = Object.entries(latest.doc_breakdown || {})
        .filter(([, v]) => v.status === 'Missing')
        .map(([, v]) => v.label);
      if (missing.length > 0) {
        return `For ${latest.id} (${latest.survey_number}), missing documents: ${missing.join(', ')}. Upload PDF/JPG/PNG in "My verifications" to raise your score.`;
      }
      return `${latest.id} has all 7 statutory documents uploaded (score ${latest.confidence_score}%).`;
    }
    return '7 documents are required: Buyer ID, Seller ID, Sale Deed, Encumbrance Certificate (EC ≤ 30 days), Tax Receipt (current FY), Khata/RTC, and Sale Agreement.';
  }

  if (q.includes('reject') || q.includes('fix') || q.includes('fail')) {
    if (latest && latest.rejection_reasons?.length > 0) {
      return `Findings on ${latest.id}: ${latest.rejection_reasons.join('; ')}. Use "Filter failed / missing" in Verifications to re-upload only the affected document(s).`;
    }
    return 'Common rejection reasons: owner name mismatch (< 75% fuzzy match), expired EC (> 30 days), outdated tax receipt, or duplicate survey number. Re-upload only the flagged slot.';
  }

  if (q.includes('ec') || q.includes('30') || q.includes('expir')) {
    return 'Statutory rule: Encumbrance Certificate (EC) must be issued within the last 30 days, and Property Tax Receipt must belong to the current financial year (Apr–Mar).';
  }

  if (q.includes('stamp') || q.includes('duty') || q.includes('fee')) {
    return 'Karnataka Stamp Duty slabs: 2% (≤ ₹20L), 3% (₹20L–₹45L), 5% (> ₹45L) + 10% cess/surcharge above ₹35L + 1% registration fee on max(agreed price, guidance value).';
  }

  if (q.includes('kannada') || q.includes('ocr')) {
    return 'PlotProof runs Tesseract.js OCR with English (eng) and Kannada (kan) packs. Select "Auto (Eng + Kan)" when uploading RTC/Khata records.';
  }

  return 'I can help with missing documents, fixing rejections, Karnataka stamp duty, EC/tax expiry rules, and Kannada OCR. Tap a quick question or ask about your application!';
}

export default function ChatbotWidget({ apps = [] }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! I am the PlotProof Buyer Guide. Ask me about missing documents, rejections, or stamp duty.' }
  ]);

  const send = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = buildReply(trimmed, apps);
    setMessages((m) => [...m, { from: 'user', text: trimmed }, { from: 'bot', text: reply }]);
    setInput('');
  };

  return (
    <div className="fixed right-4 bottom-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open PlotProof Buyer Guide Chatbot"
          className="flex items-center gap-2 rounded-full bg-brand-800 px-4 py-3 text-sm font-semibold text-white shadow-[var(--shadow-lift)] transition hover:bg-brand-900"
        >
          <MessageCircle className="h-4 w-4" />
          <span className="hidden sm:inline">Buyer Guide</span>
        </button>
      ) : (
        <div className="card flex h-[440px] w-[340px] flex-col overflow-hidden shadow-[var(--shadow-lift)] sm:w-[370px]">
          <div className="flex items-center justify-between bg-brand-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-brand-300" />
              <span>PlotProof Buyer Assistant</span>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded p-1 hover:bg-white/10">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs">
            {messages.map((m, idx) => (
              <div key={idx} className={m.from === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div className={m.from === 'user' ? 'max-w-[82%] rounded-2xl rounded-br-sm bg-brand-800 px-3 py-2 text-white' : 'max-w-[85%] rounded-2xl rounded-bl-sm border border-line bg-subtle px-3 py-2 text-ink'}>
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 border-t border-line bg-subtle/50 px-3 py-2">
            {QUICK_QUESTIONS.map((q) => (
              <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] text-body hover:border-brand-500 hover:text-ink">
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 border-t border-line p-2.5"
          >
            <input
              id="chatbot-input"
              name="chatbot-input"
              aria-label="Ask buyer guide"
              className="input h-9 flex-1 text-xs"
              placeholder="Ask about missing docs or errors..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" aria-label="Send message" className="btn btn-sm btn-primary px-3">
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
