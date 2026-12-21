import { describe, expect, it } from 'vitest'
import { sectionFor, splitDescription } from './description-sections'

// The shape the partner writes in Shopify (Hariali Earrings, Dec 2026): opening paragraphs, then bold lines as headings.
const HARIALI =
  '<p>Hariali means fresh greenery.</p><p>A mint oval centre in gold-tone filigree.</p>' +
  "<p><strong>What's included</strong></p><ul><li>Pair of earrings</li></ul>" +
  '<p><strong>Details</strong></p><ul><li>Finish: gold-tone</li><li>SKU: HOM-ERG-GMC-11</li></ul>' +
  '<p><strong>Styling</strong></p><ul><li>Mint and red, fresh and festive.</li></ul>' +
  '<p><strong>Shipping &amp; care</strong></p><p>Ships within 1 business day, tracked.</p>'

describe('splitDescription', () => {
  it('puts the opening paragraphs in the intro and each headed part in its own section', () => {
    const d = splitDescription(HARIALI)
    expect(d.introText).toBe('Hariali means fresh greenery. A mint oval centre in gold-tone filigree.')
    expect(d.introHtml).toBe('<p>Hariali means fresh greenery.</p><p>A mint oval centre in gold-tone filigree.</p>')
    expect(d.sections).toEqual({
      included: '<ul><li>Pair of earrings</li></ul>',
      details: '<ul><li>Finish: gold-tone</li><li>SKU: HOM-ERG-GMC-11</li></ul>',
      styling: '<ul><li>Mint and red, fresh and festive.</li></ul>',
      care: '<p>Ships within 1 business day, tracked.</p>',
    })
  })

  it('takes real headings too, and puts parts with other headings under details', () => {
    const d = splitDescription('<p>Intro.</p><h3>Size</h3><p>5 cm drop.</p><h4>Story</h4><p>Made in Jaipur.</p>')
    expect(d.sections).toEqual({ details: '<p>5 cm drop.</p><p>Made in Jaipur.</p>' })
  })

  it('keeps a description with no headings whole, as the intro', () => {
    const d = splitDescription('<p>One paragraph with <strong>bold words</strong> inside it.</p>')
    expect(d.introText).toBe('One paragraph with bold words inside it.')
    expect(d.sections).toEqual({})
  })

  it('drops a heading with nothing under it, and handles an empty description', () => {
    expect(splitDescription('<p>Intro.</p><p><strong>Styling</strong></p>').sections).toEqual({})
    expect(splitDescription('')).toEqual({ introHtml: '', introText: '', sections: {} })
  })

  it('reads common heading wordings', () => {
    expect(['In the box', 'Set includes', 'How to wear it', 'Care', 'Delivery', 'Measurements', 'Materials'].map(sectionFor)).toEqual([
      'included',
      'included',
      'styling',
      'care',
      'care',
      'details',
      'details',
    ])
  })
})
