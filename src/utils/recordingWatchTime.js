export const recordingWatchTime = (value) => {
  if (value == null) return 'Watch time unavailable'
  const seconds = Math.max(0, Math.floor(Number(value) || 0))
  const hours = Math.floor(seconds / 3600)
  return [hours ? `${hours}h` : '', `${Math.floor(seconds / 60) % 60}m`, `${seconds % 60}s`]
    .filter(Boolean).join(' ')
}
