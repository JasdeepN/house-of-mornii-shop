// Usage: npx tsx scripts/check-dev-store-bundle.ts <dist-dir> <present|absent>
// Fails when the dev store banner is in a build that must leave it out (production), or missing from
// one that must have it (dev). deploy-site.yml runs it after every Build.
import { checkBundle } from '../src/devtools/bundle-check'

const [dir = 'dist', expect] = process.argv.slice(2)
if (expect !== 'present' && expect !== 'absent') {
  console.error('Usage: check-dev-store-bundle.ts <dist-dir> <present|absent>')
  process.exit(2)
}
const error = checkBundle(dir, expect === 'present')
if (error) {
  console.error(`::error::${error}`)
  process.exit(1)
}
console.log(`Dev store banner ${expect === 'present' ? 'is in' : 'is left out of'} ${dir}`)
