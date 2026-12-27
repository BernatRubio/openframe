// Tries the Action's transcode on a file on this machine, with no R2 or Sanity:
//   bun action/scripts/encode-local.ts <master> [output folder]
// Prints what the video would record and leaves the Renditions and Poster in the output folder.
import {mkdir} from 'node:fs/promises'
import {transcode} from '../src/transcode.ts'

const [input, outdir = 'encoded'] = process.argv.slice(2)
if (!input) {
  console.error('Usage: bun action/scripts/encode-local.ts <master> [output folder]')
  process.exit(1)
}

await mkdir(outdir, {recursive: true})

const started = Date.now()
const result = await transcode(input, outdir)
console.log(result)
console.log(`Took ${((Date.now() - started) / 1000).toFixed(1)} s`)
