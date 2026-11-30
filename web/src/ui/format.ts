// Dates and words as the mockup writes them: "Today, 2:40 pm", "Sat 28 Nov".

const DAY = 86_400_000

function startOfDay(t: number) {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export const daysAgo = (t: number, now = Date.now()) => Math.round((startOfDay(now) - startOfDay(t)) / DAY)

export function time(t: number): string {
  return new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(t)).replace(/\s?([ap])m/i, ' $1m').toLowerCase()
}

export function shortDate(t: number): string {
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(t)).replace(',', '')
}

export function dayMonth(t: number): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(t))
}

/** "Today", "Yesterday" or "Sat 28 Nov". */
export function dayName(t: number, now = Date.now()): string {
  const d = daysAgo(t, now)
  return d === 0 ? 'Today' : d === 1 ? 'Yesterday' : shortDate(t)
}

/** "Today, 9:12 am", "Yesterday", "Sat 28 Nov". */
export function when(t: number, now = Date.now()): string {
  return daysAgo(t, now) === 0 ? `Today, ${time(t)}` : dayName(t, now)
}

export function greeting(now = new Date()): string {
  const h = now.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export const moodLabel = (m: string) =>
  m === 'positive' ? 'Positive mood' : m === 'negative' ? 'Negative mood' : m === 'neutral' ? 'Neutral mood' : 'Mood unclear'

export const moodIcon = (m: string) => (m === 'positive' ? 'smile' : m === 'negative' ? 'rain' : 'circle') as 'smile' | 'rain' | 'circle'

export const urgencyTitle = (u?: string) =>
  u === 'vet_urgent' ? 'See a vet today' : u === 'vet_soon' ? 'See a vet soon' : u === 'none' ? 'Nothing more found' : 'Keep an eye on it'

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)
