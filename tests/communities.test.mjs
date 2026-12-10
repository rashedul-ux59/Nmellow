import assert from "node:assert/strict"
import test from "node:test"
import {
  blockedCommunityPost, communityCategories, communityDefaults,
  communityStepErrors, validateCommunity,
} from "../src/community-feature/model.ts"
import { topicTaxonomy } from "../src/nmellow/topics.ts"
import { communityInviteEmail, ownedCommunityIds, ownCommunityMemberships } from "../src/community-feature/access.ts"

const valid = {
  ...communityDefaults, name: "Thoughtful Builders", slug: "thoughtful-builders",
  description: "A community for people building useful, considered things.", category: "Design",
  photo: null, cover: null,
}
test("community category choices exactly reuse Feed Controls parent topics", () => {
  assert.deepEqual(communityCategories, topicTaxonomy.map(topic => topic.name))
  assert.equal(new Set(communityCategories).size, communityCategories.length)
  assert.ok(validateCommunity({ ...valid, category: "UX Design" }).category)
})
test("a complete community passes without mutating its input", () => {
  const copy = structuredClone(valid)
  assert.deepEqual(validateCommunity(valid), {})
  assert.deepEqual(valid, copy)
})
test("required community fields and all settings are validated", () => {
  const errors = validateCommunity({
    name: "", slug: "../admin", description: "", category: "Unknown", guidelines: "",
    privacy: "secret", joining: "everybody", posting: "anonymous",
    links: "anything", memberApproval: "yes", postApproval: 1, moderationWords: [],
    photo: { id: "untrusted" }, cover: 7,
  })
  assert.equal(Object.keys(errors).length, 14)
})
test("community usernames reject unsafe, reserved, and oversized values", () => {
  for (const slug of ["new", "create", "admin", "settings", "api", "members", "posts", "no spaces", "UPPER", "ab", "1hello", "x".repeat(41)])
    assert.ok(validateCommunity({ ...valid, slug }).slug, slug)
  assert.equal(validateCommunity({ ...valid, slug: "community-123" }).slug, undefined)
})
test("community field lengths and image ID contracts are enforced", () => {
  for (const [key, length] of [["name", 80], ["description", 1500], ["guidelines", 5000], ["moderationWords", 1000]])
    assert.ok(validateCommunity({ ...valid, [key]: "x".repeat(length + 1) })[key])
  assert.deepEqual(validateCommunity({ ...valid, photo: "uuid-image-id", cover: null }), {})
})
test("step validation only blocks fields from the current step", () => {
  const errors = validateCommunity({})
  assert.deepEqual(Object.keys(communityStepErrors(errors, 0)).sort(), ["category", "description", "name", "slug"])
  assert.deepEqual(communityStepErrors(errors, 1), {})
  assert.deepEqual(Object.keys(communityStepErrors(errors, 2)).sort(), ["joining", "memberApproval", "privacy"])
  assert.deepEqual(communityStepErrors(errors, 4), errors)
})
test("moderation settings enforce filtered phrases and link policy", () => {
  assert.match(blockedCommunityPost("Read https://example.org", { links: "Blocked" }), /Links/)
  assert.match(blockedCommunityPost("Read WWW.example.org", { links: "Blocked" }), /Links/)
  assert.match(blockedCommunityPost("This is SPAM content", { moderationWords: "spam, abusive phrase" }), /filtered/)
  assert.equal(blockedCommunityPost("A thoughtful conversation.", { links: "Blocked", moderationWords: "spam,  " }), null)
  assert.equal(blockedCommunityPost("https://example.org", { links: "Allowed" }), null)
})

test("ownership and membership caches survive Local API request-context replacement", async () => {
  for (const [lookup, doc, expected] of [
    [ownedCommunityIds, { id: "community-id" }, ["community-id"]],
    [ownCommunityMemberships, { id: "member-id", role: "member", status: "active" }, [{ id: "member-id", role: "member", status: "active" }]],
  ]) {
    let reads = 0
    const req = {
      user: { id: "account-id", collection: "users" }, context: { existing: true },
      payload: { find() { reads++; req.context = { ...req.context }; return Promise.resolve({ docs: [doc] }) } },
    }
    assert.deepEqual(await lookup(req), expected)
    assert.deepEqual(await lookup(req), expected)
    assert.equal(reads, 1)
  }
})

test("invitation account lookup is scoped to a verified owner and one recipient", async () => {
  const req = { user: { id: "owner-id", collection: "users" }, context: { "community-owned:owner-id": ["owned-community"] } }
  assert.equal(await communityInviteEmail(req), null)
  req.context.communityInvitationLookup = { communityId: "someone-elses-community", email: "recipient@example.com" }
  assert.equal(await communityInviteEmail(req), null)
  req.context.communityInvitationLookup.communityId = "owned-community"
  assert.equal(await communityInviteEmail(req), "recipient@example.com")
  req.user = null
  assert.equal(await communityInviteEmail(req), null)
})
