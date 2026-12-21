import { describe, expect, it } from 'vitest'
import { PRODUCT_FIELDS, PRODUCT_FIELDS_SELECTION, toProductSpecs } from './product-fields'

describe('PRODUCT_FIELDS_SELECTION', () => {
  it('asks for every field under one alias', () => {
    expect(PRODUCT_FIELDS_SELECTION).toMatch(/^details: metafields\(identifiers: \[/)
    for (const f of PRODUCT_FIELDS) expect(PRODUCT_FIELDS_SELECTION).toContain(`key: "${f.key}"`)
  })
})

describe('toProductSpecs', () => {
  it('is empty when nothing is filled in', () => {
    expect(toProductSpecs(undefined)).toEqual([])
    expect(toProductSpecs([null, null, null, null, null])).toEqual([])
  })

  it('keeps filled fields in the set order, with their labels', () => {
    const specs = toProductSpecs([
      { key: 'clasp_type', value: 'Adjustable cord tie', type: 'single_line_text_field' },
      null,
      { key: 'base_metal', value: ' Brass ', type: 'single_line_text_field' },
      { key: 'plating', value: '', type: 'single_line_text_field' },
    ])
    expect(specs).toEqual([
      { key: 'base_metal', label: 'Base metal', value: 'Brass' },
      { key: 'clasp_type', label: 'Clasp type', value: 'Adjustable cord tie' },
    ])
  })

  it('reads a weight as a number and a short unit', () => {
    expect(toProductSpecs([{ key: 'weight', value: '{"value":12.5,"unit":"GRAMS"}', type: 'weight' }])).toEqual([
      { key: 'weight', label: 'Weight', value: '12.5 g' },
    ])
    expect(toProductSpecs([{ key: 'weight', value: 'not json', type: 'weight' }])).toEqual([])
  })

  it('ignores fields it does not know', () => {
    expect(toProductSpecs([{ key: 'colour', value: 'Green', type: 'single_line_text_field' }])).toEqual([])
  })
})
