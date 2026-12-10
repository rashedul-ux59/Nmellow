import type { Media, Page, PageMember, PageMessage, PagePost } from "@/payload-types"
import type { PageImage, PageRecord, PagePost as PostView } from "./model"

export function pageImage(value: string | Media | null | undefined): PageImage | null {
  if (!value || typeof value !== "object" || !value.url) return null
  return { id: value.id, url: value.url, alt: value.alt, width: value.width, height: value.height }
}

export function pageView(page: Page): PageRecord {
  return {
    id: page.id, name: page.name, slug: page.slug, category: page.category,
    bio: page.bio, photo: pageImage(page.photo), cover: pageImage(page.cover),
    website: page.website, contactEmail: page.contactEmail, phone: page.phone,
    location: page.location, visibility: page.visibility,
    messaging: page.messaging !== false, followersVisible: page.followersVisible !== false,
    notifications: page.notifications !== false, demoFollowers: page.demoFollowers || 0,
    ...(typeof page.moderationWords === "string" ? { moderationWords: page.moderationWords } : {}),
    createdAt: page.createdAt,
  }
}
export function postView(post: PagePost): PostView {
  return {
    id: post.id, page: typeof post.page === "object" ? post.page.id : post.page,
    text: post.text, image: pageImage(post.image), status: post.status,
    pinned: !!post.pinned, createdAt: post.createdAt,
  }
}
export function memberView(member: PageMember) {
  return {
    id: member.id, email: member.email, role: member.role, status: member.status || "pending",
    page: member.page && typeof member.page === "object" ? { id: member.page.id, name: member.page.name } : member.page,
  }
}
export function messageView(message: PageMessage) {
  return { id: message.id, text: message.text, senderName: message.senderName || "nmellow member", read: !!message.read, createdAt: message.createdAt }
}
