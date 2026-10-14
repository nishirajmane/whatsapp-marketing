import { useSearchParams } from 'react-router'
import { Building2, Gauge, Palette, Send, Smartphone, UserRound, Webhook } from 'lucide-react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/animate-ui/components/radix/tabs'
import { PageHeader } from '@/components/shared/PageHeader'
import { AppearanceSettings } from './AppearanceSettings'
import { PlanSettings } from './PlanSettings'
import { ProfileSettings } from './ProfileSettings'
import { SendingSettings } from './SendingSettings'
import { WebhookSettings } from './WebhookSettings'
import { WhatsAppSettings } from './WhatsAppSettings'
import { WorkspaceSettings } from './WorkspaceSettings'

const TABS = [
  { value: 'whatsapp', label: 'WhatsApp', icon: Smartphone },
  { value: 'webhook', label: 'Webhook', icon: Webhook },
  { value: 'workspace', label: 'Workspace', icon: Building2 },
  { value: 'plan', label: 'Plan & usage', icon: Gauge },
  { value: 'sending', label: 'Sending', icon: Send },
  { value: 'profile', label: 'Profile', icon: UserRound },
  { value: 'appearance', label: 'Appearance', icon: Palette },
] as const
type TabValue = (typeof TABS)[number]['value']

const isTab = (v: string | null): v is TabValue => TABS.some((t) => t.value === v)

export default function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: TabValue = isTab(raw) ? raw : 'whatsapp'

  const onTabChange = (value: string) => {
    const next = new URLSearchParams(params)
    next.set('tab', value)
    setParams(next, { replace: true })
  }

  return (
    <>
      <PageHeader title="Settings" description="Manage your WhatsApp connection, webhook, workspace and account." />
      <Tabs value={tab} onValueChange={onTabChange} className="gap-6">
        {/* Scrollable on small screens */}
        <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          <TabsList className="h-11 w-max min-w-full justify-start rounded-xl p-1 sm:min-w-0 md:h-10">
            {TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="h-full gap-2 rounded-lg px-3.5 sm:px-4">
                <t.icon aria-hidden />
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="whatsapp" transition={{ duration: 0.2 }}>
          <WhatsAppSettings onGoToWebhook={() => onTabChange('webhook')} />
        </TabsContent>
        <TabsContent value="webhook" transition={{ duration: 0.2 }}>
          <WebhookSettings />
        </TabsContent>
        <TabsContent value="workspace" transition={{ duration: 0.2 }}>
          <WorkspaceSettings />
        </TabsContent>
        <TabsContent value="plan" transition={{ duration: 0.2 }}>
          <PlanSettings />
        </TabsContent>
        <TabsContent value="sending" transition={{ duration: 0.2 }}>
          <SendingSettings />
        </TabsContent>
        <TabsContent value="profile" transition={{ duration: 0.2 }}>
          <ProfileSettings />
        </TabsContent>
        <TabsContent value="appearance" transition={{ duration: 0.2 }}>
          <AppearanceSettings />
        </TabsContent>
      </Tabs>
    </>
  )
}
