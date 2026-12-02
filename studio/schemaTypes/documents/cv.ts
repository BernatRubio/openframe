import {UserIcon} from '@sanity/icons/User'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {imageField} from '../fields'

/** The Designer's professional profile. There is exactly one, with the fixed ID `cv`. */
export const CV_ID = 'cv'

export const cv = defineType({
  name: 'cv',
  title: 'CV',
  type: 'document',
  icon: UserIcon,
  fields: [
    defineField({
      name: 'bio',
      title: 'Bio',
      type: 'richText',
      validation: (rule) => rule.required(),
    }),
    imageField('image', 'Portrait', {validation: (rule) => rule.required().assetRequired()}),
    defineField({
      name: 'jobs',
      title: 'Jobs',
      type: 'array',
      of: [defineArrayMember({type: 'job'})],
    }),
    defineField({
      name: 'education',
      title: 'Education',
      type: 'array',
      of: [defineArrayMember({type: 'education'})],
    }),
    defineField({name: 'contact', title: 'Contact', type: 'contact'}),
  ],
  preview: {prepare: () => ({title: 'CV'})},
})
