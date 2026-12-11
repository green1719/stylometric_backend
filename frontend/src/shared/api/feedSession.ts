export function getFeedSession(): string {
  const saved = sessionStorage.getItem('stylometry-feed-session')
  if (saved) return saved
  const created = crypto.randomUUID()
  sessionStorage.setItem('stylometry-feed-session', created)
  return created
}
