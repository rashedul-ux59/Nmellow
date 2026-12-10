import type { IconRenderer } from './icons'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  defaultModestyShieldPreferences,
  getEnabledDetectionCategories,
  getProtectedMediaUnits,
  isMediaCovered,
  type MediaScreeningResult,
  type MediaSurface,
  type ModestyShieldPreferences,
} from "./modestyShieldPolicy"
import { requestMediaScreening } from "./mediaScreeningClient"

const configuredScreeningUrl =
  (process.env.NEXT_PUBLIC_MEDIA_SCREENING_URL as string | undefined)?.trim() || ""
export const isMediaScreeningConfigured = Boolean(configuredScreeningUrl)

type ShieldContextValue = {
  enabled: boolean
  preferences: ModestyShieldPreferences
  screeningUrl: string
}
const ShieldContext = createContext<ShieldContextValue>({
  enabled: false,
  preferences: defaultModestyShieldPreferences,
  screeningUrl: "",
})

export function ModestyShieldProvider({
  enabled,
  preferences,
  screeningUrl = configuredScreeningUrl,
  children,
}: Omit<ShieldContextValue, "screeningUrl"> & {
  screeningUrl?: string
  children: ReactNode
}) {
  return (
    <ShieldContext.Provider value={{ enabled, preferences, screeningUrl }}>
      {children}
    </ShieldContext.Provider>
  )
}

export function useMediaProtection({
  source,
  kind,
  surface,
  screening,
  currentTime = 0,
}: {
  source: string
  kind: "image" | "video"
  surface: MediaSurface
  screening?: MediaScreeningResult
  currentTime?: number
}) {
  const { enabled, preferences, screeningUrl } = useContext(ShieldContext)
  const categories = getEnabledDetectionCategories(preferences)
  const covered =
    enabled &&
    Boolean(source) &&
    isMediaCovered(kind, surface, preferences) &&
    categories.length > 0
  const suppliedResultMatches =
    screening?.source === source && screening.kind === kind
  const requestKey = JSON.stringify([source, kind, categories, screeningUrl])
  const [analysis, setAnalysis] = useState<{
    key: string
    result: MediaScreeningResult
  } | null>(null)
  const automaticResult =
    analysis?.key === requestKey ? analysis.result : undefined
  const result = suppliedResultMatches ? screening : automaticResult
  const shouldRequest =
    covered &&
    !suppliedResultMatches &&
    Boolean(screeningUrl) &&
    automaticResult?.status !== "complete"

  useEffect(() => {
    if (!shouldRequest) return
    const controller = new AbortController()
    let mediaUrl = source
    try {
      mediaUrl = new URL(source, document.baseURI).href
    } catch {
      // The client reports unsupported sources without classifying them.
    }
    setAnalysis({
      key: requestKey,
      result: { status: "pending", source, kind },
    })
    void requestMediaScreening(
      screeningUrl,
      { source, mediaUrl, kind, categories },
      { signal: controller.signal },
    ).then((result) => {
      if (!controller.signal.aborted) setAnalysis({ key: requestKey, result })
    })
    return () => controller.abort()
  }, [shouldRequest, requestKey])

  const screeningStatus = !covered
    ? "inactive"
    : result?.status || (screeningUrl ? "pending" : "unavailable")
  const policyKey = useMemo(
    () => JSON.stringify([source, kind, surface, enabled, preferences, result]),
    [source, kind, surface, enabled, preferences, result],
  )
  const [revealed, setRevealed] = useState<{
    policyKey: string
    units: string[]
  } | null>(null)
  const units = getProtectedMediaUnits({
    enabled,
    preferences,
    source,
    kind,
    surface,
    screening: result,
    currentTime,
  })
  const canReveal = preferences.modestyBlurBehavior === "tap"
  const blurred = units.some(
    (unit) =>
      !canReveal ||
      revealed?.policyKey !== policyKey ||
      !revealed.units.includes(unit),
  )

  useEffect(() => {
    setRevealed(null)
  }, [policyKey])

  return {
    blurred,
    canReveal,
    screeningStatus,
    screeningReason:
      result && result.status !== "complete" ? result.reason : undefined,
    automaticScreeningConfigured: Boolean(screeningUrl),
    reveal: () => {
      if (canReveal && units.length)
        setRevealed((current) => ({
          policyKey,
          units: [
            ...new Set([
              ...(current?.policyKey === policyKey ? current.units : []),
              ...units,
            ]),
          ],
        }))
    },
  }
}

export function mediaScreeningStatusMessage(
  protection: ReturnType<typeof useMediaProtection>,
) {
  if (protection.screeningStatus === "pending")
    return "Analyzing media. This item is not classified yet."
  if (protection.screeningStatus === "error")
    return protection.screeningReason === "timeout"
      ? "Media analysis timed out. This item is unclassified."
      : "Media analysis failed or returned incomplete results. This item is unclassified."
  if (
    protection.screeningStatus === "unavailable" &&
    protection.automaticScreeningConfigured
  )
    return "Analysis is unavailable for this media source. This item is unclassified."
  return ""
}

export function MediaScreeningStatusNotice({
  protection,
}: {
  protection: ReturnType<typeof useMediaProtection>
}) {
  const message = mediaScreeningStatusMessage(protection)
  return message ? (
    <span className="media-screening-status" role="status">
      {message}
    </span>
  ) : null
}

export function MediaProtectionNotice({
  protection,
  kind,
  compact = false,
  renderIcon,
}: {
  protection: ReturnType<typeof useMediaProtection>
  kind: "image" | "scene"
  compact?: boolean
  renderIcon: IconRenderer
}) {
  if (!protection.blurred) return null
  const message =
    kind === "scene"
      ? "Detected scene blurred"
      : "Image blurred by Modesty Shield"
  const className = `modesty-media-notice${compact ? " compact" : ""}`
  if (!protection.canReveal)
    return (
      <span
        className={className}
        role="status"
        aria-label={`${message}. Always Blur is on.`}
        title={`${message}. Always Blur is on.`}
      >
        {renderIcon("shield", compact ? 14 : 20)}
        {!compact && (
          <>
            <strong>{message}</strong>
            <small>Always Blur is on</small>
          </>
        )}
      </span>
    )
  return (
    <button
      className={className}
      type="button"
      aria-label={`Reveal this ${kind}`}
      title={`Reveal this ${kind}`}
      onClick={(event) => {
        event.stopPropagation()
        protection.reveal()
      }}
    >
      {renderIcon("shield", compact ? 14 : 20)}
      {!compact && (
        <>
          <strong>{message}</strong>
          <small>Tap to reveal this {kind} only</small>
        </>
      )}
    </button>
  )
}

export function ShieldedVideo({
  source,
  poster,
  screening,
  posterScreening,
  renderIcon,
}: {
  source: string
  poster?: string
  screening?: MediaScreeningResult
  posterScreening?: MediaScreeningResult
  renderIcon: IconRenderer
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [hasFrame, setHasFrame] = useState(false)
  const videoProtection = useMediaProtection({
    source,
    kind: "video",
    surface: "feed",
    screening,
    currentTime,
  })
  const posterProtection = useMediaProtection({
    source: poster || "",
    kind: "image",
    surface: "preview",
    screening: posterScreening,
  })
  const protection = !hasFrame && poster ? posterProtection : videoProtection

  // Track frames as well as seeking/timeupdate; short detected scenes must not
  // wait for the browser's much less frequent timeupdate event.
  useEffect(() => {
    const video = videoRef.current
    if (!video || !playing || videoProtection.screeningStatus !== "complete")
      return
    let frame = 0
    let animation = 0
    let cancelled = false
    const update = (_now?: number, metadata?: VideoFrameCallbackMetadata) => {
      if (cancelled) return
      setCurrentTime(metadata?.mediaTime ?? video.currentTime)
      if (typeof video.requestVideoFrameCallback === "function")
        frame = video.requestVideoFrameCallback(update)
      else animation = window.requestAnimationFrame(update)
    }
    update()
    return () => {
      cancelled = true
      if (frame) video.cancelVideoFrameCallback(frame)
      if (animation) window.cancelAnimationFrame(animation)
    }
  }, [playing, videoProtection.screeningStatus])

  return (
    <span
      data-screening-status={protection.screeningStatus}
      className={`shielded-video${
        protection.blurred ? " modesty-protected" : ""
      }`}
    >
      <video
        ref={videoRef}
        src={source}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        disablePictureInPicture
        controlsList="nofullscreen"
        onLoadedData={(event) => {
          setHasFrame(true)
          setCurrentTime(event.currentTarget.currentTime)
        }}
        onTimeUpdate={(event) =>
          setCurrentTime(event.currentTarget.currentTime)
        }
        onSeeking={(event) => {
          setHasFrame(true)
          setCurrentTime(event.currentTarget.currentTime)
        }}
        onSeeked={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={(event) => {
          setHasFrame(true)
          setCurrentTime(event.currentTarget.currentTime)
          setPlaying(true)
        }}
        onPause={(event) => {
          setCurrentTime(event.currentTarget.currentTime)
          setPlaying(false)
        }}
        onEnded={() => setPlaying(false)}
      />
      <MediaProtectionNotice
        protection={protection}
        kind={!hasFrame && poster ? "image" : "scene"}
        renderIcon={renderIcon}
      />
      <MediaScreeningStatusNotice protection={protection} />
    </span>
  )
}
