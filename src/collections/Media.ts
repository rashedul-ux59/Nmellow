import type { CollectionConfig } from 'payload'
import { createFolderField, createTagField } from 'payload'
import { isAppUser, mediaRead } from '@/access/profile-access'
import { audienceOptions } from '@/profile/model'
import { invalidatePages } from '@/page-feature/cache'
import { invalidateCommunities } from '@/community-feature/cache'

export const Media: CollectionConfig = {
  slug: 'media',
  access: {
    read: mediaRead,
    create: ({ req }) => isAppUser(req.user) || req.user?.collection === 'admins',
    update: ({ req }) => isAppUser(req.user) ? { owner: { equals: req.user.id } } : req.user?.collection === 'admins',
    delete: ({ req }) => isAppUser(req.user) ? { owner: { equals: req.user.id } } : req.user?.collection === 'admins',
  },
  hooks: {
    afterChange: [async ({ doc, req }) => {
      const communities = await req.payload.find({ collection: 'communities', req, user: req.user, overrideAccess: false, depth: 0, pagination: false, where: { or: [{ photo: { equals: doc.id } }, { cover: { equals: doc.id } }] }, select: { slug: true } })
      if (communities.docs.length) invalidateCommunities(...communities.docs.map(community => community.slug))
      const pages = await req.payload.find({ collection: 'pages', req, user: req.user, overrideAccess: false, depth: 0, pagination: false, where: { or: [{ photo: { equals: doc.id } }, { cover: { equals: doc.id } }] }, select: { slug: true } })
      const posts = await req.payload.find({ collection: 'page-posts', req, user: req.user, overrideAccess: false, depth: 1, pagination: false, where: { image: { equals: doc.id } } })
      invalidatePages(...pages.docs.map(page => page.slug), ...posts.docs.map(post => typeof post.page === 'object' ? post.page.slug : undefined))
      return doc
    }],
    afterDelete: [async () => { invalidatePages(); invalidateCommunities() }],
    beforeChange: [({ data, operation, originalDoc, req }) => {
      if (isAppUser(req.user)) data.owner = operation === 'create' ? req.user.id : originalDoc.owner
      return data
    }],
  },
  fields: [
    { name: 'owner', type: 'relationship', relationTo: 'users', index: true, access: { update: () => false } },
    { name: 'audience', type: 'select', options: audienceOptions.map(({ value, label }) => ({ value, label })), defaultValue: 'only-me' },
    { name: 'customAudience', type: 'relationship', relationTo: 'profiles', hasMany: true, maxDepth: 0 },
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
    createFolderField({ relationTo: 'folders' }),
    createTagField({ relationTo: 'tags' }),
  ],
  upload: {
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, no-store')
      return headers
    },
  },
}
