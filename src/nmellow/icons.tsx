import { useId, type ReactNode, type SVGProps } from "react"
import { normalizedIconSize } from './design-system/geometry'

type IconGlyph = {
  outline: ReactNode
  solid: ReactNode
  cutout?: ReactNode
}

// The original Home silhouette is the family's optical and geometric reference.
const homeShape =
  "M13 13.5032H11C10.1716 13.5032 9.5 14.1748 9.5 15.0032V20.5012C9.5 21.0539 9.05114 21.5032 8.49854 21.4977C6.17337 21.4744 4.88133 21.3333 4.02513 20.4771C3 19.452 3 17.8021 3 14.5023V11.9918C3 10.3106 3 9.46999 3.3559 8.74231C3.71179 8.01463 4.37533 7.49854 5.70241 6.46637L7.70242 4.91081C9.76689 3.30511 10.7991 2.50226 12 2.50226C13.2009 2.50226 14.2331 3.30511 16.2976 4.91081L18.2976 6.46636C19.6247 7.49854 20.2882 8.01463 20.6441 8.74231C21 9.46999 21 10.3106 21 11.9918V14.5023C21 17.8021 21 19.452 19.9749 20.4771C19.1187 21.3333 17.8266 21.4744 15.5015 21.4977C14.9489 21.5032 14.5 21.0539 14.5 20.5012V15.0032C14.5 14.1748 13.8284 13.5032 13 13.5032Z"
const checkShape = "m5.5 12 4.25 4.25L18.5 7"
const speechBubbleShape =
  "M8 3.5h8a4.5 4.5 0 0 1 4.5 4.5v6a4.5 4.5 0 0 1-4.5 4.5h-5.5L5 21a1 1 0 0 1-1.5-.87V8A4.5 4.5 0 0 1 8 3.5Z"
const messageFrontShape =
  "M6.5 7.5h7A3.5 3.5 0 0 1 17 11v4a3.5 3.5 0 0 1-3.5 3.5H8L4.1 21a.75.75 0 0 1-1.1-.66V11a3.5 3.5 0 0 1 3.5-3.5Z"
const messageBackOutline =
  "M7.35 5A3.5 3.5 0 0 1 10.5 3h7A3.5 3.5 0 0 1 21 6.5v10a.75.75 0 0 1-1.1.65L19 16.6"
const messageBackSolid =
  "M10.5 3h7A3.5 3.5 0 0 1 21 6.5v10a.75.75 0 0 1-1.1.65l-1.15-.75V11a5.25 5.25 0 0 0-5.25-5.25H7.1A3.5 3.5 0 0 1 10.5 3Z"
const discussLines = <path d="M8 8.5h8M8 11.5h8M8 14.5h5.5" />
const postLines = <path d="M8 9h5M8 13.5h8" />
const questionLine = (
  <path d="M9.5 9a2.5 2.5 0 1 1 3.4 2.35c-.65.25-.9.8-.9 1.65M12 17h.01" />
)
const infoLines = <path d="M12 11v5M12 7.75h.01" />
const shieldShape =
  "M12 2.75 20 6v5.25c0 5.25-4.1 8.7-7.25 10a2 2 0 0 1-1.5 0C8.1 19.95 4 16.5 4 11.25V6Z"
const shieldCheck = <path d="m8.5 11.75 2.25 2.25 4.75-5" />
const heartShape =
  "M12 20.75 4.1 13a5.5 5.5 0 0 1 7.9-7.65A5.5 5.5 0 0 1 19.9 13Z"
const phoneShape =
  "M7.1 3.25H4.75a1.5 1.5 0 0 0-1.5 1.65A18.25 18.25 0 0 0 19.1 20.75a1.5 1.5 0 0 0 1.65-1.5V16.9a1.5 1.5 0 0 0-1.2-1.47l-2.6-.53a1.5 1.5 0 0 0-1.35.41l-1.2 1.2a14 14 0 0 1-6.5-6.5l1.2-1.2a1.5 1.5 0 0 0 .41-1.35l-.53-2.6A1.5 1.5 0 0 0 7.1 3.25Z"
const thumbShape =
  "M7.5 10H4a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1h3.5m0-10.5 4-6a2 2 0 0 1 3.6 1.4L14.5 10h3.75a2 2 0 0 1 1.98 2.3l-.95 6.5a2 2 0 0 1-1.98 1.7H12a7.5 7.5 0 0 1-4.5-1.5V10Z"
const eyeShape = "M2.5 12s3.25-6 9.5-6 9.5 6 9.5 6-3.25 6-9.5 6-9.5-6-9.5-6Z"
const sparkleShape =
  "M12 3c.5 0 1.7 4.35 2.15 4.8C14.6 8.25 19 9.5 19 10s-4.4 1.75-4.85 2.2C13.7 12.65 12.5 17 12 17s-1.7-4.35-2.15-4.8C9.4 11.75 5 10.5 5 10s4.4-1.75 4.85-2.2C10.3 7.35 11.5 3 12 3Z"
const fileShape = "M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
const flagShape = "M5 12.5h12.5l-2.25-4L17.5 4.5H7a2 2 0 0 0-2 2V21"
const bellShape =
  "M6 9a6 6 0 0 1 12 0v2.5c0 2.25 1 3.25 2 4.75a.8.8 0 0 1-.65 1.25H4.65A.8.8 0 0 1 4 16.25c1-1.5 2-2.5 2-4.75Z"
const cameraShape =
  "M8 5.5 9.25 3.5h5.5L16 5.5h2.5A2.5 2.5 0 0 1 21 8v10a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18V8a2.5 2.5 0 0 1 2.5-2.5Z"
const settingsShape =
  "M9.5 3h5l.7 2.4 1.8 1.05 2.4-.6 2.5 4.3-1.75 1.8v2.1l1.75 1.8-2.5 4.3-2.4-.6-1.8 1.05-.7 2.4h-5l-.7-2.4L7 19.55l-2.4.6-2.5-4.3 1.75-1.8v-2.1L2.1 10.15l2.5-4.3 2.4.6L8.8 5.4Z"
const briefcaseShape =
  "M6 7h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z"
const gameShape =
  "M8 7.5h8c3 0 5 2.5 5 5.5 0 1.5-.75 4-1.25 5.25a2.25 2.25 0 0 1-3.75.7L14 17H10l-2 1.95a2.25 2.25 0 0 1-3.75-.7C3.75 17 3 14.5 3 13c0-3 2-5.5 5-5.5Z"
const googleLines = <path d="M18.5 6.25a8 8 0 1 0 1 9.95V12H12" />
const appleShape =
  "M15.75 6.75c-1.55-.05-2.85.9-3.65.9-.85 0-2-1-3.35-.95C5.7 6.75 4 9.25 4 12.4c0 3.55 2.25 8.6 4.7 8.6 1.15 0 1.8-.7 3.3-.7 1.45 0 2 .7 3.3.7 1.85 0 3.55-2.85 4.45-5.05-2.8-1.2-3.35-4.9-.75-6.9-.9-1.55-2-2.25-3.25-2.3ZM15.8 2.5c.15 2.3-1.55 3.85-3.7 3.85-.25-1.95 1.7-3.8 3.7-3.85Z"
const verifiedShape =
  "M10.5 2.85a2.2 2.2 0 0 1 3 0l1.1 1a2.2 2.2 0 0 0 1.3.55l1.5.1a2.2 2.2 0 0 1 2.1 2.1l.1 1.5a2.2 2.2 0 0 0 .55 1.3l1 1.1a2.2 2.2 0 0 1 0 3l-1 1.1a2.2 2.2 0 0 0-.55 1.3l-.1 1.5a2.2 2.2 0 0 1-2.1 2.1l-1.5.1a2.2 2.2 0 0 0-1.3.55l-1.1 1a2.2 2.2 0 0 1-3 0l-1.1-1a2.2 2.2 0 0 0-1.3-.55l-1.5-.1a2.2 2.2 0 0 1-2.1-2.1l-.1-1.5a2.2 2.2 0 0 0-.55-1.3l-1-1.1a2.2 2.2 0 0 1 0-3l1-1.1a2.2 2.2 0 0 0 .55-1.3l.1-1.5a2.2 2.2 0 0 1 2.1-2.1l1.5-.1a2.2 2.2 0 0 0 1.3-.55Z"

// Open action marks use a heavier rounded stroke, not fill on an open path.
const solidLine = (children: ReactNode) => (
  <g
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </g>
)
const filledHole = (children: ReactNode) => (
  <g fill="black" stroke="none">
    {children}
  </g>
)

const glyphs = {
  home: {
    outline: <path d={homeShape} />,
    solid: <path d={homeShape} />,
  },
  compass: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9.25" />
        <path d="m15.75 8.25-2.5 5-5 2.5 2.5-5Z" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: filledHole(<path d="m16.25 7.75-2.75 5.75-5.75 2.75 2.75-5.75Z" />),
  },
  people: {
    outline: (
      <>
        <circle cx="14.5" cy="7" r="3.5" />
        <path d="M7 5.25a2.75 2.75 0 1 0 0 5.5M8 19c0-3 2.5-5 6.5-5s6.5 2 6.5 5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 8 19ZM5.5 14C3.5 14.75 3 16.5 3 18a1.5 1.5 0 0 0 1.5 1.5H5" />
      </>
    ),
    solid: (
      <>
        <circle cx="14.5" cy="7" r="3.5" />
        <circle cx="6.5" cy="8" r="2.75" />
        <path d="M8 19c0-3 2.5-5 6.5-5s6.5 2 6.5 5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 8 19ZM6.5 13.5c-2.75 0-4.5 2-4.5 4.5A1.5 1.5 0 0 0 3.5 19.5H6a7.7 7.7 0 0 1 2.5-5.7 7 7 0 0 0-2-.3Z" />
      </>
    ),
  },
  communities: {
    outline: (
      <>
        <circle cx="12" cy="6.5" r="3" />
        <path d="M5.5 5.5a2.5 2.5 0 0 0 0 5M18.5 5.5a2.5 2.5 0 0 1 0 5M6 19c0-3 2.5-5.5 6-5.5s6 2.5 6 5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19ZM4.25 13.5C2.5 14.25 2 15.5 2 17a1 1 0 0 0 1 1h.5M19.75 13.5C21.5 14.25 22 15.5 22 17a1 1 0 0 1-1 1h-.5" />
      </>
    ),
    solid: (
      <>
        <circle cx="12" cy="6.5" r="3" />
        <circle cx="5" cy="8" r="2.5" />
        <circle cx="19" cy="8" r="2.5" />
        <path d="M6 19c0-3 2.5-5.5 6-5.5s6 2.5 6 5.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19ZM5 13c-2.25 0-3.5 1.75-3.5 4A1.5 1.5 0 0 0 3 18.5h1a8.25 8.25 0 0 1 2.5-5.3A5 5 0 0 0 5 13ZM19 13a5 5 0 0 0-1.5.2 8.25 8.25 0 0 1 2.5 5.3h1a1.5 1.5 0 0 0 1.5-1.5c0-2.25-1.25-4-3.5-4Z" />
      </>
    ),
  },
  message: {
    outline: (
      <>
        <path d={messageBackOutline} />
        <path d={messageFrontShape} />
      </>
    ),
    solid: (
      <>
        <path d={messageBackSolid} />
        <path d={messageFrontShape} />
      </>
    ),
  },
  discuss: {
    outline: (
      <>
        <path d={speechBubbleShape} />
        {discussLines}
      </>
    ),
    solid: <path d={speechBubbleShape} />,
    cutout: discussLines,
  },
  post: {
    outline: (
      <>
        <path d={speechBubbleShape} />
        {postLines}
      </>
    ),
    solid: <path d={speechBubbleShape} />,
    cutout: postLines,
  },
  search: {
    outline: (
      <>
        <circle cx="10.75" cy="10.75" r="7" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    solid: (
      <>
        <path
          fillRule="evenodd"
          d="M10.75 2.75a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 2.75a5.25 5.25 0 1 1 0 10.5 5.25 5.25 0 0 1 0-10.5Z"
        />
        {solidLine(<path d="m16.5 16.5 4 4" />)}
      </>
    ),
  },
  chevron: {
    outline: <path d="m7 9.5 5 5 5-5" />,
    solid: solidLine(<path d="m7 9.5 5 5 5-5" />),
  },
  chevronLeft: {
    outline: <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />,
    solid: solidLine(<path d="m14.5 6.5-5.5 5.5 5.5 5.5" />),
  },
  chevronRight: {
    outline: <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />,
    solid: solidLine(<path d="m9.5 6.5 5.5 5.5-5.5 5.5" />),
  },
  sliders: {
    outline: (
      <>
        <path d="M5 3.5v8M5 16.5v4M12 3.5v3M12 11.5v9M19 3.5v10M19 18.5v2" />
        <circle cx="5" cy="14" r="2.5" />
        <circle cx="12" cy="9" r="2.5" />
        <circle cx="19" cy="16" r="2.5" />
      </>
    ),
    solid: (
      <>
        {solidLine(<path d="M5 3.5v17M12 3.5v17M19 3.5v17" />)}
        <circle cx="5" cy="14" r="3.25" />
        <circle cx="12" cy="9" r="3.25" />
        <circle cx="19" cy="16" r="3.25" />
      </>
    ),
  },
  image: {
    outline: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="3.5" />
        <circle cx="8.5" cy="9.5" r="1.75" />
        <path d="m4.5 18 5-5a1.5 1.5 0 0 1 2.1 0l2.4 2.4 2-2a1.5 1.5 0 0 1 2.1 0l2.4 2.4" />
      </>
    ),
    solid: <rect x="3" y="4" width="18" height="16" rx="3.5" />,
    cutout: filledHole(
      <>
        <circle cx="8.5" cy="9.5" r="1.75" />
        <path d="m5 17.5 4.5-4.5a1.5 1.5 0 0 1 2.1 0l2.4 2.4 2-2a1.5 1.5 0 0 1 2.1 0l.9.9v3.2Z" />
      </>,
    ),
  },
  video: {
    outline: (
      <>
        <rect x="3" y="5" width="12.5" height="14" rx="3.5" />
        <path d="m15.5 9 4.25-2.5a.8.8 0 0 1 1.25.7v9.6a.8.8 0 0 1-1.25.7L15.5 15" />
      </>
    ),
    solid: (
      <>
        <rect x="3" y="5" width="12.5" height="14" rx="3.5" />
        <path d="m17 9 3-1.75a.7.7 0 0 1 1 .6v8.3a.7.7 0 0 1-1 .6L17 15Z" />
      </>
    ),
  },
  poll: {
    outline: (
      <>
        <rect x="3.5" y="11" width="4" height="9.5" rx="1.5" />
        <rect x="10" y="3.5" width="4" height="17" rx="1.5" />
        <rect x="16.5" y="7.5" width="4" height="13" rx="1.5" />
      </>
    ),
    solid: (
      <>
        <rect x="3" y="11" width="5" height="10" rx="2" />
        <rect x="9.5" y="3" width="5" height="18" rx="2" />
        <rect x="16" y="7.5" width="5" height="13.5" rx="2" />
      </>
    ),
  },
  question: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        {questionLine}
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: questionLine,
  },
  more: {
    outline: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    solid: (
      <>
        <circle cx="5" cy="12" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="19" cy="12" r="2" />
      </>
    ),
  },
  gripHorizontal: {
    outline: (
      <>
        <circle cx="6.5" cy="8" r=".8" />
        <circle cx="12" cy="8" r=".8" />
        <circle cx="17.5" cy="8" r=".8" />
        <circle cx="6.5" cy="16" r=".8" />
        <circle cx="12" cy="16" r=".8" />
        <circle cx="17.5" cy="16" r=".8" />
      </>
    ),
    solid: (
      <>
        <circle cx="6.5" cy="8" r="1.75" />
        <circle cx="12" cy="8" r="1.75" />
        <circle cx="17.5" cy="8" r="1.75" />
        <circle cx="6.5" cy="16" r="1.75" />
        <circle cx="12" cy="16" r="1.75" />
        <circle cx="17.5" cy="16" r="1.75" />
      </>
    ),
  },
  heart: { outline: <path d={heartShape} />, solid: <path d={heartShape} /> },
  bulb: {
    outline: (
      <>
        <path d="M8.5 16a6.5 6.5 0 1 1 7 0V18h-7ZM9.5 21h5" />
        <path d="m10 11 2 2 2-2M12 13v5" />
      </>
    ),
    solid: (
      <>
        <path d="M8.5 16a6.5 6.5 0 1 1 7 0v1a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1Z" />
        <rect x="9" y="20" width="6" height="2.25" rx="1.125" />
      </>
    ),
    cutout: <path d="m10 10.5 2 2 2-2M12 12.5v3" />,
  },
  sparkle: {
    outline: (
      <>
        <path d={sparkleShape} />
        <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9Z" />
      </>
    ),
    solid: (
      <>
        <path d={sparkleShape} />
        <path d="m19 16 .9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9Z" />
      </>
    ),
  },
  plus: {
    outline: <path d="M12 5v14M5 12h14" />,
    solid: (
      <path d="M10.5 5.5a1.5 1.5 0 0 1 3 0v5h5a1.5 1.5 0 0 1 0 3h-5v5a1.5 1.5 0 0 1-3 0v-5h-5a1.5 1.5 0 0 1 0-3h5Z" />
    ),
  },
  close: {
    outline: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
    solid: solidLine(<path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />),
  },
  eye: {
    outline: (
      <>
        <path d={eyeShape} />
        <circle cx="12" cy="12" r="2.75" />
      </>
    ),
    solid: <path d={eyeShape} />,
    cutout: filledHole(<circle cx="12" cy="12" r="2.75" />),
  },
  eyeOff: {
    outline: (
      <>
        <path d="m3 3 18 18M9.5 6.3A11.5 11.5 0 0 1 12 6c6.25 0 9.5 6 9.5 6a18 18 0 0 1-2.2 2.9M6 7.5A20 20 0 0 0 2.5 12s3.25 6 9.5 6a11 11 0 0 0 4.5-.9M10.1 10.1a2.7 2.7 0 0 0 3.8 3.8" />
      </>
    ),
    solid: (
      <>
        <path d="M9.5 6.3A11.5 11.5 0 0 1 12 6c6.25 0 9.5 6 9.5 6a18 18 0 0 1-2.2 2.9ZM6 7.5A20 20 0 0 0 2.5 12s3.25 6 9.5 6a11 11 0 0 0 4.5-.9Z" />
        {solidLine(<path d="m3 3 18 18" />)}
      </>
    ),
    cutout: filledHole(<circle cx="12" cy="12" r="2.5" />),
  },
  flag: {
    outline: <path d={flagShape} />,
    solid: (
      <>
        <path d="M5 12.5h12.5l-2.25-4L17.5 4.5H7a2 2 0 0 0-2 2Z" />
        <rect x="3.75" y="4.5" width="2.5" height="17" rx="1.25" />
      </>
    ),
  },
  ban: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m5.75 5.75 12.5 12.5" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: filledHole(
      <>
        <path d="M7.2 8.9a5.75 5.75 0 0 0 7.9 7.9ZM16.8 15.1a5.75 5.75 0 0 0-7.9-7.9Z" />
      </>,
    ),
  },
  info: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        {infoLines}
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: infoLines,
  },
  alert: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 17h.01" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: <path d="M12 7v6M12 17h.01" />,
  },
  refresh: {
    outline: (
      <>
        <path d="M20 4.5v5h-5M4 19.5v-5h5" />
        <path d="M19.25 9A7.75 7.75 0 0 0 5.75 6.5M4.75 15a7.75 7.75 0 0 0 13.5 2.5" />
      </>
    ),
    solid: solidLine(
      <>
        <path d="M20 4.5v5h-5M4 19.5v-5h5" />
        <path d="M19.25 9A7.75 7.75 0 0 0 5.75 6.5M4.75 15a7.75 7.75 0 0 0 13.5 2.5" />
      </>,
    ),
  },
  thumb: {
    outline: <path d={thumbShape} />,
    solid: (
      <>
        <rect x="2.5" y="10" width="3.5" height="10.5" rx="1.25" />
        <path d="m8 10 4-6a2 2 0 0 1 3.6 1.4L15 10h3.25a2 2 0 0 1 1.98 2.3l-.95 6.5a2 2 0 0 1-1.98 1.7H12A7.5 7.5 0 0 1 8 19Z" />
      </>
    ),
  },
  smile: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 14a4.5 4.5 0 0 0 8 0M8.75 9h.01M15.25 9h.01" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: <path d="M8 14a4.5 4.5 0 0 0 8 0M8.75 9h.01M15.25 9h.01" />,
  },
  signal: {
    outline: (
      <>
        <rect x="3" y="15" width="3" height="5" rx="1" />
        <rect x="8" y="11" width="3" height="9" rx="1" />
        <rect x="13" y="7" width="3" height="13" rx="1" />
        <rect x="18" y="3" width="3" height="17" rx="1" />
      </>
    ),
    solid: (
      <>
        <rect x="3" y="15" width="3" height="5" rx="1" />
        <rect x="8" y="11" width="3" height="9" rx="1" />
        <rect x="13" y="7" width="3" height="13" rx="1" />
        <rect x="18" y="3" width="3" height="17" rx="1" />
      </>
    ),
  },
  wifi: {
    outline: (
      <path d="M3.5 8.5a13 13 0 0 1 17 0M6.5 12a8.5 8.5 0 0 1 11 0M9.5 15.5a4 4 0 0 1 5 0M12 19h.01" />
    ),
    solid: solidLine(
      <path d="M3.5 8.5a13 13 0 0 1 17 0M6.5 12a8.5 8.5 0 0 1 11 0M9.5 15.5a4 4 0 0 1 5 0M12 19h.01" />,
    ),
  },
  battery: {
    outline: (
      <>
        <rect x="2.5" y="7" width="17" height="10" rx="2.5" />
        <path d="M22 10v4M6 10h8v4H6Z" />
      </>
    ),
    solid: (
      <>
        <rect x="2.5" y="7" width="17" height="10" rx="2.5" />
        <rect x="21" y="9.5" width="2" height="5" rx="1" />
      </>
    ),
    cutout: filledHole(
      <rect x="15.5" y="9.5" width="1.5" height="5" rx=".5" />,
    ),
  },
  phone: { outline: <path d={phoneShape} />, solid: <path d={phoneShape} /> },
  mic: {
    outline: (
      <>
        <rect x="8.5" y="3" width="7" height="12" rx="3.5" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
      </>
    ),
    solid: (
      <>
        <rect x="8.5" y="3" width="7" height="12" rx="3.5" />
        {solidLine(<path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />)}
      </>
    ),
  },
  file: {
    outline: (
      <>
        <path d={fileShape} />
        <path d="M14 3v5h5M8.5 12h7M8.5 16h5" />
      </>
    ),
    solid: <path d={fileShape} />,
    cutout: <path d="M14 4v4h4M8.5 12h7M8.5 16h5" />,
  },
  link: {
    outline: (
      <>
        <path d="m9 14 6-6M8 10l-2 2a4.25 4.25 0 0 0 6 6l2-2M10 8l2-2a4.25 4.25 0 0 1 6 6l-2 2" />
      </>
    ),
    solid: solidLine(
      <path d="m9 14 6-6M8 10l-2 2a4.25 4.25 0 0 0 6 6l2-2M10 8l2-2a4.25 4.25 0 0 1 6 6l-2 2" />,
    ),
  },
  arrowLeft: {
    outline: <path d="m10 5.5-6.5 6.5 6.5 6.5M4 12h16.5" />,
    solid: solidLine(<path d="m10 5.5-6.5 6.5 6.5 6.5M4 12h16.5" />),
  },
  arrowRight: {
    outline: <path d="m14 5.5 6.5 6.5-6.5 6.5M20 12H3.5" />,
    solid: solidLine(<path d="m14 5.5 6.5 6.5-6.5 6.5M20 12H3.5" />),
  },
  send: {
    outline: (
      <>
        <path d="M20.5 3.5 13.75 21a.75.75 0 0 1-1.4 0l-3.1-7-7-3.1a.75.75 0 0 1 0-1.4L19.75 2.75a.6.6 0 0 1 .75.75Z" />
        <path d="m9.5 14.5 7-7" />
      </>
    ),
    solid: (
      <path d="M20.5 3.5 13.75 21a.75.75 0 0 1-1.4 0l-3.1-7-7-3.1a.75.75 0 0 1 0-1.4L19.75 2.75a.6.6 0 0 1 .75.75Z" />
    ),
    cutout: <path d="m10 14 6.5-6.5" />,
  },
  check: {
    outline: <path d={checkShape} />,
    solid: solidLine(<path d={checkShape} />),
  },
  bookmark: {
    outline: (
      <path d="M8 3.5h8a2.5 2.5 0 0 1 2.5 2.5v14a.8.8 0 0 1-1.2.7L12 17.5l-5.3 3.2a.8.8 0 0 1-1.2-.7V6A2.5 2.5 0 0 1 8 3.5Z" />
    ),
    solid: (
      <path d="M8 3.5h8a2.5 2.5 0 0 1 2.5 2.5v14a.8.8 0 0 1-1.2.7L12 17.5l-5.3 3.2a.8.8 0 0 1-1.2-.7V6A2.5 2.5 0 0 1 8 3.5Z" />
    ),
  },
  copy: {
    outline: (
      <>
        <rect x="8" y="8" width="12.5" height="12.5" rx="3" />
        <path d="M15.5 5.5A2 2 0 0 0 13.5 3.5H6a2.5 2.5 0 0 0-2.5 2.5v7.5a2 2 0 0 0 2 2" />
      </>
    ),
    solid: (
      <>
        <rect x="8" y="8" width="12.5" height="12.5" rx="3" />
        <path d="M6 3.5h7.5a2.5 2.5 0 0 1 2.5 2.5H11a5 5 0 0 0-5 5v5a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 6 3.5Z" />
      </>
    ),
  },
  settings: {
    outline: (
      <g transform="translate(1.1 0) scale(.91)" strokeWidth={1.8 / 0.91}>
        <path d={settingsShape} />
        <circle cx="12" cy="13" r="3.25" />
      </g>
    ),
    solid: <path d={settingsShape} transform="translate(1.1 0) scale(.91)" />,
    cutout: filledHole(<circle cx="12" cy="11.85" r="3" />),
  },
  menu: {
    outline: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2.25" />
        <rect x="14" y="3" width="7" height="7" rx="2.25" />
        <rect x="3" y="14" width="7" height="7" rx="2.25" />
        <rect x="14" y="14" width="7" height="7" rx="2.25" />
      </>
    ),
    solid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2.25" />
        <rect x="14" y="3" width="7" height="7" rx="2.25" />
        <rect x="3" y="14" width="7" height="7" rx="2.25" />
        <rect x="14" y="14" width="7" height="7" rx="2.25" />
      </>
    ),
  },
  appearance: {
    outline: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.25 5.25l1.5 1.5M17.25 17.25l1.5 1.5M5.25 18.75l1.5-1.5M17.25 6.75l1.5-1.5" />
      </>
    ),
    solid: (
      <>
        <circle cx="12" cy="12" r="4.75" />
        {solidLine(
          <path d="M12 2.5v1M12 20.5v1M2.5 12h1M20.5 12h1M5.25 5.25l.75.75M18 18l.75.75M5.25 18.75l.75-.75M18 6l.75-.75" />,
        )}
      </>
    ),
  },
  calendar: {
    outline: (
      <>
        <rect x="3.5" y="5" width="17" height="16" rx="3.5" />
        <path d="M8 3v4M16 3v4M3.5 10.5h17M8 15h.01M12 15h.01M16 15h.01" />
      </>
    ),
    solid: <rect x="3.5" y="4" width="17" height="17" rx="3.5" />,
    cutout: <path d="M8 4v3M16 4v3M5.5 10.5h13M8 15h.01M12 15h.01M16 15h.01" />,
  },
  megaphone: {
    outline: (
      <>
        <path d="M4 9.5h3L18.5 4v15L7 14H4a1.5 1.5 0 0 1-1.5-1.5V11A1.5 1.5 0 0 1 4 9.5ZM7 14l1.5 6h3L10 15.5M21 9v5" />
      </>
    ),
    solid: (
      <>
        <path d="M4 9.5h3L18.5 4v15L7 14H4a1.5 1.5 0 0 1-1.5-1.5V11A1.5 1.5 0 0 1 4 9.5ZM7 15.5l1.2 4.7a1 1 0 0 0 1 .8H11a1 1 0 0 0 1-1.3l-.8-2.7Z" />
        <rect x="20.5" y="9" width="2" height="5" rx="1" />
      </>
    ),
  },
  history: {
    outline: (
      <>
        <path d="M3.5 11A8.5 8.5 0 1 1 5 17M3.5 4.5V11H10M12 7.5V12l3 2" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9" />,
    cutout: <path d="M7.5 6.5H5v4h4M5 10.5a7 7 0 0 1 1.5-4M12 7.5V12l3 2" />,
  },
  activity: {
    outline: <path d="M2.5 12h4l3-7.5 5 15 3-7.5h4" />,
    solid: solidLine(<path d="M2.5 12h4l3-7.5 5 15 3-7.5h4" />),
  },
  chart: {
    outline: (
      <>
        <path d="M3.5 3.5v15a2 2 0 0 0 2 2h15" />
        <path d="M8 16v-5M13 16V6.5M18 16v-8" />
      </>
    ),
    solid: (
      <>
        <path d="M2.25 3.5a1.25 1.25 0 0 1 2.5 0v15a.75.75 0 0 0 .75.75h15a1.25 1.25 0 0 1 0 2.5h-15a3.25 3.25 0 0 1-3.25-3.25Z" />
        <rect x="7" y="10.5" width="3" height="6.5" rx="1.5" />
        <rect x="12" y="6" width="3" height="11" rx="1.5" />
        <rect x="17" y="8" width="3" height="9" rx="1.5" />
      </>
    ),
  },
  game: {
    outline: (
      <>
        <path d={gameShape} />
        <path d="M7.5 10.5v5M5 13h5M16 11.5h.01M18 14h.01" />
      </>
    ),
    solid: <path d={gameShape} />,
    cutout: <path d="M7.5 10.5v5M5 13h5M16 11.5h.01M18 14h.01" />,
  },
  creditCard: {
    outline: (
      <>
        <rect x="2.5" y="5" width="19" height="14" rx="3.5" />
        <path d="M2.5 10h19M6.5 15h4" />
      </>
    ),
    solid: <rect x="2.5" y="5" width="19" height="14" rx="3.5" />,
    cutout: <path d="M3 10h18M6.5 15h4" />,
  },
  shield: {
    outline: (
      <>
        <path d={shieldShape} />
        {shieldCheck}
      </>
    ),
    solid: <path d={shieldShape} />,
    cutout: shieldCheck,
  },
  bell: {
    outline: (
      <>
        <path d={bellShape} />
        <path d="M9.5 20a2.75 2.75 0 0 0 5 0" />
      </>
    ),
    solid: (
      <>
        <path d={bellShape} />
        <path d="M9.25 19.5a2.75 2.75 0 0 0 5.5 0Z" />
      </>
    ),
  },
  globe: {
    outline: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a16 16 0 0 1 0 18 16 16 0 0 1 0-18Z" />
      </>
    ),
    solid: <circle cx="12" cy="12" r="9.25" />,
    cutout: <path d="M3.5 12h17M12 3.5a16 16 0 0 1 0 17 16 16 0 0 1 0-17Z" />,
  },
  verified: {
    outline: (
      <>
        <path d={verifiedShape} />
        <path d="m8 12 2.75 2.75L16 9" />
      </>
    ),
    solid: <path d={verifiedShape} />,
    cutout: <path d="m8 12 2.75 2.75L16 9" />,
  },
  repost: {
    outline: (
      <>
        <path d="M4 13V8a3 3 0 0 1 3-3h11M15 2l3 3-3 3M20 11v5a3 3 0 0 1-3 3H6M9 16l-3 3 3 3" />
      </>
    ),
    solid: solidLine(
      <path d="M4 13V8a3 3 0 0 1 3-3h11M15 2l3 3-3 3M20 11v5a3 3 0 0 1-3 3H6M9 16l-3 3 3 3" />,
    ),
  },
  share: {
    outline: (
      <>
        <path d="M9 5H7a3.5 3.5 0 0 0-3.5 3.5v9A3.5 3.5 0 0 0 7 21h9a3.5 3.5 0 0 0 3.5-3.5V15M13 4h7v7M20 4 10 14" />
      </>
    ),
    solid: (
      <>
        {solidLine(
          <path d="M8 5H7a3.5 3.5 0 0 0-3.5 3.5v9A3.5 3.5 0 0 0 7 21h9a3.5 3.5 0 0 0 3.5-3.5V16M13 4h7v7M20 4 10 14" />,
        )}
      </>
    ),
  },
  mail: {
    outline: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="3.5" />
        <path d="m4 7 6.75 5.25a2 2 0 0 0 2.5 0L20 7" />
      </>
    ),
    solid: <rect x="3" y="5" width="18" height="14" rx="3.5" />,
    cutout: <path d="m4.5 7.5 6.25 4.75a2 2 0 0 0 2.5 0L19.5 7.5" />,
  },
  lock: {
    outline: (
      <>
        <rect x="4.5" y="10" width="15" height="11" rx="3.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
    solid: (
      <>
        <rect x="4.5" y="10" width="15" height="11" rx="3.5" />
        <path
          fillRule="evenodd"
          d="M6.75 10V7a5.25 5.25 0 0 1 10.5 0v3h-2.5V7a2.75 2.75 0 0 0-5.5 0v3Z"
        />
      </>
    ),
    cutout: <path d="M12 14v3" />,
  },
  user: {
    outline: (
      <>
        <circle cx="12" cy="7" r="4" />
        <path d="M4.5 19c0-3.25 3-5 7.5-5s7.5 1.75 7.5 5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19Z" />
      </>
    ),
    solid: (
      <>
        <circle cx="12" cy="7" r="4" />
        <path d="M4.5 19c0-3.25 3-5 7.5-5s7.5 1.75 7.5 5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19Z" />
      </>
    ),
  },
  briefcase: {
    outline: (
      <>
        <path d={briefcaseShape} />
        <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12a25 25 0 0 0 18 0M10 12v3h4v-3" />
      </>
    ),
    solid: (
      <>
        <path d={briefcaseShape} />
        {solidLine(<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />)}
      </>
    ),
    cutout: <path d="M3.5 12a25 25 0 0 0 17 0M10 12v3h4v-3" />,
  },
  camera: {
    outline: (
      <>
        <path d={cameraShape} />
        <circle cx="12" cy="12.5" r="3.5" />
      </>
    ),
    solid: <path d={cameraShape} />,
    cutout: filledHole(<circle cx="12" cy="12.5" r="3.5" />),
  },
  circle: {
    outline: <circle cx="12" cy="12" r="8.5" />,
    solid: <circle cx="12" cy="12" r="8.5" />,
  },
  spinner: {
    outline: <path d="M12 3a9 9 0 1 1-9 9" />,
    solid: solidLine(<path d="M12 3a9 9 0 1 1-9 9" />),
  },
  google: { outline: googleLines, solid: solidLine(googleLines) },
  apple: { outline: <path d={appleShape} />, solid: <path d={appleShape} /> },
} satisfies Record<string, IconGlyph>

export type IconName = keyof typeof glyphs
export type IconState = "auto" | "inactive" | "hover" | "active"
export type IconRenderer = (name: IconName, size?: number) => ReactNode
export const iconNames = Object.keys(glyphs) as IconName[]

type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "children" | "viewBox"> & {
  name: IconName
  size?: number
  state?: IconState
  tone?: "neutral" | "inherit"
  label?: string
}

export function Icon({
  name,
  size = 20,
  state = "auto",
  tone = "neutral",
  label,
  className = "",
  ...props
}: IconProps) {
  const id = useId()
  const maskId = `nm-icon-${id.replace(/:/g, "")}`
  const glyph: IconGlyph = glyphs[name]
  const dimension = normalizedIconSize(size)

  return (
    <svg
      {...props}
      width={dimension}
      height={dimension}
      data-icon-size={dimension}
      viewBox="0 0 24 24"
      className={`nm-icon ${className}`.trim()}
      data-icon={name}
      data-icon-state={state}
      data-icon-tone={tone}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      focusable="false"
      fill="none"
    >
      {glyph.cutout && (
        <defs>
          <mask
            id={maskId}
            x="0"
            y="0"
            width="24"
            height="24"
            maskUnits="userSpaceOnUse"
          >
            <rect width="24" height="24" fill="white" />
            <g
              fill="none"
              stroke="black"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {glyph.cutout}
            </g>
          </mask>
        </defs>
      )}
      <circle className="nm-icon__halo" cx="12" cy="12" r="16" stroke="none" />
      <g
        className="nm-icon__outline"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {glyph.outline}
      </g>
      <g
        className="nm-icon__solid"
        fill="currentColor"
        stroke="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        mask={glyph.cutout ? `url(#${maskId})` : undefined}
      >
        {glyph.solid}
      </g>
    </svg>
  )
}

// Existing render-prop consumers keep their compact default and exact size overrides.
export const renderIcon: IconRenderer = (name, size = 20) => (
  <Icon name={name} size={size} />
)

// Native checkbox marks share the very same editable check geometry.
export const iconCssVariables = {
  "--icon-check-image": `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${checkShape}" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`)}")`,
}
