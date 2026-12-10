"use client"

import { NmCard } from '@/nmellow/design-system/nm-Layout'
import { MiniProfileIcon } from '@/nmellow/MiniProfileIcon'
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { AssetImage } from "@/nmellow/AssetImage"
import { updateAppUrl } from "@/nmellow/navigation"
import { CommunityReads, CommunityReadCancelled } from "./requests"
import { Icon } from "@/nmellow/icons"
import { profileRequest, ProfileRequestError } from "@/profile/client"
import { Button, Dialog, Empty, Field, Heading, Notice, Tabs, Toggle } from "@/page-feature/ui"
import {
  communityCategories, communityDefaults, communityStepErrors, communitySteps, validateCommunity,
  type Community, type CommunityDetail, type CommunityForm,
} from "./model"
import type { PageImage } from "@/page-feature/model"

const panel = "nm-panel min-w-0 rounded-nm-lg border border-nm-line bg-nm-surface p-5 sm:p-6"
const muted = "m-0 text-sm leading-relaxed text-nm-muted"
const newForm = (): CommunityForm => ({ ...communityDefaults, photo: null, cover: null })
const toData = (form: CommunityForm) => ({
  ...Object.fromEntries(Object.keys(communityDefaults).map(key => [key, form[key as keyof CommunityForm]])),
  photo: form.photo?.id || null, cover: form.cover?.id || null,
})
const fromCommunity = (community: Community): CommunityForm => ({
  ...newForm(), ...Object.fromEntries(Object.keys(communityDefaults).map(key => [key, community[key as keyof Community]])),
  photo: community.photo, cover: community.cover,
})
async function mutate<T = { success: boolean }>(body: Record<string, unknown>) {
  return profileRequest<T>("/api/communities", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  })
}
export type CommunityDirectoryProps = {
  remoteCommunities: Community[]
  onCreate: () => void
  onOpen: (community: Community, tab?: string) => void
  onMembership: (community: Community) => void
  busy: boolean
}
function CommunityPreview({ form, ownerName = "You", memberCount = 1 }: {
  form: CommunityForm; ownerName?: string; memberCount?: number
}) {
  return <article className="nm-community-card overflow-hidden rounded-nm-lg border border-nm-line bg-nm-surface">
    <div className="relative flex aspect-[3/1] items-center justify-center overflow-hidden bg-nm-soft text-nm-teal">
      {form.cover ? <AssetImage src={form.cover.url} alt={`${form.name || "Community"} cover`} className="h-full w-full object-cover" sizes="(max-width: 900px) 100vw, 800px" />
        : <Icon name="communities" size={36} />}
    </div>
    <div className="nm-card-body space-y-4 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <MiniProfileIcon entityType="community" size="xl" className="flex shrink-0 items-center justify-center overflow-hidden border border-nm-line bg-nm-mint font-nm-display text-xl font-semibold text-nm-teal">
          {form.photo ? <AssetImage src={form.photo.url} alt={`${form.name || "Community"} profile`} className="h-full w-full object-cover" width={128} height={128} />
            : form.name.split(" ").filter(Boolean).map(word => word[0]).slice(0, 2).join("") || <Icon name="communities" size={24} />}
        </MiniProfileIcon>
        <div className="min-w-0 space-y-1 break-words">
          <p className="m-0 text-xs font-semibold text-nm-teal">{form.category || "Your community’s topic"}</p>
          <Heading>{form.name || "Your community name"}</Heading>
          <p className="m-0 break-all text-xs text-nm-muted">@{form.slug || "your-community"}</p>
        </div>
      </div>
      <p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">{form.description || "A space for shared ideas, thoughtful conversations, and a little more belonging."}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-nm-line pt-4 text-xs text-nm-muted">
        <span className="inline-flex items-center gap-1.5"><Icon name={form.privacy === "private" ? "lock" : "globe"} size={14} />{form.privacy === "private" ? "Private community" : "Public community"}</span>
        <span>{memberCount} {memberCount === 1 ? "member" : "members"}</span>
        <span>Created by {ownerName}</span>
      </div>
    </div>
  </article>
}
function ImageUpload({ label, value, onChange, onBusy, onError }: {
  label: string; value: PageImage | null; onChange: (image: PageImage | null) => void
  onBusy: (busy: boolean) => void; onError: (message: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  return <div className="space-y-3">
    <Heading level={3}>{label}</Heading>
    <div className="flex flex-wrap items-center gap-4 rounded-nm-md border border-dashed border-nm-line p-4">
      {value ? <AssetImage src={value.url} alt={label} width={160} height={128} className="h-16 w-20 rounded-nm-sm object-cover" />
        : <span className="flex h-16 w-20 items-center justify-center rounded-nm-sm bg-nm-soft text-nm-muted"><Icon name="image" size={24} /></span>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={`Upload ${label.toLowerCase()}`} disabled={busy}
        onChange={async event => {
          const file = event.target.files?.[0]
          if (!file) return
          if (file.size > 5 * 1024 * 1024) { onError("Choose an image of 5MB or smaller."); return }
          setBusy(true); onBusy(true); onError("")
          try {
            const body = new FormData(); body.append("file", file)
            const result = await profileRequest<{ image: PageImage }>("/api/communities/media", { method: "POST", body })
            onChange(result.image)
          } catch (error) { onError(error instanceof Error ? error.message : "The image could not be uploaded.") }
          finally { setBusy(false); onBusy(false); if (input.current) input.current.value = "" }
        }} />
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : value ? "Replace image" : "Upload image"}<Icon name={busy ? "spinner" : "image"} size={16} /></Button>
          {value && <Button disabled={busy} variant="quiet" onClick={() => onChange(null)}>Remove</Button>}
        </div>
        <p className="m-0 text-xs text-nm-muted">JPG, PNG, or WebP · Up to 5MB</p>
      </div>
    </div>
  </div>
}
function CommunityFields({ step, form, setForm, errors, onBusy, onError }: {
  step: number; form: CommunityForm; setForm: (form: CommunityForm) => void
  errors: Record<string, string>; onBusy: (busy: boolean) => void; onError: (message: string) => void
}) {
  const update = (key: keyof CommunityForm, value: unknown) => setForm({ ...form, [key]: value })
  if (step === 0) return <div className="space-y-5">
    <Field label="Community name" required value={form.name} maxLength={80} error={errors.name}
      onChange={value => {
        const previous = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)
        setForm({ ...form, name: value, slug: !form.slug || form.slug === previous ? value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) : form.slug })
      }} hint="A name people will recognize and remember." />
    <Field label="Username" required value={form.slug} maxLength={40} error={errors.slug}
      onChange={value => update("slug", value.toLowerCase())} hint={`nmellow / communities / ${form.slug || "your-community"}`} />
    <Field label="Description" required multiline value={form.description} maxLength={1500} error={errors.description}
      onChange={value => update("description", value)} hint={`${form.description.length}/1500 · What brings your community together?`} />
    <Field label="Category" required value={form.category} options={communityCategories} error={errors.category} onChange={value => update("category", value)} hint="Choose a main topic from Feed Controls." />
  </div>
  if (step === 1) return <div className="space-y-6">
    <ImageUpload label="Profile image" value={form.photo} onChange={value => update("photo", value)} onBusy={onBusy} onError={onError} />
    <ImageUpload label="Cover image" value={form.cover} onChange={value => update("cover", value)} onBusy={onBusy} onError={onError} />
    <p className={muted}>Images are optional. Your community name, description, category, and images are visible in the directory, including for private communities.</p>
  </div>
  if (step === 2) return <div className="space-y-5">
    <Field label="Community privacy" required options={["public", "private"]} value={form.privacy} error={errors.privacy} onChange={value => update("privacy", value)}
      hint={form.privacy === "private" ? "Only approved members can see posts. Basic community information stays discoverable." : "Anyone can read published posts. Only members can participate."} />
    <Field label="Joining permissions" required options={["Anyone", "Invitation only"]} value={form.joining} error={errors.joining} onChange={value => update("joining", value)}
      hint={form.joining === "Invitation only" ? "The owner invites existing nmellow accounts. Recipients must accept before joining." : "People can join or request membership from your community page."} />
    {form.privacy === "private" ? <Notice>Private communities always require owner approval or an accepted invitation before a person becomes a member.</Notice>
      : <Toggle title="Member approval" description="Review join requests before people become members."
        checked={form.memberApproval} onChange={value => update("memberApproval", value)} />}
  </div>
  if (step === 3) return <div className="space-y-5">
    <Field label="Community guidelines" required multiline value={form.guidelines} maxLength={5000} error={errors.guidelines} onChange={value => update("guidelines", value)} hint="Set clear expectations. One guideline per line works well." />
    <Field label="Who can post?" required options={["Members", "Moderators only"]} value={form.posting} error={errors.posting} onChange={value => update("posting", value)} />
    <Toggle title="Review member posts" description="Member posts wait for approval. Owners and moderators can publish directly." checked={form.postApproval} onChange={value => update("postApproval", value)} />
    <Field label="Filtered words" value={form.moderationWords} maxLength={1000} multiline error={errors.moderationWords} onChange={value => update("moderationWords", value)} hint="Separate words or phrases with commas. Matching posts will be blocked." />
    <Field label="Links in posts" required options={["Allowed", "Blocked"]} value={form.links} error={errors.links} onChange={value => update("links", value)} />
  </div>
  return <div className="space-y-5">
    <Notice>You’ll be the owner, with full access to settings, members, posts, and moderation.</Notice>
    <dl className="m-0 grid gap-4 text-sm">
      {[
        ["Privacy", form.privacy === "private" ? "Private · member-only posts" : "Public · anyone can read posts"],
        ["Joining", form.joining], ["Member approval", form.memberApproval || form.privacy === "private" ? "Required" : "Not required"],
        ["Posting", form.posting], ["Post review", form.postApproval ? "Required for members" : "Not required"],
        ["Links", form.links], ["Filtered words", form.moderationWords || "None"],
      ].map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-2 border-b border-nm-line pb-3"><dt className="text-nm-muted">{label}</dt><dd className="m-0 max-w-full break-words font-semibold text-nm-body">{value}</dd></div>)}
    </dl>
    <div className="space-y-2"><Heading level={3}>Community guidelines</Heading><p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">{form.guidelines}</p></div>
  </div>
}
function CreateCommunity({ onDone, onCancel }: { onDone: (community: Community) => void; onCancel: () => void }) {
  const [form, setForm] = useState<CommunityForm>(newForm)
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [discard, setDiscard] = useState(false)
  const heading = useRef<HTMLDivElement>(null)
  const lock = useRef(false)
  useEffect(() => { heading.current?.focus() }, [step])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { if (form.name || form.description) event.preventDefault() }
    window.addEventListener("beforeunload", beforeUnload)
    return () => window.removeEventListener("beforeunload", beforeUnload)
  }, [form.name, form.description])
  const advance = async () => {
    if (lock.current || uploading) return
    const found = communityStepErrors(validateCommunity(toData(form)), step)
    setErrors(found); setError("")
    if (Object.keys(found).length) {
      if (step === 4) {
        const invalid = [0, 1, 2, 3].find(index => Object.keys(communityStepErrors(found, index)).length)
        if (invalid !== undefined) setStep(invalid)
      }
      setError("Check the highlighted details before continuing."); heading.current?.focus(); return
    }
    lock.current = true; setBusy(true)
    try {
      if (step === 0) {
        const result = await profileRequest<{ available: boolean }>(`/api/communities?check=${encodeURIComponent(form.slug)}`)
        if (!result.available) { setErrors({ slug: "This username is already taken. Choose another." }); setError("Choose a unique username."); return }
      }
      if (step < 4) { setStep(step + 1); setReached(Math.max(reached, step + 1)) }
      else {
        const result = await mutate<{ community: Community }>({ action: "create", data: toData(form) })
        onDone(result.community)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your community could not be created.")
      if (caught instanceof ProfileRequestError) {
        setErrors(caught.fields)
        const invalid = [0, 1, 2, 3].find(index => Object.keys(communityStepErrors(caught.fields, index)).length)
        if (invalid !== undefined) setStep(invalid)
      }
    } finally { setBusy(false); lock.current = false }
  }
  return <section className="nm-Page nm-form-layout flex w-full flex-col gap-6">
    <header className="flex items-start justify-between gap-4"><div className="space-y-2"><Heading level={1}>Create a community</Heading><p className={muted}>Good things start with a shared idea.</p></div>
      <Button variant="quiet" disabled={busy || uploading} onClick={() => form.name || form.description ? setDiscard(true) : onCancel()}>Cancel</Button></header>
    <ol className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-5" aria-label="Community creation steps">
      {communitySteps.map((label, index) => <li key={label} className={`border-t-2 pt-3 ${index <= step ? "border-nm-teal" : "border-nm-line"}`}>
        <Button variant="quiet" className={`w-full justify-start! px-0! text-left text-xs ${index === step ? "text-nm-teal!" : ""}`} disabled={index > reached || busy || uploading}
          aria-current={index === step ? "step" : undefined} onClick={() => { setStep(index); setErrors({}); setError("") }}>
          <span className="font-semibold">{String(index + 1).padStart(2, "0")}</span>{label}
        </Button>
      </li>)}
    </ol>
    {error && <Notice error>{error}</Notice>}
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <NmCard size="large" className={`${panel} space-y-6`}>
        <div ref={heading} tabIndex={-1} className="space-y-2 outline-none"><Heading>{communitySteps[step]}</Heading><p className={muted}>{[
          "Start with what brings people together.", "Make this space feel like yours.", "Choose how people find and join your community.",
          "Create the conditions for a thoughtful conversation.", "Take one last look. You can update these details in Settings.",
        ][step]}</p></div>
        <fieldset disabled={busy || uploading} className="m-0 min-w-0 border-0 p-0">
          <CommunityFields step={step} form={form} setForm={setForm} errors={errors} onBusy={setUploading} onError={setError} />
        </fieldset>
        <div className="flex justify-between gap-3 border-t border-nm-line pt-5">
          <Button disabled={step === 0 || busy || uploading} onClick={() => { setStep(step - 1); setErrors({}); setError("") }}><Icon name="arrowLeft" size={16} />Back</Button>
          <Button variant="primary" size="lg" disabled={busy || uploading} onClick={() => void advance()}>
            {busy ? step === 4 ? "Creating community…" : "Checking…" : step === 4 ? "Create community" : "Next"}
            <Icon name={busy || uploading ? "spinner" : "arrowRight"} size={16} />
          </Button>
        </div>
      </NmCard>
      <aside className="lg:sticky lg:top-32"><CommunityPreview form={form} /></aside>
    </div>
    {discard && <Dialog title="Discard this community draft?" description="Your community hasn’t been created. Uploaded images stay in your media library." onClose={() => setDiscard(false)}
      footer={<><Button onClick={() => setDiscard(false)}>Keep editing</Button><Button variant="danger" onClick={onCancel}>Discard draft</Button></>}>
      <p className={muted}>You can start again whenever you’re ready.</p>
    </Dialog>}
  </section>
}
function CommunitySettings({ community, onSaved, onSaving }: {
  community: Community; onSaved: (community: Community) => void; onSaving: () => void
}) {
  const [form, setForm] = useState(() => fromCommunity(community))
  const [section, setSection] = useState("Basics")
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  return <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
    <NmCard size="large" className={`${panel} space-y-6`}>
      <Heading>Community settings</Heading>
      <Tabs label="Settings sections" items={communitySteps.slice(0, 4)} value={section} onChange={setSection} />
      {error && <Notice error>{error}</Notice>}
      <fieldset disabled={busy || uploading} className="m-0 min-w-0 border-0 p-0">
        <CommunityFields step={communitySteps.indexOf(section)} form={form} setForm={setForm} errors={errors} onBusy={setUploading} onError={setError} />
      </fieldset>
      <Button variant="primary" disabled={busy || uploading} onClick={async () => {
        const found = validateCommunity(toData(form)); setErrors(found); setError("")
        if (Object.keys(found).length) {
          const index = [0, 1, 2, 3].find(index => Object.keys(communityStepErrors(found, index)).length) || 0
          setSection(communitySteps[index]); setError("Check the highlighted details."); return
        }
        onSaving(); setBusy(true)
        try { onSaved((await mutate<{ community: Community }>({ action: "edit", id: community.id, data: toData(form) })).community) }
        catch (caught) {
          setError(caught instanceof Error ? caught.message : "Your settings could not be saved.")
          if (caught instanceof ProfileRequestError) {
            setErrors(caught.fields)
            const index = [0, 1, 2, 3].find(index => Object.keys(communityStepErrors(caught.fields, index)).length)
            if (index !== undefined) setSection(communitySteps[index])
          }
        } finally { setBusy(false) }
      }}>{busy ? "Saving…" : "Save changes"}<Icon name={busy ? "spinner" : "check"} size={16} /></Button>
    </NmCard>
    <aside className="lg:sticky lg:top-32"><CommunityPreview form={form} ownerName={community.ownerName} memberCount={community.memberCount} /></aside>
  </div>
}
export function CommunityFeature({ renderDirectory, initialCommunities, initialCommunity, initialSlug, onSignIn }: {
  renderDirectory: (props: CommunityDirectoryProps) => ReactNode
  initialCommunities?: Community[]; initialCommunity?: Community; initialSlug?: string; onSignIn?: () => void
}) {
  const router = useRouter()
  const [communities, setCommunities] = useState(initialCommunities ?? [])
  const [detail, setDetail] = useState<CommunityDetail | null>(initialCommunity ? { community: initialCommunity, posts: [], members: [], signedIn: false } : null)
  const [slug, setSlug] = useState<string | null>(initialSlug || null)
  const [creating, setCreating] = useState(false)
  // Cached directory data is usable immediately, while identity/membership
  // freshness is checked in the background. Empty successful lists count too.
  const readyKey = useRef<string | null>(!initialSlug && initialCommunities !== undefined ? "directory" : null)
  const directoryReady = useRef(initialCommunities !== undefined)
  const [readState, setReadState] = useState<"idle" | "loading" | "refreshing">(readyKey.current ? "refreshing" : "loading")
  const loading = readState === "loading"
  const pendingRead = readState !== "idle"
  const reads = useRef<CommunityReads | null>(null)
  if (!reads.current) reads.current = new CommunityReads()
  const [busy, setBusy] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [tab, setTab] = useState("Posts")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [login, setLogin] = useState(false)
  const [text, setText] = useState("")
  const [email, setEmail] = useState("")
  const [confirm, setConfirm] = useState<{ message: string; action: Record<string, unknown> } | null>(null)
  const generation = useRef(0)
  const reload = useCallback(async (force = false) => {
    const ticket = ++generation.current
    const key = slug ? `community:${slug}` : "directory"
    setReadState((slug ? readyKey.current === key : directoryReady.current) ? "refreshing" : "loading")
    setError("")
    try {
      if (slug) {
        const result = await reads.current!.run(key, signal =>
          profileRequest<CommunityDetail>(`/api/communities?slug=${encodeURIComponent(slug)}`, { signal }), force)
        if (!result?.community || !Array.isArray(result.posts) || !Array.isArray(result.members) || typeof result.signedIn !== "boolean")
          throw new Error("The communities service returned an invalid response. Please try again.")
        if (ticket === generation.current) { readyKey.current = key; setDetail(result); setSignedIn(result.signedIn) }
      } else {
        const result = await reads.current!.run(key, signal =>
          profileRequest<{ communities: Community[]; signedIn: boolean }>("/api/communities", { signal }), force)
        if (!Array.isArray(result?.communities) || typeof result.signedIn !== "boolean")
          throw new Error("The communities service returned an invalid response. Please try again.")
        if (ticket === generation.current) { directoryReady.current = true; readyKey.current = key; setCommunities(result.communities); setSignedIn(result.signedIn); setDetail(null) }
      }
    } catch (caught) {
      if (ticket === generation.current && !(caught instanceof CommunityReadCancelled)) {
        setError(caught instanceof Error ? caught.message : "Communities could not be loaded.")
        if (slug && readyKey.current !== key) setDetail(null)
      }
    } finally { if (ticket === generation.current) setReadState("idle") }
  }, [slug])
  useEffect(() => {
    void reload()
    return () => { generation.current++; reads.current?.cancel() }
  }, [reload])
  useEffect(() => {
    const pop = () => { const match = window.location.pathname.match(/^\/communities\/([a-z0-9-]+)$/); setSlug(match?.[1] || null); setCreating(false); setTab("Posts"); setError("") }
    window.addEventListener("popstate", pop)
    return () => window.removeEventListener("popstate", pop)
  }, [])
  const open = (community?: Community, destination = "Posts") => {
    if (community && ["Management", "Members", "Settings"].includes(destination) && community.role !== "owner")
      destination = community.role === "moderator" ? "Moderation" : "Posts"
    setSlug(community?.slug || null); setTab(destination); setCreating(false); setError(""); setNotice(""); setText("")
    if (community) setDetail({ community, posts: [], members: [], signedIn })
    updateAppUrl(community ? `/communities/${community.slug}` : "/communities")
    window.scrollTo({ top: 0, behavior: "instant" })
  }
  const run = async (action: Record<string, unknown>, message: string) => {
    if (busy) return false
    setBusy(true); setError(""); setNotice("")
    try {
      const result = await mutate<{ status?: string }>(action)
      setNotice(result.status === "pending" ? action.action === "post" ? "Your post was submitted for review." : "Your join request was sent for approval." : message)
      await reload(true); router.refresh(); return true
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "This action could not be completed.")
      if (caught instanceof ProfileRequestError && caught.status === 401) setLogin(true)
      return false
    } finally { setBusy(false) }
  }
  const membership = (community: Community) => {
    if (!signedIn) { setLogin(true); return }
    if (community.membership === "active") setConfirm({ message: `Leave ${community.name}? You’ll lose member access until you join again.`, action: { action: "leave", id: community.id } })
    else void run({ action: community.membership === "invited" ? "accept" : community.membership === "pending" ? "leave" : "join", id: community.id }, community.membership === "pending" ? "Join request cancelled." : "Membership updated.")
  }
  const community = detail?.community
  const manager = community?.role === "owner" || community?.role === "moderator"
  const canPost = community?.role && (community.posting === "Members" || manager)
  const published = detail?.posts.filter(post => post.status === "published") || []
  const pending = detail?.posts.filter(post => post.status === "pending") || []
  const membershipAction = (record: Community) => record.role === "owner" ? null
    : record.membership === "banned" ? <p className={muted}>Membership is unavailable.</p>
    : record.joining === "Invitation only" && !["invited", "active", "pending"].includes(record.membership || "") ? <p className={muted}>Invitation only</p>
    : <Button variant="primary" disabled={busy || pendingRead} onClick={() => membership(record)}>{record.membership === "active" ? "Leave community" : record.membership === "pending" ? "Cancel request" : record.membership === "invited" ? "Accept invitation" : record.privacy === "private" || record.memberApproval ? "Request to join" : "Join community"}</Button>
  return <div className="nm-Page w-full space-y-6">
    {notice && <Notice>{notice}</Notice>}
    {error && <Notice error>{error} <Button variant="quiet" disabled={pendingRead} onClick={() => { void reload() }}>Try again</Button></Notice>}
    {loading && !creating && <p role="status" className="flex items-center gap-2 text-sm text-nm-muted"><Icon name="spinner" size={16} />Loading communities…</p>}
    {creating ? <CreateCommunity onCancel={() => setCreating(false)} onDone={record => {
      open(record, "Management"); setNotice("Your community is live. Welcome to your new space."); router.refresh()
    }} /> : !slug ? renderDirectory({
      remoteCommunities: communities, busy: busy || pendingRead,
      onCreate: () => { if (!signedIn) setLogin(true); else { setCreating(true); setError(""); setNotice("") } },
      onOpen: open, onMembership: membership,
    }) : community ? <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="quiet" onClick={() => open()}><Icon name="arrowLeft" size={16} />Back to Communities</Button>
        <div className="flex flex-wrap gap-2">{manager && <Button onClick={() => setTab(manager && community.role === "owner" ? "Management" : "Moderation")}><Icon name="settings" size={16} />Manage community</Button>}{membershipAction(community)}</div>
      </div>
      <CommunityPreview form={community} ownerName={community.ownerName} memberCount={community.memberCount} />
      <Tabs label="Community sections" items={["Posts", "About", ...(community.role === "owner" ? ["Management", "Members", "Moderation", "Settings"] : manager ? ["Moderation"] : [])]} value={tab} onChange={setTab} />
      {tab === "Management" && <NmCard size="large" className={`${panel} space-y-5`}>
        <Heading>Your community, thoughtfully managed</Heading><p className={muted}>You’re the owner. Welcome new members, start a conversation, and help this space grow.</p>
        <div className="grid gap-4 sm:grid-cols-3">{[[community.memberCount, "Members"], [detail.members.filter(member => member.status === "pending").length, "Join requests"], [pending.length, "Posts to review"]].map(([value, label]) => <div className="rounded-nm-md bg-nm-soft p-4" key={label}><strong className="block text-2xl text-nm-ink">{value}</strong><span className="text-sm text-nm-muted">{label}</span></div>)}</div>
        <div className="flex flex-wrap gap-3">{["Posts", "Members", "Moderation", "Settings"].map(item => <Button key={item} onClick={() => setTab(item)}>{item}<Icon name="arrowRight" size={15} /></Button>)}</div>
      </NmCard>}
      {tab === "About" && <NmCard size="large" className={`${panel} space-y-5`}><Heading>About this community</Heading><p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">{community.description}</p><Heading level={3}>Community guidelines</Heading><p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">{community.guidelines}</p><p className={muted}>{community.joining} · {community.privacy === "private" || community.memberApproval ? "Member approval required" : "Open membership"} · Posts by {community.posting.toLowerCase()} · Links {community.links.toLowerCase()}</p></NmCard>}
      {tab === "Posts" && <div className="space-y-5">
        {canPost && <NmCard size="large" className={`${panel} space-y-4`}><Heading>Start a conversation</Heading><Field label="Your post" multiline maxLength={5000} value={text} onChange={setText} hint={`${text.length}/5000${community.postApproval && !manager ? " · Submitted posts are reviewed by moderators." : ""}`} /><Button variant="primary" disabled={busy || !text.trim()} onClick={async () => { if (await run({ action: "post", id: community.id, text }, "Your post is published.")) setText("") }}>{busy ? "Sharing…" : community.postApproval && !manager ? "Submit for review" : "Publish post"}<Icon name={busy ? "spinner" : "plus"} size={16} /></Button></NmCard>}
        {!community.role && community.privacy === "private" ? <Empty title="A conversation for members" description="Join this private community to see and share posts." action={membershipAction(community)} />
          : !published.length ? <Empty title="The conversation starts here" description="There are no published posts yet. A thoughtful first hello goes a long way." /> : published.map(post => <article className={`${panel} space-y-4`} key={post.id}><div className="flex flex-wrap items-center justify-between gap-3"><div><strong className="text-sm text-nm-ink">{post.authorName}</strong><p className="m-0 text-xs text-nm-muted">{new Date(post.createdAt).toLocaleString()}</p></div>{(manager || post.own) && <Button variant="quiet" disabled={busy} onClick={() => setConfirm({ message: "Remove this post from the community?", action: { action: "moderate", id: community.id, postId: post.id, status: "removed" } })}>Remove post</Button>}</div><p className="m-0 whitespace-pre-wrap break-words text-sm leading-relaxed text-nm-body">{post.text}</p></article>)}
        {!manager && pending.length > 0 && <Notice>{pending.length} of your posts {pending.length === 1 ? "is" : "are"} awaiting review.</Notice>}
        {!manager && detail.posts.some(post => post.status === "rejected") && <Notice>A submitted post was not approved. Please review the community guidelines before posting again.</Notice>}
      </div>}
      {tab === "Members" && community.role === "owner" && <NmCard size="large" className={`${panel} space-y-5`}>
        <Heading>Members & requests</Heading><p className={muted}>{community.ownerName} · Owner · Full access</p>
        <div className="flex flex-wrap items-end gap-3"><div className="min-w-0 flex-1"><Field label="Invite by account email" type="email" value={email} onChange={setEmail} hint="Invite an existing nmellow account. They’ll accept from Communities." /></div><Button disabled={busy || !email.trim()} onClick={async () => { if (await run({ action: "invite", id: community.id, email }, "Invitation sent. They can accept from Communities.")) setEmail("") }}>Invite member</Button></div>
        {detail.members.length === 0 && <p className={muted}>You’re the first member. Invite someone to join you.</p>}
        {detail.members.map(member => <div className="flex flex-wrap items-center justify-between gap-3 border-t border-nm-line pt-4" key={member.id}>
          <div><strong className="text-sm text-nm-ink">{member.displayName}</strong><p className="m-0 text-xs capitalize text-nm-muted">{member.role} · {member.status}</p></div>
          <div className="flex flex-wrap gap-2">
            {member.status === "pending" && <Button disabled={busy} variant="primary" onClick={() => void run({ action: "member", id: community.id, memberId: member.id, status: "active", role: "member" }, "Join request approved.")}>Approve request</Button>}
            {member.status === "active" && <Button disabled={busy} onClick={() => void run({ action: "member", id: community.id, memberId: member.id, status: "active", role: member.role === "moderator" ? "member" : "moderator" }, "Member role updated.")}>{member.role === "moderator" ? "Make member" : "Make moderator"}</Button>}
            {["active", "pending", "invited"].includes(member.status) && <Button disabled={busy} variant="quiet" onClick={() => setConfirm({ message: `Remove ${member.displayName} from this community?`, action: { action: "member", id: community.id, memberId: member.id, status: "removed", role: "member" } })}>{member.status === "pending" ? "Decline" : "Remove"}</Button>}
            {member.status !== "banned" && <Button disabled={busy} variant="danger" onClick={() => setConfirm({ message: `Ban ${member.displayName}? They will not be able to rejoin unless you lift the ban.`, action: { action: "member", id: community.id, memberId: member.id, status: "banned", role: "member" } })}>Ban</Button>}
            {member.status === "banned" && <Button disabled={busy} onClick={() => void run({ action: "member", id: community.id, memberId: member.id, status: "removed", role: "member" }, "Ban lifted. They can request to join again.")}>Lift ban</Button>}
          </div>
        </div>)}
      </NmCard>}
      {tab === "Moderation" && manager && <NmCard size="large" className={`${panel} space-y-5`}>
        <Heading>Post review queue</Heading><p className={muted}>Review member contributions against your community guidelines.</p>
        {!pending.length && <Empty title="You’re all caught up" description="Member posts awaiting approval will appear here." />}
        {pending.map(post => <article className="space-y-4 rounded-nm-md border border-nm-line p-4" key={post.id}><strong className="text-sm text-nm-ink">{post.authorName}</strong><p className="m-0 whitespace-pre-wrap break-words text-sm text-nm-body">{post.text}</p><div className="flex gap-3"><Button variant="primary" disabled={busy} onClick={() => void run({ action: "moderate", id: community.id, postId: post.id, status: "published" }, "Post approved.")}>Approve post</Button><Button disabled={busy} onClick={() => void run({ action: "moderate", id: community.id, postId: post.id, status: "rejected" }, "Post declined.")}>Decline post</Button></div></article>)}
        {community.role === "owner" && <Button onClick={() => setTab("Settings")}>Edit moderation settings<Icon name="settings" size={16} /></Button>}
      </NmCard>}
      {tab === "Settings" && community.role === "owner" && <CommunitySettings key={community.id} community={community} onSaving={() => { setNotice(""); setError("") }} onSaved={record => {
        setDetail({ ...detail, community: record }); setSlug(record.slug); setNotice("Community settings saved."); setError("")
        updateAppUrl(`/communities/${record.slug}`, { replace: true }); router.refresh()
      }} />}
    </> : !loading && <Empty title="Community unavailable" description="This community could not be found. Return to the directory to find another space." action={<Button onClick={() => open()}>Back to Communities</Button>} />}
    {login && <Dialog title="A community starts with you" description="Sign in to create a community, join a conversation, or manage your spaces." onClose={() => setLogin(false)}
      footer={<><Button onClick={() => setLogin(false)}>Keep browsing</Button><Button variant="primary" onClick={() => {
        window.sessionStorage.setItem("nmellow:return-to-communities", window.location.pathname); onSignIn?.()
      }}>Sign in</Button></>}><p className={muted}>You can explore community information without signing in.</p></Dialog>}
    {confirm && <Dialog title="Please confirm" description={confirm.message} onClose={() => { if (!busy) setConfirm(null) }}
      footer={<><Button disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={busy} onClick={async () => { if (await run(confirm.action, "Community updated.")) setConfirm(null) }}>{busy ? "Updating…" : "Confirm"}</Button></>}>
      {error ? <Notice error>{error}</Notice> : <p className={muted}>This change will apply to this community only.</p>}
    </Dialog>}
  </div>
}
