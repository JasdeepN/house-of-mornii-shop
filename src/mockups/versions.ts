import type { MockupVersion } from './routing'

export type HomeLayout = 'window' | 'salon' | 'arch'
export type ProductLayout = 'gallery' | 'jewel-box'
export type FooterLayout = 'columns' | 'signature'

export interface MockupDesign {
  name: string
  home: HomeLayout
  product: ProductLayout
  footer: FooterLayout
}

/**
 * Which hero, product page and footer each version shows. Since Dec 15 every version is built
 * around the stakeholder's own mockup (its sections are in ./sections); v1 is closest to it,
 * v2 and v3 keep the teal salon and arch heroes from the "House of Mornii UI options" canvas.
 */
export const MOCKUP_DESIGNS: Record<MockupVersion, MockupDesign> = {
  v1: { name: 'Cream window', home: 'window', product: 'gallery', footer: 'columns' },
  v2: { name: 'Teal salon', home: 'salon', product: 'jewel-box', footer: 'signature' },
  v3: { name: 'Jharokha arch', home: 'arch', product: 'jewel-box', footer: 'signature' },
}
