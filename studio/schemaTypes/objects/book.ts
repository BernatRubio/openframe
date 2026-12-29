import {defineField, defineType} from 'sanity'
import {placementFields, placementFieldset} from '../fields'
import type {Book} from '../../sanity.types'
import {hasCaptionContent} from './caption'

// An empty Book means the Project has none (ADR-0006). It's only a problem with a Caption but no PDF.
function bookProblem(book: Book | undefined) {
  return !book?.pdf?.asset && hasCaptionContent(book?.caption)
    ? 'Upload the PDF, or clear the caption to leave this Project without a book.'
    : undefined
}

/** A publication supplied as one PDF, shown as pages you can flip (ADR-0009). */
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
      description:
        'Shown as pages you can flip. A new PDF takes a little longer to appear on the site.',
      options: {accept: 'application/pdf'},
    }),
    ...placementFields,
    defineField({name: 'caption', title: 'Caption', type: 'caption'}),
  ],
  validation: (rule) => rule.custom<Book>((value) => bookProblem(value) ?? true),
})
