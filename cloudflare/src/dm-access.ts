import { unblocked } from "./social-access"

export const threadPeer = (viewer: string) => `(CASE WHEN t.low_id = ${viewer} THEN t.high_id ELSE t.low_id END)`
export const threadAccess = (viewer: string) => `
  ${viewer} IN (t.low_id, t.high_id) AND ${unblocked("t.low_id", "t.high_id")}
`
export const canReadMessages = (viewer: string) => `${threadAccess(viewer)} AND t.state = 'active'`
