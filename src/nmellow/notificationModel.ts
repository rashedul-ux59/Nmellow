export type NotificationItem = {
  id: string
  initials: string
  sender: string
  description: string
  time: string
  tone: string
  category: string
  unread: boolean
}

// The existing Notifications page's records, shared rather than duplicated.
export const initialNotifications: NotificationItem[] = [
  { id: 'priya-follow', initials: 'PN', sender: 'Priya Nair', description: 'started following you.', time: '12m', tone: 'gold', category: 'Follows', unread: true },
  { id: 'maya-reaction', initials: 'MC', sender: 'Maya Chen', description: 'found your post insightful.', time: '34m', tone: 'plum', category: 'Reactions', unread: true },
  { id: 'jonas-discussion', initials: 'JL', sender: 'Jonas Lind', description: 'discussed: “This distinction is so useful.”', time: '2h', tone: 'forest', category: 'Discussions', unread: false },
  { id: 'designers-discussion', initials: 'PD', sender: 'Product Designers', description: 'has a new discussion you may value.', time: '5h', tone: 'navy', category: 'Communities', unread: false },
]

export function markNotificationsRead(items: NotificationItem[], id?: string) {
  return items.map(item => !id || item.id === id ? { ...item, unread: false } : item)
}

export function filterNotifications(items: NotificationItem[], filter: string) {
  return items.filter(item => filter === 'All' || (filter === 'Unread' ? item.unread : item.category === filter))
}

export type NotificationActions = {
  notifications: NotificationItem[]
  followedBack: boolean
  onFollowBack: () => void
  onRead: (id?: string) => void
  onOpenNotification: (item: NotificationItem) => void
}
