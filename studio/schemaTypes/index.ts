import {cv} from './documents/cv'
import {discipline} from './documents/discipline'
import {project} from './documents/project'
import {book} from './objects/book'
import {caption} from './objects/caption'
import {credit} from './objects/credit'
import {contact, education, job, period} from './objects/cv'
import {link} from './objects/link'
import {manifesto} from './objects/manifesto'
import {reference} from './objects/reference'
import {richText} from './objects/richText'
import {slideshow} from './objects/slideshow'
import {video} from './objects/video'

export const schemaTypes = [
  // Documents
  project,
  discipline,
  cv,
  // Project parts
  video,
  slideshow,
  book,
  manifesto,
  reference,
  // CV parts
  job,
  education,
  period,
  contact,
  // Shared
  caption,
  credit,
  link,
  richText,
]
