import type { FileAttachmentPayload } from '../types';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

let currentToken: string | null = null;

export function setApiToken(token: string | null): void {
  currentToken = token;
}

export async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T & { ok?: boolean; error?: string }> {
  const token = options.token !== undefined ? options.token : currentToken;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  try {
    const res = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const data = (await res.json()) as T & { ok?: boolean; error?: string };
    return data;
  } catch {
    return { ok: false, error: 'Sunucuyla bağlantı kurulamadı. Lütfen tekrar deneyin.' } as T & {
      ok?: boolean;
      error?: string;
    };
  }
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const comma = str.indexOf(',');
      resolve(comma >= 0 ? str.slice(comma + 1) : str);
    };
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadPortalFile(
  file: File,
  _folder: 'messages' | 'assignments' | 'submissions'
): Promise<{ payload?: FileAttachmentPayload; error?: string }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    return { error: 'Dosya boyutu en fazla 8 MB olabilir.' };
  }
  try {
    const dataBase64 = await readFileAsBase64(file);
    const res = await apiFetch<{ ok: boolean; payload?: FileAttachmentPayload; error?: string }>('/api/upload', {
      method: 'POST',
      body: {
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        dataBase64,
      },
    });
    if (!res.ok || !res.payload) {
      return { error: res.error || 'Dosya yüklenemedi.' };
    }
    return { payload: res.payload };
  } catch {
    return { error: 'Dosya işlenirken bir hata oluştu.' };
  }
}

export function isSafeDownloadUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('/api/files/')) return true;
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
  if (att.file_url && isSafeDownloadUrl(att.file_url)) {
    const a = document.createElement('a');
    a.href = att.file_url;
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
