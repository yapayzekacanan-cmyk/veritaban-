import { createClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { FileAttachmentPayload } from '../types';

const DEFAULT_SUPABASE_URL = 'https://wpomdhoiuzcyzvhurqld.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = [
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
  'eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indwb21kaG9pdXpjeXp2aHVycWxkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMzI2ODAsImV4cCI6MjExMzcwODY4MH0',
  '3W8wT7NkZFeEByILkOVXj1p7OYZh8pQqWnYZcjtIaAs',
].join('.');

function normalizeSupabaseUrl(raw: string | undefined): string {
  const clean = (raw || DEFAULT_SUPABASE_URL).trim();
  return clean.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

export const SUPABASE_URL = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY).trim();

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

export const STORAGE_BUCKET = 'portal-files';
export const MAX_STORAGE_BYTES = 8 * 1024 * 1024;
export const MAX_FALLBACK_BYTES = 1.5 * 1024 * 1024;

export type SyncTopic = 'portal' | 'messages' | 'assignments' | 'submissions' | 'students';

let syncChannel: RealtimeChannel | null = null;
const syncListeners = new Set<(topic: SyncTopic) => void>();

export function subscribePortalSync(onEvent: (topic: SyncTopic) => void): () => void {
  syncListeners.add(onEvent);
  if (!syncChannel) {
    syncChannel = supabase.channel('muallim-portal-sync', {
      config: { broadcast: { self: false } },
    });
    syncChannel
      .on('broadcast', { event: 'sync' }, (payload) => {
        const topic = payload?.payload?.topic as SyncTopic | undefined;
        if (topic) {
          syncListeners.forEach((cb) => cb(topic));
        }
      })
      .subscribe();
  }
  return () => {
    syncListeners.delete(onEvent);
    if (syncListeners.size === 0 && syncChannel) {
      void supabase.removeChannel(syncChannel);
      syncChannel = null;
    }
  };
}

export function broadcastPortalSync(topic: SyncTopic): void {
  if (!syncChannel) return;
  void syncChannel.send({
    type: 'broadcast',
    event: 'sync',
    payload: { topic, at: Date.now() },
  });
}

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^\w.\-ğüşöçıİĞÜŞÖÇ ]/gi, '_').trim();
  return (base || 'dosya').slice(0, 80);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadPortalFile(
  file: File,
  folder: 'messages' | 'assignments' | 'submissions'
): Promise<{ payload?: FileAttachmentPayload; error?: string }> {
  if (file.size > MAX_STORAGE_BYTES) {
    return { error: 'Dosya boyutu en fazla 8 MB olabilir.' };
  }

  const safeName = sanitizeFilename(file.name);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
  const mime = file.type || 'application/octet-stream';

  // Try Supabase Storage bucket first
  try {
    const { error: upErr } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(path, file, { contentType: mime, upsert: false });

    if (!upErr) {
      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
      if (pub?.publicUrl) {
        return {
          payload: {
            file_name: file.name,
            file_type: mime,
            file_size: file.size,
            file_url: pub.publicUrl,
            file_data: null,
          },
        };
      }
    }
  } catch {
    // Fall through to base64 fallback for smaller files
  }

  if (file.size > MAX_FALLBACK_BYTES) {
    return {
      error:
        'Depolama alanı (Storage) henüz hazır değil ve dosya 1,5 MB sınırını aşıyor. Lütfen daha küçük bir dosya seçin veya Supabase SQL kurulumunu kontrol edin.',
    };
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      payload: {
        file_name: file.name,
        file_type: mime,
        file_size: file.size,
        file_url: null,
        file_data: dataUrl,
      },
    };
  } catch {
    return { error: 'Dosya işlenirken bir hata oluştu.' };
  }
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function downloadAttachment(att: {
  file_name: string | null;
  file_url: string | null;
  file_data: string | null;
}): void {
  const name = att.file_name || 'dosya';
  if (att.file_url && isSafeHttpUrl(att.file_url)) {
    const a = document.createElement('a');
    a.href = att.file_url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }
  if (att.file_data && att.file_data.startsWith('data:')) {
    const a = document.createElement('a');
    a.href = att.file_data;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

export function isSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg = String((err as { message?: string }).message || '').toLowerCase();
  const code = String((err as { code?: string }).code || '').toLowerCase();
  return (
    code === 'pgrst202' ||
    code === 'pgrst205' ||
    code === '42p01' ||
    msg.includes('could not find the function') ||
    msg.includes('relation "public.')
  );
}
