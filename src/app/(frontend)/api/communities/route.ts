import { APIError, createPayloadRequest } from "payload"
import { appAuth } from "@/lib/app-auth"
import { findBySlug } from "@/lib/payload"
import { relationId } from "@/profile/model"
import { checkMutationOrigin, privateJson, ProfileInputError, profileFailure, requireProfileUser } from "@/profile/server"
import { communityFields, validateCommunity } from "@/community-feature/model"
import { communityRole, ownedCommunityIds, ownCommunityMemberships } from "@/community-feature/access"
import { communityView } from "@/community-feature/serialize"

function failure(error: unknown) {
  if (error instanceof ProfileInputError || (error instanceof Error && error.name === "ValidationError"))
    return profileFailure(error)
  if (error instanceof APIError && error.status >= 400 && error.status < 500)
    return privateJson({ message: error.message, fieldErrors: { form: error.message } }, error.status)
  return profileFailure(error)
}
export async function GET(request: Request) {
  try {
    const payload = await appAuth.payload()
    const user = await appAuth.currentUser()
    const req = await createPayloadRequest({ user, payload })
    const params = new URL(request.url).searchParams
    const check = params.get("check")
    if (check !== null) {
      const exists = await findBySlug("communities", check, { user, req, depth: 0 })
      return privateJson({ available: !exists })
    }
    const slug = params.get("slug")
    const own = await ownCommunityMemberships(req)
    const owned = await ownedCommunityIds(req)
    const serialize = (doc: import("@/payload-types").Community) => {
      const membership = own.find(member => relationId(member.community) === doc.id)
      const role = owned.includes(doc.id) ? "owner" as const : membership?.status === "active" ? membership.role : null
      return {
        ...communityView(doc), role,
        membership: role === "owner" ? "active" as const : membership?.status || null,
        moderationWords: role === "owner" ? doc.moderationWords || "" : "",
      }
    }
    if (!slug) {
      const result = await payload.find({
        collection: "communities", req, user, overrideAccess: false, depth: 1, limit: 100, sort: "-createdAt",
      })
      return privateJson({ communities: result.docs.map(serialize), signedIn: !!user })
    }
    const doc = await findBySlug("communities", slug, { user, req, depth: 1 })
    if (!doc) return privateJson({ message: "This community could not be found." }, 404)
    const community = serialize(doc)
    const [posts, members] = await Promise.all([
      payload.find({
        collection: "community-posts", req, user, overrideAccess: false, depth: 0,
        where: { community: { equals: doc.id } }, limit: 100, sort: "-createdAt",
      }),
      user ? payload.find({
        collection: "community-members", req, user, overrideAccess: false, depth: 0,
        where: { community: { equals: doc.id } }, limit: 100, sort: "-createdAt",
      }) : null,
    ])
    return privateJson({
      community, signedIn: !!user,
      posts: posts.docs.map(post => ({
        id: post.id, text: post.text, status: post.status, authorName: post.authorName || "nmellow member",
        createdAt: post.createdAt, own: !!user && relationId(post.author) === user.id,
      })),
      members: members?.docs.map(member => ({
        id: member.id, displayName: member.displayName || "nmellow member", role: member.role, status: member.status,
      })) || [],
    })
  } catch (error) { return failure(error) }
}
export async function POST(request: Request) {
  try {
    checkMutationOrigin(request)
    const user = await requireProfileUser()
    const payload = await appAuth.payload()
    const req = await createPayloadRequest({ user, payload })
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new ProfileInputError({ form: "Send a valid request." })
    const actions: Record<string, string[]> = {
      create: ["data"], edit: ["id", "data"], join: ["id"], leave: ["id"], accept: ["id"],
      invite: ["id", "email"], member: ["id", "memberId", "status", "role"],
      post: ["id", "text"], moderate: ["id", "postId", "status"],
    }
    const action = body.action
    if (typeof action !== "string" || !actions[action] || Object.keys(body).some(key => key !== "action" && !actions[action].includes(key)))
      throw new ProfileInputError({ form: "Unsupported community action or field." })
    if (action === "create" || action === "edit") {
      const data = body.data
      if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).some(key => !communityFields.includes(key)))
        throw new ProfileInputError({ form: "Check your community information." })
      const errors = validateCommunity(data)
      if (Object.keys(errors).length) throw new ProfileInputError(errors)
      const safe = { ...data, name: data.name.trim(), description: data.description.trim(), guidelines: data.guidelines.trim() }
      const duplicate = await findBySlug("communities", safe.slug, { user, req, depth: 0 })
      if (duplicate && (action === "create" || duplicate.id !== body.id))
        throw new ProfileInputError({ slug: "This username is already taken. Choose another." }, 409)
      const doc = action === "create"
        ? await payload.create({ collection: "communities", req, user, overrideAccess: false, data: safe })
        : await payload.update({ collection: "communities", id: String(body.id || ""), req, user, overrideAccess: false, data: safe })
      return privateJson({ community: { ...communityView(doc), role: "owner", membership: "active", moderationWords: doc.moderationWords || "" } })
    }
    if (typeof body.id !== "string" || !body.id) throw new ProfileInputError({ form: "Choose a community." })
    const community = await payload.findByID({ collection: "communities", id: body.id, req, user, overrideAccess: false, depth: 0 })
    const role = await communityRole(req, community.id)
    if (["join", "leave", "accept"].includes(action)) {
      if (role === "owner") throw new ProfileInputError({ form: "The owner already has full access." })
      const existing = (await ownCommunityMemberships(req)).find(member => relationId(member.community) === community.id)
      if (action === "join") {
        if (existing?.status === "banned") throw new ProfileInputError({ form: "You cannot join this community." }, 403)
        if (existing && ["active", "pending", "invited"].includes(existing.status)) return privateJson({ status: existing.status })
      } else if (!existing) throw new ProfileInputError({ form: "No membership was found." }, 404)
      const status = action === "leave" ? "removed" : action === "accept" ? "active"
        : community.privacy === "private" || community.memberApproval ? "pending" : "active"
      const member = existing
        ? await payload.update({ collection: "community-members", id: existing.id, req, user, overrideAccess: false, data: { status } })
        : await payload.create({ collection: "community-members", req, user, overrideAccess: false, data: { community: community.id, user: user.id, role: "member", status } })
      return privateJson({ status: member.status })
    }
    if (action === "invite") {
      if (role !== "owner") throw new ProfileInputError({ form: "Only the owner can invite members." }, 403)
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ProfileInputError({ email: "Enter a valid account email." })
      req.context.communityInvitationLookup = { communityId: community.id, email }
      const users = await payload.find({ collection: "users", req, user, overrideAccess: false, depth: 0, limit: 1, where: { email: { equals: email } }, select: { name: true } })
      const target = users.docs[0]
      if (!target || target.id === user.id) throw new ProfileInputError({ email: "Choose another existing nmellow account." })
      const existing = await payload.find({
        collection: "community-members", req, user, overrideAccess: false, depth: 0, limit: 1,
        where: { and: [{ community: { equals: community.id } }, { user: { equals: target.id } }] },
      })
      if (existing.docs[0] && existing.docs[0].status !== "removed") throw new ProfileInputError({ email: "This account already has a membership or invitation." })
      if (existing.docs[0]) await payload.update({ collection: "community-members", id: existing.docs[0].id, req, user, overrideAccess: false, data: { status: "invited", role: "member" } })
      else await payload.create({ collection: "community-members", req, user, overrideAccess: false, data: { community: community.id, user: target.id, role: "member", status: "invited" } })
      return privateJson({ success: true })
    }
    if (action === "member") {
      if (role !== "owner") throw new ProfileInputError({ form: "Only the owner can manage members." }, 403)
      const member = await payload.findByID({ collection: "community-members", id: String(body.memberId || ""), req, user, overrideAccess: false, depth: 0 })
      if (relationId(member.community) !== community.id) throw new ProfileInputError({ form: "That member belongs to another community." }, 403)
      if (!["active", "removed", "banned"].includes(body.status) || !["member", "moderator"].includes(body.role))
        throw new ProfileInputError({ form: "Choose a valid membership status and role." })
      await payload.update({ collection: "community-members", id: member.id, req, user, overrideAccess: false, data: { status: body.status, role: body.role } })
      return privateJson({ success: true })
    }
    if (action === "post") {
      const text = typeof body.text === "string" ? body.text.trim() : ""
      if (!text || text.length > 5000) throw new ProfileInputError({ text: "Write a post of 1–5000 characters." })
      const post = await payload.create({ collection: "community-posts", req, user, overrideAccess: false, data: { community: community.id, text, status: "pending" } })
      return privateJson({ status: post.status })
    }
    if (action === "moderate") {
      if (!["published", "rejected", "removed"].includes(body.status)) throw new ProfileInputError({ form: "Choose a valid post status." })
      const post = await payload.findByID({ collection: "community-posts", id: String(body.postId || ""), req, user, overrideAccess: false, depth: 0 })
      if (relationId(post.community) !== community.id) throw new ProfileInputError({ form: "That post belongs to another community." }, 403)
      await payload.update({ collection: "community-posts", id: post.id, req, user, overrideAccess: false, data: { status: body.status } })
      return privateJson({ success: true })
    }
    throw new ProfileInputError({ form: "Choose an action." })
  } catch (error) { return failure(error) }
}
