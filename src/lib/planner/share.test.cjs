const { test } = require('node:test')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { shareToken, sharedId } = require('./share.ts')

test('a plan link leads back to its plan and never shows the id', () => {
  const id = randomBytes(24).toString('base64url')
  const token = shareToken(id)
  assert.equal(sharedId(token), id)
  assert.equal(shareToken(id), token)
  assert.equal(token.includes(id), false)
})

test('a changed or made-up link leads nowhere', () => {
  const token = shareToken(randomBytes(24).toString('base64url'))
  assert.equal(sharedId((token[0] === 'A' ? 'B' : 'A') + token.slice(1)), null)
  assert.equal(sharedId(randomBytes(24).toString('base64url')), null)
  assert.equal(sharedId(''), null)
})
