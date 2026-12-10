import NmellowClient from "@/nmellow/NmellowClient"
import { publicPages } from "@/page-feature/cache"

export const metadata = {
  title: "Pages · nmellow",
  description:
    "Discover thoughtful businesses, creative studios, and communities on nmellow.",
}

export default async function PagesDirectory() {
  const pages = await publicPages()
  return (
    <NmellowClient pagesEntry initialPages={pages} />
  )
}
