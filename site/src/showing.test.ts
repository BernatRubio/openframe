import {expect, it} from 'vitest'
import {disciplineItems, homepageItems, menuOf} from './showing.ts'

const disciplines = [
  {_id: 'fashion', name: 'fashion design', slug: 'fashion-design', showInMenu: true},
  {_id: 'music', name: 'music', slug: 'music', showInMenu: false},
  {_id: 'editorial', name: 'editorial design', slug: 'editorial-design', showInMenu: true},
]
const project = (slug: string, disciplineIds: string[] | null) => ({
  title: slug.toUpperCase(),
  slug,
  disciplineIds,
})
const projects = [
  project('averno', ['fashion', 'editorial']),
  project('incubus', ['fashion']),
  project('unfinished', null),
]
/** Each Discipline's `current`, then its Projects, with the open one marked. */
const menuAt = (path: string) =>
  menuOf(disciplines, projects, path).map(({name, current, projects}) => [
    name,
    current,
    projects.map(({href, current}) => (current ? `${href} (${current})` : href)),
  ])

it('lists only the Disciplines chosen for the Menu, closed', () => {
  const closed = [
    ['fashion design', undefined, []],
    ['editorial design', undefined, []],
  ]
  expect(menuAt('')).toEqual(closed)
  expect(menuAt('/disciplines/music')).toEqual(closed)
  expect(menuAt('/projects/unfinished')).toEqual(closed)
})

it('opens the Discipline of its own page, with its Projects in Studio order', () => {
  expect(menuAt('/disciplines/fashion-design')).toEqual([
    ['fashion design', 'page', ['/projects/averno', '/projects/incubus']],
    ['editorial design', undefined, []],
  ])
})

it('opens every Discipline of the open Project, and marks it in each', () => {
  expect(menuAt('/projects/averno')).toEqual([
    ['fashion design', 'true', ['/projects/averno (page)', '/projects/incubus']],
    ['editorial design', 'true', ['/projects/averno (page)']],
  ])
})

it('shows each piece of media only where the Designer placed it', () => {
  const book = (key: string, placement: {showInDiscipline: boolean; showOnHomepage: boolean}) => ({
    ...project(key, ['fashion', 'editorial']),
    visualMedia: null,
    slideshow: null,
    book: {
      ...placement,
      caption: null,
      onlyIn: ['fashion'],
      rendered: {ratio: 1, cover: {src: `${key}.webp`, srcset: ''}, pages: []},
    },
  })
  const all = [
    book('home', {showInDiscipline: false, showOnHomepage: true}),
    book('section', {showInDiscipline: true, showOnHomepage: false}),
  ]
  const slugs = (items: {slug: string}[]) => items.map(({slug}) => slug)
  expect(slugs(homepageItems(all))).toEqual(['home'])
  expect(slugs(disciplineItems(all, 'fashion'))).toEqual(['section'])
  expect(slugs(disciplineItems(all, 'editorial'))).toEqual([])
})
