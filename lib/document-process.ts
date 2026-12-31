import { execFile } from 'node:child_process'
import { resolve } from 'node:path'
let active = 0
export function processFile(mode: 'read' | 'pdf' | 'docx', input: Buffer, signal?: AbortSignal) {
  if (active >= 2) throw Error('Busy')
  active++
  return new Promise<Buffer>((ok, fail) => {
    const child = execFile(
      resolve('.local/documents/Scripts/python.exe'),
      ['-I', '-B', resolve('worker/documents.py'), mode],
      {
        windowsHide: true,
        timeout: 45000,
        signal,
        maxBuffer: 4 * 1024 * 1024,
        encoding: 'buffer',
        env: {
          NODE_ENV: process.env.NODE_ENV,
          SystemRoot: process.env.SystemRoot,
          TEMP: process.env.TEMP,
          TMP: process.env.TMP,
          BIDSCOUT_OCR: process.env.BIDSCOUT_OCR,
        },
      },
      (err, bytes) => (err ? fail(Error('Document processing failed')) : ok(bytes)),
    )
    child.stdin!.on('error', () => {}).end(input)
  }).finally(() => {
    active--
  })
}
