import type { MockupVersion } from './routing'

export type HomeLayout = 'atelier' | 'salon' | 'arch'
export type ProductLayout = 'gallery' | 'jewel-box'
export type FooterLayout = 'one-line' | 'signature'

export interface MockupDesign {
  name: string
  home: HomeLayout
  product: ProductLayout
  footer: FooterLayout
}

/**
 * Which canvas option each version shows ("House of Mornii UI options"):
 * home A/B/C, product A/B, footer A/B. Change a line here to try another mix.
 */
export const MOCKUP_DESIGNS: Record<MockupVersion, MockupDesign> = {
  v1: { name: 'Atelier window', home: 'atelier', product: 'gallery', footer: 'one-line' },
  v2: { name: 'Teal salon', home: 'salon', product: 'jewel-box', footer: 'signature' },
  v3: { name: 'Jharokha arch', home: 'arch', product: 'jewel-box', footer: 'signature' },
}
