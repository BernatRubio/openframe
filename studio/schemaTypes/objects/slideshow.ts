import {defineArrayMember, defineField, defineType} from 'sanity'
import {EMPTY_IMAGE, altField, placementFields, placementFieldset} from '../fields'
import type {Slideshow} from '../../sanity.types'
import {hasCaptionContent} from './caption'

// An empty Slideshow means the Project has none (ADR-0006). It's only a problem with a Caption but nothing to show.
function slideshowProblem(slideshow: Slideshow | undefined) {
  return !slideshow?.images?.length && hasCaptionContent(slideshow?.caption)
    ? 'Add at least one image, or clear the caption to leave this Project without a slideshow.'
    : undefined
}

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
      of: [
        defineArrayMember({
          type: 'image',
          options: {hotspot: true},
          fields: [altField],
          validation: (rule) => rule.assetRequired().error(EMPTY_IMAGE),
        }),
      ],
      options: {layout: 'grid'},
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) => rule.custom<Slideshow>((value) => slideshowProblem(value) ?? true),
})
