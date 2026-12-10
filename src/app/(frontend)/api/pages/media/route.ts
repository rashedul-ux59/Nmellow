import sharp from "sharp"
import { appAuth } from "@/lib/app-auth"
import {
  checkMutationOrigin,
  privateJson,
  ProfileInputError,
  profileFailure,
  requireProfileUser,
} from "@/profile/server"

export async function POST(request: Request) {
  try {
    checkMutationOrigin(request)
    const user = await requireProfileUser()
    if (Number(request.headers.get("content-length") || 0) > 6 * 1024 * 1024)
      throw new ProfileInputError(
        { image: "Choose an image of 5MB or smaller." },
        413,
      )
    const form = await request.formData()
    const file = form.get("file")
    if (
      !(file instanceof File) ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
      throw new ProfileInputError({
        image: "Choose a JPG, PNG, or WebP image of 5MB or smaller.",
      })
    let data: Buffer
    try {
      data = await sharp(Buffer.from(await file.arrayBuffer()), {
        limitInputPixels: 40_000_000,
      })
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 88 })
        .toBuffer()
    } catch {
      throw new ProfileInputError({
        image: "That image could not be opened. Try another file.",
      })
    }
    const payload = await appAuth.payload()
    const image = await payload.create({
      collection: "media",
      user,
      overrideAccess: false,
      data: {
        alt: file.name.replace(/\.[^.]+$/, ""),
        owner: user.id,
        audience: "everyone",
      },
      file: {
        data,
        name: `page-${crypto.randomUUID()}.webp`,
        mimetype: "image/webp",
        size: data.length,
      },
    })
    return privateJson({
      image: {
        id: image.id,
        url: image.url,
        alt: image.alt,
        width: image.width,
        height: image.height,
      },
    })
  } catch (error) {
    return profileFailure(error)
  }
}
