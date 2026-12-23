const compactFormatter = new Intl.NumberFormat('es', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatCount(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  if (num < 1000) return String(Math.round(num));
  return compactFormatter.format(num).replace(/\s/g, '');
}

export function formatDownloadsLabel(num: number): string {
  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(num >= 10_000_000_000 ? 0 : 1).replace('.0', '')}B+`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(num >= 100_000_000 ? 0 : 1).replace('.0', '')}M+`;
  }
  if (num >= 1_000) {
    return `${Math.floor(num / 1_000)}K+`;
  }
  return `${Math.round(num)}`;
}

export function formatExactNumber(num: number): string {
  return new Intl.NumberFormat('es-ES').format(Math.round(num));
}

export function formatRelativeDate(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Hace un momento';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 30) return `Hace ${diffDays} días`;
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestampMs));
}

export function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const kb = 1024;
  const mb = kb * 1024;
  const gb = mb * 1024;
  const tb = gb * 1024;
  if (bytes >= tb) {
    const val = bytes / tb;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(val >= 10 ? 1 : 2).replace(/\.00$/, '')} TB`;
  }
  if (bytes >= gb) {
    const val = bytes / gb;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')} GB`;
  }
  if (bytes >= mb) {
    const val = bytes / mb;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')} MB`;
  }
  if (bytes >= kb) {
    return `${Math.max(1, Math.round(bytes / kb))} KB`;
  }
  return `${Math.round(bytes)} B`;
}

export function parseSizeToMB(label: string): number {
  const clean = label.trim().toUpperCase();
  const match = clean.match(/(\d+(?:[.,]\d+)?)\s*(TB|GB|MB|KB)?/);
  if (!match) return 50;
  const value = parseFloat(match[1].replace(',', '.'));
  const unit = match[2] || 'MB';
  if (unit === 'TB') return Math.min(104857600, Math.round(value * 1024 * 1024));
  if (unit === 'GB') return Math.min(104857600, Math.round(value * 1024));
  if (unit === 'KB') return Math.max(0.1, Number((value / 1024).toFixed(2)));
  return Math.min(104857600, value);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function triggerDirectUrlDownload(url: string, filename: string): void {
  const safeName = filename.toLowerCase().endsWith('.apk') ? filename : `${filename}.apk`;
  const a = document.createElement('a');
  a.href = url.trim();
  a.download = safeName;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function triggerFileDownload(filename: string, content: string, url?: string): void {
  if (url && /^https?:\/\//i.test(url.trim())) {
    triggerDirectUrlDownload(url.trim(), filename);
    return;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
}

export async function compressImageFile(file: File, maxDim: number, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function verifyPublisherPassword(password: string): Promise<boolean> {
  const expectedHash = '8086748e46d4f0060ec7d440306712d1922ea74881e41154042f5d58664ecdfa';
  const data = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return hex === expectedHash;
}
