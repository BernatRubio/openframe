import {CaseIcon} from '@sanity/icons/Case'
import {EnvelopeIcon} from '@sanity/icons/Envelope'
import {InsertAboveIcon} from '@sanity/icons/InsertAbove'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {yearMonthField} from '../fields'
import {formatPeriod, yearMonth, type PeriodValue} from '../period'

function periodProblem(period: PeriodValue | undefined) {
  if (!period?.start || !period.end) return undefined
  return yearMonth(period.end) < yearMonth(period.start)
    ? "The end can't be before the start."
    : undefined
}

/**
 * A Job's or Education's period. Its rule is set here rather than on the type, because a field's own
 * validation replaces its type's.
 */
const periodField = defineField({
  name: 'period',
  title: 'Period',
  type: 'period',
  validation: (rule) =>
    rule.required().custom<PeriodValue>((value) => periodProblem(value) ?? true),
})

/** From one month and year to another (ADR-0006). No end means it's ongoing. */
export const period = defineType({
  name: 'period',
  title: 'Period',
  type: 'object',
  options: {columns: 2},
  fields: [
    yearMonthField({
      name: 'start',
      title: 'From',
      description: 'Only the month and year are shown.',
      required: true,
    }),
    yearMonthField({name: 'end', title: 'To', description: 'Leave empty if ongoing.'}),
  ],
})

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
    periodField,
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
      period: 'period',
    },
    prepare: ({title, company, location, period}) => ({
      title,
      subtitle: [company, formatPeriod(period), location].filter(Boolean).join(' · '),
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
    periodField,
  ],
  preview: {
    select: {title: 'title', institution: 'institution', period: 'period'},
    prepare: ({title, institution, period}) => ({
      title,
      subtitle: [institution, formatPeriod(period)].filter(Boolean).join(' · '),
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
      title: 'Instagram accounts',
      type: 'array',
      description: 'Full profile URLs, e.g. https://www.instagram.com/…',
      of: [
        defineArrayMember({
          type: 'url',
          validation: (rule) => rule.uri({scheme: ['https']}),
        }),
      ],
      validation: (rule) => rule.unique(),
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
