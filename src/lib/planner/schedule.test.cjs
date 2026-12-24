const { test } = require('node:test')
const assert = require('node:assert/strict')
const { planDays, nextFreeDay, zonedTime, localDay } = require('./schedule.ts')

test('plans the chosen weekdays from tomorrow and skips days that already have a post', () => {
  const now = new Date('2026-12-24T19:00:00Z') // a Thursday
  const days = planDays({ now, timezone: 'America/New_York', postsPerWeek: 5, taken: ['2026-12-28'] })
  assert.equal(days[0], '2026-12-25')
  assert.equal(days[1], '2026-12-29')
  assert.equal(days.at(-1), '2027-01-22')
  assert.equal(days.some((d) => [0, 6].includes(new Date(d).getUTCDay())), false)
  assert.equal(planDays({ now, timezone: 'UTC', postsPerWeek: 7, taken: [] }).length, 30)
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

test('finds the next free day', () => {
  const now = new Date('2026-12-24T12:00:00Z')
  assert.equal(nextFreeDay({ now, timezone: 'UTC', taken: ['2026-12-25', '2026-12-26'] }), '2026-12-27')
})
