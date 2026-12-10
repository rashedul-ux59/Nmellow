import { revalidatePath, revalidateTag, unstable_cache } from "next/cache"
import { getPayloadClient, findBySlug } from "@/lib/payload"
import { pageView } from "./serialize"

export const invalidatePages = (...slugs: (string | undefined | null)[]) => {
  try {
    revalidateTag("nmellow-pages", { expire: 0 })
    revalidatePath("/pages")
    for (const slug of new Set(slugs.filter(Boolean)))
      revalidatePath(`/pages/${slug}`)
  } catch (error) {
    // CLI seeding has no Next cache; published requests always invalidate here.
    if (
      !(error instanceof Error) ||
      !/static generation store missing|incrementalCache missing/.test(
        error.message,
      )
    )
      throw error
  }
}

export const publicPages = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const result = await payload.find({
      collection: "pages",
      overrideAccess: false,
      depth: 1,
      limit: 100,
      sort: "name",
      where: { visibility: { equals: "public" } },
    })
    return result.docs.map(pageView)
  },
  ["nmellow-public-pages"],
  { tags: ["nmellow-pages"] },
)

export const publicPage = (slug: string) =>
  unstable_cache(
    async () => {
      const page = await findBySlug("pages", slug)
      return page ? pageView(page) : null
    },
    ["nmellow-page", slug],
    { tags: ["nmellow-pages"] },
  )()
