import { maxClipBytes, type Clip } from './recorder'

export type SavedClip = Clip & { id: string; title: string }
export const mediaLimit = { count: 12, bytes: 120 * 1024 * 1024 }

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function open() {
  const request = indexedDB.open('grout.media', 1)
  request.onupgradeneeded = () => request.result.createObjectStore('clips', { keyPath: 'id' })
  return result(request)
}

function validClip(value: unknown): value is SavedClip {
  if (!value || typeof value !== 'object') return false
  const clip = value as SavedClip
  return typeof clip.id === 'string' && typeof clip.title === 'string' && clip.title.length <= 60
    && typeof clip.mode === 'string' && typeof clip.match === 'string' && typeof clip.audio === 'boolean'
    && Number.isFinite(clip.created) && (clip.caption === undefined || typeof clip.caption === 'string' && clip.caption.length <= 120)
    && (clip.highlight === undefined || typeof clip.highlight === 'string')
    && (clip.framing === undefined || Array.isArray(clip.framing) && clip.framing.length <= 340
      && clip.framing.every(point => point && Number.isFinite(point.seconds) && Number.isFinite(point.x) && Number.isFinite(point.y)))
    && Number.isFinite(clip.seconds) && clip.seconds > 0 && clip.seconds <= 65
    && clip.blob instanceof Blob && clip.blob.size > 0 && clip.blob.size <= maxClipBytes
    && /^(video\/webm|video\/mp4)(;|$)/.test(clip.blob.type)
    && Number.isInteger(clip.width) && clip.width > 0 && clip.width <= 1920
    && Number.isInteger(clip.height) && clip.height > 0 && clip.height <= 1920
}

export function checkCapacity(count: number, bytes: number, newBytes: number) {
  if (newBytes > maxClipBytes || newBytes <= 0) throw new Error('This clip is empty or exceeds the clip limit.')
  if (count >= mediaLimit.count || bytes + newBytes > mediaLimit.bytes) {
    throw new Error('The local gallery is full. Download or delete a saved clip first.')
  }
}

async function useStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => Promise<T>) {
  const db = await open()
  try {
    const tx = db.transaction('clips', mode)
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    const [value] = await Promise.all([action(tx.objectStore('clips')), done])
    return value
  } finally { db.close() }
}

export async function listClips() {
  const rows: unknown[] = await useStore('readonly', store => result(store.getAll()))
  return {
    clips: rows.filter(validClip).sort((a, b) => b.created - a.created),
    damaged: rows.flatMap(row => !validClip(row) && row && typeof row === 'object' && 'id' in row && typeof row.id === 'string' ? [row.id] : []),
  }
}

export function saveClip(clip: Clip) {
  const saved: SavedClip = { ...clip, id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: (clip.highlight?.replaceAll('-', ' ') || `${clip.mode} gameplay`).slice(0, 60) }
  if (!validClip(saved)) return Promise.reject(new Error('This recording format or size is unsupported.'))
  return useStore('readwrite', store => {
    // Check and write on the same transaction so simultaneous tabs share the limit.
    return new Promise<SavedClip>((resolve, reject) => {
      const request = store.getAll()
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        try {
          const rows: unknown[] = request.result
          checkCapacity(rows.length, rows.filter(validClip).reduce((sum, row) => sum + row.blob.size, 0), saved.blob.size)
          const write = store.add(saved)
          write.onerror = () => reject(write.error)
          write.onsuccess = () => resolve(saved)
        } catch (error) { reject(error) }
      }
    })
  })
}

export function renameClip(id: string, value: string) {
  const title = value.trim().slice(0, 60)
  if (!title) return Promise.reject(new Error('Enter a clip name.'))
  return useStore('readwrite', store => new Promise<void>((resolve, reject) => {
    const read = store.get(id)
    read.onerror = () => reject(read.error)
    read.onsuccess = () => {
      if (!validClip(read.result)) { reject(new Error('This clip is unavailable.')); return }
      const write = store.put({ ...read.result, title })
      write.onerror = () => reject(write.error)
      write.onsuccess = () => resolve()
    }
  }))
}

export function deleteClip(id: string) {
  return useStore('readwrite', store => result(store.delete(id)))
}
