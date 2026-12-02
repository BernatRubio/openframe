import {defineArrayMember, defineField, defineType} from 'sanity'
import {yearField} from '../fields'

/** Descriptive information attached to a Visual Media, Slideshow or Book. Every field is optional. */
export const caption = defineType({
  name: 'caption',
  title: 'Caption',
  type: 'object',
  options: {collapsible: true, collapsed: false},
  fields: [
    defineField({name: 'title', title: 'Title', type: 'string'}),
    defineField({name: 'description', title: 'Description', type: 'text', rows: 3}),
    defineField({
      name: 'credits',
      title: 'Credits',
      type: 'array',
      of: [defineArrayMember({type: 'credit'})],
    }),
    yearField(),
    defineField({name: 'location', title: 'Location', type: 'string'}),
    defineField({
      name: 'links',
      title: 'Links',
      type: 'array',
      of: [defineArrayMember({type: 'link'})],
    }),
  ],
})
