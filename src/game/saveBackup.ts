import { decodeProfile, PROFILE_KEY, type Profile } from './profile'
import { decodePresentation, PRESENTATION_KEY, PRESENTATION_VERSION, type Presentation } from './presentation'

export const MAX_BACKUP_BYTES = 128 * 1024
export interface Backup { profile: Profile; presentation: Presentation }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

export function encodeBackup({ profile, presentation }: Backup) {
  return JSON.stringify({
    format: 'grout-save', version: 1, profile, presentation: { version: PRESENTATION_VERSION, ...presentation },
  }, null, 2)
}

export function decodeBackup(text: string): Backup {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) throw new Error('Backup is too large')
  const envelope: unknown = JSON.parse(text)
  if (!isRecord(envelope) || envelope.format !== 'grout-save' || envelope.version !== 1) throw new Error('Unsupported backup')
  const { profile, presentation } = envelope
  if (!isRecord(profile) || (profile.version !== 1 && profile.version !== 2)
    || !Number.isFinite(profile.version === 1 ? profile.points ?? profile.xp : profile.xp)
    || !isRecord(profile.stats) || typeof profile.name !== 'string'
    || !isRecord(presentation) || (presentation.version !== undefined && presentation.version !== PRESENTATION_VERSION)) {
    throw new Error('Invalid profile or settings')
  }
  return { profile: decodeProfile(JSON.stringify(profile)), presentation: decodePresentation(presentation) }
}

export function storeBackup(backup: Backup, storage: Storage = localStorage) {
  const previousProfile = storage.getItem(PROFILE_KEY)
  storage.setItem(PROFILE_KEY, JSON.stringify(backup.profile))
  try {
    storage.setItem(PRESENTATION_KEY, JSON.stringify({ version: PRESENTATION_VERSION, ...backup.presentation }))
  } catch (error) {
    if (previousProfile === null) storage.removeItem(PROFILE_KEY)
    else storage.setItem(PROFILE_KEY, previousProfile)
    throw error
  }
}
