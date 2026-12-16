/**
 * Class names for the v1 "Cream window" design, shared so every page draws its title,
 * buttons and links the same way. Use these rather than writing new ones per page.
 */

/** The one h1 on a page. PageShell uses it; a page that lays out its own header (Product) uses it directly. */
export const pageTitleClass = 'font-heading text-[clamp(2rem,3.5vw,2.75rem)] leading-[1.1] text-foreground [overflow-wrap:anywhere]'

/** The main action on a page: teal fill, 48px tall. */
export const primaryButtonClass =
  'inline-flex min-h-12 items-center justify-center rounded-md bg-primary px-7 text-[15px] text-primary-foreground no-underline hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground'

/** A second action beside the main one: teal outline. */
export const secondaryButtonClass =
  'inline-flex min-h-12 items-center justify-center rounded-md border border-primary px-7 text-[15px] text-primary no-underline hover:bg-card disabled:cursor-not-allowed disabled:opacity-50'

/** A link inside a sentence or under a form: teal, underlined, 44px tall to tap. */
export const textLinkClass = 'inline-flex min-h-11 items-center text-primary underline underline-offset-4 hover:text-primary-hover'

/** A form field's label, as on the enquiry and account forms. */
export const fieldLabelClass = 'min-h-6 text-xs tracking-[0.15em] uppercase text-foreground'

/** A text input, 44px tall, on the card colour. */
export const fieldInputClass = 'h-11 bg-card text-foreground'

/** A boxed panel inside a page: the card colour with a hairline border. */
export const panelClass = 'border border-border bg-card p-6 md:p-8'
