'use client'

import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import { iconCssVariables } from './icons'
import type { PageRecord } from '@/page-feature/model'
import type { Community } from '@/community-feature/model'

export type PagesEntryProps = {
  pagesEntry?: boolean; initialPages?: PageRecord[]; initialPage?: PageRecord; initialSlug?: string
  communitiesEntry?: boolean; initialCommunities?: Community[]; initialCommunity?: Community; initialCommunitySlug?: string
}

const App = dynamic(() => import('./App'), {
  ssr: false,
  loading: () => <div className="session-loading" role="status"><span />Opening nmellow…</div>,
})

export default function NmellowClient(props: PagesEntryProps) {
  useEffect(() => {
    for (const [name, value] of Object.entries(iconCssVariables)) {
      document.documentElement.style.setProperty(name, value)
    }
  }, [])

  return <App {...props} />
}
