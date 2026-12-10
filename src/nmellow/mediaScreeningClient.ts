import type {
  DetectionCategory,
  DetectionScores,
  MediaScreeningResult,
} from "./modestyShieldPolicy.ts"

type ScreeningRequest = {
  source: string
  mediaUrl: string
  kind: "image" | "video"
  categories: DetectionCategory[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

function readScores(
  value: unknown,
  categories: DetectionCategory[],
): DetectionScores | null {
  if (!isRecord(value)) return null
  const scores: DetectionScores = {}
  for (const category of categories) {
    const score = value[category]
    if (
      typeof score !== "number" ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1
    )
      return null
    scores[category] = score
  }
  return scores
}

// Only completed, source-matched detector results can become blur decisions.
// An empty result, failed request, or unsupported upload is never "safe".
function readResult(
  value: unknown,
  request: ScreeningRequest,
): MediaScreeningResult | null {
  if (
    !isRecord(value) ||
    value.status !== "complete" ||
    value.source !== request.source ||
    value.kind !== request.kind
  )
    return null
  if (request.kind === "image") {
    const scores = readScores(value.scores, request.categories)
    return scores
      ? { status: "complete", source: request.source, kind: "image", scores }
      : null
  }
  if (!Array.isArray(value.scenes)) return null
  const scenes = []
  for (const scene of value.scenes) {
    if (
      !isRecord(scene) ||
      typeof scene.id !== "string" ||
      !scene.id.trim() ||
      typeof scene.start !== "number" ||
      !Number.isFinite(scene.start) ||
      scene.start < 0 ||
      typeof scene.end !== "number" ||
      !Number.isFinite(scene.end) ||
      scene.end <= scene.start
    )
      return null
    const scores = readScores(scene.scores, request.categories)
    if (!scores) return null
    scenes.push({ id: scene.id, start: scene.start, end: scene.end, scores })
  }
  return { status: "complete", source: request.source, kind: "video", scenes }
}

export async function requestMediaScreening(
  endpoint: string,
  request: ScreeningRequest,
  { signal, fetcher = fetch, timeoutMs = 60_000 }: {
    signal?: AbortSignal
    fetcher?: typeof fetch
    timeoutMs?: number
  } = {},
): Promise<MediaScreeningResult> {
  const unavailable = (
    reason: "not-configured" | "unsupported-source" | "cancelled",
  ): MediaScreeningResult => ({
    status: "unavailable",
    source: request.source,
    kind: request.kind,
    reason,
  })
  if (!endpoint.trim()) return unavailable("not-configured")
  if (signal?.aborted) return unavailable("cancelled")
  let mediaUrl: URL
  try {
    mediaUrl = new URL(request.mediaUrl)
  } catch {
    return unavailable("unsupported-source")
  }
  if (
    !request.categories.length ||
    !request.source ||
    (!["https:", "http:"].includes(mediaUrl.protocol) &&
      !(
        request.kind === "image" &&
        /^data:image\/[^;,]+;base64,/i.test(request.mediaUrl)
      ))
  )
    return unavailable("unsupported-source")

  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener("abort", abort, { once: true })
  const timeout = setTimeout(abort, timeoutMs)
  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error("Media analysis request failed")
    // A 202 job acknowledgement is not a completed video/image analysis.
    const result =
      response.status === 202
        ? null
        : readResult(await response.json(), request)
    return (
      result || {
        status: "error",
        source: request.source,
        kind: request.kind,
        reason: "invalid-result",
      }
    )
  } catch {
    if (signal?.aborted) return unavailable("cancelled")
    return {
      status: "error",
      source: request.source,
      kind: request.kind,
      reason: controller.signal.aborted ? "timeout" : "request-failed",
    }
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener("abort", abort)
  }
}
