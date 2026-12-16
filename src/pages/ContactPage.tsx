import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { EnvelopeSimple, InstagramLogo, MapPin } from '@phosphor-icons/react'
import { useSEO } from '@/hooks/useSEO'
import { FAQAccordion } from '@/components/FAQAccordion'
import { EnquiryForm } from '@/components/EnquiryForm'
import { PageShell, SectionHeading } from '@/components/layout/PageShell'
import { primaryButtonClass } from '@/components/layout/styles'
import { getContactConfig, getEnquiryConfig } from '@/lib/siteConfig'

function getContactItems() {
  const contact = getContactConfig()

  return [
    { icon: EnvelopeSimple, label: 'Email', value: contact.emailLabel, href: contact.emailHref },
    { icon: InstagramLogo, label: 'Instagram', value: contact.instagramHandle, href: contact.instagramUrl, external: true },
    { icon: MapPin, label: 'Location', value: contact.locationLabel },
  ].filter((item) => item.value) as { icon: typeof EnvelopeSimple; label: string; value: string; href?: string; external?: boolean }[]
}

export function ContactPage() {
  const enquiryEnabled = getEnquiryConfig().enabled
  const { hash } = useLocation()
  const [stylingOpen, setStylingOpen] = useState(hash === '#styling')
  const contactItems = getContactItems()

  useEffect(() => {
    if (hash === '#styling') setStylingOpen(true)
  }, [hash])

  useSEO({
    title: 'Contact',
    description: 'Get in touch with House of Mornii. Book a styling appointment or reach out for enquiries about our heritage-inspired costume jewellery.',
  })

  return (
    <PageShell
      title="Contact"
      breadcrumb={[{ label: 'Contact' }]}
      lead="Questions about a piece, an order or what to wear it with. We reply by email."
    >
      <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
        <section aria-labelledby="contact-get-in-touch">
          <SectionHeading id="contact-get-in-touch" title="Get in touch" />
          <ul className="divide-y divide-border border-y border-border">
            {contactItems.map((item) => (
              <li key={item.label} className="flex items-center gap-4 py-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-primary">
                  <item.icon size={20} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                  {item.href ? (
                    <a
                      href={item.href}
                      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                      className="inline-flex min-h-11 max-w-full items-center [overflow-wrap:anywhere] text-foreground underline-offset-4 hover:underline"
                    >
                      {item.value}
                    </a>
                  ) : (
                    <p className="[overflow-wrap:anywhere]">{item.value}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="styling" aria-labelledby="contact-styling" className="scroll-mt-28 border border-border bg-card p-6 md:p-10">
          <SectionHeading
            id="contact-styling"
            eyebrow="Personal, without the pressure"
            title="Virtual styling"
            lead="Tell us about your outfit and your date. You get a calm recommendation, honest scale guidance and direct links to the pieces."
          />
          {enquiryEnabled && (
            <>
              <button
                type="button"
                aria-expanded={stylingOpen}
                aria-controls="styling-panel"
                onClick={() => setStylingOpen((open) => !open)}
                className={primaryButtonClass}
              >
                Book your appointment
              </button>
              <div id="styling-panel" hidden={!stylingOpen} className="mt-8">
                {stylingOpen && (
                  <>
                    <p className="mb-6 leading-relaxed text-muted-foreground">Tell us what you&apos;re looking for and when suits you.</p>
                    <EnquiryForm kind="styling" />
                  </>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="contact-faq" className="mt-20 max-w-3xl">
        <SectionHeading id="contact-faq" title="Frequently asked questions" />
        <FAQAccordion />
      </section>
    </PageShell>
  )
}
