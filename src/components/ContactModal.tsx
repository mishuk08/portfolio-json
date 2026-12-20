import React, { useState } from 'react';
import { 
  X, 
  Send, 
  Mail, 
  CheckCircle, 
  Copy, 
  Check, 
  Sparkles, 
  MessageSquare, 
  MapPin
} from 'lucide-react';
import { portfolioData } from '../data/portfolioData';
import { ThemeMode } from '../types';
import { fireConfetti } from '../utils/confetti';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  themeMode?: ThemeMode;
}

export const ContactModal: React.FC<ContactModalProps> = ({
  isOpen,
  onClose,
  themeMode = 'light'
}) => {
  const [form, setForm] = useState({ name: '', email: '', subject: 'Project Opportunity', message: '' });
  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;
  const isDark = themeMode === 'dark';

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(portfolioData.developer.email);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fireConfetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      onClose();
    }, 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className={`border rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl ${
        isDark
          ? 'bg-[#11131c] border-amber-500/30 text-slate-200'
          : 'bg-white border-amber-300 text-slate-800'
      }`}>
        {/* Modal Top Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${
          isDark
            ? 'border-[#202538] bg-[#141724]'
            : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
            <h3 className={`font-bold text-base ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Hire / Contact Mishuk Babu Shoukhin</h3>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4">
          {/* Quick Contact & Location Bar */}
          <div className="space-y-2">
            <div className={`p-3 rounded-xl border flex items-center justify-between ${
              isDark ? 'bg-[#0b0c10] border-[#22273d]' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 truncate">
                <Mail className={`w-4 h-4 shrink-0 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                <span className={`text-xs font-mono truncate ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{portfolioData.developer.email}</span>
              </div>
              <button
                onClick={handleCopyEmail}
                className={`px-2.5 py-1 text-xs rounded flex items-center gap-1 shrink-0 cursor-pointer border ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
              >
                {copied ? <Check className={`w-3.5 h-3.5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Direct Connect Chips */}
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <a
                href={portfolioData.developer.socials.whatsapp || "https://wa.link/0xyfj9"}
                target="_blank"
                rel="noreferrer"
                className={`p-2 rounded-lg border flex items-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-[#0b0c10] border-[#22273d] hover:border-emerald-500/40 text-emerald-400'
                    : 'bg-emerald-50 border-emerald-200 hover:border-emerald-400 text-emerald-800'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">WhatsApp: @mishuk_babu_shoukhin</span>
              </a>

              <div className={`p-2 rounded-lg border flex items-center gap-1.5 truncate ${
                isDark
                  ? 'bg-[#0b0c10] border-[#22273d] text-slate-300'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <MapPin className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                <span className="truncate">{portfolioData.developer.location}</span>
              </div>
            </div>
          </div>

          {submitted ? (
            <div className={`p-6 border rounded-xl text-center space-y-2 ${
              isDark
                ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                : 'bg-emerald-50 border-emerald-300 text-emerald-900'
            }`}>
              <CheckCircle className={`w-8 h-8 mx-auto ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
              <p className="font-bold text-base">Message Sent Successfully!</p>
              <p className={`text-xs ${isDark ? 'text-emerald-300/80' : 'text-emerald-800'}`}>
                Thank you for reaching out. Mishuk will get back to you promptly at your email address.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className={`block font-mono mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Alex Johnson"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500 ${
                    isDark
                      ? 'bg-[#0b0c10] border-[#2b3046] text-slate-200'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className={`block font-mono mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Your Email</label>
                <input
                  type="email"
                  required
                  placeholder="alex@company.com"
                  value={form.email}
                  onChange={e => setForm({ ...form, email: e.target.value })}
                  className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500 ${
                    isDark
                      ? 'bg-[#0b0c10] border-[#2b3046] text-slate-200'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className={`block font-mono mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Message / Requirements</label>
                <textarea
                  rows={3}
                  required
                  placeholder="We are looking for a Web & Software Developer for..."
                  value={form.message}
                  onChange={e => setForm({ ...form, message: e.target.value })}
                  className={`w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-amber-500 resize-none ${
                    isDark
                      ? 'bg-[#0b0c10] border-[#2b3046] text-slate-200'
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <a
                  href={`mailto:${portfolioData.developer.email}?subject=Project%20Inquiry`}
                  className={`font-mono text-[11px] underline ${
                    isDark ? 'text-slate-400 hover:text-amber-400' : 'text-slate-600 hover:text-amber-700'
                  }`}
                >
                  Or open default mail client
                </a>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all cursor-pointer shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
