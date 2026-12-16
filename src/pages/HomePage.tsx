import { useSEO } from '@/hooks/useSEO'
import { HomeHero } from '@/components/home/HomeHero'
import { FeaturedPieces } from '@/components/home/FeaturedPieces'
import { useFeatured } from '@/components/home/useFeatured'
import {
  AnnouncementStrip,
  CompleteTheLook,
  NamedCollections,
  OccasionDoors,
  StylingInvite,
  TrustStrip,
} from '@/components/home/sections'

/** The home page in the v1 "Cream window" design. It lays out its own full-width bands, so it has no PageShell. */
export function HomePage() {
  useSEO()
  const featured = useFeatured()
  const products = featured.listing.products
  const withPhotos = products.filter((p) => p.featuredImage)

  return (
    <>
      <AnnouncementStrip />
      <HomeHero products={products} />
      <TrustStrip />
      <OccasionDoors products={withPhotos} />
      <NamedCollections products={withPhotos} />
      <CompleteTheLook product={withPhotos[3] ?? withPhotos[0]} />
      <FeaturedPieces featured={featured} />
      <StylingInvite />
    </>
  )
}
