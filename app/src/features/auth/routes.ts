import type { RouteRecordRaw } from 'vue-router';

export const authRoutes: RouteRecordRaw[] = [
  {
    path: '/sign-in',
    name: 'sign-in',
    component: () => import('./pages/SignInPage.vue'),
    meta: { public: true, guestOnly: true, title: 'Sign in' },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('./pages/RegisterPage.vue'),
    meta: { public: true, guestOnly: true, title: 'Create account' },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('./pages/ForgotPasswordPage.vue'),
    meta: { public: true, guestOnly: true, title: 'Reset password' },
  },
  {
    // authkit's reset_password_path: the link in the reset email.
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('./pages/ResetPasswordPage.vue'),
    meta: { public: true, title: 'Choose a new password' },
  },
  {
    // authkit's verify_email_path: the link in the address-verification email. Works signed in or out.
    path: '/verify-email',
    name: 'verify-email',
    component: () => import('./pages/VerifyEmailPage.vue'),
    meta: { public: true, title: 'Confirm your email' },
  },
  {
    // authkit's invite_path: the link in an invitation. Works signed in or out.
    path: '/accept-invite',
    name: 'accept-invite',
    component: () => import('./pages/AcceptInvitePage.vue'),
    meta: { public: true, title: 'Join a workspace' },
  },
];
