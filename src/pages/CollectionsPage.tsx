import { useCollections } from '@/lib/shopify'
import { useSEO } from '@/hooks/useSEO'
import { CollectionCard } from '@/components/CollectionCard'
import { PageShell } from '@/components/layout/PageShell'
import { ProductGridSkeleton } from '@/components/LoadingSkeletons'

export function CollectionsPage() {
  const { data: collections, isLoading, error } = useCollections()

  useSEO({
    title: 'Collections',
    description: 'Explore our curated collections of regal costume jewellery — everyday elegance, festive radiance, and bridal grandeur.',
  })

  return (
    <PageShell
      title="Collections"
      breadcrumb={[{ label: 'Collections' }]}
      eyebrow="The collections"
      lead="Named, curated collections of heritage-inspired jewellery, each with its own look."
    >
      {isLoading && (
        <ProductGridSkeleton label="Loading collections" />
      )}

      {error && <p className="py-20 text-center text-muted-foreground">Unable to load collections. Please try again later.</p>}

      {collections && (
        <div className="grid grid-cols-3 gap-6 max-[1100px]:grid-cols-2 max-[760px]:gap-3">
          {collections.map((collection) => (
            <CollectionCard key={collection.id} collection={collection} />
          ))}
        </div>
      )}
    </PageShell>
  )
}
