const { test } = require('node:test')
const assert = require('node:assert/strict')
const { markdownToHtml, keepOwnLinks, wordCount } = require('./markdown.ts')

test('turns the supported Markdown into HTML', () => {
  assert.equal(
    markdownToHtml('# Big\n\nHello **you** and *me*\nagain\n\n- one\n- two\n\n1. first\n\n2. second\n### Small'),
    '<h2>Big</h2>\n<p>Hello <strong>you</strong> and <em>me</em> again</p>\n<ul><li>one</li><li>two</li></ul>\n<ol><li>first</li><li>second</li></ol>\n<h3>Small</h3>',
  )
  assert.equal(markdownToHtml('[Us](https://a.com/x?b=1&c=2)'), '<p><a href="https://a.com/x?b=1&amp;c=2">Us</a></p>')
})

test('never lets code through', () => {
  const html = markdownToHtml('<script>alert(1)</script> [x](javascript:alert(1)) [y](https://a.com/"onclick="z) \\<b>')
  assert.equal(/<script|<b>|href="javascript|"onclick/.test(html), false)
})

test('keeps signs that were typed as text', () => {
  assert.equal(markdownToHtml('2 \\* 3 \\[a\\]\n\n\\- not a list\n\n1\\. nor this\n\n5 * 3 * 2'), '<p>2 * 3 [a]</p>\n<p>- not a list</p>\n<p>1. nor this</p>\n<p>5 * 3 * 2</p>')
})

test('drops links to other websites', () => {
  assert.equal(keepOwnLinks('[a](https://www.mine.com/x) [b](https://other.com)', 'https://mine.com'), '[a](https://www.mine.com/x) b')
  assert.equal(keepOwnLinks('[a](https://mine.com)', null), 'a')
})

test('counts words', () => {
  assert.equal(wordCount('## Two words\n\n- and three more'), 5)
})
