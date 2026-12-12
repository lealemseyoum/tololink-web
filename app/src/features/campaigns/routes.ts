import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const campaignRoutes: RouteRecordRaw[] = [
  {
    path: 'campaigns',
    name: 'campaigns',
    component: () => import('./pages/CampaignsPage.vue'),
    meta: { title: 'Campaigns' },
  },
  {
    path: 'campaigns/:id',
    name: 'campaign-details',
    component: () => import('./pages/CampaignDetailsPage.vue'),
    meta: { title: 'Campaign' },
  },
];
