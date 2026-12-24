import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import type { QuoteItem } from '../types';

interface LiveClockQuoteProps {
  quote: QuoteItem;
  isAdmin: boolean;
  onNextQuote: () => void;
  onAddQuote: (text: string, author: string, source: string) => void;
  onDeleteQuote: (id: string) => void;
  isMobile?: boolean;
  onClose?: () => void;
}

export const LiveClockQuote: React.FC<LiveClockQuoteProps> = ({
  quote,
  isAdmin,
  onNextQuote,
  onAddQuote,
  onDeleteQuote,
  isMobile,
  onClose,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [showForm, setShowForm] = useState(false);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [source, setSource] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const s = now.getSeconds();
  const m = now.getMinutes() + s / 60;
  const h = (now.getHours() % 12) + m / 60;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !author.trim()) return;
    onAddQuote(text.trim(), author.trim(), source.trim());
    setText('');
    setAuthor('');
    setSource('');
    setShowForm(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="side-card panel-sky text-center">
        {isMobile && onClose && (
          <div className="flex justify-end mb-1">
            <button type="button" className="icon-btn icon-btn-neutral" onClick={onClose} aria-label="Kapat">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <svg viewBox="0 0 160 160" width="140" height="140" className="mx-auto block" aria-hidden="true">
          <circle cx="80" cy="80" r="74" fill="#FFFFFF" stroke="#E2E6EC" strokeWidth="1.5" />
          <circle cx="80" cy="80" r="68" fill="#F8F9FB" stroke="#ECEFF3" strokeWidth="1" />
          {Array.from({ length: 12 }).map((_, i) => {
            const rad = ((i * 30 - 90) * Math.PI) / 180;
            const maj = i % 3 === 0;
            const ri = maj ? 53 : 58;
            const ro = 64;
            return (
              <line
                key={i}
                x1={80 + ri * Math.cos(rad)}
                y1={80 + ri * Math.sin(rad)}
                x2={80 + ro * Math.cos(rad)}
                y2={80 + ro * Math.sin(rad)}
                stroke={maj ? '#111827' : '#94A3B8'}
                strokeWidth={maj ? 2.4 : 1.3}
                strokeLinecap="round"
              />
            );
          })}
          <line x1="80" y1="80" x2="80" y2="42" stroke="#111827" strokeWidth="4" strokeLinecap="round" transform={`rotate(${h * 30} 80 80)`} />
          <line x1="80" y1="80" x2="80" y2="29" stroke="#374151" strokeWidth="2.8" strokeLinecap="round" transform={`rotate(${m * 6} 80 80)`} />
          <line x1="80" y1="92" x2="80" y2="24" stroke="#E11D48" strokeWidth="1.5" strokeLinecap="round" transform={`rotate(${s * 6} 80 80)`} />
          <circle cx="80" cy="80" r="4" fill="#111827" />
          <circle cx="80" cy="80" r="1.8" fill="#E11D48" />
        </svg>
        <div className="font-mono text-[26px] font-semibold tracking-tight text-slate-900 mt-3">
          {now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </div>
        <p className="text-sm font-medium text-slate-700 capitalize mt-1">
          {now.toLocaleDateString('tr-TR', { weekday: 'long' })}
        </p>
        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
          {now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      <div className="side-card panel-amber">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-amber-700 shrink-0" />
            <h2 className="text-[17px] font-semibold text-slate-900 truncate">Günün Sözü</h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" className="btn btn-soft btn-sm" onClick={onNextQuote} title="Başka söz göster">
              <RefreshCw className="w-3.5 h-3.5" /> Yeni
            </button>
            {isAdmin && (
              <button
                type="button"
                className="icon-btn icon-btn-neutral"
                onClick={() => setShowForm((v) => !v)}
                title="Özel söz ekle"
              >
                {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        <blockquote className="mt-3.5">
          <p className="font-display italic text-[16px] leading-relaxed text-slate-900">“{quote.text}”</p>
          <footer className="mt-3 pt-3 border-t border-[var(--border-soft)] flex items-start justify-between gap-2">
            <div>
              <cite className="not-italic text-sm font-semibold text-slate-900 block">{quote.author}</cite>
              {quote.source && <span className="text-xs text-slate-500 block mt-0.5">{quote.source}</span>}
            </div>
            {isAdmin && quote.isCustom && (
              <button type="button" className="icon-btn" onClick={() => onDeleteQuote(quote.id)} title="Özel sözü sil">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </footer>
        </blockquote>
        <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
          Türk edebiyatından ve düşünce dünyasından seçki · Her yenilemede değişir
        </p>

        {isAdmin && showForm && (
          <form onSubmit={handleSubmit} className="mt-3.5 pt-3.5 border-t border-[var(--border)] flex flex-col gap-2">
            <textarea
              className="textarea input-sm"
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Alıntı sözü yazın..."
              required
            />
            <input
              className="input input-sm"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Yazar / Düşünür adı"
              required
            />
            <input
              className="input input-sm"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Kitap veya kaynak (isteğe bağlı)"
            />
            <button type="submit" className="btn btn-navy btn-sm w-full">
              Sözü Ekle
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
