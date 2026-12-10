import { notFound } from "next/navigation"
import NmellowClient from "@/nmellow/NmellowClient"
import { publicCommunity, publicCommunities } from "@/community-feature/cache"

export async function generateStaticParams() {
  return (await publicCommunities()).map(community => ({ slug: community.slug }))
}
export const dynamic = "force-static"
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const community = await publicCommunity((await params).slug)
  return { title: community ? `${community.name} · nmellow` : "Community not found · nmellow", description: community?.description }
}
export default async function CommunityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const community = await publicCommunity(slug)
  if (!community) notFound()
  return <NmellowClient communitiesEntry initialCommunity={community} initialCommunitySlug={slug} />
}
