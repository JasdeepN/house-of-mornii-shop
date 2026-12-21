// What the dev store's "Highlight problems" button flags. Pure functions over the Catalog shapes, so
// they are easy to test; DevStoreBanner maps them onto the page. Only bundled into dev builds (App.tsx).

import { PRODUCT_FIELDS, formatMoney, type CollectionSummary, type Product, type ProductSummary, type ShopifyImage, type ShopifyMoney } from '@/lib/shopify'

/** missing: something to fill in. wrong: something shown that is incorrect or broken. sample: words for show only. */
export type FindingKind = 'missing' | 'wrong' | 'sample'

export interface Finding {
  kind: FindingKind
  text: string
  /** Where on a Product page it belongs: the photos, or the title, price and details beside them. */
  area?: 'photos' | 'info'
}

export const KIND_LABEL: Record<FindingKind, string> = { missing: 'Missing', wrong: 'Wrong', sample: 'Sample' }

const isFree = (m: ShopifyMoney | null | undefined) => {
  if (!m) return true
  const n = Number(m.amount)
  return !Number.isFinite(n) || n <= 0
}

function photoFindings(photos: ShopifyImage[], full: boolean): Finding[] {
  if (!photos.length) return [{ kind: 'missing', text: 'No photo', area: 'photos' }]
  const out: Finding[] = []
  if (full && photos.length === 1) out.push({ kind: 'missing', text: 'Only one photo', area: 'photos' })
  const noAlt = photos.filter((p) => !p.altText?.trim()).length
  if (noAlt) {
    const text =
      noAlt === photos.length && photos.length === 1
        ? 'Photo has no alt text in Shopify'
        : full
          ? `${noAlt} of ${photos.length} photos have no alt text in Shopify`
          : 'A photo has no alt text in Shopify'
    out.push({ kind: 'missing', text, area: 'photos' })
  }
  return out
}

function summaryPhotos(p: ProductSummary): ShopifyImage[] {
  return p.images.length ? p.images : p.featuredImage ? [p.featuredImage] : []
}

function priceFindings(p: ProductSummary): Finding[] {
  if (!isFree(p.price.min)) return []
  const shown = p.price.min ? formatMoney(p.price.min) : 'no price'
  return [{ kind: 'wrong', text: p.price.isRange ? `Lowest price is ${shown}` : `Price is ${shown}`, area: 'info' }]
}

function textFindings(p: ProductSummary): Finding[] {
  const out: Finding[] = []
  if (!p.productType.trim()) out.push({ kind: 'missing', text: 'No product type (shows as "Jewellery")', area: 'info' })
  if (!p.description.trim()) out.push({ kind: 'missing', text: 'No description', area: 'info' })
  return out
}

/** A Product card in a listing. Listings carry at most two photos, so the photo count isn't judged here. */
export function productCardFindings(p: ProductSummary): Finding[] {
  return [...priceFindings(p), ...photoFindings(summaryPhotos(p), false), ...textFindings(p)]
}

/** A Product page, which has every photo, Variant and detail field. */
export function productPageFindings(p: Product): Finding[] {
  const out: Finding[] = [...priceFindings(p), ...photoFindings(summaryPhotos(p), true), ...textFindings(p)]

  const filled = new Set(p.specs.map((s) => s.key))
  const empty = PRODUCT_FIELDS.filter((f) => !filled.has(f.key)).map((f) => f.name)
  if (empty.length) out.push({ kind: 'missing', text: `Empty detail fields: ${empty.join(', ')}`, area: 'info' })

  if (!p.primaryCollection) out.push({ kind: 'missing', text: 'Not in any collection', area: 'info' })

  // A Variant priced at $0 when the Product itself isn't (that case is reported above).
  if (!isFree(p.price.min)) {
    for (const v of p.variants) {
      if (isFree(v.price)) out.push({ kind: 'wrong', text: `"${v.title}" is priced ${formatMoney(v.price)}`, area: 'info' })
    }
  }

  // Some Variants have their own photo and others don't, so picking those options keeps the old photo.
  if (p.variants.length > 1) {
    const withPhoto = p.variants.filter((v) => v.image)
    const without = p.variants.filter((v) => !v.image)
    if (withPhoto.length && without.length) {
      out.push({ kind: 'missing', text: `No photo for ${without.map((v) => `"${v.title}"`).join(', ')}`, area: 'photos' })
    }
  }
  return out
}

/** A Collection card or a Collection page. */
export function collectionFindings(c: CollectionSummary): Finding[] {
  const out: Finding[] = []
  if (!c.image) out.push({ kind: 'missing', text: 'No collection photo' })
  if (!c.description.trim()) out.push({ kind: 'missing', text: 'No collection description' })
  return out
}

/** A finding read off the page itself rather than from Shopify data. */
export interface PageFinding extends Finding {
  el: Element
}

/** An element's words with a space between separate pieces of text, so "Reception" and "Sangeet" don't run together. */
function words(el: Element): string {
  const doc = el.ownerDocument
  const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const parts: string[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push(n.textContent ?? '')
  return parts.join(' ')
}

const PLACEHOLDER = /\b(lorem ipsum|placeholder|todo|tbd|coming soon)\b/i

/** Words that are only for show (Sample tags), photos that didn't load, links to nowhere and placeholder text. */
export function pageFindings(root: ParentNode, skip: (el: Element) => boolean = () => false): PageFinding[] {
  const out: PageFinding[] = []

  for (const tag of root.querySelectorAll('span')) {
    if (skip(tag) || tag.textContent?.trim() !== 'Sample' || !String(tag.getAttribute('class') ?? '').includes('rounded-full')) continue
    const box = tag.parentElement ?? tag
    const context = words(box).replace(/\bSample\b/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)
    out.push({ kind: 'sample', el: box, text: context ? `For show only, not real data: "${context}"` : 'For show only, not real data' })
  }

  for (const img of root.querySelectorAll('img')) {
    if (skip(img) || !img.getAttribute('src')) continue
    if (img.complete && img.naturalWidth === 0) out.push({ kind: 'wrong', el: img.parentElement ?? img, text: "Photo didn't load" })
  }

  for (const a of root.querySelectorAll('a')) {
    if (skip(a)) continue
    const href = a.getAttribute('href')
    if (href === '#' || href === '') out.push({ kind: 'wrong', el: a, text: `Link goes nowhere: "${(a.textContent ?? '').trim().slice(0, 40)}"` })
  }

  const doc = (root as Node).ownerDocument ?? (root as Document)
  const walker = doc.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.parentElement
    if (!parent || skip(parent) || parent.closest('script, style')) continue
    const match = n.textContent?.match(PLACEHOLDER)
    if (match) out.push({ kind: 'wrong', el: parent, text: `Placeholder text: "${(n.textContent ?? '').trim().slice(0, 50)}"` })
  }
  return out
}
