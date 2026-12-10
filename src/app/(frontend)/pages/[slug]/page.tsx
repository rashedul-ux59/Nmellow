import { notFound } from "next/navigation"
import NmellowClient from "@/nmellow/NmellowClient"
import { publicPage, publicPages } from "@/page-feature/cache"

export async function generateStaticParams() {
  return (await publicPages()).map((page) => ({ slug: page.slug }))
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const page = await publicPage(slug)
  return {
    title: page ? `${page.name} · nmellow` : "Page not found · nmellow",
    description: page?.bio || "Discover pages on nmellow.",
  }
}
export default async function PublicPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const page = await publicPage(slug)
  if (!page) notFound()
  return (
    <NmellowClient
      pagesEntry
      initialSlug={slug}
      initialPage={page}
    />
  )
}
