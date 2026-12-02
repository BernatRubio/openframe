import {orderRankField, orderRankOrdering} from '@sanity/orderable-document-list'
import {TagIcon} from '@sanity/icons/Tag'
import {defineField, defineType} from 'sanity'

/** A field of practice the Designer works in, used to group Projects (ADR-0005). */
export const discipline = defineType({
  name: 'discipline',
  title: 'Discipline',
  type: 'document',
  icon: TagIcon,
  orderings: [orderRankOrdering],
  fields: [
    // The entity graph calls this property "type": it's the Discipline's name.
    defineField({
      name: 'name',
      title: 'Name',
      type: 'string',
      description: 'e.g. Photography, Scenography',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      description: 'The Discipline’s address on the site. Generate it from the name.',
      options: {source: 'name'},
      validation: (rule) => rule.required(),
    }),
    orderRankField({type: 'discipline'}),
  ],
  preview: {select: {title: 'name'}},
})
