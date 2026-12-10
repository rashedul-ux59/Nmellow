import assert from "node:assert/strict"
import fs from "node:fs"
import test from "node:test"
import postcss from "postcss"

const css = fs.readFileSync(new URL("../src/nmellow/buttons.css", import.meta.url), "utf8")
const root = postcss.parse(css)
const rules = []
root.walkRules(rule => rules.push(rule))
const declarations = rule => Object.fromEntries(rule.nodes.filter(node => node.type === "decl").map(node => [node.prop, node.value]))

test("shared button interactions never redefine resting geometry or typography", () => {
  const unrelated = /^(?:display|position|inset|top|right|bottom|left|(?:min-|max-)?(?:width|height)|padding(?:-.+)?|margin(?:-.+)?|gap|font(?:-.+)?|line-height|letter-spacing|border-radius|border-width|transform)$/
  root.walkDecls(decl => assert.equal(unrelated.test(decl.prop), false, decl.toString()))
  assert.equal(/#[\da-f]{3,8}\b|rgba?\(/i.test(css), false, "reuse the existing theme palette")
})

test("hover and pressed feedback exclude native and aria-disabled buttons", () => {
  for (const state of ["hover", "active"]) {
    const rule = rules.find(rule => rule.selector.endsWith(`:${state}`))
    assert.ok(rule)
    assert.ok(rule.selector.includes(":not(:disabled)"))
    assert.ok(rule.selector.includes(":not([aria-disabled='true'])"))
    const values = declarations(rule)
    assert.match(values["background-color"], /var\(--nm-button-/)
    assert.match(values.color, /var\(--nm-button-/)
    assert.match(values["border-color"], /var\(--nm-button-/)
  }
})

test("keyboard focus and disabled feedback share one tokenized implementation", () => {
  const focus = rules.find(rule => rule.selector.endsWith(":focus-visible") && declarations(rule).outline)
  assert.equal(declarations(focus).outline, "var(--nm-button-focus-width) solid var(--nm-button-focus-color)")
  assert.equal(declarations(focus)["outline-offset"], "var(--nm-button-focus-offset)")
  const disabled = rules.find(rule => declarations(rule).opacity === "var(--nm-button-disabled-opacity)")
  assert.equal(declarations(disabled).cursor, "not-allowed")
  assert.equal(css.includes("pointer-events"), false, "do not change event handling")
})

test("filled, destructive, media, and reaction variants retain semantic theme colors", () => {
  for (const selector of [".bg-nm-primary", ".auth-button.primary", ".community-create-button",
    ".bg-nm-danger-bg", ".settings-confirm-dialog .destructive", ".video-play", ".reaction-love"]) {
    assert.ok(rules.some(rule => rule.selector.includes(selector)), selector)
  }
  for (const token of ["--navy", "--teal", "--on-accent", "--danger", "--on-image", "--reaction-love"]) {
    assert.ok(css.includes(`var(${token})`), token)
  }
})

test("frontend-only scope includes portals and supports reduced motion and forced colors", () => {
  for (const rule of rules.filter(rule => rule.selector !== ":root")) {
    assert.ok(rule.selector.includes(":where(body:has(> #root))"), rule.selector)
  }
  assert.match(css, /prefers-reduced-motion:\s*reduce/)
  assert.match(css, /data-reduced-motion='true'/)
  assert.match(css, /forced-colors:\s*active/)
})

test("button focus has one outline while existing input focus styling is preserved", () => {
  const legacy = fs.readFileSync(new URL("../src/nmellow/index.css", import.meta.url), "utf8")
  assert.ok(legacy.includes(".auth-switch-control input:focus-visible + i"))
  assert.ok(legacy.includes("input:focus-visible, select:focus-visible, textarea:focus-visible"))
  assert.equal(legacy.includes(".modesty-shield-row > button:focus-visible"), false)
  assert.equal(legacy.includes(".profile-account-link:focus-visible"), false)
})
