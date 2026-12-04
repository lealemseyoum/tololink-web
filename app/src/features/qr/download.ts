import type { Qr } from '@/api/types';
import { saveBlob } from '@/shared/saveBlob';

import { fetchQrImage, type ImageFormat } from './api';

/** A file name from the code's title (Amharic kept), else its id. */
export function qrFileName(qr: Qr, format: ImageFormat): string {
  const base = (qr.title ?? '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    // eslint-disable-next-line no-control-regex -- control characters are not allowed in file names
    .replace(/[\u0000-\u001f]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return `${base || `qr-${qr.id}`}.${format}`;
}

/** Fetch the image with the workspace header and hand it to the browser as a download. */
export async function downloadQr(
  ws: string,
  qr: Qr,
  format: ImageFormat,
  size?: number,
): Promise<void> {
  const blob = await fetchQrImage(ws, qr.id, format, size);
  saveBlob(blob, qrFileName(qr, format));
}
