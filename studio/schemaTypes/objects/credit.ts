import {UsersIcon} from '@sanity/icons/Users'
import {defineField, defineType} from 'sanity'

export const credit = defineType({
  name: 'credit',
  title: 'Credit',
  type: 'object',
  icon: UsersIcon,
  fields: [
    defineField({
      name: 'role',
      title: 'Role',
      type: 'string',
      description: 'e.g. Author, Photography, Curation',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'name',
      title: 'Name',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {select: {title: 'name', subtitle: 'role'}},
})
