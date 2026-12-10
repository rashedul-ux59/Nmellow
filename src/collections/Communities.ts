import { APIError, createPayloadRequest, type CollectionConfig, type FieldAccess, type PayloadRequest, type Where } from "payload"
import { appUserOnly, isAppUser } from "@/access/profile-access"
import { relationId } from "@/profile/model"
import { blockedCommunityPost, communityCategories, validateCommunity } from "@/community-feature/model"
import {
  communityMemberRead, communityRole, moderatedCommunityIds, ownedCommunityIds, readableCommunityIds,
} from "@/community-feature/access"
import { invalidateCommunities } from "@/community-feature/cache"

const noWrite = { create: () => false, update: () => false }
const ownerRead: FieldAccess = ({ req, doc }) => isAppUser(req.user) && relationId(doc?.owner) === req.user.id
const deny = (message: string): never => { throw new APIError(message, 403) }
async function checkMedia(req: PayloadRequest, value: unknown) {
  if (!value || !isAppUser(req.user)) return
  const media = await req.payload.findByID({
    collection: "media", id: relationId(value)!, req, user: req.user, overrideAccess: false, depth: 0,
  })
  if (relationId(media.owner) !== req.user.id || media.audience !== "everyone" ||
    !["image/jpeg", "image/png", "image/webp"].includes(media.mimeType || "")) deny("Choose a public image uploaded by your account.")
}
export const Communities: CollectionConfig = {
  slug: "communities",
  admin: { group: "Communities", useAsTitle: "name" },
  // Private communities have public directory metadata; their posts stay member-only.
  access: {
    read: () => true, create: appUserOnly,
    update: ({ req }) => isAppUser(req.user) ? { owner: { equals: req.user.id } } : false,
    delete: () => false,
  },
  hooks: {
    beforeChange: [async ({ data, originalDoc, operation, req }) => {
      if (isAppUser(req.user)) {
        data.owner = operation === "create" ? req.user.id : originalDoc.owner
        data.ownerName = operation === "create" ? req.user.name || "Community owner" : originalDoc.ownerName
      }
      const merged = { ...originalDoc, ...data }
      const errors = validateCommunity(merged)
      if (Object.keys(errors).length) throw new APIError(Object.values(errors)[0], 400)
      for (const key of ["photo", "cover"]) {
        if (relationId(data[key]) !== relationId(originalDoc?.[key])) await checkMedia(req, data[key])
      }
      return data
    }],
    afterChange: [({ doc, previousDoc }) => { invalidateCommunities(doc.slug, previousDoc?.slug); return doc }],
    afterDelete: [({ doc }) => { invalidateCommunities(doc.slug); return doc }],
  },
  fields: [
    { name: "owner", type: "relationship", relationTo: "users", index: true, access: { ...noWrite, read: ({ req }) => isAppUser(req.user) } },
    { name: "ownerName", type: "text", access: noWrite },
    { name: "memberCount", type: "number", defaultValue: 1, min: 1, access: noWrite },
    { name: "name", type: "text", required: true, maxLength: 80 },
    { name: "slug", type: "slug", useAsSlug: "name" },
    { name: "description", type: "textarea", required: true, maxLength: 1500 },
    { name: "category", type: "select", required: true, options: communityCategories },
    { name: "photo", type: "upload", relationTo: "media" },
    { name: "cover", type: "upload", relationTo: "media" },
    { name: "privacy", type: "select", required: true, options: ["public", "private"], defaultValue: "public" },
    { name: "memberApproval", type: "checkbox", defaultValue: false },
    { name: "joining", type: "select", required: true, options: ["Anyone", "Invitation only"], defaultValue: "Anyone" },
    { name: "guidelines", type: "textarea", required: true, maxLength: 5000 },
    { name: "posting", type: "select", required: true, options: ["Members", "Moderators only"], defaultValue: "Members" },
    { name: "postApproval", type: "checkbox", defaultValue: false },
    { name: "moderationWords", type: "textarea", maxLength: 1000, access: {
      read: args => (isAppUser(args.req.user) && !!args.req.context.communityPostCheck) || ownerRead(args),
    } },
    { name: "links", type: "select", required: true, options: ["Allowed", "Blocked"], defaultValue: "Allowed" },
  ],
}
export const CommunityMembers: CollectionConfig = {
  slug: "community-members", admin: { group: "Communities", useAsTitle: "displayName" },
  access: {
    create: appUserOnly, read: communityMemberRead,
    update: async ({ req }): Promise<Where | false> => isAppUser(req.user) ? {
      or: [{ user: { equals: req.user.id } }, { community: { in: await ownedCommunityIds(req) } }],
    } : false,
    delete: () => false,
  },
  hooks: {
    afterChange: [async ({ doc, req }) => {
      const id = relationId(doc.community)!
      const count = await req.payload.count({
        collection: "community-members", req, overrideAccess: true,
        where: { and: [{ community: { equals: id } }, { status: { equals: "active" } }] },
      }) // System-maintained public aggregate, never exposes private member records.
      await req.payload.update({
        collection: "communities", id, req, overrideAccess: true,
        data: { memberCount: count.totalDocs + 1 },
      })
      return doc
    }],
    beforeChange: [async ({ data, originalDoc, req, operation }) => {
      if (!isAppUser(req.user)) return data
      const id = relationId(originalDoc?.community || data.community)
      if (!id) deny("Choose a community.")
      const community = await req.payload.findByID({
        collection: "communities", id: id!, req, user: req.user, overrideAccess: false, depth: 0,
      })
      const owner = (await ownedCommunityIds(req)).includes(id!)
      const target = relationId(originalDoc?.user || data.user)
      if (!target || target === relationId(community.owner)) deny("The owner already has full community access.")
      const next = data.status || originalDoc?.status
      if (owner) {
        if (operation === "create") { data.status = "invited"; data.role = "member" }
        if (operation === "update" && originalDoc.status === "invited" && next === "active") deny("The invited member must accept.")
      } else {
        if (target !== req.user.id || (data.role && data.role !== originalDoc?.role && data.role !== "member"))
          deny("You cannot change this membership.")
        if (operation === "create") {
          if (community.joining === "Invitation only") deny("This community is invitation only.")
          data.status = community.privacy === "private" || community.memberApproval ? "pending" : "active"
          data.role = "member"
        } else if (next === "removed" && originalDoc.status !== "banned") {
          // Members can leave, decline an invitation, or cancel their own request.
        } else if (originalDoc.status === "invited" && next === "active") {
          // Invitation acceptance is performed by its recipient.
        } else if (originalDoc.status === "removed" && ["active", "pending"].includes(next)) {
          if (community.joining === "Invitation only") deny("Ask the owner for a new invitation.")
          data.status = community.privacy === "private" || community.memberApproval ? "pending" : "active"
        } else deny("Only the owner can change this membership.")
      }
      if (operation === "create") {
        const member = await req.payload.findByID({
          collection: "users", id: target!, req, user: req.user, overrideAccess: false, depth: 0,
          select: { name: true },
        })
        data.displayName = member.name || "nmellow member"
      }
      data.community = id
      data.user = target
      data.identityKey = `${id}:${target}`
      return data
    }],
  },
  fields: [
    { name: "community", type: "relationship", relationTo: "communities", required: true, index: true, access: { update: () => false } },
    { name: "user", type: "relationship", relationTo: "users", required: true, index: true, access: { update: () => false } },
    { name: "displayName", type: "text", access: noWrite },
    { name: "role", type: "select", required: true, options: ["member", "moderator"], defaultValue: "member",
      access: { create: () => false, update: async ({ req, doc }) => !!doc && (await ownedCommunityIds(req)).includes(relationId(doc.community)!) } },
    { name: "status", type: "select", required: true, options: ["pending", "active", "invited", "banned", "removed"], defaultValue: "pending",
      access: {
        create: () => false,
        update: async ({ req, doc, data }) => {
          if (!doc || !isAppUser(req.user)) return false
          if ((await ownedCommunityIds(req)).includes(relationId(doc.community)!)) return true
          return relationId(doc.user) === req.user.id && (
            (data?.status === "removed" && doc.status !== "banned") ||
            (data?.status === "active" && doc.status === "invited") ||
            (["active", "pending"].includes(data?.status) && doc.status === "removed")
          )
        },
      } },
    { name: "identityKey", type: "text", unique: true, access: { ...noWrite, read: () => false } },
  ],
}
export const CommunityPosts: CollectionConfig = {
  slug: "community-posts", admin: { group: "Communities", useAsTitle: "text" },
  access: {
    create: appUserOnly,
    read: async ({ req }): Promise<Where> => {
      const readable = await readableCommunityIds(req)
      const rules: Where[] = [
        { and: [{ community: { in: readable } }, { status: { equals: "published" } }] },
      ]
      if (isAppUser(req.user)) rules.push(
        { and: [{ author: { equals: req.user.id } }, { community: { in: readable } }] },
        { community: { in: await moderatedCommunityIds(req) } },
      )
      return { or: rules }
    },
    update: async ({ req }): Promise<Where | false> => isAppUser(req.user) ? {
      or: [{ author: { equals: req.user.id } }, { community: { in: await moderatedCommunityIds(req) } }],
    } : false,
    delete: () => false,
  },
  hooks: {
    beforeChange: [async ({ data, originalDoc, operation, req }) => {
      if (!isAppUser(req.user)) return data
      const id = relationId(originalDoc?.community || data.community)
      if (!id) deny("Choose a community.")
      const community = await req.payload.findByID({
        collection: "communities", id: id!, req, user: req.user, overrideAccess: false, depth: 0,
      })
      const role = await communityRole(req, id!)
      const manager = role === "owner" || role === "moderator"
      if (operation === "create") {
        if (!role || (community.posting === "Moderators only" && !manager)) deny("You do not have permission to post here.")
        const text = typeof data.text === "string" ? data.text.trim() : ""
        if (!text || text.length > 5000) throw new APIError("Write a post of 1–5000 characters.", 400)
        const moderationReq = await createPayloadRequest({
          payload: req.payload, user: req.user, context: { communityPostCheck: true },
        })
        const moderation = await req.payload.findByID({
          collection: "communities", id: id!, req: moderationReq, user: req.user, overrideAccess: false, depth: 0,
          select: { moderationWords: true, links: true },
        })
        const blocked = blockedCommunityPost(text, moderation)
        if (blocked) throw new APIError(blocked, 400)
        data.text = text
        data.author = req.user.id
        data.authorName = req.user.name || "nmellow member"
        data.status = !manager && community.postApproval ? "pending" : "published"
      } else {
        if (!manager && (relationId(originalDoc.author) !== req.user.id || data.status !== "removed"))
          deny("Only moderators can review posts.")
        if (["text", "author", "community"].some(key => data[key] !== undefined && data[key] !== originalDoc[key]))
          deny("Published post content cannot be changed.")
      }
      return data
    }],
  },
  fields: [
    { name: "community", type: "relationship", relationTo: "communities", required: true, index: true, access: { update: () => false } },
    { name: "author", type: "relationship", relationTo: "users", access: noWrite },
    { name: "authorName", type: "text", access: noWrite },
    { name: "text", type: "textarea", required: true, maxLength: 5000 },
    { name: "status", type: "select", required: true, options: ["published", "pending", "rejected", "removed"], defaultValue: "pending",
      access: {
        create: () => false,
        update: async ({ req, doc, data }) => !!doc && (
          (await moderatedCommunityIds(req)).includes(relationId(doc.community)!) ||
          (isAppUser(req.user) && relationId(doc.author) === req.user.id && data?.status === "removed")
        ),
      } },
  ],
}
