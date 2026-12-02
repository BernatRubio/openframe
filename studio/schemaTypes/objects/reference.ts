import {BookIcon} from '@sanity/icons/Book'
import {defineArrayMember, defineField, defineType} from 'sanity'

/** An external source a Project draws on. */
export const reference = defineType({
  // `reference` is a built-in Sanity type, so the schema name differs from the domain term.
  name: 'projectReference',
  title: 'Reference',
  type: 'object',
  icon: BookIcon,
  fields: [
    defineField({
      name: 'description',
      title: 'Description',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'links',
      title: 'Links',
      type: 'array',
      of: [defineArrayMember({type: 'link'})],
    }),
  ],
  preview: {select: {title: 'description'}},
})
