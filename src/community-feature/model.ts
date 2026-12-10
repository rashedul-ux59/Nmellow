import { topicTaxonomy } from "../nmellow/topics"
import type { PageImage } from "../page-feature/model"

export const communityCategories = topicTaxonomy.map(topic => topic.name)
export const communitySteps = ["Basics", "Customize", "Privacy & membership", "Rules & moderation", "Review & create"]
export const communityDefaults = {
  name: "", slug: "", description: "", category: "",
  privacy: "public" as "public" | "private",
  memberApproval: false, joining: "Anyone" as "Anyone" | "Invitation only",
  guidelines: "Be kind and respectful.\nStay on topic and share thoughtfully.\nNo spam, harassment, or personal attacks.",
  posting: "Members" as "Members" | "Moderators only",
  postApproval: false, moderationWords: "", links: "Allowed" as "Allowed" | "Blocked",
}
export type CommunityForm = typeof communityDefaults & { photo: PageImage | null; cover: PageImage | null }
export type Community = CommunityForm & {
  id: string; ownerName: string; memberCount: number
  role: "owner" | "moderator" | "member" | null
  membership: "active" | "pending" | "invited" | "banned" | "removed" | null
}
export type CommunityPost = {
  id: string; text: string; authorName: string; createdAt: string
  status: "published" | "pending" | "rejected" | "removed"; own: boolean
}
export type CommunityMember = {
  id: string; displayName: string; role: "member" | "moderator"
  status: "active" | "pending" | "invited" | "banned" | "removed"
}
export type CommunityDetail = {
  community: Community; posts: CommunityPost[]; members: CommunityMember[]; signedIn: boolean
}
export const communityFields = [...Object.keys(communityDefaults), "photo", "cover"]
export function validateCommunity(values: Record<string, unknown>) {
  const errors: Record<string, string> = {}
  for (const [key, max] of [["name", 80], ["description", 1500], ["guidelines", 5000]] as const) {
    if (typeof values[key] !== "string" || !values[key].trim() || values[key].length > max)
      errors[key] = `Enter ${key === "guidelines" ? "community guidelines" : `a ${key}`} of up to ${max} characters.`
  }
  if (typeof values.slug !== "string" || !/^[a-z][a-z0-9-]{2,39}$/.test(values.slug) ||
    ["new", "create", "admin", "settings", "api", "members", "posts"].includes(values.slug))
    errors.slug = "Use 3–40 lowercase letters, numbers, or hyphens, starting with a letter."
  if (!communityCategories.includes(String(values.category))) errors.category = "Choose a main topic."
  for (const [key, options] of Object.entries({
    privacy: ["public", "private"], joining: ["Anyone", "Invitation only"],
    posting: ["Members", "Moderators only"], links: ["Allowed", "Blocked"],
  })) if (!options.includes(String(values[key]))) errors[key] = "Choose a valid option."
  for (const key of ["memberApproval", "postApproval"])
    if (typeof values[key] !== "boolean") errors[key] = "Choose on or off."
  if (typeof values.moderationWords !== "string" || values.moderationWords.length > 1000)
    errors.moderationWords = "Use up to 1000 characters."
  for (const key of ["photo", "cover"])
    if (values[key] != null && (typeof values[key] !== "string" || !values[key]))
      errors[key] = "Choose an uploaded image."
  return errors
}
export function communityStepErrors(errors: Record<string, string>, step: number) {
  const fields = [
    ["name", "slug", "description", "category"], ["photo", "cover"],
    ["privacy", "memberApproval", "joining"],
    ["guidelines", "posting", "postApproval", "moderationWords", "links"],
  ][step]
  return Object.fromEntries(Object.entries(errors).filter(([key]) => !fields || fields.includes(key)))
}
export function blockedCommunityPost(text: string, community: { links?: string | null; moderationWords?: string | null }) {
  if (community.links === "Blocked" && /(?:https?:\/\/|www\.)\S+/i.test(text)) return "Links are not allowed in this community."
  const words = (community.moderationWords || "").split(",").map(word => word.trim().toLowerCase()).filter(Boolean)
  if (words.some(word => text.toLowerCase().includes(word))) return "Your post contains a word filtered by this community."
  return null
}
