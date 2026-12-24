import React, { useState } from 'react';
import { ExternalLink, Gamepad2, Plus, Trash2, X } from 'lucide-react';
import type { PortalGame } from '../types';
import { GAME_CATEGORIES, sanitizeUrl } from '../data/seed';

interface GamePanelProps {
  games: PortalGame[];
  isAdmin: boolean;
  onAddGame: (title: string, url: string, category: string, description: string) => void;
  onDeleteGame: (id: string) => void;
  isMobile?: boolean;
  onClose?: () => void;
}

export const GamePanel: React.FC<GamePanelProps> = ({
  games,
  isAdmin,
  onAddGame,
  onDeleteGame,
  isMobile,
  onClose,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState(GAME_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeUrl(url);
    if (!title.trim()) {
      setError('Lütfen oyun adını yazın.');
      return;
    }
    if (!safeUrl) {
      setError('Geçerli bir bağlantı girin (örnek: https://ornekoyun.com).');
      return;
    }
    onAddGame(title.trim(), safeUrl, category, description.trim());
    setTitle('');
    setUrl('');
    setDescription('');
    setError('');
    setShowForm(false);
  };

  return (
    <div className="side-card panel-violet">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2 min-w-0">
          <Gamepad2 className="w-4 h-4 text-violet-700 shrink-0" />
          <h2 className="text-[17px] font-semibold text-slate-900 truncate">Oyun Alanım</h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isAdmin && (
            <button
              type="button"
              className="btn btn-navy btn-sm"
              onClick={() => {
                setShowForm((v) => !v);
                setError('');
              }}
            >
              {showForm ? (
                <>
                  <X className="w-3.5 h-3.5" /> Kapat
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Ekle
                </>
              )}
            </button>
          )}
          {isMobile && onClose && (
            <button type="button" className="icon-btn icon-btn-neutral" onClick={onClose} aria-label="Kapat">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 leading-relaxed mt-3">
        Öğrencilerin güvenle açıp oynayabileceği eğitsel oyun bağlantıları.
      </p>

      {isAdmin && showForm && (
        <form onSubmit={handleSubmit} className="mt-3 pb-4 border-b border-[var(--border)] flex flex-col gap-2.5">
          <div>
            <label className="label">Oyun Adı</label>
            <input className="input input-sm" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn: Kesir Yarışı" required />
          </div>
          <div>
            <label className="label">Oyun Bağlantısı (URL)</label>
            <input className="input input-sm" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." required />
          </div>
          <div>
            <label className="label">Kategori</label>
            <select className="select input-sm" value={category} onChange={(e) => setCategory(e.target.value)}>
              {GAME_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Kısa Açıklama (İsteğe bağlı)</label>
            <input className="input input-sm" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nasıl oynanır?" />
          </div>
          {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
          <button type="submit" className="btn btn-crimson btn-sm w-full">
            Oyunu Kaydet
          </button>
        </form>
      )}

      {games.length === 0 ? (
        <div className="py-6 px-2 text-center">
          <p className="text-sm font-semibold text-slate-700">Henüz oyun eklenmedi</p>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            {isAdmin
              ? 'Yukarıdaki "Ekle" düğmesinden oyun adı ve bağlantısını paylaşabilirsiniz.'
              : 'Öğretmenimiz yeni oyunlar eklediğinde burada görünecektir.'}
          </p>
        </div>
      ) : (
        <div className="list-divide mt-2">
          {games.map((g) => (
            <div key={g.id} className="flex items-start justify-between gap-2 !py-3">
              <a
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-0 group"
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:text-rose-600 transition-colors">
                  <span className="truncate">{g.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{g.category}</p>
                {g.description && <p className="text-xs text-slate-600 mt-1 leading-relaxed">{g.description}</p>}
              </a>
              {isAdmin && (
                <button type="button" className="icon-btn" onClick={() => onDeleteGame(g.id)} title="Oyunu kaldır">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
