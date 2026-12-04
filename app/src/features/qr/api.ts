/** QR codes (`/qr-codes`) and their images, always inside one workspace. */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { Qr, QrIn, QrPatch, QrType } from '@/api/types';

export const QR_PAGE_SIZE = 24;

export interface QrFilters {
  type?: QrType | null;
  linkId?: number | null;
}

export async function listQr(ws: string, filters: QrFilters, offset = 0): Promise<Qr[]> {
  const query: { limit: number; offset: number; type?: QrType; link_id?: number } = {
    limit: QR_PAGE_SIZE,
    offset,
  };
  if (filters.type) query.type = filters.type;
  if (filters.linkId != null) query.link_id = filters.linkId;
  return unwrap(api.GET('/api/v1/qr-codes', { ...inWorkspace(ws), params: { query } }));
}

export async function createQr(ws: string, body: QrIn): Promise<Qr> {
  return unwrap(api.POST('/api/v1/qr-codes', { ...inWorkspace(ws), body }));
}

export async function updateQr(ws: string, id: string, body: QrPatch): Promise<Qr> {
  return unwrap(
    api.PATCH('/api/v1/qr-codes/{qr_id}', {
      ...inWorkspace(ws),
      params: { path: { qr_id: id } },
      body,
    }),
  );
}

export async function deleteQr(ws: string, id: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/qr-codes/{qr_id}', { ...inWorkspace(ws), params: { path: { qr_id: id } } }),
  );
}

export const LOGO_TYPES = ['image/png', 'image/svg+xml'] as const;

/** Upload a centre logo: the file's bytes are the request body (PNG or SVG). */
export async function setLogo(ws: string, id: string, file: Blob): Promise<Qr> {
  return unwrap(
    api.PUT('/api/v1/qr-codes/{qr_id}/logo', {
      params: { path: { qr_id: id } },
      headers: { ...inWorkspace(ws).headers, 'Content-Type': file.type },
      body: file as unknown as string,
      bodySerializer: (b: unknown) => b as BodyInit,
    }),
  );
}

export async function removeLogo(ws: string, id: string): Promise<Qr> {
  return unwrap(
    api.DELETE('/api/v1/qr-codes/{qr_id}/logo', {
      ...inWorkspace(ws),
      params: { path: { qr_id: id } },
    }),
  );
}

export type ImageFormat = 'svg' | 'png';

/**
 * The QR code's image. Image routes need the workspace header like any other
 * route, so the dashboard fetches them (an `<img src>` cannot send headers).
 */
export async function fetchQrImage(
  ws: string,
  id: string,
  format: ImageFormat,
  size?: number,
): Promise<Blob> {
  const params = { path: { qr_id: id } };
  const call =
    format === 'svg'
      ? api.GET('/api/v1/qr-codes/{qr_id}/image.svg', {
          ...inWorkspace(ws),
          params,
          parseAs: 'blob',
        })
      : api.GET('/api/v1/qr-codes/{qr_id}/image.png', {
          ...inWorkspace(ws),
          params: { ...params, query: size ? { size } : {} },
          parseAs: 'blob',
        });
  return unwrap(call);
}
