import assert from "node:assert/strict"
import test from "node:test"
import { validatePage, pageCategories, storedPageCategories } from "../src/page-feature/model.ts"
import { topicTaxonomy } from "../src/nmellow/topics.ts"
import { pageImage, pageView, postView } from "../src/page-feature/serialize.ts"

const valid = {
  name: "Common Ground Garden",
  slug: "common-ground-garden",
  category: "Community",
  bio: "Growing good food and a more connected neighborhood.",
  website: "https://example.org",
  contactEmail: "hello@example.org",
  phone: "+1 (503) 555-0142",
  location: "Portland, Oregon",
}
test("a complete page profile passes validation without changing its input", () => {
  const copy = structuredClone(valid)
  assert.deepEqual(validatePage(valid), {})
  assert.deepEqual(valid, copy)
})
test("page basics are validated together", () => {
  const errors = validatePage({
    name: "",
    slug: "a",
    category: "Unknown",
    bio: "",
  })
  assert.deepEqual(Object.keys(errors).sort(), [
    "bio",
    "category",
    "name",
    "slug",
  ])
})
test("public usernames exclude reserved and unsafe route values", () => {
  for (const slug of [
    "new",
    "create",
    "admin",
    "settings",
    "api",
    "../private",
    "has space",
    "UPPERCASE",
    "0name",
    "a".repeat(41),
  ])
    assert.ok(validatePage({ ...valid, slug }).slug, slug)
  for (const slug of ["still-form", "page123", "the-margins-bookshop"])
    assert.equal(validatePage({ ...valid, slug }).slug, undefined)
})
test("contact fields are optional but must be safe when supplied", () => {
  assert.deepEqual(
    validatePage({ ...valid, website: "", contactEmail: "", phone: "" }),
    {},
  )
  for (const website of [
    "javascript:alert(1)",
    "http://example.org",
    "not a url",
  ])
    assert.ok(validatePage({ ...valid, website }).website)
  assert.ok(validatePage({ ...valid, contactEmail: "invalid" }).contactEmail)
  assert.ok(validatePage({ ...valid, phone: "call me" }).phone)
})
test("all offered categories are accepted and length limits are enforced", () => {
  for (const category of pageCategories)
    assert.equal(validatePage({ ...valid, category }).category, undefined)
  assert.ok(validatePage({ ...valid, name: "x".repeat(81) }).name)
  assert.ok(validatePage({ ...valid, bio: "x".repeat(501) }).bio)
})

test("page category choices reuse every Feed Controls parent and no subtopics", () => {
  assert.deepEqual(pageCategories, topicTaxonomy.map(topic => topic.name))
  assert.equal(new Set(pageCategories).size, pageCategories.length)
  for (const topic of topicTaxonomy) {
    for (const category of topic.subtopics) {
      if (pageCategories.includes(category)) continue
      assert.ok(validatePage({ ...valid, category }).category, category)
    }
  }
})

test("stored legacy categories remain valid without being offered for new pages", () => {
  for (const category of storedPageCategories.filter(category => !pageCategories.includes(category))) {
    assert.deepEqual(validatePage({ ...valid, category }), {})
  }
  assert.equal(pageCategories.includes("Community"), false)
})

test("public serialization excludes account, audit, and storage metadata", () => {
  const media = { id: "image-id", url: "/api/media/file/cover.jpg", alt: "A garden", width: 1600, height: 900, _objectKey: "internal-storage-id", owner: { email: "private@example.org" } }
  const page = pageView({ ...valid, id: "page-id", photo: media, cover: media, owner: { id: "user-id", email: "private@example.org" }, visibility: "public", createdBy: { value: "editor-id" } })
  const output = JSON.stringify(page)
  for (const key of ["private@example.org", "internal-storage-id", "createdBy", "owner", "_objectKey"]) assert.equal(output.includes(key), false)
  assert.equal(page.photo.url, media.url)
  assert.equal(pageImage("unpopulated-media-id"), null)
  const post = postView({ id: "post-id", page: { id: "page-id", owner: "user-id" }, text: "An update", image: media, status: "published", createdAt: "2026-11-01T00:00:00.000Z" })
  assert.equal(post.page, "page-id")
  assert.equal(JSON.stringify(post).includes("_objectKey"), false)
})
