import { topicTaxonomy } from "../nmellow/topics"

export const pageCategories = topicTaxonomy.map((topic) => topic.name)
// Retain stored values without offering a second taxonomy for new pages.
export const storedPageCategories = [
  ...new Set([
    ...pageCategories,
    "Arts & Culture",
    "Books & Education",
    "Community",
    "Food & Drink",
    "Health & Wellbeing",
    "Local Business",
    "Nonprofit",
  ]),
]
export type PageCategory = typeof pageCategories[number]
export type PageRole = "owner" | "admin" | "editor" | "moderator" | null
export type PageImage = {
  id: string
  url: string
  alt?: string | null
  width?: number | null
  height?: number | null
}
export type PageRecord = {
  id: string
  name: string
  slug: string
  category: string
  bio: string
  photo?: PageImage | null
  cover?: PageImage | null
  website?: string | null
  contactEmail?: string | null
  phone?: string | null
  location?: string | null
  visibility: "public" | "unlisted" | "private"
  messaging: boolean
  followersVisible: boolean
  notifications: boolean
  moderationWords?: string | null
  demoFollowers?: number | null
  role?: PageRole
  followerCount?: number
  following?: boolean
  createdAt?: string
}
export type PagePost = {
  id: string
  page: string | PageRecord
  text: string
  image?: PageImage | null
  status: "published" | "draft" | "archived"
  pinned?: boolean
  createdAt: string
  likes?: number
  liked?: boolean
}
export type PageMember = {
  id: string
  email: string
  role: "admin" | "editor" | "moderator"
  status: "pending" | "accepted"
  page: string | PageRecord
}
export type PageMessage = {
  id: string
  text: string
  senderName: string
  createdAt: string
  read: boolean
}
export const pageSlugPattern = /^[a-z][a-z0-9-]{2,39}$/
export function validatePage(values: Record<string, unknown>) {
  const errors: Record<string, string> = {}
  if (
    typeof values.name !== "string" ||
    !values.name.trim() ||
    values.name.trim().length > 80
  )
    errors.name = "Enter a page name of up to 80 characters."
  if (
    typeof values.slug !== "string" ||
    !pageSlugPattern.test(values.slug) ||
    ["new", "create", "admin", "settings", "api"].includes(values.slug)
  )
    errors.slug =
      "Use 3–40 lowercase letters, numbers, or hyphens, starting with a letter."
  if (!storedPageCategories.includes(values.category as PageCategory))
    errors.category = "Choose a category."
  if (
    typeof values.bio !== "string" ||
    !values.bio.trim() ||
    values.bio.length > 500
  )
    errors.bio = "Tell people about your page in 1–500 characters."
  for (const key of ["website", "contactEmail", "phone", "location"]) {
    if (
      values[key] != null &&
      (typeof values[key] !== "string" || (values[key] as string).length > 254)
    )
      errors[key] = "Use up to 254 characters."
  }
  if (values.website) {
    try {
      const url = new URL(String(values.website))
      if (url.protocol !== "https:") throw new Error()
    } catch {
      errors.website = "Enter a complete HTTPS website address."
    }
  }
  if (
    values.contactEmail &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.contactEmail))
  )
    errors.contactEmail = "Enter a valid contact email."
  if (values.phone && !/^[+\d() .-]{6,30}$/.test(String(values.phone)))
    errors.phone = "Enter a valid contact phone number."
  return errors
}
