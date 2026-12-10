import type { CollectionConfig, Where } from 'payload'
import { isAppUser } from '@/access/profile-access'
import { communityInviteEmail } from '@/community-feature/access'

export const Users: CollectionConfig = {
  slug: 'users',
  auth: { tokenExpiration: 60 * 60 * 24 * 7, maxLoginAttempts: 8, lockTime: 10 * 60 * 1000 },
  admin: { useAsTitle: 'name' },
  access: {
    admin: () => false,
    create: () => true,
    read: async ({ req }): Promise<Where | false> => {
      if (!isAppUser(req.user)) return false
      const email = await communityInviteEmail(req)
      return email ? { or: [{ id: { equals: req.user.id } }, { email: { equals: email } }] } : { id: { equals: req.user.id } }
    },
    update: ({ req }) => isAppUser(req.user) ? { id: { equals: req.user.id } } : false,
    delete: () => false,
  },
  fields: [
    { name: 'name', type: 'text', maxLength: 80 },
    { name: 'email', type: 'email', required: true, access: { read: async ({ req, doc }) => isAppUser(req.user) && (req.user.id === doc?.id || !!await communityInviteEmail(req)) } },
  ],
}
