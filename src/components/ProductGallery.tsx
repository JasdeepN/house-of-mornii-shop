import { useState } from 'react'
import type { ShopifyImage } from '@/lib/shopify'
import { cn } from '@/lib/utils'
import { useDevGhosts } from '@/lib/dev-ghosts'
import { DevGhost } from '@/components/DevGhost'

interface ProductGalleryProps {
  images: ShopifyImage[]
  title: string
  /** The chosen Variant's photo: the gallery shows it, and moves to it when the Shopper picks another option. */
  activeImageUrl?: string | null
}

const indexOf = (images: ShopifyImage[], url: string | null | undefined) =>
  url ? Math.max(0, images.findIndex((i) => i.url === url)) : 0

export function ProductGallery({ images, title, activeImageUrl }: ProductGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(() => indexOf(images, activeImageUrl))
  const [shownFor, setShownFor] = useState(activeImageUrl)
  // A new choice of Variant moves the gallery to its photo; a thumbnail click still picks any photo.
  if (activeImageUrl !== shownFor) {
    setShownFor(activeImageUrl)
    if (activeImageUrl && images.some((i) => i.url === activeImageUrl)) setSelectedIndex(indexOf(images, activeImageUrl))
  }
  const selectedImage = images[Math.min(selectedIndex, images.length - 1)]
  // Dev store only: where a piece has a single photo, faded tiles stand in for the photos it could have.
  const ghosts = useDevGhosts()

  if (images.length === 0) {
    return (
      <div
        className="aspect-square w-full rounded-sm flex items-center justify-center bg-secondary"
      >
        <span className="text-muted-foreground text-sm tracking-widest uppercase">
          No Image
        </span>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Main image */}
      <div className="relative aspect-square w-full overflow-hidden rounded-sm">
        <img
          src={`${selectedImage.url}&width=1200`}
          alt={selectedImage.altText || title}
          data-photo=""
          className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
        />
      </div>

      {ghosts && images.length === 1 && (
        <div className="flex gap-2">
          <DevGhost kind="photo" label="More photos" hint="Add in Shopify" />
          <DevGhost kind="photo" label="Worn on" hint="Add in Shopify" />
        </div>
      )}

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, index) => (
            <button
              key={image.url}
              onClick={() => setSelectedIndex(index)}
              aria-label={`Show image ${index + 1}`}
              aria-current={index === selectedIndex}
              className={cn(
                'flex-shrink-0 w-16 h-16 rounded-sm overflow-hidden border-2 transition-all duration-300',
                index === selectedIndex
                  ? 'border-accent opacity-100'
                  : 'border-transparent opacity-60 hover:opacity-100'
              )}
            >
              <img
                src={`${image.url}&width=128`}
                alt={image.altText || `${title} - ${index + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
