import {defineArrayMember, defineField, defineType} from 'sanity'
import type {Caption} from '../../sanity.types'
import {yearField} from '../fields'

/**
 * Whether a Caption says anything: any field with text, a year, or at least one credit or link. Every field
 * counts, including ones added later.
 */
export function hasCaptionContent(caption: Caption | undefined) {
  if (!caption) return false
  return Object.entries(caption).some(([field, value]) => {
    if (field.startsWith('_') || value === undefined || value === null) return false
    if (typeof value === 'string') return value.trim() !== ''
    if (Array.isArray(value)) return value.length > 0
    return true
  })
}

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
