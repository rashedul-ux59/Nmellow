import { authentication, authRoute } from "./auth"
import { connectionRoute } from "./connections"
import { feedRoute } from "./feed"
import { apiRoot, checkOrigin, HttpError, json, notFound, withPrivateHeaders, type Env } from "./http"
import { cleanup, mediaRoute } from "./media"
import { connectStream, MemberStream } from "./member-stream"
import { messagingPreferences, messagingRoute } from "./messaging"
import { moderationRoute, reportRoute, submitReport } from "./moderation"
import { notificationsRoute } from "./notifications"
import { appearanceRoute, blockRoute, isProfileId, profileRoute } from "./profiles"

export { MemberStream }

async function dispatch(request: Request, env: Env, ctx: ExecutionContext) {
  const path = new URL(request.url).pathname
  if (!path.startsWith(`${apiRoot}/`)) return notFound()
  checkOrigin(request, env)
  const route = path.slice(apiRoot.length)
  if (route.endsWith("/") || route.includes("//")) return notFound()

  if (route.startsWith("/auth/")) return authRoute(request, env, authentication(request, env), route)
  if (route === "/me/appearance") return appearanceRoute(request, env, authentication(request, env))
  if (route === "/me/messaging") return messagingPreferences(request, env, authentication(request, env))
  if (route === "/realtime") return connectStream(request, env, authentication(request, env))
  if (/^\/conversations(?:\/[^/]+){0,5}$/.test(route))
    return messagingRoute(request, env, authentication(request, env), ctx, route)
  const notifications = /^\/notifications(?:\/([^/]+))?$/.exec(route)
  if (notifications) return notificationsRoute(request, env, authentication(request, env), notifications[1])
  if (route === "/blocks" || route.startsWith("/blocks/"))
    return blockRoute(request, env, authentication(request, env), route)
  const connection = /^\/connections(?:\/([^/]+))?$/.exec(route)
  if (connection) return connectionRoute(request, env, authentication(request, env), connection[1])
  const report = /^\/posts\/([^/]+)\/reports$/.exec(route)
  if (report) return submitReport(request, env, authentication(request, env), report[1])
  if (route === "/me/reports") return reportRoute(request, env, authentication(request, env))
  const evidence = /^\/reports\/([^/]+)(?:\/images\/([^/]+))?$/.exec(route)
  if (evidence) return reportRoute(request, env, authentication(request, env), evidence[1], evidence[2])
  const moderation = /^\/moderation\/reports(?:\/([^/]+)(?:\/(decisions|images)(?:\/([^/]+))?)?)?$/.exec(route)
  if (moderation) return moderationRoute(request, env, authentication(request, env), moderation[1], moderation[2], moderation[3])
  if (/^\/posts(?:\/[^/]+){0,3}$/.test(route))
    return feedRoute(request, env, authentication(request, env), route)
  const image = /^\/profiles\/([^/]+)\/images\/(photo|cover)$/.exec(route)
  if (image) {
    if (!isProfileId(image[1])) return notFound()
    return mediaRoute(request, env, authentication(request, env), image[1], image[2] === "photo" ? "photo" : "cover")
  }
  if (route === "/people" || route === "/me/profiles" || route === "/me/active-profile" || /^\/profiles(?:\/[^/]+){0,3}$/.test(route))
    return profileRoute(request, env, authentication(request, env), route)
  return notFound()
}

export default {
  async fetch(request, env, ctx) {
    try {
      const response = await dispatch(request, env, ctx)
      return response.status === 101 ? response : withPrivateHeaders(response)
    } catch (error) {
      if (error instanceof HttpError) {
        const response = json({ error: { code: error.code, message: error.message } }, error.status)
        return withPrivateHeaders(response)
      }
      // Do not log request bodies, SQL errors containing values, or secrets.
      console.error("Unexpected nmellow social Worker operation failure")
      return withPrivateHeaders(json({ error: {
        code: "SERVICE_UNAVAILABLE", message: "The service is temporarily unavailable.",
      } }, 503))
    }
  },
  async scheduled(_event, env) {
    try {
      await cleanup(env)
    } catch {
      // Report a failed invocation to Cloudflare without exposing object keys.
      throw new Error("nmellow social Worker cleanup failed")
    }
  },
} satisfies ExportedHandler<Env>
