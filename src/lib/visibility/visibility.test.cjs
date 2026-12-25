const { test } = require('node:test')
const assert = require('node:assert/strict')
const { analyze, isBlocked } = require('./analyze.ts')
const { questionsFor, readAnswer } = require('./answers.ts')

const site = (html, more = {}) => ({
  home: { url: 'https://cake.example/', html, ms: 400, robotsHeader: null },
  text: html.replace(/<[^>]+>/g, ' '), needsBrowser: false, pages: [], brokenLinks: [], robots: null, hasSitemap: true, business: null, ...more,
})
const failing = (s) => analyze(s).filter((f) => !f.ok).map((f) => f.id)

const GOOD = `<html><head><title>Birthday Cakes in Trenton | Cake Shop</title>
<meta name="description" content="Fresh birthday and wedding cakes baked every morning in Trenton. Order online or call us.">
<meta name='viewport' content='width=device-width, initial-scale=1'><meta property="og:image" content="/a.jpg">
<script type="application/ld+json">{"@graph":[{"@type":"Bakery","name":"Cake Shop","telephone":"1"}]}</script></head>
<body><h1>Cakes in Trenton</h1><img src="a.jpg" alt=""><a href="tel:+16095550100">Call</a><h2>Do you deliver?</h2><h2>How do I order?</h2></body></html>`

test('finds nothing to fix on a good page', () => {
  assert.deepEqual(failing(site(GOOD, { business: { name: 'Cake Shop', description: 'Cakes', area: 'Trenton, New Jersey' } })), [])
})

test('names what is missing on a bare page', () => {
  const bad = failing(site('<title>Home</title><meta name="robots" content="noindex"><img src="a.jpg"><p>Call (609) 555-0100</p>', {
    home: { url: 'http://cake.example/', html: '<title>Home</title><meta name="robots" content="noindex"><img src="a.jpg">', ms: 5000, robotsHeader: null },
    hasSitemap: false, brokenLinks: ['http://cake.example/old'], business: { name: 'Cake', description: 'x', area: 'Trenton' },
  }))
  assert.deepEqual(bad, ['hidden', 'secure', 'title', 'description', 'heading', 'area', 'sitemap', 'phone-view', 'phone', 'speed', 'pictures', 'broken-links', 'share-picture', 'business-data', 'questions'])
})

test('the code to paste cannot be ended early by a description', () => {
  const f = analyze(site('<p></p>', { business: { name: 'A', description: '</script><b>', area: null } })).find((x) => x.id === 'business-data')
  assert.equal(f.copy.text.match(/<\/script>/g).length, 1)
})

test('reads robots.txt groups', () => {
  assert.equal(isBlocked('User-agent: *\nDisallow: /', 'Googlebot'), true)
  assert.equal(isBlocked('User-agent: *\nDisallow:\n', 'Googlebot'), false)
  assert.equal(isBlocked('User-agent: *\nDisallow: /admin', 'Googlebot'), false)
  assert.equal(isBlocked('User-agent: GPTBot\nUser-agent: OAI-SearchBot\nDisallow: / # no\n\nUser-agent: *\nAllow: /', 'OAI-SearchBot'), true)
  assert.equal(isBlocked('User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /', 'Googlebot'), false)
  assert.equal(isBlocked(null, 'Googlebot'), false)
})

test('asks at most three searches and one question by name', () => {
  const q = questionsFor({ name: 'Cake Shop', industry: 'Bakery', area: 'Trenton', services: ['bakery', 'Wedding cakes', 'Pies', 'Bread'], website: null })
  assert.deepEqual(q.map((x) => x.question), [
    'Which bakery businesses do you recommend in Trenton?', 'Who is good for wedding cakes in Trenton?', 'Who is good for pies in Trenton?', 'What do you know about Cake Shop in Trenton?',
  ])
})

test('knows when the business is named', () => {
  const q = { question: 'q', about: 'search' }
  const read = (answer, sources = [], name = "Joe's Cake Shop, LLC") => readAnswer(q, answer, sources, { name, website: 'https://www.joes.example' })
  assert.equal(read('Try **Joe’s Cake Shop** first.').named, true)
  assert.equal(read('Try Joes Cake Shoppe.').named, false)
  assert.equal(read('See [this list](https://x.example/joes-cake-shop).').named, false)
  assert.equal(read('x', [{ title: 'a', url: 'https://order.joes.example/menu' }]).usesWebsite, true)
  assert.equal(read('x', [{ title: 'a', url: 'https://notjoes.example/' }]).usesWebsite, false)
})
