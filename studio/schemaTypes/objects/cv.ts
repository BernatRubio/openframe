import {CaseIcon} from '@sanity/icons/Case'
import {EnvelopeIcon} from '@sanity/icons/Envelope'
import {InsertAboveIcon} from '@sanity/icons/InsertAbove'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {yearField} from '../fields'
import {periodProblem} from '../rules'

/** A span of years. No end year means it's ongoing. */
export const period = defineType({
  name: 'period',
  title: 'Period',
  type: 'object',
  options: {columns: 2},
  fields: [
    yearField({name: 'start', title: 'From', required: true}),
    yearField({name: 'end', title: 'To', description: 'Leave empty if ongoing.'}),
  ],
  validation: (rule) =>
    rule.custom<{start?: number; end?: number}>((value) => periodProblem(value) ?? true),
})

const periodSubtitle = (start?: number, end?: number) =>
  start === undefined ? undefined : `${start}–${end ?? 'present'}`

export const job = defineType({
  name: 'job',
  title: 'Job',
  type: 'object',
  icon: CaseIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      description: 'The position held, e.g. Art Director',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'company',
      title: 'Company',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'location', title: 'Location', type: 'string'}),
    defineField({
      name: 'period',
      title: 'Period',
      type: 'period',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'bullets',
      title: 'Bullet points',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
    }),
  ],
  preview: {
    select: {
      title: 'title',
      company: 'company',
      location: 'location',
      start: 'period.start',
      end: 'period.end',
    },
    prepare: ({title, company, location, start, end}) => ({
      title,
      subtitle: [company, periodSubtitle(start, end), location].filter(Boolean).join(' · '),
    }),
  },
})

export const education = defineType({
  name: 'education',
  title: 'Education',
  type: 'object',
  icon: InsertAboveIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'institution',
      title: 'Institution',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'period',
      title: 'Period',
      type: 'period',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {title: 'title', institution: 'institution', start: 'period.start', end: 'period.end'},
    prepare: ({title, institution, start, end}) => ({
      title,
      subtitle: [institution, periodSubtitle(start, end)].filter(Boolean).join(' · '),
    }),
  },
})

export const contact = defineType({
  name: 'contact',
  title: 'Contact',
  type: 'object',
  icon: EnvelopeIcon,
  fields: [
    defineField({
      name: 'instagram',
      title: 'Instagram',
      type: 'url',
      description: 'Full profile URL, e.g. https://www.instagram.com/…',
      validation: (rule) => rule.uri({scheme: ['https']}),
    }),
    defineField({
      name: 'linkedin',
      title: 'LinkedIn',
      type: 'url',
      description: 'Full profile URL, e.g. https://www.linkedin.com/in/…',
      validation: (rule) => rule.uri({scheme: ['https']}),
    }),
    defineField({
      name: 'email',
      title: 'Email',
      type: 'string',
      validation: (rule) => rule.email(),
    }),
  ],
})
