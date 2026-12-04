import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const qrRoutes: RouteRecordRaw[] = [
  {
    path: 'qr-codes',
    name: 'qr-codes',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'QR Codes' },
    meta: { title: 'QR Codes' },
  },
];
