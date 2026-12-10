# nmellow Unified Design System V1.0

This application-owned system is the single visual source of truth. Only an
explicit user-requested design-system update authorizes changes to these rules.
It does not own business logic, content, routes, data, auth, or theme resolution.

## Sources and imports

- `tokens.css`: exact approved `--space-*` scale; semantic dimensions, type,
  line heights, strokes, cards, icons, and avatar metrics. Do not redefine these
  in a page. The old spacing scale was remapped at every callsite before removal.
- `standards.css`: frontend-only composition and approved legacy adapters.
- `NmInput`, `NmTextarea`, `NmSelect` from `./nm-Input`: text-entry primitives;
  pass native props, refs, ARIA, labels, required/min/max and handlers unchanged.
  The existing Login surface, border and focus design is the visual master.
- `NmButton` from `./nm-Button`: primary, secondary, outline, ghost, destructive,
  icon and authentication variants; sizes xs/sm/md/lg/xl/icon/icon-lg. Keep
  accessible names on icon-only buttons. `loading` disables submission and sets
  `aria-busy`; do not discard a caller's existing busy or validation state.
- `NmAuthButton` from `./nm-AuthButton`: 48px Login-reference auth actions;
  secondary/ghost variants do not acquire primary paint.
- `NmPage`, `NmForm`, `NmCard` from `./nm-Layout`: shell-track content, padded
  form, and compact/default/large card compositions.
- Existing `MiniProfileIcon`: xs/sm/md/lg/xl/2xl size table and square/circle
  shapes; legacy context/post APIs are retained. Never replace branding,
  initials or image URLs. Covers and large profile photographs are excluded.
- Existing `Icon`: approved 12/16/20/24/32 sizes; legacy numeric requests map to
  the nearest approved size without altering glyph paths or identities.
- `TopicChip` from `./nm-TopicChip`: the existing feed-reference style, with
  `selected` and native button props. Onboarding consumes the same primitive;
  topic choices, multi-select handlers and optional-step navigation are unchanged.

## Layout and forms

The shell is centered at 1728px maximum. Use the shell's available width for
multi-column pages, not an 860px cap. Single-column content/forms use 860px.
Outer gutters are 32px desktop/small desktop, 24px tablet, 12px large mobile/
mobile. Page content top/bottom spacing is 32px; section/large-section gaps
are 32/48px and two-column gaps 24px. Fixed mobile-nav clearance is separate.
Ordinary content stays top-aligned.

`header.css` is the global header's independent geometry source. It declares
header-only shell, gutter, column, control and breakpoint values rather than
consuming the page grid or body layout tokens. Its 92px edge-to-edge desktop
frame visually mirrors the body as flexible-left + 32px gap + 860px navigation
+ 32px gap + flexible-right. The 48px brand and 306×48px search retain their
visuals; the search shrinks inside the left track when needed. Small desktop
uses an independent 208–232px left track and 190px action track, tablet switches
to a fluid search/action row, and mobile retains the stacked 112px header and
fixed bottom navigation. These values intentionally duplicate responsive body
outcomes so header and body remain separately maintainable. The active cell
alone receives paint and reaches the bottom edge with a 2px indicator; inactive
cells remain transparent.

Header navigation has one explicit exception: enabled, inactive items use the
Post React background and radius on mouse hover across the full button area.
Other inactive tabs stay transparent; active header paint and indicators remain
unchanged. Header items retain the shared button transition and icon/text feedback.

A form is border-box 860px maximum, with 24px padding and an 812px inner area:
24 + 394 + 24 + 394 + 24 = 860. Individual fields never exceed 394px; single
fields are centered, not stretched. `.nm-field-grid` provides two columns with
a 24px gap, collapsing below 768px. `.nm-form-sections` is an unpadded 860px
wrapper whose large panels own the 24px padding. `.nm-form-layout` is the
multi-column form-and-preview composition: its overall frame may use the shell,
while its form panel remains capped at 860px. Never stack form padding or cap
the entire multi-column composition as though it were one input field.

Controls: 48px height, 12px radius, 14px input text, 14px/500 labels with 10px
label gap, 20px field gap, 8px helper/error gap and 12px notes. Input padding
is 12px block/14px inline. Textareas are at least 120px with 14px padding.
The messaging composer is an intentional auto-grow composition and retains
its original ref-driven 240px maximum and send-key semantics.

## Preservation and exceptions

Use the existing semantic palette and existing System Theme resolver. Primary
hover/icon contrast, soft-surface colors, transparent dropdown/list rows,
teal selection, and the transparent Settings sidebar are protected.

`tabs.css` owns inactive-tab paint globally. Use `role="tablist"` /
`role="tab"` for tabs, or `.nm-tab-group` for single-selection segmented
controls. Inactive tabs stay background-transparent with no visible individual
border or shadow, including hover, press and focus. Existing focus outlines
remain intact. Selected `.active` / `.selected` or true ARIA selection states
keep their group's existing paint, colors, radius and emphasis. Do not apply
this treatment to multi-select Topic Chips, reactions, switches or command
buttons. Group tracks and shared separators retain their existing design.

Tabs and single-selection segment controls use `--nm-tab-height-scale: .8`:
their original heights and block padding are multiplied by 0.8 (the standard
48px tab becomes 38.4px). Visible segmented-track block padding and row gaps
compact by the same ratio. This explicit compact-tab update takes precedence
over the ordinary even-pixel grid and 44px mobile control floor for these tabs
only; never round 38.4px to 38px or 40px. Fonts, inline padding, column gaps,
corner radii, paint and surrounding header/footer frames do not scale.
Wrapped Settings/account labels use compact line boxes without changing font
size or wrapping width; navigation glyphs retain their original dimensions.
The independent desktop header gives the centered 48px search its own grid row
and starts navigation on that same row, then lets each cell fill the remaining
track to the bottom divider. Every tab therefore shares the search field's exact
top edge at fractional device scales without moving either the search or logo.

The approved feed Topic Chip is the semantic exception to generic 32px chips:
it retains the existing compact tokenized feed geometry, now on an even 18px
text line (28px total). Do not turn a Topic Chip or a listbox option into a
generic command button. Generic tags are 28px, generic chips 32px.

Native upload/date/range/color inputs, switches, OTP digit slots, media geometry,
brand logos and inline text actions remain specialized. Stroke widths (including
the approved icon optical stroke) use their own system, not the spacing grid.
The explicitly specified 9999px pill radius is the sole odd radius exception.
Fractional SVG paths, percentages, aspect ratios, image dimensions, and existing
content-specific animation/position calculations are not spacing tokens.
Below 600px interactive controls require a 44px minimum touch target.

## Verification

Run `tests/unified-design-system.test.mjs` and the existing regression suite.
Preserve handler/state/backend behavior, exercise all five responsive bands and
Light/Dark/System themes, and run `figma make verify-deploy` plus production
public-route visits. Do not claim that a visual refactor validates production
authentication or unconnected backend services.
