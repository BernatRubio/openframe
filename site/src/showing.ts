// What appears where: the media of the Homepage and of each Discipline section, and the Menu.
import type {DisciplinesQueryResult} from 'studio/types'
import {mediaOf, type Media} from './media.ts'

type Discipline = DisciplinesQueryResult[number]
type Project = Parameters<typeof mediaOf>[0] & {title: string; slug: string}

/** A piece of media and the Project it opens. */
export type Item = {title: string; slug: string; media: Media}

const itemsOf = (projects: Project[], isShown: (media: Media) => boolean): Item[] =>
  projects.flatMap((project) =>
    mediaOf(project)
      .filter(isShown)
      .map((media) => ({title: project.title, slug: project.slug, media})),
  )

export const homepageItems = (projects: Project[]) =>
  itemsOf(projects, (media) => media.showOnHomepage)

export const disciplineItems = (projects: Project[], disciplineId: string) =>
  itemsOf(projects, (media) => media.disciplineIds.includes(disciplineId))

/**
 * The Menu's Disciplines, as seen from the page at `path`. The ones that page belongs to list their Projects.
 * `current` is an `aria-current` value: "page" is the page itself, "true" a Discipline of the open Project.
 */
export function menuOf(
  disciplines: Discipline[],
  projects: Pick<Project, 'title' | 'slug' | 'disciplineIds'>[],
  path: string,
) {
  const open = projects.find(({slug}) => path === `/projects/${slug}`)
  return disciplines
    .filter(({showInMenu}) => showInMenu)
    .map(({_id, name, slug}) => {
      const href = `/disciplines/${slug}`
      const current =
        path === href
          ? ('page' as const)
          : open?.disciplineIds?.includes(_id)
            ? ('true' as const)
            : undefined
      return {
        name,
        href,
        current,
        projects: current
          ? projects
              .filter(({disciplineIds}) => disciplineIds?.includes(_id))
              .map((project) => ({
                title: project.title,
                href: `/projects/${project.slug}`,
                current: project === open ? ('page' as const) : undefined,
              }))
          : [],
      }
    })
}
