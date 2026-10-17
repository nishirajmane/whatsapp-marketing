/**
 * React Query key factory. Convention: `[resource, workspaceId, ...params]`.
 * Invalidate broadly with the prefix, e.g.
 *   queryClient.invalidateQueries({ queryKey: qk.contacts(wsId) })
 * matches every `['contacts', wsId, …]` query.
 */
export const qk = {
  // provider-level
  membership: (userId: string | undefined) => ['workspace', userId] as const,
  whatsappAccount: (wsId: string | null) => ['whatsapp-account', wsId] as const,
  whatsappAccountDb: (wsId: string | null) => ['whatsapp-account-db', wsId] as const,
  profile: (userId: string | undefined) => ['profile', userId] as const,
  plan: (wsId: string | null) => ['plan', wsId] as const,
  pacing: (wsId: string | null) => ['pacing', wsId] as const,
  inboxUnread: (wsId: string | null) => ['inbox-unread', wsId] as const,

  // resources (pages)
  dashboard: (wsId: string, days?: number) => (days === undefined ? (['dashboard', wsId] as const) : (['dashboard', wsId, days] as const)),
  contacts: (wsId: string, params?: object) => (params ? (['contacts', wsId, params] as const) : (['contacts', wsId] as const)),
  contact: (wsId: string, id: string) => ['contact', wsId, id] as const,
  tags: (wsId: string) => ['tags', wsId] as const,
  templates: (wsId: string, params?: object) => (params ? (['templates', wsId, params] as const) : (['templates', wsId] as const)),
  template: (wsId: string, id: string) => ['template', wsId, id] as const,
  campaigns: (wsId: string, params?: object) => (params ? (['campaigns', wsId, params] as const) : (['campaigns', wsId] as const)),
  campaign: (wsId: string, id: string) => ['campaign', wsId, id] as const,
  campaignRecipients: (wsId: string, id: string, params?: object) =>
    params ? (['campaign-recipients', wsId, id, params] as const) : (['campaign-recipients', wsId, id] as const),
  audienceCount: (wsId: string, audience: object) => ['audience-count', wsId, audience] as const,
  conversations: (wsId: string, params?: object) =>
    params ? (['conversations', wsId, params] as const) : (['conversations', wsId] as const),
  conversation: (wsId: string, id: string) => ['conversation', wsId, id] as const,
  messages: (wsId: string, conversationId: string) => ['messages', wsId, conversationId] as const,
  automations: (wsId: string) => ['automations', wsId] as const,
  automationRuns: (wsId: string, id: string) => ['automation-runs', wsId, id] as const,
  media: (wsId: string) => ['media', wsId] as const,
} as const
