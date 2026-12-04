import {defineField, defineType} from 'sanity'
import {placementFields, placementFieldset} from '../fields'
import {bookProblem, type BookValue} from '../rules'

/** A publication supplied as one PDF, shown as pages you can flip (ADR-0004). */
export const book = defineType({
  name: 'book',
  title: 'Book',
  type: 'object',
  description: 'Leave empty if this Project has no book.',
  fieldsets: [placementFieldset],
  fields: [
    defineField({
      name: 'pdf',
      title: 'PDF',
      type: 'file',
      description: 'Visitors download the whole PDF, so export it for screen, not for print.',
      options: {accept: 'application/pdf'},
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) => rule.custom<BookValue>((value) => bookProblem(value) ?? true),
})
