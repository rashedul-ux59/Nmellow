import { appAuth } from "@/lib/app-auth"
import {
  checkMutationOrigin,
  privateJson,
  ProfileInputError,
  profileFailure,
  requireProfileUser,
} from "@/profile/server"
import { pageRole } from "@/page-feature/access"
import { relationId } from "@/profile/model"
import { validatePage } from "@/page-feature/model"
import { createPayloadRequest } from "payload"
import { memberView, messageView, pageView, postView } from "@/page-feature/serialize"
import { findBySlug } from "@/lib/payload"

export async function GET(request: Request) {
  try {
    const user = await appAuth.currentUser()
    const payload = await appAuth.payload()
    const req = await createPayloadRequest({ user, payload })
    const countReq = await createPayloadRequest({ user, payload, context: { pageFollowerCount: true } })
    const params = new URL(request.url).searchParams
    const slug = params.get("slug")
    const found = slug ? await findBySlug("pages", slug, { user, depth: 1, req }) : null
    const records = slug ? { docs: found ? [found] : [] } : await payload.find({
      collection: "pages",
      user,
      req,
      overrideAccess: false,
      depth: 1,
      limit: 100,
      sort: "name",
      where: user ? undefined : { visibility: { equals: "public" } },
    })
    const pages = await Promise.all(
      records.docs.map(async (page) => {
        const [role, followers, ownFollow] = await Promise.all([
          user && relationId(page.owner) === user.id ? Promise.resolve("owner" as const) : pageRole(req, page.id),
          payload.count({
            collection: "page-follows",
            user,
            req: countReq,
            overrideAccess: false,
            where: { page: { equals: page.id } },
          }),
          user
            ? payload.find({
                collection: "page-follows",
                user,
                req,
                overrideAccess: false,
                depth: 0,
                limit: 1,
                where: {
                  and: [
                    { page: { equals: page.id } },
                    { user: { equals: user.id } },
                  ],
                },
              })
            : null,
        ])
        return {
          ...pageView(page),
          role,
          followerCount: (page.demoFollowers || 0) + followers.totalDocs,
          following: !!ownFollow?.docs.length,
        }
      }),
    )
    if (!slug) {
      const invitations = user
        ? await payload.find({
            collection: "page-members",
            user,
            req,
            overrideAccess: false,
            depth: 1,
            limit: 100,
            where: {
              and: [
                { email: { equals: user.email } },
                { status: { equals: "pending" } },
              ],
            },
          })
        : null
      return privateJson({
        pages: pages.filter(
          (page) => page.visibility === "public" || page.role || page.following,
        ),
        invitations: invitations?.docs.map(memberView) || [],
        signedIn: !!user,
      })
    }
    const page = pages[0]
    if (!page)
      return privateJson(
        { message: "This page is unavailable or private." },
        404,
      )
    const [posts, followers, members, messages] = await Promise.all([
      payload.find({
        collection: "page-posts",
        user,
        req,
        overrideAccess: false,
        depth: 1,
        limit: 100,
        sort: "-createdAt",
        where: { page: { equals: page.id } },
      }),
      page.followersVisible || page.role
        ? payload.find({
            collection: "page-follows",
            user,
            req,
            overrideAccess: false,
            depth: 0,
            limit: 100,
            sort: "-createdAt",
            where: { page: { equals: page.id } },
          })
        : null,
      page.role === "owner"
        ? payload.find({
            collection: "page-members",
            user,
            req,
            overrideAccess: false,
            depth: 0,
            limit: 100,
            where: { page: { equals: page.id } },
          })
        : null,
      ["owner", "admin", "moderator"].includes(page.role || "")
        ? payload.find({
            collection: "page-messages",
            user,
            req,
            overrideAccess: false,
            depth: 0,
            limit: 100,
            sort: "-createdAt",
            where: { page: { equals: page.id } },
          })
        : null,
    ])
    return privateJson({
      page,
      posts: posts.docs.map(postView),
      followers:
        followers?.docs.map((item) => ({
          id: item.id,
          displayName: item.displayName,
          createdAt: item.createdAt,
        })) || [],
      members: members?.docs.map(memberView) || [],
      messages: messages?.docs.map(messageView) || [],
      signedIn: !!user,
    })
  } catch (error) {
    return profileFailure(error)
  }
}

export async function POST(request: Request) {
  try {
    checkMutationOrigin(request)
    const user = await requireProfileUser()
    const payload = await appAuth.payload()
    const req = await createPayloadRequest({ user, payload })
    let body: Record<string, unknown>
    try {
      body = await request.json()
    } catch {
      throw new ProfileInputError({ form: "Send a valid request." })
    }
    if (!body || Array.isArray(body) || typeof body !== "object")
      throw new ProfileInputError({ form: "Send a valid request." })
    const { action } = body
    const allowed: Record<string, string[]> = {
      create: ["data"],
      edit: ["id", "data"],
      post: ["id", "text", "image", "status"],
      "edit-post": ["id", "postId", "text", "image", "status", "pinned"],
      follow: ["id", "following"],
      message: ["id", "text"],
      "read-message": ["id", "messageId"],
      invite: ["id", "email", "role"],
      "update-member": ["id", "memberId", "role"],
      "remove-member": ["id", "memberId"],
      "accept-invite": ["memberId"],
    }
    if (
      typeof action !== "string" ||
      !allowed[action] ||
      Object.keys(body).some(
        (key) => key !== "action" && !allowed[action].includes(key),
      )
    )
      throw new ProfileInputError({ form: "Unsupported page action or field." })
    const id = typeof body.id === "string" ? body.id : ""
    const text = typeof body.text === "string" ? body.text.trim() : ""
    if (action === "create" || action === "edit") {
      if (
        !body.data ||
        typeof body.data !== "object" ||
        Array.isArray(body.data)
      )
        throw new ProfileInputError({ form: "Check your page information." })
      const data = body.data as Record<string, unknown>
      const keys = [
        "name",
        "slug",
        "category",
        "bio",
        "website",
        "contactEmail",
        "phone",
        "location",
        "photo",
        "cover",
        "visibility",
        "messaging",
        "followersVisible",
        "notifications",
        "moderationWords",
      ]
      if (Object.keys(data).some((key) => !keys.includes(key)))
        throw new ProfileInputError({
          form: "An unsupported page field was submitted.",
        })
      const errors = validatePage(data)
      for (const key of ["photo", "cover"])
        if (data[key] != null && typeof data[key] !== "string")
          errors[key] = "Choose a valid uploaded image."
      for (const key of ["messaging", "followersVisible", "notifications"])
        if (data[key] !== undefined && typeof data[key] !== "boolean")
          errors[key] = "Choose on or off."
      if (
        data.visibility !== undefined &&
        !["public", "unlisted", "private"].includes(String(data.visibility))
      )
        errors.visibility = "Choose a valid visibility."
      if (
        data.moderationWords !== undefined &&
        (typeof data.moderationWords !== "string" ||
          data.moderationWords.length > 1000)
      )
        errors.moderationWords = "Use up to 1000 characters."
      if (Object.keys(errors).length) throw new ProfileInputError(errors)
      const safe = {
        ...data,
        name: String(data.name).trim(),
        slug: String(data.slug).toLowerCase(),
        bio: String(data.bio).trim(),
      }
      const page =
        action === "create"
          ? await payload.create({
              collection: "pages",
              user,
              overrideAccess: false,
              data: safe as any,
            })
          : await payload.update({
              collection: "pages",
              id,
              user,
              overrideAccess: false,
              data: safe as any,
            })
      return privateJson({ page: pageView(page) })
    }
    if (action === "accept-invite") {
      const memberId = String(body.memberId || "")
      const invite = await payload.findByID({
        collection: "page-members",
        id: memberId,
        user,
        overrideAccess: false,
        depth: 0,
      })
      if (invite.email !== user.email || invite.status !== "pending")
        throw new ProfileInputError(
          { form: "This invitation is not available." },
          403,
        )
      await payload.update({
        collection: "page-members",
        id: memberId,
        user,
        overrideAccess: false,
        data: { status: "accepted" },
      })
      return privateJson({ success: true })
    }
    const page = await payload.findByID({
      collection: "pages",
      id,
      user,
      overrideAccess: false,
      depth: 0,
    })
    const role = await pageRole(req, id)
    if (action === "follow") {
      if (typeof body.following !== "boolean")
        throw new ProfileInputError({ form: "Choose follow or unfollow." })
      const existing = await payload.find({
        collection: "page-follows",
        user,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        where: {
          and: [{ page: { equals: id } }, { user: { equals: user.id } }],
        },
      })
      if (body.following && !existing.docs.length)
        await payload.create({
          collection: "page-follows",
          user,
          overrideAccess: false,
          data: { page: id },
        })
      if (!body.following && existing.docs[0])
        await payload.delete({
          collection: "page-follows",
          id: existing.docs[0].id,
          user,
          overrideAccess: false,
        })
      return privateJson({ following: body.following })
    }
    if (action === "message") {
      if (!text || text.length > 2000)
        throw new ProfileInputError({
          text: "Write a message of 1–2000 characters.",
        })
      await payload.create({
        collection: "page-messages",
        user,
        overrideAccess: false,
        data: { page: id, text },
      })
      return privateJson({ success: true })
    }
    if (!role)
      throw new ProfileInputError(
        { form: "Only the page team can do this." },
        403,
      )
    if (action === "post" || action === "edit-post") {
      if (action === "post" && role === "moderator")
        throw new ProfileInputError(
          { form: "Moderators cannot create posts." },
          403,
        )
      if (
        (action === "post" || body.text !== undefined) &&
        (!text || text.length > 5000)
      )
        throw new ProfileInputError({
          text: "Write a post of 1–5000 characters.",
        })
      if (
        body.status !== undefined &&
        !["published", "draft", "archived"].includes(String(body.status))
      )
        throw new ProfileInputError({ status: "Choose a valid post status." })
      if (body.image != null && typeof body.image !== "string")
        throw new ProfileInputError({ image: "Choose a valid image." })
      if (body.pinned !== undefined && typeof body.pinned !== "boolean")
        throw new ProfileInputError({ pinned: "Choose on or off." })
      if (action === "post")
        await payload.create({
          collection: "page-posts",
          user,
          overrideAccess: false,
          data: {
            page: id,
            text,
            image: body.image as string | undefined,
            status: (body.status || "published") as "published" | "draft",
          },
        })
      else {
        const postId = String(body.postId || "")
        const post = await payload.findByID({
          collection: "page-posts",
          id: postId,
          user,
          overrideAccess: false,
          depth: 0,
        })
        if (relationId(post.page) !== id)
          throw new ProfileInputError(
            { form: "This post belongs to another page." },
            403,
          )
        const data = Object.fromEntries(
          ["text", "image", "status", "pinned"]
            .filter((key) => body[key] !== undefined)
            .map((key) => [key, key === "text" ? text : body[key]]),
        )
        await payload.update({
          collection: "page-posts",
          id: postId,
          user,
          overrideAccess: false,
          data,
        })
      }
      return privateJson({ success: true })
    }
    if (action === "read-message") {
      const message = await payload.findByID({
        collection: "page-messages",
        id: String(body.messageId || ""),
        user,
        overrideAccess: false,
        depth: 0,
      })
      if (relationId(message.page) !== id)
        throw new ProfileInputError(
          { form: "This message belongs to another page." },
          403,
        )
      await payload.update({
        collection: "page-messages",
        id: message.id,
        user,
        overrideAccess: false,
        data: { read: true },
      })
      return privateJson({ success: true })
    }
    if (role !== "owner")
      throw new ProfileInputError(
        { form: "Only the owner can manage page access." },
        403,
      )
    if (action === "invite" || action === "update-member") {
      if (!["admin", "editor", "moderator"].includes(String(body.role)))
        throw new ProfileInputError({
          role: "Choose an admin, editor, or moderator role.",
        })
      if (action === "invite") {
        const email =
          typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
          throw new ProfileInputError({ email: "Enter a valid account email." })
        await payload.create({
          collection: "page-members",
          user,
          overrideAccess: false,
          data: {
            page: id,
            email,
            role: body.role as "admin" | "editor" | "moderator",
          },
        })
      } else {
        const member = await payload.findByID({
          collection: "page-members",
          id: String(body.memberId || ""),
          user,
          overrideAccess: false,
          depth: 0,
        })
        if (relationId(member.page) !== id)
          throw new ProfileInputError(
            { form: "This member belongs to another page." },
            403,
          )
        await payload.update({
          collection: "page-members",
          id: member.id,
          user,
          overrideAccess: false,
          data: { role: body.role as "admin" | "editor" | "moderator" },
        })
      }
      return privateJson({ success: true })
    }
    if (action === "remove-member") {
      const member = await payload.findByID({
        collection: "page-members",
        id: String(body.memberId || ""),
        user,
        overrideAccess: false,
        depth: 0,
      })
      if (relationId(member.page) !== id)
        throw new ProfileInputError(
          { form: "This member belongs to another page." },
          403,
        )
      await payload.delete({
        collection: "page-members",
        id: member.id,
        user,
        overrideAccess: false,
      })
      return privateJson({ success: true })
    }
    return privateJson({ page })
  } catch (error) {
    if (error instanceof SyntaxError)
      return privateJson({ message: "Send a valid request." }, 400)
    if (
      error &&
      typeof error === "object" &&
      "status" in error &&
      typeof error.status === "number" &&
      error.status < 500 &&
      !(error instanceof ProfileInputError)
    )
      return privateJson(
        {
          message:
            error.status === 403
              ? "You do not have permission for this action."
              : error.status === 404
                ? "This record could not be found."
                : "Please check these details. The username or invitation may already be in use.",
        },
        error.status,
      )
    return profileFailure(error)
  }
}
