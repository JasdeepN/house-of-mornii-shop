import { Link } from 'react-router-dom'
import { useSEO } from '@/hooks/useSEO'
import { PageShell, SectionHeading } from '@/components/layout/PageShell'
import { primaryButtonClass, secondaryButtonClass } from '@/components/layout/styles'

const VALUES = [
  {
    title: 'Our heritage',
    text: 'Our costume jewellery draws from the richness of cultural heritage, reimagined with contemporary sophistication to create statement pieces that transcend trends.',
  },
  {
    title: 'Our philosophy',
    text: "Every piece is thoughtfully designed to celebrate life's moments: the confidence of everyday elegance, the radiance of festive celebrations, the grandeur of a bridal look.",
  },
  {
    title: 'Our promise',
    text: 'Each creation becomes a cherished part of your personal story, chosen to make you feel regal, radiant and unmistakably modern.',
  },
]

export function AboutPage() {
  useSEO({
    title: 'About',
    description: 'Where heritage-inspired opulence meets modern styling. Discover the story behind House of Mornii costume jewellery.',
  })

  return (
    <PageShell
      title="About House of Mornii"
      breadcrumb={[{ label: 'About' }]}
      eyebrow="Regal · Radiant · Modern"
      lead="Where heritage-inspired opulence meets modern styling."
    >
      <section aria-labelledby="about-values">
        <h2 id="about-values" className="sr-only">
          What we stand for
        </h2>
        <ul className="grid border-y border-border md:grid-cols-3">
          {VALUES.map((value, i) => (
            <li key={value.title} className={i > 0 ? 'border-t border-border py-8 md:border-t-0 md:border-l md:px-8' : 'py-8 md:pr-8'}>
              <h3 className="font-heading text-2xl text-primary">{value.title}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">{value.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="about-next" className="mt-16 max-w-3xl">
        <SectionHeading id="about-next" title="Find your piece" lead="Browse the named collections, or send us your outfit and we'll suggest what completes it." />
        <div className="flex flex-wrap gap-3">
          <Link to="/collections" className={primaryButtonClass}>
            Explore collections
          </Link>
          <Link to="/contact#styling" className={secondaryButtonClass}>
            Ask for styling help
          </Link>
        </div>
      </section>
    </PageShell>
  )
}
