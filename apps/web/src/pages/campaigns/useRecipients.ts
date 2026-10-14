import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Papa from 'papaparse'

import { useWorkspaceId } from '@/hooks/useWorkspace'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import type { CampaignRecipient, Contact, RecipientStatus } from '@/lib/types'

export const RECIPIENT_COLUMNS =
  'id, campaign_id, contact_id, phone, status, error_code, error_message, attempts, sent_at, delivered_at, read_at, failed_at, replied_at, created_at, contact:contacts(id, name, phone)' as const

export type RecipientRow = Pick<
  CampaignRecipient,
  | 'id'
  | 'campaign_id'
  | 'contact_id'
  | 'phone'
  | 'status'
  | 'error_code'
  | 'error_message'
  | 'attempts'
  | 'sent_at'
  | 'delivered_at'
  | 'read_at'
  | 'failed_at'
  | 'replied_at'
  | 'created_at'
> & { contact: Pick<Contact, 'id' | 'name' | 'phone'> | null }

export type RecipientFilter = { page: number; pageSize: number; status: RecipientStatus | 'all' | 'replied'; search: string }

/** Contact ids matching a name/phone search (scoped to the workspace). */
async function matchingContactIds(ws: string, search: string): Promise<string[]> {
  const q = search.replace(/[%,()]/g, ' ').trim()
  const digits = q.replace(/\D/g, '')
  const ors = [`name.ilike.%${q}%`]
  if (digits.length >= 3) ors.push(`phone.ilike.%${digits}%`)
  const { data, error } = await supabase.from('contacts').select('id').eq('workspace_id', ws).or(ors.join(',')).limit(200)
  if (error) throw error
  return (data ?? []).map((r) => r.id)
}

export function useRecipients(campaignId: string, filter: RecipientFilter, { live }: { live: boolean }) {
  const ws = useWorkspaceId()
  return useQuery({
    queryKey: qk.campaignRecipients(ws, campaignId, filter),
    placeholderData: keepPreviousData,
    refetchInterval: live ? 5000 : false,
    queryFn: async (): Promise<{ rows: RecipientRow[]; total: number }> => {
      let ids: string[] | null = null
      if (filter.search.trim()) {
        ids = await matchingContactIds(ws, filter.search)
        if (!ids.length) return { rows: [], total: 0 }
      }
      const from = (filter.page - 1) * filter.pageSize
      let query = supabase
        .from('campaign_recipients')
        .select(RECIPIENT_COLUMNS, { count: 'exact' })
        .eq('workspace_id', ws)
        .eq('campaign_id', campaignId)
      if (filter.status === 'replied') query = query.not('replied_at', 'is', null)
      else if (filter.status !== 'all') query = query.eq('status', filter.status)
      if (ids) query = query.in('contact_id', ids)
      const { data, error, count } = await query.order('created_at', { ascending: true }).order('id').range(from, from + filter.pageSize - 1)
      if (error) throw error
      return { rows: (data ?? []) as unknown as RecipientRow[], total: count ?? 0 }
    },
  })
}

/** Download every recipient of a campaign as CSV (paged fetch, 1000 rows at a time). */
export async function exportRecipientsCsv(ws: string, campaignId: string, fileName: string) {
  const all: RecipientRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('campaign_recipients')
      .select(RECIPIENT_COLUMNS)
      .eq('workspace_id', ws)
      .eq('campaign_id', campaignId)
      .order('created_at', { ascending: true })
      .order('id')
      .range(from, from + 999)
    if (error) throw error
    const rows = (data ?? []) as unknown as RecipientRow[]
    all.push(...rows)
    if (rows.length < 1000 || from > 200_000) break
  }
  const csv = Papa.unparse(
    all.map((r) => ({
      name: r.contact?.name ?? '',
      phone: r.phone,
      status: r.status,
      sent_at: r.sent_at ?? '',
      delivered_at: r.delivered_at ?? '',
      read_at: r.read_at ?? '',
      replied_at: r.replied_at ?? '',
      failed_at: r.failed_at ?? '',
      error_code: r.error_code ?? '',
      error_message: r.error_message ?? '',
    })),
  )
  const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return all.length
}
