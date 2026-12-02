import {defineField, defineType} from 'sanity'
import {imageField} from '../fields'

/**
 * A Project's statement: text, an image, or both. A Manifesto with neither
 * doesn't exist, so leaving both empty means the Project has no Manifesto.
 */
export const manifesto = defineType({
  name: 'manifesto',
  title: 'Manifesto',
  type: 'object',
  description: 'Text, an image, or both. Leave both empty if this Project has no manifesto.',
  fields: [
    defineField({name: 'text', title: 'Text', type: 'richText'}),
    imageField('image', 'Image'),
  ],
})
