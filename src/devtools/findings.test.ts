import { describe, expect, it } from 'vitest'
import { collectionFindings, pageFindings, productCardFindings, productPageFindings } from './findings'
import { collection, photo, product, summary } from './test-products'

const texts = (fs: { text: string }[]) => fs.map((f) => f.text)
const free = { min: { amount: '0.0', currencyCode: 'CAD' }, max: { amount: '0.0', currencyCode: 'CAD' }, isRange: false, compareAt: null, percentOff: 0 }

describe('productCardFindings', () => {
  it('finds nothing on a complete Product', () => {
    expect(productCardFindings(summary())).toEqual([])
  })

  it('flags a $0.00 price as wrong', () => {
    expect(productCardFindings(summary({ price: free }))).toEqual([{ kind: 'wrong', text: 'Price is $0.00', area: 'info' }])
  })

  it('flags no photo, a photo without alt text, no type and no description as missing', () => {
    expect(texts(productCardFindings(summary({ images: [], featuredImage: null, productType: '', description: ' ' })))).toEqual([
      'No photo',
      'No product type (shows as "Jewellery")',
      'No description',
    ])
    expect(texts(productCardFindings(summary({ images: [photo(), photo(null)] })))).toEqual(['A photo has no alt text in Shopify'])
  })

  it("doesn't judge the photo count, since listings carry at most two", () => {
    expect(productCardFindings(summary({ images: [photo()] }))).toEqual([])
  })
})

describe('productPageFindings', () => {
  it('finds nothing on a complete Product', () => {
    expect(productPageFindings(product({ images: [photo(), photo()] }))).toEqual([])
  })

  it('lists the empty detail fields by name, in field order', () => {
    const p = product({ specs: [{ key: 'stones', label: 'Stones', value: 'Kundan' }] })
    expect(texts(productPageFindings(p))).toEqual(['Empty detail fields: Base metal, Plating, Weight, Clasp type'])
  })

  it('flags a single photo, photos without alt text and no collection', () => {
    expect(texts(productPageFindings(product({ images: [photo(null)], primaryCollection: null })))).toEqual([
      'Only one photo',
      'Photo has no alt text in Shopify',
      'Not in any collection',
    ])
    expect(texts(productPageFindings(product({ images: [photo(), photo(null), photo(null)] })))).toEqual([
      '2 of 3 photos have no alt text in Shopify',
    ])
  })

  it('flags a $0 Variant on a priced Product, and Variants with no photo of their own', () => {
    const p = product()
    const v = p.variants[0]
    const priced = product({
      variants: [
        { ...v, id: 'a', title: 'Gold', image: photo() },
        { ...v, id: 'b', title: 'Silver', price: { amount: '0', currencyCode: 'CAD' }, image: null },
      ],
    })
    expect(priced && texts(productPageFindings(priced))).toEqual(['"Silver" is priced $0.00', 'No photo for "Silver"'])
  })

  it('puts photo findings on the photos and the rest beside them', () => {
    const fs = productPageFindings(product({ images: [], featuredImage: null, price: free }))
    expect(fs.map((f) => [f.text, f.area])).toEqual([
      ['Price is $0.00', 'info'],
      ['No photo', 'photos'],
    ])
  })
})

describe('collectionFindings', () => {
  it('flags a Collection with no photo or description', () => {
    expect(collectionFindings(collection())).toEqual([])
    expect(texts(collectionFindings(collection({ image: null, description: '' })))).toEqual([
      'No collection photo',
      'No collection description',
    ])
  })
})

describe('pageFindings', () => {
  it('flags Sample tags, links to nowhere and placeholder words, on the element that holds them', () => {
    document.body.innerHTML = `
      <section><h2 id="occasion">Shop by occasion <span class="rounded-full border">Sample</span></h2></section>
      <p>Only 2 available <span class="rounded-full">Sample</span></p>
      <span class="badge">Sample</span>
      <div><span>Reception</span><span>Sangeet</span><span class="rounded-full">Sample</span></div>
      <a href="#">Size guide</a>
      <p id="lorem">Lorem ipsum dolor sit amet</p>
      <div id="dev"><a href="#">Skip me</a></div>`
    const fs = pageFindings(document.body, (el) => !!el.closest('#dev'))
    expect(fs.map((f) => [f.kind, f.text, f.el.tagName.toLowerCase()])).toEqual([
      ['sample', 'For show only, not real data: "Shop by occasion"', 'h2'],
      ['sample', 'For show only, not real data: "Only 2 available"', 'p'],
      ['sample', 'For show only, not real data: "Reception Sangeet"', 'div'],
      ['wrong', 'Link goes nowhere: "Size guide"', 'a'],
      ['wrong', 'Placeholder text: "Lorem ipsum dolor sit amet"', 'p'],
    ])
  })

  it("flags a photo that didn't load", () => {
    document.body.innerHTML = '<div id="box"><img src="https://cdn.example.com/missing.jpg" alt=""></div>'
    const img = document.querySelector('img')!
    Object.defineProperty(img, 'complete', { value: true })
    Object.defineProperty(img, 'naturalWidth', { value: 0 })
    expect(pageFindings(document.body).map((f) => [f.text, f.el.id])).toEqual([["Photo didn't load", 'box']])
  })
})
