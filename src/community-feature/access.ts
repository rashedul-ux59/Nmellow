import type { Access, PayloadRequest, Where } from "payload"
import { isAppUser } from "@/access/profile-access"
import { relationId } from "@/profile/model"

export function ownedCommunityIds(req: PayloadRequest): Promise<string[]> {
  if (!isAppUser(req.user)) return Promise.resolve([])
  const key = `community-owned:${req.user.id}`
  const cached = req.context[key]
  if (cached) return Promise.resolve(cached).then(value => Array.isArray(value) ? value : [])
  const task = req.payload.find({
    collection: "communities", req, user: req.user, overrideAccess: false, depth: 0,
    pagination: false, where: { owner: { equals: req.user.id } }, select: { slug: true, owner: true },
  }).then(result => Array.isArray(result?.docs) ? result.docs.map(doc => doc.id) : [])
  // Local API setup can replace req.context before returning its promise.
  req.context[key] = task
  return task
}
export function ownCommunityMemberships(req: PayloadRequest): Promise<import("@/payload-types").CommunityMember[]> {
  if (!isAppUser(req.user)) return Promise.resolve([])
  const key = `community-memberships:${req.user.id}`
  const cached = req.context[key]
  if (cached) return Promise.resolve(cached).then(value => Array.isArray(value) ? value : [])
  const task = req.payload.find({
    collection: "community-members", req, user: req.user, overrideAccess: false,
    depth: 0, pagination: false, where: { user: { equals: req.user.id } },
  }).then(result => Array.isArray(result?.docs) ? result.docs : [])
  req.context[key] = task
  return task
}
export async function communityRole(req: PayloadRequest, id: string) {
  if (!isAppUser(req.user)) return null
  if ((await ownedCommunityIds(req)).includes(id)) return "owner" as const
  const member = (await ownCommunityMemberships(req)).find(doc => relationId(doc.community) === id)
  return member?.status === "active" ? member.role : null
}
export async function readableCommunityIds(req: PayloadRequest) {
  const publicCommunities = await req.payload.find({
    collection: "communities", req, user: req.user, overrideAccess: false, depth: 0,
    pagination: false, where: { privacy: { equals: "public" } }, select: { slug: true },
  })
  const memberships = await ownCommunityMemberships(req)
  return [...(Array.isArray(publicCommunities?.docs) ? publicCommunities.docs.map(doc => doc.id) : []), ...await ownedCommunityIds(req),
    ...memberships.filter(doc => doc.status === "active").map(doc => relationId(doc.community)!)]
}
export async function moderatedCommunityIds(req: PayloadRequest) {
  return [...await ownedCommunityIds(req), ...(await ownCommunityMemberships(req))
    .filter(doc => doc.status === "active" && doc.role === "moderator").map(doc => relationId(doc.community)!)]
}
export const communityMemberRead: Access = async ({ req }): Promise<Where | false> => isAppUser(req.user) ? {
  or: [{ user: { equals: req.user.id } }, { community: { in: await ownedCommunityIds(req) } }],
} : false

// A server-minted, owner-verified lookup grants access to one invitation recipient,
// not a public account directory. Ordinary app and REST requests have no capability.
export async function communityInviteEmail(req: PayloadRequest): Promise<string | null> {
  if (!isAppUser(req.user)) return null
  const lookup = req.context.communityInvitationLookup
  if (!lookup || typeof lookup !== "object") return null
  const { communityId, email } = lookup as Record<string, unknown>
  if (typeof communityId !== "string" || typeof email !== "string") return null
  return (await ownedCommunityIds(req)).includes(communityId) ? email : null
}
