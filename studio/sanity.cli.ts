import {defineCliConfig} from 'sanity/cli'
import {dataset, projectId} from './env'

export default defineCliConfig({
  api: {projectId, dataset},
  // Deployed to https://openframe.sanity.studio (ADR-0002). If the name is taken, `sanity deploy` asks for another.
  studioHost: 'openframe',
})
