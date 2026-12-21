// Splits a Product's Shopify description into the parts the product page shows in different places.
// The partner writes descriptions as a few opening paragraphs, then short headed parts, each heading a bold
// line on its own ("What's included", "Details", "Styling", "Shipping & care") or a real heading. The page
// shows the opening under the title and puts each headed part in its own accordion, so nothing appears twice.

export type SectionKey = 'included' | 'details' | 'styling' | 'care'

export interface DescriptionSections {
  /** The paragraphs before the first heading, as HTML. */
  introHtml: string
  /** The same, as plain text. */
  introText: string
  /** Each headed part's HTML, without its heading. A part with an unknown heading joins `details`. */
  sections: Partial<Record<SectionKey, string>>
}

const KEYS: [SectionKey, RegExp][] = [
  ['included', /\b(included|includes|in the (box|set)|comes with|set contents)\b/i],
  ['styling', /\b(styl(e|ing)|how to wear|wear it)\b/i],
  ['care', /\b(shipping|delivery|care|returns)\b/i],
  ['details', /\b(details?|specifications?|measurements?|dimensions?|materials?|size)\b/i],
]

/** The heading's words when `el` is a heading: an h1–h6, or a paragraph holding only bold text. */
function headingText(el: Element): string | null {
  if (/^H[1-6]$/.test(el.tagName)) return (el.textContent ?? '').trim() || null
  if (el.tagName !== 'P' || el.children.length !== 1) return null
  const only = el.children[0]
  if (!/^(STRONG|B)$/.test(only.tagName)) return null
  const text = (el.textContent ?? '').trim()
  return text && text === (only.textContent ?? '').trim() && text.length <= 40 ? text : null
}

export function sectionFor(heading: string): SectionKey {
  return KEYS.find(([, re]) => re.test(heading))?.[0] ?? 'details'
}

const text = (html: string, doc: Document) => {
  const box = doc.createElement('div')
  box.innerHTML = html
  return [...box.children].map((c) => (c.textContent ?? '').trim()).filter(Boolean).join(' ') || (box.textContent ?? '').trim()
}

/** Splits already-sanitised description HTML. */
export function splitDescription(html: string): DescriptionSections {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const intro: string[] = []
  const parts: Partial<Record<SectionKey, string[]>> = {}
  let current: SectionKey | null = null
  for (const node of [...doc.body.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE && !(node.textContent ?? '').trim()) continue
    const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : null
    const heading = el ? headingText(el) : null
    if (heading) {
      current = sectionFor(heading)
      parts[current] ??= []
      continue
    }
    const piece = el ? el.outerHTML : (node.textContent ?? '')
    if (current) parts[current]!.push(piece)
    else intro.push(piece)
  }
  const introHtml = intro.join('')
  const sections: Partial<Record<SectionKey, string>> = {}
  for (const [key, list] of Object.entries(parts) as [SectionKey, string[]][]) {
    const joined = list.join('')
    if (text(joined, doc)) sections[key] = joined
  }
  return { introHtml, introText: text(introHtml, doc), sections }
}
