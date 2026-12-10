export type SearchOption = {
  id: string
  label: string
  value?: string
  description?: string
  keywords?: string
  disabled?: boolean
  selected?: boolean
  /** Presentation only: distinguish topic labels in mixed search results. */
  topicLabel?: boolean
  onSelect?: () => void
}

export function filterSearchOptions(options: readonly SearchOption[], query: string) {
  const term = query.trim().toLocaleLowerCase()
  return options.filter(option => !term || [option.label, option.description, option.keywords].some(value => value?.toLocaleLowerCase().includes(term)))
}

export function nextSearchIndex(options: readonly SearchOption[], current: number, direction: 1 | -1) {
  if (!options.length) return -1
  let index = current < 0 ? (direction === 1 ? -1 : 0) : current
  for (let count = 0; count < options.length; count++) {
    index = (index + direction + options.length) % options.length
    if (!options[index].disabled) return index
  }
  return -1
}
