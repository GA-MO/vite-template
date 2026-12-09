const BUDDHIST_DATE = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
})

export function formatBuddhistDate(date: Date): string {
  return BUDDHIST_DATE.format(date)
}
