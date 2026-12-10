import type { Community as CommunityDocument } from "@/payload-types"
import type { Community } from "./model"
import { pageImage } from "@/page-feature/serialize"

export function communityView(doc: CommunityDocument): Community {
  return {
    id: doc.id, name: doc.name, slug: doc.slug, description: doc.description,
    category: doc.category, photo: pageImage(doc.photo), cover: pageImage(doc.cover),
    privacy: doc.privacy, memberApproval: !!doc.memberApproval, joining: doc.joining,
    guidelines: doc.guidelines, posting: doc.posting, postApproval: !!doc.postApproval,
    moderationWords: "", links: doc.links, ownerName: doc.ownerName || "Community owner",
    memberCount: doc.memberCount || 1, role: null, membership: null,
  }
}
