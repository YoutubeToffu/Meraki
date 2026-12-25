const { test } = require('node:test')
const assert = require('node:assert/strict')
const { planDays, nextFreeDay, zonedTime, localDay, movedTime, carouselDays } = require('./schedule.ts')

test('plans the chosen weekdays from tomorrow and skips days that already have a post', () => {
  const now = new Date('2026-12-24T19:00:00Z') // a Thursday
  const days = planDays({ now, timezone: 'America/New_York', postsPerWeek: 5, taken: ['2026-12-28'] })
  assert.equal(days[0], '2026-12-25')
  assert.equal(days[1], '2026-12-29')
  assert.equal(days.at(-1), '2027-01-22')
  assert.equal(days.some((d) => [0, 6].includes(new Date(d).getUTCDay())), false)
  assert.equal(planDays({ now, timezone: 'UTC', postsPerWeek: 7, taken: [] }).length, 30)
})

test('gives one post a week several pictures, and prefers topics that teach', () => {
  const posts = [
    { day: '2026-12-28', theme: 'Question' }, // Monday
    { day: '2026-12-30', theme: 'Tip' },
    { day: '2027-01-03', theme: 'Service' }, // Sunday of the same week
    { day: '2027-01-04', theme: 'Question' },
    { day: '2027-01-05', theme: 'Season' },
    { day: '2027-01-06', theme: 'Meet us' },
  ]
  assert.deepEqual(carouselDays(posts), ['2026-12-30', '2027-01-05'])
  assert.deepEqual(carouselDays([]), [])
})

test('uses the day in the customer time zone', () => {
  assert.equal(localDay(new Date('2026-12-25T03:00:00Z'), 'America/New_York'), '2026-12-24')
  assert.equal(localDay(new Date('2026-12-24T19:00:00Z'), 'Asia/Kolkata'), '2026-12-25')
})

test('keeps the wall-clock time across clock changes', () => {
  assert.equal(zonedTime('2027-03-13', '10:00', 'America/New_York').toISOString(), '2027-03-13T15:00:00.000Z')
  assert.equal(zonedTime('2027-03-14', '10:00', 'America/New_York').toISOString(), '2027-03-14T14:00:00.000Z')
  assert.equal(zonedTime('2026-12-25', '10:00', 'Asia/Kolkata').toISOString(), '2026-12-25T04:30:00.000Z')
})

test('moves a post to the same day and time in a new time zone', () => {
  const newYork = { timezone: 'America/New_York', postTime: '10:00' }
  const delhi = { timezone: 'Asia/Kolkata', postTime: '10:00' }
  assert.equal(movedTime(new Date('2026-12-28T15:00:00Z'), newYork, delhi).toISOString(), '2026-12-28T04:30:00.000Z')
  // 6:30 PM was picked for this post only, so a new usual time leaves it alone
  const later = { timezone: 'America/New_York', postTime: '12:00' }
  assert.equal(movedTime(new Date('2026-12-28T23:30:00Z'), newYork, later).toISOString(), '2026-12-28T23:30:00.000Z')
  assert.equal(movedTime(new Date('2026-12-28T15:00:00Z'), newYork, later).toISOString(), '2026-12-28T17:00:00.000Z')
})

test('finds the next free day', () => {
  const now = new Date('2026-12-24T12:00:00Z')
  assert.equal(nextFreeDay({ now, timezone: 'UTC', taken: ['2026-12-25', '2026-12-26'] }), '2026-12-27')
})
