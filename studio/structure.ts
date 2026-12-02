import {orderableDocumentListDeskItem} from '@sanity/orderable-document-list'
import {DocumentIcon} from '@sanity/icons/Document'
import {TagIcon} from '@sanity/icons/Tag'
import {UserIcon} from '@sanity/icons/User'
import type {StructureResolver} from 'sanity/structure'
import {CV_ID} from './schemaTypes/documents/cv'

export const structure: StructureResolver = (S, context) =>
  S.list()
    .title('Content')
    .items([
      orderableDocumentListDeskItem({
        type: 'project',
        title: 'Projects',
        icon: DocumentIcon,
        S,
        context,
      }),
      orderableDocumentListDeskItem({
        type: 'discipline',
        title: 'Disciplines',
        icon: TagIcon,
        S,
        context,
      }),
      S.divider(),
      S.listItem()
        .title('CV')
        .icon(UserIcon)
        .id(CV_ID)
        .child(S.document().schemaType('cv').documentId(CV_ID).title('CV')),
    ])
