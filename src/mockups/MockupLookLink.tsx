import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { livePathFor, lookForVersion, writeLook } from './looks'

/** /v1/… picks the Peacock look (v3 Photo sizes; v2 Clear text is now the live design) and opens the same page on the live design. */
export function MockupLookLink() {
  const { pathname, search } = useLocation()
  const look = lookForVersion(pathname.split('/')[1] ?? '')
  useEffect(() => {
    if (look) writeLook(look)
  }, [look])
  return <Navigate to={`${livePathFor(pathname)}${search}`} replace />
}
