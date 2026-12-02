import {visionTool} from '@sanity/vision'
import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {dataset, projectId} from './env'
import {CV_ID} from './schemaTypes/documents/cv'
import {schemaTypes} from './schemaTypes'
import {structure} from './structure'

// Actions that would leave the site without its one CV.
const SINGLETON_HIDDEN_ACTIONS = new Set(['unpublish', 'delete', 'duplicate'])

export default defineConfig({
  name: 'default',
  title: 'openframe',
  projectId,
  dataset,

  plugins: [
    structureTool({structure}),
    // GROQ playground, for the Developer to try the site's queries.
    visionTool(),
  ],

  schema: {
    types: schemaTypes,
    // The CV is reached from its own menu item; it can't be created as a new document.
    templates: (templates) => templates.filter(({schemaType}) => schemaType !== 'cv'),
  },

  document: {
    actions: (actions, {schemaType}) =>
      schemaType === 'cv'
        ? actions.filter(({action}) => !action || !SINGLETON_HIDDEN_ACTIONS.has(action))
        : actions,
    newDocumentOptions: (items) => items.filter(({templateId}) => templateId !== 'cv'),
  },
})
