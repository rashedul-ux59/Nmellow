export const defaultModestyShieldPreferences = {
  modestyBlurBehavior: "tap" as "always" | "tap",
  modestyDetectExposedBody: true,
  modestyDetectBodyContours: true,
  modestyDetectNudity: true,
  modestyDetectSuggestive: true,
  modestyCoverImages: true,
  modestyCoverVideos: true,
  modestyCoverPreviews: true,
  modestySensitivity: "balanced" as "low" | "balanced" | "high",
}

export type ModestyShieldPreferences = typeof defaultModestyShieldPreferences
export type DetectionCategory = "exposedHair" | "exposedBodyExcludingFace" | "bodyContours" | "nudity" | "sexuallySuggestive"
export type DetectionScores = Partial<Record<DetectionCategory, number>>
export type MediaSurface = "feed" | "preview"
export type DetectedVideoScene = {
  id: string
  start: number
  end: number
  scores: DetectionScores
}

// A detector adapter must provide source-bound results and calibrated scores.
// Missing results are unavailable, not a positive or negative classification.
export type MediaScreeningResult = {
  status: "complete"
  source: string
  kind: "image"
  scores: DetectionScores
} | {
  status: "complete"
  source: string
  kind: "video"
  scenes: DetectedVideoScene[]
} | {
  status: "pending" | "unavailable" | "error"
  source: string
  kind: "image" | "video"
  reason?: "not-configured" | "unsupported-source" | "request-failed" | "invalid-result" | "timeout" | "cancelled"
}

export function normalizeModestyShieldPreferences(
  value: unknown,
): ModestyShieldPreferences {
  const defaults = { ...defaultModestyShieldPreferences }
  if (!value || typeof value !== "object" || Array.isArray(value))
    return defaults
  const candidate = value as Record<string, unknown>
  for (const key of Object.keys(
    defaults,
  ) as Array<keyof ModestyShieldPreferences>) {
    if (key === "modestyBlurBehavior") {
      if (candidate[key] === "always" || candidate[key] === "tap")
        defaults[key] = candidate[key]
    } else if (key === "modestySensitivity") {
      if (
        candidate[key] === "low" ||
        candidate[key] === "balanced" ||
        candidate[key] === "high"
      )
        defaults[key] = candidate[key]
    } else if (typeof candidate[key] === "boolean") {
      defaults[key] = candidate[key]
    }
  }
  return defaults
}

const detectionPreferences: Record<DetectionCategory, keyof ModestyShieldPreferences> =
  {
    exposedHair: "modestyDetectExposedBody",
    exposedBodyExcludingFace: "modestyDetectExposedBody",
    bodyContours: "modestyDetectBodyContours",
    nudity: "modestyDetectNudity",
    sexuallySuggestive: "modestyDetectSuggestive",
  }
const sensitivityThresholds = { low: 0.85, balanced: 0.65, high: 0.4 }

export function getEnabledDetectionCategories(
  preferences: ModestyShieldPreferences,
): DetectionCategory[] {
  return (Object.keys(detectionPreferences) as DetectionCategory[]).filter(
    (category) => preferences[detectionPreferences[category]] === true,
  )
}

export function matchesDetectionCoverage(
  scores: DetectionScores,
  preferences: ModestyShieldPreferences,
) {
  if (!scores || typeof scores !== "object") return false
  const threshold = sensitivityThresholds[preferences.modestySensitivity]
  return (Object.keys(detectionPreferences) as DetectionCategory[]).some(
    (category) => {
      const score = scores[category]
      return (
        preferences[detectionPreferences[category]] === true &&
        typeof score === "number" &&
        Number.isFinite(score) &&
        score >= threshold &&
        score <= 1
      )
    },
  )
}

export function isMediaCovered(
  kind: "image" | "video",
  surface: MediaSurface,
  preferences: ModestyShieldPreferences,
) {
  if (surface === "preview")
    return (
      preferences.modestyCoverPreviews &&
      (kind !== "video" || preferences.modestyCoverVideos)
    )
  return kind === "image"
    ? preferences.modestyCoverImages
    : preferences.modestyCoverVideos
}

export function getProtectedMediaUnits({
  enabled,
  preferences,
  source,
  kind,
  surface,
  screening,
  currentTime = 0,
}: {
  enabled: boolean
  preferences: ModestyShieldPreferences
  source: string
  kind: "image" | "video"
  surface: MediaSurface
  screening?: MediaScreeningResult
  currentTime?: number
}): string[] {
  if (
    !enabled ||
    !source ||
    !isMediaCovered(kind, surface, preferences) ||
    screening?.status !== "complete" ||
    screening.source !== source ||
    screening.kind !== kind
  )
    return []
  if (screening.kind === "image")
    return matchesDetectionCoverage(screening.scores, preferences)
      ? ["image"]
      : []
  if (
    !Number.isFinite(currentTime) ||
    currentTime < 0 ||
    !Array.isArray(screening.scenes)
  )
    return []
  return screening.scenes
    .filter(
      (scene) =>
        scene &&
        typeof scene.id === "string" &&
        scene.id &&
        Number.isFinite(scene.start) &&
        Number.isFinite(scene.end) &&
        scene.start >= 0 &&
        scene.end > scene.start &&
        currentTime >= scene.start &&
        currentTime < scene.end &&
        matchesDetectionCoverage(scene.scores, preferences),
    )
    .map((scene) => JSON.stringify([scene.id, scene.start, scene.end]))
}
