// Free of Sanity imports, because the site uses it too.

/** A period's start and end are ISO dates, of which only the month and year count (ADR-0006). */
export type PeriodValue = {start?: string; end?: string}

export const yearMonth = (date: string) => date.slice(0, 7)

/** "Mar 2023–present". Undefined until the period has a start. */
export function formatPeriod(period: PeriodValue | undefined) {
  if (!period?.start) return undefined
  const format = (date: string) =>
    new Date(`${yearMonth(date)}-01T00:00:00Z`).toLocaleDateString('en', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  return `${format(period.start)}–${period.end ? format(period.end) : 'present'}`
}
