import { useState, type FormEvent } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { Lang } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import { askLocalParkingAssistant } from '../lib/parkingStore.ts';

interface Props {
  lang: Lang;
  isOpen: boolean;
  onToggle: () => void;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const SAMPLE_PROMPTS = [
  'ಬೆಂಗಳೂರಿನಲ್ಲಿ ಪಾರ್ಕಿಂಗ್ ಎಲ್ಲಿ ಲಭ್ಯವಿದೆ?',
  'ಜಯನಗರ ಹತ್ತಿರ ಖಾಲಿ ಪಾರ್ಕಿಂಗ್ ಇದೆಯೇ?',
  'What is the parking fee?',
  'Show available parking near Indiranagar.',
];

export function ParkingAssistant({ lang, isOpen, onToggle }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text:
        lang === 'kn'
          ? 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ನಮ್ಮ ಪಾರ್ಕ್ ಬೆಂಗಳೂರು ಸಹಾಯಕ. ಜಯನಗರ, ಕೋರಮಂಗಲ, ಇಂದಿರಾನಗರ, ವೈಟ್‌ಫೀಲ್ಡ್, ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ ಅಥವಾ ಬಿಟಿಎಂ ಲೇಔಟ್ ಪಾರ್ಕಿಂಗ್ ಬಗ್ಗೆ ಕೇಳಿ.'
          : 'Namaskara! Ask me about parking availability or tariffs in Jayanagar, Koramangala, Indiranagar, Whitefield, Electronic City, or BTM Layout.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendPrompt = (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    setLoading(true);
    try {
      const reply = askLocalParkingAssistant(clean, lang);
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={onToggle}
          className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold shadow-lg hover:bg-slate-800 transition-transform"
        >
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <span>{t(lang, 'assistantTitle')}</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 w-[360px] max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden h-[500px] max-h-[75vh]">
          <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold">
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <span>{t(lang, 'assistantTitle')}</span>
            </div>
            <button onClick={onToggle} aria-label="Close assistant" className="text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-emerald-700 text-white ml-8'
                    : 'bg-white border border-slate-200 text-slate-800 mr-6'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && <div className="text-xs text-slate-400">Thinking...</div>}
          </div>

          <div className="px-3 py-2 border-t border-slate-100 bg-white flex gap-1.5 overflow-x-auto">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void sendPrompt(p)}
                className="text-[11px] px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap shrink-0"
              >
                {p}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 bg-white flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(lang, 'assistantPlaceholder')}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={t(lang, 'send')}
              className="px-3 py-2 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
