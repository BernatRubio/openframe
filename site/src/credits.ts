import type {Credit} from 'studio/types'

/** Joins consecutive Credits that share a role, so the role is only written once. */
export function groupByRole(credits: Pick<Credit, 'role' | 'name'>[]) {
  const groups: {role?: string; names: (string | undefined)[]}[] = []
  for (const {role, name} of credits) {
    const last = groups.at(-1)
    if (last && last.role === role) last.names.push(name)
    else groups.push({role, names: [name]})
  }
  return groups
}
