# nmellow Pages

Pages is available from **Menu → Pages**, the global search, and `/pages`.
The feature reuses nmellow's theme tokens, icons, shared search, buttons,
dialog/focus-trap behavior, and image loader.

## Visitor and owner flows

- Visitors can browse/search by name, bio, or category, open a public page,
  switch between Posts, About, Photos, and Followers, and share its URL.
- Following, messaging, uploading, and creating pages require a real app
  session. Browser-only sample sessions do not authorize these mutations.
- Page creation has four steps: basics, images, contact information, and
  review. The confirmation opens the new page.
- Owners can open **Manage page** to manage content, followers, inbox,
  settings, and team access. Posts can be drafts, published, pinned, or
  archived. Archiving is reversible.
- Public pages use `/pages/:slug`. Unlisted pages are omitted from discovery,
  but work by link. Private pages are available to the owner/team through
  `/pages?workspace=:slug`, keeping private data out of static public HTML.

## Demo content

The Payload database contains three public demo pages:

- Still Form Studio
- The Margins Bookshop
- Common Ground Garden

Each has a complete profile, two uploaded images, two published posts, one
draft, and a clearly labeled illustrative follower baseline. New follows are
real records added to that baseline. The existing demo account shown on the
login screen owns these pages. There are no hardcoded content fallbacks.
A private quality-check workspace also exists from end-to-end verification;
it is not discoverable or visible to visitors.

## Permissions and settings

App accounts remain in `users`, separate from CMS editors in `admins`.

| Role | Permissions |
| --- | --- |
| Owner | Page information, posts, settings, inbox, invitations and access changes |
| Admin | Page information, posts, settings and inbox; cannot change ownership or access |
| Editor | Page information and posts; cannot change operational settings or access |
| Moderator | Archive/restore content and read the inbox; cannot create or edit posts |

Invitations are in-app: the specified account sees them in Pages and must
accept before access is granted. No invitation email is claimed or sent.
Removing a member immediately revokes their page-management permissions.

- Visibility is enforced at the collection boundary and public cache.
- Hiding followers suppresses the public name list, not the aggregate count.
- Disabling messaging removes the visitor action and rejects new messages.
- Comma-separated moderation words reject matching incoming messages.
- Notification settings control the unread-message badge in the overview;
  messages continue to be saved in Inbox.
- Page uploads are explicitly public, as stated by the upload controls.
  No passwords, provider tokens, or private account emails are included in
  public page responses.

## Content delivery

`pages`, `page-posts`, `page-follows`, `page-members`, and `page-messages`
are separate Payload collections. All user-facing Local API calls pass the
isolated app user with `overrideAccess: false`. Collection hooks enforce
ownership, role limits, image eligibility, and sender identity independently
of the frontend.

The directory and public detail reads are cached. Writes invalidate the
directory and both the previous/current slug paths. Related media updates
invalidate the shared page cache. Public detail lookups reuse `findBySlug`.
Personalized management data is loaded privately through `/api/pages` and
never added to cached HTML. No user-facing Server Actions are used.

## Checks

- `node --experimental-strip-types --test tests/pages.test.mjs tests/search.test.mjs`
- `pnpm exec tsc --noEmit`
- `figma make verify-deploy`

Public routes must remain Static/SSG in the production route table.

### Existing authentication blocker

During final regression checks, the existing `/api/app-auth` implementation
accepted credentials and issued session cookies, but subsequent session reads
returned 401 in both preview and the production runtime. The native session
records existed. This is not bypassed by Pages: new owner, follow, and messaging
actions still require a validated app session. Owner operations and all three
roles were exercised with valid sessions earlier in verification, but fresh-login
access remains blocked until the existing app-auth session validation is repaired.
