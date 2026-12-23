import {PlayIcon} from '@sanity/icons/Play'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {VideoInput} from '../../components/VideoInput'
import {placementFields, placementFieldset, placementSubtitle} from '../fields'
import type {Video, VideoField, VideoStatus} from 'video'
import type {Video as StoredVideo} from '../../sanity.types'

// The video package's Video must fit what this schema stores, so renaming a pipeline field on either side, or
// changing its type, fails to compile instead of silently desynchronising the Action and the Studio.
type StoredVideoFits = Video extends Pick<StoredVideo, keyof Video> ? true : never
const storedVideoFits: StoredVideoFits = true
void storedVideoFits

const videoProblem = (video: Video | undefined) =>
  video?.status === 'ready'
    ? undefined
    : "This video isn't ready yet, so it won't appear on the site."

export const VIDEO_STATUSES = [
  {title: 'Uploading', value: 'uploading'},
  {title: 'Processing', value: 'processing'},
  {title: 'Ready', value: 'ready'},
  {title: 'Failed', value: 'failed'},
] as const satisfies readonly {title: string; value: VideoStatus}[]

/**
 * A video Visual Media. The video itself lives in R2, never in Sanity (ADR-0003).
 * Every field except `poster`, the placement toggles and `caption` is written by the video pipeline, not by the
 * Designer, so they're hidden and VideoInput shows them instead.
 *
 * Renditions and the automatic Poster are stored as R2 object keys, not URLs. The Studio and the site prepend
 * the bucket's public address, so moving to a custom domain needs no migration.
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
      name: 'status' satisfies VideoField,
      type: 'string',
      options: {list: [...VIDEO_STATUSES]},
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'uploadId' satisfies VideoField,
      description: 'Names this upload in R2 and lets the pipeline find the video again.',
      type: 'string',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'sources' satisfies VideoField,
      description: 'Renditions, largest first.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'rendition',
          fields: [
            defineField({name: 'key', description: 'R2 object key', type: 'string'}),
            defineField({name: 'width', type: 'number'}),
            defineField({name: 'height', type: 'number'}),
          ],
        }),
      ],
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'posterKey' satisfies VideoField,
      description: 'R2 object key of the frame the pipeline picked',
      type: 'string',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'duration' satisfies VideoField,
      description: 'Seconds',
      type: 'number',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'aspectRatio' satisfies VideoField,
      description: 'Width ÷ height',
      type: 'number',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'error' satisfies VideoField,
      description: 'Why processing failed',
      type: 'text',
      readOnly: true,
      hidden: true,
    }),
    defineField({
      name: 'poster',
      title: 'Poster',
      description:
        'Optional. Shown before the video plays, replacing the frame picked automatically.',
      type: 'image',
      options: {hotspot: true},
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) => rule.custom<Video>((value) => videoProblem(value) ?? true).warning(),
  preview: {
    select: {
      title: 'caption.title',
      status: 'status',
      showInDiscipline: 'showInDiscipline',
      showOnHomepage: 'showOnHomepage',
      poster: 'poster',
    },
    prepare: ({title, status, showInDiscipline, showOnHomepage, poster}) => ({
      title: title || 'Video',
      subtitle: [
        VIDEO_STATUSES.find((s) => s.value === status)?.title ?? 'Not uploaded',
        placementSubtitle(showInDiscipline, showOnHomepage),
      ]
        .filter(Boolean)
        .join(' · '),
      media: poster?.asset ? poster : PlayIcon,
    }),
  },
})
