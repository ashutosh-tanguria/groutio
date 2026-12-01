// Chromium's live WebM header has an unknown-length Segment and an Info element
// before any seek table. Add Duration only to that layout; other headers pass through.
export async function withWebmDuration(blob: Blob, seconds: number): Promise<Blob> {
  if (!blob.type.startsWith('video/webm') || !(seconds > 0)) return blob
  const header = new Uint8Array(await blob.slice(0, 1024).arrayBuffer())
  const view = new DataView(header.buffer)
  if (header.length < 32 || view.getUint32(0) !== 0x1a45dfa3 || header[4] < 0x80) return blob
  const segment = 5 + (header[4] & 0x7f)
  if (segment + 17 > header.length || view.getUint32(segment) !== 0x18538067
    || header[segment + 4] !== 1 || !header.slice(segment + 5, segment + 12).every(byte => byte === 255)) return blob
  const info = segment + 12
  if (view.getUint32(info) !== 0x1549a966 || header[info + 4] < 0x80) return blob
  const size = header[info + 4] & 0x7f
  const end = info + 5 + size
  if (size + 11 >= 127 || end > header.length) return blob
  let timestampScale = 1_000_000
  for (let at = info + 5; at < end;) {
    const first = header[at]
    const idSize = first >= 128 ? 1 : first >= 64 ? 2 : first >= 32 ? 3 : 4
    const length = header[at + idSize] - 128
    if (length < 0 || !Number.isInteger(length) || at + idSize + 1 + length > end) return blob
    if (header[at] === 0x44 && header[at + 1] === 0x89) return blob
    if (header[at] === 0x2a && header[at + 1] === 0xd7 && header[at + 2] === 0xb1) {
      timestampScale = 0
      for (let i = 0; i < length; i++) timestampScale = timestampScale * 256 + header[at + idSize + 1 + i]
    }
    at += idSize + 1 + length
  }
  if (!timestampScale) return blob
  const duration = new Uint8Array([0x44, 0x89, 0x88, 0, 0, 0, 0, 0, 0, 0, 0])
  new DataView(duration.buffer).setFloat64(3, seconds * 1e9 / timestampScale)
  header[info + 4] = 0x80 + size + duration.length
  return new Blob([header.slice(0, end), duration, blob.slice(end)], { type: blob.type })
}
