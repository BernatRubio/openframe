// Tries the Action's transcode on a file on this machine, with no R2 or Sanity:
//   pnpm --filter action encode-local <master> [output folder]
// Prints what the video would record and leaves the Renditions and Poster in the output folder.
import {mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {transcode} from '../src/transcode.ts'

const [input, outdir = 'encoded'] = process.argv.slice(2)
if (!input) {
  console.error('Usage: pnpm --filter action encode-local <master> [output folder]')
  process.exit(1)
}

// pnpm runs scripts from the package folder; paths are relative to where the command was typed.
const cwd = process.env.INIT_CWD ?? process.cwd()
const folder = resolve(cwd, outdir)
await mkdir(folder, {recursive: true})

const started = Date.now()
const result = await transcode(resolve(cwd, input), folder)
console.log(result)
console.log(`Took ${((Date.now() - started) / 1000).toFixed(1)} s`)
