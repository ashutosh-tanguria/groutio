// Preserve a save the running version cannot read until the player explicitly replaces it.
export function canWriteSave(serialized: string | null, versions: readonly (number | undefined)[]) {
  if (serialized === null) return true
  try {
    const saved: unknown = JSON.parse(serialized)
    return !!saved && typeof saved === 'object' && !Array.isArray(saved)
      && versions.some(version => version === (saved as { version?: unknown }).version)
  } catch { return false }
}
