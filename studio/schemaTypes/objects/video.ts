import {PlayIcon} from '@sanity/icons/Play'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {VideoInput} from '../../components/VideoInput'
import {placementFields, placementFieldset, placementSubtitle} from '../fields'
import {videoProblem, type VideoStatus} from '../rules'

export const VIDEO_STATUSES = [
  {title: 'Uploading', value: 'uploading'},
  {title: 'Processing', value: 'processing'},
  {title: 'Ready', value: 'ready'},
  {title: 'Failed', value: 'failed'},
] as const

/**
 * A video Visual Media. The video itself lives in R2, never in Sanity (ADR-0003).
 * Every field except the placement toggles and `caption` is written by the video pipeline, not by the Designer,
 * so they're hidden and VideoInput shows them instead.
 */
export const video = defineType({
  name: 'video',
  title: 'Video',
  type: 'object',
  icon: PlayIcon,
  components: {input: VideoInput},
  fieldsets: [placementFieldset],
  fields: [
    defineField({
      name: 'status',
      type: 'string',
      options: {list: [...VIDEO_STATUSES]},
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'sources',
      description: 'Renditions, largest first.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'rendition',
          fields: [
            defineField({name: 'url', type: 'url'}),
            defineField({name: 'width', type: 'number'}),
            defineField({name: 'height', type: 'number'}),
          ],
        }),
      ],
      readOnly: true,
      hidden: true,
    }),
    defineField({name: 'poster', type: 'url', readOnly: true, hidden: true}),
    defineField({
      name: 'duration',
      description: 'Seconds',
      type: 'number',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'aspectRatio',
      description: 'Width ÷ height',
      type: 'number',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'error',
      description: 'Why processing failed',
      type: 'text',
      readOnly: true,
      hidden: true,
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) =>
    rule.custom<{status?: VideoStatus}>((value) => videoProblem(value) ?? true).warning(),
  preview: {
    select: {
      title: 'caption.title',
      status: 'status',
      showInGallery: 'showInGallery',
      showOnHomepage: 'showOnHomepage',
    },
    prepare: ({title, status, showInGallery, showOnHomepage}) => ({
      title: title || 'Video',
      subtitle: [
        VIDEO_STATUSES.find((s) => s.value === status)?.title ?? 'Not uploaded',
        placementSubtitle(showInGallery, showOnHomepage),
      ]
        .filter(Boolean)
        .join(' · '),
      media: PlayIcon,
    }),
  },
})
