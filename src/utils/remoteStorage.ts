import type { Store } from '../types'

const baseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const table = 'quest_score_library'
const sharedRowId = 'global'

const headers = () => ({
  apikey: publishableKey ?? '',
  Authorization: `Bearer ${publishableKey ?? ''}`,
  'Content-Type': 'application/json',
})

export const hasRemoteStorage = Boolean(baseUrl && publishableKey)

/** Loads the single shared library. Network errors leave the local copy intact. */
export async function loadRemoteStore(): Promise<Store | null> {
  if (!hasRemoteStorage) return null
  const response = await fetch(`${baseUrl}/rest/v1/${table}?id=eq.${sharedRowId}&select=data`, { headers: headers() })
  if (!response.ok) throw new Error('Не удалось получить общую библиотеку')
  const rows = await response.json() as { data: Store }[]
  return rows[0]?.data ?? null
}

/** Writes the entire shared library as one atomic upsert. */
export async function saveRemoteStore(store: Store): Promise<void> {
  if (!hasRemoteStorage) return
  const response = await fetch(`${baseUrl}/rest/v1/${table}?on_conflict=id`, {
    method: 'POST',
    headers: { ...headers(), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ id: sharedRowId, data: store }),
  })
  if (!response.ok) throw new Error('Не удалось сохранить общую библиотеку')
}
