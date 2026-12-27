import {defineCliConfig} from 'sanity/cli'
import {dataset, projectId} from './env'

export default defineCliConfig({
  api: {projectId, dataset},
  // Deployed to https://openframe.sanity.studio (ADR-0002). If the name is taken, `sanity deploy` asks for another.
  studioHost: 'openframe',
  // Assigned by the first `sanity deploy`. Not a secret; without it every deploy asks for it.
  deployment: {appId: 'mnj2t858otf7bjctt42amqyy'},
  typegen: {
    // The site's queries are typed here too, next to the schema they depend on.
    path: ['./schemaTypes/**/*.ts', '../site/src/**/*.ts'],
    // The site imports its result types by name. Overloading would make the Studio need @sanity/client.
    overloadClientMethods: false,
    schema: '.sanity/schema.json',
    generates: './sanity.types.ts',
    // Generated code is never formatted (bun fmt ignores it), so it doesn't depend on any formatter config.
    formatGeneratedCode: false,
  },
})
