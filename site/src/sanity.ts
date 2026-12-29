import {createClient} from '@sanity/client'
import {SANITY_DATASET, SANITY_PROJECT_ID} from 'astro:env/server'
import {defineQuery} from 'groq'
import type {CvQueryResult, DisciplinesQueryResult, ProjectsQueryResult} from 'studio/types'
import {renderBook} from './book.ts'

const client = createClient({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  apiVersion: '2026-12-01',
  // The site is rebuilt right after the Designer publishes, when the CDN could still be stale.
  useCdn: false,
})

// The Studio requires these fields, but the API doesn't: the fallbacks keep an incomplete document from
// breaking the build.
const disciplinesQuery = defineQuery(`
  *[_type == "discipline"] | order(orderRank) {
    _id,
    "name": coalesce(name, "Untitled"),
    "slug": coalesce(slug.current, _id),
    showInMenu
  }
`)

// What Image.astro needs. Sanity applies the Designer's crop when the URL carries it.
const imageFields = `
  asset, crop, hotspot, alt,
  "dimensions": asset->metadata.dimensions{width, height},
  "lqip": select(asset->metadata.isOpaque => asset->metadata.lqip)
`

const placementFields = `"onlyIn": onlyInDisciplines[]._ref`

const projectsQuery = defineQuery(`
  *[_type == "project"] | order(orderRank) {
    "title": coalesce(title, "Untitled"),
    "slug": coalesce(slug.current, _id),
    year,
    type,
    credits,
    "disciplineIds": disciplines[]._ref,
    visualMedia[]{
      _key, _type, caption, showInDiscipline, showOnHomepage, ${placementFields},
      status, aspectRatio, sources, posterKey, poster{${imageFields}},
      ${imageFields}
    },
    slideshow{
      caption, showInDiscipline, showOnHomepage, ${placementFields},
      images[defined(asset)]{_key, ${imageFields}}
    },
    book{caption, showInDiscipline, showOnHomepage, ${placementFields}, "pdf": pdf.asset->{_id, url}},
    manifesto{text, image{${imageFields}}},
    references
  }
`)

const cvQuery = defineQuery(`
  *[_type == "cv"][0] {
    bio, jobs, education, contact,
    image{${imageFields}}
  }
`)

/** Reads once per build, so every page shows the same content. `astro dev` reads again for each page. */
function oncePerBuild<T>(read: () => Promise<T>) {
  let result: Promise<T> | undefined
  return () => (import.meta.env.DEV ? read() : (result ??= read()))
}

export const getDisciplines = oncePerBuild(() =>
  client.fetch<DisciplinesQueryResult>(disciplinesQuery),
)
export const getCv = oncePerBuild(() => client.fetch<CvQueryResult>(cvQuery))

/** The Projects, with their Books' pages rendered. */
export const getProjects = oncePerBuild(async () => {
  const projects = await client.fetch<ProjectsQueryResult>(projectsQuery)
  const withBooks = []
  // One Book at a time: a PDF and its pages take hundreds of MB of memory.
  for (const {book, ...project} of projects) {
    const rendered = book?.pdf ? await renderBook(book.pdf) : null
    withBooks.push({...project, book: book && {...book, rendered}})
  }
  return withBooks
})
