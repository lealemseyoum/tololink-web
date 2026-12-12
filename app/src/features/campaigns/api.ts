/** Campaigns (`/campaigns`), their links, QR codes and pages, and their report. */
import { api, inWorkspace, unwrap } from '@/api/client';
import type {
  Campaign,
  CampaignIn,
  CampaignPage,
  CampaignPatch,
  Link,
  Qr,
  Report,
} from '@/api/types';
import type { ApiReportQuery } from '@/features/analytics/filters';

const path = (id: string) => ({ path: { campaign_id: id } });

export async function listCampaigns(ws: string): Promise<Campaign[]> {
  return unwrap(api.GET('/api/v1/campaigns', inWorkspace(ws)));
}

export async function getCampaign(ws: string, id: string): Promise<Campaign> {
  return unwrap(
    api.GET('/api/v1/campaigns/{campaign_id}', { ...inWorkspace(ws), params: path(id) }),
  );
}

export async function createCampaign(ws: string, body: CampaignIn): Promise<Campaign> {
  return unwrap(api.POST('/api/v1/campaigns', { ...inWorkspace(ws), body }));
}

export async function updateCampaign(
  ws: string,
  id: string,
  body: CampaignPatch,
): Promise<Campaign> {
  return unwrap(
    api.PATCH('/api/v1/campaigns/{campaign_id}', { ...inWorkspace(ws), params: path(id), body }),
  );
}

export async function deleteCampaign(ws: string, id: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/campaigns/{campaign_id}', { ...inWorkspace(ws), params: path(id) }),
  );
}

export async function campaignLinks(ws: string, id: string): Promise<Link[]> {
  return unwrap(
    api.GET('/api/v1/campaigns/{campaign_id}/links', { ...inWorkspace(ws), params: path(id) }),
  );
}

export async function addCampaignLinks(
  ws: string,
  id: string,
  linkIds: number[],
): Promise<Campaign> {
  return unwrap(
    api.POST('/api/v1/campaigns/{campaign_id}/links', {
      ...inWorkspace(ws),
      params: path(id),
      body: { link_ids: linkIds },
    }),
  );
}

export async function removeCampaignLink(ws: string, id: string, linkId: number): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/campaigns/{campaign_id}/links/{link_id}', {
      ...inWorkspace(ws),
      params: { path: { campaign_id: id, link_id: linkId } },
    }),
  );
}

/** The campaign's QR codes: those of its links. */
export async function campaignQrCodes(ws: string, id: string): Promise<Qr[]> {
  return unwrap(
    api.GET('/api/v1/campaigns/{campaign_id}/qr-codes', { ...inWorkspace(ws), params: path(id) }),
  );
}

export async function campaignPages(ws: string, id: string): Promise<CampaignPage[]> {
  return unwrap(
    api.GET('/api/v1/campaigns/{campaign_id}/pages', { ...inWorkspace(ws), params: path(id) }),
  );
}

export async function addCampaignPages(
  ws: string,
  id: string,
  pageIds: string[],
): Promise<Campaign> {
  return unwrap(
    api.POST('/api/v1/campaigns/{campaign_id}/pages', {
      ...inWorkspace(ws),
      params: path(id),
      body: { page_ids: pageIds },
    }),
  );
}

export async function removeCampaignPage(ws: string, id: string, pageId: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/campaigns/{campaign_id}/pages/{page_id}', {
      ...inWorkspace(ws),
      params: { path: { campaign_id: id, page_id: pageId } },
    }),
  );
}

/** The campaign's report: totals and trend of its links, plus its pages (`sections.pages`). */
export async function campaignReport(
  ws: string,
  id: string,
  query: ApiReportQuery,
  limit = 20,
): Promise<Report> {
  // The campaign is the path; the other scope filters don't apply here.
  const { campaign_id: _c, link_id: _l, tag: _t, ...rest } = query;
  void _c;
  void _l;
  void _t;
  return unwrap(
    api.GET('/api/v1/analytics/campaigns/{campaign_id}', {
      ...inWorkspace(ws),
      params: { path: { campaign_id: id }, query: { ...rest, limit } },
    }),
  );
}
