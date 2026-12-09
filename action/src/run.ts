import {execFile, spawn} from 'node:child_process'
import {promisify} from 'node:util'

const execFileAsync = promisify(execFile)

/** Runs a program with an argument list, never through a shell, and returns its stdout. */
export async function capture(program: string, args: string[]) {
  const {stdout} = await execFileAsync(program, args, {maxBuffer: 16 * 1024 * 1024})
  return stdout
}

/** Runs a program with an argument list, never through a shell, showing its stderr in the log. */
export function run(program: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(program, args, {stdio: ['ignore', 'ignore', 'inherit']})
    child.on('error', reject)
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`${program} exited with code ${code}`)),
    )
  })
}
