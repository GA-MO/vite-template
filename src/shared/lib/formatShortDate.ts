const SHORT_DATE = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric'
})

export function formatShortDate(date: Date): string {
  return SHORT_DATE.format(date)
}
