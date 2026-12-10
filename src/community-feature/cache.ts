import { revalidatePath, revalidateTag, unstable_cache } from "next/cache"
import { findBySlug, getPayloadClient } from "@/lib/payload"
import { communityView } from "./serialize"

export function invalidateCommunities(...slugs: (string | undefined | null)[]) {
  try {
    revalidateTag("nmellow-communities", { expire: 0 })
    revalidatePath("/communities")
    for (const slug of new Set(slugs.filter(Boolean))) revalidatePath(`/communities/${slug}`)
  } catch (error) {
    if (!(error instanceof Error) || !/static generation store missing|incrementalCache missing/.test(error.message)) throw error
  }
}
export const publicCommunities = unstable_cache(async () => {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: "communities", overrideAccess: false, depth: 1, limit: 100, sort: "-createdAt",
  })
  return result.docs.map(communityView)
}, ["nmellow-public-communities"], { tags: ["nmellow-communities"] })
export const publicCommunity = (slug: string) => unstable_cache(async () => {
  const community = await findBySlug("communities", slug, { depth: 1 })
  return community ? communityView(community) : null
}, ["nmellow-community", slug], { tags: ["nmellow-communities"] })()
