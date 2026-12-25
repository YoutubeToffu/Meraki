'use client'

import { useEffect, useRef } from 'react'
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Pilcrow } from 'lucide-react'
import { htmlToMarkdown } from './html-to-markdown'

const TOOLS = [
  { label: 'Text', icon: Pilcrow, command: 'formatBlock', value: 'p' },
  { label: 'Heading', icon: Heading2, command: 'formatBlock', value: 'h2' },
  { label: 'Bold', icon: Bold, command: 'bold' },
  { label: 'Italic', icon: Italic, command: 'italic' },
  { label: 'List', icon: List, command: 'insertUnorderedList' },
  { label: 'Numbered list', icon: ListOrdered, command: 'insertOrderedList' },
]

/** The article as it will look, editable in place. */
export function ArticleEditor({ html, readOnly, onChange }: { html: string; readOnly: boolean; onChange: (markdown: string) => void }) {
  const ref = useRef<HTMLDivElement>(null)

  // Set once per loaded text. React must not touch it while someone is typing.
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = html
  }, [html])

  const changed = () => ref.current && onChange(htmlToMarkdown(ref.current))

  const run = (command: string, value?: string) => {
    ref.current?.focus()
    // Old, but every browser has it, and it keeps undo working
    document.execCommand(command, false, value)
    changed()
  }

  const addLink = () => {
    const selection = window.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null
    if (!range || range.collapsed || !ref.current?.contains(range.commonAncestorContainer)) {
      window.alert('Select the words that should become a link first.')
      return
    }
    const typed = window.prompt('Where should the link go?', 'https://')?.trim()
    if (!typed || typed === 'https://') return
    const url = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`
    if (!URL.canParse(url)) return window.alert('That does not look like a web address.')
    selection!.removeAllRanges()
    selection!.addRange(range)
    run('createLink', new URL(url).toString())
  }

  const button = 'rounded p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900'
  return (
    <div className="rounded-lg border bg-white">
      {!readOnly && (
        <div className="sticky top-0 z-10 flex flex-wrap gap-1 rounded-t-lg border-b bg-white p-2" role="toolbar" aria-label="Text style">
          {TOOLS.map((t) => (
            // Keeps the selected words selected while the button is pressed
            <button key={t.label} type="button" title={t.label} aria-label={t.label} className={button} onMouseDown={(e) => e.preventDefault()} onClick={() => run(t.command, t.value)}>
              <t.icon className="h-4 w-4" />
            </button>
          ))}
          <button type="button" title="Link" aria-label="Link" className={button} onMouseDown={(e) => e.preventDefault()} onClick={addLink}><Link2 className="h-4 w-4" /></button>
        </div>
      )}
      <div
        ref={ref}
        role="textbox"
        aria-multiline="true"
        aria-label="Article text"
        contentEditable={!readOnly}
        suppressContentEditableWarning
        onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')}
        onInput={changed}
        onPaste={(e) => {
          // Only the words, without the look of the page they came from
          e.preventDefault()
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
        }}
        onDrop={(e) => e.preventDefault()}
        className="prose prose-gray min-h-[300px] max-w-none p-5 focus:outline-none sm:p-8"
      />
    </div>
  )
}
