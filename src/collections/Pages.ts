import type { CollectionConfig, Field, PayloadRequest, Where } from "payload"
import { APIError, createPayloadRequest } from "payload"
import { isAppUser } from "@/access/profile-access"
import { relationId } from "@/profile/model"
import {
  acceptedPageMemberships,
  managedPageIds,
  pageRead,
  pageRole,
  pageUpdate,
  writablePageIds,
} from "@/page-feature/access"
import { invalidatePages } from "@/page-feature/cache"
import { storedPageCategories, validatePage } from "@/page-feature/model"

const noWrite = { create: () => false, update: () => false }
const adminOnly = ({ req }: { req: PayloadRequest }) =>
  req.user?.collection === "admins"
const settingsAccess = async ({
  req,
  doc,
}: {
  req: PayloadRequest
  doc?: Record<string, unknown>
}) => {
  if (!isAppUser(req.user) || !doc?.id) return false
  if (relationId(doc.owner) === req.user.id) return true
  const members = await acceptedPageMemberships(req)
  return members.some(member => relationId(member.page) === doc.id && member.role === "admin")
}
const setting = (field: Field): Field =>
  ({
    ...field,
    access: {
      read: (args: any) =>
        args.req.context.pageModerationCheck || settingsAccess(args),
    },
  }) as Field
const fail = (message: string) => {
  throw new APIError(message, 400)
}
const pageInvalidation = async ({ doc, previousDoc, req }: any) => {
  if (doc.slug) invalidatePages(doc.slug, previousDoc?.slug)
  else {
    for (const value of [doc.page, previousDoc?.page]) {
      const id = relationId(value)
      if (!id) continue
      const page = await req.payload
        .findByID({
          collection: "pages",
          id,
          req,
          overrideAccess: false,
          user: req.user,
          depth: 0,
        })
        .catch(() => null)
      invalidatePages(page?.slug)
    }
  }
  return doc
}
async function checkImage(req: PayloadRequest, value: unknown) {
  if (!isAppUser(req.user) || !relationId(value)) return
  const media = await req.payload.findByID({
    collection: "media",
    id: relationId(value)!,
    req,
    user: req.user,
    overrideAccess: false,
    depth: 0,
  })
  if (
    relationId(media.owner) !== req.user.id ||
    !["image/jpeg", "image/png", "image/webp"].includes(media.mimeType || "") ||
    media.audience !== "everyone"
  )
    fail("Choose a public image uploaded by your account.")
}
export const Pages: CollectionConfig = {
  slug: "pages",
  admin: { group: "Pages", useAsTitle: "name" },
  access: {
    read: pageRead,
    create: ({ req }) => isAppUser(req.user),
    update: pageUpdate,
    delete: () => false,
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, operation, req }) => {
        if (!isAppUser(req.user)) return data
        data.owner = operation === "create" ? req.user.id : originalDoc.owner
        const merged = { ...originalDoc, ...data }
        const errors = validatePage(merged)
        if (Object.keys(errors).length) fail(Object.values(errors)[0])
        if (operation === "update") {
          const role = await pageRole(req, originalDoc.id)
          if (
            role === "editor" &&
            [
              "visibility",
              "messaging",
              "followersVisible",
              "notifications",
              "moderationWords",
            ].some(
              (key) =>
                data[key] !== undefined && data[key] !== originalDoc[key],
            )
          )
            fail("Only page owners and admins can change settings.")
        }
        if (relationId(data.photo) !== relationId(originalDoc?.photo))
          await checkImage(req, data.photo)
        if (relationId(data.cover) !== relationId(originalDoc?.cover))
          await checkImage(req, data.cover)
        return data
      },
    ],
    afterChange: [pageInvalidation],
    afterDelete: [pageInvalidation],
  },
  fields: [
    {
      name: "owner",
      type: "relationship",
      relationTo: "users",
      index: true,
      access: { ...noWrite, read: ({ req }) => isAppUser(req.user) },
    },
    { name: "name", type: "text", required: true, maxLength: 80 },
    { name: "slug", type: "text", required: true, unique: true, index: true },
    {
      name: "category",
      type: "select",
      required: true,
      options: storedPageCategories,
    },
    { name: "bio", type: "textarea", required: true, maxLength: 500 },
    { name: "photo", type: "upload", relationTo: "media" },
    { name: "cover", type: "upload", relationTo: "media" },
    ...["website", "contactEmail", "phone", "location"].map(
      (name) => ({ name, type: "text", maxLength: 254 }) as Field,
    ),
    {
      name: "visibility",
      type: "select",
      required: true,
      defaultValue: "public",
      options: ["public", "unlisted", "private"],
    },
    { name: "messaging", type: "checkbox", defaultValue: true },
    { name: "followersVisible", type: "checkbox", defaultValue: true },
    setting({ name: "notifications", type: "checkbox", defaultValue: true }),
    setting({ name: "moderationWords", type: "textarea", maxLength: 1000 }),
    {
      name: "demoFollowers",
      type: "number",
      min: 0,
      defaultValue: 0,
      access: { create: adminOnly, update: adminOnly },
    },
  ],
}
const postWrite = async ({ req }: { req: PayloadRequest }) =>
  isAppUser(req.user)
    ? {
        page: {
          in: await writablePageIds(req, ["admin", "editor", "moderator"]),
        },
      }
    : false
export const PagePosts: CollectionConfig = {
  slug: "page-posts",
  admin: { group: "Pages", useAsTitle: "text" },
  access: {
    create: ({ req }) => isAppUser(req.user),
    read: async ({ req }) => {
      const pages = await req.payload.find({
        collection: "pages",
        req,
        user: req.user,
        overrideAccess: false,
        depth: 0,
        pagination: false,
        select: { slug: true },
      })
      const visible: Where = {
        and: [
          { page: { in: pages.docs.map((page) => page.id) } },
          { status: { equals: "published" } },
        ],
      }
      return isAppUser(req.user)
        ? {
            or: [
              visible,
              {
                page: {
                  in: await writablePageIds(req, [
                    "admin",
                    "editor",
                    "moderator",
                  ]),
                },
              },
            ],
          }
        : visible
    },
    update: postWrite,
    delete: () => false,
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req }) => {
        const id = relationId(originalDoc?.page || data.page)
        if (!id) fail("Choose a page.")
        if (isAppUser(req.user)) {
          const role = await pageRole(req, id!)
          if (!role) fail("You do not have access to manage this page.")
          if (
            role === "moderator" &&
            (!originalDoc ||
              ["text", "image", "pinned"].some(
                (key) =>
                  data[key] !== undefined && data[key] !== originalDoc[key],
              ))
          )
            fail("Moderators can archive or restore posts, not edit them.")
          if (relationId(data.image) !== relationId(originalDoc?.image))
            await checkImage(req, data.image)
        }
        data.page = id
        return data
      },
    ],
    afterChange: [pageInvalidation],
    afterDelete: [pageInvalidation],
  },
  fields: [
    {
      name: "page",
      type: "relationship",
      relationTo: "pages",
      required: true,
      index: true,
      access: { update: () => false },
    },
    { name: "text", type: "textarea", required: true, maxLength: 5000 },
    { name: "image", type: "upload", relationTo: "media" },
    {
      name: "status",
      type: "select",
      defaultValue: "published",
      required: true,
      options: ["published", "draft", "archived"],
    },
    { name: "pinned", type: "checkbox", defaultValue: false },
  ],
}
export const PageMembers: CollectionConfig = {
  slug: "page-members",
  admin: { group: "Pages", useAsTitle: "email" },
  access: {
    create: ({ req }) => isAppUser(req.user),
    read: ({ req }): Where | false =>
      isAppUser(req.user)
        ? {
            or: [
              { email: { equals: req.user.email } },
              { invitedBy: { equals: req.user.id } },
            ],
          }
        : false,
    update: ({ req }): Where | false =>
      isAppUser(req.user)
        ? {
            or: [
              { email: { equals: req.user.email } },
              { invitedBy: { equals: req.user.id } },
            ],
          }
        : false,
    delete: ({ req }) =>
      isAppUser(req.user) ? { invitedBy: { equals: req.user.id } } : false,
  },
  hooks: {
    beforeChange: [
      async ({ data, originalDoc, req, operation }) => {
        if (!isAppUser(req.user)) return data
        if (
          originalDoc?.email === req.user.email &&
          originalDoc.status === "pending" &&
          data.status === "accepted"
        )
          return { ...originalDoc, status: "accepted" }
        const page = relationId(originalDoc?.page || data.page)!
        const role = await pageRole(req, page)
        if (role === "owner") {
          data.invitedBy = req.user.id
          data.email = String(data.email || originalDoc?.email || "")
            .trim()
            .toLowerCase()
          if (data.email === req.user.email) fail("You already own this page.")
          if (operation === "create") data.status = "pending"
        } else if (
          originalDoc?.email === req.user.email &&
          originalDoc.status === "pending" &&
          data.status === "accepted"
        ) {
          data = { ...originalDoc, status: "accepted" }
        } else fail("Only the owner can manage page access.")
        data.identityKey = `${page}:${data.email || originalDoc.email}`
        data.page = page
        return data
      },
    ],
  },
  fields: [
    {
      name: "page",
      type: "relationship",
      relationTo: "pages",
      required: true,
      index: true,
      access: { update: () => false },
    },
    { name: "email", type: "email", required: true },
    {
      name: "role",
      type: "select",
      required: true,
      options: ["admin", "editor", "moderator"],
    },
    {
      name: "status",
      type: "select",
      defaultValue: "pending",
      options: ["pending", "accepted"],
    },
    {
      name: "invitedBy",
      type: "relationship",
      relationTo: "users",
      access: noWrite,
    },
    { name: "identityKey", type: "text", unique: true, access: noWrite },
  ],
}
export const PageFollows: CollectionConfig = {
  slug: "page-follows",
  admin: { group: "Pages" },
  access: {
    create: ({ req }) => isAppUser(req.user),
    read: async ({ req }): Promise<Where> => {
      const key = `page-follower-visibility:${req.user?.id || "public"}:${!!req.context.pageFollowerCount}`
      if (!req.context[key]) req.context[key] = (async () => {
        const visible = await req.payload.find({
          collection: "pages", req, user: req.user, overrideAccess: false,
          depth: 0, pagination: false, select: { followersVisible: true, owner: true },
        })
        const team = isAppUser(req.user) ? await managedPageIds(req) : []
        return visible.docs.filter(page =>
          req.context.pageFollowerCount || page.followersVisible ||
          (isAppUser(req.user) && relationId(page.owner) === req.user.id) ||
          team.includes(page.id),
        ).map(page => page.id)
      })()
      const ids = await (req.context[key] as Promise<string[]>)
      return isAppUser(req.user)
        ? { or: [{ page: { in: ids } }, { user: { equals: req.user.id } }] }
        : { page: { in: ids } }
    },
    update: () => false,
    delete: ({ req }) =>
      isAppUser(req.user) ? { user: { equals: req.user.id } } : false,
  },
  hooks: {
    beforeChange: [
      async ({ data, req }) => {
        if (!isAppUser(req.user)) return data
        await req.payload.findByID({
          collection: "pages",
          id: relationId(data.page)!,
          req,
          user: req.user,
          overrideAccess: false,
          depth: 0,
        })
        data.user = req.user.id
        data.displayName = req.user.name || "nmellow member"
        data.identityKey = `${relationId(data.page)}:${req.user.id}`
        return data
      },
    ],
    afterChange: [pageInvalidation],
    afterDelete: [pageInvalidation],
  },
  fields: [
    {
      name: "page",
      type: "relationship",
      relationTo: "pages",
      required: true,
      index: true,
    },
    {
      name: "user",
      type: "relationship",
      relationTo: "users",
      access: { ...noWrite, read: ({ req }) => isAppUser(req.user) },
    },
    { name: "displayName", type: "text", access: noWrite },
    {
      name: "identityKey",
      type: "text",
      unique: true,
      access: { ...noWrite, read: () => false },
    },
  ],
}
export const PageMessages: CollectionConfig = {
  slug: "page-messages",
  admin: { group: "Pages", useAsTitle: "text" },
  access: {
    create: ({ req }) => isAppUser(req.user),
    read: async ({ req }): Promise<Where | false> =>
      isAppUser(req.user)
        ? {
            or: [
              { sender: { equals: req.user.id } },
              {
                page: {
                  in: await writablePageIds(req, ["admin", "moderator"]),
                },
              },
            ],
          }
        : false,
    update: async ({ req }) =>
      isAppUser(req.user)
        ? { page: { in: await writablePageIds(req, ["admin", "moderator"]) } }
        : false,
    delete: () => false,
  },
  hooks: {
    beforeChange: [
      async ({ data, operation, req }) => {
        if (!isAppUser(req.user)) return data
        if (operation === "create") {
          const moderationReq = await createPayloadRequest({
            payload: req.payload, user: req.user,
            context: { pageModerationCheck: true },
          })
          const page = await req.payload.findByID({
            collection: "pages",
            id: relationId(data.page)!,
            req: moderationReq,
            user: req.user,
            overrideAccess: false,
            depth: 0,
          })
          if (!page.messaging) fail("This page is not accepting messages.")
          const words = (page.moderationWords || "")
            .split(",")
            .map((word) => word.trim().toLowerCase())
            .filter(Boolean)
          if (
            words.some((word) => String(data.text).toLowerCase().includes(word))
          )
            fail("Your message contains a word this page has filtered.")
          data.sender = req.user.id
          data.senderName = req.user.name || "nmellow member"
          data.read = false
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: "page",
      type: "relationship",
      relationTo: "pages",
      required: true,
      index: true,
      access: { update: () => false },
    },
    {
      name: "sender",
      type: "relationship",
      relationTo: "users",
      access: noWrite,
    },
    { name: "senderName", type: "text", access: noWrite },
    {
      name: "text",
      type: "textarea",
      required: true,
      maxLength: 2000,
      access: { update: () => false },
    },
    {
      name: "read",
      type: "checkbox",
      defaultValue: false,
      access: { create: () => false },
    },
  ],
}
