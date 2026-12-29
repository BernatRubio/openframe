import {defineArrayMember, defineField, type FieldDefinition} from 'sanity'
import {DisciplinesInput} from '../components/DisciplinesInput'

const MIN_YEAR = 1900
// Read when the Studio loads, so next year is allowed for upcoming work.
const maxYear = () => new Date().getFullYear() + 1

/** A year-only date (see ADR-0006). */
export const yearField = ({required = false} = {}) =>
  defineField({
    name: 'year',
    title: 'Year',
    type: 'number',
    validation: (rule) => {
      const year = rule.integer().min(MIN_YEAR).max(maxYear())
      return required ? year.required() : year
    },
  })

/**
 * A month and year, picked from a calendar (ADR-0006). Sanity stores a full date, but the
 * day is ignored everywhere.
 */
export const yearMonthField = ({
  name,
  title,
  description,
  required = false,
}: {
  name: string
  title: string
  description?: string
  required?: boolean
}) =>
  defineField({
    name,
    title,
    description,
    type: 'date',
    options: {dateFormat: 'MMM YYYY'},
    validation: (rule) => {
      const date = rule.min(`${MIN_YEAR}-01-01`).max(`${maxYear()}-12-31`)
      return required ? date.required() : date
    },
  })

/**
 * Where a piece of media appears beyond its Project. New media starts with both on. A missing value still means
 * off, as the Studio shows it.
 */
export const placementFieldset = {
  name: 'placement',
  title: 'Show on the site',
  options: {columns: 2},
}

export const placementFields = [
  defineField({
    name: 'showInDiscipline',
    title: 'Show in Discipline section',
    type: 'boolean',
    fieldset: 'placement',
    initialValue: true,
  }),
  defineField({
    name: 'showOnHomepage',
    title: 'Show on Homepage',
    type: 'boolean',
    fieldset: 'placement',
    initialValue: true,
  }),
  // Empty means all of the Project's Disciplines (see placement.ts).
  defineField({
    name: 'onlyInDisciplines',
    title: 'Which Discipline sections',
    type: 'array',
    fieldset: 'placement',
    of: [defineArrayMember({type: 'reference', to: [{type: 'discipline'}]})],
    components: {input: DisciplinesInput},
    // There's only something to choose when the Project has several.
    hidden: ({document, parent}) =>
      !parent?.showInDiscipline || ((document?.disciplines as unknown[])?.length ?? 0) < 2,
  }),
]

/** "Discipline · Homepage", for a preview subtitle. Undefined when shown in neither. */
export const placementSubtitle = (showInDiscipline?: boolean, showOnHomepage?: boolean) =>
  [showInDiscipline && 'Discipline', showOnHomepage && 'Homepage'].filter(Boolean).join(' · ') ||
  undefined

const MISSING_ALT = 'Describe this image, or people who can’t see it won’t know what it shows.'

/** Alt text is content too: the Designer knows best what an image shows. */
export const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'string',
  description:
    'Describes the image for people who can’t see it, and for search engines. Say what it shows in a sentence.',
  // Only a warning, so a missing text never stops the Designer from publishing.
  validation: (rule) =>
    rule
      .custom<string>((alt, {parent}) =>
        alt?.trim() || !(parent as {asset?: unknown} | undefined)?.asset ? true : MISSING_ALT,
      )
      .warning(),
})

/** For images in a list, where an entry can be left without a file. */
export const EMPTY_IMAGE = 'This entry has no image. Add one, or remove the entry.'

/** An image the Designer uploads at full resolution, with a hotspot for cropping (ADR-0001). */
export const imageField = (
  name: string,
  title: string,
  extra: Partial<FieldDefinition<'image'>> = {},
) =>
  defineField({
    name,
    title,
    type: 'image',
    options: {hotspot: true},
    fields: [altField],
    ...extra,
  } as FieldDefinition<'image'>)
