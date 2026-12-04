import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const qrRoutes: RouteRecordRaw[] = [
  {
    path: 'qr-codes',
    name: 'qr-codes',
    component: () => import('./pages/QrCodesPage.vue'),
    meta: { title: 'QR Codes' },
  },
];
