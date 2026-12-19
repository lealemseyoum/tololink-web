/** Short links and UTM templates (`/links`, `/utm-templates`), always inside one workspace. */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { BulkItem, Link, LinkIn, LinkPage, LinkPatch } from '@/api/types';
import type { components, paths } from '@/api/schema';

export type UtmTemplate = components['schemas']['TemplateOut'];

export interface LinkFilters {
  q?: string;
  tag?: string;
  archived?: boolean;
}

export const PAGE_SIZE = 50;

export async function listLinks(
  ws: string,
  filters: LinkFilters,
  before?: number,
): Promise<LinkPage> {
  const query: NonNullable<paths['/api/v1/links']['get']['parameters']['query']> = {
    archived: filters.archived ?? false,
    limit: PAGE_SIZE,
  };
  if (filters.q) query.q = filters.q;
  if (filters.tag) query.tag = filters.tag;
  if (before !== undefined) query.before = before;
  return unwrap(api.GET('/api/v1/links', { ...inWorkspace(ws), params: { query } }));
}

export async function getLink(ws: string, id: number): Promise<Link> {
  return unwrap(
    api.GET('/api/v1/links/{link_id}', { ...inWorkspace(ws), params: { path: { link_id: id } } }),
  );
}

export async function createLink(ws: string, body: LinkIn): Promise<Link> {
  return unwrap(api.POST('/api/v1/links', { ...inWorkspace(ws), body }));
}

/** Up to 1,000 links; one result per link, in order (some may have failed). */
export async function createLinks(ws: string, links: LinkIn[]): Promise<BulkItem[]> {
  const body = { links };
  return (await unwrap(api.POST('/api/v1/links/bulk', { ...inWorkspace(ws), body }))).results;
}

export async function updateLink(ws: string, id: number, body: LinkPatch): Promise<Link> {
  return unwrap(
    api.PATCH('/api/v1/links/{link_id}', {
      ...inWorkspace(ws),
      params: { path: { link_id: id } },
      body,
    }),
  );
}

export async function setArchived(ws: string, id: number, archived: boolean): Promise<Link> {
  const options = { ...inWorkspace(ws), params: { path: { link_id: id } } };
  return unwrap(
    archived
      ? api.POST('/api/v1/links/{link_id}/archive', options)
      : api.POST('/api/v1/links/{link_id}/unarchive', options),
  );
}

export async function deleteLink(ws: string, id: number): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/links/{link_id}', {
      ...inWorkspace(ws),
      params: { path: { link_id: id } },
    }),
  );
}

export async function listUtmTemplates(ws: string): Promise<UtmTemplate[]> {
  return unwrap(api.GET('/api/v1/utm-templates', inWorkspace(ws)));
}

export type UtmTemplateIn = components['schemas']['TemplateIn'];

export async function createUtmTemplate(ws: string, body: UtmTemplateIn): Promise<UtmTemplate> {
  return unwrap(api.POST('/api/v1/utm-templates', { ...inWorkspace(ws), body }));
}

export async function deleteUtmTemplate(ws: string, id: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/utm-templates/{template_id}', {
      ...inWorkspace(ws),
      params: { path: { template_id: id } },
    }),
  );
}

/** Whether the workspace may use a back-half (blocked, reserved and premium names). */
export async function checkName(
  ws: string,
  name: string,
): Promise<components['schemas']['NameOut']> {
  return unwrap(
    api.GET('/api/v1/names/check', { ...inWorkspace(ws), params: { query: { name } } }),
  );
}
