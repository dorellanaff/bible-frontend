import {
  acknowledgeHighlightChanges,
  applySyncedHighlightRecord,
  getAllHighlightedVerses,
  getPendingHighlightChanges,
  type HighlightedVerse,
  type PendingHighlightChange,
  type SyncedHighlightRecord,
} from '@/lib/db'
import { API_BASE_URL } from '@/lib/api'

interface HighlightSyncChange {
  id: string
  updatedAt: string
  deleted: boolean
  highlight?: {
    id: string
    book: string
    chapter: number
    verse: number
    text: string
    color: string
    version: string
    createdAt: string
    updatedAt: string
    references?: { source: string; target: string }[]
  }
}

const serializeHighlight = (highlight: HighlightedVerse) => ({
  id: highlight.id,
  book: highlight.book,
  chapter: highlight.chapter,
  verse: highlight.verse,
  text: highlight.text,
  color: highlight.color,
  version: highlight.version,
  createdAt: highlight.createdAt.toISOString(),
  updatedAt: (highlight.updatedAt ?? highlight.createdAt).toISOString(),
  references: highlight.references,
})

const toSyncChange = (pending: PendingHighlightChange): HighlightSyncChange => ({
  id: pending.id,
  updatedAt: pending.updatedAt,
  deleted: pending.deleted,
  ...(pending.highlight ? { highlight: serializeHighlight(pending.highlight) } : {}),
})

const chunk = <T,>(values: T[], size: number) => {
  const result: T[][] = []
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size))
  }
  return result
}

async function requestJson<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`No se pudo sincronizar la cuenta (${response.status}).`)
  }
  return response.json() as Promise<T>
}

export async function syncUserHighlights(ownerId: string, idToken: string) {
  const [localHighlights, pendingChanges] = await Promise.all([
    getAllHighlightedVerses(ownerId),
    getPendingHighlightChanges(ownerId),
  ])
  const changesById = new Map<string, HighlightSyncChange>()

  for (const highlight of localHighlights) {
    const updatedAt = highlight.updatedAt ?? highlight.createdAt
    changesById.set(highlight.id, {
      id: highlight.id,
      updatedAt: updatedAt.toISOString(),
      deleted: false,
      highlight: serializeHighlight(highlight),
    })
  }
  for (const pending of pendingChanges) {
    const existing = changesById.get(pending.id)
    if (!existing || Date.parse(pending.updatedAt) >= Date.parse(existing.updatedAt)) {
      changesById.set(pending.id, toSyncChange(pending))
    }
  }

  for (const batch of chunk(Array.from(changesById.values()), 250)) {
    await requestJson('/api/me/highlights/sync', idToken, {
      method: 'POST',
      body: JSON.stringify({ changes: batch }),
    })
  }

  const response = await requestJson<{ items: SyncedHighlightRecord[] }>(
    '/api/me/highlights',
    idToken,
  )
  if (!Array.isArray(response.items)) {
    throw new Error('La respuesta de sincronización no tiene el formato esperado.')
  }

  await Promise.all(
    response.items.map((record) => applySyncedHighlightRecord(ownerId, record)),
  )
  await acknowledgeHighlightChanges(
    ownerId,
    pendingChanges.map(({ id, updatedAt }) => ({ id, updatedAt })),
  )

  return response.items.filter((item) => !item.deletedAt).length
}
