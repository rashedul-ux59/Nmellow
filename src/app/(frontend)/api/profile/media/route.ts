import sharp from 'sharp'
import { appAuth } from '@/lib/app-auth'
import { checkMutationOrigin, privateJson, ProfileInputError, profileFailure, requireProfileUser } from '@/profile/server'

export async function POST(request: Request) {
  try {
    checkMutationOrigin(request)
    const user = await requireProfileUser()
    if (Number(request.headers.get('content-length') || 0) > 6 * 1024 * 1024) throw new ProfileInputError({ image: 'Images must be 5MB or smaller.' }, 413)
    const form = await request.formData()
    const file = form.get('file')
    if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new ProfileInputError({ image: 'Choose a JPG, PNG, or WebP image.' })
    if (file.size > 5 * 1024 * 1024) throw new ProfileInputError({ image: 'Images must be 5MB or smaller.' }, 413)
    let data: Buffer
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
      const metadata = await image.metadata()
      if (!['jpeg', 'png', 'webp'].includes(metadata.format || '') || !metadata.width || !metadata.height) throw new Error()
      data = await image.rotate().resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true }).webp({ quality: 92 }).toBuffer()
    } catch { throw new ProfileInputError({ image: 'This image could not be decoded. Choose another JPG, PNG, or WebP image.' }) }
    const payload = await appAuth.payload()
    const media = await payload.create({
      collection: 'media', user, overrideAccess: false,
      data: { alt: 'Profile image', owner: user.id, audience: 'only-me' },
      file: { data, name: `profile-${crypto.randomUUID()}.webp`, mimetype: 'image/webp', size: data.length },
    })
    return privateJson({ id: media.id, url: media.url, width: media.width, height: media.height })
  } catch (error) { return profileFailure(error) }
}
