import {defineField, type FieldDefinition} from 'sanity'

const MIN_YEAR = 1900
// Read when the Studio loads, so next year is allowed for upcoming work.
const maxYear = () => new Date().getFullYear() + 1

/** A year-only date (see ADR-0006). */
export const yearField = ({
  name = 'year',
  title = 'Year',
  description,
  required = false,
}: {name?: string; title?: string; description?: string; required?: boolean} = {}) =>
  defineField({
    name,
    title,
    description,
    type: 'number',
    validation: (rule) => {
      const year = rule.integer().min(MIN_YEAR).max(maxYear())
      return required ? year.required() : year
    },
  })

/** Alt text is content too: the Designer knows best what an image shows. */
export const altField = defineField({
  name: 'alt',
  title: 'Alt text',
  type: 'string',
  description:
    'Describes the image for people who can’t see it, and for search engines. Leave empty if it’s purely decorative.',
})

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
