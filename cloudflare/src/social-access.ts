// Callers interpolate only static SQL aliases/placeholders, never user input.
export const unblocked = (left: string, right: string) => `NOT EXISTS (
  SELECT 1 FROM member_blocks b
  WHERE (b.actor_id = ${left} AND b.target_id = ${right})
     OR (b.actor_id = ${right} AND b.target_id = ${left})
)`

export const connected = (left: string, right: string) => `EXISTS (
  SELECT 1 FROM member_connections cn
  WHERE cn.low_id = min(${left}, ${right}) AND cn.high_id = max(${left}, ${right})
    AND cn.accepted_at IS NOT NULL
)`

export const publicIdFormat = /^NM-\d{6,19}$/
