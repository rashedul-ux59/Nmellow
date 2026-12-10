import { connected, unblocked } from "./social-access"

export const postSource = "feed_posts c JOIN profiles p ON p.id = c.profile_id"

export const activePost = (time: string) => `
  c.state = 'published' AND c.moderated_at IS NULL
  AND (c.type <> 'Announcement' OR c.ends_at IS NULL OR c.ends_at > ${time})
`

export const canSeePost = (viewer: string, time: string) => `
  (p.owner_id = ${viewer} OR (
    p.visibility = 'public' AND ${activePost(time)} AND
    (c.audience = 'Public' OR (c.audience = 'Connections' AND ${connected(viewer, "p.owner_id")}))
  )) AND ${unblocked(viewer, "p.owner_id")}
`

export const canInteract = (viewer: string, time: string) => `
  ${canSeePost(viewer, time)} AND ${activePost(time)}
`

// Different viewer, same original post: used for sharing and reposts.
export const publicPost = (time: string) => `
  p.visibility = 'public' AND c.audience = 'Public' AND ${activePost(time)}
`

export const commentSource = "feed_comments cm JOIN profiles cp ON cp.id = cm.profile_id"
export const visibleComment = (viewer: string, comment: string, profile: string) => `
  ${comment}.moderated_at IS NULL AND (${profile}.visibility = 'public' OR ${profile}.owner_id = ${viewer})
    AND ${unblocked(viewer, `${profile}.owner_id`)}
`
export const visibleThread = (viewer: string) => `
  ${visibleComment(viewer, "cm", "cp")}
  AND (cm.parent_id IS NULL OR EXISTS (
    SELECT 1 FROM feed_comments parent JOIN profiles pp ON pp.id = parent.profile_id
    WHERE parent.post_id = cm.post_id AND parent.id = cm.parent_id AND ${visibleComment(viewer, "parent", "pp")}
  ))
`
