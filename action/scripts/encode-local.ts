// Tries the Action's encode on a file on this machine, with no R2 or Sanity:
//   pnpm --filter action encode-local <master> [output folder]
// Prints what the Action would record and leaves the Renditions and Poster in the output folder.
import {mkdir} from 'node:fs/promises'
import {join, resolve} from 'node:path'
import {encode, makePoster} from '../src/ffmpeg.ts'
import {planRenditions} from '../src/plan.ts'
import {probe} from '../src/probe.ts'

const [input, outdir = 'encoded'] = process.argv.slice(2)
if (!input) {
  console.error('Usage: pnpm --filter action encode-local <master> [output folder]')
  process.exit(1)
}

// pnpm runs scripts from the package folder; paths are relative to where the command was typed.
const cwd = process.env.INIT_CWD ?? process.cwd()
const master = resolve(cwd, input)
const out = resolve(cwd, outdir)
await mkdir(out, {recursive: true})

const source = await probe(master)
if (!source) throw new Error('Not a video ffmpeg can read.')
console.log('Master', source)

const renditions = planRenditions(source)
const outputs = renditions.map((r) => join(out, `${r.name}.mp4`))
const started = Date.now()
await encode(master, source, renditions, outputs)
await makePoster(outputs[0], source, join(out, 'poster.jpg'))
console.log(`Encoded in ${((Date.now() - started) / 1000).toFixed(1)} s`)

for (const output of outputs) console.log(output, await probe(output))
console.log(join(out, 'poster.jpg'))
