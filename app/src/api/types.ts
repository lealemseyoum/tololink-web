/** Short names for the API's schemas, used across features. */
import type { components } from './schema';

type S = components['schemas'];

export type Me = S['MeOut'];
export type MyWorkspace = S['MyOrgOut'];
export type Workspace = S['WorkspaceOut'];
export type Entitlements = S['EntitlementsOut'];
export type Usage = S['UsageOut'];
export type Plan = S['PlanOut'];
export type SignInBody = S['SignInIn'];
export type RegisterBody = S['RegisterIn'];
export type Link = S['LinkOut'];
export type LinkPage = S['LinkPage'];
export type LinkIn = S['LinkIn'];
export type LinkPatch = S['LinkPatch'];
export type Qr = S['QrOut'];
export type QrIn = S['QrIn'];
export type QrPatch = S['QrPatch'];
export type QrType = S['QrType'];
export type Campaign = S['CampaignOut'];
export type Report = S['ReportOut'];
export type ExportJob = S['ExportOut'];
export type Instance = S['InstanceOut'];
export type Profile = S['PersonProfile'];
export type Session = S['SessionOut'];
export type WorkspaceMember = S['WorkspaceMemberOut'];
export type WorkspaceInvitation = S['WorkspaceInvitationOut'];
export type PendingInvitation = S['InvitationOut'];
export type OrgApiKey = S['OrgApiKeyOut'];
export type ApiKeyIn = S['ApiKeyIn'];
export type WorkspaceRole = S['Role'];
export type PageReport = S['PageReportOut'];
export type PageTotals = S['PageTotalsOut'];
export type PageViews = S['PageViewsOut'];
export type CampaignIn = S['CampaignIn'];
export type CampaignPatch = S['CampaignPatch'];
export type CampaignPage = S['CampaignPageOut'];
