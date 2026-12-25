// Works out which days get a post. Dates are plain YYYY-MM-DD in the customer's own time zone.

export const PLAN_DAYS = 30
export const POSTS_PER_WEEK = [3, 5, 7] as const
const WEEKDAYS: Record<number, number[]> = { 3: [1, 3, 5], 5: [1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] }

export function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

function partsIn(tz: string, date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date)
  return Object.fromEntries(parts.map((p) => [p.type, p.value])) as Record<string, string>
}

export function localDay(date: Date, tz: string): string {
  const p = partsIn(tz, date)
  return `${p.year}-${p.month}-${p.day}`
}

export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// The moment a wall-clock time happens in a time zone, including across clock changes.
export function zonedTime(day: string, time: string, tz: string): Date {
  const wanted = Date.parse(`${day}T${time}:00Z`)
  let guess = wanted
  for (let i = 0; i < 2; i++) {
    const p = partsIn(tz, new Date(guess))
    const shown = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`)
    guess += wanted - shown
  }
  return new Date(guess)
}

export function planDays(opts: { now: Date; timezone: string; postsPerWeek: number; taken: string[] }): string[] {
  const weekdays = WEEKDAYS[opts.postsPerWeek] ?? WEEKDAYS[5]
  const taken = new Set(opts.taken)
  const today = localDay(opts.now, opts.timezone)
  const days: string[] = []
  for (let i = 1; i <= PLAN_DAYS; i++) {
    const day = addDays(today, i)
    if (weekdays.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !taken.has(day)) days.push(day)
  }
  return days
}

// Topics that teach something fill several pictures best
const STEP_THEMES = ['Tip', 'Common mistake', 'Service']

// One post a week gets several pictures to swipe through. Weeks start on Monday.
export function carouselDays(posts: { day: string; theme: string }[]): string[] {
  const weeks = new Map<string, { day: string; theme: string }[]>()
  for (const post of posts) {
    const weekday = (new Date(`${post.day}T00:00:00Z`).getUTCDay() + 6) % 7
    const monday = addDays(post.day, -weekday)
    weeks.set(monday, [...(weeks.get(monday) ?? []), post])
  }
  return Array.from(weeks.values()).map((week) => (week.find((p) => STEP_THEMES.includes(p.theme)) ?? week[Math.floor(week.length / 2)]).day)
}

interface PostingTime { timezone: string; postTime: string }

// Where a planned post lands when the owner changes the time zone or the usual time. It keeps its
// day and clock time in the new zone. A time chosen for that one post stays as it is.
export function movedTime(at: Date, before: PostingTime, after: PostingTime): Date {
  const p = partsIn(before.timezone, at)
  const time = `${p.hour}:${p.minute}`
  return zonedTime(`${p.year}-${p.month}-${p.day}`, time === before.postTime ? after.postTime : time, after.timezone)
}

// The next day from tomorrow without a post, for a post whose own day has passed.
export function nextFreeDay(opts: { now: Date; timezone: string; taken: string[] }): string {
  const taken = new Set(opts.taken)
  let day = addDays(localDay(opts.now, opts.timezone), 1)
  while (taken.has(day)) day = addDays(day, 1)
  return day
}
