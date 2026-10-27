import { lazy, Suspense } from 'react'
import { createBrowserRouter, Outlet, useLocation } from 'react-router'

import { AppShell } from '@/components/layout/AppShell'
import type { RouteHandle } from '@/components/layout/nav'
import { FullPageLoader } from '@/components/system/FullPageLoader'
import { RouteError } from '@/components/system/RouteError'
import { GuestOnly, RequireAuth } from '@/components/system/RouteGuards'
import { useAuth } from '@/hooks/useAuth'

// Route-level code splitting: every page is its own chunk.
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'))
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'))
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'))

const LandingPage = lazy(() => import('@/pages/landing/LandingPage'))

const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'))
const InboxPage = lazy(() => import('@/pages/inbox/InboxPage'))
const ContactsPage = lazy(() => import('@/pages/contacts/ContactsPage'))
const CampaignsPage = lazy(() => import('@/pages/campaigns/CampaignsPage'))
const CampaignNewPage = lazy(() => import('@/pages/campaigns/CampaignNewPage'))
const CampaignDetailPage = lazy(() => import('@/pages/campaigns/CampaignDetailPage'))
const TemplatesPage = lazy(() => import('@/pages/templates/TemplatesPage'))
const TemplateNewPage = lazy(() => import('@/pages/templates/TemplateNewPage'))
const MediaPage = lazy(() => import('@/pages/media/MediaPage'))
const AutomationsPage = lazy(() => import('@/pages/automations/AutomationsPage'))
const AutomationBuilder = lazy(() => import('@/pages/automations/AutomationBuilder'))
const SettingsPage = lazy(() => import('@/pages/settings/SettingsPage'))
const CheckoutPage = lazy(() => import('@/pages/checkout/CheckoutPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

const h = (handle: RouteHandle) => handle

/** Auth pages render outside the shell; give them their own Suspense boundary. */
function AuthSuspense() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Outlet />
    </Suspense>
  )
}

const landing = (
  <Suspense fallback={<FullPageLoader />}>
    <LandingPage />
  </Suspense>
)

/**
 * "/" is public: signed-out visitors get the landing page, signed-in users get
 * the protected dashboard exactly as before (RequireAuth + AppShell below).
 */
function HomeRoute() {
  const { session, loading } = useAuth()
  const { pathname } = useLocation()

  if (pathname === '/') {
    if (loading) return <FullPageLoader />
    if (!session) return landing
  }
  return <Outlet />
}

const campaigns = { title: 'Campaigns', to: '/campaigns' }
const templates = { title: 'Templates', to: '/templates' }
const automations = { title: 'Automations', to: '/automations' }

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      { path: '/welcome', element: landing },
      {
        element: <HomeRoute />,
        children: [
          {
            element: <AuthSuspense />,
            children: [
              {
                element: <GuestOnly />,
                children: [
                  { path: '/login', element: <LoginPage /> },
                  { path: '/signup', element: <SignupPage /> },
                  { path: '/forgot-password', element: <ForgotPasswordPage /> },
                ],
              },
              { path: '/reset-password', element: <ResetPasswordPage /> },
            ],
          },
          {
            element: <RequireAuth />,
            children: [
              {
                element: <AppShell />,
                children: [
                  { index: true, element: <DashboardPage />, handle: h({ title: 'Dashboard' }) },
                  { path: 'inbox', element: <InboxPage />, handle: h({ title: 'Inbox', fullBleed: true }) },
                  {
                    path: 'inbox/:conversationId',
                    element: <InboxPage />,
                    handle: h({ title: 'Inbox', fullBleed: true, hideMobileTabBar: true }),
                  },
                  { path: 'contacts', element: <ContactsPage />, handle: h({ title: 'Contacts' }) },
                  { path: 'campaigns', element: <CampaignsPage />, handle: h({ title: 'Campaigns' }) },
                  { path: 'campaigns/new', element: <CampaignNewPage />, handle: h({ title: 'New campaign', parent: campaigns }) },
                  { path: 'campaigns/:id', element: <CampaignDetailPage />, handle: h({ title: 'Campaign', parent: campaigns }) },
                  { path: 'campaigns/:id/edit', element: <CampaignNewPage />, handle: h({ title: 'Edit campaign', parent: campaigns }) },
                  { path: 'templates', element: <TemplatesPage />, handle: h({ title: 'Templates' }) },
                  { path: 'templates/new', element: <TemplateNewPage />, handle: h({ title: 'New template', parent: templates }) },
                  { path: 'media', element: <MediaPage />, handle: h({ title: 'Media' }) },
                  { path: 'automations', element: <AutomationsPage />, handle: h({ title: 'Automations' }) },
                  { path: 'automations/new', element: <AutomationBuilder />, handle: h({ title: 'New automation', parent: automations, hideMobileTabBar: true }) },
                  { path: 'automations/:id', element: <AutomationBuilder />, handle: h({ title: 'Automation', parent: automations, hideMobileTabBar: true }) },
                  { path: 'settings', element: <SettingsPage />, handle: h({ title: 'Settings' }) },
                  { path: 'checkout', element: <CheckoutPage />, handle: h({ title: 'Upgrade' }) },
                  { path: '*', element: <NotFoundPage />, handle: h({ title: 'Not found' }) },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
