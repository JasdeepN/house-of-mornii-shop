import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom'
import { MockupHome } from './MockupHome'
import { MockupProduct } from './MockupProduct'
import { MOCKUP_VERSIONS, mockupVersionOf, switchMockupVersion, livePathOf, type MockupVersion } from './routing'
import { MOCKUP_DESIGNS } from './versions'

/** A small bar, fixed at the bottom left, to move between versions and to the live page. */
function MockupBar({ version }: { version: MockupVersion }) {
  const { pathname } = useLocation()
  return (
    <nav
      aria-label="Design mockups"
      className="bar-teal fixed bottom-3 left-3 z-[60] flex max-w-[calc(100vw-24px)] items-center gap-x-1 px-3 py-0.5 text-sm shadow-lg"
    >
      <span className="mr-1">
        Mockup<span className="hidden sm:inline">: {MOCKUP_DESIGNS[version].name}</span>
      </span>
      {MOCKUP_VERSIONS.map((v) => (
        <Link
          key={v}
          to={switchMockupVersion(pathname, v)}
          aria-current={v === version ? 'page' : undefined}
          className="inline-grid min-h-11 min-w-11 place-items-center underline-offset-4 hover:underline aria-[current=page]:text-gold-on-teal aria-[current=page]:underline"
        >
          {v}
        </Link>
      ))}
      <Link to={livePathOf(pathname)} className="inline-flex min-h-11 items-center px-2 underline underline-offset-4">
        Live page
      </Link>
    </nav>
  )
}

/** Everything under /v1, /v2 and /v3: the home and product pages; any other path goes to the live page. */
export function MockupRoutes() {
  const { pathname } = useLocation()
  const version = mockupVersionOf(pathname)
  if (!version) return null
  const design = MOCKUP_DESIGNS[version]
  const linkBase = `/${version}`

  return (
    <>
      <Routes>
        <Route index element={<MockupHome layout={design.home} linkBase={linkBase} />} />
        <Route path="products/:handle" element={<MockupProduct layout={design.product} linkBase={linkBase} />} />
        <Route path="*" element={<Navigate to={livePathOf(pathname)} replace />} />
      </Routes>
      <MockupBar version={version} />
    </>
  )
}
