'use client'

import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/nmellow/icons'
import type { CropPosition } from './model'
import { Button, Dialog } from './ui'

type EditResult = {
  file: File | null
  crop: CropPosition
  source: File | string | null
  removed: boolean
}
type Props = {
  kind: 'photo' | 'cover'
  source: string
  original: File | string
  initial: CropPosition
  onClose: () => void
  onSave: (result: EditResult) => void
}

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp']
const resetCrop = (): CropPosition => ({ x: 50, y: 50, zoom: 1, rotation: 0 })

export function ImageCropDialog({ kind, source, original: initialOriginal, initial, onClose, onSave }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  const alive = useRef(true)
  const geometry = useRef({ width: 0, height: 0 })
  const drag = useRef<{ x: number; y: number } | null>(null)
  const localUrls = useRef(new Set<string>())
  const [workingSource, setWorkingSource] = useState(source)
  const [original, setOriginal] = useState<File | string>(initialOriginal)
  const [position, setPosition] = useState<CropPosition>({ ...initial, rotation: initial.rotation || 0 })
  const [mode, setMode] = useState<'preview' | 'crop'>('preview')
  const [removed, setRemoved] = useState(!source)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [applying, setApplying] = useState(false)
  const width = kind === 'photo' ? 720 : 1600
  const height = kind === 'photo' ? 720 : 400

  useEffect(() => {
    alive.current = true
    const urls = localUrls.current
    return () => {
      alive.current = false
      urls.forEach(url => URL.revokeObjectURL(url))
    }
  }, [])

  useEffect(() => {
    if (!workingSource || removed) {
      imageRef.current = null
      setReady(false)
      return
    }
    let active = true
    setReady(false)
    setError('')
    const image = new window.Image()
    if (!workingSource.startsWith('blob:') && !workingSource.startsWith('data:') && new URL(workingSource, location.href).origin !== location.origin) image.crossOrigin = 'anonymous'
    image.onload = () => {
      if (!active) return
      imageRef.current = image
      setReady(true)
    }
    image.onerror = () => { if (active) setError('This image could not be opened. Try uploading it again.') }
    image.src = workingSource
    return () => { active = false }
  }, [workingSource, removed])

  useEffect(() => {
    if (!ready || !imageRef.current || !canvas.current || removed) return
    const context = canvas.current.getContext('2d')
    if (!context) return
    const image = imageRef.current
    const quarterTurn = position.rotation === 90 || position.rotation === 270
    const rotatedWidth = quarterTurn ? image.naturalHeight : image.naturalWidth
    const rotatedHeight = quarterTurn ? image.naturalWidth : image.naturalHeight
    const scale = Math.max(width / rotatedWidth, height / rotatedHeight) * position.zoom
    const drawnWidth = rotatedWidth * scale
    const drawnHeight = rotatedHeight * scale
    const offsetX = -(drawnWidth - width) * position.x / 100
    const offsetY = -(drawnHeight - height) * position.y / 100
    geometry.current = { width: drawnWidth, height: drawnHeight }
    context.clearRect(0, 0, width, height)
    context.save()
    context.translate(offsetX + drawnWidth / 2, offsetY + drawnHeight / 2)
    context.rotate(position.rotation * Math.PI / 180)
    context.drawImage(image, -image.naturalWidth * scale / 2, -image.naturalHeight * scale / 2, image.naturalWidth * scale, image.naturalHeight * scale)
    context.restore()
  }, [ready, removed, position, width, height])

  const clamp = (value: number) => Math.min(100, Math.max(0, value))
  const chooseImage = (file?: File) => {
    if (!file) return
    setError('')
    if (!acceptedTypes.includes(file.type)) { setError('Choose a JPG, PNG, or WebP image.'); return }
    if (file.size > 5 * 1024 * 1024) { setError('Images must be 5MB or smaller.'); return }
    const url = URL.createObjectURL(file)
    localUrls.current.add(url)
    setWorkingSource(url)
    setOriginal(file)
    setPosition(resetCrop())
    setRemoved(false)
    setConfirmRemove(false)
    setMode('crop')
  }
  const save = () => {
    if (removed) {
      onSave({ file: null, crop: resetCrop(), source: null, removed: true })
      return
    }
    if (!canvas.current || !ready) return
    setApplying(true)
    try {
      canvas.current.toBlob(blob => {
        if (!alive.current) return
        if (!blob) { setError('The edited image could not be created. Try another image.'); setApplying(false); return }
        onSave({
          file: new File([blob], `${kind}-edit.webp`, { type: 'image/webp' }),
          crop: position,
          source: original,
          removed: false,
        })
        setApplying(false)
      }, 'image/webp', 0.92)
    } catch {
      setError('This image cannot be edited from its current source. Upload the image again to continue.')
      setApplying(false)
    }
  }

  return <Dialog
    wide
    title={kind === 'photo' ? 'Edit Profile Picture' : 'Edit Cover Image'}
    description="Preview your changes here. Nothing is applied until you choose Save."
    onClose={onClose}
    footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={applying || (!removed && (!ready || Boolean(error)))} onClick={save}>{applying ? 'Saving…' : 'Save'}</Button></>}
  >
    <input ref={fileInput} type="file" className="sr-only" tabIndex={-1} accept="image/jpeg,image/png,image/webp" aria-label={`Choose a new ${kind === 'photo' ? 'profile picture' : 'cover image'}`} onChange={event => { chooseImage(event.target.files?.[0]); event.target.value = '' }} />
    <div className="rounded-nm-lg border border-nm-line bg-nm-soft p-3 sm:p-5">
      <div className={`relative mx-auto overflow-hidden border border-nm-line bg-nm-page shadow-sm ${kind === 'photo' ? 'aspect-square w-full max-w-sm rounded-[24px]' : 'aspect-[var(--cover-aspect-ratio)] w-full rounded-nm-md'}`}>
        <canvas ref={canvas} width={width} height={height} role="img" aria-label={`Preview of edited ${kind === 'photo' ? 'profile picture' : 'cover image'}`} className={`h-full w-full touch-none ${mode === 'crop' && ready ? 'cursor-grab active:cursor-grabbing' : ''}`} onPointerDown={event => {
          if (!ready || mode !== 'crop') return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { x: event.clientX, y: event.clientY }
        }} onPointerMove={event => {
          if (!drag.current || !canvas.current || mode !== 'crop') return
          const rect = canvas.current.getBoundingClientRect()
          const dx = event.clientX - drag.current.x
          const dy = event.clientY - drag.current.y
          drag.current = { x: event.clientX, y: event.clientY }
          const overflowX = geometry.current.width - width
          const overflowY = geometry.current.height - height
          setPosition(current => ({
            ...current,
            x: overflowX > 0 ? clamp(current.x - dx * width / rect.width / overflowX * 100) : current.x,
            y: overflowY > 0 ? clamp(current.y - dy * height / rect.height / overflowY * 100) : current.y,
          }))
        }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} />
        {removed && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-nm-page text-center text-nm-muted"><span className="flex h-12 w-12 items-center justify-center rounded-nm-md bg-nm-soft"><Icon name="image" size={22} /></span><span className="text-sm font-medium">No image selected</span></div>}
        {!removed && !ready && !error && <div className="absolute inset-0 flex items-center justify-center text-xs text-nm-muted" role="status">Opening image…</div>}
      </div>
      <p className="mb-0 mt-3 text-center text-xs text-nm-muted">{removed ? 'Choose Change to add another image, or Save to apply removal.' : mode === 'crop' ? 'Drag the image to reposition the crop.' : 'Use the controls below to refine your image.'}</p>
    </div>

    <div className="mt-4 flex flex-wrap gap-2 rounded-nm-lg border border-nm-line bg-nm-input/50 p-2">
      <Button className="!min-h-9 !px-3 !py-2 !text-xs" onClick={() => fileInput.current?.click()}><Icon name="image" size={15} />Change</Button>
      <Button className={`!min-h-9 !px-3 !py-2 !text-xs ${mode === 'crop' ? '!border-[var(--accent-border)] !bg-nm-mint !text-nm-teal' : ''}`} disabled={removed || !ready} aria-pressed={mode === 'crop'} onClick={() => setMode(value => value === 'crop' ? 'preview' : 'crop')}><Icon name="sliders" size={15} />Crop</Button>
      <Button className="!min-h-9 !px-3 !py-2 !text-xs" disabled={removed || !ready} onClick={() => setPosition(current => ({ ...current, rotation: ((current.rotation + 90) % 360) as CropPosition['rotation'] }))}><Icon name="refresh" size={15} />Rotate</Button>
      <Button variant="danger" className="ml-auto !min-h-9 !px-3 !py-2 !text-xs" disabled={removed || !workingSource} onClick={() => setConfirmRemove(true)}><Icon name="close" size={14} />Remove</Button>
    </div>

    {!removed && <div className="mt-4 space-y-4 rounded-nm-lg border border-nm-line bg-nm-surface p-4">
      <label className="block"><span className="mb-2 flex justify-between text-xs font-semibold text-nm-body">Zoom<span className="font-normal text-nm-muted">{position.zoom.toFixed(1)}×</span></span><input aria-label="Image zoom" type="range" min="1" max="3" step="0.01" value={position.zoom} onChange={event => setPosition(current => ({ ...current, zoom: Number(event.target.value) }))} className="w-full accent-nm-teal" /></label>
      {mode === 'crop' && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label><span className="mb-2 block text-xs font-semibold text-nm-body">Horizontal Position</span><input aria-label="Horizontal image position" type="range" min="0" max="100" step="1" value={position.x} onChange={event => setPosition(current => ({ ...current, x: Number(event.target.value) }))} className="w-full accent-nm-teal" /></label>
        <label><span className="mb-2 block text-xs font-semibold text-nm-body">Vertical Position</span><input aria-label="Vertical image position" type="range" min="0" max="100" step="1" value={position.y} onChange={event => setPosition(current => ({ ...current, y: Number(event.target.value) }))} className="w-full accent-nm-teal" /></label>
      </div>}
      <div className="flex items-center justify-between gap-3 border-t border-nm-line pt-3 text-xs text-nm-muted"><span>Rotation: {position.rotation}°</span><Button variant="quiet" className="!min-h-8 !px-2.5 !py-1.5 !text-xs" onClick={() => { setPosition(resetCrop()); setMode('preview') }}><Icon name="refresh" size={13} />Reset</Button></div>
    </div>}

    {confirmRemove && <div role="alertdialog" aria-modal="true" aria-label={`Confirm removal of ${kind === 'photo' ? 'profile picture' : 'cover image'}`} className="mt-4 rounded-nm-lg border border-[var(--danger-line)] bg-nm-danger-bg p-4">
      <div className="flex items-start gap-3"><span className="mt-0.5 text-nm-danger"><Icon name="info" size={18} /></span><div className="min-w-0 flex-1"><strong className="text-sm text-nm-ink">Remove this image?</strong><p className="mb-0 mt-1 text-xs leading-relaxed text-nm-muted">The removal stays in this preview until you choose Save.</p></div></div>
      <div className="mt-4 flex justify-end gap-2"><Button className="!min-h-9 !px-3 !py-2 !text-xs" onClick={() => setConfirmRemove(false)}>Keep Image</Button><Button variant="danger" className="!min-h-9 !px-3 !py-2 !text-xs" onClick={() => { setRemoved(true); setConfirmRemove(false); setMode('preview') }}>Remove Image</Button></div>
    </div>}
    {error && <p role="alert" className="mt-4 rounded-nm-md bg-nm-danger-bg p-3 text-sm text-nm-danger">{error}</p>}
  </Dialog>
}
