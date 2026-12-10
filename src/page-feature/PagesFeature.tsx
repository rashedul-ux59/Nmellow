"use client"

import { NmCard } from '@/nmellow/design-system/nm-Layout'
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { AssetImage } from "@/nmellow/AssetImage"
import { updateAppUrl } from "@/nmellow/navigation"
import { MiniProfileIcon } from "@/nmellow/MiniProfileIcon"
import { Icon } from "@/nmellow/icons"
import { SearchBox } from "@/nmellow/SearchBox"
import { profileRequest, ProfileRequestError } from "@/profile/client"
import {
  Button,
  Dialog,
  Empty,
  Field,
  Heading,
  Notice,
  Tabs,
  Toggle,
} from "./ui"
import {
  pageCategories,
  validatePage,
  type PageImage,
  type PageMember,
  type PageMessage,
  type PagePost,
  type PageRecord,
} from "./model"

type Detail = {
  page: PageRecord
  posts: PagePost[]
  followers: {
    id: string
    displayName: string
    createdAt: string
  }[]
  members: PageMember[]
  messages: PageMessage[]
  signedIn: boolean
}
type Directory = {
  pages: PageRecord[]
  invitations: PageMember[]
  signedIn: boolean
}
const panel = "nm-panel rounded-nm-lg border border-nm-line bg-nm-surface p-5 sm:p-6"
const muted = "m-0 text-sm leading-relaxed text-nm-muted"
const pageAddress = (page: Pick<PageRecord, "slug" | "visibility">) =>
  page.visibility === "private"
    ? `/pages?workspace=${encodeURIComponent(page.slug)}`
    : `/pages/${page.slug}`
const count = (value = 0) =>
  new Intl.NumberFormat("en", {
    notation: value >= 10000 ? "compact" : "standard",
  }).format(value)
const image = (value: unknown): PageImage | null =>
  value && typeof value === "object" && "url" in value
    ? value as PageImage
    : null
const initialForm = {
  name: "",
  slug: "",
  category: "",
  bio: "",
  website: "",
  contactEmail: "",
  phone: "",
  location: "",
  photo: null as PageImage | null,
  cover: null as PageImage | null,
  visibility: "public" as PageRecord["visibility"],
  messaging: true,
  followersVisible: true,
  notifications: true,
  moderationWords: "",
}
type PageForm = typeof initialForm
function toForm(page: PageRecord): PageForm {
  return Object.fromEntries(
    Object.entries(initialForm).map(([key, fallback]) => [
      key,
      key === "photo" || key === "cover"
        ? image(page[key])
        : (page[(key as keyof PageRecord)] ?? fallback),
    ]),
  ) as PageForm
}
function toData(form: PageForm) {
  return {
    ...form,
    photo: form.photo?.id || null,
    cover: form.cover?.id || null,
  }
}
async function mutate<T = { success: boolean }>(body: Record<string, unknown>) {
  return profileRequest<T>("/api/pages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}
function PageAvatar({
  page,
  large = false,
}: {
  page: Pick<PageRecord, "name" | "photo">
  large?: boolean
}) {
  const Wrapper = large ? "span" : MiniProfileIcon
  return (
    <Wrapper
      {...(!large ? { entityType: "page" as const, size: "context" as const } : {})}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-nm-lg border-4 border-nm-surface bg-nm-mint font-nm-display font-semibold text-nm-teal ${
        large ? "h-24 w-24 text-2xl" : "h-14 w-14 text-lg"
      }`}
    >
      {image(page.photo) ? (
        <AssetImage
          src={page.photo!.url}
          alt={`${page.name} profile`}
          className="h-full w-full object-cover"
          width={192}
          height={192}
        />
      ) : (
        page.name
          .split(" ")
          .map((word) => word[0])
          .slice(0, 2)
          .join("") || <Icon name="file" size={22} />
      )}
    </Wrapper>
  )
}
function Cover({
  page,
  large = false,
}: {
  page: Pick<PageRecord, "name" | "cover">
  large?: boolean
}) {
  return (
    <div
      className={`relative overflow-hidden bg-nm-soft ${
        large ? "aspect-[3/1] min-h-28 max-h-80" : "aspect-[2.5/1]"
      }`}
    >
      {image(page.cover) ? (
        <AssetImage
          src={page.cover!.url}
          alt={page.cover!.alt || `${page.name} cover`}
          className="h-full w-full object-cover"
          sizes={
            large
              ? "(max-width: 900px) 100vw, 1200px"
              : "(max-width: 600px) 100vw, 440px"
          }
        />
      ) : (
        <div className="flex h-full items-center justify-center text-nm-teal">
          <Icon name="file" size={32} />
        </div>
      )}
    </div>
  )
}
function Upload({
  label,
  value,
  onChange,
  onError,
}: {
  label: string
  value: PageImage | null
  onChange: (value: PageImage | null) => void
  onError: (value: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-3">
      <Heading level={3}>{label}</Heading>
      <div className="flex items-center gap-4 rounded-nm-md border border-dashed border-nm-line p-4">
        {value ? (
          <AssetImage
            src={value.url}
            alt={label}
            className="h-16 w-20 rounded-nm-sm object-cover"
            width={160}
            height={128}
          />
        ) : (
          <span className="flex h-16 w-20 items-center justify-center rounded-nm-sm bg-nm-soft text-nm-muted">
            <Icon name="image" size={23} />
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            aria-label={`Upload ${label.toLowerCase()}`}
            onChange={async (event) => {
              const file = event.target.files?.[0]
              if (!file) return
              setBusy(true)
              onError("")
              try {
                const data = new FormData()
                data.append("file", file)
                const result = await profileRequest<{ image: PageImage }>(
                  "/api/pages/media",
                  { method: "POST", body: data },
                )
                onChange(result.image)
              } catch (error) {
                onError(
                  error instanceof Error
                    ? error.message
                    : "The image could not be uploaded.",
                )
              } finally {
                setBusy(false)
                if (input.current) input.current.value = ""
              }
            }}
          />
          <Button disabled={busy} onClick={() => input.current?.click()}>
            <Icon name={busy ? "spinner" : "camera"} size={16} />
            {busy ? "Uploading…" : value ? "Replace image" : "Upload image"}
          </Button>
          {value && (
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() => onChange(null)}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
      <p className="m-0 text-xs text-nm-muted">
        JPG, PNG or WebP · up to 5MB. Page images are public.
      </p>
    </div>
  )
}
function PageCard({
  page,
  onOpen,
  onFollow,
  busy,
}: {
  page: PageRecord
  onOpen: () => void
  onFollow: () => void
  busy: boolean
}) {
  return (
    <article className="nm-page-card group min-w-0 overflow-hidden rounded-nm-lg border border-nm-line bg-nm-surface transition-colors hover:border-[var(--accent-border)]">
      <Cover page={page} />
      <div className="nm-card-body nm-card-body--overlap relative space-y-4 px-5 pb-5">
        <div className="-mt-7 flex items-end justify-between gap-3">
          <PageAvatar page={page} />
          <span className="pb-1 text-xs text-nm-muted">
            {count(page.followerCount ?? page.demoFollowers ?? 0)} followers
          </span>
        </div>
        <div className="space-y-2">
          <span className="text-xs font-medium text-nm-teal">
            {page.category}
          </span>
          <Heading>{page.name}</Heading>
          <p className="m-0 line-clamp-2 min-h-10 text-sm leading-relaxed text-nm-muted">
            {page.bio}
          </p>
        </div>
        <div className="flex gap-2 border-t border-nm-line pt-4">
          <Button className="flex-1" onClick={onOpen}>
            Visit page <Icon name="arrowRight" size={15} />
          </Button>
          <Button
            variant={page.following ? "secondary" : "primary"}
            disabled={busy}
            onClick={onFollow}
            aria-label={`${
              page.following ? "Unfollow" : "Follow"
            } ${page.name}`}
          >
            {page.following ? (
              <Icon name="check" size={16} />
            ) : (
              <Icon name="plus" size={16} />
            )}
            {page.following ? "Following" : "Follow"}
          </Button>
        </div>
      </div>
    </article>
  )
}
function FormFields({
  form,
  setForm,
  errors,
  section,
  onError,
}: {
  form: PageForm
  setForm: (form: PageForm) => void
  errors: Record<string, string>
  section: number
  onError: (message: string) => void
}) {
  const update = (key: keyof PageForm, value: unknown) =>
    setForm({ ...form, [key]: value })
  if (section === 0)
    return (
      <div className="space-y-5">
        <Field
          label="Page name"
          value={form.name}
          required
          maxLength={80}
          onChange={(value) =>
            setForm({
              ...form,
              name: value,
              slug:
                !form.slug ||
                form.slug ===
                  form.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "")
                  ? value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-|-$/g, "")
                      .slice(0, 40)
                  : form.slug,
            })
          }
          error={errors.name}
          hint="A name people will recognize."
        />
        <Field
          label="Category"
          value={form.category}
          required
          options={pageCategories}
          onChange={(value) => update("category", value)}
          error={errors.category}
        />
        <Field
          label="Username"
          value={form.slug}
          required
          maxLength={40}
          onChange={(value) => update("slug", value.toLowerCase())}
          error={errors.slug}
          hint={`nmellow / pages / ${form.slug || "your-page"}`}
        />
        <Field
          label="Bio"
          value={form.bio}
          required
          multiline
          maxLength={500}
          onChange={(value) => update("bio", value)}
          error={errors.bio}
          hint={`${form.bio.length}/500 · What makes your page worth following?`}
        />
      </div>
    )
  if (section === 1)
    return (
      <div className="space-y-6">
        <Upload
          label="Profile photo"
          value={form.photo}
          onChange={(value) => update("photo", value)}
          onError={onError}
        />
        <Upload
          label="Cover photo"
          value={form.cover}
          onChange={(value) => update("cover", value)}
          onError={onError}
        />
      </div>
    )
  return (
    <div className="space-y-5">
      <Field
        label="Website"
        value={form.website}
        type="url"
        onChange={(value) => update("website", value)}
        error={errors.website}
        hint="Use a complete https:// address."
      />
      <Field
        label="Contact email"
        value={form.contactEmail}
        type="email"
        onChange={(value) => update("contactEmail", value)}
        error={errors.contactEmail}
      />
      <Field
        label="Phone number"
        value={form.phone}
        type="tel"
        onChange={(value) => update("phone", value)}
        error={errors.phone}
      />
      <Field
        label="Location"
        value={form.location}
        onChange={(value) => update("location", value)}
        error={errors.location}
        hint="Contact details are visible on your page. All are optional."
      />
    </div>
  )
}
function CreatePage({
  onDone,
  onCancel,
  requireLogin,
}: {
  onDone: (page: PageRecord) => void
  onCancel: () => void
  requireLogin: () => void
}) {
  const [form, setForm] = useState<PageForm>({ ...initialForm })
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<PageRecord | null>(null)
  const [discard, setDiscard] = useState(false)
  const steps = ["The basics", "Make it yours", "Stay connected", "Review"]
  const next = () => {
    const all = validatePage(form)
    const keys =
      step === 0
        ? ["name", "slug", "category", "bio"]
        : step === 2
          ? ["website", "contactEmail", "phone", "location"]
          : []
    const current = Object.fromEntries(
      Object.entries(all).filter(([key]) => keys.includes(key)),
    )
    setErrors(current)
    setError("")
    if (!Object.keys(current).length) setStep((value) => value + 1)
  }
  if (created)
    return (
      <div className="nm-Page nm-single-page space-y-6 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-nm-mint text-nm-teal">
          <Icon name="check" size={30} />
        </span>
        <Heading level={1}>A new space for {created.name}.</Heading>
        <p className={muted}>
          Your page is live. Share your first update, invite your community, and
          make yourself at home.
        </p>
        <div className="flex justify-center">
          <PageAvatar page={created} large />
        </div>
        <Button variant="primary" onClick={() => onDone(created)}>
          Go to your page <Icon name="arrowRight" size={17} />
        </Button>
      </div>
    )
  return (
    <div className="nm-Page nm-form-layout flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <Heading level={1}>Create a page</Heading>
          <p className={muted}>A little space for something that matters.</p>
        </div>
        <Button
          variant="quiet"
          onClick={() =>
            form.name || form.bio ? setDiscard(true) : onCancel()
          }
        >
          Cancel
        </Button>
      </div>
      <ol className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-4">
        {steps.map((label, index) => (
          <li
            key={label}
            className={`flex items-center gap-2 border-t-2 pt-3 text-xs ${
              index <= step
                ? "border-nm-teal text-nm-teal"
                : "border-nm-line text-nm-muted"
            }`}
          >
            <span className="font-semibold">0{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {error && <Notice error>{error}</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <NmCard size="large" className={`${panel} space-y-6`}>
          <div className="space-y-2">
            <Heading>{steps[step]}</Heading>
            <p className={muted}>
              {
                [
                  "Start with the essentials. You can always change them later.",
                  "Bring your identity to life with a photo and a cover.",
                  "Give people a few ways to find you.",
                  "Everything look right? Your page will be publicly visible.",
                ][step]
              }
            </p>
          </div>
          {step < 3 ? (
            <FormFields
              form={form}
              setForm={setForm}
              errors={errors}
              section={step}
              onError={setError}
            />
          ) : (
            <div className="space-y-4">
              <Notice>
                Your page will be public and discoverable. You can adjust
                visibility, messaging, and access in Settings.
              </Notice>
              {[form.website, form.contactEmail, form.phone, form.location]
                .filter(Boolean)
                .map((item) => (
                  <p className={muted} key={item}>
                    {item}
                  </p>
                ))}
              <p className="text-xs text-nm-muted">
                You’ll be the page owner. No personal profile settings will
                change.
              </p>
            </div>
          )}
          <div className="flex justify-between gap-3 border-t border-nm-line pt-5">
            <Button
              disabled={step === 0 || busy}
              onClick={() => setStep((value) => value - 1)}
            >
              Back
            </Button>
            <Button
              variant="primary"
              size="lg"
              disabled={busy}
              onClick={
                step < 3
                  ? next
                  : async () => {
                      const found = validatePage(form)
                      setErrors(found)
                      if (Object.keys(found).length) {
                        setStep(0)
                        return
                      }
                      setBusy(true)
                      setError("")
                      try {
                        const result = await mutate<{ page: PageRecord }>({
                          action: "create",
                          data: toData(form),
                        })
                        setCreated(result.page)
                      } catch (caught) {
                        if (
                          caught instanceof ProfileRequestError &&
                          caught.status === 401
                        )
                          requireLogin()
                        setError(
                          caught instanceof Error
                            ? caught.message
                            : "Your page could not be created.",
                        )
                        if (caught instanceof ProfileRequestError)
                          setErrors(caught.fields)
                      } finally {
                        setBusy(false)
                      }
                    }
              }
            >
              {busy
                ? "Creating page…"
                : step === 3
                  ? "Create page"
                  : "Continue"}
              <Icon name={busy ? "spinner" : "arrowRight"} size={16} />
            </Button>
          </div>
        </NmCard>
        <aside className="lg:sticky lg:top-32">
          <PageCard
            page={{
              ...form,
              id: "preview",
              category: form.category || "Your category",
              name: form.name || "Your page name",
              bio:
                form.bio ||
                "Your story starts here. Tell people what your page is about.",
              followerCount: 0,
            }}
            onOpen={() => setStep(3)}
            onFollow={() =>
              setError(
                "This is a preview. People can follow once your page is live.",
              )
            }
            busy={busy}
          />
        </aside>
      </div>
      {discard && (
        <Dialog
          title="Discard this page draft?"
          description="Your page has not been created. Uploaded images remain in your media library."
          onClose={() => setDiscard(false)}
          footer={
            <>
              <Button onClick={() => setDiscard(false)}>Keep editing</Button>
              <Button variant="danger" onClick={onCancel}>
                Discard draft
              </Button>
            </>
          }
        >
          <p className={muted}>You can start again whenever you’re ready.</p>
        </Dialog>
      )}
    </div>
  )
}

export function PagesFeature({
  initialPages = [],
  initialPage,
  initialSlug,
  onSignIn,
}: {
  initialPages?: PageRecord[]
  initialPage?: PageRecord
  initialSlug?: string
  onSignIn?: () => void
}) {
  const router = useRouter()
  const [directory, setDirectory] = useState<Directory>({
    pages: initialPages,
    invitations: [],
    signedIn: false,
  })
  const [detail, setDetail] = useState<Detail | null>(
    initialPage
      ? {
          page: initialPage,
          posts: [],
          followers: [],
          members: [],
          messages: [],
          signedIn: false,
        }
      : null,
  )
  const [slug, setSlug] = useState<string | null>(
    initialSlug || new URLSearchParams(window.location.search).get("workspace") || null,
  )
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("All categories")
  const [listTab, setListTab] = useState("Discover")
  const [tab, setTab] = useState("Posts")
  const [mode, setMode] = useState("Page")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [loginDialog, setLoginDialog] = useState(false)
  const [messageOpen, setMessageOpen] = useState(false)
  const [message, setMessage] = useState("")
  const generation = useRef(0)
  const reload = useCallback(async () => {
    const ticket = ++generation.current
    setLoading(true)
    try {
      if (slug) {
        const result = await profileRequest<Detail>(
          `/api/pages?slug=${encodeURIComponent(slug)}`,
        )
        if (ticket === generation.current) setDetail(result)
      } else {
        const result = await profileRequest<Directory>("/api/pages")
        if (ticket === generation.current) {
          setDirectory(result)
          setDetail(null)
        }
      }
    } catch (caught) {
      if (ticket === generation.current) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Pages could not be loaded.",
        )
        if (slug) setDetail(null)
      }
    } finally {
      if (ticket === generation.current) setLoading(false)
    }
  }, [slug])
  useEffect(() => {
    setError("")
    void reload()
    return () => {
      generation.current++
    }
  }, [reload])
  useEffect(() => {
    const pop = () => {
      const match = window.location.pathname.match(/^\/pages\/([^/]+)$/)
      setSlug(match ? decodeURIComponent(match[1]) : new URLSearchParams(window.location.search).get("workspace"))
      setCreating(false)
      setMode("Page")
      setTab("Posts")
    }
    window.addEventListener("popstate", pop)
    return () => window.removeEventListener("popstate", pop)
  }, [])
  const open = (page?: PageRecord) => {
    setSlug(page?.slug || null)
    setCreating(false)
    setTab("Posts")
    setMode("Page")
    setError("")
    setNotice("")
    updateAppUrl(page ? pageAddress(page) : "/pages")
    window.scrollTo({ top: 0, behavior: "instant" })
  }
  const run = async (body: Record<string, unknown>, success: string) => {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await mutate(body)
      setNotice(success)
      await reload()
      router.refresh()
      return true
    } catch (caught) {
      if (caught instanceof ProfileRequestError && caught.status === 401)
        setLoginDialog(true)
      setError(
        caught instanceof Error
          ? caught.message
          : "That action could not be completed.",
      )
      return false
    } finally {
      setBusy(false)
    }
  }
  const signedIn = detail?.signedIn || directory.signedIn
  const beginCreate = () =>
    signedIn ? setCreating(true) : setLoginDialog(true)
  const share = async (page: PageRecord) => {
    try {
      const url = `${window.location.origin}${pageAddress(page)}`
      if (navigator.share)
        await navigator.share({ title: page.name, text: page.bio, url })
      else {
        await navigator.clipboard.writeText(url)
        setNotice("Page link copied. Ready to share.")
      }
    } catch (caught) {
      if (!(caught instanceof DOMException && caught.name === "AbortError"))
        setError(
          "The link could not be copied. Copy this page’s address from your browser.",
        )
    }
  }
  const page = detail?.page
  const visiblePages = directory.pages.filter(
    (page) =>
      (listTab === "Discover"
        ? page.visibility === "public"
        : listTab === "Following"
          ? page.following
          : page.role) &&
      (category === "All categories" || page.category === category) &&
      `${page.name} ${page.slug} ${page.bio} ${page.category}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  return (
    <section className="nm-pages nm-Page w-full space-y-6">
      {creating ? (
        <CreatePage
          onCancel={() => setCreating(false)}
          onDone={(created) => {
            open(created)
            setNotice("Your page is live.")
          }}
          requireLogin={() => setLoginDialog(true)}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              {slug ? (
                <Button
                  variant="quiet"
                  className="!min-h-0 !p-0"
                  onClick={() => open()}
                >
                  <Icon name="arrowLeft" size={15} />
                  Back to Pages
                </Button>
              ) : (
                <>
                  <Heading level={1}>Pages</Heading>
                  <p className={muted}>
                    People, places, and ideas worth keeping close.
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {page?.role && (
                <Button
                  onClick={() => {
                    setMode(mode === "Page" ? "Manage" : "Page")
                    setError("")
                  }}
                >
                  <Icon name={mode === "Page" ? "settings" : "eye"} size={16} />
                  {mode === "Page" ? "Manage page" : "View as visitor"}
                </Button>
              )}
              <Button variant="primary" disabled={loading} onClick={beginCreate}>
                <Icon name="plus" size={17} />
                Create page
              </Button>
            </div>
          </div>
          {notice && <Notice>{notice}</Notice>}
          {error && (
            <Notice error>
              {error}{" "}
              <Button
                variant="quiet"
                onClick={() => {
                  setError("")
                  void reload()
                }}
              >
                Try again
              </Button>
            </Notice>
          )}
          {loading && (
            <div
              role="status"
              className="flex items-center gap-2 text-xs text-nm-muted"
            >
              <Icon name="spinner" size={14} className="button-spinner" />
              {page || directory.pages.length
                ? "Updating pages…"
                : "Finding your next connection…"}
            </div>
          )}
          {!slug ? (
            <>
              <Tabs
                items={["Discover", "Following", "Your Pages"]}
                value={listTab}
                onChange={setListTab}
                label="Page discovery"
              />
              {directory.invitations.length > 0 && (
                <div className={`${panel} space-y-4`}>
                  <Heading>Invitations to collaborate</Heading>
                  {directory.invitations.map((invite) => (
                    <div
                      key={invite.id}
                      className="flex flex-wrap items-center justify-between gap-3"
                    >
                      <p className={muted}>
                        {invite.page && typeof invite.page === "object"
                          ? invite.page.name
                          : "A page"}{" "}
                        · {invite.role}
                      </p>
                      <Button
                        disabled={busy}
                        onClick={() =>
                          run(
                            { action: "accept-invite", memberId: invite.id },
                            "Invitation accepted. Find this page under Your Pages.",
                          )
                        }
                      >
                        Accept invitation
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 basis-60">
                  <SearchBox
                    value={query}
                    onChange={setQuery}
                    label="Search pages"
                    placeholder="Search pages, interests, or places"
                    options={directory.pages.map((page) => ({
                      id: page.id,
                      label: page.name,
                      description: page.category,
                      onSelect: () => open(page),
                    }))}
                  />
                </div>
                <div className="w-full sm:w-56">
                  <Field
                    label="Filter pages by category"
                    inline
                    value={category}
                    onChange={setCategory}
                    options={["All categories", ...new Set([
                      ...pageCategories,
                      ...directory.pages.map((page) => page.category),
                    ])]}
                  />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <Heading>
                  {listTab === "Discover"
                    ? "Find your kind of page"
                    : listTab === "Following"
                      ? "A little closer to what you love"
                      : "The spaces you look after"}
                </Heading>
                <span className="shrink-0 text-xs text-nm-muted">
                  {visiblePages.length}{" "}
                  {visiblePages.length === 1 ? "page" : "pages"}
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visiblePages.map((record) => (
                  <PageCard
                    key={record.id}
                    page={record}
                    onOpen={() => open(record)}
                    busy={busy || loading}
                    onFollow={() =>
                      run(
                        {
                          action: "follow",
                          id: record.id,
                          following: !record.following,
                        },
                        record.following
                          ? "Page unfollowed."
                          : "Page followed. You’ll find it in Following.",
                      )
                    }
                  />
                ))}
                {!loading && !visiblePages.length && (
                  <Empty
                    title={
                      query
                        ? "No pages found"
                        : listTab === "Your Pages"
                          ? "Your next idea starts here"
                          : "A little room to discover"
                    }
                    description={
                      query
                        ? "Try another name or browse a different category."
                        : listTab === "Your Pages"
                          ? "Create a page for your business, project, or community."
                          : "Follow a page to keep it close, or explore a different category."
                    }
                    action={
                      <Button
                        onClick={() => {
                          if (listTab === "Your Pages") beginCreate()
                          else {
                            setQuery("")
                            setCategory("All categories")
                            setListTab("Discover")
                          }
                        }}
                      >
                        {listTab === "Your Pages"
                          ? "Create your first page"
                          : "Explore pages"}
                      </Button>
                    }
                  />
                )}
              </div>
            </>
          ) : page && detail ? (
            mode === "Manage" && page.role ? (
              <PageManagement
                detail={detail}
                busy={busy}
                run={run}
                onUpdated={(updated) => {
                  setDetail({ ...detail, page: { ...page, ...updated } })
                  setSlug(updated.slug)
                  setNotice("Page settings saved.")
                  updateAppUrl(pageAddress(updated), { replace: true })
                  router.refresh()
                }}
                onError={setError}
                onShare={() => share(page)}
              />
            ) : (
              <>
                <article className="overflow-hidden rounded-nm-lg border border-nm-line bg-nm-surface">
                  <Cover page={page} large />
                  <div className="space-y-5 px-5 pb-5 sm:px-7 sm:pb-6">
                    <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
                      <PageAvatar page={page} large />
                      <div className="flex flex-wrap gap-2 pt-3">
                        <Button
                          disabled={busy || loading}
                          variant={page.following ? "secondary" : "primary"}
                          onClick={() =>
                            run(
                              {
                                action: "follow",
                                id: page.id,
                                following: !page.following,
                              },
                              page.following
                                ? "Page unfollowed."
                                : `You’re now following ${page.name}.`,
                            )
                          }
                        >
                          <Icon
                            name={page.following ? "check" : "plus"}
                            size={16}
                          />
                          {page.following ? "Following" : "Follow"}
                        </Button>
                        {page.messaging && (
                          <Button
                            onClick={() =>
                              signedIn
                                ? setMessageOpen(true)
                                : setLoginDialog(true)
                            }
                          >
                            <Icon name="message" size={16} />
                            Message
                          </Button>
                        )}
                        <Button
                          onClick={() => share(page)}
                          aria-label="Share page"
                        >
                          <Icon name="share" size={17} />
                          <span className="hidden sm:inline">Share</span>
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Heading level={1}>{page.name}</Heading>
                        {page.visibility !== "public" && (
                          <span className="rounded-nm-sm bg-nm-soft px-2 py-1 text-xs text-nm-muted">
                            {page.visibility}
                          </span>
                        )}
                      </div>
                      <p className="m-0 text-sm text-nm-teal">
                        {page.category}{" "}
                        <span className="text-nm-muted">· @{page.slug}</span>
                      </p>
                      <p className="m-0 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-nm-body">
                        {page.bio}
                      </p>
                      <p className="m-0 flex flex-wrap gap-4 text-xs text-nm-muted">
                        <span>
                          {count(page.followerCount ?? page.demoFollowers ?? 0)}{" "}
                          followers
                        </span>
                        {page.location && <span>{page.location}</span>}
                      </p>
                    </div>
                  </div>
                  <div className="px-5 sm:px-7">
                    <Tabs
                      items={[
                        "Posts",
                        "About",
                        "Photos",
                        ...(page.followersVisible ? ["Followers"] : []),
                      ]}
                      value={tab}
                      onChange={setTab}
                      label="Page profile"
                    />
                  </div>
                </article>
                {tab === "Posts" && (
                  <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
                    <div className="min-w-0 space-y-4">
                      {detail.posts
                        .filter((post) => post.status === "published")
                        .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
                        .map((post) => (
                          <PagePostCard
                            key={post.id}
                            post={post}
                            page={page}
                            onShare={() => share(page)}
                          />
                        ))}
                      {!detail.posts.some(
                        (post) => post.status === "published",
                      ) && (
                        <Empty
                          title="The first chapter is still to come"
                          description="Follow this page and check back for its first update."
                        />
                      )}
                    </div>
                    <aside className={`${panel} space-y-4`}>
                      <Heading>Good to know</Heading>
                      <p className={muted}>{page.bio}</p>
                      {page.website && (
                        <External href={page.website}>
                          Visit website <Icon name="arrowRight" size={14} />
                        </External>
                      )}
                      {page.contactEmail && (
                        <External href={`mailto:${page.contactEmail}`}>
                          {page.contactEmail}
                        </External>
                      )}
                      <Button variant="quiet" onClick={() => setTab("About")}>
                        More about {page.name}
                      </Button>
                    </aside>
                  </div>
                )}
                {tab === "About" && <AboutPage page={page} />}
                {tab === "Photos" && (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    {[
                      page.cover,
                      page.photo,
                      ...detail.posts
                        .filter((post) => post.status === "published")
                        .map((post) => post.image),
                    ]
                      .map(image)
                      .filter((img): img is PageImage => !!img)
                      .filter(
                        (img, index, all) =>
                          all.findIndex((other) => other.id === img.id) ===
                          index,
                      )
                      .map((img) => (
                        <Photo key={img.id} image={img} />
                      ))}
                    {![
                      page.cover,
                      page.photo,
                      ...detail.posts.map((post) => post.image),
                    ].some(image) && (
                      <Empty
                        title="No photos yet"
                        description="Photos from this page will appear here."
                      />
                    )}
                  </div>
                )}
                {tab === "Followers" && <Followers detail={detail} />}
              </>
            )
          ) : (
            !loading &&
            !error && (
              <Empty
                title="Page not found"
                description="This page may be private or no longer available."
                action={<Button onClick={() => open()}>Explore pages</Button>}
              />
            )
          )}
        </>
      )}
      {loginDialog && (
        <Dialog
          title="Make yourself at home"
          description="Sign in with your nmellow account to follow, message, or create a page. You can keep browsing without signing in."
          onClose={() => setLoginDialog(false)}
          footer={
            <>
              <Button onClick={() => setLoginDialog(false)}>
                Keep browsing
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  window.sessionStorage.setItem(
                    "nmellow:return-to-pages",
                    window.location.pathname,
                  )
                  if (onSignIn) onSignIn()
                  else updateAppUrl("/")
                }}
              >
                Sign in
              </Button>
            </>
          }
        >
          <p className={muted}>
            Your personal profile and page permissions stay separate.
          </p>
        </Dialog>
      )}
      {messageOpen && page && (
        <Dialog
          title={`Message ${page.name}`}
          description="Only the page team can read this message."
          onClose={() => setMessageOpen(false)}
          footer={
            <>
              <Button onClick={() => setMessageOpen(false)}>Cancel</Button>
              <Button
                variant="primary"
                disabled={busy || !message.trim()}
                onClick={async () => {
                  if (
                    await run(
                      { action: "message", id: page.id, text: message },
                      "Your message has been sent to the page team.",
                    )
                  ) {
                    setMessage("")
                    setMessageOpen(false)
                  }
                }}
              >
                {busy ? "Sending…" : "Send message"}
              </Button>
            </>
          }
        >
          <Field
            label="Your message"
            multiline
            value={message}
            onChange={setMessage}
            maxLength={2000}
          />
          {error && <Notice error>{error}</Notice>}
        </Dialog>
      )}
    </section>
  )
}
function External({ href, children }: {
  href: string
  children: ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-2 break-all text-sm font-medium text-nm-teal underline-offset-4 hover:underline"
    >
      {children}
    </a>
  )
}
function Photo({ image }: { image: PageImage }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        className="!block aspect-square overflow-hidden !p-0"
        onClick={() => setOpen(true)}
        aria-label={`Open ${image.alt || "page photo"}`}
      >
        <AssetImage
          src={image.url}
          alt={image.alt || "Page photo"}
          className="h-full w-full object-cover"
        />
      </Button>
      {open && (
        <Dialog
          title={image.alt || "Page photo"}
          onClose={() => setOpen(false)}
          wide
        >
          <AssetImage
            src={image.url}
            alt={image.alt || "Page photo"}
            className="h-auto w-full rounded-nm-md"
          />
        </Dialog>
      )}
    </>
  )
}
function PagePostCard({
  post,
  page,
  onShare,
}: {
  post: PagePost
  page: PageRecord
  onShare: () => void
}) {
  return (
    <article className={`${panel} space-y-4`}>
      {post.pinned && <p className="m-0 text-xs text-nm-teal">Pinned update</p>}
      <header className="flex items-center gap-3">
        <PageAvatar page={page} />
        <div>
          <Heading level={3}>{page.name}</Heading>
          <time className="text-xs text-nm-muted" dateTime={post.createdAt}>
            {new Date(post.createdAt).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        </div>
      </header>
      <p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">
        {post.text}
      </p>
      {image(post.image) && (
        <AssetImage
          src={post.image!.url}
          alt={post.image!.alt || "Page update"}
          className="max-h-96 w-full rounded-nm-md object-cover"
        />
      )}
      <footer className="flex items-center justify-between border-t border-nm-line pt-3">
        <span className="text-xs text-nm-muted">
          An update from {page.name}
        </span>
        <Button variant="quiet" onClick={onShare}>
          <Icon name="share" size={16} />
          Share
        </Button>
      </footer>
    </article>
  )
}
function AboutPage({ page }: { page: PageRecord }) {
  return (
    <NmCard size="large" className={`${panel} space-y-6`}>
      <Heading>About {page.name}</Heading>
      <p className="m-0 max-w-3xl whitespace-pre-wrap text-sm leading-relaxed text-nm-body">
        {page.bio}
      </p>
      <dl className="m-0 grid gap-6 sm:grid-cols-2">
        {[
          ["Category", page.category],
          ["Location", page.location],
          ["Website", page.website],
          ["Contact email", page.contactEmail],
          ["Phone", page.phone],
          ["Username", `@${page.slug}`],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="mb-2 text-xs font-medium text-nm-muted">
                {label}
              </dt>
              <dd className="m-0 break-words text-sm text-nm-ink">
                {label === "Website" ? (
                  <External href={value!}>{value}</External>
                ) : label === "Contact email" ? (
                  <External href={`mailto:${value}`}>{value}</External>
                ) : label === "Phone" ? (
                  <External href={`tel:${value}`}>{value}</External>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
      </dl>
    </NmCard>
  )
}
function Followers({ detail }: { detail: Detail }) {
  return (
    <NmCard size="large" className={`${panel} space-y-5`}>
      <Heading>
        {count(detail.page.followerCount ?? detail.page.demoFollowers ?? 0)}{" "}
        people, one shared interest.
      </Heading>
      {!!detail.page.demoFollowers && (
        <p className={muted}>
          Includes {count(detail.page.demoFollowers)} illustrative followers on
          this demo page. Real followers who join here are listed below.
        </p>
      )}
      {detail.followers.map((follower) => (
        <div
          key={follower.id}
          className="flex items-center gap-3 border-b border-nm-line pb-3"
        >
          <MiniProfileIcon entityType="user" size="context" className="flex h-10 w-10 items-center justify-center rounded-full bg-nm-mint text-sm text-nm-teal">
            {follower.displayName?.[0] || "N"}
          </MiniProfileIcon>
          <div>
            <Heading level={3}>
              {follower.displayName || "nmellow member"}
            </Heading>
            <span className="text-xs text-nm-muted">
              Following since{" "}
              {new Date(follower.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      ))}
      {!detail.followers.length && (
        <p className={muted}>
          New followers will appear here. No private contact details are shared.
        </p>
      )}
    </NmCard>
  )
}
type Run = (body: Record<string, unknown>, success: string) => Promise<boolean>
function PageManagement({
  detail,
  busy,
  run,
  onUpdated,
  onError,
  onShare,
}: {
  detail: Detail
  busy: boolean
  run: Run
  onUpdated: (page: PageRecord) => void
  onError: (message: string) => void
  onShare: () => void
}) {
  const { page, posts, messages, members } = detail
  const [section, setSection] = useState("Overview")
  const [status, setStatus] = useState("All")
  const [composer, setComposer] = useState(false)
  const [editing, setEditing] = useState<PagePost | null>(null)
  const [text, setText] = useState("")
  const [postImage, setPostImage] = useState<PageImage | null>(null)
  const [postStatus, setPostStatus] = useState("published")
  const [form, setForm] = useState<PageForm>(() => toForm(page))
  const [settingsTab, setSettingsTab] = useState("General")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState("editor")
  const [removeMember, setRemoveMember] = useState<PageMember | null>(null)
  const [postError, setPostError] = useState("")
  useEffect(() => {
    setForm(toForm(page))
  }, [page])
  const canEdit = ["owner", "admin", "editor"].includes(page.role || "")
  const canSettings = ["owner", "admin"].includes(page.role || "")
  const canInbox = ["owner", "admin", "moderator"].includes(page.role || "")
  const update = (key: keyof PageForm, value: unknown) =>
    setForm((current) => ({ ...current, [key]: value }))
  const startPost = (post?: PagePost) => {
    setEditing(post || null)
    setText(post?.text || "")
    setPostImage(image(post?.image))
    setPostStatus(post?.status || "published")
    setPostError("")
    setComposer(true)
  }
  const filtered = posts.filter(
    (post) => status === "All" || post.status === status.toLowerCase(),
  )
  const save = async () => {
    const found = validatePage(form)
    setErrors(found)
    if (Object.keys(found).length) {
      setSettingsTab("General")
      onError("Check the highlighted page information.")
      return
    }
    setSaving(true)
    try {
      const data: Record<string, unknown> = toData(form)
      if (!canSettings)
        for (const key of [
          "visibility",
          "messaging",
          "followersVisible",
          "notifications",
          "moderationWords",
        ])
          delete data[key]
      const result = await mutate<{ page: PageRecord }>({
        action: "edit",
        id: page.id,
        data,
      })
      onUpdated(result.page)
    } catch (caught) {
      onError(
        caught instanceof Error
          ? caught.message
          : "Settings could not be saved.",
      )
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="space-y-6">
      <NmCard size="large"
        className={`${panel} flex flex-wrap items-center justify-between gap-4`}
      >
        <div className="flex items-center gap-4">
          <PageAvatar page={page} />
          <div className="space-y-1">
            <Heading>{page.name}</Heading>
            <p className="m-0 text-xs capitalize text-nm-muted">
              {page.role} workspace · @{page.slug}
            </p>
          </div>
        </div>
        {canEdit && (
          <Button variant="primary" onClick={() => startPost()}>
            <Icon name="plus" size={17} />
            Create post
          </Button>
        )}
      </NmCard>
      <Tabs
        items={[
          "Overview",
          "Content",
          "Followers",
          ...(canInbox ? ["Inbox"] : []),
          ...(canEdit ? ["Settings"] : []),
        ]}
        value={section}
        onChange={setSection}
        label="Page management"
      />
      {section === "Overview" && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Followers", count(page.followerCount)],
              [
                "Published posts",
                posts.filter((post) => post.status === "published").length,
              ],
              [
                "Drafts",
                posts.filter((post) => post.status === "draft").length,
              ],
              [
                "New followers · 7 days",
                detail.followers.filter(
                  (follower) =>
                    Date.now() - new Date(follower.createdAt).getTime() <
                    7 * 86400000,
                ).length,
              ],
            ].map(([label, value]) => (
              <article key={label} className={`${panel} space-y-3`}>
                <span className="text-xs text-nm-muted">{label}</span>
                <Heading level={1}>{value}</Heading>
              </article>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <NmCard size="large" className={`${panel} space-y-4`}>
              <Heading>A thoughtful page grows one update at a time.</Heading>
              <p className={muted}>
                Share a behind-the-scenes moment, a useful idea, or something
                your community can be part of.
              </p>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <Button onClick={() => startPost()}>Write an update</Button>
                )}
                <Button onClick={onShare}>Share your page</Button>
              </div>
            </NmCard>
            <NmCard size="large" className={`${panel} space-y-4`}>
              <Heading>At a glance</Heading>
              <p className={muted}>
                Visibility:{" "}
                <strong className="capitalize text-nm-ink">
                  {page.visibility}
                </strong>
              </p>
              <p className={muted}>
                Messaging:{" "}
                {page.messaging ? "Open to signed-in visitors" : "Off"}
              </p>
              {canInbox && (
                <p className={muted}>
                  {page.notifications
                    ? `${messages.filter((message) => !message.read).length} unread page messages`
                    : "Message notification badges are muted"}
                </p>
              )}
              <p className="m-0 text-xs leading-relaxed text-nm-muted">
                Insights use activity recorded on nmellow. Demo follower
                baselines are labeled; reach and impressions are not estimated.
              </p>
            </NmCard>
          </div>
        </>
      )}
      {section === "Content" && (
        <div className="space-y-4">
          <Tabs
            items={["All", "Published", "Draft", "Archived"]}
            value={status}
            onChange={setStatus}
            label="Content status"
          />
          {filtered.map((post) => (
            <article key={post.id} className={`${panel} space-y-4`}>
              <div className="flex items-center justify-between gap-4">
                <span className="rounded-nm-sm bg-nm-soft px-2 py-1 text-xs capitalize text-nm-teal">
                  {post.status}
                  {post.pinned ? " · Pinned" : ""}
                </span>
                <time className="text-xs text-nm-muted">
                  {new Date(post.createdAt).toLocaleDateString()}
                </time>
              </div>
              <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-nm-body">
                {post.text}
              </p>
              {image(post.image) && (
                <AssetImage
                  src={post.image!.url}
                  alt={post.image!.alt || "Post image"}
                  className="max-h-64 w-full rounded-nm-md object-cover"
                />
              )}
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <Button disabled={busy} onClick={() => startPost(post)}>
                    Edit
                  </Button>
                )}
                {post.status !== "published" && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(
                        {
                          action: "edit-post",
                          id: page.id,
                          postId: post.id,
                          status: "published",
                        },
                        "Post published.",
                      )
                    }
                  >
                    Publish
                  </Button>
                )}
                {canEdit && post.status === "published" && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(
                        {
                          action: "edit-post",
                          id: page.id,
                          postId: post.id,
                          pinned: !post.pinned,
                        },
                        post.pinned ? "Post unpinned." : "Post pinned.",
                      )
                    }
                  >
                    {post.pinned ? "Unpin" : "Pin post"}
                  </Button>
                )}
                {post.status !== "archived" && (
                  <Button
                    variant="quiet"
                    disabled={busy}
                    onClick={() =>
                      run(
                        {
                          action: "edit-post",
                          id: page.id,
                          postId: post.id,
                          status: "archived",
                        },
                        "Post archived. You can restore it from Archived.",
                      )
                    }
                  >
                    Archive
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!filtered.length && (
            <Empty
              title="A little room for your next idea"
              description="Create a post, save a draft, or change the content filter."
              action={
                canEdit && (
                  <Button onClick={() => startPost()}>Create post</Button>
                )
              }
            />
          )}
        </div>
      )}
      {section === "Followers" && <Followers detail={detail} />}
      {section === "Inbox" && (
        <NmCard size="large" className={`${panel} space-y-5`}>
          <Heading>Page messages</Heading>
          {messages.map((message) => (
            <article
              className="space-y-3 border-b border-nm-line pb-5"
              key={message.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Heading level={3}>{message.senderName}</Heading>
                <span className="text-xs text-nm-muted">
                  {new Date(message.createdAt).toLocaleDateString()} ·{" "}
                  {message.read ? "Read" : "Unread"}
                </span>
              </div>
              <p className="m-0 whitespace-pre-wrap text-sm text-nm-body">
                {message.text}
              </p>
              {!message.read && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    run(
                      {
                        action: "read-message",
                        id: page.id,
                        messageId: message.id,
                      },
                      "Message marked as read.",
                    )
                  }
                >
                  Mark as read
                </Button>
              )}
            </article>
          ))}
          {!messages.length && (
            <Empty
              title="All quiet, in a good way"
              description={
                page.messaging
                  ? "Messages from your visitors will appear here."
                  : "Messaging is off. Turn it on in Settings to hear from visitors."
              }
            />
          )}
        </NmCard>
      )}
      {section === "Settings" && (
        <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <nav
            className="flex gap-1 overflow-x-auto lg:flex-col"
            aria-label="Page settings"
          >
            {[
              "General",
              ...(canSettings
                ? [
                    "Privacy & visibility",
                    "Notifications",
                    "Messaging",
                    "Moderation",
                  ]
                : []),
              ...(page.role === "owner" ? ["Page access"] : []),
            ].map((item) => (
              <Button
                key={item}
                variant={settingsTab === item ? "secondary" : "quiet"}
                className="!justify-start whitespace-nowrap"
                onClick={() => setSettingsTab(item)}
              >
                {item}
              </Button>
            ))}
          </nav>
          <NmCard size="large" className={`${panel} space-y-6`}>
            <Heading>{settingsTab}</Heading>
            {settingsTab === "General" && (
              <>
                <FormFields
                  form={form}
                  setForm={setForm}
                  errors={errors}
                  section={0}
                  onError={onError}
                />
                <FormFields
                  form={form}
                  setForm={setForm}
                  errors={errors}
                  section={1}
                  onError={onError}
                />
                <FormFields
                  form={form}
                  setForm={setForm}
                  errors={errors}
                  section={2}
                  onError={onError}
                />
              </>
            )}
            {settingsTab === "Privacy & visibility" && (
              <>
                <Field
                  label="Page visibility"
                  value={form.visibility}
                  options={["public", "unlisted", "private"]}
                  onChange={(value) => update("visibility", value)}
                  hint="Public: discoverable by everyone. Unlisted: only accessible by its link. Private: only the page team can view it."
                />
                <Toggle
                  title="Show follower list"
                  description="Allow visitors to see the names of people following this page. The follower count stays visible."
                  checked={form.followersVisible}
                  onChange={(value) => update("followersVisible", value)}
                />
              </>
            )}
            {settingsTab === "Notifications" && (
              <Toggle
                title="Message notifications"
                description="Show unread-message counts in your page overview. Turning this off mutes those badges; messages are still saved in Inbox."
                checked={form.notifications}
                onChange={(value) => update("notifications", value)}
              />
            )}
            {settingsTab === "Messaging" && (
              <Toggle
                title="Let people message your page"
                description="Signed-in visitors can send private messages to your page team. Turning this off removes the Message action and blocks new messages."
                checked={form.messaging}
                onChange={(value) => update("messaging", value)}
              />
            )}
            {settingsTab === "Moderation" && (
              <>
                <Field
                  label="Filtered words"
                  value={form.moderationWords}
                  multiline
                  onChange={(value) => update("moderationWords", value)}
                  maxLength={1000}
                  hint="Separate words with commas. New messages containing these words will be rejected."
                />
                <Notice>
                  Owners, admins, and moderators can archive unsuitable posts
                  from Content. Archived content is hidden from visitors and can
                  be restored.
                </Notice>
              </>
            )}
            {settingsTab === "Page access" ? (
              <>
                <p className={muted}>
                  You are the owner. Invite an existing or future nmellow
                  account by email; they must accept from Pages before access is
                  granted. Ownership cannot be transferred here.
                </p>
                <Field
                  label="Account email"
                  value={email}
                  onChange={setEmail}
                  type="email"
                />
                <Field
                  label="Access role"
                  value={role}
                  options={["admin", "editor", "moderator"]}
                  onChange={setRole}
                  hint="Admin: page, content, settings and inbox. Editor: page information and posts. Moderator: content moderation and inbox."
                />
                <Button
                  disabled={busy || !email.trim()}
                  onClick={async () => {
                    if (
                      await run(
                        { action: "invite", id: page.id, email, role },
                        "Invitation created. It will appear in their Pages area when they sign in.",
                      )
                    )
                      setEmail("")
                  }}
                >
                  Invite to page
                </Button>
                <div className="space-y-5">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="space-y-3 border-t border-nm-line pt-4"
                    >
                      <p className="m-0 break-all text-sm text-nm-ink">
                        {member.email}{" "}
                        <span className="text-xs text-nm-muted">
                          · {member.status}
                        </span>
                      </p>
                      <div className="flex flex-wrap items-end gap-2">
                        <Field
                          label={`Role for ${member.email}`}
                          value={member.role}
                          options={["admin", "editor", "moderator"]}
                          onChange={(value) => {
                            void run(
                              {
                                action: "update-member",
                                id: page.id,
                                memberId: member.id,
                                role: value,
                              },
                              "Page access updated.",
                            )
                          }}
                        />
                        <Button
                          variant="danger"
                          disabled={busy}
                          onClick={() => setRemoveMember(member)}
                        >
                          Remove access
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex justify-end border-t border-nm-line pt-5">
                <Button
                  variant="primary"
                  disabled={saving || busy}
                  onClick={save}
                >
                  {saving ? "Saving…" : "Save changes"}
                </Button>
              </div>
            )}
          </NmCard>
        </div>
      )}
      {composer && (
        <Dialog
          title={editing ? "Edit page post" : "Create a page post"}
          description={`Posting as ${page.name}.`}
          onClose={() => {
            if (!saving) setComposer(false)
          }}
          wide
          footer={
            <>
              <Button disabled={saving} onClick={() => setComposer(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={saving || !text.trim()}
                onClick={async () => {
                  setSaving(true)
                  setPostError("")
                  const success = await run(
                    {
                      action: editing ? "edit-post" : "post",
                      id: page.id,
                      ...(editing ? { postId: editing.id } : {}),
                      text,
                      image: postImage?.id || null,
                      status: postStatus,
                    },
                    postStatus === "draft" ? "Draft saved." : "Post published.",
                  )
                  setSaving(false)
                  if (success) setComposer(false)
                  else
                    setPostError(
                      "Your post was not saved. Check your connection and page access, then try again.",
                    )
                }}
              >
                {saving
                  ? "Saving…"
                  : postStatus === "draft"
                    ? "Save draft"
                    : "Publish post"}
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            {postError && <Notice error>{postError}</Notice>}
            <Field
              label="Your update"
              value={text}
              onChange={setText}
              multiline
              maxLength={5000}
              hint={`${text.length}/5000`}
            />
            <Upload
              label="Post photo"
              value={postImage}
              onChange={setPostImage}
              onError={setPostError}
            />
            <Field
              label="Post status"
              value={postStatus}
              options={["published", "draft"]}
              onChange={setPostStatus}
            />
          </div>
        </Dialog>
      )}
      {removeMember && (
        <Dialog
          title="Remove page access?"
          description={`${removeMember.email} will no longer be able to manage this page.`}
          onClose={() => setRemoveMember(null)}
          footer={
            <>
              <Button onClick={() => setRemoveMember(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  if (
                    await run(
                      {
                        action: "remove-member",
                        id: page.id,
                        memberId: removeMember.id,
                      },
                      "Page access removed.",
                    )
                  )
                    setRemoveMember(null)
                }}
              >
                Remove access
              </Button>
            </>
          }
        >
          <p className={muted}>
            Their personal profile and posts are not deleted.
          </p>
        </Dialog>
      )}
    </div>
  )
}
