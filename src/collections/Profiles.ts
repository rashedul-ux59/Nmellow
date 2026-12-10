import type { CollectionConfig, Field, GroupField } from 'payload'
import { appUserOnly, detailValueRead, isAppUser, ownerFieldRead, ownerOnly } from '@/access/profile-access'
import { audienceOptions, educationFields, linkFields, personalFields, relationId, workFields, type DetailDefinition } from '@/profile/model'

function audienceFields(): Field[] {
  return [
    { name: 'audience', type: 'select', options: audienceOptions.map(({ value, label }) => ({ value, label })), defaultValue: 'only-me', required: true },
    { name: 'customAudience', type: 'relationship', relationTo: 'profiles', hasMany: true, access: { read: ownerFieldRead }, maxDepth: 0 },
  ]
}

function detailField(definition: DetailDefinition): GroupField {
  const value: Field = definition.kind === 'date'
    ? { name: 'value', type: 'date', access: { read: detailValueRead } }
    : definition.kind === 'tags' || definition.kind === 'languages'
      ? { name: 'value', type: 'text', hasMany: true, maxLength: 300, access: { read: detailValueRead } }
      : definition.kind === 'textarea'
        ? { name: 'value', type: 'textarea', maxLength: definition.maxLength || 2000, access: { read: detailValueRead } }
        : { name: 'value', type: 'text', maxLength: definition.maxLength || 2000, access: { read: detailValueRead } }
  const fields = audienceFields()
  if ('defaultValue' in fields[0]) fields[0].defaultValue = definition.private ? 'only-me' : 'everyone'
  return { name: definition.key, label: definition.label, type: 'group', fields: [value, ...fields] }
}

const imageField = (name: string, label: string): GroupField => ({
  name, label, type: 'group',
  fields: [{ name: 'value', type: 'upload', relationTo: 'media', access: { read: detailValueRead } }, ...audienceFields()],
})
const cropField = (name: string): GroupField => ({
  name, type: 'group', access: { read: ownerFieldRead },
  fields: [{ name: 'x', type: 'number', min: 0, max: 100, defaultValue: 50 }, { name: 'y', type: 'number', min: 0, max: 100, defaultValue: 50 }, { name: 'zoom', type: 'number', min: 1, max: 3, defaultValue: 1 }, { name: 'rotation', type: 'number', min: 0, max: 270, defaultValue: 0 }],
})

export const Profiles: CollectionConfig = {
  slug: 'profiles',
  admin: { useAsTitle: 'displayName' },
  access: { create: appUserOnly, read: () => true, update: ownerOnly, delete: ownerOnly },
  hooks: {
    beforeChange: [async ({ data, operation, originalDoc, req }) => {
      if (!isAppUser(req.user)) return data
      data.owner = operation === 'create' ? req.user.id : originalDoc.owner
      if (relationId(data.owner) !== req.user.id) throw new Error('You can only edit your own profile.')
      const kind = operation === 'create' ? data.kind : originalDoc.kind
      const legacyId = operation === 'create' ? data.legacyId : originalDoc.legacyId
      data.identityKey = `${req.user.id}:${kind === 'Business' ? legacyId : kind}`
      for (const key of ['photo', 'cover', 'photoSource', 'coverSource']) {
        const raw = key === 'photo' || key === 'cover' ? data[key]?.value : data[key]
        const id = relationId(raw)
        if (!id) continue
        const image = await req.payload.findByID({ collection: 'media', id, user: req.user, overrideAccess: false, depth: 0, req })
        if (relationId(image.owner) !== req.user.id) throw new Error('Choose an image uploaded to your own account.')
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType || '')) throw new Error('Choose a JPG, PNG, or WebP image.')
      }
      return data
    }],
    afterChange: [async ({ doc, previousDoc, req }) => {
      if (!isAppUser(req.user)) return doc
      for (const key of ['photo', 'cover'] as const) {
        const image = doc[key]
        const id = relationId(image?.value)
        const previousId = relationId(previousDoc?.[key]?.value)
        if (previousId && previousId !== id) {
          const references = await req.payload.find({
            collection: 'profiles', user: req.user, overrideAccess: false, req, depth: 0, limit: 1, select: { username: true },
            where: { or: [{ 'photo.value': { equals: previousId } }, { 'cover.value': { equals: previousId } }] },
          })
          if (!references.docs.length) await req.payload.update({ collection: 'media', id: previousId, user: req.user, overrideAccess: false, req, data: { audience: 'only-me', customAudience: [] } })
        }
        if (!id) continue
        await req.payload.update({
          collection: 'media', id, user: req.user, overrideAccess: false, req,
          data: { audience: image.audience || 'only-me', customAudience: (image.customAudience || []).map((value: unknown) => relationId(value)).filter((id: unknown): id is string => typeof id === 'string') },
        })
      }
      return doc
    }],
  },
  fields: [
    { name: 'owner', type: 'relationship', relationTo: 'users', required: true, index: true, access: { update: () => false } },
    { name: 'legacyId', type: 'text', required: true, index: true, access: { read: ownerFieldRead, update: () => false } },
    { name: 'identityKey', type: 'text', unique: true, index: true, admin: { hidden: true }, access: { read: () => false, create: () => false, update: () => false } },
    { name: 'kind', type: 'select', options: ['Personal', 'Creator', 'Business'], required: true, defaultValue: 'Personal', access: { update: () => false } },
    { name: 'displayName', type: 'text', required: true, maxLength: 80 },
    { name: 'username', type: 'text', required: true, unique: true, index: true, validate: (value: unknown) => typeof value === 'string' && /^[a-z][a-z0-9._]{2,19}$/.test(value) && !['admin', 'help', 'support', 'nmellow'].includes(value) || 'Use 3–20 characters, starting with a letter.' },
    { name: 'category', type: 'text' },
    { name: 'details', type: 'group', fields: personalFields.map(detailField) },
    { name: 'work', type: 'array', maxRows: 20, fields: [{ name: 'fields', type: 'group', fields: workFields.map(detailField) }] },
    { name: 'education', type: 'array', maxRows: 20, fields: [{ name: 'fields', type: 'group', fields: educationFields.map(detailField) }] },
    { name: 'otherLinks', type: 'array', maxRows: 20, fields: [{ name: 'fields', type: 'group', fields: linkFields.map(detailField) }] },
    imageField('photo', 'Profile picture'),
    imageField('cover', 'Cover image'),
    { name: 'photoSource', type: 'upload', relationTo: 'media', access: { read: ownerFieldRead } },
    { name: 'coverSource', type: 'upload', relationTo: 'media', access: { read: ownerFieldRead } },
    cropField('photoCrop'), cropField('coverCrop'),
  ],
}
