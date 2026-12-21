// Creates the Product detail fields (src/lib/shopify/product-fields.ts) in the dev store as Product
// metafield definitions: pinned, so each Product's page in Shopify Admin shows them empty, ready to fill
// in, and readable by the Storefront API. Idempotent: a field that exists already is brought up to date.
//
// Dev store only (the Admin helper refuses any other target). Runs in the dev "Deploy site" workflow with
// the e2e Admin credentials; locally: npx tsx scripts/ensure-product-fields.ts with .env.e2e.local loaded.
import '../e2e/support/load-env'
import { adminGraphql } from '../e2e/support/admin'
import { PRODUCT_FIELDS, PRODUCT_FIELD_NAMESPACE } from '../src/lib/shopify/product-fields'

interface UserError {
  field: string[] | null
  message: string
  code: string | null
}

interface Existing {
  id: string
  key: string
  pinnedPosition: number | null
  access: { storefront: string | null }
}

async function existingFields(): Promise<Map<string, Existing>> {
  const data = await adminGraphql<{ metafieldDefinitions: { nodes: Existing[] } }>(
    `query($ns: String!) {
       metafieldDefinitions(first: 50, ownerType: PRODUCT, namespace: $ns) {
         nodes { id key pinnedPosition access { storefront } }
       }
     }`,
    { ns: PRODUCT_FIELD_NAMESPACE },
  )
  return new Map(data.metafieldDefinitions.nodes.map((d) => [d.key, d]))
}

function check(what: string, errors: UserError[]): void {
  if (errors.length) throw new Error(`${what}: ${JSON.stringify(errors)}`)
}

async function main(): Promise<void> {
  const before = await existingFields()
  for (const field of PRODUCT_FIELDS) {
    const found = before.get(field.key)
    if (!found) {
      const data = await adminGraphql<{ metafieldDefinitionCreate: { userErrors: UserError[] } }>(
        `mutation($definition: MetafieldDefinitionInput!) {
           metafieldDefinitionCreate(definition: $definition) { userErrors { field message code } }
         }`,
        {
          definition: {
            namespace: PRODUCT_FIELD_NAMESPACE,
            key: field.key,
            name: field.name,
            description: field.description,
            type: field.type,
            ownerType: 'PRODUCT',
            pin: true,
            access: { storefront: 'PUBLIC_READ' },
          },
        },
      )
      check(`create ${field.key}`, data.metafieldDefinitionCreate.userErrors)
      console.log(`Created ${field.name} (${PRODUCT_FIELD_NAMESPACE}.${field.key})`)
      continue
    }
    if (found.access.storefront !== 'PUBLIC_READ' || found.pinnedPosition === null) {
      const data = await adminGraphql<{ metafieldDefinitionUpdate: { userErrors: UserError[] } }>(
        `mutation($definition: MetafieldDefinitionUpdateInput!) {
           metafieldDefinitionUpdate(definition: $definition) { userErrors { field message code } }
         }`,
        {
          definition: {
            namespace: PRODUCT_FIELD_NAMESPACE,
            key: field.key,
            ownerType: 'PRODUCT',
            pin: true,
            access: { storefront: 'PUBLIC_READ' },
          },
        },
      )
      check(`update ${field.key}`, data.metafieldDefinitionUpdate.userErrors)
      console.log(`Updated ${field.name}: pinned, readable by the storefront`)
    } else {
      console.log(`${field.name} is in place`)
    }
  }

  const after = await existingFields()
  const missing = PRODUCT_FIELDS.filter((f) => !after.has(f.key)).map((f) => f.key)
  if (missing.length) throw new Error(`Still missing after setup: ${missing.join(', ')}`)
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
