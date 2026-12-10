import type { Access, CollectionConfig, Where } from 'payload'
import { appUserOnly, isAppUser } from '@/access/profile-access'
import { relationId } from '@/profile/model'

const participantAccess: Access = ({ req }) => {
  if (!isAppUser(req.user)) return false
  const where: Where = { or: [{ actor: { equals: req.user.id } }, { target: { equals: req.user.id } }] }
  return where
}

export const ProfileRelationships: CollectionConfig = {
  slug: 'profile-relationships',
  admin: { useAsTitle: 'kind' },
  access: {
    create: appUserOnly,
    read: participantAccess,
    update: ({ req }) => isAppUser(req.user) ? { target: { equals: req.user.id } } : false,
    delete: participantAccess,
  },
  hooks: {
    beforeChange: [({ data, operation, originalDoc, req }) => {
      if (!isAppUser(req.user)) return data
      if (operation === 'create') {
        data.actor = req.user.id
        data.accepted = data.kind === 'follow'
      } else {
        data.actor = originalDoc.actor
        data.target = originalDoc.target
        data.kind = originalDoc.kind
        if (relationId(originalDoc.target) !== req.user.id) throw new Error('Only the recipient can accept a connection.')
      }
      if (relationId(data.target) === relationId(data.actor)) throw new Error('A relationship must be with another person.')
      return data
    }],
  },
  fields: [
    { name: 'actor', type: 'relationship', relationTo: 'users', required: true, index: true, access: { update: () => false } },
    { name: 'target', type: 'relationship', relationTo: 'users', required: true, index: true, access: { update: () => false } },
    { name: 'kind', type: 'select', options: ['follow', 'connection'], required: true, access: { update: () => false } },
    { name: 'accepted', type: 'checkbox', defaultValue: false, access: { create: () => false } },
  ],
}
