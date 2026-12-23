// Free of Sanity imports, because the site uses it too.

/**
 * The Disciplines whose sections show a piece of media, once it's switched on: the ones chosen for it, or all of
 * its Project's when none is. A chosen one the Project no longer belongs to doesn't count.
 */
export function disciplinesShowing(
  chosen: string[] | null | undefined,
  projectDisciplines: string[],
) {
  const valid = projectDisciplines.filter((id) => chosen?.includes(id))
  return valid.length > 0 ? valid : projectDisciplines
}

/** What to store after ticking or unticking one. Undefined means all, including any the Project gets later. */
export function toggleDiscipline(
  id: string,
  chosen: string[] | undefined,
  projectDisciplines: string[],
) {
  const showing = disciplinesShowing(chosen, projectDisciplines)
  const next = projectDisciplines.filter((other) =>
    other === id ? !showing.includes(id) : showing.includes(other),
  )
  return next.length === 0 || next.length === projectDisciplines.length ? undefined : next
}
