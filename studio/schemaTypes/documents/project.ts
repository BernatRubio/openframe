import {orderRankField, orderRankOrdering} from '@sanity/orderable-document-list'
import {DocumentIcon} from '@sanity/icons/Document'
import {ImageIcon} from '@sanity/icons/Image'
import {ImagesIcon} from '@sanity/icons/Images'
import {TextIcon} from '@sanity/icons/Text'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  EMPTY_IMAGE,
  altField,
  placementFields,
  placementFieldset,
  placementSubtitle,
  yearField,
} from '../fields'
import {PROJECT_TYPES} from '../projectTypes'

const projectTypeValues: readonly string[] = PROJECT_TYPES.map((t) => t.value)

// Types are a fixed list in code (ADR-0006). A Project can still hold one removed from it since.
const projectTypeProblem = (value: string | undefined) =>
  value !== undefined && !projectTypeValues.includes(value)
    ? `"${value}" is no longer a Project type. Pick one from the list.`
    : undefined

/** A single piece of work presented on the site. Its structure is fixed (ADR-0001). */
export const project = defineType({
  name: 'project',
  title: 'Project',
  type: 'document',
  icon: DocumentIcon,
  orderings: [
    orderRankOrdering,
    {title: 'Year, newest first', name: 'yearDesc', by: [{field: 'year', direction: 'desc'}]},
  ],
  groups: [
    {name: 'details', title: 'Details', default: true},
    {name: 'media', title: 'Media', icon: ImagesIcon},
    {name: 'text', title: 'Manifesto & references', icon: TextIcon},
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'details',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      type: 'slug',
      description: 'The Project’s address on the site. Generate it from the title.',
      group: 'details',
      options: {source: 'title'},
      validation: (rule) => rule.required(),
    }),
    {...yearField({required: true}), group: 'details'},
    defineField({
      name: 'type',
      title: 'Type',
      type: 'string',
      group: 'details',
      options: {list: [...PROJECT_TYPES], layout: 'dropdown'},
      validation: (rule) =>
        rule.required().custom<string>((value) => projectTypeProblem(value) ?? true),
    }),
    defineField({
      name: 'disciplines',
      title: 'Disciplines',
      type: 'array',
      group: 'details',
      of: [defineArrayMember({type: 'reference', to: [{type: 'discipline'}]})],
      validation: (rule) => rule.required().min(1).unique(),
    }),
    defineField({
      name: 'credits',
      title: 'Credits',
      type: 'array',
      group: 'details',
      of: [defineArrayMember({type: 'credit'})],
    }),
    defineField({
      name: 'visualMedia',
      title: 'Visual media',
      description: 'Images and videos, in the order they appear.',
      type: 'array',
      group: 'media',
      of: [
        defineArrayMember({
          type: 'image',
          title: 'Image',
          icon: ImageIcon,
          options: {hotspot: true},
          validation: (rule) => rule.assetRequired().error(EMPTY_IMAGE),
          fieldsets: [placementFieldset],
          fields: [
            altField,
            ...placementFields,
            defineField({name: 'caption', title: 'Caption', type: 'caption'}),
          ],
          preview: {
            select: {
              title: 'caption.title',
              media: 'asset',
              showInDiscipline: 'showInDiscipline',
              showOnHomepage: 'showOnHomepage',
            },
            prepare: ({title, media, showInDiscipline, showOnHomepage}) => ({
              title: title || 'Image',
              subtitle: placementSubtitle(showInDiscipline, showOnHomepage),
              media,
            }),
          },
        }),
        defineArrayMember({type: 'video'}),
      ],
    }),
    defineField({name: 'slideshow', title: 'Slideshow', type: 'slideshow', group: 'media'}),
    defineField({name: 'book', title: 'Book', type: 'book', group: 'media'}),
    defineField({name: 'manifesto', title: 'Manifesto', type: 'manifesto', group: 'text'}),
    defineField({
      name: 'references',
      title: 'References',
      type: 'array',
      group: 'text',
      of: [defineArrayMember({type: 'projectReference'})],
    }),
    orderRankField({type: 'project'}),
  ],
  preview: {
    select: {title: 'title', year: 'year', type: 'type', media: 'visualMedia.0.asset'},
    prepare: ({title, year, type, media}) => ({
      title,
      subtitle: [year, PROJECT_TYPES.find((t) => t.value === type)?.title]
        .filter(Boolean)
        .join(' · '),
      media: media ?? DocumentIcon,
    }),
  },
})
