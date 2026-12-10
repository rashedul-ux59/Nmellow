import type { Access, PayloadRequest, Where } from "payload"
import { isAppUser } from "@/access/profile-access"
import { relationId } from "@/profile/model"
import type { PageRole } from "./model"

export function acceptedPageMemberships(req: PayloadRequest) {
  if (!isAppUser(req.user)) return Promise.resolve([])
  const key = `page-memberships:${req.user.id}`
  const cached = req.context[key]
  if (cached) return Promise.resolve(cached).then(
    memberships => Array.isArray(memberships) ? memberships : [],
  ) as Promise<import("@/payload-types").PageMember[]>
  const memberships = req.payload.find({
    collection: "page-members", req, user: req.user, overrideAccess: false,
    depth: 0, pagination: false,
    where: { and: [{ email: { equals: req.user.email } }, { status: { equals: "accepted" } }] },
  }).then(result => Array.isArray(result?.docs) ? result.docs : [])
  req.context[key] = memberships
  return memberships
}

export async function managedPageIds(
  req: PayloadRequest,
  roles = ["admin", "editor", "moderator"],
) {
  if (!isAppUser(req.user)) return []
  const members = await acceptedPageMemberships(req)
  return members.filter(member => roles.includes(member.role)).map(doc => relationId(doc.page)!).filter(Boolean)
}
export const pageRead: Access = async ({ req }) => {
  const publicRule: Where = { visibility: { in: ["public", "unlisted"] } }
  if (!isAppUser(req.user)) return publicRule
  return {
    or: [
      publicRule,
      { owner: { equals: req.user.id } },
      { id: { in: await managedPageIds(req) } },
    ],
  }
}
export const pageUpdate: Access = async ({ req }): Promise<Where | false> =>
  isAppUser(req.user)
    ? {
        or: [
          { owner: { equals: req.user.id } },
          { id: { in: await managedPageIds(req, ["admin", "editor"]) } },
        ],
      }
    : false
export async function pageRole(
  req: PayloadRequest,
  pageId: string,
): Promise<PageRole> {
  if (!isAppUser(req.user)) return null
  const page = await req.payload.findByID({
    collection: "pages",
    id: pageId,
    req,
    user: req.user,
    overrideAccess: false,
    depth: 0,
    select: { owner: true },
  })
  if (relationId(page.owner) === req.user.id) return "owner"
  const members = await acceptedPageMemberships(req)
  return members.find(member => relationId(member.page) === pageId)?.role || null
}
export async function writablePageIds(
  req: PayloadRequest,
  roles = ["admin", "editor"],
) {
  if (!isAppUser(req.user)) return []
  const key = `owned-page-ids:${req.user.id}`
  const cached = req.context[key]
  const ownedPageIds = cached
    ? Promise.resolve(cached).then(ids => Array.isArray(ids) ? ids : [])
    : req.payload.find({
        collection: "pages",
        req,
        user: req.user,
        overrideAccess: false,
        depth: 0,
        pagination: false,
        select: { slug: true },
        where: { owner: { equals: req.user.id } },
      }).then(result => Array.isArray(result?.docs) ? result.docs.map(doc => doc.id) : [])
  req.context[key] = ownedPageIds
  return [
    ...await ownedPageIds,
    ...(await managedPageIds(req, roles)),
  ]
}
