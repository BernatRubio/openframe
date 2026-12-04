import {defineArrayMember, defineField, defineType} from 'sanity'
import {altField, placementFields, placementFieldset} from '../fields'
import {slideshowProblem, type SlideshowValue} from '../rules'

export const slideshow = defineType({
  name: 'slideshow',
  title: 'Slideshow',
  type: 'object',
  description: 'Images viewed one at a time, in this order. Leave empty if this Project has none.',
  fieldsets: [placementFieldset],
  fields: [
    defineField({
      name: 'images',
      title: 'Images',
      type: 'array',
      of: [defineArrayMember({type: 'image', options: {hotspot: true}, fields: [altField]})],
      options: {layout: 'grid'},
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) => rule.custom<SlideshowValue>((value) => slideshowProblem(value) ?? true),
})
